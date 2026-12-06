(() => {
  'use strict';
  const catalog = window.KANSHAN_IP_CATALOG;
  const defaults = { support: 'scholar', practice: 'engineer', parallel: 'gardener', onjob: 'life', degree: 'scholar' };
  const rules = [
    ['scholar', /学者|理性思考|理性派|证据|理论|研究|学术|学历|读研|知识依赖|基础派/g],
    ['engineer', /工程师|工程|技术|逻辑|数据|效率|项目反馈|实践派|方案|落地/g],
    ['life', /生活家|感性思考|感性派|感受|情绪|生活|家庭|关系|现金流|幸福|舒适/g],
    ['artist', /艺术家|艺术|审美|创意|设计|表达|灵感/g],
    ['astronaut', /宇航员|勇敢探索|探索派|探索|未知|冒险|突破|新领域/g],
    ['athlete', /运动员|运动|挑战|健身|竞技|行动派|冲刺/g],
    ['gardener', /园丁|长期成长|长期派|长期|成长|积累|耐心|循序|并行|补课/g],
    ['traveler', /旅行家|旅行|远行|旅途|见识|阅历|跨文化/g]
  ];
  function matchRole(role = {}) {
    if (catalog[role.kanshan_ip]) return role.kanshan_ip;
    const explicit = [role.ip_role, role.personality, role.camp_style, role.camp_label, role.camp, role.name].join(' ');
    const exact = Object.entries(catalog).find(([key, item]) => explicit.includes(item.name) || explicit.trim() === key);
    if (exact) return exact[0];
    const text = [explicit, role.reason, role.initial_recommendation].join(' ');
    const ranked = rules.map(([key, pattern]) => ({ key, score: (text.match(pattern) || []).length + (defaults[role.id] === key ? 1 : 0) }));
    ranked.sort((a, b) => b.score - a.score);
    return ranked[0].score ? ranked[0].key : 'scholar';
  }
  const src = (key, action = 'idle') => `assets/kanshan/${catalog[key] ? key : 'scholar'}/${action}.${action === 'idle' ? 'png' : 'gif'}`;
  function assignUnique(roles) {
    const used = new Set(), usedCamps = new Set();
    for (const role of roles) {
      const preferred = matchRole(role);
      const text = [role.name, role.reason, role.initial_recommendation].join(' ');
      const candidates = [preferred, ...rules.map(([key, pattern]) => ({ key, score: (text.match(pattern) || []).length }))
        .sort((a, b) => b.score - a.score).map((item) => item.key)];
      role.kanshan_ip = candidates.find((key) => !used.has(key) && !usedCamps.has(catalog[key].camp))
        || candidates.find((key) => !used.has(key));
      if (!role.kanshan_ip) throw new Error('可用角色形象不足。');
      used.add(role.kanshan_ip);
      usedCamps.add(catalog[role.kanshan_ip].camp);
    }
    return roles;
  }
  function image(role, action = 'idle', className = '') {
    const key = matchRole(role);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) action = 'idle';
    return `<img class="${className}" data-kanshan="${key}" data-action="${action}" src="${src(key, action)}" alt="${catalog[key].name}刘看山" draggable="false" />`;
  }
  const timers = new WeakMap();
  function setAction(img, action, once = false) {
    clearTimeout(timers.get(img));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) action = 'idle';
    if (img.dataset.action === action && !once) return;
    img.dataset.action = action;
    img.src = src(img.dataset.kanshan, action);
    if (once && action !== 'idle') {
      timers.set(img, setTimeout(() => {
        if (img.isConnected) setAction(img, 'idle');
      }, catalog[img.dataset.kanshan].durations[action]));
    }
  }
  function bindInteractions(root) {
    const interactive = (actor) => actor && !actor.disabled && (actor.classList.contains('kanshan-unit') ||
      ['preparing', 'awaiting-start', 'ready', 'intake', 'complete'].includes(document.getElementById('home').dataset.phase));
    const actorFor = (event) => event.target.closest('.kanshan-unit, .kanshan-spawn-actor, .role-chip');
    for (const type of ['pointerover', 'focusin']) root.addEventListener(type, (event) => {
      const actor = actorFor(event);
      if (!interactive(actor) || actor.contains(event.relatedTarget)) return;
      const img = actor.querySelector('[data-kanshan]');
      if (img) setAction(img, 'greet');
    });
    for (const type of ['pointerout', 'focusout']) root.addEventListener(type, (event) => {
      const actor = actorFor(event);
      if (!actor || actor.contains(event.relatedTarget)) return;
      const img = actor.querySelector('[data-kanshan]');
      if (img && img.dataset.action === 'greet') setAction(img, 'idle');
    });
    root.addEventListener('click', (event) => {
      const actor = actorFor(event);
      if (!interactive(actor) || actor.classList.contains('kanshan-unit')) return;
      const img = actor.querySelector('[data-kanshan]');
      if (img) setAction(img, Math.random() < 0.5 ? 'think' : 'talk', true);
    });
  }
  function updateStrip(strip, markup) {
    const template = document.createElement('template');
    template.innerHTML = markup;
    const next = [...template.content.children];
    const current = [...strip.children];
    if (next.length !== current.length || next.some((node, i) => node.dataset.role !== current[i].dataset.role)) {
      strip.replaceChildren(template.content);
      return;
    }
    next.forEach((node, i) => {
      const chip = current[i];
      chip.className = node.className;
      chip.setAttribute('aria-expanded', node.getAttribute('aria-expanded'));
      const img = chip.querySelector('[data-kanshan]');
      const nextImg = node.querySelector('[data-kanshan]');
      if (img.dataset.kanshan !== nextImg.dataset.kanshan) img.replaceWith(nextImg);
      else setAction(img, nextImg.dataset.action);
      chip.querySelector('.thinking-badge').hidden = node.querySelector('.thinking-badge').hidden;
      chip.lastElementChild.innerHTML = node.lastElementChild.innerHTML;
    });
  }
  function applyMessageCamp(node, role, peers = []) {
    const key = node.querySelector('[data-kanshan]')?.dataset.kanshan || (role ? matchRole(role) : '');
    if (!catalog[key]) return;
    const camp = catalog[key].camp;
    const base = ip => ['artist', 'scholar', 'traveler', 'athlete'].includes(ip) ? 1 : 0;
    const group = peers.filter(peer => catalog[matchRole(peer)].camp === camp)
      .sort((a, b) => base(matchRole(a)) - base(matchRole(b)) || String(a.id).localeCompare(String(b.id)));
    const index = group.findIndex(peer => peer.id === (role?.id || node.dataset.speaker));
    node.dataset.ipCamp = camp;
    node.dataset.ipVariant = String(group.length > 1 && index >= 0 ? index : base(key));
  }
  bindInteractions(document.getElementById('home'));
  window.kanshanIP = { catalog, matchRole, assignUnique, src, image, setAction, updateStrip, applyMessageCamp };
})();
