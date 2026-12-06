import { createHash } from "node:crypto";
import { apiKey as openaiApiKey, model as openaiModel, baseUrl as openaiBaseUrl, port } from './server/config.mjs';
import { discussionApi } from './server/discussion-api.mjs';
import { createReadStream, readFileSync } from "node:fs";
import { access, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawn } from "node:child_process";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

function loadDotEnv(filePath) {
  try {
    const source = readFileSync(filePath, "utf8");
    source.split(/\r?\n/).forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const separator = trimmed.indexOf("=");
      if (separator < 1) return;
      const key = trimmed.slice(0, separator).trim();
      let value = trimmed.slice(separator + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      if (process.env[key] == null) process.env[key] = value;
    });
  } catch (error) {
    if (error.code !== "ENOENT") console.warn(`读取 .env 失败：${error.message}`);
  }
}

loadDotEnv(path.join(projectRoot, ".env"));
const cliPath = process.env.ZHIHU_CLI_PATH || (
  process.platform === "win32"
    ? path.join(process.env.LOCALAPPDATA || "", "ZhihuCLI", "current", "zhihu-cli.exe")
    : path.join(process.env.ZHIHU_CLI_HOME || path.join(projectRoot, ".render", "zhihu-cli"), "current", "zhihu-cli")
);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function fail(code, message, status = 500) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function questionIdFromUrl(value = "") {
  const match = String(value).match(/\/question\/(\d+)/);
  return match ? match[1] : "";
}

function stableId(prefix, value) {
  return `${prefix}-${createHash("sha1").update(String(value)).digest("hex").slice(0, 16)}`;
}

function ensureQuery(value, label) {
  const query = String(value || "").trim();
  if (!query) throw fail("INVALID_QUERY", `${label}不能为空。`, 400);
  if (query.length > 200) throw fail("INVALID_QUERY", `${label}不能超过 200 个字符。`, 400);
  return query;
}

function ensureQuestionUrl(value) {
  if (!value) return "";
  let parsed;
  try { parsed = new URL(value); } catch { throw fail("INVALID_URL", "知乎问题链接格式不正确。", 400); }
  if (parsed.protocol !== "https:" || parsed.hostname !== "www.zhihu.com" || !questionIdFromUrl(parsed.pathname)) {
    throw fail("INVALID_URL", "只支持 www.zhihu.com 的问题链接。", 400);
  }
  return parsed.toString();
}

function parseCliOutput(stdout, stderr, exitCode) {
  const output = stdout.trim();
  if (exitCode !== 0) {
    let detail = stderr.trim();
    try {
      const parsed = JSON.parse(output);
      detail = parsed?.error?.message || parsed?.Message || detail;
      if (parsed.Code === 30002) throw fail('ZHIHU_QUOTA_EXCEEDED', '知乎接口额度已用尽，请在额度恢复后重试。', 429);
    } catch (error) { if (error.code === 'ZHIHU_QUOTA_EXCEEDED') throw error; }
    throw fail("ZHIHU_CLI_FAILED", detail || "知乎 CLI 调用失败。", 502);
  }
  try { return JSON.parse(output); } catch {
    throw fail("ZHIHU_INVALID_RESPONSE", "知乎 CLI 返回了无法解析的结果。", 502);
  }
}

function runCli(args, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const child = spawn(cliPath, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      child.kill();
      if (!settled) {
        settled = true;
        reject(fail("ZHIHU_TIMEOUT", "知乎接口响应超时，请稍后再试。", 504));
      }
    }, timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(fail("ZHIHU_CLI_UNAVAILABLE", `找不到知乎 CLI：${error.message}`, 503));
      }
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        try { resolve(parseCliOutput(stdout, stderr, exitCode)); } catch (error) { reject(error); }
      }
    });
  });
}

function requireSuccess(payload) {
  if (payload?.Code === 30002) throw fail('ZHIHU_QUOTA_EXCEEDED', '知乎接口额度已用尽，请在额度恢复后重试。', 429);
  if (!payload || payload.Code !== 0 || payload.Message !== "success") {
    throw fail("ZHIHU_API_FAILED", payload?.Message || "知乎接口返回失败。", 502);
  }
  return payload.Data || {};
}

function numberFrom(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue;
    const number = typeof value === "number" ? value : Number(String(value ?? "").replace(/[,，]/g, ""));
    if (Number.isFinite(number)) return number;
  }
  return null;
}

