import { randomUUID } from 'node:crypto';
import { retrieveCouncil } from './retrieval.mjs';
import { runTurn, runHost } from './agents.mjs';
import { model } from './config.mjs';
import { learningIntake, learningConclusion } from './learning.mjs';
const jobs = new Map(), sessions = new Map();
function problem(message, status = 400) { return Object.assign(new Error(message), { status }); }
async function readBody(request) {
  let body = '';
  for await (const part of request) {
    body += part;
    if (Buffer.byteLength(body) > 64000) throw problem('请求内容过长。', 413);
  }
  try { return JSON.parse(body); } catch { throw problem('请求格式错误。'); }
}
function startJob(work) {
  for (const [id, job] of jobs) if (Date.now() - job.created > 3600000) jobs.delete(id);
  if (jobs.size >= 200) throw problem('任务过多，请稍后再试。', 429);
  const id = randomUUID();
  const job = { state: 'running', created: Date.now() };
  jobs.set(id, job);
  const report = (progress) => Object.assign(job, { progress });
  Promise.resolve().then(() => work(report)).then((result) => Object.assign(job, { state: 'done', result }),
    (error) => Object.assign(job, { state: 'failed', error: { message: error.message, code: error.code || 'DISCUSSION_FAILED' } }));
  return { ok: true, jobId: id };
}
export async function discussionApi(request, url, getEvidence) {
  if (url.pathname === '/api/status') return { ok: true, model,
    deepseekConfigured: Boolean(process.env.DEEPSEEK_API_KEY), zhihuConfigured: Boolean(process.env.ZHIHU_ACCESS_SECRET) };
  if (request.method === 'GET' && url.pathname.startsWith('/api/jobs/')) {
    const job = jobs.get(url.pathname.split('/').pop());
    if (!job) throw problem('任务已过期，请重新发起讨论。', 404);
    return { ok: true, ...job };
  }
  if (request.method !== 'POST') throw problem('仅支持POST请求。', 405);
  const input = await readBody(request);
  if (url.pathname === '/api/discussions') {
    const question = String(input.question || '').trim();
    if (!question || question.length > 200) throw problem('问题需在1至200字之间。');
    return startJob(async (report) => {
      const council = await retrieveCouncil(question, getEvidence, report);
      if (sessions.size >= 50) sessions.delete(sessions.keys().next().value);
      sessions.set(council.session.session_id, { council, messages: [] });
      return council;
    });
  }
  const session = sessions.get(input.sessionId);
  if (!session) throw problem('讨论会话已过期，请新建讨论。', 410);
  if (url.pathname === '/api/learning/intake') return startJob((report) => learningIntake(session, input, report));
  if (url.pathname === '/api/learning/path') return startJob((report) => learningConclusion(session, input, report));
  if (url.pathname === '/api/agents/turn') return startJob((report) => runTurn(session, input, report));
  if (url.pathname === '/api/agents/host') return startJob((report) => runHost(session, input, report));
  throw problem('接口不存在。', 404);
}
