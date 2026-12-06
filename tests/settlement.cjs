const test = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('../live-settlement.js');
function runtime(count = 2) {
  const roles = Array.from({ length: count }, (_, i) => ({ id: `r${i}`, name: `角色${i}`,
    final_verdict: { contextVersion: 1, round: 3, rec: '先考公' } }));
  return { state: { round: 3, config: { maxRounds: 4 }, council: { roles, session: { context_version: 1 } },
    publishedMessages: roles.map(r => ({ roleId: r.id, mode: 'review', contextVersion: 1,
      bubbles: ['当前条件下我认可先考公，保留岗位专业限制。'] })) } };
}
test('consensus requires multiple agents and successful latest-round review', async () => {
  const rt = runtime();
  window.attachLiveSettlement(rt, {}, async () => ({ consensus: true, contradictions: [] }), () => true, () => {});
  assert.equal((await rt.assessDiscussion()).consensus, true);
  rt.state.round = 4;
  assert.equal((await rt.assessDiscussion()).consensus, false, 'old-round review cannot substitute for latest review');
  const single = runtime(1);
  window.attachLiveSettlement(single, {}, async () => ({ consensus: true, contradictions: [] }), () => true, () => {});
  assert.equal((await single.assessDiscussion()).consensus, false, 'one camp cannot be called a multi-party consensus');
});

test('silent backend verdicts cannot establish public consensus before closing statements', async () => {
  const rt = runtime();
  rt.state.publishedMessages[1].mode = 'r2';
  window.attachLiveSettlement(rt, {}, async task => task === 'assess'
    ? { consensus: true, contradictions: [] }
    : { title: '先考公', summary: '符合报考条件', nextStep: '核对岗位' }, () => true, () => {});
  assert.equal((await rt.assessDiscussion()).consensus, false);
  assert.equal(rt.state.discussionDecision.complete, false);
  assert.match((await rt.buildConclusion()).caveat, /不能视为全体共识/);
});
test('unresolved conflicts continue before cap and produce honest leaning mode at cap', async () => {
  const rt = runtime();
  const host = async (task) => task === 'assess' ? { consensus: false, contradictions: [{ point: '方向不同' }] }
    : { title: '建议先考公', summary: '岗位机会充足。', nextStep: '先筛岗位。' };
  window.attachLiveSettlement(rt, {}, host, () => true, () => {});
  assert.equal((await rt.assessDiscussion()).ready, false);
  await assert.rejects(rt.buildConclusion(), /尚未完成/);
  rt.state.round = 4;
  assert.equal((await rt.assessDiscussion()).ready, true);
  const result = await rt.buildConclusion();
  assert.equal(result.mode, 'leaning');
  assert.match(result.badge, /倾向/);
});
test('missing review alone does not reopen a debate or fabricate consensus', async () => {
  const rt = runtime();
  delete rt.state.council.roles[0].final_verdict;
  window.attachLiveSettlement(rt, {}, async task => task === 'assess'
    ? { consensus: true, contradictions: [] }
    : { title: '先保留存款', summary: '当前证据支持暂缓', nextStep: '整理支出' }, () => true, () => {});
  const decision = await rt.assessDiscussion();
  assert.equal(decision.ready, true);
  assert.equal(decision.consensus, false);
  assert.match((await rt.buildConclusion()).caveat, /缺少本轮复核/);
});
