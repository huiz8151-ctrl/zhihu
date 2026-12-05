(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const home = $('#home');
  const chat = $('#chatScroll');
  const messages = $('#chatMessages');
  const input = $('#discussionInput');
  const board = $('#sourceBoard');
  const ranking = window.createAgentRanking($('#agentRanking'), escapeRanking, { isSaved: (id) => saved.has(id) });
  function escapeRanking(value) { return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, reducedMotion ? 0 : ms));
  const answerCard = window.createAnswerCard($('#discussionForm'), input);
  let engine = window.zhituEngine.createRuntime();
  window.zhituActiveRuntime = () => engine;
  const kanshanStage = window.createKanshanStage($('#roleStrip'));
  let generation = 0;
  let busy = false;
  let phase = 'idle';
  let roles = [];
  let sources = [];
  let currentSource = null;
  let latestSource = null;
  let following = true;
  let manuallyClosed = false;
  let panelIntroduced = false;
  let pending = 0;
  let sourceTab = 'current';
  let learningSourceNode = null;
  let bottomLocked = true;
  let goal = '';
  let question = '';
  let sourceReturnFocus = null;
  const cited = new Set();
  let saved = new Set();
  try {
    const stored = JSON.parse(localStorage.getItem('zhitu-discussion-saved') || '[]');
    if (Array.isArray(stored)) saved = new Set(stored.filter((id) => typeof id === 'string'));
  } catch { /* Storage is optional for a local demo. */ }

  function setPhase(next, label) {
    phase = next;
    home.dataset.phase = next;
    $('#discussionStatus').textContent = label;
  }
  function setBusy(value) {
    busy = value;
    window.dispatchEvent(new CustomEvent('zhitu:busy', { detail: value }));
    $('#sendDiscussion').disabled = value || (phase === 'intake' && !!engine.state.learningProfile && !engine.state.learningProfile.completed);
    $('#composerHint').textContent = value ? '可以先写下补充，当前发言结束后发送' : roles.length ? '补充条件，或 @ 一个角色继续聊' : '从一个真实的问题开始';
  }
  function scrollToLatest(force = false) {
    if (bottomLocked || force) {
      chat.scrollTop = chat.scrollHeight;
      $('#jumpLatest').hidden = true;
      bottomLocked = true;
    } else $('#jumpLatest').hidden = false;
  }
  chat.addEventListener('scroll', () => {
    bottomLocked = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 60;
    if (bottomLocked) $('#jumpLatest').hidden = true;
  });
  $('#jumpLatest').addEventListener('click', () => scrollToLatest(true));
  function addMessage(who, text = '') {
    const node = document.createElement('article');
    node.dataset.speaker = who;
    node.className = `chat-message ${who === 'user' ? 'is-user' : who === 'host' ? 'is-host' : 'is-role'}`;
    const role = roles.find((item) => item.id === who);
    const avatarHtml = who === 'user'
      ? '<span class="message-avatar user-message-avatar" aria-label="我">我</span>'
      : role
        ? `<span class="message-avatar message-avatar--kanshan" data-tone="${role.id}">${window.kanshanIP.image(role)}</span>`
        : `<span class="message-avatar" data-tone="host">知</span>`;
    node.innerHTML = `${avatarHtml}<div class="message-content"><div class="message-name">${escape(who === 'user' ? '我' : role?.name || '主持人')}</div><div class="message-bubble-row"><div class="message-body"></div></div></div>`;
    node.querySelector('.message-body').textContent = text;
    if (role) window.kanshanIP.applyMessageCamp(node, role, roles);
    messages.append(node);
    scrollToLatest();
    return node;
  }
  async function typeMessage(node, text, token, delay) {
    window.dispatchEvent(new CustomEvent('zhitu:work', { detail: { label: `${node.querySelector('.message-name').textContent}正在发言` } }));
    const body = node.querySelector('.message-body');
    node.dataset.typing = 'true';
    const characters = [...text];
    for (let i = 0; i < characters.length; i += 2) {
      if (token !== generation) throw new Error('Cancelled message');
      body.textContent += characters.slice(i, i + 2).join('');
      scrollToLatest();
      await pause(delay);
    }
    if (token !== generation) throw new Error('Cancelled message');
    node.dataset.typing = 'false';
    return node;
  }
  function typeHost(text, token = generation) {
    if (token !== generation) return Promise.reject(new Error('Cancelled message'));
    return typeMessage(addMessage('host'), text, token, engine.state.config.typingSpeedMs || 38);
  }
  function renderRoles(active = '', thinking = '', holding = '') {
    const markup = roles.map((role) => {
      const isSpeaking = active === role.id;
      const isThinking = !isSpeaking && thinking === role.id;
      const statusText = isSpeaking
        ? '正在发言 ···'
        : isThinking
          ? '思考ing · 后台审核准备中'
          : '';
      return `<button type="button" class="role-chip ${isSpeaking || isThinking || holding === role.id ? 'is-active-turn' : ''} ${isSpeaking ? 'is-speaking' : ''} ${isThinking ? 'is-thinking' : ''}" data-role="${role.id}" aria-controls="agentRanking" aria-expanded="${ranking.active === role.id}" aria-label="查看${escape(role.name)}参考榜单"><span class="role-avatar role-avatar--kanshan" data-tone="${role.id}">${window.kanshanIP.image(role, isSpeaking ? 'talk' : isThinking ? 'think' : 'idle')}<i class="thinking-badge" aria-hidden="true" ${isThinking ? '' : 'hidden'}>思考ing</i></span><span><strong>${escape(role.name)}</strong><span class="role-description">${escape(role.reason)}</span><small>${statusText}</small></span></button>`;
    }).join('');
    window.kanshanIP.updateStrip($('#roleStrip'), markup);
    $('#roleStrip').querySelectorAll('.role-chip').forEach((node, i) => {
      window.kanshanIP.applyMessageCamp(node, roles[i], roles);
    });
    $('#mentionOptions').innerHTML = roles.map((role) => `<button type="button" data-mention="${role.id}">@${role.name}</button>`).join('');
  }
  function updateFollowUI() {
    $('#followStatus').textContent = following ? '● 跟随讨论' : '○ 已固定阅读';
    $('#togglePin').textContent = following ? '固定阅读' : '取消固定';
    $('#togglePin').setAttribute('aria-pressed', String(!following));
    $('#resumeFollow').hidden = following;
    $('#pendingCitations').hidden = pending === 0;
    $('#pendingCitations').textContent = `新增 ${pending} 条引用 · 跟随最新讨论`;
    $('#citationCount').textContent = pending ? `+${pending}` : String(cited.size);
  }
  function pin() { following = false; updateFollowUI(); }
  function openBoard(automatic = false) {
    if (automatic && manuallyClosed) return;
    if (board.hidden) sourceReturnFocus = document.activeElement;
    board.hidden = false;
    $('#sourceScrim').hidden = false;
    $('#discussionLayout').classList.add('has-sources');
    $('#showSources').setAttribute('aria-expanded', 'true');
    manuallyClosed = false;
  }
  function closeBoard() {
    board.hidden = true;
    $('#sourceScrim').hidden = true;
    $('#discussionLayout').classList.remove('has-sources');
    $('#showSources').setAttribute('aria-expanded', 'false');
    manuallyClosed = true;
    if (sourceReturnFocus?.isConnected) sourceReturnFocus.focus();
  }
  function sourceCard(source) {
    const role = roles.find((item) => item.id === source.stance);
    const injected = engine.state.userProvidedSources?.some((item) => item.id === source.id);
    // Demo records link only to the Zhihu homepage; never present that as an original post.
    const originalUrl = /^https:\/\/([\w-]+\.)?zhihu\.com\/(question\/\d+\/answer\/\d+|p\/\d+)([/?#]|$)/.test(source.sourceUrl || '') ? source.sourceUrl : null;
    return `<article class="source-card" data-source="${escape(source.id)}"><span class="source-kind">参考 ${sources.indexOf(source) + 1} / 原文片段</span><h3>${escape(source.title)}</h3><div class="source-author">${escape(source.author)}<br />${escape(source.sourceLabel)} · ${source.addedBy === 'zhihu' ? (source.contentScope === 'snippet' ? '检索摘要' : '部分正文') : '演示数据'}</div><blockquote><mark>${escape(source.latestQuote || source.content)}</mark></blockquote><details class="source-context"><summary>查看上下文与提取信息</summary>${source.latestQuote ? `<p>${escape(source.content)}</p>` : ''}<p>当事人背景：${escape(source.background || '原文未详述')}<br />结果与代价：${escape(source.outcome || '原文未详述')}<br />注：当前为${source.contentScope === 'snippet' ? '检索摘要' : '原文片段或部分正文'}，不补写未记录的作者经历。</p></details><div class="source-reason"><strong>为什么引用 · 与原文分开保存</strong><p>${escape(source.whyCited || role?.reason || '用于核对当前讨论中的观点。')}</p></div><div class="source-card-footer">${originalUrl ? `<a href="${escape(originalUrl)}" target="_blank" rel="noopener noreferrer">查看原帖 ↗</a>` : '<span>未提供可核对的原帖链接</span>'}<div class="source-card-actions">${roles.length ? `<button type="button" class="inject-source" data-inject-source="${escape(source.id)}" ${injected ? 'disabled' : ''}>${injected ? '✓ 已纳入讨论' : '结合这条继续讨论'}</button>` : ''}<button type="button" class="save-source" data-save="${escape(source.id)}" aria-pressed="${saved.has(source.id)}">${saved.has(source.id) ? '★ 已收藏' : '☆ 收藏'}</button></div></div></article>`;
  }
  function renderSource(profile = null) {
    $('#savedSourceCount').textContent = saved.size;
    document.querySelectorAll('[data-source-tab]').forEach((el) => el.classList.toggle('is-active', el.dataset.sourceTab === sourceTab));
    const candidates = [...sources, ...(window.zhituCollections?.sources() || []), ...window.demoData.experiences];
    const allKnownSources = [...new Map(candidates.map((item) => [item.id, item])).values()];
    let list = sourceTab === 'saved' ? allKnownSources.filter((item) => saved.has(item.id)) : profile ? sources.filter((item) => item.stance === profile.id) : currentSource ? [currentSource] : [];
    if (learningSourceNode && sourceTab === 'current' && !profile) list = sources.filter(s => learningSourceNode.sourceIds.includes(s.id));
    $('#sourceContent').innerHTML = `${profile ? `<p class="source-profile"><strong>${escape(profile.name)}</strong><br />${escape(profile.reason)}<br />以下为该阵营的 ${list.length} 条参考经验。</p>` : ''}${list.length ? list.map(sourceCard).join('') : '<div class="source-empty">这里还没有收藏。点击原文卡的「收藏」，留住想回看的经验。</div>'}`;
    $('#sourceTotal').textContent = profile ? `${list.length} 条经验` : '经验片段';
    $('#sourceScroll').scrollTop = 0;
    if (learningSourceNode && sourceTab === 'current' && !profile) {
      $('#sourceTotal').textContent = `${list.length} 条节点依据`;
      const label = document.createElement('p'); label.className = 'source-profile';
      label.textContent = `「${learningSourceNode.name}」生成时参考的经验帖`;
      $('#sourceContent').prepend(label);
    }
  }
  function showSource(id, manual = true) {
    learningSourceNode = null;
    const source = sources.find((item) => item.id === id);
    if (!source) return;
    currentSource = source;
    sourceTab = 'current';
    if (manual) pin();
    openBoard(!manual);
    renderSource();
  }
  function resumeFollow() {
    following = true;
    pending = 0;
    if (latestSource) showSource(latestSource.id, false);
    updateFollowUI();
  }
  async function publish(role, messageObj, token) {
    const bubbles = Array.isArray(messageObj.bubbles) && messageObj.bubbles.length ? messageObj.bubbles : [messageObj.text];
    const source = messageObj.source;
    const originalSource = sources.find((item) => item.id === source?.id);
    if (originalSource) originalSource.latestQuote = source.content;
    const totalLen = bubbles.reduce((sum, item) => sum + [...item].length, 0);
    const maxBubble = Math.min(60, engine.state.config.maxBubbleChars || 60);
    const maxTurn = engine.state.config.maxTurnChars || 100;
    if (bubbles.some((b) => [...b].length > maxBubble) || totalLen > maxTurn || bubbles.length > (engine.state.config.maxTurnBubbles || 2) || !source?.content) {
      throw new Error('发言长度或引用资料未通过发布校验。');
    }
    if (token !== generation) return;
    latestSource = source;
    cited.add(source.id);
    $('#showSources').hidden = false;
    if (following && !manuallyClosed) showSource(source.id, false);
    else pending += 1;
    updateFollowUI();
    if (!panelIntroduced) {
      panelIntroduced = true;
      // Finish the first layout change before typing so bubble width stays stable.
      await pause(320);
      if (token !== generation) return;
    }
    renderRoles(role.id);
    const stepDelay = (engine.state.config.typingSpeedMs || 38) * 2;
    const multiGap = engine.state.config.multiBubbleGapMs || 240;
    for (let bIdx = 0; bIdx < bubbles.length; bIdx++) {
      if (token !== generation) return;
      if (bIdx > 0) await pause(multiGap);
      if (token !== generation) return;
      const node = addMessage(role.id);
      if (messageObj.id) { node.dataset.messageId = messageObj.id; node.dataset.bubbleIndex = String(bIdx); }
      const references = [...new Map([source, ...(messageObj.citations || [])].map((s) => [s.id, s])).values()].slice(0, 2);
      for (const [index, reference] of references.entries()) {
        const stored = sources.find((s) => s.id === reference.id);
        if (stored) stored.latestQuote = reference.content;
        cited.add(reference.id);
        const citation = document.createElement('button');
        citation.type = 'button';
        citation.className = 'citation-button';
        citation.dataset.citation = reference.id;
        citation.textContent = references.length > 1 ? `经验 ${index + 1} ↗` : '经验引用 ↗';
        citation.setAttribute('aria-label', `查看第 ${index + 1} 篇经验的引用原文`);
        node.querySelector('.message-bubble-row').append(citation);
      }
      await typeMessage(node, bubbles[bIdx], token, stepDelay);
    }
    renderRoles();
    scrollToLatest();
    window.zhituLearning?.consumeMessage(messageObj);
  }
  async function takeTurns(participants, token, mode = 'r1', extraText = '') {
    let emitted = 0;
    let lastTurnEndAt = 0;
    for (let i = 0; i < participants.length; i++) {
      if (token !== generation) return;
      const role = participants[i];
      // 04: 后台生成与审核期间显示“思考ing”（放在角色头像/位置，不作为聊天消息）
      renderRoles('', role.id);
      const result = await engine.runRoleTurn(role, mode, extraText);
      if (token !== generation) return;
      if (result.status === 'quiet') { renderRoles(); continue; }
      if (result.status !== 'published') {
        renderRoles();
        continue;
      }
      const simulatedPrepMs = result.message.prepMs || 280;
      await pause(simulatedPrepMs);
      if (token !== generation) return;
      // 内容已通过审核就绪，立即撤下“思考ing”，剩余阅读空隙不伪装成思考
      renderRoles('', '', role.id);
      if (emitted > 0 && lastTurnEndAt > 0) {
        const targetGap = engine.state.config.readingGapMs ?? 1100;
        const elapsed = performance.now() - lastTurnEndAt;
        const remainGap = Math.max(0, targetGap - elapsed);
        if (remainGap > 0) await pause(remainGap);
        if (token !== generation) return;
      }
      await publish(role, result.message, token);
      lastTurnEndAt = performance.now();
      emitted += 1;
    }
  }
  // 02 §5：先让所有阵营角色各自独立形成最终判断并通过审核，再依次展示彼此意见（防顺着前一位附和）
  async function presentAllFinalReviews(token, extraText = '') {
    setPhase('discussing', '各方正在说明当前建议与保留意见');
    const batch = await engine.prepareAllFinalReviews(extraText);
    if (token !== generation) return;
    let emitted = 0;
    let lastTurnEndAt = 0;
    for (let i = 0; i < batch.length; i++) {
      if (token !== generation) return;
      const { role, result } = batch[i];
      renderRoles('', role.id);
      if (result.status === 'reviewed') { renderRoles(); continue; }
      if (result.status !== 'published') {
        renderRoles();
        await typeHost(`${role.name}本轮未能完成陈述，不能视为已同意。`, token);
        continue;
      }
      await pause(result.message.prepMs || 240);
      if (token !== generation) return;
      renderRoles('', '', role.id);
      if (emitted > 0 && lastTurnEndAt > 0) {
        const targetGap = engine.state.config.readingGapMs ?? 1100;
        const remainGap = Math.max(0, targetGap - (performance.now() - lastTurnEndAt));
        if (remainGap > 0) await pause(remainGap);
        if (token !== generation) return;
      }
      await publish(role, result.message, token);
      lastTurnEndAt = performance.now();
      emitted += 1;
    }
  }
  async function launchFirstRound(token, announce = true) {
    if (announce) {
      await typeHost('已记录你的基本情况，请智囊团开始讨论。', token);
      await pause(360);
      if (token !== generation) return;
    }
    setPhase('discussing', '第 1 轮 · 提出依据');
    await takeTurns(roles, token, 'r1');
    if (token !== generation) return;
    const clash = await engine.getClashPlan();
    if (token !== generation) return;
    if (clash && clash.participants.length >= 2) {
      await pause(420);
      if (token !== generation) return;
      setPhase('discussing', '第 2 轮 · 直接交锋');
      await typeHost(clash.hostIntro, token);
      await pause(320);
      if (token !== generation) return;
      await takeTurns(clash.participants, token, 'r2');
    }
    if (token === generation) await askGoal(token);
  }
  async function askIntakeOrLaunch(token) {
    const intake = engine.getNextIntakePrompt();
    if (!intake) {
      await launchFirstRound(token, true);
      return;
    }
    setPhase('intake', `了解基本情况 (${intake.step}/${intake.maxSteps})`);
    await typeHost(intake.text, token);
    answerCard.show(intake.text, intake.choices, 'intake', `了解基本情况 ${intake.step} / ${intake.maxSteps}`);
    scrollToLatest();
  }
  async function askGoal(token) {
    const prompt = await engine.getHostGapPrompt();
    if (token !== generation) return;
    if (!prompt) { await presentAllFinalReviews(token); if (token === generation) await conclude(); return; }
    setPhase('waiting', '补充客观情况');
    await typeHost(prompt.text, token);
    answerCard.show(prompt.text, prompt.choices, 'goal', '补充一个关键条件');
    scrollToLatest();
  }
  async function conclude() {
    const token = generation;
    if (engine.state.council?.live) {
      const decision = await engine.assessDiscussion();
      if (token !== generation) return;
      if (!decision.ready) {
        engine.state.round += 1;
        setPhase('discussing', `第 ${engine.state.round} 轮 · 核对剩余分歧`);
        await typeHost(decision.hostIntro, token);
        await takeTurns(roles.filter((r) => decision.participantIds.includes(r.id)), token, 'reconcile', decision.focus);
        if (token !== generation) return;
        await presentAllFinalReviews(token, decision.focus);
        if (token === generation) await conclude();
        return;
      }
    }
    const summary = window.zhituLearning?.isActive() && engine.state.council?.live
      ? await engine.buildLearningConclusion() : await engine.buildConclusion();
    if (token !== generation) return;
    setPhase('complete', '讨论结束，可继续追问');
    const verdictsHtml = Array.isArray(summary.campVerdicts) && summary.campVerdicts.length
      ? `<div class="conclusion-verdicts"><strong>各方基于本阵营经验的最终核对：</strong><ul>${summary.campVerdicts.map((v) => `<li><b>${escape(v.roleName)}（${escape(v.contextVersion)}${v.verified ? ' 已复核' : ' 缺失'}）：</b>${escape(v.rec)}；<em>保留条件：${escape(v.reservation)}</em></li>`).join('')}</ul></div>`
      : '';
    const card = document.createElement('article');
    card.className = 'conclusion-card';
    card.innerHTML = engine.state.council?.live
      ? `<span>${escape(summary.badge)}</span><h3>${escape(summary.title)}</h3><p>${escape(summary.summary)}</p><p class="conclusion-next"><strong>现在先做</strong>${escape(summary.nextStep)}</p>${summary.caveat ? `<p class="conclusion-caveat">${escape(summary.caveat)}</p>` : ''}<details><summary>查看各方依据</summary>${verdictsHtml}</details>`
      : `<span>${escape(summary.badge)}</span><h3>${escape(summary.title)}</h3><p>${escape(summary.summary)}</p>${verdictsHtml}<p>${escape(summary.conditions)}</p>`;
    if (summary.learningAction) {
      const a = summary.learningAction;
      const overview = a.overview || [a.firstStep, a.nextStep].filter(Boolean).join(' → ');
      card.innerHTML = `<span>${escape(summary.badge)}</span><h3>${escape(overview)}</h3><p><strong>先学什么</strong> ${escape(a.firstStep)}</p><p><strong>做到什么程度</strong> ${escape(a.target)}</p><p><strong>下一步</strong> ${escape(a.nextStep)}</p>${a.caveat ? `<p class="conclusion-caveat">${escape(a.caveat)}</p>` : ''}`;
      window.zhituLearning.finish(summary);
    }
    messages.append(card);
    scrollToLatest();
  }
  async function startDiscussion(text, token) {
    question = text;
    setPhase('preparing', '经验提取');
    kanshanStage.beginPreparation(reducedMotion);
    const prep = document.createElement('div');
    prep.className = 'preparation-card';
    prep.innerHTML = '<strong>经验提取</strong><p>正在汇集与问题有关的经验材料。</p>';
    messages.append(prep);
    scrollToLatest();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (token !== generation) return;
    let council;
    try { council = await engine.initQuestion(text, (progress) => {
      if (token !== generation) return;
      kanshanStage.updatePreparation(progress);
      setPhase('preparing', progress.label);
      prep.querySelector('strong').textContent = progress.label;
      prep.dataset.stage = progress.stage;
      prep.querySelector('p').textContent = progress.stage === 'generating'
        ? `已分析 ${progress.completed || 0} 条材料，正在按最终建议归组并整理经验榜单。`
        : progress.total ? `累计分析 ${progress.completed || 0}/${progress.total} 条材料。${progress.stage === 'supplementing' ? '集中补充主要方向的材料缺口。' : ''}`
          : '正在汇集与问题有关的经验材料。';
    }); } catch (error) {
      if (token === generation) {
        prep.dataset.state = 'failed';
        prep.querySelector('strong').textContent = '本次准备未完成';
        prep.querySelector('p').textContent = error.message || '处理失败，请重新发送问题。';
      }
      throw error;
    }
    if (token !== generation) return;
    sources = council.sources;
    roles = council.roles;
    if (!council.matched || !roles.length) {
      kanshanStage.cancel();
      $('#roleStrip').hidden = true;
      prep.innerHTML = '<strong>未形成建议阵营</strong><p>当前可获得的材料不足以支持明确建议。可以调整问题后重试；已有检索材料将作为补充保留。</p>';
      const details = document.createElement('details');
      details.innerHTML = `<summary>查看 ${sources.length} 条补充材料</summary>${sources.map((s) => `<p><a href="${escape(s.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escape(s.title)}</a><br>${escape(s.content.slice(0, 240))}</p>`).join('')}`;
      prep.append(details);
      if (council.searchMeta?.warning) {
        const warning = document.createElement('p');
        warning.textContent = council.searchMeta.warning.message;
        prep.append(warning);
      }
      setPhase('unmatched', '暂无匹配经验');
      return;
    }
    const extraCamps = council.supplementalCamps || [];
    const ungrouped = council.ungroupedExperienceIds || [];
    prep.innerHTML = `<strong>这次形成 ${roles.length} 个建议阵营：${roles.map((role) => escape(role.name)).join('、')}</strong><p>已从 ${council.posts.length} 条经验材料提取建议并完成排榜，智囊团就位，待主持人了解基本前提后开辩。</p>${extraCamps.length || ungrouped.length ? `<details><summary>补充观点：${extraCamps.length} 个未上场阵营，${ungrouped.length} 条未归组材料</summary>${sources.filter((s) => !roles.some((r) => r.id === s.stance)).map((s) => `<p><b>${escape(s.stanceLabel)}</b>：${escape(s.recommendation || '无明确建议')}<br><a href="${escape(s.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escape(s.title)}</a></p>`).join('')}</details>` : ''}`;
    if (council.extractionFailures) {
      prep.querySelector('p').textContent = `检索保留 ${council.posts.length} 条材料；其中 ${council.extractionFailures} 条自动提取未完成，原文已作为补充保留，未参与阵营判断。其余材料已完成排榜。`;
    }
    if (council.searchMeta?.warning) {
      const warning = document.createElement('p');
      warning.textContent = `${council.searchMeta.warning.message} 已保留现有材料，未达目标数量的阵营不会补造经验。`;
      prep.append(warning);
    }
    await kanshanStage.playSummonAndDock({
      roles,
      renderFinalStrip: () => renderRoles(),
      pause,
      reducedMotion,
      isCancelled: () => token !== generation,
      onAwaitingStart: () => setPhase('awaiting-start', '智囊团已就位 · 待开启'),
      onStartConfirmed: () => ranking.close(true)
    });
    if (token !== generation) return;
    $('#roleStrip').hidden = false;
    $('#mentionRole').hidden = false;
    setPhase('ready', '角色已就绪');
    await pause(350);
    if (token !== generation) return;
    if (window.zhituLearning && window.zhituLearning.isActive()) {
      await window.zhituLearning.startIntake(token);
    } else {
      await askIntakeOrLaunch(token);
    }
  }
  async function continueDiscussion(text, token, everyone = false) {
    document.querySelectorAll('[data-intake], [data-goal], [data-reevaluate]').forEach((button) => { button.disabled = true; });
    if (phase === 'intake') {
      const res = engine.applyIntakeAnswer(text);
      renderRoles();
      if (!res.readyToStart) {
        await askIntakeOrLaunch(token);
      } else {
        await launchFirstRound(token, true);
      }
      return;
    }
    if (phase === 'waiting') {
      goal = text;
      engine.applyUserSupplement(text, false);
      renderRoles();
      await typeHost(['跳过', '不确定'].includes(text) ? '这项情况还不确定。请各方说明当前建议，以及还保留什么条件。' : '请各方结合自己的经验和你补充的情况，说明当前建议、认可的做法和仍保留的条件。');
      setPhase('discussing', '第 3 轮 · 全员独立复核');
      await presentAllFinalReviews(token, goal);
      if (token === generation) await conclude();
      return;
    }
    const mentioned = roles.filter((role) => text.includes(`@${role.name}`));
    if (!everyone && /[@＠]/.test(text) && mentioned.length !== 1) {
      await typeHost('请从「@ 追问角色」选择一个角色，或点击「让全体重新评估」。');
      return;
    }
    setPhase('discussing', everyone ? '全体独立重新评估' : '单角色追问');
    if (everyone) {
      engine.applyUserSupplement(goal || text, true);
      renderRoles();
      await typeHost('按最新条件版本，请全体阵营角色先各自独立形成最终判断并通过审核，再依次展示。');
      await presentAllFinalReviews(token, goal || text);
      if (token === generation) await conclude();
      return;
    }
    if (!mentioned.length) {
      goal = text;
      engine.applyUserSupplement(text, false);
      renderRoles();
      await typeHost('请各方从自己的经验出发，补充最有用的判断和依据。');
      await presentAllFinalReviews(token, text);
      if (token === generation) await conclude();
      return;
    }
    await typeHost(`已转交 @${mentioned[0].name} 结合本阵营经验单独回应。`);
    await takeTurns(mentioned, token, 'followup', text);
    if (token !== generation) return;
    setPhase('complete', '讨论结束，可继续追问');
    const node = await typeHost('这是单个角色的经验解释，不自动覆盖此前共同结论。若涉及新条件可让全体复核。');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'reevaluate-button';
    button.dataset.reevaluate = 'true';
    button.textContent = '让全体重新评估';
    node.querySelector('.message-content').append(button);
    scrollToLatest();
  }
  async function submit(text, everyone = false) {
    if (busy || !text.trim()) return;
    text = text.trim();
    const token = generation;
    answerCard.clear();
    input.value = '';
    $('#welcomeScreen').hidden = true;
    $('#starterQuestions').hidden = true;
    $('#discussionActions').hidden = false;
    chat.hidden = false;
    $('#mentionOptions').hidden = true;
    $('#mentionRole').setAttribute('aria-expanded', 'false');
    addMessage('user', text);
    setBusy(true);
    if (!roles.length) { question = text; setPhase('preparing', '经验提取'); }
    window.dispatchEvent(new CustomEvent('zhitu:chat-submit', { detail: { text } }));
    try {
      if (!roles.length) await startDiscussion(text, token);
      else await continueDiscussion(text, token, everyone);
    } catch (error) {
      if (token === generation) {
        if (!roles.length) { kanshanStage.cancel(); $('#roleStrip').hidden = true; }
        await typeHost(`本轮未完成：${error.message || '接口异常'}。可以重新发送，或开始新讨论。`, token).catch(() => {});
        if (token !== generation) return;
        setPhase('error', '本轮未完成');
        console.error(error);
      }
    } finally { if (token === generation) setBusy(false); }
  }
  function reset() {
    window.dispatchEvent(new CustomEvent('zhitu:before-reset'));
    answerCard.clear();
    kanshanStage.cancel();
    ranking.close(true);
    generation++;
    const prevConfig = engine?.state?.config || {};
    engine = window.zhituEngine.createRuntime(prevConfig);
    window.dispatchEvent(new CustomEvent('zhitu:runtime-reset'));
    roles = []; sources = []; currentSource = null; latestSource = null; learningSourceNode = null;
    goal = ''; question = ''; pending = 0; panelIntroduced = false; following = true; manuallyClosed = false; bottomLocked = true; sourceTab = 'current';
    cited.clear();
    messages.replaceChildren();
    $('#roleStrip').replaceChildren();
    $('#sourceContent').replaceChildren();
    ['#discussionActions', '#roleStrip', '#chatScroll', '#mentionRole', '#mentionOptions', '#showSources', '#jumpLatest', '#sourceBoard', '#sourceScrim'].forEach((id) => { $(id).hidden = true; });
    $('#welcomeScreen').hidden = false;
    $('#starterQuestions').hidden = false;
    $('#discussionLayout').classList.remove('has-sources');
    input.value = '';
    setPhase('idle', '尚未开始');
    setBusy(false);
    updateFollowUI();
    input.focus();
    window.dispatchEvent(new CustomEvent('zhitu:after-reset'));
  }
  $('#discussionForm').addEventListener('submit', (event) => { event.preventDefault(); submit(answerCard.value()); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(answerCard.value()); }
  });
  $('#newDiscussion').addEventListener('click', reset);
  $('#showSources').addEventListener('click', () => { openBoard(); if (!currentSource && latestSource) currentSource = latestSource; renderSource(); });
  $('#closeSources').addEventListener('click', closeBoard);
  $('#sourceScrim').addEventListener('click', closeBoard);
  $('#togglePin').addEventListener('click', () => following ? pin() : resumeFollow());
  $('#pendingCitations').addEventListener('click', resumeFollow);
  $('#resumeFollow').addEventListener('click', resumeFollow);
  $('#mentionRole').addEventListener('click', () => { $('#mentionOptions').hidden = !$('#mentionOptions').hidden; $('#mentionRole').setAttribute('aria-expanded', String(!$('#mentionOptions').hidden)); });
  ['wheel', 'touchmove', 'pointerdown'].forEach((type) => $('#sourceScroll').addEventListener(type, pin, { passive: true }));
  $('#sourceScroll').addEventListener('keydown', (event) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) pin(); });
  $('#sourceScroll').addEventListener('toggle', pin, true);
  home.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.demoQuestion) { input.value = button.dataset.demoQuestion; input.focus(); }
    if (button.dataset.citation) showSource(button.dataset.citation);
    if (button.dataset.reevaluate) submit('让全体重新评估', true);
    if (button.dataset.role) {
      const role = roles.find((item) => item.id === button.dataset.role);
      ranking.toggle(role, sources.filter((source) => source.stance === role.id));
    }
    if (button.dataset.mention) {
      const role = roles.find((item) => item.id === button.dataset.mention);
      input.value = `@${role.name} ${input.value.replace(/^@\S+\s*/, '')}`;
      $('#mentionOptions').hidden = true;
      $('#mentionRole').setAttribute('aria-expanded', 'false');
      input.focus();
    }
    if (button.dataset.sourceTab) { sourceTab = button.dataset.sourceTab; if (sourceTab === 'saved') pin(); renderSource(); }
    if (button.dataset.injectSource) {
      const src = sources.find((item) => item.id === button.dataset.injectSource);
      if (src && engine.injectUserSource(src)) {
        renderSource();
        if (!busy) submit(`请结合「${src.title}」这条经验继续讨论`);
      }
    }
    if (button.dataset.save) {
      const id = button.dataset.save;
      const source = sources.find((item) => item.id === id) || window.zhituCollections?.sources().find((item) => item.id === id) || window.demoData.experiences.find((item) => item.id === id);
      saved.has(id) ? saved.delete(id) : saved.add(id);
      if (source) window.zhituCollections?.set(source, question, saved.has(id));
      try { localStorage.setItem('zhitu-discussion-saved', JSON.stringify([...saved])); } catch { /* Optional persistence. */ }
      home.querySelectorAll('[data-save]').forEach((node) => {
        if (node.dataset.save === id) {
          node.textContent = saved.has(id) ? '★ 已收藏' : '☆ 收藏';
          node.setAttribute('aria-pressed', String(saved.has(id)));
        }
      });
      $('#savedSourceCount').textContent = saved.size;
      if (sourceTab === 'saved') renderSource();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && ranking.active) ranking.close();
    else if (event.key === 'Escape' && !board.hidden) closeBoard();

  });
  updateFollowUI();

  function snapshot({ compact = false } = {}) {
    const state = compact ? { ...engine.state, actualPackets: [], accessLogs: [],
      auditLogs: engine.state.auditLogs.slice(-80),
      hostLogs: engine.state.hostLogs.slice(-80) } : engine.state;
    return JSON.parse(JSON.stringify({ renderVersion: 2, phase, busy, roles, sources, currentSource, latestSource,
      following, manuallyClosed, panelIntroduced, pending, sourceTab, goal, question,
      cited: [...cited], engine: state, html: messages.innerHTML,
      prompt: answerCard.snapshot(), draft: input.value,
      boardOpen: !board.hidden, learning: window.zhituLearning?.snapshot() }));
  }
  async function restore(s) {
    reset();
    const token = generation;
    Object.assign(engine.state, s.engine);
    if (s.phase === 'waiting' && !engine.state.pendingFactQuestion && s.prompt?.question) {
      engine.state.pendingFactQuestion = { text: s.prompt.question };
    }
    engine.state.config.maxBubbleChars = Math.min(60, engine.state.config.maxBubbleChars);
    engine.state.config.maxTurnBubbles = Math.min(2, engine.state.config.maxTurnBubbles);
    roles = engine.state.council?.roles || s.roles || [];
    window.kanshanIP.assignUnique(roles);
    sources = engine.state.council?.sources || s.sources || [];
    currentSource = s.currentSource; latestSource = s.latestSource;
    following = s.following; manuallyClosed = s.manuallyClosed;
    panelIntroduced = s.panelIntroduced; pending = s.pending || 0;
    sourceTab = s.sourceTab || 'current'; goal = s.goal || ''; question = s.question || '';
    (s.cited || []).forEach(id => cited.add(id));
    messages.append(window.zhituHistoryStore.safeMessages(s.html));
    if (s.renderVersion === 2) for (const message of engine.state.publishedMessages) {
      for (const [index, text] of (message.bubbles || [message.text]).entries()) {
        let node = messages.querySelector(`[data-message-id="${CSS.escape(message.id)}"][data-bubble-index="${index}"]`);
        if (!node) {
          node = addMessage(message.roleId);
          node.dataset.messageId = message.id; node.dataset.bubbleIndex = String(index);
          const refs = [...new Map([message.source, ...(message.citations || [])].filter(Boolean).map(ref => [ref.id, ref])).values()].slice(0, 2);
          refs.forEach((ref, n) => {
            const button = document.createElement('button'); button.type = 'button'; button.className = 'citation-button';
            button.dataset.citation = ref.id; button.textContent = `经验 ${n + 1} ↗`;
            node.querySelector('.message-bubble-row').append(button); cited.add(ref.id);
          });
        }
        node.querySelector('.message-body').textContent = text;
      }
    }
    messages.querySelectorAll('.is-role').forEach(node => {
      window.kanshanIP.applyMessageCamp(node, roles.find(role => role.id === node.dataset.speaker), roles);
    });
    messages.querySelectorAll('[data-typing]').forEach(n => n.dataset.typing = 'false');
    window.zhituLearning?.restore(s.learning);
    if (s.busy && s.phase === 'discussing' && !engine.state.learningConclusion) {
      engine.state.publishedMessages.forEach(m => window.zhituLearning?.consumeMessage(m));
    }
    $('#welcomeScreen').hidden = true; $('#starterQuestions').hidden = true;
    $('#discussionActions').hidden = false; chat.hidden = false;
    $('#roleStrip').hidden = !roles.length; $('#mentionRole').hidden = !roles.length;
    $('#showSources').hidden = !cited.size;
    renderRoles(); updateFollowUI();
    if (s.boardOpen && currentSource) { openBoard(); renderSource(); }
    setPhase(s.phase, s.busy ? '已恢复 · 可继续讨论' : '已恢复讨论');
    answerCard.restore(s.prompt); input.value = s.draft || ''; setBusy(false);
    if (!s.prompt && ['intake', 'waiting'].includes(s.phase) && !(s.phase === 'intake' && window.zhituLearning?.isActive() && engine.state.council?.live)) {
      const p = s.phase === 'intake' ? engine.state.intakeQueue[0] : await engine.getHostGapPrompt();
      if (p) {
        const body = messages.querySelector('.is-host:last-child .message-body');
        if (body && s.busy) body.textContent = p.text;
        answerCard.show(p.text, p.choices, s.phase === 'intake' ? 'intake' : 'goal', s.phase === 'intake' ? '继续了解基本情况' : '补充一个关键条件');
      }
    }
    scrollToLatest(true);
    if (['intake', 'learning-intake'].includes(s.phase) && window.zhituLearning?.isActive() && engine.state.council?.live) {
      messages.querySelectorAll('.profile-card').forEach(n => n.remove());
      await window.zhituLearning.startIntake(token); return;
    }
    if (['preparing', 'awaiting-start', 'ready'].includes(s.phase)) {
      if (!roles.length) {
        messages.querySelectorAll('.preparation-card').forEach(node => node.remove());
        setBusy(true);
        try { await startDiscussion(question || s.question, token); }
        catch (error) {
          if (token === generation) { kanshanStage.cancel(); setPhase('error', '本轮未完成'); await typeHost(`本次准备未完成：${error.message}`, token); }
        } finally { if (token === generation) setBusy(false); }
        return;
      }
      setBusy(true);
      try {
        if (window.zhituLearning?.isActive()) {
          messages.querySelectorAll('.profile-card').forEach(n => n.remove());
          await window.zhituLearning.startIntake(token);
        } else await askIntakeOrLaunch(token);
      } finally { if (token === generation) setBusy(false); }
    } else if (s.busy && s.phase === 'discussing') {
      setPhase('complete', '上次发言已中断 · 可补充条件继续');
      addMessage('host', '已恢复上次讨论。离开时未完成的发言已停止，你可以补充条件继续讨论。');
    }
  }
  /* 暴露给学习模式编排器和聊天记录。 */
  window.zhituHome = {
    snapshot, restore,
    setBusy, setPhase, isCurrent: (token) => token === generation,
    showLearningSources: (node) => {
      learningSourceNode = node; sourceTab = 'current'; pin(); openBoard(); renderSource();
    },
    launchFirstRound,
    askIntakeOrLaunch,
    askGoal,
    conclude,
    getEngine: () => engine,
    reset
  };
})();
