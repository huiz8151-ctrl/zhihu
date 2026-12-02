/* 聊天记录“三点”菜单 + 首页文件夹胶囊 */
(() => {
  const H = window.zhituHistory; if (!H) return;
  const $ = s => document.querySelector(s);
  const { data, esc } = H;
  const save = () => { H.persist(); H.render(); };
  const menu = document.createElement('div');
  menu.className = 'history-menu'; menu.hidden = true; menu.setAttribute('role', 'menu');
  document.body.append(menu);
  let target = null;

  let returnFocus = null;
  function closeMenu() {
    menu.hidden = true; target = null;
    document.querySelectorAll('.history-more.is-open').forEach(b => { b.classList.remove('is-open'); b.setAttribute('aria-expanded', 'false'); });
  }
  function openMenu(btn, id) {
    const chat = data.chats.find(c => c.id === id); if (!chat) return;
    target = chat; returnFocus = btn; btn.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true');
    const folders = data.folders.map(f => `<button data-act="move" data-id="${esc(f.id)}" class="${chat.folder === f.id ? 'is-current' : ''}">${esc(f.name)}</button>`).join('');
    menu.innerHTML = `<button data-act="pin">${chat.pinned ? '取消置顶' : '置顶'}</button>
      <button data-act="rename">重命名</button>
      <div class="history-menu-sub"><button data-act="noop" class="has-sub" aria-haspopup="menu" aria-expanded="false">归入文件夹<span>›</span></button>
        <div class="history-submenu">${folders}<button data-act="move" data-id="" class="${!chat.folder ? 'is-current' : ''}">最近聊天（不归档）</button></div></div>
      <hr><button data-act="delete" class="is-danger">删除</button>`;
    menu.hidden = false;
    const r = btn.getBoundingClientRect();
    menu.style.left = `${Math.min(r.right + 6, innerWidth - 180)}px`;
    menu.style.top = `${Math.min(r.top, innerHeight - menu.offsetHeight - 8)}px`;
    menu.querySelectorAll('button').forEach(b => { b.type = 'button'; b.setAttribute('role', 'menuitem'); });
    menu.querySelector('button').focus();
  }
  function rename(chat) {
    const row = document.querySelector(`.history-chat[data-chat="${CSS.escape(chat.id)}"]`); if (!row) return;
    const span = row.querySelector('span');
    const input = document.createElement('input');
    input.className = 'history-rename'; input.value = chat.title; input.maxLength = 80;
    span.replaceWith(input); input.focus(); input.select();
    let done = false;
    const finish = ok => { if (done) return; done = true; const v = input.value.trim(); if (ok && v) chat.title = v; save(); };
    input.setAttribute('aria-label', '聊天名称');
    input.addEventListener('keydown', e => { e.stopPropagation(); if (['Enter', 'Escape'].includes(e.key)) e.preventDefault(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
    input.addEventListener('click', e => e.stopPropagation());
    input.addEventListener('blur', () => finish(true));
  }
  menu.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !target) return;
    const chat = target, act = b.dataset.act;
    if (act === 'noop') {
      const sub = b.parentElement; const expanded = sub.classList.toggle('is-expanded');
      b.setAttribute('aria-expanded', String(expanded)); return;
    }
    closeMenu();
    if (act === 'pin') { chat.pinned = !chat.pinned; save(); }
    if (act === 'rename') rename(chat);
    if (act === 'move') {
      chat.folder = b.dataset.id || null;
      const f = data.folders.find(f => f.id === chat.folder); if (f) f.closed = false;
      if (H.isActive(chat.id)) H.setFolder(chat.folder);
      save();
    }
    if (act === 'delete' && confirm(`确定删除「${chat.title}」吗？`)) {
      const wasActive = H.isActive(chat.id);
      data.chats.splice(data.chats.indexOf(chat), 1); save();
      if (wasActive) H.newChat();
    }
  });
  document.addEventListener('click', e => {
    const more = e.target.closest('.history-more');
    if (more) { e.stopPropagation(); const same = target?.id === more.dataset.more; closeMenu(); if (!same) openMenu(more, more.dataset.more); return; }
    if (!menu.contains(e.target)) closeMenu();
  }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); e.stopPropagation(); closeMenu(); returnFocus?.focus(); } }, true);
  window.addEventListener('resize', closeMenu);
  window.addEventListener('zhitu:before-reset', closeMenu);
  window.addEventListener('zhitu:view', closeMenu);
  document.querySelector('.history-scroll')?.addEventListener('scroll', closeMenu);

  /* ---- 首页文件夹胶囊 ---- */
  const bottom = $('.discussion-composer .composer-bottom'); if (!bottom) return;
  const wrap = document.createElement('div');
  wrap.className = 'folder-pill-wrap';
  wrap.innerHTML = '<button type="button" class="folder-pill" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z"/></svg><span></span><b>▾</b></button><div class="folder-pill-menu" role="menu" hidden></div>';
  bottom.prepend(wrap);
  const pill = wrap.querySelector('.folder-pill'), list = wrap.querySelector('.folder-pill-menu');
  function sync() {
    const f = data.folders.find(f => f.id === H.getFolder());
    pill.querySelector('span').textContent = f ? f.name : '选择文件夹';
    pill.classList.toggle('has-folder', !!f);
  }
  function toggleList(show) {
    list.hidden = !show; pill.setAttribute('aria-expanded', String(show));
    if (!show) return;
    const cur = H.getFolder();
    list.innerHTML = `<button data-id="" class="${!cur ? 'is-current' : ''}">不选择（计入最近聊天）</button>` +
      (data.folders.map(f => `<button data-id="${esc(f.id)}" class="${cur === f.id ? 'is-current' : ''}">${esc(f.name)}</button>`).join('') || '<p>还没有文件夹，可在左侧聊天记录中新建</p>');
    list.querySelectorAll('button').forEach(b => { b.type = 'button'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(b.dataset.id === (cur || ''))); });
  }
  pill.addEventListener('click', e => { e.stopPropagation(); toggleList(list.hidden); });
  list.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation(); H.setFolder(b.dataset.id || null); toggleList(false);
  });
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) toggleList(false); });
  window.addEventListener('zhitu:folder-change', sync);
  window.addEventListener('zhitu:before-reset', () => toggleList(false));
  window.addEventListener('zhitu:chat-submit', () => toggleList(false));
  window.addEventListener('zhitu:view', () => toggleList(false));
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); toggleList(false); pill.focus(); }
  }, true);
  new MutationObserver(sync).observe($('#historyFolders'), { childList: true });
  sync();
})();
