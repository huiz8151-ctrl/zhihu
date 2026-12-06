(() => {
  'use strict';
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const checkpoint = () => window.dispatchEvent(new CustomEvent('zhitu:job-checkpoint'));
  async function startIntake(rt, token) {
    const home = window.zhituHome, st = rt.state;
    home.setPhase('learning-intake', '正在准备学习问题卡');
    st.learningProfile ||= { questions: null, answers: [], completed: false };
    const profile = st.learningProfile;
    if (profile.completed) return home.launchFirstRound(token, true);
    if (!profile.questions) profile.questions = await rt.getLearningQuestions();
    if (!home.isCurrent(token)) return;
    profile.questions.forEach(q => { q.choices = window.ZhituHostResponse.normalizeChoices(q.choices, { includeSkip: true }); });
    if (!profile.questions.length) {
      rt.applyLearningProfile([], []); profile.completed = true;
      return home.launchFirstRound(token, true);
    }
    home.setPhase('intake', '填写学习问题卡'); home.setBusy(false);
    document.querySelectorAll('.profile-card').forEach(n => n.remove());
    const card = document.createElement('article'); card.className = 'profile-card';
    card.innerHTML = '<div class="profile-card-head"><span class="profile-mark">学</span><div><h3>开始前，一次确认这些情况</h3><p>可选答案，也可以自己填写；不确定的题可以留空。</p></div></div>' +
      profile.questions.map((q, i) => `<div class="profile-field"><span class="profile-field-label">${esc(q.text)}</span><div class="profile-opts">${q.choices.map(c => `<button type="button" class="profile-opt" data-field="${i}" data-value="${esc(c)}">${esc(c)}</button>`).join('')}</div><input class="profile-custom" data-answer="${i}" aria-label="${esc(q.text)}" placeholder="也可以填写你的具体情况" value="${esc(profile.answers[i] || '')}" maxlength="160"></div>`).join('') +
      '<div class="profile-card-actions"><button type="button" class="profile-submit">确定，开始讨论</button><button type="button" class="profile-skip">全部跳过，直接开始</button></div>';
    document.querySelector('#chatMessages').append(card);
    card.addEventListener('click', e => {
      const opt = e.target.closest('.profile-opt'); if (!opt) return;
      card.querySelectorAll(`.profile-opt[data-field="${opt.dataset.field}"]`).forEach(n => n.classList.toggle('is-selected', n === opt));
      profile.answers[Number(opt.dataset.field)] = opt.dataset.value;
      card.querySelector(`[data-answer="${opt.dataset.field}"]`).value = opt.dataset.value; checkpoint();
    });
    card.addEventListener('input', e => {
      if (!e.target.matches('[data-answer]')) return;
      profile.answers[Number(e.target.dataset.answer)] = e.target.value;
      card.querySelectorAll(`.profile-opt[data-field="${e.target.dataset.answer}"]`).forEach(n => n.classList.remove('is-selected')); checkpoint();
    });
    async function finish(skip) {
      if (profile.completed || !home.isCurrent(token)) return;
      if (skip) profile.answers = [];
      rt.applyLearningProfile(profile.questions, profile.answers); profile.completed = true;
      card.querySelectorAll('button,input').forEach(n => n.disabled = true);
      home.setBusy(true); checkpoint();
      try { await home.launchFirstRound(token, true); }
      catch (error) {
        if (home.isCurrent(token)) {
          home.setPhase('error', '本轮未完成，可补充信息继续');
          const notice = document.createElement('p'); notice.textContent = `讨论未完成：${error.message}`; card.after(notice);
        }
      } finally { if (home.isCurrent(token)) home.setBusy(false); }
    }
    card.querySelector('.profile-submit').onclick = () => finish(false);
    card.querySelector('.profile-skip').onclick = () => finish(true);
    const chat = document.querySelector('#chatScroll'); chat.scrollTop = chat.scrollHeight; checkpoint();
  }
  function syncGraph(rt, path, proposals, replace) {
    const sources = rt.state.council.sources;
    const previous = replace ? [] : path.getNodes();
    const byKey = new Map(previous.map(n => [n.key || n.id, n]));
    for (const proposal of proposals || []) {
      const refs = (proposal.sourceIds || []).map(id => sources.find(s => s.id === id)).filter(Boolean);
      if (!refs.length) continue;
      const old = byKey.get(proposal.key);
      const ids = [...new Set([...(old?.sourceIds || []), ...refs.map(s => s.id)])];
      const position = old && JSON.stringify(old.deps) === JSON.stringify(proposal.deps) ? { x: old.x, y: old.y } : { x: undefined, y: undefined };
      byKey.set(proposal.key, { ...old, ...proposal, ...position, id: proposal.key, sourceIds: ids,
        resources: ids.map(id => sources.find(s => s.id === id)).filter(Boolean).map(s => ({
          id: s.id, title: s.title, url: s.sourceUrl, type: '知乎经验', source: s.author, likes: s.likes ?? '未提供'
        })) });
    }
    const nodes = [...byKey.values()];
    path.setNodes(nodes);
    rt.state.learningGraph = nodes.map(({ key, name, deps }) => ({ key, name, deps }));
    path.setStatus(replace ? '学习路径已整理，点击节点查看经验依据' : '依据讨论生成中，点击节点查看经验帖');
    if (replace) path.fitView(); checkpoint();
  }
  function consumeMessage(rt, path, message) {
    if (!rt?.state.council?.live || !message.learningNodes?.length) return;
    syncGraph(rt, path, message.learningNodes, false);
  }
  window.zhituLearningLive = { startIntake, consumeMessage,
    finish: (rt, path, nodes) => syncGraph(rt, path, nodes, true) };
})();
