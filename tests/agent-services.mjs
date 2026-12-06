import test from 'node:test';
import assert from 'node:assert/strict';
import { rolePacket, runTurn, effectiveConfig, publicMessages } from '../server/agents.mjs';
import { compareImportance, importance } from '../server/council.mjs';
const council = {
  session: { question: '怎么选？' },
  roles: [{ id: 'a', name: '甲', basis_experience_ids: ['ea'] }, { id: 'b', name: '乙', basis_experience_ids: ['eb'] }],
  experiences: [{ experience_id: 'ea', post_id: 'pa' }, { experience_id: 'eb', post_id: 'pb' }],
  posts: [{ post_id: 'pa', content: '原文建议先实践。' }, { post_id: 'pb', content: '乙方未公开材料' }],
  sources: [{ id: 'pa', content: '原文建议先实践。', stance: 'a' }]
};
test('role context excludes other camps; only explicit user injection opens selected source', () => {
  const packet = rolePacket(council, 'a', {}, [], {}, []);
  assert.equal(JSON.stringify(packet).includes('乙方未公开材料'), false);
  assert.equal(packet.ownCampExperiences.length, 1);
  assert.equal(rolePacket(council, 'a', {}, [], {}, [], ['pb']).userInjectedMaterials[0].post_id, 'pb');
});
test('likes and comments lead ranking without invented popularity metrics', () => {
  const exp = { scores: { relevance: 90, completeness: 80, evidence: 70 } };
  const high = importance(exp, { metrics: { upvotes: 100, comments: 10 } });
  const low = importance(exp, { metrics: { upvotes: 2, comments: 20 } });
  assert.ok(compareImportance(high, low) < 0);
  assert.equal(high[0], 100);
  assert.ok(compareImportance(low, importance(exp, { metrics: {} })) < 0);
  assert.equal(effectiveConfig({ maxAuditRetries: 0 }).maxAuditRetries, 0);
});
test('cancelled or unselected generated drafts do not become public context', () => {
  const session = { messages: [{ id: 'visible' }, { id: 'not-shown' }] };
  assert.deepEqual(publicMessages(session, { publicMessageIds: ['visible'] }), [{ id: 'visible' }]);
  assert.deepEqual(publicMessages(session, {}), []);
});
test('invalid source is rejected despite model approval; retry receives feedback and valid quote publishes', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const draft = (quote) => ({ bubbles: ['建议先做小实践。'], sourceId: 'pa', quote, verdict: { rec: '实践' } });
  const validDraft = { ...draft('原文建议先实践。'), sourceId: 'ea' };
  const outputs = [draft('不存在的引文'), { passed: true, issues: [] }, validDraft, { passed: true, issues: [] }];
  globalThis.fetch = async (_url, options) => {
    requests.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(outputs.shift()) } }] }) };
  };
  try {
    const session = { council, messages: [] };
    const progress = [];
    const result = await runTurn(session, { roleId: 'a', context: { version: 1 }, task: { mode: 'review' }, round: 3, config: { maxAuditRetries: 1 } }, (p) => progress.push(p));
    assert.deepEqual(progress.map((p) => p.stage), ['drafting', 'auditing', 'drafting', 'auditing']);
    assert.match(progress[2].label, /修改未通过审核/);
    assert.equal(result.status, 'published');
    assert.deepEqual(result.logs.map((l) => l.passed), [false, true]);
    assert.equal(session.messages.length, 1);
    assert.equal(result.message.source.id, 'pa', 'experience ID is resolved to the same authorized source');
    assert.ok(JSON.parse(requests[2].messages[1].content).feedback.length > 0);
    assert.ok(requests.every((r) => !r.messages[1].content.includes('乙方未公开材料')));
  } finally { globalThis.fetch = originalFetch; }
});
