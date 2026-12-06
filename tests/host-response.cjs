const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeHostResult } = require('../host-response.js');
const question = { text: '你原岗位的工作产出更接近哪类？', choices: ['数据分析结果', '流程协同交付', '技术实现', '以上都不接近'] };
test('equivalent unknown, private and skip choices collapse to one skip without deleting real alternatives', () => {
  const { normalizeChoices, isSkipChoice } = require('../host-response.js');
  const actual = ['30%以下，结余较多', '30%到50%，结余一般', '50%以上，基本存不下钱'];
  const variants = ['暂不方便说，跳过', '跳过', '不确定', '还不确定', '暂时不清楚，先跳过', '不太确定', '不方便透露', { label: '不确定（跳过）' }];
  assert.deepEqual(normalizeChoices([...actual, ...variants]), [...actual, '跳过']);
  assert.deepEqual(normalizeChoices(['工作时间不固定', '以上都不接近或不便归类']), ['工作时间不固定', '以上都不接近或不便归类']);
  assert.deepEqual(normalizeChoices(['明确情况', null, { text: 1 }, '明确情况'], { includeSkip: true }), ['明确情况', '跳过']);
  assert.equal(isSkipChoice('暂不方便说，跳过'), true);
});
test('plain and wrapped gap responses preserve separate question and choices', () => {
  assert.deepEqual(normalizeHostResult('gap', question), question);
  assert.deepEqual(normalizeHostResult('gap', { gap: question }), question);
});
test('screenshot regression: JSON serialized into text restores the nested choices', () => {
  const broken = { text: JSON.stringify({ gap: question }), choices: ['跳过'] };
  assert.deepEqual(normalizeHostResult('gap', broken), question);
  assert.deepEqual(normalizeHostResult('gap', { text: JSON.stringify(broken) }), question);
});
test('structured text, wrapped intake, object choices and done are supported', () => {
  assert.deepEqual(normalizeHostResult('gap', { text: { gap: question } }), question);
  assert.deepEqual(normalizeHostResult('intake', { intake: { questions: [question] } }).questions, [question]);
  assert.deepEqual(normalizeHostResult('gap', { text: '原岗位类型？', choices: [{ label: '数据' }, {}, '数据', ''] }).choices, ['数据']);
  assert.deepEqual(normalizeHostResult('gap', { gap: { done: true } }), { done: true });
});
test('incomplete JSON and excessive nesting never appear as visible question text', () => {
  assert.throws(() => normalizeHostResult('gap', { text: '{"gap":' }), /格式不完整/);
  let nested = question;
  for (let i = 0; i < 9; i++) nested = { gap: nested };
  assert.throws(() => normalizeHostResult('gap', nested), /嵌套过深/);
});
