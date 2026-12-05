import test from 'node:test';
import assert from 'node:assert/strict';
import { retrieveCouncil } from '../server/retrieval.mjs';
test('supplements sparse camps with deduplicated sources and reuses extracted experience', async () => {
  const original = globalThis.fetch;
  let extractions = 0, searches = 0, groupings = 0, consolidations = 0;
  const stages = [];
  globalThis.fetch = async (_url, options) => {
    const request = JSON.parse(options.body), instruction = request.messages[0].content;
    const input = JSON.parse(request.messages[1].content);
    let result;
    if (instruction.startsWith('逐篇提取')) {
      extractions++;
      result = { recommendation: input.content.startsWith('A') ? '先考公' : '先考研',
        evidence_refs: [{ field: 'recommendation', quote: input.content }],
        scores: { relevance: 95, completeness: 80, evidence: 80 } };
    } else if (instruction.startsWith('按作者')) {
      groupings++;
      result = { camps: ['先考公', '先考研'].map((rec) => ({ label: rec, decision_key: rec,
        recommendation: rec, experience_ids: input.experiences.filter((e) => e.recommendation === rec).map((e) => e.experience_id) })) };
    } else if (instruction.startsWith('复核建议阵营')) {
      consolidations++;
      assert.ok(input.camps.every(c => c.recommendations.length > 0));
      result = { groups: input.camps.map((c) => ({ ...c, source_groups: [c.group_id] })) };
    }
    else if (instruction.startsWith('为知乎')) result = { queries: ['考公上岸真实经历', '考研选择真实经历'] };
    else if (instruction.startsWith('核对知乎经验')) result = { queries: ['考公独立经历', '考研独立经历'] };
    else throw new Error('Unexpected model operation');
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }] }) };
  };
  const item = (camp, i) => ({ id: `${camp}${i}`, type: 'answer', title: '经历', author: `作者${i}`,
    sourceUrl: `https://www.zhihu.com/question/1/answer/${camp}${i}`, content: `${camp}建议及经历${i}`,
    sourceLabel: '知乎回答', contentKind: 'partial', likes: null });
  try {
    const council = await retrieveCouncil('考研还是考公？', async (url) => {
      searches++;
      assert.equal(url.searchParams.get('count'), '10');
      return { items: ['A', 'B'].flatMap((camp) => Array.from({ length: searches <= 2 ? 2 : 5 }, (_, i) => item(camp, i))) };
    }, (progress) => stages.push(progress.stage));
    assert.equal(searches, 4);
    assert.equal(groupings, 1, 'final camps are generated once');
    assert.equal(consolidations, 1, 'real retrieval must run semantic consolidation before filtering camps');
    assert.equal(extractions, 10, 'old materials are not extracted twice');
    assert.equal(council.posts.length, 10);
    assert.equal(council.roles.length, 2);
    assert.ok(council.camps.every((c) => c.independent_count === 5));
    assert.deepEqual(stages.filter((s, i) => s !== stages[i - 1]), ['extracting', 'supplementing', 'generating']);
    searches = 0;
    const partial = await retrieveCouncil('材料较少时怎么办？', async () => {
      searches++;
      if (searches > 1) throw Object.assign(new Error('额度已用尽'), { code: 'ZHIHU_QUOTA_EXCEEDED' });
      return { items: ['A', 'B'].flatMap((camp) => [0, 1].map((i) => item(camp, i))) };
    }, () => {});
    assert.equal(partial.roles.length, 2, 'two independent posts per clear route can support sparse discussions');
    assert.equal(partial.searchMeta.minPerCamp, 2);
    assert.equal(partial.posts.length, 4, 'successful material survives supplement failure');
    assert.equal(partial.searchMeta.warning.code, 'ZHIHU_QUOTA_EXCEEDED');
  } finally { globalThis.fetch = original; }
});
