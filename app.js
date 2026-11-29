(function () {
  const data = window.demoData;
  const toast = document.querySelector("#toast");
  const sidebar = document.querySelector("#sidebar");
  const appShell = document.querySelector(".app-shell--sidebar");
  const workspaceMain = document.querySelector("#workspaceMain");
  const sidebarToggle = document.querySelector("#toggleSidebar");
  const pageTitle = document.querySelector("#pageTitle");
  const topbarBackToQuestions = document.querySelector("#topbarBackToQuestions");
  const topbarQuestionSeparator = document.querySelector("#topbarQuestionSeparator");
  const topbarCurrentQuestion = document.querySelector("#topbarCurrentQuestion");
  const viewNames = { home: "主页", knowledge: "知识学习", ranking: "我的问题" };
  let toastTimer;

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2800);
  }

  function setQuestionDetailCrumb(isDetail, title = "") {
    if (pageTitle) pageTitle.hidden = isDetail;
    if (topbarBackToQuestions) topbarBackToQuestions.hidden = !isDetail;
    if (topbarQuestionSeparator) topbarQuestionSeparator.hidden = !isDetail;
    if (topbarCurrentQuestion) {
      topbarCurrentQuestion.textContent = title;
      topbarCurrentQuestion.hidden = !isDetail;
    }
  }

  function showView(name, updateHash = true) {
    const nextName = viewNames[name] ? name : "home";
    document.querySelectorAll("[data-view]").forEach((view) => view.classList.toggle("is-visible", view.dataset.view === nextName));
    document.querySelectorAll("[data-nav]").forEach((item) => item.classList.toggle("is-active", item.dataset.nav === nextName));
    pageTitle.textContent = viewNames[nextName];
    setQuestionDetailCrumb(false);
    if (nextName === "ranking") showQuestionScreen("list");
    sidebar.classList.remove("is-open");
    if (updateHash) window.history.replaceState(null, "", `#${nextName}`);
    workspaceMain?.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll("[data-nav]").forEach((item) => item.addEventListener("click", () => showView(item.dataset.nav)));
  document.querySelectorAll("[data-jump]").forEach((item) => item.addEventListener("click", () => showView(item.dataset.jump)));
  document.querySelector("#openMenu").addEventListener("click", () => sidebar.classList.add("is-open"));
  document.querySelector("#closeMenu").addEventListener("click", () => sidebar.classList.remove("is-open"));

  function setSidebarCollapsed(collapsed, persist = true) {
    if (!appShell || !sidebarToggle) return;
    appShell.classList.toggle("is-sidebar-collapsed", collapsed);
    sidebarToggle.textContent = collapsed ? "›" : "‹";
    sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
    sidebarToggle.setAttribute("aria-label", collapsed ? "展开侧栏" : "收起侧栏");
    if (persist) {
      try { window.localStorage.setItem("zhitu-sidebar-collapsed", String(collapsed)); } catch (error) { /* demo can continue without persistence */ }
    }
  }

  if (sidebarToggle) {
    let collapsed = false;
    try { collapsed = window.localStorage.getItem("zhitu-sidebar-collapsed") === "true"; } catch (error) { /* demo can continue without persistence */ }
    setSidebarCollapsed(collapsed, false);
    sidebarToggle.addEventListener("click", () => setSidebarCollapsed(!appShell.classList.contains("is-sidebar-collapsed")));
  }

  function renderSaved() {
    const target = document.querySelector("#savedList");
    if (!target) return;
    target.innerHTML = data.saved.map((item, index) => `
      <article class="saved-item"><span class="saved-index">0${index + 1}</span><span class="saved-tone saved-tone--${item.tone}"></span><div><span class="saved-type">${item.type}</span><strong>${item.title}</strong><small>${item.meta}</small></div><button class="saved-open" type="button" data-jump="ranking">查看 ↗</button></article>
    `).join("");
    target.querySelectorAll("[data-jump]").forEach((item) => item.addEventListener("click", () => showView(item.dataset.jump)));
  }

  function renderPath() {
    const target = document.querySelector("#pathMap");
    target.innerHTML = data.pathNodes.map((node, index) => `
      <article class="path-node ${index > 3 ? "is-muted" : ""}"><div class="node-dot"></div><span class="node-phase">${node.phase}</span><strong>${node.title}</strong><p>${node.desc}</p></article>
    `).join("");
  }

  function renderEvidence() {
    const target = document.querySelector("#evidenceGrid");
    target.innerHTML = data.evidence.map((item) => `
      <article class="evidence-card"><div class="evidence-top"><span class="evidence-type">${item.type}</span><span class="evidence-likes">♥ ${item.likes}</span></div><blockquote>“${item.quote}”</blockquote><div class="evidence-footer"><small>${item.author}<br />${item.source}</small><a href="https://www.zhihu.com" target="_blank" rel="noreferrer">查看来源 ↗</a></div></article>
    `).join("");
  }

  function renderAgents() {
    const target = document.querySelector("#agentsRow");
    target.innerHTML = data.agents.map((agent) => `
      <article class="agent-card"><div class="agent-top"><span class="agent-avatar">${agent.avatar}</span><span class="agent-role">${agent.role}</span></div><h3>${agent.title}</h3><p>${agent.desc}</p><span class="agent-stance">${agent.stance}</span></article>
    `).join("");
  }

  const typeLabels = { answer: "高赞回答", comment: "精选评论", manual: "人工添加" };
  const stanceLabels = { support: "支持基础", practice: "支持实践", parallel: "基础与实践并行", opposition: "反对直接跳过基础", neutral: "中立观察" };
  const zhihuExperienceStorageKey = "zhitu-zhihu-experiences";
  const questionSnapshotStorageKey = "zhitu-question-answer-snapshots";
  const questionDashboardStorageKey = "zhitu-question-dashboard-open";
  const highVoteThreshold = 1000;
  let currentQuestionId = "question-ai-path";
  let currentExperienceFilter = "all";
  let currentExperienceQuery = "";
  let currentExperienceSort = "score";
  let detailInsightsCollapsed = false;
  const debatePool = new Set();
  const expandedExperienceIds = new Set();
  const liveQuestionResults = new Map();
  let questionSnapshots = {};
  let openQuestionDashboards = new Set([currentQuestionId]);

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
  }

  async function requestZhihu(path) {
    let response;
    try {
      response = await fetch(path, { headers: { Accept: "application/json" } });
    } catch (error) {
      throw new Error("无法连接本地知乎代理，请先运行 node server.mjs。");
    }
    let payload;
    try { payload = await response.json(); } catch { throw new Error("知乎代理返回了无法解析的结果。"); }
    if (!response.ok || payload.ok === false) throw new Error(payload.error?.message || "知乎接口请求失败。");
    return payload;
  }

  function formatLikes(likes) {
    if (!likes) return "—";
    return likes >= 1000 ? `${(likes / 1000).toFixed(likes % 1000 ? 1 : 0)}K` : String(likes);
  }

  function formatSignedLikes(likes) {
    if (!Number.isFinite(likes)) return "待积累";
    if (likes === 0) return "+0";
    return `${likes > 0 ? "+" : ""}${formatLikes(Math.abs(likes))}`;
  }

  function safeAvatarUrl(value) {
    const url = String(value || "").trim();
    return /^https?:\/\//i.test(url) ? url : "";
  }

  function getAuthorInitial(author = "知乎") {
    return String(author).trim().slice(0, 1) || "知";
  }

  function summarizeExperience(item) {
    const text = String(item.summary || item.content || item.title || "暂无内容").replace(/\s+/g, " ").trim();
    return text.length > 116 ? `${text.slice(0, 116)}…` : text;
  }

  function renderExperienceAvatar(item) {
    const avatarUrl = safeAvatarUrl(item.avatarUrl);
    return avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(item.author || "知乎用户")}的头像" loading="lazy" referrerpolicy="no-referrer" />` : `<span>${escapeHtml(getAuthorInitial(item.author))}</span>`;
  }

  function getExperienceScore(item) {
    return (item.likes || 0) * 0.4 + (item.relevance || 0) * 100 * 0.6;
  }

  function matchesExperienceFilter(item, filter) {
    if (filter === "all") return true;
    if (filter === "answer" || filter === "comment") return item.type === filter;
    if (filter === "manual") return item.addedBy === "user" || item.type === "manual";
    return true;
  }

  function matchesExperienceQuery(item, query) {
    if (!query) return true;
    const searchable = normalizeSearchText(`${item.title || ""} ${item.content || ""} ${item.author || ""} ${item.sourceLabel || ""}`);
    return searchable.includes(normalizeSearchText(query));
  }

  function compareExperiences(a, b) {
    if (currentExperienceSort === "likes") {
      const aLikes = Number.isFinite(a.likes) ? a.likes : -1;
      const bLikes = Number.isFinite(b.likes) ? b.likes : -1;
      return bLikes - aLikes || getExperienceScore(b) - getExperienceScore(a);
    }
    if (currentExperienceSort === "type") {
      return (typeLabels[a.type] || "经验").localeCompare(typeLabels[b.type] || "经验", "zh-CN") || getExperienceScore(b) - getExperienceScore(a);
    }
    return getExperienceScore(b) - getExperienceScore(a);
  }

  function compareRankingExperiences(a, b) {
    const aLikes = Number.isFinite(a.likes) ? a.likes : -1;
    const bLikes = Number.isFinite(b.likes) ? b.likes : -1;
    return bLikes - aLikes || compareExperiences(a, b);
  }

  function getCurrentExperiences() {
    return data.experiences.filter((item) => item.questionId === currentQuestionId);
  }

  function normalizeSearchText(value = "") {
    return String(value).toLowerCase().replace(/[\s\u3000，。！？、；：‘’“”"'（）()【】\[\]《》<>]/g, "");
  }

  function getQuestionPool() {
    const seen = new Set();
    return [...data.questions, ...(data.questionCandidates || [])].filter((question) => {
      if (seen.has(question.id)) return false;
      seen.add(question.id);
      return true;
    });
  }

  function getQuestionById(questionId) {
    return getQuestionPool().find((question) => question.id === questionId);
  }

  function searchQuestions(query) {
    const normalizedQuery = normalizeSearchText(query);
    const terms = normalizedQuery.match(/[a-z0-9]+|[\u4e00-\u9fff]/g) || [];
    return getQuestionPool().map((question) => {
      const searchable = normalizeSearchText(`${question.title} ${(question.keywords || []).join(" ")}`);
      const exact = searchable.includes(normalizedQuery) && normalizedQuery.length > 3;
      const hits = terms.filter((term) => searchable.includes(term)).length;
      const score = exact ? 100 : Math.round((hits / Math.max(terms.length, 1)) * 100);
      return { question, score };
    }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
  }

  function saveUserQuestions() {
    try { window.localStorage.setItem("zhitu-user-questions", JSON.stringify(data.questions.filter((item) => item.addedBy === "user"))); } catch (error) { /* demo can continue without persistence */ }
  }

  function loadUserQuestions() {
    try {
      const stored = JSON.parse(window.localStorage.getItem("zhitu-user-questions") || "[]");
      if (Array.isArray(stored)) {
        const storedIds = new Set(stored.map((item) => item.id));
        data.questions = [...data.questions.filter((item) => !storedIds.has(item.id)), ...stored];
      }
    } catch (error) {
      // Local storage can be unavailable when the file is opened directly.
    }
  }

  function loadQuestionDashboardState() {
    try {
      const snapshots = JSON.parse(window.localStorage.getItem(questionSnapshotStorageKey) || "{}");
      if (snapshots && typeof snapshots === "object") questionSnapshots = snapshots;
      const openIds = JSON.parse(window.localStorage.getItem(questionDashboardStorageKey) || "[]");
      if (Array.isArray(openIds) && openIds.length) openQuestionDashboards = new Set(openIds);
    } catch (error) {
      // Local storage can be unavailable when the file is opened directly.
    }
  }

  function saveQuestionDashboardState() {
    try {
      window.localStorage.setItem(questionSnapshotStorageKey, JSON.stringify(questionSnapshots));
      window.localStorage.setItem(questionDashboardStorageKey, JSON.stringify([...openQuestionDashboards]));
    } catch (error) {
      // The current session can continue if local storage is unavailable.
    }
  }

  function recordQuestionSnapshot(question) {
    if (!question || !Number.isFinite(question.answerCount)) return;
    const snapshots = Array.isArray(questionSnapshots[question.id]) ? questionSnapshots[question.id] : [];
    const answers = getQuestionExperiences(question.id).filter((item) => item.type === "answer" && Number.isFinite(item.likes));
    const next = { at: Date.now(), value: question.answerCount, likesTotal: answers.reduce((sum, item) => sum + item.likes, 0), highVote: answers.filter((item) => item.likes >= highVoteThreshold).length, label: "刚刚" };
    const previous = snapshots[snapshots.length - 1];
    if (!previous || previous.value !== next.value || previous.likesTotal !== next.likesTotal || Date.now() - Number(previous.at) > 3600000) {
      questionSnapshots[question.id] = [...snapshots, next].slice(-12);
      saveQuestionDashboardState();
    }
  }

  function getQuestionExperiences(questionId) {
    return data.experiences.filter((item) => item.questionId === questionId);
  }

  function getQuestionDashboardMetrics(question) {
    const experiences = getQuestionExperiences(question.id);
    const answers = experiences.filter((item) => item.type === "answer");
    const comments = experiences.filter((item) => item.type === "comment");
    const highVoteAnswers = answers.filter((item) => Number.isFinite(item.likes) && item.likes >= highVoteThreshold);
    const topAnswer = [...answers].filter((item) => Number.isFinite(item.likes)).sort((a, b) => b.likes - a.likes)[0];
    const likedAnswers = answers.filter((item) => Number.isFinite(item.likes));
    return {
      answerCount: Number.isFinite(question.answerCount) ? question.answerCount : null,
      collectedAnswers: answers.length,
      highVoteAnswers: highVoteAnswers.length,
      comments: comments.length,
      total: experiences.length,
      likesTotal: likedAnswers.reduce((sum, item) => sum + item.likes, 0),
      topAnswer,
      snapshots: Array.isArray(questionSnapshots[question.id]) ? questionSnapshots[question.id] : []
    };
  }

  function getWeeklyLikeGrowth(metrics) {
    const snapshots = [...metrics.snapshots].sort((a, b) => Number(a.at) - Number(b.at));
    if (!snapshots.length || !Number.isFinite(snapshots[snapshots.length - 1].likesTotal)) return { label: "待积累", rate: null, delta: null };
    const latest = snapshots[snapshots.length - 1];
    const weekAgo = snapshots.filter((item) => Number(latest.at) - Number(item.at) >= 7 * 24 * 60 * 60 * 1000).pop();
    if (weekAgo && Number(weekAgo.likesTotal) > 0) {
      const delta = latest.likesTotal - weekAgo.likesTotal;
      return { label: formatSignedLikes(delta), rate: `${delta >= 0 ? "+" : ""}${((delta / weekAgo.likesTotal) * 100).toFixed(1)}%`, delta };
    }
    const previous = snapshots.length > 1 ? snapshots[snapshots.length - 2] : null;
    if (previous && Number.isFinite(previous.likesTotal) && previous.likesTotal > 0) {
      const delta = latest.likesTotal - previous.likesTotal;
      return { label: formatSignedLikes(delta), rate: null, delta };
    }
    return { label: "待积累", rate: null, delta: null };
  }

  function renderDetailInsights() {
    const question = data.questions.find((item) => item.id === currentQuestionId) || getQuestionById(currentQuestionId);
    if (!question) return;
    const metrics = getQuestionDashboardMetrics(question);
    const answers = getQuestionExperiences(question.id).filter((item) => item.type === "answer");
    const comments = getQuestionExperiences(question.id).filter((item) => item.type === "comment");
    const manual = getQuestionExperiences(question.id).filter((item) => item.addedBy === "user" || item.type === "manual");
    const likedAnswers = answers.filter((item) => Number.isFinite(item.likes));
    const averageLikes = likedAnswers.length ? Math.round(likedAnswers.reduce((sum, item) => sum + item.likes, 0) / likedAnswers.length) : null;
    const weeklyGrowth = getWeeklyLikeGrowth(metrics);
    const setText = (selector, value) => { const node = document.querySelector(selector); if (node) node.textContent = value; };
    setText("#detailAnswerTotal", metrics.answerCount == null ? "—" : metrics.answerCount);
    setText("#detailCollectedAnswers", answers.length);
    setText("#detailHighVoteAnswers", metrics.highVoteAnswers);
    setText("#detailComments", comments.length);
    setText("#detailAvgLikes", averageLikes == null ? "—" : formatLikes(averageLikes));
    setText("#detailTopLikes", metrics.topAnswer ? formatLikes(metrics.topAnswer.likes) : "—");
    setText("#detailLikesGrowth", weeklyGrowth.label);
    setText("#detailGrowthRate", weeklyGrowth.rate || "待积累 7 天");
    setText("#rankingSyncLabel", `更新于 ${question.updatedAt || "尚未同步"}`);
    const trend = document.querySelector("#detailTrendChart");
    if (trend) trend.innerHTML = buildQuestionTrend(question, metrics);
    const breakdown = document.querySelector("#detailBreakdown");
    if (breakdown) {
      const total = Math.max(answers.length + comments.length + manual.length, 1);
      const entries = [{ label: "回答", count: answers.length, tone: "answer" }, { label: "精选评论", count: comments.length, tone: "comment" }, { label: "手动添加", count: manual.length, tone: "manual" }];
      breakdown.innerHTML = entries.map((entry) => `<div class="detail-mix-row"><div><span class="detail-mix-dot detail-mix-dot--${entry.tone}"></span><span>${entry.label}</span><strong>${entry.count}</strong></div><i><em style="width:${Math.round((entry.count / total) * 100)}%"></em></i></div>`).join("");
    }
    const panel = document.querySelector("#questionSummaryPanel");
    const toggle = document.querySelector("#toggleQuestionSummary");
    panel?.classList.toggle("is-collapsed", detailInsightsCollapsed);
    if (toggle) { toggle.setAttribute("aria-expanded", String(!detailInsightsCollapsed)); toggle.innerHTML = detailInsightsCollapsed ? "展开 <span>⌄</span>" : "收起 <span>⌃</span>"; }
  }

  function formatSnapshotLabel(timestamp) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "当前";
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }

  function buildQuestionTrend(question, metrics) {
    const snapshots = metrics.snapshots.length ? metrics.snapshots : [{ at: Date.now(), value: metrics.answerCount ?? metrics.collectedAnswers }];
    const points = snapshots.slice(-7).map((item) => ({ label: item.label || formatSnapshotLabel(item.at), value: Number(item.value) || 0 }));
    const width = 360;
    const height = 96;
    const padding = { top: 12, right: 10, bottom: 22, left: 10 };
    const max = Math.max(...points.map((point) => point.value), 1);
    const min = Math.min(...points.map((point) => point.value), 0);
    const range = Math.max(max - min, 1);
    const coords = points.map((point, index) => ({
      x: points.length === 1 ? width / 2 : padding.left + (index / (points.length - 1)) * (width - padding.left - padding.right),
      y: padding.top + ((max - point.value) / range) * (height - padding.top - padding.bottom),
      ...point
    }));
    const line = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
    const area = `${padding.left},${height - padding.bottom} ${line} ${width - padding.right},${height - padding.bottom}`;
    const circles = coords.map((point) => `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="3.5"></circle>`).join("");
    const labels = coords.length > 1 ? `<span>${escapeHtml(coords[0].label)}</span><span>${escapeHtml(coords[coords.length - 1].label)}</span>` : `<span>首次同步 · ${escapeHtml(coords[0].label)}</span>`;
    const helper = metrics.answerCount == null ? "当前接口未提供问题总回答量，暂按已收集回答展示" : points.length > 1 ? "最近 7 次同步的回答量" : "完成更多同步后形成趋势";
    return `<div class="question-trend"><div class="question-trend-heading"><div><span class="question-dashboard-label">ANSWER VOLUME</span><strong>${metrics.answerCount == null ? metrics.collectedAnswers : metrics.answerCount}</strong><small>${metrics.answerCount == null ? "已收集回答" : "问题回答量"}</small></div><span class="question-trend-helper">${helper}</span></div><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(question.title)}回答量趋势"><polygon points="${area}"></polygon><polyline points="${line}"></polyline>${circles}</svg><div class="question-trend-labels">${labels}</div></div>`;
  }

  function renderQuestionDashboard(question) {
    const metrics = getQuestionDashboardMetrics(question);
    const open = openQuestionDashboards.has(question.id);
    const topAnswer = metrics.topAnswer ? `${formatLikes(metrics.topAnswer.likes)} 赞 · ${metrics.topAnswer.title}` : "暂无赞同数据";
    return `<section class="question-dashboard ${open ? "is-open" : "is-collapsed"}" data-question-dashboard="${escapeHtml(question.id)}"><div class="question-dashboard-header"><div><span class="question-dashboard-label">QUESTION SIGNALS</span><strong>问题数据看板</strong></div><button class="question-dashboard-toggle" type="button" data-toggle-dashboard="${escapeHtml(question.id)}" aria-expanded="${String(open)}">${open ? "收起看板" : "展开看板"} <span>${open ? "⌃" : "⌄"}</span></button></div><div class="question-dashboard-body"><div class="question-dashboard-chart">${buildQuestionTrend(question, metrics)}</div><div class="question-dashboard-stats"><div><strong>${metrics.highVoteAnswers}</strong><span>高赞回答 <small>≥${formatLikes(highVoteThreshold)} 赞</small></span></div><div><strong>${metrics.comments}</strong><span>精选评论 <small>知乎返回</small></span></div><div><strong>${metrics.total}</strong><span>经验总数 <small>回答 + 评论</small></span></div></div><div class="question-dashboard-foot"><span>最高赞回答：${escapeHtml(topAnswer)}</span><span>更新于 ${escapeHtml(question.updatedAt || "尚未同步")}</span></div></div></section>`;
  }

  function renderQuestionList() {
    const target = document.querySelector("#userQuestionList");
    if (!target) return;
    target.innerHTML = data.questions.map((question, index) => `
      <article class="user-question-card" data-question-id="${escapeHtml(question.id)}">
        <div class="user-question-index">0${index + 1}</div>
        <div class="user-question-main"><span class="question-card-status">${escapeHtml(question.status || "已保存")}</span><h3>${escapeHtml(question.title)}</h3><div class="user-question-meta"><span>${escapeHtml(question.source)}</span><span>已整理 ${question.experienceCount} 条经验</span><span>更新于 ${escapeHtml(question.updatedAt)}</span></div></div>
        <button class="question-card-action" type="button" data-open-question="${escapeHtml(question.id)}">查看经验 <span>→</span></button>
        ${renderQuestionDashboard(question)}
      </article>
    `).join("");
    target.querySelectorAll("[data-open-question]").forEach((button) => button.addEventListener("click", () => showQuestionDetail(button.dataset.openQuestion)));
    target.querySelectorAll("[data-toggle-dashboard]").forEach((button) => button.addEventListener("click", (event) => {
      event.stopPropagation();
      const questionId = button.dataset.toggleDashboard;
      if (openQuestionDashboards.has(questionId)) openQuestionDashboards.delete(questionId); else openQuestionDashboards.add(questionId);
      saveQuestionDashboardState();
      renderQuestionList();
    }));
    target.querySelectorAll(".user-question-card").forEach((card) => card.addEventListener("click", (event) => { if (!event.target.closest("button")) showQuestionDetail(card.dataset.questionId); }));
  }

  function showQuestionScreen(screen) {
    const list = document.querySelector("#questionListScreen");
    const detail = document.querySelector("#questionDetailScreen");
    const showDetail = screen === "detail";
    list.classList.toggle("is-visible", !showDetail);
    detail.classList.toggle("is-visible", showDetail);
    detail.setAttribute("aria-hidden", String(!showDetail));
    setQuestionDetailCrumb(showDetail, document.querySelector("#detailQuestionTitle")?.textContent || "");
  }

  function showQuestionDetail(questionId = currentQuestionId) {
    let question = getQuestionById(questionId) || liveQuestionResults.get(questionId) || data.questions[0];
    if (!question) return;
    if (!data.questions.some((item) => item.id === question.id)) {
      data.questions.unshift({ ...question, status: "已添加", addedBy: "user", experienceCount: 0 });
      question = data.questions[0];
      saveUserQuestions();
      renderQuestionList();
    }
    currentQuestionId = question.id;
    openQuestionDashboards.add(question.id);
    saveQuestionDashboardState();
    document.querySelector("#detailQuestionTitle").textContent = question.title;
    document.querySelector("#detailQuestionSource").textContent = question.answerCount == null ? `${question.source} · 等待实时查找` : `${question.source} · ${question.answerCount} 个相关回答`;
    const lastSyncNode = document.querySelector("#detailLastSync");
    if (lastSyncNode) lastSyncNode.textContent = question.updatedAt || "尚未同步";
    document.querySelector("#experienceCount").textContent = getCurrentExperiences().length;
    currentExperienceQuery = "";
    currentExperienceSort = "score";
    const searchNode = document.querySelector("#experienceSearch");
    const sortNode = document.querySelector("#experienceSort");
    if (searchNode) searchNode.value = "";
    if (sortNode) sortNode.value = "score";
    document.querySelectorAll(".ranking-tab").forEach((button) => button.classList.toggle("is-active", button.dataset.rankFilter === "all"));
    const notice = document.querySelector("#dataNotice");
    if (notice) notice.innerHTML = "<span>ⓘ</span>当前问题尚未同步最新知乎资料。点击“查找相关回答”后，将替换为真实回答和知乎返回的精选评论。";
    showQuestionScreen("detail");
    renderRanking("all");
    if (getCurrentExperiences().some((item) => item.addedBy === "zhihu")) {
      if (notice) notice.innerHTML = "<span>ⓘ</span>已展示此前收集的知乎回答和精选评论；点击“查找相关回答”可重新同步。";
    } else {
      void loadQuestionEvidence(question);
    }
  }

  function renderRanking(filter = currentExperienceFilter) {
    currentExperienceFilter = filter;
    const target = document.querySelector("#rankingList");
    const rows = getCurrentExperiences().filter((item) => matchesExperienceFilter(item, filter) && matchesExperienceQuery(item, currentExperienceQuery)).sort(compareRankingExperiences);
    const maxLikes = Math.max(...rows.map((item) => Number.isFinite(item.likes) ? item.likes : 0), 1);
    target.innerHTML = rows.length ? rows.map((item, index) => {
      const type = item.type === "comment" ? "精选评论" : item.tag || typeLabels[item.type] || "经验";
      const stance = stanceLabels[item.stance] || item.stanceLabel || "未分类";
      const inPool = debatePool.has(item.id);
      const sourceAction = item.sourceUrl ? `<a class="experience-source-link" href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noreferrer">查看原文 ↗</a>` : `<span class="experience-source-link is-muted">暂无链接</span>`;
      const relevanceLabel = item.relevance ? `相关度 ${item.relevance}%` : item.addedBy === "zhihu" ? "知乎实时结果" : "未标注相关度";
      const likesLabel = item.likes == null ? "知乎未提供" : item.type === "manual" ? "手动添加" : "赞同";
      const commentsLabel = item.commentCount == null ? "" : ` · ${item.commentCount} 条评论`;
      const rank = index + 1;
      const rankClass = rank <= 3 ? ` rank-top-${rank}` : "";
      const heat = Number.isFinite(item.likes) ? Math.max(4, Math.round((item.likes / maxLikes) * 100)) : 3;
      const expanded = expandedExperienceIds.has(item.id);
      const detailText = String(item.content || "").trim();
      const isSummary = item.contentKind === "summary";
      const detailLabel = item.type === "comment" ? "查看评论详情" : expanded ? "收起回答详情" : isSummary ? "查看回答摘要" : "查看完整回答";
      const detailTitle = item.type === "comment" ? "评论内容" : isSummary ? "知乎返回的回答摘要" : "回答正文";
      const detailBlock = expanded ? `<div class="experience-detail"><div class="experience-detail-label">${detailTitle}</div><p>${escapeHtml(detailText || "知乎暂未返回正文，请查看原文。").replace(/\n/g, "<br />")}</p>${item.sourceUrl ? `<a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noreferrer">在知乎打开原文 ↗</a>` : ""}</div>` : "";
      const medal = rank <= 3 ? `<span class="rank-medal rank-medal--${["gold", "silver", "bronze"][rank - 1]}" aria-label="${["金牌", "银牌", "铜牌"][rank - 1]}"><i>${rank}</i></span>` : "";
      return `<article class="experience-row${rankClass} ${expanded ? "is-expanded" : ""}"><div class="experience-index">${medal}<strong>${String(rank).padStart(2, "0")}</strong></div><div class="experience-avatar experience-avatar--${item.type}">${renderExperienceAvatar(item)}</div><div class="experience-main"><div class="experience-meta"><span class="experience-type experience-type--${item.type}">${escapeHtml(type)}</span><span class="experience-stance">${escapeHtml(stance)}</span><span class="experience-relevance">${escapeHtml(relevanceLabel)}</span></div><div class="experience-author"><strong>${escapeHtml(item.author || "知乎用户")}</strong><span>${escapeHtml(item.sourceLabel || "知乎内容")}${escapeHtml(commentsLabel)}</span></div><h3>${escapeHtml(item.title)}</h3><p class="experience-summary">${escapeHtml(summarizeExperience(item))}</p><div class="experience-heat" aria-label="点赞热度"><i style="width:${heat}%"></i></div><div class="experience-footer"><span class="experience-footer-source">${escapeHtml(item.sourceLabel || "知乎内容")}</span><span class="experience-actions"><button class="experience-detail-button" type="button" data-detail-id="${escapeHtml(item.id)}">${detailLabel} <span>${expanded ? "⌃" : "↘"}</span></button>${sourceAction}<button class="pool-button ${inPool ? "is-added" : ""}" type="button" data-pool-id="${escapeHtml(item.id)}">${inPool ? "已加入辩论池" : "加入辩论池 ＋"}</button></span></div>${detailBlock}</div><div class="experience-likes"><strong>${item.likes == null ? "—" : `♥ ${formatLikes(item.likes)}`}</strong><small>${escapeHtml(likesLabel)}</small></div></article>`;
    }).join("") : `<div class="empty-experience">当前筛选下还没有经验，试试切换标签、清空搜索或手动添加一条。</div>`;
    target.querySelectorAll("[data-detail-id]").forEach((button) => button.addEventListener("click", (event) => {
      event.stopPropagation();
      const id = button.dataset.detailId;
      if (expandedExperienceIds.has(id)) expandedExperienceIds.delete(id); else expandedExperienceIds.add(id);
      renderRanking(currentExperienceFilter);
    }));
    target.querySelectorAll("[data-pool-id]").forEach((button) => button.addEventListener("click", () => {
      const id = button.dataset.poolId;
      if (debatePool.has(id)) { debatePool.delete(id); showToast("已从辩论池移除。"); } else { debatePool.add(id); showToast("已加入 Agent 辩论池。"); }
      renderRanking(currentExperienceFilter);
      updateExperienceInsights();
    }));
    updateExperienceInsights();
  }

  function updateExperienceInsights() {
    const experiences = getCurrentExperiences();
    const countNode = document.querySelector("#experienceCount");
    if (countNode) countNode.textContent = experiences.length;
    const currentQuestion = data.questions.find((question) => question.id === currentQuestionId);
    if (currentQuestion) currentQuestion.experienceCount = experiences.length;
    renderQuestionList();
    const answers = experiences.filter((item) => item.type === "answer");
    const comments = experiences.filter((item) => item.type === "comment");
    const manual = experiences.filter((item) => item.addedBy === "user" || item.type === "manual");
    const authors = new Set(experiences.map((item) => String(item.author || "").trim()).filter(Boolean));
    const likedAnswers = answers.filter((item) => Number.isFinite(item.likes));
    const averageLikes = likedAnswers.length ? Math.round(likedAnswers.reduce((sum, item) => sum + item.likes, 0) / likedAnswers.length) : null;
    const topAnswer = [...likedAnswers].sort((a, b) => b.likes - a.likes)[0];
    const setText = (selector, value) => { const node = document.querySelector(selector); if (node) node.textContent = value; };
    setText("#metricTotal", experiences.length);
    setText("#metricAnswers", answers.length);
    setText("#metricComments", comments.length);
    setText("#metricAuthors", authors.size);
    setText("#metricAvgLikes", averageLikes == null ? "—" : formatLikes(averageLikes));
    setText("#metricTopAnswer", topAnswer ? `${formatLikes(topAnswer.likes)} 赞` : "暂无赞同数据");
    setText("#metricDebate", debatePool.size);
    setText("#metricManual", manual.length);
    const breakdown = document.querySelector("#experienceBreakdown");
    if (breakdown) {
      const total = Math.max(experiences.length, 1);
      const entries = [{ label: "高赞回答", count: answers.length, tone: "answer" }, { label: "精选评论", count: comments.length, tone: "comment" }, { label: "手动添加", count: manual.length, tone: "manual" }];
      breakdown.innerHTML = entries.map((entry) => `<div class="breakdown-row"><div class="breakdown-label"><span class="breakdown-swatch breakdown-swatch--${entry.tone}"></span><span>${entry.label}</span><strong>${entry.count}</strong></div><div class="breakdown-track"><i style="width:${Math.round((entry.count / total) * 100)}%"></i></div></div>`).join("");
    }
    const status = document.querySelector("#coverageStatus");
    if (status) status.classList.toggle("is-live", experiences.some((item) => item.addedBy === "zhihu"));
    renderDetailInsights();
  }

  function loadManualExperiences() {
    try {
      const stored = JSON.parse(window.localStorage.getItem("zhitu-manual-experiences") || "[]");
      if (Array.isArray(stored)) data.experiences = [...stored.map((item) => ({ ...item, questionId: item.questionId || currentQuestionId })), ...data.experiences.filter((item) => item.addedBy !== "user")];
    } catch (error) {
      // Local storage can be unavailable when the file is opened directly.
    }
  }

  function loadZhihuExperiences() {
    try {
      const stored = JSON.parse(window.localStorage.getItem(zhihuExperienceStorageKey) || "[]");
      if (!Array.isArray(stored) || !stored.length) return;
      const questionIds = new Set(stored.map((item) => item.questionId).filter(Boolean));
      data.experiences = [
        ...data.experiences.filter((item) => !questionIds.has(item.questionId) || item.addedBy === "user"),
        ...stored.map((item) => ({ ...item, addedBy: "zhihu" }))
      ];
    } catch (error) {
      // Local storage can be unavailable when the file is opened directly.
    }
  }

  function saveZhihuExperiences() {
    try {
      window.localStorage.setItem(zhihuExperienceStorageKey, JSON.stringify(data.experiences.filter((item) => item.addedBy === "zhihu")));
    } catch (error) {
      // The current session can continue if local storage is unavailable.
    }
  }

  function setEvidenceLoading(message) {
    const target = document.querySelector("#rankingList");
    if (target) target.innerHTML = `<div class="evidence-loading"><span class="status-dot"></span>${escapeHtml(message)}</div>`;
  }

  async function loadQuestionEvidence(question, { manual = false } = {}) {
    if (!question || currentQuestionId !== question.id) return;
    const notice = document.querySelector("#dataNotice");
    const button = document.querySelector("#importQuestion");
    if (!manual && getCurrentExperiences().some((item) => item.addedBy === "zhihu")) return;
    if (button) {
      button.disabled = true;
      button.innerHTML = "正在查找知乎…";
    }
    setEvidenceLoading("正在收集当前问题下的知乎回答和精选评论…");
    if (notice) notice.innerHTML = "<span>ⓘ</span>正在从知乎开放能力获取当前问题的真实内容，请稍候。";
    try {
      const params = new URLSearchParams({ query: question.title });
      if (question.sourceUrl) params.set("questionUrl", question.sourceUrl);
      const result = await requestZhihu(`/api/zhihu/evidence?${params.toString()}`);
      if (currentQuestionId !== question.id) return;
      const manualItems = data.experiences.filter((item) => item.questionId === currentQuestionId && item.addedBy === "user");
      const liveItems = (result.items || []).map((item) => ({ ...item, questionId: currentQuestionId }));
      data.experiences = data.experiences.filter((item) => item.questionId !== currentQuestionId || item.addedBy === "user");
      data.experiences.push(...liveItems, ...manualItems.filter((item) => !liveItems.some((live) => live.id === item.id)));
      saveZhihuExperiences();
      if (Number.isFinite(result.answerCount)) question.answerCount = result.answerCount;
      question.updatedAt = "刚刚";
      recordQuestionSnapshot(question);
      question.experienceCount = data.experiences.filter((item) => item.questionId === currentQuestionId).length;
      saveUserQuestions();
      document.querySelector("#detailQuestionSource").textContent = `${question.source} · 知乎实时返回 ${liveItems.filter((item) => item.type === "answer").length} 条回答`;
      const lastSyncNode = document.querySelector("#detailLastSync");
      if (lastSyncNode) lastSyncNode.textContent = question.updatedAt;
      if (notice) notice.innerHTML = "<span>ⓘ</span>回答与精选评论来自知乎开放能力；精选评论不包含官方点赞数，因此不会伪造评论热度。";
      renderRanking("all");
      showToast(liveItems.length ? `已获取 ${liveItems.length} 条知乎回答和精选评论。` : "知乎没有返回当前问题的可用内容。");
    } catch (error) {
      const target = document.querySelector("#rankingList");
      if (target) target.innerHTML = `<div class="evidence-loading is-error">${escapeHtml(error.message)}</div>`;
      if (notice) notice.innerHTML = "<span>ⓘ</span>知乎内容暂时无法加载。请确认本地服务已启动，并检查授权或接口额度。";
      showToast(error.message);
    } finally {
      if (button) {
        button.disabled = false;
        button.innerHTML = "查找相关回答 <span>↗</span>";
      }
    }
  }

  function saveManualExperiences() {
    try { window.localStorage.setItem("zhitu-manual-experiences", JSON.stringify(data.experiences.filter((item) => item.addedBy === "user"))); } catch (error) { /* demo can continue without persistence */ }
  }

  function setQuestionSearchModal(open) {
    const modal = document.querySelector("#questionSearchModal");
    modal.classList.toggle("is-open", open);
    modal.setAttribute("aria-hidden", String(!open));
    if (open) {
      const input = document.querySelector("#questionSearchInput");
      input.value = "";
      document.querySelector("#questionSearchStatus").textContent = "输入问题后开始搜索";
      document.querySelector("#questionSearchResults").innerHTML = "";
      window.setTimeout(() => input.focus(), 0);
    }
  }

  function renderQuestionSearchResults(items, query) {
    const target = document.querySelector("#questionSearchResults");
    const status = document.querySelector("#questionSearchStatus");
    liveQuestionResults.clear();
    const matches = (items || []).map((question) => {
      liveQuestionResults.set(question.id, question);
      return { question };
    });
    if (!matches.length) {
      status.textContent = "知乎没有返回相关问题";
      target.innerHTML = `<div class="question-search-empty"><strong>暂时没有合适的知乎问题</strong><span>可以直接创建“${escapeHtml(query)}”，创建后再搜索相关知乎内容。</span><button class="secondary-button" type="button" data-create-question>创建这个问题</button></div>`;
    } else {
      status.textContent = `知乎返回 ${matches.length} 个相关问题`;
      target.innerHTML = matches.map(({ question }) => `<article class="question-match-card"><div><span class="question-match-score">知乎实时结果</span><h3>${escapeHtml(question.title)}</h3><small>${escapeHtml(question.source)} · 可进入后查找真实回答和精选评论</small></div><button class="question-card-action" type="button" data-search-question="${escapeHtml(question.id)}">查看相关答案 <span>→</span></button></article>`).join("");
    }
    target.querySelectorAll("[data-search-question]").forEach((button) => button.addEventListener("click", () => {
      selectQuestion(button.dataset.searchQuestion);
    }));
    target.querySelectorAll("[data-create-question]").forEach((button) => button.addEventListener("click", () => createQuestion(query)));
  }

  function renderQuestionSearchError(message) {
    const target = document.querySelector("#questionSearchResults");
    const status = document.querySelector("#questionSearchStatus");
    status.textContent = "知乎搜索失败";
    target.innerHTML = `<div class="question-search-empty is-error"><strong>暂时无法获取知乎结果</strong><span>${escapeHtml(message)}</span><small>请确认已通过 node server.mjs 启动本地服务，并检查知乎接口额度或授权状态。</small></div>`;
  }

  function createQuestion(rawTitle) {
    const title = String(rawTitle || "").trim();
    if (!title) {
      document.querySelector("#questionSearchInput").focus();
      showToast("先写下一个你真正想解决的问题。");
      return;
    }
    const existing = data.questions.find((question) => normalizeSearchText(question.title) === normalizeSearchText(title));
    if (existing) {
      setQuestionSearchModal(false);
      showView("ranking");
      showQuestionDetail(existing.id);
      return;
    }
    const question = { id: `question-${Date.now()}`, title, source: "我的问题 · 手动创建", keywords: title.split(/[，。！？、\s]+/).filter(Boolean), answerCount: null, experienceCount: 0, updatedAt: "刚刚", status: "待整理", addedBy: "user" };
    data.questions.unshift(question);
    saveUserQuestions();
    setQuestionSearchModal(false);
    renderQuestionList();
    showView("ranking");
    showQuestionDetail(question.id);
    showToast("问题已创建，可以开始收集回答和评论。");
  }

  function selectQuestion(questionId) {
    const question = getQuestionById(questionId) || liveQuestionResults.get(questionId);
    if (!question) return;
    setQuestionSearchModal(false);
    showView("ranking");
    showQuestionDetail(question.id);
    showToast("已打开这个问题，可以开始收集回答和评论。");
  }

  function bindQuestionSearch() {
    document.querySelector("#newQuestion").addEventListener("click", () => setQuestionSearchModal(true));
    document.querySelector("#closeQuestionSearch").addEventListener("click", () => setQuestionSearchModal(false));
    document.querySelector("#cancelQuestionSearch").addEventListener("click", () => setQuestionSearchModal(false));
    document.querySelector("#questionSearchModal").addEventListener("click", (event) => { if (event.target.id === "questionSearchModal") setQuestionSearchModal(false); });
    document.querySelector("#questionSearchForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const query = document.querySelector("#questionSearchInput").value.trim();
      if (!query) return;
      const searchButton = event.currentTarget.querySelector("button[type=submit]");
      if (searchButton) { searchButton.disabled = true; searchButton.innerHTML = "正在搜索知乎…"; }
      document.querySelector("#questionSearchStatus").textContent = "正在搜索知乎…";
      try {
        const result = await requestZhihu(`/api/zhihu/questions?q=${encodeURIComponent(query)}`);
        renderQuestionSearchResults(result.items || [], query);
      } catch (error) {
        renderQuestionSearchError(error.message);
      } finally {
        if (searchButton) { searchButton.disabled = false; searchButton.innerHTML = "查找相关问题 <span>→</span>"; }
      }
    });
    document.querySelector("#createQuestionFromInput").addEventListener("click", () => createQuestion(document.querySelector("#questionSearchInput").value));
  }

  function setModal(open) {
    const modal = document.querySelector("#evidenceModal");
    modal.classList.toggle("is-open", open);
    modal.setAttribute("aria-hidden", String(!open));
    if (open) document.querySelector("#manualContent").focus();
  }

  function bindEvidenceModal() {
    document.querySelector("#openEvidenceModal").addEventListener("click", () => setModal(true));
    document.querySelector("#closeEvidenceModal").addEventListener("click", () => setModal(false));
    document.querySelector("#cancelEvidence").addEventListener("click", () => setModal(false));
    document.querySelector("#evidenceModal").addEventListener("click", (event) => { if (event.target.id === "evidenceModal") setModal(false); });
    document.querySelector("#evidenceForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const content = document.querySelector("#manualContent").value.trim();
      if (!content) return;
      const type = document.querySelector("#manualType").value;
      const stance = document.querySelector("#manualStance").value;
      const sourceUrl = document.querySelector("#manualSource").value.trim();
      const newExperience = { id: `manual-${Date.now()}`, questionId: currentQuestionId, type, source: "user", tag: "人工添加", title: content.length > 28 ? `${content.slice(0, 28)}…` : content, content, author: "我的经验", sourceLabel: "本地手动添加", sourceUrl, likes: 0, relevance: 0, stance, stanceLabel: stanceLabels[stance], addedBy: "user" };
      data.experiences.unshift(newExperience);
      saveManualExperiences();
      setModal(false);
      document.querySelector("#evidenceForm").reset();
      renderRanking(currentExperienceFilter);
      showToast("经验已添加到当前问题。");
    });
  }

  function bindWarehouseControls() {
    const search = document.querySelector("#experienceSearch");
    const sort = document.querySelector("#experienceSort");
    search?.addEventListener("input", (event) => {
      currentExperienceQuery = event.target.value.trim();
      renderRanking(currentExperienceFilter);
    });
    sort?.addEventListener("change", (event) => {
      currentExperienceSort = event.target.value;
      renderRanking(currentExperienceFilter);
    });
  }

  function bindDetailInsights() {
    document.querySelector("#toggleQuestionSummary")?.addEventListener("click", () => {
      detailInsightsCollapsed = !detailInsightsCollapsed;
      renderDetailInsights();
    });
  }

  function bindForms() {
    const questionInput = document.querySelector("#questionInput");
    document.querySelectorAll(".example-chip").forEach((button) => button.addEventListener("click", () => {
      questionInput.value = button.dataset.question;
      questionInput.focus();
      showToast("已替换为这个问题，你可以继续调整。");
    }));
    document.querySelectorAll(".goal-option").forEach((button) => button.addEventListener("click", () => {
      document.querySelectorAll(".goal-option").forEach((item) => item.classList.remove("is-selected"));
      button.classList.add("is-selected");
    }));
    document.querySelector("#questionForm").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!questionInput.value.trim()) { questionInput.focus(); showToast("先写下一个你真正想解决的问题吧。"); return; }
      showView("knowledge");
      showToast("正在结合知乎经验和你的背景生成路径……");
    });
  }

  document.querySelectorAll(".ranking-tab").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll(".ranking-tab").forEach((item) => item.classList.remove("is-active"));
    button.classList.add("is-active");
    renderRanking(button.dataset.rankFilter);
  }));

  document.querySelector("#importQuestion").addEventListener("click", () => {
    const question = data.questions.find((item) => item.id === currentQuestionId);
    if (question) void loadQuestionEvidence(question, { manual: true });
  });
  topbarBackToQuestions?.addEventListener("click", () => {
    showQuestionScreen("list");
    workspaceMain?.scrollTo({ top: 0, behavior: "smooth" });
  });

  loadUserQuestions();
  loadManualExperiences();
  loadZhihuExperiences();
  loadQuestionDashboardState();
  renderSaved(); renderPath(); renderEvidence(); renderQuestionList(); renderRanking(); bindForms(); bindEvidenceModal(); bindQuestionSearch(); bindWarehouseControls(); bindDetailInsights(); showQuestionScreen("list");
  const initialView = window.location.hash.slice(1);
  if (viewNames[initialView]) showView(initialView, false);
})();
