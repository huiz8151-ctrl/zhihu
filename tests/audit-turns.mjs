import test from 'node:test';
import assert from 'node:assert/strict';
import { runTurn } from '../server/agents.mjs';
const quote = '先保留存款，首付不足时暂缓买房。';
const fixture = () => ({ council: { session: { question: '如何选择？' },
  roles: [{ id: 'a', name: '甲', basis_experience_ids: ['e1'] }],
  experiences: [{ experience_id: 'e1', post_id: 'p1', evidence_refs: [{ quote }] }],
  posts: [{ post_id: 'p1', content: quote }], sources: [{ id: 'p1', content: quote }] },
  messages: [{ id: 'm1', roleId: 'a', bubbles: ['先保留存款。'], verdict: { rec: '保留存款' } }] });
const draft = { bubbles: ['先留着存款，车缓一缓。'], sourceId: 'p1', citationIndex: 0,
  verdict: { rec: '保留存款', basis: '首付不足' } };
const input = { roleId: 'a', context: { version: 2 }, task: { mode: 'r2' }, round: 2,
  publicMessageIds: ['m1'], config: { maxAuditRetries: 1 } };
async function model(outputs, work) {
  const old = globalThis.fetch, requests = [];
  globalThis.fetch = async (_url, options) => {
    requests.push(JSON.parse(options.body));
    assert.ok(outputs.length, 'unexpected model call');
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(outputs.shift()) } }] }) };
  };
  try { await work(requests); assert.equal(outputs.length, 0); } finally { globalThis.fetch = old; }
}
test('style-only rejection publishes without forcing another role draft', async () => {
  await model([draft, { passed: false, issues: [{ rule: 'expression', detail: '车缓一缓可以润色' }] }], async requests => {
    const result = await runTurn(fixture(), input);
    assert.equal(result.status, 'published');
    assert.equal(requests.length, 2);
    assert.equal(result.logs[0].issues.length, 0);
    assert.equal(result.logs[0].suggestions.length, 1);
    assert.ok(result.logs[0].diagnosticSaved);
  });
});
test('format is repaired before semantic audit; evidence and conditions remain available', async () => {
  await model([{ ...draft, bubbles: ['先保留存款。', '首付不够。', '车也先不买。'] },
    { bubbles: ['首付不够，先保留存款。', '车也先不买。'] }, { passed: true, issues: [] }], async requests => {
    const result = await runTurn(fixture(), input);
    assert.equal(result.status, 'published');
    assert.equal(requests.length, 3);
    const audited = JSON.parse(requests[2].messages[1].content);
    assert.equal(audited.originalBubbles.length, 3);
    assert.equal(audited.candidateDraft.bubbles.length, 2);
    assert.equal(audited.candidateDraft.sourceId, 'p1');
  });
});
test('repeat review can remain silent after a public closing statement at the same fact version', async () => {
  await model([{ ...draft, bubbles: [], verdict: { rec: '保留存款', basis: ['首付不足'] }, reviewConfirmed: true, noNewReason: true },
    { passed: true, issues: [] }], async () => {
    const session = fixture();
    Object.assign(session.messages[0], { mode: 'review', contextVersion: 2 });
    const result = await runTurn(session, { ...input, task: { mode: 'review' } });
    assert.equal(result.status, 'reviewed');
    assert.equal(result.verdict.rec, '保留存款');
    assert.equal(session.messages.length, 1);
  });
});

for (const mode of ['daily', 'learning']) {
  test(`${mode}: unchanged advice must be stated publicly once; silent review retries instead of skipping the round`, async () => {
    const verdict = { rec: '保留存款', basis: '首付不足', reservation: '' };
    const quiet = { ...draft, speak: false, reviewConfirmed: true, bubbles: [], verdict,
      noNewReason: '当前建议没有变化', learningNodes: [] };
    const statement = { ...draft, speak: true, verdict, learningNodes: [],
      bubbles: ['我仍建议先保留存款。首付还不足，这部分钱需要先留着。'] };
    await model([quiet, { passed: true, issues: [] }, statement, { passed: true, issues: [] }], async requests => {
      const session = fixture();
      session.messages[0].verdict = verdict;
      const result = await runTurn(session, { ...input, task: { mode: 'review', requirePublicStatement: false },
        context: { mode, version: 2 } });
      assert.equal(result.status, 'published');
      assert.equal(result.message.mode, 'review');
      assert.deepEqual(result.message.verdict, verdict);
      assert.deepEqual(result.logs.map(l => l.passed), [false, true]);
      assert.equal(session.messages.length, 2);
      assert.equal(JSON.parse(requests[0].messages[1].content).task.requirePublicStatement, true);
      assert.match(requests[0].messages[0].content, /必须返回speak:true/);
    });
  });
}
test('invented duplication is corrected by the auditor, not rewritten by the role', async () => {
  await model([draft, { passed: false, issues: [{ severity: 'block', rule: 'increment',
    excerpt: draft.bubbles[0], detail: '重复', evidence: { id: 'absent', quote: '不存在' } }] },
    { passed: true, issues: [] }], async requests => {
    const result = await runTurn(fixture(), input);
    assert.equal(result.status, 'published');
    assert.equal(result.logs.length, 1);
    assert.match(JSON.parse(requests[2].messages[1].content).reviewerCorrection[0], /已发布/);
  });
});
test('real factual error blocks and revision carries previous draft and repair history', async () => {
  const wrong = { ...draft, bubbles: ['你有30万元存款，可以买房。'] };
  const issue = { severity: 'block', rule: 'noAssumption', excerpt: wrong.bubbles[0],
    detail: '首付要求不能当存款', fix: '按已知存款保留现金',
    evidence: { type: 'fact', id: 'f1', quote: '5万到15万元' } };
  await model([wrong, { passed: false, issues: [issue] }, draft, { passed: true, issues: [] }], async requests => {
    const result = await runTurn(fixture(), { ...input, context: { version: 2,
      facts: [{ id: 'f1', question: '存款多少？', answer: '5万到15万元', status: 'known' }] } });
    assert.deepEqual(result.logs.map(l => l.passed), [false, true]);
    const retry = JSON.parse(requests[2].messages[1].content);
    assert.equal(retry.previousDraft.bubbles[0], wrong.bubbles[0]);
    assert.equal(retry.revisionHistory[0].issues[0].rule, 'noAssumption');
  });
});
test('repeated invalid audit evidence stops without rewriting or publishing the role', async () => {
  const invalid = { passed: false, issues: [{ severity: 'block', rule: 'increment',
    excerpt: draft.bubbles[0], detail: '重复', evidence: { id: 'absent', quote: '不存在' } }] };
  await model([draft, invalid, invalid], async requests => {
    const session = fixture();
    const result = await runTurn(session, input);
    assert.equal(result.status, 'audit-invalid');
    assert.equal(result.logs.length, 1);
    assert.equal(session.messages.length, 1);
    assert.equal(requests.length, 3);
  });
});
