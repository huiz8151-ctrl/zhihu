(function () {
  'use strict';
  const footnote = document.querySelector('.demo-footnote');
  if (footnote) footnote.textContent = location.protocol === 'file:'
    ? '离线演示 · 本地经验与预设发言'
    : '知乎实时检索 · DeepSeek 生成与审核 · 点击引用核对来源';
  const baseCreate = window.zhituEngine.createRuntime;
  async function request(path, body) {
    const response = await fetch(path, { method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json();
    if (!response.ok || !data.ok) throw Object.assign(new Error(data.error?.message || '讨论接口调用失败。'), { status: response.status });
    return data;
  }
  async function job(path, body, onProgress = () => {}, options = {}) {
    const started = options.resumeJobId ? { jobId: options.resumeJobId } : await request(path, body);
    options.onStarted?.(started.jobId);
    const deadline = Date.now() + 600000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 750));
      const state = await request(`/api/jobs/${started.jobId}`);
      if (state.progress) onProgress(state.progress);
      if (state.state === 'done') return state.result;
      if (state.state === 'failed') throw new Error(state.error.message);
    }
    throw new Error('处理时间过长，请稍后新建讨论重试。');
  }
  window.zhituEngine.createRuntime = function (config) {
    const rt = baseCreate(config), st = rt.state;
    st.config.maxBubbleChars = Math.min(60, st.config.maxBubbleChars);
    st.config.maxTurnBubbles = Math.min(2, st.config.maxTurnBubbles);
    const base = { ...rt };
    function assertActive() {
      if (window.zhituActiveRuntime && window.zhituActiveRuntime() !== rt) throw new Error('讨论已取消。');
    }
    const live = () => st.council?.live === true;
    const context = () => ({ version: st.council.session.context_version,
      mode: window.zhituLearning?.getMode() || 'daily', learningGraph: st.learningGraph || [],
      known: st.sharedDraft.knownConditions, facts: st.sharedDraft.facts || [],
      resolvedIssues: st.sharedDraft.resolvedIssues || [], uncertain: st.council.session.user_context.uncertain });
    const emit = (type) => window.zhituEngine.notify(type, st);
    async function trackedJob(path, body, onProgress = () => {}, options = {}) {
      const initial = path.endsWith('/turn') ? `${st.council.roles.find((r) => r.id === body.roleId)?.name || '角色'}正在结合经验组织回答`
        : path.endsWith('/host') ? '主持人正在处理讨论'
          : path.endsWith('/learning/intake') ? '正在准备学习问题卡'
            : path.endsWith('/learning/path') ? '主持人正在整理学习路径与行动卡' : '经验提取';
      const progress = (value) => {
        if (window.zhituActiveRuntime && window.zhituActiveRuntime() !== rt) return;
        window.dispatchEvent(new CustomEvent('zhitu:work', { detail: value })); onProgress(value);
      };
      window.dispatchEvent(new CustomEvent('zhitu:work', { detail: { label: initial } }));
      return job(path, body, progress, options);
    }
    function logPacket(packet) {
      st.actualPackets ||= [];
      st.actualPackets.push(packet);
      st.accessLogs.push({ ts: Date.now(), round: st.round, actor: packet.actor,
        summary: '实际模型请求的最小读取包', loadedKeys: Object.keys(packet.allowed), blockedCount: packet.blocked.length });
    }
    async function host(task) {
      assertActive();
      st.activeAgent = 'host'; emit('thinking');
      const response = await trackedJob('/api/agents/host', { sessionId: st.council.session.session_id,
        task, context: context(), round: st.round, config: st.config,
        skipped: st.skippedRolesInRound, gapHints: st.sharedDraft.gapHintsFromRoles,
        userSourceIds: st.userProvidedSources.map((s) => s.id),
        publicMessageIds: st.publishedMessages.map((m) => m.id),
        decision: st.discussionDecision,
        reviews: st.council.roles.filter(r => r.final_verdict?.contextVersion === st.council.session.context_version &&
          r.final_verdict?.round === st.round).map(r => ({ roleId: r.id, ...r.final_verdict })),
        hostInstruction: st.hostPromptSpec.systemInstruction });
      assertActive();
      logPacket(response.packet);
      window.ZhituFacts?.acceptResolved(st, response.result.resolvedIssues);
      st.hostLogs.push({ ts: Date.now(), round: st.round, action: `DeepSeek 主持完成 ${task}` });
      emit('host'); return window.ZhituHostResponse.normalizeHostResult(task, response.result);
    }
    rt.initQuestion = async (question, onProgress = () => {}) => {
      if (location.protocol === 'file:') {
        if (window.zhituEntry?.isOfflineDemo) return base.initQuestion(question);
        window.zhituEntry?.openLive(question, window.zhituLearning?.getMode());
        throw new Error('正在打开真实讨论服务，请使用 http://127.0.0.1:4173。');
      }
      const preparation = { resumeJobId: st.preparationJobId,
        onStarted: (id) => { st.preparationJobId = id; window.dispatchEvent(new CustomEvent('zhitu:job-checkpoint')); } };
      let council;
      try { council = await trackedJob('/api/discussions', { question }, onProgress, preparation); }
      catch (error) {
        if (!preparation.resumeJobId || ![404, 410].includes(error.status)) throw error;
        delete st.preparationJobId;
        council = await trackedJob('/api/discussions', { question }, onProgress, { ...preparation, resumeJobId: null });
      }
      assertActive();
      delete st.preparationJobId;
      window.kanshanIP.assignUnique(council.roles);
      base.initQuestion(question, council);
      st.actualPackets = [];
      st.sharedDraft.knownConditions = [];
      st.sharedDraft.unknownConditions = [];
      if (council.matched && !window.zhituLearning?.isActive()) {
        const result = await host('intake');
        st.intakeQueue = (Array.isArray(result.questions) ? result.questions : []).slice(0, 2)
          .filter((q) => typeof q.text === 'string' && window.zhituEngine.validateHostPrompt(q).valid)
          .map((q) => ({ text: q.text, factLabel: q.factLabel || q.text, factKey: q.factKey, unit: q.unit,
            choices: window.ZhituHostResponse.normalizeChoices(q.choices, { includeSkip: true }) }));
        st.sharedDraft.unknownConditions = st.intakeQueue.map((q) => q.factLabel);
      }
      emit('ready'); return council;
    };
    rt.getClashPlan = async () => {
      if (!live()) return base.getClashPlan();
      st.round = 2;
      const result = await host('clash');
      return { hostIntro: String(result.hostIntro || '请各方回应已公开的关键分歧。'),
        participants: st.council.roles.filter((r) => result.participantIds?.includes(r.id)) };
    };
    rt.getHostGapPrompt = async () => {
      if (!live()) return base.getHostGapPrompt();
      if (st.supplementCount >= st.config.maxSupplements) return null;
      const result = await host('gap');
      if (result.done || !result.text) return null;
      if (!window.zhituEngine.validateHostPrompt(result).valid) throw new Error('主持提问违反客观信息规则，已拦截。');
      const prompt = { text: String(result.text), factKey: result.factKey, unit: result.unit,
        choices: window.ZhituHostResponse.normalizeChoices(result.choices, { includeSkip: true }) };
      st.pendingFactQuestion = prompt;
      return prompt;
    };
    rt.runRoleTurn = async (role, mode = 'r1', extraText = '', frozenCount = null) => {
      assertActive();
      if (!live()) return base.runRoleTurn(role, mode, extraText);
      st.activeAgent = `role:${role.id}`; emit('thinking');
      const result = await trackedJob('/api/agents/turn', { sessionId: st.council.session.session_id,
        roleId: role.id, task: { mode, extraText }, context: context(), round: st.round,
        userSourceIds: st.userProvidedSources.map((s) => s.id),
        publicMessageIds: st.publishedMessages.slice(0, frozenCount ?? st.publishedMessages.length).map((m) => m.id), config: st.config });
      assertActive();
      st.auditLogs.push(...result.logs);
      result.accessLogs.forEach(logPacket);
      if (result.gapHint) st.sharedDraft.gapHintsFromRoles.push(String(result.gapHint));
      if (result.status === 'published') {
        st.publishedMessages.push(result.message);
        if (result.message.verdict) {
          if (mode === 'review') role.final_verdict = { ...result.message.verdict, contextVersion: st.council.session.context_version, round: st.round };
          role.current_recommendation = result.message.verdict.rec;
          role.shift_note = result.message.verdict.reservation;
        }
      } else if (result.status === 'reviewed') {
        role.final_verdict = { ...result.verdict, contextVersion: st.council.session.context_version, round: st.round };
        role.current_recommendation = result.verdict.rec;
      } else if (result.status !== 'quiet') st.skippedRolesInRound.push({ roleId: role.id, roleName: role.name,
        round: st.round, reason: result.status === 'context-needed' ? '事实需要澄清' : result.status === 'audit-invalid' ? '审核依据无效' : '审核重试耗尽' });
      st.activeAgent = 'host'; emit(result.status === 'published' ? 'turn' : ['quiet', 'reviewed'].includes(result.status) ? 'quiet' : 'skip');
      return result;
    };
    rt.prepareAllFinalReviews = async (extraText = '') => {
      if (!live()) return base.prepareAllFinalReviews(extraText);
      const frozenCount = st.publishedMessages.length;
      st.round = Math.max(st.round, 3);
      st.skippedRolesInRound = [];
      const batch = [];
      for (const role of st.council.roles) batch.push({ role, result: await rt.runRoleTurn(role, 'review', extraText, frozenCount) });
      return batch;
    };
    window.attachLiveSettlement(rt, base, host, live, emit);
    rt.getLearningQuestions = async () => {
      if (!live()) return st.intakeQueue || [];
      const result = await trackedJob('/api/learning/intake', { sessionId: st.council.session.session_id, context: context() });
      assertActive(); return result.questions;
    };
    rt.applyLearningProfile = (questions, answers) => {
      const ses = st.council.session;
      questions.forEach((q, i) => {
        const answer = answers[i];
        if (window.ZhituFacts) {
          window.ZhituFacts.record(st, q, answer || '跳过', ses.context_version + 1);
          return;
        }
        if (answer && !window.ZhituHostResponse.isSkipChoice(answer)) {
          const fact = `${q.text}：${answer}`;
          st.sharedDraft.knownConditions.push(fact); ses.user_context.constraints.push(fact);
        } else ses.user_context.uncertain.push(`${q.text}：未提供`);
      });
      ses.context_version += 1; st.intakeCompleted = true; st.intakeQueue = []; st.round = 1;
      emit('intake_answer');
    };
    rt.buildLearningConclusion = async () => {
      if (!live()) return rt.buildConclusion();
      if (!st.discussionDecision?.ready) throw new Error('尚未完成最终分歧核对。');
      const result = await trackedJob('/api/learning/path', { sessionId: st.council.session.session_id,
        context: context(), decision: st.discussionDecision, publicMessageIds: st.publishedMessages.map((m) => m.id) });
      assertActive(); logPacket(result.packet);
      st.learningConclusion = { nodes: result.nodes, action: result.action };
      st.activeAgent = 'idle';
      emit('conclude'); return { learningAction: result.action, nodes: result.nodes,
        badge: st.discussionDecision.consensus ? '学习行动建议 · 各方基本一致' : '学习行动建议 · 主持倾向建议' };
    };
    rt.buildReadPacket = (type, roleId, draftInfo) => {
      if (!live()) return base.buildReadPacket(type, roleId, draftInfo);
      const actor = type === 'host' ? '主持 Agent' : type === 'auditor' ? '审核 Agent' : `角色 · ${(st.council.roles.find((r) => r.id === roleId) || st.council.roles[0])?.name}`;
      return [...(st.actualPackets || [])].reverse().find((p) => p.actor === actor) || { actor, allowed: { status: '该Agent尚未实际调用模型' }, blocked: ['未授权材料'] };
    };
    return rt;
  };
})();