function textFrom(...values) {
  for (const value of values) {
    const text = String(value ?? "").replace(/<[^>]*>/g, "").trim();
    if (text) return text;
  }
  return "";
}

async function readJsonBody(request, maxBytes = 24000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw fail("REQUEST_TOO_LARGE", "回答内容过长，无法生成总结。", 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw fail("INVALID_JSON", "请求内容不是有效 JSON。", 400); }
}

function cleanSummaryPayload(value) {
  const summary = textFrom(value?.summary).slice(0, 500);
  const keyPoints = Array.isArray(value?.keyPoints) ? value.keyPoints.map((item) => textFrom(item).slice(0, 180)).filter(Boolean).slice(0, 5) : [];
  const suitableFor = textFrom(value?.suitableFor).slice(0, 220);
  if (!summary) throw fail("MODEL_INVALID_RESPONSE", "模型没有返回有效的回答总结。", 502);
  return { summary, keyPoints, suitableFor };
}

async function summarizeAnswer(request) {
  if (!openaiApiKey) throw fail("SUMMARY_NOT_CONFIGURED", "尚未配置 OPENAI_API_KEY，暂时无法生成 Agent 总结。", 503);
  const body = await readJsonBody(request);
  const title = ensureQuery(body?.title, "回答标题");
  const content = textFrom(body?.content);
  if (content.length < 20) throw fail("INVALID_ANSWER", "回答内容太短，无法生成可靠总结。", 400);
  const prompt = `请总结下面这条知乎回答。只根据原文，不要补充原文没有的事实。返回严格 JSON，不要 Markdown，不要代码围栏，字段必须是 summary、keyPoints、suitableFor。summary 用 1-2 句话说明核心结论；keyPoints 是 2-4 条关键观点；suitableFor 说明适合什么情况或人群。\n\n回答标题：${title}\n\n回答正文：${content.slice(0, 12000)}`;
  let response;
  try {
    response = await fetch(`${openaiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: openaiModel, temperature: 0.2, messages: [{ role: "system", content: "你是严谨的中文回答总结 Agent。" }, { role: "user", content: prompt }] })
    });
  } catch (error) { throw fail("SUMMARY_NETWORK_ERROR", `总结服务连接失败：${error.message}`, 502); }
  let payload;
  try { payload = await response.json(); } catch { throw fail("SUMMARY_INVALID_RESPONSE", "总结服务返回了无法解析的结果。", 502); }
  if (!response.ok) throw fail("SUMMARY_API_FAILED", payload?.error?.message || "总结服务请求失败。", 502);
  const raw = payload?.choices?.[0]?.message?.content || "";
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw fail("MODEL_INVALID_RESPONSE", "模型返回格式无法识别。", 502); }
  return { ok: true, model: openaiModel, ...cleanSummaryPayload(parsed) };
}

function avatarFrom(item) {
  return String(item.AuthorAvatarUrl || item.AuthorAvatarURL || item.AuthorAvatar || item.AvatarUrl || "").trim();
}

function normalizeQuestion(item) {
  const url = String(item.Url || "");
  return {
    id: stableId("zhihu-question", url),
    title: String(item.Title || "未命名知乎问题").replace(/\s+-\s+知乎\s*$/, ""),
    source: "知乎问题 · 实时结果",
    sourceUrl: url,
    answerCount: numberFrom(item.AnswerCount, item.AnswerNum, item.AnswerCountValue),
    experienceCount: 0,
    updatedAt: "刚刚",
    status: "知乎结果"
  };
}

function normalizeSearchItem(item, questionId, questionTitle) {
  const sourceUrl = String(item.Url || "");
  const itemQuestionId = questionIdFromUrl(sourceUrl);
  if (questionId && itemQuestionId && itemQuestionId !== questionId) return [];
  if (questionId && !itemQuestionId) return [];

  const answerId = stableId("zhihu-answer", sourceUrl || item.ContentID);
  const answer = {
    id: answerId,
    questionId: questionTitle,
    type: "answer",
    source: "zhihu",
    tag: "知乎回答",
    title: String(item.Title || "知乎回答"),
    content: textFrom(item.ContentText, item.Summary),
    summary: textFrom(item.Summary, item.ContentText),
    contentKind: textFrom(item.ContentText) ? "partial" : "summary",
    author: String(item.AuthorName || "知乎用户"),
    avatarUrl: avatarFrom(item),
    sourceLabel: "知乎回答 · 实时搜索",
    sourceUrl,
    likes: numberFrom(item.VoteUpCount),
    commentCount: numberFrom(item.CommentCount, item.CommentNum),
    relevance: null,
    stance: "neutral",
    stanceLabel: "知乎原始观点",
    addedBy: "zhihu"
  };
  const comments = Array.isArray(item.CommentInfoList) ? item.CommentInfoList.map((comment, index) => {
    const content = String(comment.Content || "").trim();
    if (!content) return null;
    return {
      id: stableId("zhihu-comment", `${sourceUrl}-${index}-${content}`),
      questionId: questionTitle,
      type: "comment",
      parentPostId: answerId,
      source: "zhihu",
      tag: "精选评论",
      title: content.length > 30 ? `${content.slice(0, 30)}…` : content,
      content,
      summary: content,
      contentKind: "comment",
      author: "知乎精选评论",
      avatarUrl: avatarFrom(comment),
      sourceLabel: "知乎评论 · 实时搜索",
      sourceUrl,
      likes: null,
      relevance: null,
      stance: "neutral",
      stanceLabel: "知乎原始观点",
      addedBy: "zhihu"
    };
  }).filter(Boolean) : [];
  return [answer, ...comments];
}

function normalizeAnswerSummary(item, questionId) {
  const sourceUrl = String(item.Url || "");
  return {
    id: stableId("zhihu-answer", sourceUrl || item.ContentToken),
    questionId,
    type: "answer",
    source: "zhihu",
    tag: "回答摘要",
    title: "知乎问题下的回答摘要",
    content: textFrom(item.ContentText, item.Summary),
    summary: textFrom(item.Summary, item.ContentText),
    contentKind: "summary",
    author: String(item.AuthorName || "知乎回答"),
    avatarUrl: avatarFrom(item),
    sourceLabel: "知乎回答 · 问题回答摘要",
    sourceUrl,
    likes: null,
    commentCount: numberFrom(item.CommentCount, item.CommentNum),
    relevance: null,
    stance: "neutral",
    stanceLabel: "知乎原始观点",
    addedBy: "zhihu"
  };
}

async function getQuestions(url) {
  const query = ensureQuery(url.searchParams.get("q"), "问题");
  const payload = await runCli(["search", "zhihu", "--query", query, "--count", "10"]);
  const data = requireSuccess(payload);
  const questionItems = [];
  const seen = new Set();
  for (const item of (Array.isArray(data.Items) ? data.Items : [])) {
    const questionId = questionIdFromUrl(String(item.Url || ""));
    if (!questionId || seen.has(questionId)) continue;
    seen.add(questionId);
    questionItems.push({ ...item, Url: `https://www.zhihu.com/question/${questionId}` });
  }
  return {
    ok: true,
    source: "zhihu",
    items: questionItems.map(normalizeQuestion)
  };
}

async function getEvidence(url) {
  const query = ensureQuery(url.searchParams.get("query"), "搜索内容");
  const selectedUrl = ensureQuestionUrl(url.searchParams.get("questionUrl"));
  const selectedId = questionIdFromUrl(selectedUrl);
  const count = Math.max(1, Math.min(10, Number(url.searchParams.get('count')) || 10));
  const payload = await runCli(["search", "zhihu", "--query", query, "--count", String(count)]);
  const data = requireSuccess(payload);
  let items = (Array.isArray(data.Items) ? data.Items : [])
    .flatMap((item) => normalizeSearchItem(item, selectedId, query));

  if (selectedUrl && !items.length) {
    const answerPayload = await runCli(["question", "answers", "--question-url", selectedUrl, "--limit", "20"]);
    const answerData = requireSuccess(answerPayload);
    items = (Array.isArray(answerData.Items) ? answerData.Items : []).map((item) => normalizeAnswerSummary(item, selectedId));
  }

  const unique = [...new Map(items.map((item) => [`${item.type}:${item.sourceUrl}:${item.content}`, item])).values()];
  const answerCount = numberFrom(data.AnswerCount, data.TotalAnswerCount, data.Question?.AnswerCount, ...((Array.isArray(data.Items) ? data.Items : []).map((item) => item.AnswerCount)));
  return {
    ok: true,
    source: "zhihu",
    questionUrl: selectedUrl || null,
    questionId: selectedId || null,
    query,
    answerCount,
    items: unique,
    meta: { searchHashId: data.SearchHashId || null, returned: unique.length, strictQuestionMatch: Boolean(selectedId) }
  };
}

function cleanResource(item) {
  const rawUrl = String(item.Url || "").trim();
  if (!rawUrl || !/zhihu\.com\//.test(rawUrl)) return null;
  const title = String(item.Title || "").replace(/\s+-\s+知乎\s*$/, "").trim();
  if (!title) return null;
  const isArticle = String(item.ContentType || "").toLowerCase() === "article";
  return {
    type: isArticle ? "文章" : "回答",
    title,
    source: `知乎 · ${String(item.AuthorName || "知乎用户")}`,
    likes: String(item.VoteUpCount == null ? 0 : item.VoteUpCount),
    url: rawUrl.split("?")[0]
  };
}

async function getResources(url) {
  const query = ensureQuery(url.searchParams.get("query"), "搜索内容");
  const payload = await runCli(["search", "zhihu", "--query", query, "--count", "10"]);
  const data = requireSuccess(payload);
  // 去重（按 url）+ 过滤无效 + 截断；一次最多返回 8 条，保证节点信息面够宽
  const seen = new Set();
  const items = (Array.isArray(data.Items) ? data.Items : [])
    .map(cleanResource)
    .filter(Boolean)
    .filter((it) => (seen.has(it.url) ? false : (seen.add(it.url), true)))
    .slice(0, 8);
  return { ok: true, source: "zhihu", query, items };
}

async function serveStatic(request, response, pathname) {
  const segments = pathname.split(/[\\/]/);
  if (segments.some((part) => part.startsWith('.')) || /^(?:\/scratch\/|\/server(?:\/|\.))/.test(pathname)) {
    return sendJson(response, 404, { error: { code: "NOT_FOUND", message: "资源不存在。" } });
  }
  const relativePath = pathname === "/" ? "login.html" : pathname.slice(1);
  const filePath = path.resolve(projectRoot, relativePath);
  if (!filePath.startsWith(`${projectRoot}${path.sep}`)) return sendJson(response, 403, { error: { code: "FORBIDDEN", message: "禁止访问该路径。" } });
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("not file");
    response.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
    createReadStream(filePath).pipe(response);
  } catch {
    sendJson(response, 404, { error: { code: "NOT_FOUND", message: "资源不存在。" } });
  }
}

const server = createServer(async (request, response) => {
  const forwardedProto = String(request.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const requestProtocol = forwardedProto === "https" ? "https" : "http";
  const requestHost = request.headers["x-forwarded-host"] || request.headers.host || "localhost";
  const requestUrl = new URL(request.url || "/", `${requestProtocol}://${requestHost}`);
  try {
    if (request.method === "OPTIONS") {
      response.writeHead(204, { "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" });
      response.end();
      return;
    }
    const origin = request.headers.origin;
    if (origin) {
      let originHost = '';
      try { originHost = new URL(origin).host; } catch {}
      const requestHosts = [requestHost, request.headers.host].filter(Boolean).map((host) => String(host).split(',')[0].trim());
      if (!originHost || !requestHosts.includes(originHost)) throw fail('FORBIDDEN', '请求来源不匹配。', 403);
    }
    if (requestUrl.pathname === '/api/status' || requestUrl.pathname.startsWith('/api/jobs/') || requestUrl.pathname === '/api/discussions' || requestUrl.pathname.startsWith('/api/agents/') || requestUrl.pathname.startsWith('/api/learning/')) {
      return sendJson(response, 200, await discussionApi(request, requestUrl, getEvidence));
    }
    if (request.method === "POST" && requestUrl.pathname === "/api/answer-summary") return sendJson(response, 200, await summarizeAnswer(request));
    if (request.method !== "GET") throw fail("METHOD_NOT_ALLOWED", "仅支持 GET 请求。", 405);
    if (requestUrl.pathname === "/api/zhihu/questions") return sendJson(response, 200, await getQuestions(requestUrl));
    if (requestUrl.pathname === "/api/zhihu/evidence") return sendJson(response, 200, await getEvidence(requestUrl));
    if (requestUrl.pathname === "/api/zhihu/resources") return sendJson(response, 200, await getResources(requestUrl));
    return serveStatic(request, response, decodeURIComponent(requestUrl.pathname));
  } catch (error) {
    sendJson(response, error.status || 500, { ok: false, error: { code: error.code || "SERVER_ERROR", message: error.message || "服务异常。" } });
  }
});

await access(cliPath).catch(() => {
  console.warn(`知乎 CLI 不可用：${cliPath}`);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`知途辩场已启动：http://127.0.0.1:${port}`);
  console.log(`知乎 CLI：${cliPath}`);
});
