import { generateJson } from './deepseek.mjs';
import { ROLE, AUDIT, HOST } from './prompts.mjs';
import { randomUUID } from 'node:crypto';
import hostResponse from '../host-response.js';
import { QUESTION_RULE, needsQuestionRewrite } from './host-question.mjs';
import { speechIssues, usedEvidence } from './speech.mjs';
import { validateNodes } from './learning.mjs';
import { AUDIT_VERSION, classifyAudit, formatIssues } from './audit-policy.mjs';
import { prepareFormat } from './turn-format.mjs';
import { saveDiagnostic } from './diagnostics.mjs';
import { requiresPublicReview, silenceUnchangedReview } from './review-policy.mjs';
export const publicMessages = (session, input) => session.messages.filter((m) => input.publicMessageIds?.includes(m.id));
export function effectiveConfig(config = {}) {
  const number = (k, fallback, min, max) => Math.max(min, Math.min(max, Number.isFinite(Number(config[k])) ? Number(config[k]) : fallback));
  return { maxBubbleChars: number('maxBubbleChars', 60, 28, 60), maxTurnChars: number('maxTurnChars', 100, 60, 120),
    maxTurnBubbles: number('maxTurnBubbles', 2, 1, 2), maxAuditRetries: number('maxAuditRetries', 2, 0, 2),
    rules: { ...config.rules } };
}
export function rolePacket(council, roleId, context, published, task, feedback, userSourceIds = []) {
  const role = council.roles.find((r) => r.id === roleId);
  if (!role) throw Object.assign(new Error('角色不存在。'), { status: 400 });
  const ids = new Set(role.basis_experience_ids);
  return { question: council.session.question, role, context, task, feedback,
    userInjectedMaterials: council.posts.filter((p) => userSourceIds.includes(p.post_id)).map((p) => ({ ...p, sourceId: p.post_id, citationOptions: [p.content.slice(0, 240)] })),
    ownCampExperiences: council.experiences.filter((e) => ids.has(e.experience_id)).map((e) => ({
      ...e, ...council.posts.find((p) => p.post_id === e.post_id), sourceId: e.post_id,
      citationOptions: e.evidence_refs?.map((r) => r.quote) || [] })),
    publicChatAndQuotes: published.map(({ id, roleId, bubbles, verdict, contextVersion, source, citations }) => ({
      id, roleId, bubbles, verdict, contextVersion, citation: source ? { id: source.id, quote: source.content } : null,
      citations: citations?.map((s) => ({ id: s.id, quote: s.content })) })) };
}
export async function runTurn(session, input, report = () => {}) {
  const { council } = session;
  const config = effectiveConfig(input.config);
  const published = publicMessages(session, input);
  const logs = [], accessLogs = [];
  const turnId = randomUUID();
  let feedback = [], previousDraft = null;
  const revisionHistory = [];
  const role = council.roles.find((r) => r.id === input.roleId);
  const task = { ...input.task, requirePublicStatement: input.task?.mode === 'review' &&
    requiresPublicReview(published, input.roleId, input.context?.version) };
  for (let attempt = 1; attempt <= config.maxAuditRetries + 1; attempt++) {
    report({ stage: 'drafting', label: attempt === 1 ? `${role.name}正在结合经验组织回答` : `${role.name}正在修改未通过审核的回答`, attempt });
    const packet = rolePacket(council, input.roleId, input.context, published, task, feedback, input.userSourceIds);
    packet.previousDraft = previousDraft;
    packet.revisionHistory = structuredClone(revisionHistory);
    accessLogs.push({ actor: `角色 · ${role.name}`, allowed: packet, blocked: ['他方未公开材料', '他方草稿', '用户收藏和浏览行为'] });
    const learning = input.context?.mode === 'learning';
    const learningRule = learning ? '\n本轮是学习讨论，回答必须结合本阵营真实帖子和用户学习条件。额外返回learningNodes数组，每轮0至2个真正需要的知识节点，不能为凑数重复。字段{key,name,phase,desc,deliverable,deps:[],sourceIds:[]}。key使用稳定英文短标识；deps仅用context.learningGraph已有key或本轮节点key；允许并行与分支，不机械依次串联。sourceIds只能是本轮basisSourceIds或公开发言的引用ID，desc和deliverable必须由这些材料支持。没有依据就返回空数组。不要编造时长或难度。' : '';
    const reviewRule = task.mode === 'review' ? task.requirePublicStatement
      ? '\n本轮是用户补充条件后的公开收束陈述，必须返回speak:true和1至2条bubbles。先独立对照本阵营经验、最新用户条件与先前意见，说明现在建议的行动及决定性理由；此前有反对或保留时，明确现在认可哪部分、为什么适合此用户，或仍保留什么条件。允许维持原判断，不假装改口，不空喊同意，不强制达成一致。即使结论未变，也必须公开说清一次，不能用后台reviewConfirmed或speak:false跳过。verdict保留真实建议及依据，不为凑新观点改写rec或reservation。'
      : '\n本轮再次独立复核。当前条件下已公开陈述过且判断、保留条件、关键依据未变时，可以返回speak:false、reviewConfirmed:true、完整verdict与证据，保留原rec和reservation。实质改变或有新的学习节点时公开说明，不能机械附和。' : '';
    const roleInstruction = ROLE + learningRule + reviewRule + (task.requirePublicStatement
      ? '\n公开陈述要回应前面讨论的一项具体建议：说明你认可它的哪部分，以及本阵营经验和用户条件为何支持；不能认可时说明仍保留的关键问题。不要只把自己的首轮路线再说一遍，也不要只说“同意”。此前没有真实分歧时，不虚构反对或改口过程。' : '');
    const originalDraft = await generateJson(roleInstruction, { ...packet, config }, learning ? 2400 : 1400);
    const reviewDraft = silenceUnchangedReview(originalDraft, { ...task, roleId: role.id }, published,
      [...packet.ownCampExperiences, ...packet.userInjectedMaterials]);
    const draft = await prepareFormat(reviewDraft, config);
    const quiet = draft.speak === false;
    const reviewQuiet = quiet && !task.requirePublicStatement && input.task?.mode === 'review' && draft.reviewConfirmed === true &&
      typeof draft.verdict?.rec === 'string' && draft.verdict.rec.trim() &&
      (typeof draft.verdict?.basis === 'string' && draft.verdict.basis.trim() ||
        Array.isArray(draft.verdict?.basis) && draft.verdict.basis.some(b => typeof b === 'string' && b.trim())) &&
      published.some(m => m.roleId === role.id);
    const bubbles = quiet ? [] : Array.isArray(draft.bubbles) ? draft.bubbles.map(String) : [];
    if (quiet && learning && !draft.learningNodes) draft.learningNodes = [];
    const source = [...packet.ownCampExperiences, ...packet.userInjectedMaterials].find((p) => p.post_id === draft.sourceId || p.experience_id === draft.sourceId);
    if (source) draft.sourceId = source.post_id;
    if (source && Number.isInteger(draft.citationIndex) && source.citationOptions?.[draft.citationIndex]) draft.quote = source.citationOptions[draft.citationIndex];
    const issues = [], suggestions = [];
    if (quiet && !reviewQuiet && (!['r1', 'r2', 'reconcile'].includes(input.task?.mode) || !published.length || typeof draft.noNewReason !== 'string' || !draft.noNewReason.trim())) {
      issues.push({ rule: '发言职责', detail: '当前轮次必须回应，或未说明没有新贡献的依据', fix: '从本阵营材料提出有依据的判断；最终复核和点名追问不能用沉默代替' });
    }
    if (quiet && Array.isArray(draft.learningNodes) && draft.learningNodes.length) {
      issues.push({ rule: '信息增量', detail: '仍有新的知识节点可贡献', fix: '将有依据的新知识点说清楚，或移除重复节点后再判断是否让出发言' });
    }
    if (config.rules.expression !== false) suggestions.push(...speechIssues(bubbles));
    const nodeSourceIds = learning && Array.isArray(draft.learningNodes) ? draft.learningNodes.flatMap(n => Array.isArray(n.sourceIds) ? n.sourceIds : []) : [];
    const basis = usedEvidence({ ...draft, basisSourceIds: [...new Set([...(Array.isArray(draft.basisSourceIds) ? draft.basisSourceIds : []), ...nodeSourceIds])] },
      [...packet.ownCampExperiences, ...packet.userInjectedMaterials]);
    draft.basisSourceIds = basis.map(p => p.post_id);
    let learningNodes = [];
    if (learning) {
      try {
        if (!Array.isArray(draft.learningNodes) || draft.learningNodes.length > 2) throw new Error('每轮最多两个有依据的知识节点');
        const publicIds = published.flatMap((m) => [m.source?.id, ...(m.citations || []).map((s) => s.id)]).filter(Boolean);
        learningNodes = validateNodes(draft.learningNodes, new Set([...basis.map((p) => p.post_id), ...publicIds]),
          input.context.learningGraph || []);
      } catch (error) { issues.push({ rule: '知识节点依据', detail: error.message, fix: '只用已采用的帖子或已公开引用，并纠正依赖；无新知识点时返回空数组' }); }
    }
    const independent = new Set(basis.filter((p) => p.content_type !== 'comment').map((p) => p.url || p.post_id));
    if (packet.ownCampExperiences.filter((p) => p.content_type !== 'comment').length >= 3 && independent.size < 2) {
      issues.push({ rule: '阵营依据', detail: '仅使用单个案例', fix: '对照至少两篇独立帖子，并在basisSourceIds列出实际采用的原帖ID' });
    }
    const formatting = formatIssues(bubbles, config, quiet);
    issues.push(...formatting);
    if (!source || typeof draft.quote !== 'string' || !draft.quote.trim() || !source.content.includes(draft.quote)) {
      issues.push({ rule: '来源准确', detail: '引用未匹配本阵营原文', fix: '选择本阵营sourceId和对应连续原文quote' });
    }
    const auditPacket = { candidateDraft: draft, originalBubbles: originalDraft.bubbles, config, question: council.session.question,
      relevantConditions: input.context, currentTask: task,
      targetCampAndEvidence: { role, evidence: source || null, evidenceSet: basis },
      relevantPublished: packet.publicChatAndQuotes };
    accessLogs.push({ actor: '审核 Agent', allowed: auditPacket, blocked: ['无关材料库', '他方未公开推演', '用户收藏和浏览行为'] });
    report({ stage: 'auditing', label: `正在核对${role.name}的依据和表达`, attempt });
    const policyInput = { draft, task, published, facts: input.context?.facts || [],
      materials: [...packet.ownCampExperiences, ...packet.userInjectedMaterials], question: council.session.question };
    let audit = { passed: false, issues: [] }, checked = { blocking: [], suggestions: [], errors: [] };
    const auditAttempts = [];
    if (!formatting.length) {
      for (let check = 0; check < 2; check++) {
        audit = await generateJson(AUDIT, { ...auditPacket, reviewerCorrection: checked.errors }, 1800);
        checked = classifyAudit(audit, policyInput);
        auditAttempts.push({ audit, errors: checked.errors });
        if (!checked.errors.length) break;
      }
      issues.push(...checked.blocking);
      suggestions.push(...checked.suggestions);
      if (checked.errors.length) issues.push({ rule: '审核依据无效', detail: checked.errors.join('；'), fix: '保留候选，修正审核依据；不得要求角色编造事实' });
    }
    const contextNeeded = audit.decision === 'context_needed';
    const passed = !contextNeeded && issues.length === 0;
    const log = { ts: Date.now(), turnId, auditVersion: AUDIT_VERSION, taskMode: input.task?.mode,
      contextVersion: input.context?.version, round: input.round, roleId: role.id, roleName: role.name, attempt,
      draftText: reviewQuiet ? '已独立复核，维持当前判断' : quiet ? '本轮没有新贡献，申请让出发言' : bubbles.join(' / '),
      candidateDraft: structuredClone(draft), originalBubbles: originalDraft.bubbles,
      feedback, bubbles, quiet, passed, issues,
      suggestions, reviewConfirmed: !!reviewQuiet, outcome: contextNeeded ? 'context-needed' : checked.errors.length ? 'audit-invalid' : passed ? 'accepted' : 'rejected',
      stats: { bubbleCount: bubbles.length, maxSingle: Math.max(0, ...bubbles.map((b) => b.length)), totalChars: bubbles.join('').length } };
    log.diagnosticSaved = await saveDiagnostic(council.session.session_id, {
      ...log, facts: input.context, config, rolePrompt: roleInstruction, auditPrompt: AUDIT,
      originalDraft, candidateDraft: draft, rolePacket: packet, auditPacket, auditAttempts });
    logs.push(log);
    if (contextNeeded || checked.errors.length) return { status: contextNeeded ? 'context-needed' : 'audit-invalid', roleId: role.id, logs, accessLogs };
    if (passed) {
      if (draft.verdict?.rec) role.current_recommendation = draft.verdict.rec;
      if (reviewQuiet) return { status: 'reviewed', roleId: role.id, verdict: draft.verdict,
        basisSourceIds: basis.map(p => p.post_id), logs, accessLogs };
      if (quiet) return { status: 'quiet', roleId: role.id, reason: 'no-new-contribution', logs, accessLogs };
      const full = council.sources.find((s) => s.id === source.post_id);
      const message = { id: randomUUID(), roleId: role.id, text: bubbles[0], bubbles, verdict: draft.verdict || null,
        source: { ...full, content: draft.quote }, round: input.round, mode: input.task?.mode, attemptsUsed: attempt,
        contextVersion: input.context.version, prepMs: 0, basisSourceIds: basis.map((p) => p.post_id) };
      if (learning) message.learningNodes = learningNodes;
      message.citations = basis.map((p) => ({ ...council.sources.find((s) => s.id === p.post_id),
        content: p.post_id === source.post_id ? draft.quote : p.citationOptions?.[0] || p.content.slice(0, 160) }));
      session.messages.push(message);
      return { status: 'published', message, logs, accessLogs, gapHint: draft.gapHint || null };
    }
    revisionHistory.push({ attempt, issues, suggestions, repairedRules: feedback.filter(old =>
      !issues.some(current => current.rule === old.rule)).map(old => old.rule) });
    previousDraft = structuredClone(draft);
    feedback = issues;
  }
  return { status: 'skipped', roleId: role.id, logs, accessLogs };
}
export async function runHost(session, input, report = () => {}) {
  const labels = { intake: '主持人正在准备需要确认的问题', clash: '主持人正在整理各方的分歧',
    gap: '主持人正在核对还缺少哪些条件', assess: '主持人正在比较各方的最终建议', conclusion: '主持人正在整理最终建议' };
  report({ stage: 'hosting', label: labels[input.task] || '主持人正在处理讨论' });
  const packet = { task: input.task, question: session.council.session.question,
    conditions: input.context, stage: input.round,
    roles: session.council.roles.map(({ id, name, current_recommendation }) => ({ id, name, current_recommendation })),
    published: publicMessages(session, input).map(({ roleId, bubbles, verdict, source, contextVersion, mode, basisSourceIds }) => ({ roleId, bubbles, verdict, sourceId: source?.id, contextVersion, mode, basisSourceIds })),
    skipped: input.skipped || [], gapHints: input.gapHints || [], reviews: input.reviews || [],
    config: input.config, decision: input.decision,
    evidenceCoverage: session.council.camps?.map((c) => ({ roleId: c.stance_key, independentCount: c.independent_count })) };
  packet.userInjectedMaterials = session.council.posts.filter((p) => input.userSourceIds?.includes(p.post_id)).map(({ post_id, title }) => ({ id: post_id, title }));
  const assessmentInstruction = input.task === 'assess'
    ? '\n当前只执行assess，不提问也不输出最终结论。顶层必须返回 {"consensus":布尔值,"contradictions":[{"point":"实质分歧","roleIds":[]}],"focus":"核对重点","hostIntro":"主持引导","participantIds":[]}。仅根据已公开发言判断，不得为满足结构而假定共识。'
    : '';
  const instruction = `${HOST}\n${input.hostInstruction || ''}${assessmentInstruction}`;
  let result;
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await generateJson(`${instruction}${attempt ? '\n上次assess返回结构不合格。请纠正字段：consensus必须为true或false，contradictions必须为数组；保留实际分歧判断。' : ''}`, packet, 2200);
    try {
      result = hostResponse.normalizeHostResult(input.task, raw);
      break;
    } catch (error) {
      if (input.task !== 'assess') throw error;
      if (attempt === 1) throw Object.assign(new Error('主持分歧核对连续两次返回格式不合格，已保留已发布发言。'), { code: 'HOST_ASSESS_INVALID' });
    }
  }
  if (needsQuestionRewrite(input.task, result)) {
    const previous = result;
    result = hostResponse.normalizeHostResult(input.task, await generateJson(
      `${instruction}\n上一版问题夹带分析或过长，请重写。${QUESTION_RULE}\n保留原来询问的事实、factKey、unit、resolvedIssues和选项含义，只修改问题表达；不要用done或空问题列表代替重写。`,
      { ...packet, previous }, 1400));
    if (needsQuestionRewrite(input.task, result) || (input.task === 'gap' && result.done) ||
      (input.task === 'intake' && result.questions.length !== previous.questions.length)) {
      throw new Error('主持问题仍不够清楚简洁，已拦截展示，请重试。');
    }
  }
  const tooLong = (value) => [['title', 28], ['summary', 60], ['nextStep', 40], ['caveat', 40]]
    .some(([key, limit]) => typeof value[key] !== 'string' || value[key].length > limit || (key !== 'caveat' && !value[key].trim()));
  if (input.task === 'conclusion' && tooLong(result)) {
    result = hostResponse.normalizeHostResult(input.task, await generateJson(`${HOST}\n压缩上一版结论，严格遵守字数上限；caveat无内容时返回空字符串，不得改变建议方向。`, { ...packet, previous: result }, 900));
    if (tooLong(result)) throw new Error('最终建议仍过长或缺少明确行动，已拦截展示。');
  }
  return { result, packet: { actor: '主持 Agent', allowed: packet, blocked: ['阵营完整材料', '失败草稿与完整审核日志', '收藏和浏览行为'] } };
}
