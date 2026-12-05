import { generateJson } from './deepseek.mjs';
import hostResponse from '../host-response.js';
import { QUESTION_RULE, needsQuestionRewrite } from './host-question.mjs';
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
export function validateNodes(nodes, allowedIds, previousKeys = []) {
  if (!Array.isArray(nodes)) throw new Error('学习节点必须为数组。');
  if (nodes.length > 16) throw new Error('学习节点超过上限，请合并重复节点。');
  const result = nodes.map((node) => ({
    key: text(node.key, 48), name: text(node.name, 28), phase: text(node.phase, 16),
    desc: text(node.desc, 180), deliverable: text(node.deliverable, 100),
    deps: [...new Set(Array.isArray(node.deps) ? node.deps : [])],
    sourceIds: [...new Set(Array.isArray(node.sourceIds) ? node.sourceIds : [])]
  }));
  const previous = previousKeys.map(n => typeof n === 'string' ? { key: n, deps: [] } : n);
  const keys = new Set([...previous.map(n => n.key), ...result.map((n) => n.key)]);
  if (new Set(result.map((n) => n.key)).size !== result.length) throw new Error('学习节点标识重复。');
  for (const node of result) {
    if (!node.key || !node.name || !node.deliverable || !node.sourceIds.length
      || node.sourceIds.some((id) => !allowedIds.has(id)) || node.deps.some((id) => !keys.has(id) || id === node.key)) {
      throw new Error('学习节点缺少依据或包含未授权来源、无效依赖。');
    }
  }
  const visited = new Set(), visiting = new Set(), map = new Map([...previous, ...result].map((n) => [n.key, n]));
  function visit(key) {
    if (visiting.has(key)) throw new Error('学习节点依赖形成循环。');
    if (visited.has(key)) return;
    visiting.add(key); (map.get(key)?.deps || []).forEach(visit); visiting.delete(key); visited.add(key);
  }
  map.forEach((n) => visit(n.key)); return result;
}
export async function learningIntake(session, input, report = () => {}) {
  report({ stage: 'learning-intake', label: '正在准备学习问题卡' });
  let result = await generateJson(`你是学习讨论的主持人。根据用户问题，一次提出最多4个会影响学习路径的个人情况问题。
已经在问题或conditions中说清的信息不要再问。可询问目标成果、已有基础、每周可投入时间、真实任务和限制；不要让用户替阵营选技术路线。
每题只写一个对象清楚、可直接回答的问题，最多80字、两句话；必要背景简短交代，不复述阵营观点、矛盾分析或内部提问理由。
返回{questions:[{text,choices:[]}]}，每题2至5个简洁互斥选项，允许用户补写答案与跳过。“不确定”“不便回答”“跳过”等同类非回答选项统一只写一个“跳过”。问题充分时可少于4题，不机械凑数。`, {
    question: session.council.session.question, conditions: input.context?.known || []
  }, 1600);
  if (!Array.isArray(result.questions) || result.questions.length > 4) throw new Error('学习问题卡格式不合格。');
  if (needsQuestionRewrite('intake', result)) {
    const previous = result;
    result = await generateJson(`重写学习问题卡。${QUESTION_RULE}保留原来的问题数量、询问事实和选项含义，不增删题目。返回{questions:[{text,choices:[]}]}。`, {
      question: session.council.session.question, conditions: input.context?.known || [], previous
    }, 1600);
    if (!Array.isArray(result.questions) || result.questions.length !== previous.questions.length || needsQuestionRewrite('intake', result)) {
      throw new Error('学习问题仍不够清楚简洁，已拦截展示，请重试。');
    }
  }
  return { questions: result.questions.map((q, i) => {
    const choices = hostResponse.normalizeChoices(q.choices).map(c => text(c, 55)).slice(0, 5);
    if (!text(q.text, 100) || choices.length < 2) throw new Error('学习问题缺少清楚的备选答案。');
    return { id: `learning-q${i + 1}`, text: text(q.text, 100), choices };
  }) };
}
export async function learningConclusion(session, input, report = () => {}) {
  report({ stage: 'learning-path', label: '主持人正在整理学习路径与行动卡' });
  const published = session.messages.filter((m) => input.publicMessageIds?.includes(m.id));
  const allowedIds = new Set(published.flatMap((m) => [m.source?.id, ...(m.citations || []).map((s) => s.id)]).filter(Boolean));
  const packet = { question: session.council.session.question, conditions: input.context,
    decision: input.decision, published: published.map(({ roleId, bubbles, verdict, learningNodes, citations }) => ({ roleId, bubbles, verdict, learningNodes,
      citations: citations?.map(({ id, content }) => ({ id, quote: content })) })) };
  if (!allowedIds.size) throw new Error('还没有可追溯的讨论依据，不能生成学习路径。');
  const raw = await generateJson(`根据已审核的公开讨论整理学习路径。只读已公开引用，不补写材料或编造经历。
返回{nodes:[{key,name,phase,desc,deliverable,deps:[],sourceIds:[]}],action:{overview,firstStep,target,nextStep,caveat}}。
合并重复知识点，只保留适用于用户条件的建议。节点4至12个为宜，材料不足可更少，每个节点必须有可核对的公开sourceIds与具体交付物。
deps表示实际前置知识，允许分支、并行和汇合，没有真实依赖就留空，禁止强制串成单线。不能推测学习时长与难度。
行动卡每项最多60字，用日常语言说明先学什么、做到什么程度、下一步做什么。caveat最多40字，可为空。
overview是卡片第一行的学习顺序概要，最多60字，用2至5个具体行动短语通过“ → ”连接，让用户一眼看清先做什么、然后做什么、最后做什么。概要必须来自本次讨论并与firstStep、target、nextStep一致；不要写“接下来这样学”“学习路线”等空标题。步骤数量按实际建议确定，不凑步骤，不引入新建议或虚构学习阶段；同时进行的事情放在同一个短语中，有条件才做的事情写清条件，不能将并行知识节点强行排成先后顺序。
如果decision.consensus不是true，必须在caveat说明尚有分歧，不得宣称全体一致。`, packet, 3600);
  const nodes = validateNodes(raw.nodes, allowedIds);
  if (!nodes.length) throw new Error('学习路径缺少知识节点。');
  const action = raw.action || {};
  const overviewSteps = typeof action.overview === 'string' ? action.overview.split('→').map(s => s.trim()) : [];
  if (action.overview?.length > 60 || overviewSteps.length < 2 || overviewSteps.length > 5 ||
    overviewSteps.some(s => !s || /接下来这样学/.test(s))) throw new Error('学习行动卡缺少清楚简短的学习顺序概要。');
  action.overview = overviewSteps.join(' → ');
  for (const key of ['firstStep', 'target', 'nextStep']) {
    if (typeof action[key] !== 'string' || !action[key].trim() || action[key].length > 60) throw new Error('学习行动卡缺少清楚简短的行动。');
  }
  if (!input.decision?.consensus && !text(action.caveat, 40)) action.caveat = '各方仍有分歧，先按当前证据更充分的建议推进。';
  if (input.decision?.complete === false) action.caveat = `部分阵营未完成复核；${action.caveat || '当前学习安排仅供先行尝试。'}`;
  return { nodes, action: { ...action, caveat: text(action.caveat, 40) }, packet: {
    actor: '学习主持 Agent', allowed: packet, blocked: ['他方完整材料', '未公开草稿', '收藏与浏览记录'] } };
}
