/* 学习模式：竖向（从上到下）可拖拽、可编辑的学习路径画布 */
(function () {
  'use strict';

  var NODE_W = 218;
  var NODE_H = 156;
  var V_GAP = 44;
  var ARROW = 16;

  var PHASE_COLOR = {
    '定位': '#8590a6', '基础': '#0f88eb', '机器学习': '#7a5af8',
    '大模型': '#12b76a', '项目': '#f79009', '实战': '#f79009',
    '转岗': '#ef4444', '深造': '#e54d8f', '决策': '#14b8a6', '收尾': '#86b7fe'
  };
  function colorFor(phase) { return PHASE_COLOR[phase] || '#0f88eb'; }

  var seq = 0;
  function nextId() { return 'lp-' + (++seq) + '-' + Date.now().toString(36); }

  window.createLearningPath = function (cfg) {
    var graph = cfg.graph, empty = cfg.empty, statusEl = cfg.status;
    var onChange = cfg.onChange || function () {};

    var nodes = [];            // 有序数组，每个节点带 x/y（拖拽位置）
    var tx = 24, ty = 24, scale = 1;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'lp-svg');
    graph.appendChild(svg);

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    /* ---------- 布局 ---------- */
    function autoPlace(node, index) {
      if (node.x == null || node.y == null) {
        var memo = {}, visiting = {};
        function depth(n) {
          if (memo[n.id] != null) return memo[n.id];
          if (visiting[n.id]) return 0;
          visiting[n.id] = true;
          var deps = (n.deps || []).map(id => nodes.find(p => p.id === id)).filter(Boolean);
          var level = deps.length ? Math.max.apply(null, deps.map(depth)) + 1 : 0;
          delete visiting[n.id]; memo[n.id] = level; return level;
        }
        var level = depth(node);
        var siblings = nodes.filter(n => depth(n) === level);
        node.x = 24 + siblings.indexOf(node) * (NODE_W + 28);
        node.y = 24 + level * (NODE_H + V_GAP);
      }
      return node;
    }
    function normalize(node) {
      if (!node.id) node.id = nextId();
      if (!node.resources) node.resources = [];
      if (!node.deps) node.deps = [];
      return node;
    }

    function bbox() {
      if (!nodes.length) return { x: 0, y: 0, w: 0, h: 0 };
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      nodes.forEach(function (n) {
        x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y);
        x1 = Math.max(x1, n.x + NODE_W); y1 = Math.max(y1, n.y + NODE_H);
      });
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }

    /* ---------- 渲染 ---------- */
    function applyTransform() {
      graph.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
    }
    function nodeHTML(n) {
      var pct = Math.round((n.difficulty || 1) / 5 * 100);
      return '<div class="lp-node' + (n.done ? ' is-done' : '') + '" data-id="' + esc(n.id) + '" style="left:' + n.x + 'px;top:' + n.y + 'px;width:' + NODE_W + 'px">' +
        '<div class="lp-node-bar"><span class="lp-node-phase" style="background:' + colorFor(n.phase) + '">' + esc(n.phase || '阶段') + '</span>' +
        '<button class="lp-node-done" data-act="toggle" type="button"><input type="checkbox"' + (n.done ? ' checked' : '') + '>完成</button></div>' +
        '<span class="lp-node-name">' + esc(n.name) + '</span>' +
        '<div class="lp-node-meta">' + (n.sourceIds?.length
          ? '<span class="lp-chip">' + n.sourceIds.length + ' 篇经验依据</span><button type="button" data-act="edit">编辑</button>'
          : '<span class="lp-chip">难度 <b>' + esc(n.difficulty || 1) + '/5</b></span><span class="lp-chip">≈ <b>' + esc(n.effort || 0) + '</b> 小时</span>') + '</div>' +
        (n.desc ? '<div class="lp-node-desc">' + esc(n.desc) + '</div>' : '') +
        '</div>';
    }
    function linkPath() {
      var d = '';
      nodes.forEach(function (n) {
        (n.deps || []).forEach(function (depId) {
          var from = nodes.filter(function (x) { return x.id === depId; })[0];
          if (!from) return;
          var x1 = from.x + NODE_W / 2, y1 = from.y + NODE_H;
          var x2 = n.x + NODE_W / 2, y2 = n.y;
          var my = (y1 + y2) / 2;
          d += 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
            ' C' + x1.toFixed(1) + ' ' + my.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + my.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + (y2 - ARROW).toFixed(1) + ' ';
        });
      });
      return d;
    }
    function render() {
      graph.querySelectorAll('.lp-node').forEach(function (el) { el.remove(); });
      nodes.forEach(function (n) {
        var tpl = document.createElement('div');
        tpl.innerHTML = nodeHTML(n).trim();
        graph.appendChild(tpl.firstChild);
      });
      svg.innerHTML = d3Defs() + '<path class="lp-link" d="' + linkPath() + '"/>';
      empty.style.display = nodes.length ? 'none' : 'flex';
      applyTransform();
    }
    function d3Defs() {
      return '<defs><marker id="lp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
        '<path d="M0,0 L10,5 L0,10 z" fill="#b6c6dd"/></marker></defs>' +
        '<style>.lp-link{fill:none;stroke:#cdd9ea;stroke-width:2;marker-end:url(#lp-arrow);}</style>';
    }

    /* ---------- 外部 API ---------- */
    function setNodes(arr) {
      nodes = (arr || []).map(normalize);
      nodes.forEach(autoPlace);
      render();
      onChange();
    }
    function addNode(node) {
      node = normalize(node);
      node.done = false;
      var prev = nodes[nodes.length - 1];
      if (prev && (!node.deps || !node.deps.length)) node.deps = [prev.id];
      nodes.push(node);
      autoPlace(node, nodes.length - 1);
      render();
      onChange();
      return node;
    }
    function removeNode(id) {
      var i = nodes.findIndex(function (n) { return n.id === id; });
      if (i < 0) return;
      nodes.splice(i, 1);
      nodes.forEach(function (n) { n.deps = (n.deps || []).filter(function (d) { return d !== id; }); });
      render();
      onChange();
    }
    function updateNode(id, patch) {
      var n = nodes.find(function (x) { return x.id === id; });
      if (!n) return;
      Object.assign(n, patch);
      render();
      onChange();
    }
    function toggleDone(id) {
      var n = nodes.find(function (x) { return x.id === id; });
      if (!n) return;
      n.done = !n.done;
      render();
      onChange();
    }
    function clearAll() {
      nodes = [];
      render();
      onChange();
    }
    function fitView() {
      var b = bbox();
      if (!b.w || !b.h) { tx = 24; ty = 24; scale = 1; applyTransform(); return; }
      var cw = graph.parentElement.clientWidth - 48;
      var ch = graph.parentElement.clientHeight - 48;
      var s = Math.min(cw / (b.w + 48), ch / (b.h + 48), 1);
      scale = Math.max(0.4, s);
      tx = (graph.parentElement.clientWidth - (b.w) * scale) / 2 - b.x * scale;
      ty = 16 - b.y * scale;
      applyTransform();
    }
    function zoom(f) {
      scale = Math.min(2, Math.max(0.4, scale * f));
      applyTransform();
    }
    function setStatus(t) { if (statusEl) statusEl.textContent = t; }

    /* ---------- 拖拽 / 平移 / 缩放 ---------- */
    var drag = null, suppressClick = false;
    function pt(e) {
      var r = graph.parentElement.getBoundingClientRect();
      return { x: (e.clientX - r.left - tx) / scale, y: (e.clientY - r.top - ty) / scale };
    }
    function findNodeEl(target) { return target.closest ? target.closest('.lp-node') : null; }
    function onDown(e) {
      var nel = findNodeEl(e.target);
      if (nel) {
        var id = nel.getAttribute('data-id');
        var n = nodes.find(function (x) { return x.id === id; });
        if (e.target.closest('[data-act]')) return;
        if (!n) return;
        e.preventDefault();
        drag = { type: 'node', id: id, dx: pt(e).x - n.x, dy: pt(e).y - n.y, moved: false, sx: e.clientX, sy: e.clientY };
        nel.classList.add('is-dragging');
      } else {
        drag = { type: 'pan', sx: e.clientX, sy: e.clientY, tx: tx, ty: ty };
      }
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }
    function onMove(e) {
      if (!drag) return;
      if (drag.type === 'node') {
        var n = nodes.find(function (x) { return x.id === drag.id; });
        if (!n) return;
        if (!drag.moved) {
          if (Math.abs(e.clientX - drag.sx) < 4 && Math.abs(e.clientY - drag.sy) < 4) return;
          drag.moved = true;
        }
        var p = pt(e);
        n.x = p.x - drag.dx; n.y = p.y - drag.dy;
        var el = graph.querySelector('[data-id="' + drag.id + '"]');
        if (el) { el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; }
        svg.innerHTML = d3Defs() + '<path class="lp-link" d="' + linkPath() + '"/>';
      } else {
        tx = drag.tx + (e.clientX - drag.sx); ty = drag.ty + (e.clientY - drag.sy);
        applyTransform();
      }
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (drag && drag.type === 'node') {
        var nel = graph.querySelector('.lp-node.is-dragging');
        if (nel) nel.classList.remove('is-dragging');
        if (drag.moved) { suppressClick = true; onChange(); }
      }
      drag = null;
    }
    function onWheel(e) {
      var r = graph.parentElement.getBoundingClientRect();
      var mx = e.clientX - r.left, my = e.clientY - r.top;
      var ns = Math.min(2, Math.max(0.4, scale * (e.deltaY < 0 ? 1.12 : 0.89)));
      tx = mx - (mx - tx) * (ns / scale);
      ty = my - (my - ty) * (ns / scale);
      scale = ns;
      applyTransform();
      e.preventDefault();
    }
    function onClick(e) {
      if (suppressClick) { suppressClick = false; return; }
      var nel = findNodeEl(e.target);
      if (!nel) return;
      var id = nel.getAttribute('data-id');
      if (e.target.closest('[data-act="toggle"]')) { toggleDone(id); return; }
      if (e.target.closest('[data-act="edit"]')) { cfg.onNodeEdit?.(nodes.find(n => n.id === id)); return; }
      cfg.onNodeClick && cfg.onNodeClick(nodes.find(function (x) { return x.id === id; }), id);
    }
    graph.style.touchAction = 'none';
    graph.parentElement.addEventListener('pointerdown', onDown);
    graph.parentElement.addEventListener('wheel', onWheel, { passive: false });
    graph.addEventListener('click', onClick);
    render();

    return {
      setNodes: setNodes, addNode: addNode, removeNode: removeNode,
      updateNode: updateNode, toggleDone: toggleDone, clear: clearAll,
      getNodes: function () { return nodes; },
      fitView: fitView, zoom: zoom, setStatus: setStatus,
      render: render
    };
  };
})();
