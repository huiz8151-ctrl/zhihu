/* ===== 知识学习：交互逻辑（仓库 + 全页画布） ===== */
(function () {
  var D = window.KNOWLEDGE_DATA;
  var LS_KEY = D.LS_KEY, CW = D.CW, CH = D.CH, COL_GAP = D.COL_GAP, ROW_GAP = D.ROW_GAP, PAD = D.PAD;
  var esc = D.esc, clone = D.clone, formatNow = D.formatNow, truncate = D.truncate;

  var lib = D.loadLib();
  var state = activeGraph();
  var detailId = null, editMode = false;
  var view = "warehouse";             // knowledge 子视图：warehouse | canvas
  var seg = "graph";                  // graph | list
  var needFit = false;
  var transform = { tx: 24, ty: 24, s: 1 };
  var drag = null;

  function $(s) { return document.querySelector(s); }
  function activeGraph() {
    var g = lib.graphs.filter(function (x) { return x.id === lib.activeId; })[0];
    return g || lib.graphs[0];
  }
  function byId(id) { return state.nodes.find(function (n) { return n.id === id; }); }
  function phaseById(id) { return state.phases.find(function (p) { return p.id === id; }); }
  function diffs(d) { var s = ""; for (var i = 1; i <= 4; i++) s += (i <= d ? "●" : "○"); return s; }

  var toastTimer;
  function toast(m) {
    var t = $("#toast"); t.textContent = m; t.classList.add("is-visible");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("is-visible"); }, 2400);
  }
  function save() { lib.activeId = state.id; try { localStorage.setItem(LS_KEY, JSON.stringify(lib)); } catch (e) {} }
  function touch() { state.updatedAt = formatNow(); save(); }

  // ===== 节点坐标布局（自由拖拽 + 缺失自动拓扑分层） =====
  function layers() {
    var lap = {}; state.nodes.forEach(function (n) { lap[n.id] = 0; });
    var changed = true, guard = 0;
    while (changed && guard++ < 200) {
      changed = false;
      state.nodes.forEach(function (n) {
        var m = -1;
        (n.deps || []).forEach(function (d) { if (lap[d] != null) m = Math.max(m, lap[d]); });
        var nl = m + 1;
        if (nl !== lap[n.id]) { lap[n.id] = nl; changed = true; }
      });
    }
    return lap;
  }
  function ensurePositions() {
    var missing = state.nodes.filter(function (n) { return typeof n.x !== "number" || typeof n.y !== "number"; });
    if (!missing.length) return;
    var lap = layers();
    if (missing.length === state.nodes.length) {
      var colCount = {};
      state.nodes.forEach(function (n) {
        var l = lap[n.id] || 0;
        var row = colCount[l] || 0; colCount[l] = row + 1;
        n.x = PAD + l * (CW + COL_GAP);
        n.y = PAD + row * (CH + ROW_GAP);
      });
      return;
    }
    missing.forEach(function (n) {
      var deps = (n.deps || []).filter(function (d) { return byId(d); });
      if (deps.length) {
        var maxX = 0, sumY = 0, cnt = 0;
        deps.forEach(function (d) { var o = byId(d); maxX = Math.max(maxX, o.x + CW); sumY += o.y; cnt++; });
        n.x = maxX + COL_GAP;
        n.y = Math.round(cnt ? sumY / cnt : PAD);
      } else {
        var roots = state.nodes.filter(function (o) { return !(o.deps || []).length && o !== n; });
        var maxY = PAD;
        roots.forEach(function (o) { maxY = Math.max(maxY, o.y + CH + ROW_GAP); });
        n.x = PAD; n.y = maxY;
      }
    });
  }
  function bounds() {
    var W = PAD, H = PAD;
    state.nodes.forEach(function (n) { W = Math.max(W, n.x + CW + PAD); H = Math.max(H, n.y + CH + PAD); });
    return { W: W, H: H };
  }

  // ===== 主渲染分发 =====
  function render() {
    var isCanvas = view === "canvas";
    $("#kgWarehouse").hidden = isCanvas;
    $("#kgCanvas").hidden = !isCanvas;
    if (isCanvas) {
      document.querySelectorAll("[data-seg]").forEach(function (x) { x.classList.toggle("is-active", x.dataset.seg === seg); });
      renderHeader(); renderLegend();
      if (seg === "list") renderList(); else renderGraph();
    } else {
      renderWarehouse();
    }
  }

  function openCanvas(id) {
    lib.activeId = id; state = activeGraph();
    detailId = null; editMode = false; view = "canvas"; seg = "graph"; needFit = true;
    $("#kgDetail").classList.remove("open");
    save(); render();
  }
  function backWarehouse() {
    view = "warehouse"; detailId = null; editMode = false;
    $("#kgDetail").classList.remove("open");
    render();
  }

  // ===== 仓库视图 =====
  function renderWarehouse() {
    var q = ($("#kgSearch").value || "").trim().toLowerCase();
    var cards = lib.graphs.filter(function (g) {
      return !q || (g.title + " " + (g.question || "")).toLowerCase().indexOf(q) >= 0;
    });
    var el = $("#kgWhGrid");
    if (!cards.length) {
      el.innerHTML = '<div class="kg-wh-empty">没有匹配的项目<br><span style="font-size:12px">换个关键词，或点击「＋ 新建图谱」</span></div>';
      return;
    }
    el.innerHTML = cards.map(warehouseCard).join("");
    el.querySelectorAll(".kg-card").forEach(function (card) {
      card.addEventListener("click", function (e) {
        if (e.target.closest("[data-act]")) return;
        openCanvas(card.dataset.id);
      });
      card.querySelectorAll("[data-act]").forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          var act = b.dataset.act, id = card.dataset.id;
          if (act === "export") exportGraph(lib.graphs.filter(function (g) { return g.id === id; })[0], true);
          else if (act === "copy") copyGraph(id);
          else if (act === "del") deleteGraph(id);
        });
      });
    });
  }
  function warehouseCard(g) {
    var done = g.nodes.filter(function (n) { return n.done; }).length;
    var total = g.nodes.length;
    var pct = total ? Math.round(done / total * 100) : 0;
    var statusCls = total === 0 ? "is-empty" : (pct === 100 ? "is-done" : "");
    var statusText = total === 0 ? "未开始" : (pct === 100 ? "已完成" : "进行中");
    return '<div class="kg-card" data-id="' + esc(g.id) + '">' +
      '<div class="kg-card-top"><span class="kg-status ' + statusCls + '">' + statusText + '</span>' +
      '<span class="kg-time">更新 ' + esc(g.updatedAt || g.createdAt || "") + "</span></div>" +
      "<h3>" + esc(g.title) + "</h3>" +
      '<div class="kg-q">' + esc(g.question || "（无来源问题）") + "</div>" +
      '<div class="kg-bar"><span style="width:' + pct + '%"></span></div>' +
      '<div class="kg-meta"><span>' + total + " 节点</span><span>" + g.phases.length + " 阶段</span><span>" + g.totalWeeks + " 周</span><b>" + pct + "%</b></div>" +
      '<div class="kg-card-actions">' +
      '<button class="kg-btn kg-btn-ghost small" data-act="export" type="button">导出</button>' +
      '<button class="kg-btn kg-btn-ghost small" data-act="copy" type="button">复制</button>' +
      '<button class="kg-btn kg-btn-ghost small" data-act="del" type="button" style="color:#d54343;border-color:#f5c6c6">删除</button>' +
      "</div></div>";
  }
  function deleteGraph(id) {
    var g = lib.graphs.filter(function (x) { return x.id === id; })[0];
    if (!g) return;
    if (lib.graphs.length <= 1) { toast("至少保留一张图谱"); return; }
    if (!confirm("确定删除图谱「" + g.title + "」？此操作不可恢复。")) return;
    lib.graphs = lib.graphs.filter(function (x) { return x.id !== id; });
    if (state.id === id) {
      lib.activeId = lib.graphs[0].id; state = activeGraph();
      view = "warehouse"; detailId = null; editMode = false;
      $("#kgDetail").classList.remove("open");
    }
    save(); render(); toast("已删除图谱");
  }
  function copyGraph(id) {
    var g = lib.graphs.filter(function (x) { return x.id === id; })[0];
    if (!g) return;
    var c = clone(g);
    c.id = "kg-" + Date.now();
    c.title = g.title + "（副本）";
    c.createdAt = formatNow(); c.updatedAt = c.createdAt;
    lib.graphs.unshift(c);
    save(); render(); toast("已复制图谱");
  }

  // ===== 画布头 / 图例 =====
  function renderHeader() {
    var done = state.nodes.filter(function (n) { return n.done; }).length;
    var pct = state.nodes.length ? Math.round(done / state.nodes.length * 100) : 0;
    $("#kgTitle").textContent = state.title;
    $("#kgMeta").textContent = "来源问题：" + state.question + " · " + state.nodes.length + " 节点 · " + state.phases.length + " 阶段 · " + pct + "% 完成";
  }
  function renderLegend() {
    $("#kgLegend").innerHTML = state.phases.map(function (p) {
      return '<span><i style="background:' + p.color + '"></i>' + esc(p.name) + "</span>";
    }).join("") + '<span style="margin-left:4px">拖拽节点 · 滚轮缩放 · 点节点看详情</span>';
  }

  // ===== 画布：连线 =====
  function edgesMarkup() {
    var colors = {}, out = "";
    state.nodes.forEach(function (n) {
      (n.deps || []).forEach(function (d) {
        var o = byId(d); if (!o) return;
        var c = phaseById(o.phase); var color = c ? c.color : "#0f88eb";
        colors[color] = true;
        var x1 = o.x + CW, y1 = o.y + CH / 2, x2 = n.x, y2 = n.y + CH / 2, mx = (x1 + x2) / 2;
        out += '<circle cx="' + x1 + '" cy="' + y1 + '" r="2.5" fill="' + color + '"/>' +
          '<path d="M ' + x1 + " " + y1 + " C " + mx + " " + y1 + ", " + mx + " " + y2 + ", " + x2 + " " + y2 + '" fill="none" stroke-width="1.6" stroke="' + color + '" marker-end="url(#ka-' + color.slice(1) + ')"/>';
      });
    });
    var defs = '<defs>';
    Object.keys(colors).forEach(function (color) {
      defs += '<marker id="ka-' + color.slice(1) + '" viewBox="0 0 10 10" markerWidth="5" markerHeight="5" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="' + color + '"/></marker>';
    });
    defs += '</defs>';
    return defs + out;
  }
  function refreshEdges() {
    var g = $("#kgGraph");
    var b = bounds();
    g.style.width = b.W + "px"; g.style.height = b.H + "px";
    var svg = g.querySelector("svg.edges");
    if (svg) {
      svg.setAttribute("width", b.W); svg.setAttribute("height", b.H);
      svg.setAttribute("viewBox", "0 0 " + b.W + " " + b.H);
      svg.innerHTML = edgesMarkup();
    }
  }
  function cardHTML(n) {
    var c = phaseById(n.phase); var color = c ? c.color : "#0f88eb"; var pn = c ? c.name : "";
    return '<div class="kg-node' + (n.done ? " is-done" : "") + '" data-id="' + esc(n.id) + '" style="left:' + n.x + "px;top:" + n.y + "px;border-left:4px solid " + color + '">' +
      '<button class="node-toggle" data-toggle="' + esc(n.id) + '" type="button" title="标记完成/未完成">' + (n.done ? "✓" : "") + "</button>" +
      '<div class="node-phase" style="color:' + color + '">' + esc(pn) + "</div>" +
      '<div class="node-name">' + esc(n.name) + "</div>" +
      '<div class="node-meta">' + esc(n.effort) + "h · 难度 " + diffs(n.difficulty) + "</div>" +
      '<div class="node-deps">' + ((n.deps || []).length ? "前置 " + n.deps.length : "起点节点") + "</div>" +
      "</div>";
  }

  // ===== 变换 =====
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function applyTransform() { $("#kgGraph").style.transform = "translate(" + transform.tx + "px," + transform.ty + "px) scale(" + transform.s + ")"; }
  function resetTransform() { transform = { tx: 24, ty: 24, s: 1 }; applyTransform(); }
  function fitView() {
    var cv = $("#kgCanvas");
    var b = bounds();
    var m = 40;
    var s = Math.min((cv.clientWidth - m * 2) / b.W, (cv.clientHeight - m * 2) / b.H, 1.1);
    s = clamp(s, 0.3, 1.25);
    transform.s = s;
    transform.tx = (cv.clientWidth - b.W * s) / 2;
    transform.ty = (cv.clientHeight - b.H * s) / 2;
    applyTransform();
  }
  function zoomAt(cx, cy, factor) {
    var s2 = clamp(transform.s * factor, 0.3, 2.5);
    var k = s2 / transform.s;
    transform.tx = cx - (cx - transform.tx) * k;
    transform.ty = cy - (cy - transform.ty) * k;
    transform.s = s2;
    applyTransform();
  }

  // ===== 画布渲染 =====
  function renderGraph() {
    var g = $("#kgGraph");
    $("#kgList").style.display = "none";
    g.style.display = "block";
    ensurePositions();
    if (!state.nodes.length) {
      g.innerHTML = '<div class="kg-wh-empty" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)">这是一张空图谱<br><span style="font-size:12px">点击「＋ 节点」开始搭建你的学习地图</span></div>';
      g.style.width = "auto"; g.style.height = "auto";
      resetTransform();
      return;
    }
    var b = bounds();
    g.style.width = b.W + "px"; g.style.height = b.H + "px";
    g.innerHTML = '<svg class="edges" width="' + b.W + '" height="' + b.H + '" viewBox="0 0 ' + b.W + " " + b.H + '">' + edgesMarkup() + "</svg>" +
      state.nodes.map(cardHTML).join("");
    if (needFit) { fitView(); needFit = false; } else applyTransform();
  }

  function renderList() {
    var g = $("#kgGraph"); g.innerHTML = ""; g.style.display = "none";
    var lv = $("#kgList"); lv.style.display = "block";
    var ordered = state.phases.slice().sort(function (a, b) { return a.order - b.order; });
    lv.innerHTML = ordered.map(function (ph) {
      var ns = state.nodes.filter(function (n) { return n.phase === ph.id; });
      var done = ns.filter(function (n) { return n.done; }).length;
      return '<div class="phase-block"><div class="phase-head"><span class="swatch" style="background:' + ph.color + '"></span><b>' + esc(ph.name) + "</b><small>" + done + " / " + ns.length + " 完成</small></div>" +
        '<div class="phase-nodes">' + ns.map(function (n) {
          return '<div class="lnode ' + (n.done ? "is-done" : "") + '" style="border-left-color:' + ph.color + '" data-id="' + esc(n.id) + '">' +
            "<small>" + esc(ph.name) + " · " + esc(n.effort) + "h · 难度 " + diffs(n.difficulty) + "</small>" +
            '<div class="lnode-name">' + esc(n.name) + "</div>" +
            "<small>" + esc(n.deliverable || "") + "</small></div>";
        }).join("") + "</div></div>";
    }).join("");
    lv.querySelectorAll(".lnode").forEach(function (el) { el.addEventListener("click", function () { openDetail(el.dataset.id); }); });
  }
  // ===== 拖拽 / 平移交互 =====
  function startNodeDrag(e, nodeEl) {
    var node = byId(nodeEl.dataset.id); if (!node) return;
    drag = { type: "node", id: node.id, el: nodeEl, sx: e.clientX, sy: e.clientY, ox: node.x, oy: node.y, moved: false };
    nodeEl.classList.add("dragging");
    nodeEl.setPointerCapture(e.pointerId);
  }
  function startPan(e) {
    drag = { type: "pan", sx: e.clientX, sy: e.clientY, tx0: transform.tx, ty0: transform.ty };
    $("#kgGraph").setPointerCapture(e.pointerId);
  }
  $("#kgGraph").addEventListener("pointerdown", function (e) {
    if (e.target.closest(".node-toggle")) return;
    var nodeEl = e.target.closest(".kg-node");
    if (nodeEl) startNodeDrag(e, nodeEl); else startPan(e);
  });
  $("#kgGraph").addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (drag.type === "node") {
      var node = byId(drag.id);
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) drag.moved = true;
      node.x = Math.max(0, Math.round(drag.ox + (e.clientX - drag.sx) / transform.s));
      node.y = Math.max(0, Math.round(drag.oy + (e.clientY - drag.sy) / transform.s));
      drag.el.style.left = node.x + "px";
      drag.el.style.top = node.y + "px";
      refreshEdges();
    } else if (drag.type === "pan") {
      transform.tx = drag.tx0 + (e.clientX - drag.sx);
      transform.ty = drag.ty0 + (e.clientY - drag.sy);
      applyTransform();
    }
  });
  $("#kgGraph").addEventListener("pointerup", function () {
    if (!drag) return;
    if (drag.type === "node") {
      drag.el.classList.remove("dragging");
      touch();
      if (!drag.moved) openDetail(drag.id);
    }
    drag = null;
  });
  $("#kgGraph").addEventListener("click", function (e) {
    var t = e.target.closest(".node-toggle");
    if (t) { e.stopPropagation(); toggleDone(t.dataset.toggle); }
  });
  $("#kgCanvas").addEventListener("wheel", function (e) {
    e.preventDefault();
    var rect = $("#kgCanvas").getBoundingClientRect();
    var factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, factor);
  }, { passive: false });
  $("#kgZoomIn").addEventListener("click", function () { var cv = $("#kgCanvas"); zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1.15); });
  $("#kgZoomOut").addEventListener("click", function () { var cv = $("#kgCanvas"); zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1 / 1.15); });
  $("#kgFit").addEventListener("click", fitView);

  // ===== 详情侧栏 =====
  function openDetail(id) { detailId = id; editMode = false; renderDetail(); $("#kgDetail").classList.add("open"); }
  function closeDetail() { $("#kgDetail").classList.remove("open"); detailId = null; }
  function toggleDone(id) {
    var n = byId(id); if (!n) return;
    n.done = !n.done; touch(); render();
    if (detailId === id) renderDetail();
  }
  function renderDetail() {
    var n = byId(detailId); if (!n) return;
    var body = $("#kgDetailBody");
    if (!editMode) {
      var ph = phaseById(n.phase);
      body.innerHTML =
        '<span class="phase-pill" style="background:' + (ph ? ph.color : "#0f88eb") + '">' + esc(ph ? ph.name : "") + "</span>" +
        "<h2>" + esc(n.name) + "</h2>" +
        '<div class="chips"><span class="chip">' + esc(n.effort) + ' 小时</span><span class="chip">难度 ' + diffs(n.difficulty) + "</span>" + (n.done ? '<span class="chip" style="color:#00b96b">已完成</span>' : '<span class="chip">未开始</span>') + "</div>" +
        '<div class="sec"><h4>描述</h4><p>' + esc(n.desc) + "</p></div>" +
        '<div class="sec"><h4>如何算掌握（交付物）</h4><p>' + esc(n.deliverable || "—") + "</p></div>" +
        '<div class="sec"><h4>前置依赖</h4>' + (n.deps && n.deps.length ? n.deps.map(function (d) { var dn = byId(d); return dn ? '<button class="dep-chip" data-jump="' + esc(d) + '">' + esc(dn.name) + "</button>" : ""; }).join("") : '<p style="margin:0">无（起点节点）</p>') + "</div>" +
        '<div class="sec"><h4>学习资源（知乎经验）</h4>' + (n.resources || []).map(function (r) {
          return '<div class="res"><span class="rtype">' + esc(r.type) + '</span><strong><a href="' + esc(r.url) + '" target="_blank" rel="noreferrer">' + esc(r.title) + ' ↗</a></strong><small>' + esc(r.source) + " · ♥ " + esc(r.likes) + "</small></div>";
        }).join("") + (n.resources && n.resources.length ? "" : '<p style="margin:0;color:#9aa1aa">暂无资源</p>') + "</div>" +
        '<div class="detail-actions">' +
        '<button class="btn ' + (n.done ? "btn-green" : "btn-blue") + '" data-act="toggle">' + (n.done ? "标记为未完成" : "标记为已完成") + "</button>" +
        '<button class="btn" data-act="edit">编辑</button>' +
        '<button class="btn btn-red" data-act="del">删除</button>' +
        "</div>";
      bindDetail();
    } else {
      var others = state.nodes.filter(function (x) { return x.id !== n.id; });
      body.innerHTML =
        '<h2 style="font-size:18px">编辑节点</h2>' +
        '<div class="form-field"><label>名称</label><input id="eName" value="' + esc(n.name) + '"></div>' +
        '<div class="form-row">' +
        '<div class="form-field"><label>所属阶段</label><select id="ePhase">' + state.phases.map(function (p) { return '<option value="' + p.id + '"' + (p.id === n.phase ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="form-field"><label>难度</label><select id="eDiff">' + [1, 2, 3, 4].map(function (d) { return '<option value="' + d + '"' + (d === n.difficulty ? " selected" : "") + ">" + diffs(d) + "</option>"; }).join("") + "</select></div>" +
        "</div>" +
        '<div class="form-field"><label>预计耗时（小时）</label><input id="eEffort" type="number" min="1" value="' + esc(n.effort) + '"></div>' +
        '<div class="form-field"><label>描述</label><textarea id="eDesc">' + esc(n.desc) + "</textarea></div>" +
        '<div class="form-field"><label>交付物 / 验收标准</label><textarea id="eDeliver">' + esc(n.deliverable || "") + "</textarea></div>" +
        '<div class="form-field"><label>前置依赖（勾选）</label><div class="dep-checks">' + (others.length ? others.map(function (x) {
          return '<label class="dep-chk"><input type="checkbox" class="dep-cb" value="' + esc(x.id) + '"' + ((n.deps || []).indexOf(x.id) >= 0 ? " checked" : "") + "> " + esc(x.name) + "</label>";
        }).join("") : '<span style="color:#9aa1aa;font-size:12px">无其他节点</span>') + "</div></div>" +
        '<div class="detail-actions"><button class="btn btn-blue" data-act="save">保存</button><button class="btn" data-act="cancel">取消</button></div>';
      bindDetail();
    }
  }
  function bindDetail() {
    var body = $("#kgDetailBody");
    body.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function () {
        var act = b.dataset.act;
        if (act === "toggle") toggleDone(detailId);
        else if (act === "edit") { editMode = true; renderDetail(); }
        else if (act === "cancel") { editMode = false; renderDetail(); }
        else if (act === "del") deleteNode(detailId);
        else if (act === "save") saveEdit();
      });
    });
    body.querySelectorAll("[data-jump]").forEach(function (b) {
      b.addEventListener("click", function () { openDetail(b.dataset.jump); });
    });
  }
  function saveEdit() {
    var n = byId(detailId); if (!n) return;
    n.name = $("#eName").value.trim() || n.name;
    n.phase = $("#ePhase").value;
    n.difficulty = parseInt($("#eDiff").value, 10);
    n.effort = parseInt($("#eEffort").value, 10) || n.effort;
    n.desc = $("#eDesc").value;
    n.deliverable = $("#eDeliver").value;
    n.deps = Array.prototype.map.call(document.querySelectorAll("#kgDetailBody .dep-cb:checked"), function (c) { return c.value; });
    touch(); editMode = false; render(); renderDetail(); toast("已保存修改");
  }
  function deleteNode(id) {
    var n = byId(id); if (!n) return;
    if (!confirm("确定删除节点「" + n.name + "」？它作为其他节点前置依赖的引用会一并移除。")) return;
    state.nodes = state.nodes.filter(function (x) { return x.id !== id; });
    state.nodes.forEach(function (x) { x.deps = (x.deps || []).filter(function (d) { return d !== id; }); });
    touch(); closeDetail(); render(); toast("已删除");
  }

  // ===== 新建 / 新增节点 / 导入导出 =====
  function openNewGraphModal() {
    $("#kgModal").innerHTML =
      '<h3>新建项目图谱</h3>' +
      '<p style="color:#646a73;font-size:12px;margin:-4px 0 16px">来自一次新的对话 / 学习问题，会独立保存成一张图谱。</p>' +
      '<div class="form-field"><label>来源问题</label><input id="gQuestion" placeholder="例如：如何 3 个月内入门数据科学？"></div>' +
      '<div class="form-field"><label>图谱标题（可选）</label><input id="gTitle" placeholder="例如：数据科学学习路径"></div>' +
      '<div class="detail-actions" style="margin-top:4px"><button class="btn btn-blue" id="gSave">创建图谱</button><button class="btn" id="gCancel">取消</button></div>';
    $("#kgOverlay").classList.add("open");
    $("#gSave").addEventListener("click", submitNewGraph);
    $("#gCancel").addEventListener("click", closeModal);
  }
  function submitNewGraph() {
    var q = $("#gQuestion").value.trim();
    if (!q) { toast("请先填写来源问题"); return; }
    var g = {
      id: "kg-" + Date.now(),
      title: $("#gTitle").value.trim() || truncate(q),
      question: q, createdAt: formatNow(), updatedAt: formatNow(),
      weeklyHours: 10, totalWeeks: 8, note: "新建图谱：点击「＋ 节点」开始搭建。",
      phases: [{ id: "p1", name: "未分类", order: 1, color: "#0f88eb" }],
      nodes: []
    };
    lib.graphs.unshift(g);
    lib.activeId = g.id;
    state = activeGraph();
    view = "canvas"; seg = "graph"; needFit = true;
    detailId = null; editMode = false;
    closeModal(); save(); render(); toast("已创建新图谱，去画布添加节点吧");
  }
  function openAddModal() {
    $("#kgModal").innerHTML =
      '<h3>新增知识节点</h3>' +
      '<div class="form-field"><label>名称</label><input id="aName" placeholder="例如：检索评估"></div>' +
      '<div class="form-row">' +
      '<div class="form-field"><label>所属阶段</label><select id="aPhase">' + state.phases.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + "</option>"; }).join("") + "</select></div>" +
      '<div class="form-field"><label>难度</label><select id="aDiff">' + [1, 2, 3, 4].map(function (d) { return '<option value="' + d + '">' + diffs(d) + "</option>"; }).join("") + "</select></div>" +
      "</div>" +
      '<div class="form-field"><label>预计耗时（小时）</label><input id="aEffort" type="number" min="1" value="10"></div>' +
      '<div class="form-field"><label>交付物 / 验收标准</label><textarea id="aDeliver"></textarea></div>' +
      '<div class="form-field"><label>前置依赖（勾选）</label><div class="dep-checks">' + (state.nodes.length ? state.nodes.map(function (x) {
        return '<label class="dep-chk"><input type="checkbox" class="dep-cb" value="' + esc(x.id) + '"> ' + esc(x.name) + "</label>";
      }).join("") : '<span style="color:#9aa1aa;font-size:12px">暂无节点，创建后作为起点</span>') + "</div></div>" +
      '<div class="detail-actions"><button class="btn btn-blue" id="aSave">添加</button><button class="btn" id="aCancel">取消</button></div>';
    $("#kgOverlay").classList.add("open");
    $("#aSave").addEventListener("click", submitAdd);
    $("#aCancel").addEventListener("click", closeModal);
  }
  function submitAdd() {
    var name = $("#aName").value.trim();
    if (!name) { toast("请填写节点名称"); return; }
    var node = {
      id: "n" + Date.now(),
      name: name, phase: $("#aPhase").value,
      effort: parseInt($("#aEffort").value, 10) || 10,
      difficulty: parseInt($("#aDiff").value, 10),
      done: false,
      desc: "（待补充描述）",
      deliverable: $("#aDeliver").value || "（待补充验收标准）",
      deps: Array.prototype.map.call(document.querySelectorAll("#kgModal .dep-cb:checked"), function (c) { return c.value; }),
      resources: []
    };
    state.nodes.push(node);
    needFit = true;
    touch(); closeModal(); render(); toast("已添加节点");
  }
  function closeModal() { $("#kgOverlay").classList.remove("open"); }
  function exportGraph(g, silent) {
    g = g || state;
    var blob = new Blob([JSON.stringify(g, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (g.title || "knowledge-graph").replace(/[\\/:*?"<>|]/g, "_") + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
    if (!silent) toast("已导出 " + a.download);
  }
  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(reader.result);
        var graphs = Array.isArray(obj.graphs) ? obj.graphs : (Array.isArray(obj.nodes) ? [obj] : null);
        if (!graphs) throw new Error("bad");
        graphs.forEach(function (g) {
          if (!g.id) g.id = "kg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
          if (!g.nodes) g.nodes = [];
          if (!g.phases || !g.phases.length) g.phases = [{ id: "p1", name: "未分类", order: 1, color: "#0f88eb" }];
          if (!g.title) g.title = g.question || "导入的图谱";
          if (!g.createdAt) g.createdAt = formatNow();
          g.updatedAt = formatNow();
          lib.graphs.unshift(g);
        });
        lib.activeId = graphs[0].id; state = activeGraph();
        view = "canvas"; seg = "graph"; needFit = true; detailId = null; editMode = false;
        save(); render(); toast("已导入 " + graphs.length + " 张图谱");
      } catch (err) { toast("导入失败：JSON 格式不正确"); }
      file.target.value = "";
    };
    reader.readAsText(file);
  }

  // ===== 全局事件绑定 =====
  document.querySelectorAll("[data-seg]").forEach(function (b) {
    b.addEventListener("click", function () {
      seg = b.dataset.seg;
      render();
    });
  });
  $("#kgBackBtn").addEventListener("click", backWarehouse);
  $("#kgNewBtn").addEventListener("click", openNewGraphModal);
  $("#kgImportBtn").addEventListener("click", function () { $("#kgImportFile").click(); });
  $("#kgImportFile").addEventListener("change", function (e) { if (e.target.files[0]) importJson(e); });
  $("#kgAddBtn").addEventListener("click", openAddModal);
  $("#kgExportBtn").addEventListener("click", function () { exportGraph(); });
  $("#kgSearch").addEventListener("input", renderWarehouse);
  $("#kgDetailClose").addEventListener("click", closeDetail);
  $("#kgOverlay").addEventListener("click", function (e) { if (e.target.id === "kgOverlay") closeModal(); });

  // 切到「知识学习」导航时重新读取库（学习模式可能已存新图谱）并回仓库视图
  function refreshLib() {
    lib = D.loadLib();
    state = activeGraph();
    view = "warehouse"; detailId = null; editMode = false;
    seg = "graph";
    $("#kgDetail").classList.remove("open");
    render();
  }
  window.zhituKnowledge = { refresh: refreshLib };
  var kn = document.querySelector('[data-nav="knowledge"]');
  if (kn) kn.addEventListener("click", refreshLib);

  render();
})();