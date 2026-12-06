import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNodes, learningIntake, learningConclusion } from '../server/learning.mjs';
import { runTurn } from '../server/agents.mjs';
const node = (key, sourceIds = ['p1'], deps = []) => ({ key, name: key, desc: '参考实际帖子学习', deliverable: '一个可运行作品', sourceIds, deps });
test('learning paths allow branches, reject fabricated citations and cyclic dependencies', () => {
  const allowed = new Set(['p1', 'p2']);
  const nodes = validateNodes([node('base'), node('practice', ['p2'], ['base']), node('theory', ['p1'], ['base'])], allowed);
  assert.deepEqual(nodes.map(n => n.deps), [[], ['base'], ['base']]);
  assert.throws(() => validateNodes([node('x', ['invented'])], allowed));
  assert.throws(() => validateNodes([node('x', ['p1'], ['y']), node('y', ['p2'], ['x'])], allowed));
});
async function mocked(outputs, work) {
  const original = globalThis.fetch, packets = [];
  globalThis.fetch = async (_url, options) => {
    packets.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(outputs.shift()) } }] }) };
  };
  try { return await work(packets); } finally { globalThis.fetch = original; }
}
const council = { session: { question: '每周六小时如何学习？' },
  roles: [{ id: 'a', name: '项目派', basis_experience_ids: ['e1', 'e2'] }],
  experiences: ['1', '2'].map(i => ({ experience_id: `e${i}`, post_id: `p${i}`, evidence_refs: [{ quote: '先完成一个能运行的小项目。' }] })),
  posts: ['1', '2'].map(i => ({ post_id: `p${i}`, content: '先完成一个能运行的小项目。', url: `https://www.zhihu.com/question/1/answer/${i}` })),
  sources: ['1', '2'].map(i => ({ id: `p${i}`, content: '先完成一个能运行的小项目。' })) };
test('learning role reads retrieved own-camp posts and only audited nodes publish', async () => {
  const draft = { bubbles: ['先做一个能运行的小项目，再补项目里用到的基础。'], sourceId: 'p1', citationIndex: 0,
    basisSourceIds: ['p1', 'p2'], learningNodes: [node('project')], verdict: { rec: '先做小项目' } };
  await mocked([draft, { passed: true, issues: [] }], async packets => {
    const session = { council, messages: [] };
    const result = await runTurn(session, { roleId: 'a', context: { version: 1, mode: 'learning' }, task: { mode: 'r1' }, config: { maxAuditRetries: 0 } });
    assert.equal(result.status, 'published');
    assert.equal(result.message.learningNodes[0].sourceIds[0], 'p1');
    assert.equal(JSON.parse(packets[0].messages[1].content).ownCampExperiences.length, 2);
    assert.equal(JSON.parse(packets[1].messages[1].content).candidateDraft.learningNodes.length, 1);
  });
  await mocked([{ ...draft, learningNodes: [node('fake', ['other-camp-private'])] }, { passed: true, issues: [] }], async () => {
    const session = { council, messages: [] };
    const result = await runTurn(session, { roleId: 'a', context: { version: 1, mode: 'learning' }, task: {}, config: { maxAuditRetries: 0 } });
    assert.equal(result.status, 'skipped'); assert.equal(session.messages.length, 0);
  });
});
test('questionnaire asks at most four questions; final host reads only public quoted evidence', async () => {
  await mocked([{ questions: Array.from({ length: 4 }, (_, i) => ({ text: `情况${i}`, choices: ['有', '没有'] })) }], async () => {
    assert.equal((await learningIntake({ council }, { context: { known: [] } })).questions.length, 4);
  });
  const session = { council, messages: [{ id: 'visible', roleId: 'a', bubbles: ['先实践'], citations: [{ id: 'p1', content: '公开片段' }], learningNodes: [node('project')] },
    { id: 'unpublished', citations: [{ id: 'private', content: '未公开内容' }] }] };
  await mocked([{ nodes: [node('project')], action: { overview: '做小项目 → 运行验证 → 记录问题', firstStep: '做小项目', target: '能够运行', nextStep: '记录问题' } }], async packets => {
    const result = await learningConclusion(session, { publicMessageIds: ['visible'] });
    assert.equal(result.nodes.length, 1);
    assert.equal(result.action.overview, '做小项目 → 运行验证 → 记录问题');
    assert.ok(!packets[0].messages[1].content.includes('未公开内容'));
    assert.ok(!packets[0].messages[1].content.includes('先完成一个能运行的小项目。'));
  });
});

test('learning conclusion requires a concrete ordered overview rather than a generic heading', async () => {
  const session = { council, messages: [{ id: 'visible', citations: [{ id: 'p1', content: '公开片段' }] }] };
  const action = { firstStep: '做小项目', target: '能够运行', nextStep: '记录问题' };
  for (const overview of [undefined, '接下来这样学', '做小项目 → ', '接下来这样学 → 记录问题']) {
    await mocked([{ nodes: [node('project')], action: { ...action, overview } }], async () => {
      await assert.rejects(learningConclusion(session, { publicMessageIds: ['visible'] }), /学习顺序概要/);
    });
  }
});
