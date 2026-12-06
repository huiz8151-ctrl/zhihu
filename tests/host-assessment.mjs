import test from 'node:test';
import assert from 'node:assert/strict';
import { runHost } from '../server/agents.mjs';
import hostResponse from '../host-response.js';

const session = { council: { session: { question: '考研还是考公？' }, roles: [], posts: [] },
  messages: [{ id: 'published', roleId: 'a', bubbles: ['先筛岗位再决定。'] }] };
const input = { task: 'assess', publicMessageIds: ['published'], context: { version: 1 }, round: 3 };
const valid = { consensus: false, contradictions: [{ point: '报考路线不同', roleIds: ['a', 'b'] }] };

async function withModel(outputs, work) {
  const originalFetch = globalThis.fetch, savedKey = process.env.DEEPSEEK_API_KEY;
  const requests = [];
  process.env.DEEPSEEK_API_KEY = 'test-only';
  globalThis.fetch = async (_url, options) => {
    requests.push(JSON.parse(options.body));
    assert.ok(outputs.length, 'model retry remains bounded');
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop',
      message: { content: JSON.stringify(outputs.shift()) } }] }) };
  };
  try { await work(requests); }
  finally {
    globalThis.fetch = originalFetch;
    if (savedKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = savedKey;
  }
}

test('schema drift is rejected without inventing consensus or contradictions', () => {
  for (const value of [{}, { consensus: 'false', contradictions: [] }, { consensus: false }]) {
    assert.throws(() => hostResponse.normalizeHostResult('assess', value), { code: 'HOST_ASSESS_INVALID' });
  }
  assert.deepEqual(hostResponse.normalizeHostResult('assess', { assess: valid }), valid);
});

test('valid JSON with wrong fields retries only host assessment using the same public context', async () => {
  await withModel([{ summary: '仍有分歧' }, { assess: valid }], async (requests) => {
    const result = await runHost(session, input);
    assert.deepEqual(result.result, valid);
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[0].messages[1], requests[1].messages[1]);
    assert.match(requests[1].messages[0].content, /上次assess返回结构不合格/);
    assert.equal(session.messages.length, 1);
  });
});

test('valid assessment takes one call; repeated schema failure stops after two', async () => {
  await withModel([valid], async (requests) => {
    assert.deepEqual((await runHost(session, input)).result, valid);
    assert.equal(requests.length, 1);
  });
  await withModel([{}, { consensus: 'true', contradictions: [] }], async (requests) => {
    await assert.rejects(runHost(session, input), { code: 'HOST_ASSESS_INVALID' });
    assert.equal(requests.length, 2);
    assert.equal(session.messages.length, 1);
  });
});
