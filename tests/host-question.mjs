import test from 'node:test';
import assert from 'node:assert/strict';
import { runHost } from '../server/agents.mjs';
import { learningIntake } from '../server/learning.mjs';
import { needsQuestionRewrite } from '../server/host-question.mjs';

const session = { council: { session: { question: '零基础如何入门跨境电商运营？' }, roles: [], posts: [] }, messages: [] };
const input = { task: 'gap', context: { mode: 'learning' }, publicMessageIds: [] };
const clean = { text: '你目前是否接触过跨境电商平台？如果有，主要是哪一类？',
  factKey: 'platform_experience', unit: '类别', choices: ['亚马逊等主流跨境平台', 'TikTok Shop等社交电商平台', '独立站', '还没接触过任何平台', '跳过'] };
const verbose = { ...clean, text: '三派在第一步先花不花钱上分歧明显：系统培训派主张先学摸底，低成本派主张边做边学。现在需要了解你的客观条件。' };

async function mocked(outputs, work) {
  const original = globalThis.fetch, savedKey = process.env.DEEPSEEK_API_KEY, requests = [];
  process.env.DEEPSEEK_API_KEY = 'test-only';
  globalThis.fetch = async (_url, options) => {
    requests.push(JSON.parse(options.body));
    assert.ok(outputs.length, 'rewrite must remain bounded');
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(outputs.shift()) } }] }) };
  };
  try { await work(requests); } finally {
    globalThis.fetch = original;
    if (savedKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = savedKey;
  }
}

test('short camp analysis and long text need rewrite; clear questions and done pass', () => {
  assert.equal(needsQuestionRewrite('gap', verbose), true);
  assert.equal(needsQuestionRewrite('gap', { text: '背景'.repeat(41) }), true);
  assert.equal(needsQuestionRewrite('intake', { questions: [verbose] }), true);
  assert.equal(needsQuestionRewrite('gap', clean), false);
  assert.equal(needsQuestionRewrite('gap', { done: true }), false);
  assert.equal(needsQuestionRewrite('assess', { contradictions: [] }), false);
});

test('learning gap rewrites analysis while retaining the actual question, options and fact identity', async () => {
  await mocked([verbose, clean], async requests => {
    assert.deepEqual((await runHost(session, input)).result, clean);
    assert.equal(requests.length, 2);
    assert.match(requests[1].messages[0].content, /不要复述阵营观点/);
    assert.deepEqual(JSON.parse(requests[1].messages[1].content).previous, verbose);
  });
  await mocked([clean], async requests => {
    assert.deepEqual((await runHost(session, input)).result, clean);
    assert.equal(requests.length, 1);
  });
});

test('repeated analysis or disappearing questions cannot be published', async () => {
  for (const invalid of [verbose, { done: true }]) {
    await mocked([verbose, invalid], async requests => {
      await assert.rejects(runHost(session, input), /已拦截展示/);
      assert.equal(requests.length, 2);
    });
  }
});

test('initial learning questions use the same rewrite guard and cannot lose questions', async () => {
  await mocked([{ questions: [verbose] }, { questions: [clean] }], async requests => {
    const result = await learningIntake(session, input);
    assert.equal(result.questions[0].text, clean.text);
    assert.deepEqual(result.questions[0].choices, clean.choices);
    assert.equal(requests.length, 2);
  });
  await mocked([{ questions: [verbose] }, { questions: [] }], async () => {
    await assert.rejects(learningIntake(session, input), /已拦截展示/);
  });
});
