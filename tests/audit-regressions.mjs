import test from 'node:test';
import assert from 'node:assert/strict';
import facts from '../discussion-facts.js';
import { classifyAudit, formatIssues } from '../server/audit-policy.mjs';
import { speechIssues } from '../server/speech.mjs';
import { requiresPublicReview, silenceUnchangedReview } from '../server/review-policy.mjs';

test('savings and required down payment retain different questions, keys and units', () => {
  const state = { sharedDraft: { knownConditions: [] }, council: { session: {
    context_version: 2, user_context: { constraints: [], uncertain: [] } } } };
  facts.record(state, { text: '可用存款多少？', factKey: 'savings', unit: '元' }, '5万到15万元', 2);
  facts.record(state, { text: '目标房子的首付多少钱？', factKey: 'requiredDownPayment', unit: '元' }, '30万元以上', 3);
  const ledger = state.sharedDraft.facts;
  assert.notEqual(ledger[0].factKey, ledger[1].factKey);
  assert.equal(ledger[1].question, '目标房子的首付多少钱？');
  assert.equal(state.sharedDraft.knownConditions[1], '目标房子的首付多少钱？：30万元以上');
  facts.acceptResolved(state, [{ key: 'gap', conclusion: '现有存款不足目标首付', factIds: ['fact-1', 'fact-2'] }]);
  assert.equal(state.sharedDraft.resolvedIssues.length, 1);
  facts.acceptResolved(state, [{ key: 'invented', conclusion: '钱够了', factIds: ['absent'] }]);
  assert.equal(state.sharedDraft.resolvedIssues.length, 1);
  facts.record(state, { text: '更新存款？', factKey: 'savings' }, '跳过', 4);
  assert.equal(state.sharedDraft.facts.at(-1).status, 'unknown');
  assert.equal(state.sharedDraft.resolvedIssues.length, 1);
  facts.record(state, { text: '更新存款？', factKey: 'savings' }, '40万元', 5);
  assert.equal(state.sharedDraft.resolvedIssues.length, 0);
  assert.equal(ledger[0].status, 'superseded');
});

const draft = { bubbles: ['车缓一缓，先留着存款。'] };
const input = { draft, task: { mode: 'r2' }, published: [{ id: 'm1', bubbles: ['先留着存款。'] }] };
test('style preferences and invented length findings cannot override deterministic counts', () => {
  const result = classifyAudit({ passed: false, issues: [
    { rule: 'expression', detail: '车缓一缓不够完整' },
    { rule: 'expression', severity: 'block', excerpt: draft.bubbles[0], impact: '太长', detail: '第三条超过60字' }
  ] }, input);
  assert.equal(result.blocking.length, 0);
  assert.equal(result.suggestions.length, 2);
  assert.equal(formatIssues(['一'.repeat(42)], { maxBubbleChars: 60, maxTurnChars: 100, maxTurnBubbles: 2 }).length, 0);
  assert.equal(speechIssues(['你补充的首付要求是30万元以上。']).length, 0);
});

test('duplication requires a real published message and review can retain its conclusion', () => {
  const item = { rule: 'increment', severity: 'block', excerpt: draft.bubbles[0], detail: '重复', fix: '删除',
    evidence: { type: 'published', id: 'missing', quote: '先留着存款。' } };
  assert.equal(classifyAudit({ passed: false, issues: [item] }, input).errors.length, 1);
  item.evidence.id = 'm1';
  assert.equal(classifyAudit({ passed: false, issues: [item] }, input).blocking.length, 1);
  assert.equal(classifyAudit({ passed: false, issues: [item] }, { ...input, task: { mode: 'review' } }).blocking.length, 0);
  assert.equal(classifyAudit({ passed: false, issues: [item] }, { ...input, published: [] }).blocking.length, 0);
});

test('a wrong user amount remains blocking with its actual fact as evidence', () => {
  const result = classifyAudit({ passed: false, issues: [{ rule: 'noAssumption', severity: 'block',
    excerpt: '你有30万元存款', detail: '错认存款', fix: '恢复存款区间',
    evidence: { type: 'fact', id: 'f1', quote: '5万到15万元' } }] }, {
    ...input, draft: { bubbles: ['你有30万元存款，可以买房。'] },
    facts: [{ id: 'f1', question: '存款多少？', answer: '5万到15万元' }] });
  assert.equal(result.blocking.length, 1);
  assert.equal(result.errors.length, 0);
});
test('unchanged review is silent, but new conditions, sources or learning nodes remain visible', () => {
  const previous = { roleId: 'a', verdict: { rec: '暂缓', reservation: '工作必需时另算' }, basisSourceIds: ['p1'] };
  const candidate = { bubbles: ['换一种话再说暂缓'], sourceId: 'p1', verdict: previous.verdict };
  const check = value => silenceUnchangedReview(value, { mode: 'review', roleId: 'a' }, [previous], [{ post_id: 'p1' }, { post_id: 'p2' }]);
  assert.equal(check(candidate).speak, false);
  assert.notEqual(silenceUnchangedReview(candidate, { mode: 'review', roleId: 'a', requirePublicStatement: true },
    [previous], [{ post_id: 'p1' }]).speak, false);
  assert.notEqual(check({ ...candidate, verdict: { ...candidate.verdict, reservation: '收入不稳时另算' } }).speak, false);
  assert.notEqual(check({ ...candidate, sourceId: 'p2' }).speak, false);
  assert.notEqual(check({ ...candidate, learningNodes: [{ key: 'new' }] }).speak, false);
});

test('each agent must state its position publicly again after user facts change', () => {
  const messages = [{ roleId: 'a', mode: 'review', contextVersion: 2, bubbles: ['当前建议及理由'] }];
  assert.equal(requiresPublicReview(messages, 'a', 2), false);
  assert.equal(requiresPublicReview(messages, 'a', 3), true);
  assert.equal(requiresPublicReview(messages, 'b', 2), true);
  assert.equal(requiresPublicReview([{ ...messages[0], mode: 'r2' }], 'a', 2), true);
});
