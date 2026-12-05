/* 学习模式：模式切换 + 资料卡 + 左路径实时生成编排 */
(function () {
  'use strict';

  var mode = 'daily';                 // daily | learning
  var TOPIC = null;                   // 当前议题
  var lastGoal = null;                // 最近一次矛盾点答案（区分跳过）
  var activeToken = -1;               // 当前讨论 token（由 home.js 传入）
  var path = null;                    // createLearningPath 实例
  var modeLocked = false;              // 提问后锁定模式切换

  function byId(id) { return document.getElementById(id); }
  function toast(msg) {
    var t = byId('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('is-visible'); }, 2200);
  }

  var PHASE_PALETTE = ['#0f88eb', '#00b96b', '#ff9607', '#7c4dff', '#14b8a6', '#e54d8f', '#f79009', '#86b7fe'];

  /* ---------- 学习路径：事件 → 节点的生成规则 ---------- */
  function addNode(n) { if (path) path.addNode(n); }
  function clearPath() { if (path) { path.clear(); path.setStatus('等待开始讨论…'); } }

  function seedPath(topic) {
    if (!path) return;
    TOPIC = topic;
    lastGoal = null;
    path.clear();
    var root = topic === 'career-grad'
      ? { name: '拆解转岗 / 深造目标', phase: '定位', effort: 2, difficulty: 1, desc: '结合个人背景与现金流约束，确定主攻方向。', deliverable: '明确方向与关键约束' }
      : { name: '明确学习目标与起点', phase: '定位', effort: 3, difficulty: 1, desc: '拆解要解决的问题，确认当前基础与目标之间的差距。', deliverable: '一份目标与差距清单' };
    path.addNode(root);
    path.setStatus('已结合议题生成路径起点，讨论中会持续生长…');
  }

  function milestoneNodes(answer) {
    if (TOPIC === 'career-grad') {
      if (answer === '公司内有相关业务可接触') return [
        { name: '内部转岗：补齐算法基础', phase: '转岗', effort: 30, difficulty: 3, desc: '围绕内部岗位要求补数据结构与算法，保住现金流。', deliverable: '通过一次内部岗位技术面' },
        { name: '在公司项目里落地练手', phase: '项目', effort: 20, difficulty: 2, desc: '争取参与内部 AI 相关任务，用真实业务练手。', deliverable: '一个可复述的内部项目经历' }
      ];
      if (answer === '传统业务，内部无相关团队') return [
        { name: '在职攒技术作品集', phase: '项目', effort: 40, difficulty: 4, desc: '业余时间系统做作品，弥补无内部项目的问题。', deliverable: '2 个可展示的完整项目' },
        { name: '评估脱产读研投入产出', phase: '深造', effort: 10, difficulty: 2, desc: '对比读研门槛回报与在职积累，做决策。', deliverable: '一份转岗 vs 深造决策文档' }
      ];
      return [{ name: '先按最小成本试水再定', phase: '定位', effort: 4, difficulty: 1, desc: '信息不足时先用小投入验证，再决定路线。', deliverable: '一次低成本试水记录' }];
    }
    // ai-learning
    if (answer === '每周不到 6 小时（零散时间）') return [
      { name: '碎片时间最小闭环', phase: '实战', effort: 8, difficulty: 2, desc: '零散时间先跑通最小调用流程，建立快速反馈。', deliverable: '跑通一个最小可用的调用 demo' },
      { name: '任务驱动补长期基础', phase: '机器学习', effort: 20, difficulty: 3, desc: '以任务为导向倒推补基础，避免长战线断供。', deliverable: '一份任务导向的基础清单' }
    ];
    if (answer === '每周 6—12 小时') return [
      { name: '机器学习基础', phase: '机器学习', effort: 24, difficulty: 3, desc: '建立训练、验证、评估直觉，理解过拟合与泛化。', deliverable: '完成一次小数据集训练与评估' },
      { name: '一个完整小项目', phase: '实战', effort: 30, difficulty: 3, desc: '用真实数据走完从取得到评估的闭环。', deliverable: '一个有评估指标的完整项目' }
    ];
    if (answer === '每周 15 小时以上（整块时间）') return [
      { name: '数学与概率基础', phase: '基础', effort: 40, difficulty: 3, desc: '补向量、矩阵、概率，够用即可不深入证明。', deliverable: '能解释 embedding 与高维空间' },
      { name: '深度学习与 Transformer', phase: '大模型', effort: 48, difficulty: 4, desc: '看懂反向传播与注意力机制的工作方式。', deliverable: '能解释 Transformer 核心结构' },
      { name: '完整 RAG 项目', phase: '实战', effort: 40, difficulty: 4, desc: '综合路线，产出可复现的作品集项目。', deliverable: '有评估指标的完整 RAG 项目 + 复盘' }
    ];
    if (answer === '手头有现成任务或数据') return [
      { name: '带着真实任务学工具', phase: '实战', effort: 16, difficulty: 2, desc: '用真实任务牵引 API 调用与召回评估等技能。', deliverable: '真实任务的最小可用版本' }
    ];
    if (answer === '暂无具体任务场景') return [
      { name: '从公开数据集造练手任务', phase: '实战', effort: 10, difficulty: 1, desc: '先选一个公开数据集，把问题定义成一个练手任务。', deliverable: '一个可运行的练手任务定义' }
    ];
    return [{ name: '待定：先按最小成本试水', phase: '定位', effort: 4, difficulty: 1, desc: '信息不足时先小投入验证方向。', deliverable: '一次低成本试水记录' }];
  }

  function onEngineEvent(type, state) {
    var ses = state.council && state.council.session;
    if (type === 'init') {
      modeLocked = true;
      modeSwitch.classList.add('is-locked');
      if (mode === 'learning' && path) {
        panel.hidden = false;
        if (state.council?.live) { clearPath(); path.setStatus('知识节点将在经验讨论中生成'); }
        else if (ses) seedPath(ses.topic);
      } else {
        panel.hidden = true;
      }
      return;
    }
    if (mode !== 'learning' || !path || !ses) return;
    if (state.council?.live) return;
    if (type === 'supplement') {
      var goal = ses.user_context && ses.user_context.goal;
      if (goal && goal !== lastGoal) {
        lastGoal = goal;
        milestoneNodes(goal).forEach(addNode);
        path.setStatus('矛盾点已生成 ' + milestoneNodes(goal).length + ' 个学习节点');
      } else {
        path.setStatus('该条件未知，路径暂未扩展');
      }
    } else if (type === 'conclude') {
      addNode({ name: '复盘与下一步行动', phase: '收尾', effort: 4, difficulty: 1, desc: '根据各方最终建议整理执行清单。', deliverable: '一份可执行的下一步计划' });
      path.setStatus('路径已生成，可自由拖拽编辑');
      try { path.fitView(); } catch (e) { /* ignore */ }
    }
  }

  /* ========== UI：模式切换 + 资料卡 + 画布工具 + 编辑弹窗 ========== */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function runtime() { return window.zhituActiveRuntime && window.zhituActiveRuntime(); }
  function scrollChat() { var c = byId('chatScroll'); if (c) c.scrollTop = c.scrollHeight; }

  var modeSwitch = byId('modeSwitch');
  var panel = byId('learningPathPanel');

  /* 路径画布实例 */
  path = window.createLearningPath({
    graph: byId('lpGraph'),
    empty: byId('lpEmpty'),
    status: byId('lpStatus'),
    onNodeClick: function (node) {
      if (node.sourceIds?.length) window.zhituHome.showLearningSources(node);
      else openNodeEdit(node);
    },
    onNodeEdit: openNodeEdit
  });

  /* 引擎事件 → 路径实时生长 */
  window.zhituEngine.subscribe(onEngineEvent);

  /* 新讨论(reset)时清空路径 */
  window.addEventListener('zhitu:runtime-reset', function () {
    clearPath();
    modeLocked = false;
    modeSwitch.classList.remove('is-locked');
    panel.hidden = true;
  });

  /* 模式切换 */
  function applyMode() {
    modeSwitch.querySelectorAll('.mode-option').forEach(function (b) { b.classList.toggle('is-active', b.dataset.mode === mode); });
    var homeEl = document.getElementById('home');
    if (homeEl) homeEl.dataset.mode = mode;
    document.querySelectorAll('#starterQuestions [data-example-mode]').forEach(function (button) {
      button.hidden = button.dataset.exampleMode !== mode;
    });
  }
  /* 拨块按下时轻微拉伸，松开后弹性拨过去 */
  modeSwitch.addEventListener('pointerdown', function () { if (!modeLocked) modeSwitch.classList.add('is-pressing'); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
    modeSwitch.addEventListener(t, function () { modeSwitch.classList.remove('is-pressing'); });
  });
  modeSwitch.addEventListener('click', function (e) {
    if (modeLocked) return;
    var b = e.target.closest('.mode-option');
    if (!b) return;
    setMode(b.dataset.mode);
    applyMode();
  });

  /* 工具栏 */
  byId('lpAddNode').addEventListener('click', function () {
    path.addNode({ name: '新学习节点', phase: '定位', effort: 4, difficulty: 2, desc: '点击节点可编辑内容、时长与难度。', deliverable: '' });
  });
  byId('lpZoomOut').addEventListener('click', function () { path.zoom(0.85); });
  byId('lpZoomIn').addEventListener('click', function () { path.zoom(1.18); });
  byId('lpFit').addEventListener('click', function () { path.fitView(); });

  /* 存为图谱：落到知识图谱库 zhitu-kg-lib-v1 */
  byId('lpSaveBtn').addEventListener('click', saveAsGraph);
  function saveAsGraph() {
    var nodes = path.getNodes();
    if (!nodes.length) { toast('还没有节点可保存'); return; }
    var KG = window.KNOWLEDGE_DATA;
    var rt = runtime();
    var question = (rt && rt.state && rt.state.council && rt.state.council.session && rt.state.council.session.question) || '学习路径';
    var phaseMap = {}, phases = [];
    nodes.forEach(function (n) {
      var p = n.phase || '定位';
      if (!(p in phaseMap)) {
        phaseMap[p] = phases.length;
        phases.push({ id: 'p' + (phases.length + 1), name: p, order: phases.length + 1, color: PHASE_PALETTE[phases.length % PHASE_PALETTE.length] });
      }
    });
    var totalEffort = nodes.reduce(function (s, n) { return s + (Number(n.effort) || 0); }, 0);
    var graph = {
      id: 'kg-' + Date.now().toString(36),
      title: question.length > 24 ? question.slice(0, 23) + '…' : question,
      question: question,
      createdAt: KG.formatNow(), updatedAt: KG.formatNow(),
      weeklyHours: 10, totalWeeks: Math.max(1, Math.ceil(totalEffort / 10)), note: '',
      phases: phases,
      nodes: nodes.map(function (n) {
        var p = n.phase || '定位';
        return {
          id: n.id, name: n.name, phase: 'p' + (phaseMap[p] + 1),
          effort: Number(n.effort) || 1, difficulty: Number(n.difficulty) || 1, done: !!n.done,
          desc: n.desc || '', deliverable: n.deliverable || '',
          deps: (n.deps || []).slice(), resources: (n.resources || []), sourceIds: (n.sourceIds || []).slice()
        };
      })
    };
    var lib = KG.loadLib();
    lib.graphs.push(graph); lib.activeId = graph.id;
    try {
      localStorage.setItem(KG.LS_KEY, JSON.stringify(lib));
      toast('已保存到知识图谱库');
      if (window.zhituKnowledge) window.zhituKnowledge.refresh();
    } catch (err) { toast('保存失败：本地存储不可用'); }
  }

  /* 节点编辑弹窗 */
  function openNodeEdit(node) {
    if (!node) return;
    var phases = ['定位', '基础', '机器学习', '大模型', '项目', '实战', '转岗', '深造', '决策', '收尾'];
    var others = path.getNodes().filter(function (o) { return o.id !== node.id; });
    var depsHtml = others.length
      ? '<div class="form-field"><label>前置依赖（箭头来源，可多选）</label><div class="lp-dep-list">' +
        others.map(function (o) {
          return '<label class="lp-dep-check"><input type="checkbox" data-dep="' + esc(o.id) + '"' + ((node.deps || []).indexOf(o.id) >= 0 ? ' checked' : '') + '>' + esc(o.name) + '</label>';
        }).join('') + '</div></div>'
      : '';
    var back = document.createElement('div');
    back.className = 'lp-modal-backdrop';
    back.innerHTML =
      '<div class="lp-modal" role="dialog" aria-modal="true" aria-label="编辑学习节点"><h3>编辑学习节点</h3>' +
      '<div class="form-field"><label>节点名称</label><input id="lpEditName" value="' + esc(node.name || '') + '"></div>' +
      '<div class="form-row">' +
      '<div class="form-field"><label>阶段</label><select id="lpEditPhase">' + phases.map(function (p) { return '<option' + (p === node.phase ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
      '<div class="form-field"><label>难度 (1-5)</label><input id="lpEditDiff" type="number" min="1" max="5" value="' + (node.difficulty || 1) + '"></div>' +
      '</div>' +
      '<div class="form-field"><label>预计时长（小时）</label><input id="lpEditEffort" type="number" min="0" step="1" value="' + (node.effort || 0) + '"></div>' +
      '<div class="form-field"><label>学习内容说明</label><textarea id="lpEditDesc">' + esc(node.desc || '') + '</textarea></div>' +
      '<div class="form-field"><label>交付物 / 验收标准</label><input id="lpEditDv" value="' + esc(node.deliverable || '') + '"></div>' + depsHtml +
      '<div class="lp-modal-actions">' +
      '<button type="button" class="lp-del" id="lpEditDel">删除</button>' +
      '<div style="display:flex; gap:10px"><button type="button" class="profile-skip" id="lpEditCancel">取消</button><button type="button" class="profile-submit" id="lpEditSave">保存</button></div>' +
      '</div></div>';
    document.body.append(back);
    function close() { back.remove(); }
    byId('lpEditCancel').addEventListener('click', close);
    byId('lpEditSave').addEventListener('click', function () {
      var deps = [];
      back.querySelectorAll('[data-dep]:checked').forEach(function (c) { deps.push(c.getAttribute('data-dep')); });
      path.updateNode(node.id, {
        name: byId('lpEditName').value.trim() || node.name,
        phase: byId('lpEditPhase').value,
        difficulty: Number(byId('lpEditDiff').value) || 1,
        effort: Number(byId('lpEditEffort').value) || 0,
        desc: byId('lpEditDesc').value.trim(),
        deliverable: byId('lpEditDv').value.trim(),
        deps: deps
      });
      close();
    });
    byId('lpEditDel').addEventListener('click', function () { path.removeNode(node.id); close(); });
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
  }

  /* 资料卡：一次收集全部前置问题，填完进入讨论 */
  async function startIntake(token) {
    activeToken = token;
    var rt = runtime();
    if (rt?.state.council?.live) return window.zhituLearningLive.startIntake(rt, token);
    var qs = (rt && rt.state && rt.state.intakeQueue) ? rt.state.intakeQueue.slice() : [];
    if (!qs.length) { return window.zhituHome.launchFirstRound(token, true); }

    return new Promise(function (resolve) {
      var fields = qs.map(function (q, idx) {
        var opts = window.ZhituHostResponse.normalizeChoices(q.choices).filter(function (c) { return !window.ZhituHostResponse.isSkipChoice(c); });
        return '<div class="profile-field"><span class="profile-field-label">' + esc(q.text) + '</span>' +
          '<div class="profile-opts">' + opts.map(function (c) {
            return '<button type="button" class="profile-opt" data-field="' + idx + '" data-value="' + esc(c) + '">' + esc(c) + '</button>';
          }).join('') + '</div></div>';
      }).join('');
      var card = document.createElement('article');
      card.className = 'profile-card';
      card.innerHTML =
        '<div class="profile-card-head"><span class="profile-mark">学</span>' +
        '<div><h3>先了解一下你的基本情况</h3><p>根据你的问题自动生成，几句话就好；填完智囊团开始讨论，左侧同步生成长路径。</p></div></div>' +
        fields +
        '<div class="profile-card-actions"><button type="button" class="profile-submit" id="profileSubmit">确定，开始讨论</button>' +
        '<button type="button" class="profile-skip" id="profileSkip">跳过，直接开始</button></div>';
      byId('chatMessages').append(card);
      scrollChat();

      card.addEventListener('click', function (e) {
        var opt = e.target.closest('.profile-opt');
        if (!opt) return;
        var group = opt.parentElement;
        group.querySelectorAll('.profile-opt').forEach(function (o) { o.classList.toggle('is-selected', o === opt); });
      });

      function finish(answers) {
        qs.forEach(function (q, i) { rt.applyIntakeAnswer(answers[i] || '不确定'); });
        card.querySelector('.profile-submit').disabled = true;
        card.querySelector('.profile-skip').disabled = true;
        card.querySelector('.profile-card-head p').textContent = '已记录，智囊团开始讨论…';
        window.zhituHome.launchFirstRound(token, true).then(resolve);
      }

      byId('profileSubmit').addEventListener('click', function () {
        var answers = qs.map(function (q, i) {
          var sel = card.querySelector('.profile-opt[data-field="' + i + '"].is-selected');
          return sel ? sel.dataset.value : '不确定';
        });
        finish(answers);
      });
      byId('profileSkip').addEventListener('click', function () {
        rt.applyIntakeAnswer('跳过');
        card.querySelector('.profile-submit').disabled = true;
        card.querySelector('.profile-skip').disabled = true;
        card.querySelector('.profile-card-head p').textContent = '已跳过，智囊团开始讨论…';
        window.zhituHome.launchFirstRound(token, true).then(resolve);
      });
    });
  }

  applyMode();

  /* ---------- 对外暴露（home.js 桥接用） ---------- */
  function isActive() { return mode === 'learning'; }
  function setMode(m) { mode = m === 'learning' ? 'learning' : 'daily'; applyMode(); }

  window.zhituLearning = {
    snapshot: function () { return { mode: mode, topic: TOPIC, lastGoal: lastGoal, nodes: path.getNodes(), locked: modeLocked }; },
    restore: function (s) {
      setMode(s?.mode);
      TOPIC = s?.topic || null; lastGoal = s?.lastGoal || null;
      modeLocked = !!s?.locked; modeSwitch.classList.toggle('is-locked', modeLocked);
      path.setNodes(s?.nodes || []);
      panel.hidden = mode !== 'learning' || !modeLocked;
      path.setStatus(modeLocked ? '已恢复学习路径，可继续编辑' : '等待开始讨论…');
    },
    isActive: isActive,
    getMode: function () { return mode; },
    setMode: setMode,
    startIntake: startIntake,
    consumeMessage: function (message) { if (isActive()) window.zhituLearningLive?.consumeMessage(runtime(), path, message); },
    finish: function (summary) { if (isActive() && summary.nodes) window.zhituLearningLive.finish(runtime(), path, summary.nodes); },
    clearPath: clearPath,
    path: function () { return path; }
  };
})();
