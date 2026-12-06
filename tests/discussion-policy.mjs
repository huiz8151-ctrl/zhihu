import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalConclusion, mergeEquivalentCamps, consolidateCamps } from '../server/camp-groups.mjs';
import { independentPostCount, rankedExperienceIds, selectActiveCamps } from '../server/council.mjs';
import { speechIssues } from '../server/speech.mjs';
import { effectiveConfig } from '../server/agents.mjs';
test('equivalent final advice merges instead of creating two roles', () => {
  assert.equal(canonicalConclusion('先考研再考公'), canonicalConclusion('先考研后考公'));
  const merged = mergeEquivalentCamps([
    { recommendation: '先考研再考公', experience_ids: ['a', 'b'] },
    { recommendation: '先考研后考公', experience_ids: ['c'] },
    { recommendation: '先考公', experience_ids: ['d'] }
  ]);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0].experience_ids, ['a', 'b', 'c']);
});

test('sparse discussion admits two-source routes without admitting single posts or neutral summaries', () => {
  const camp = (label, independent_count, is_supplemental = false) => ({ label, independent_count, is_supplemental });
  const sparse = selectActiveCamps([camp('系统学习', 4), camp('项目实践', 2), camp('凭经验转岗', 2),
    camp('单例', 1), camp('条件汇总', 8, true)]);
  assert.deepEqual(sparse.active.map(c => c.label), ['系统学习', '项目实践', '凭经验转岗']);
  assert.equal(sparse.minIndependentCount, 2);
  const covered = selectActiveCamps([camp('甲', 5), camp('乙', 3), camp('丙', 2)]);
  assert.deepEqual(covered.active.map(c => c.label), ['甲', '乙']);
  assert.equal(covered.minIndependentCount, 3);
  assert.equal(selectActiveCamps([camp('甲', 1), camp('乙', 1)]).active.length, 0);
  assert.equal(selectActiveCamps(Array.from({ length: 6 }, (_, i) => camp(String(i), 2))).active.length, 4);
});

test('semantic consolidation receives actual recommendations and preserves evidence assignments', async () => {
  const camps = [
    { label: '复盘项目', recommendation: '复盘真实项目', experience_ids: ['a', 'b'] },
    { label: '场景作品', recommendation: '做场景作品', experience_ids: ['c'] },
    { label: '先学基础', recommendation: '先学基础', experience_ids: ['d', 'e', 'f'] }
  ];
  const experiences = camps.flatMap(c => c.experience_ids.map(id => ({ experience_id: id, recommendation: c.recommendation })));
  const result = await consolidateCamps(camps, experiences, '如何转行？', async (_prompt, input) => {
    assert.deepEqual(input.camps[0].recommendations, ['复盘真实项目', '复盘真实项目']);
    return { groups: [
      { label: '实际成果', recommendation: '用实际成果补转行能力', source_groups: ['g0', 'g1'] },
      { label: '系统学习', recommendation: '先学基础', source_groups: ['g2'] }
    ] };
  });
  assert.deepEqual(result.map(c => c.experience_ids), [['a', 'b', 'c'], ['d', 'e', 'f']]);
});
test('comments and URL tracking variants do not inflate independent experience count', () => {
  const expMap = new Map(['a', 'b', 'c', 'd'].map((id) => [id, { post_id: id }]));
  const postMap = new Map([
    ['a', { url: 'https://www.zhihu.com/answer/1?utm=1', content_type: 'answer' }],
    ['b', { url: 'https://www.zhihu.com/answer/1?utm=2', content_type: 'answer' }],
    ['c', { url: 'https://www.zhihu.com/answer/2', content_type: 'comment' }],
    ['d', { url: 'https://www.zhihu.com/answer/3', content_type: 'answer' }]
  ]);
  assert.equal(independentPostCount(['a', 'b', 'c', 'd'], expMap, postMap), 2);
});
test('incomplete semantic merge retries and preserves every source if repair still fails', async () => {
  const camps = [
    { recommendation: '先考研再考公', experience_ids: ['a', 'b'] },
    { recommendation: '先考研后考公', experience_ids: ['c'] },
    { recommendation: '先考公', experience_ids: ['d'] }
  ];
  let calls = 0;
  const result = await consolidateCamps(camps, [], '考研还是考公？', async (_prompt, input) => {
    calls++;
    if (calls === 2) assert.deepEqual(input.correction.required_group_ids, ['g0', 'g1', 'g2']);
    return { groups: [{ recommendation: '先考研', source_groups: ['g0'] }] };
  });
  assert.equal(calls, 2);
  assert.equal(result.length, 2);
  assert.deepEqual(result.flatMap((c) => c.experience_ids).sort(), ['a', 'b', 'c', 'd']);
});
test('rankings retain available posts up to ten without counting comments or duplicate URLs', () => {
  const ids = Array.from({ length: 12 }, (_, i) => `e${i}`);
  const expMap = new Map(ids.map((id) => [id, { post_id: id, scores: {} }]));
  const postMap = new Map(ids.map((id, i) => [id, { url: `https://zhihu.com/answer/${i}`,
    content_type: 'answer', metrics: { upvotes: i, comments: 0 } }]));
  assert.equal(rankedExperienceIds(ids.slice(0, 6), expMap, postMap).length, 6);
  assert.deepEqual(rankedExperienceIds(ids, expMap, postMap), [...ids].reverse().slice(0, 10));
  postMap.get('e11').content_type = 'comment';
  postMap.get('e10').url = postMap.get('e9').url + '?tracking=1';
  assert.equal(rankedExperienceIds(ids, expMap, postMap).length, 10);
  assert.equal(ids.length, 12);
});
test('60-character hard limit and natural speech policy survive old console settings', () => {
  assert.equal(effectiveConfig({ maxBubbleChars: 110, maxTurnBubbles: 3 }).maxBubbleChars, 60);
  assert.equal(effectiveConfig({ maxTurnBubbles: 3 }).maxTurnBubbles, 2);
  assert.equal(speechIssues(['建议：先考公']).length, 1);
  assert.equal(speechIssues(['你补充的岗位数量已收回我先考研的前提。']).length, 1);
  assert.equal(speechIssues(['岗位够用就先以应届生身份考公，尽早占坑。']).length, 0);
  assert.equal(speechIssues(['月供不超收入三成。']).length, 1);
  assert.equal(speechIssues(['这笔钱先当应急金和职业缓冲。']).length, 1);
  assert.equal(speechIssues(['这笔存款可能还不够付首付。', '我建议先留够失业或换工作时的生活费。']).length, 0);
});
