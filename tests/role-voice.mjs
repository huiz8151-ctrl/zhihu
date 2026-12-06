import test from 'node:test';
import assert from 'node:assert/strict';
import { runTurn } from '../server/agents.mjs';
const quote = '先把一个练习做完整，并记录需要解决的问题。';
function fixture() {
  return { council: { session: { question: '如何准备作品？' },
    roles: [{ id: 'a', name: '实践派', reason: '验证完整交付', basis_experience_ids: ['e1', 'e2'], current_recommendation: '做完整项目' }],
    experiences: ['1', '2'].map(i => ({ experience_id: `e${i}`, post_id: `p${i}`, evidence_refs: [{ quote }] })),
    posts: ['1', '2'].map(i => ({ post_id: `p${i}`, content: quote, url: `https://zhihu.com/answer/${i}` })),
    sources: ['1', '2'].map(i => ({ id: `p${i}`, content: quote })) },
    messages: [{ id: 'public', roleId: 'b', contextVersion: 2, bubbles: ['把练习做成完整项目，验证它能否解决实际问题。'] }] };
}
const quiet = { speak: false, noNewReason: '该行动与现有经验依据已在公开讨论中说清，没有新的影响或行动可以补充。',
  sourceId: 'p1', citationIndex: 0, basisSourceIds: ['p1', 'p2'] };
async function mock(outputs, work) {
  const old = globalThis.fetch, calls = [];
  globalThis.fetch = async (_url, options) => {
    calls.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(outputs.shift()) } }] }) };
  };
  try { await work(calls); } finally { globalThis.fetch = old; }
}
for (const mode of ['daily', 'learning']) {
  test(`${mode}: no new contribution is audited, not published as an error or a redundant bubble`, async () => {
    const session = fixture();
    await mock([quiet, { passed: true, issues: [] }], async calls => {
      const result = await runTurn(session, { roleId: 'a', context: { mode, version: 2 }, task: { mode: 'r2' },
        publicMessageIds: ['public'], config: { maxAuditRetries: 0 } });
      assert.equal(result.status, 'quiet'); assert.equal(session.messages.length, 1);
      assert.equal(session.council.roles[0].current_recommendation, '做完整项目');
      assert.equal(calls.length, 2, 'silence also requires independent audit');
      assert.deepEqual(JSON.parse(calls[1].messages[1].content).candidateDraft.basisSourceIds, ['p1', 'p2']);
    });
  });
}
test('first public turn, final review and explicit follow-up cannot silently abstain', async () => {
  for (const task of ['r1', 'review', 'followup']) {
    const session = fixture();
    await mock([quiet, { passed: true, issues: [] }], async () => {
      const result = await runTurn(session, { roleId: 'a', context: { mode: 'daily', version: 2 }, task: { mode: task },
        publicMessageIds: task === 'r1' ? [] : ['public'], config: { maxAuditRetries: 0 } });
      assert.equal(result.status, 'skipped');
      assert.ok(result.logs[0].issues.some(i => i.rule === '发言职责'));
    });
  }
});
test('reviewer can reject silence and request a real evidence-based contribution', async () => {
  const session = fixture();
  await mock([quiet, { passed: false, issues: [{ rule: '信息增量', detail: '尚有未回应的交付标准', fix: '说清如何验收' }] },
    { bubbles: ['先让别人试用这个项目，看看它是否解决了实际问题。'], sourceId: 'p1', citationIndex: 0, basisSourceIds: ['p1', 'p2'] },
    { passed: true, issues: [] }], async calls => {
    const result = await runTurn(session, { roleId: 'a', context: { mode: 'daily', version: 2 }, task: { mode: 'r2' },
      publicMessageIds: ['public'], config: { maxAuditRetries: 1 } });
    assert.equal(result.status, 'published'); assert.equal(session.messages.length, 2);
    assert.ok(JSON.parse(calls[2].messages[1].content).feedback.length);
  });
});
