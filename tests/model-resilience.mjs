import test from 'node:test';
import assert from 'node:assert/strict';
import { generateJson } from '../server/deepseek.mjs';
import { extractPosts } from '../server/extraction.mjs';

test('model JSON retries malformed output, accepts fenced objects and rejects empty or truncated output', async () => {
  const original = globalThis.fetch;
  const savedKey = process.env.DEEPSEEK_API_KEY;
  process.env.DEEPSEEK_API_KEY ||= 'test-only';
  let calls = 0, outputs = ['{"broken":', '{"ok":true}'];
  globalThis.fetch = async () => {
    calls++;
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: outputs.shift() } }] }) };
  };
  try {
    assert.deepEqual(await generateJson('test', {}), { ok: true });
    assert.equal(calls, 2);
    outputs = ['```json\n{"ok":true}\n```'];
    assert.deepEqual(await generateJson('test', {}), { ok: true });
    for (const content of ['', 'null', '[]', '{"broken":']) {
      outputs = [content, content];
      await assert.rejects(generateJson('test', {}), { code: 'MODEL_JSON_INVALID' });
    }
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ choices: [
      { finish_reason: 'length', message: { content: '{"ok":true}' } }
    ] }) });
    await assert.rejects(generateJson('test', {}), { code: 'MODEL_JSON_INVALID' });
  } finally {
    globalThis.fetch = original;
    if (savedKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = savedKey;
  }
});

test('one invalid extraction keeps other posts and preserves failed source without invented advice', async () => {
  const posts = ['a', 'bad', 'c', 'd'].map((id) => ({ post_id: id, content: id, content_scope: 'snippet' }));
  const progress = [];
  const result = await extractPosts(posts, '选择？', (p) => progress.push(p), async (_prompt, input) => {
    if (input.content === 'bad') throw Object.assign(new Error('invalid'), { code: 'MODEL_JSON_INVALID' });
    return { recommendation: input.content, evidence_refs: [{ field: 'recommendation', quote: input.content }] };
  });
  assert.equal(result.length, 4);
  assert.equal(result.filter((e) => e.recommendation).length, 3);
  const failed = result.find((e) => e.post_id === 'bad');
  assert.equal(failed.extraction_status, 'failed');
  assert.equal(failed.recommendation, null);
  assert.deepEqual(failed.evidence_refs, []);
  assert.equal(progress.at(-1).completed, 4);
  await assert.rejects(extractPosts(posts, '选择？', () => {}, async () => {
    throw Object.assign(new Error('missing credentials'), { status: 503 });
  }), /missing credentials/);
});
test('eight extraction workers refill immediately without waiting for a slow batch member', async () => {
  let active = 0, maximum = 0, releaseFirst, firstDone = false, ninthStartedBeforeFirstDone = false;
  const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
  const posts = Array.from({ length: 12 }, (_, i) => ({ post_id: String(i), content: String(i) }));
  const result = await extractPosts(posts, '问题', () => {}, async (_prompt, input) => {
    active++; maximum = Math.max(maximum, active);
    if (input.content === '8') { ninthStartedBeforeFirstDone = !firstDone; releaseFirst(); }
    if (input.content === '0') { await firstGate; firstDone = true; }
    else await new Promise((resolve) => setImmediate(resolve));
    active--; return {};
  });
  assert.equal(maximum, 8);
  assert.ok(ninthStartedBeforeFirstDone);
  assert.deepEqual(result.map((e) => e.post_id), posts.map((p) => p.post_id));
});
