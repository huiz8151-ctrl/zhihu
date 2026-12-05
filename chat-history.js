(() => {
  'use strict';
  const store = window.zhituHistoryStore;
  const data = store.read();
  let active = null, folder = null, restoring = false, resetting = false, timer;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const plus = svg('<path d="M12 5v14M5 12h14"/>');
  const folderIcon = svg('<path d="M3 8V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z"/>');
  const panel = document.createElement('aside');
  panel.id = 'chatHistory'; panel.className = 'chat-history'; panel.hidden = true;
  panel.setAttribute('aria-label', '聊天记录');
  panel.innerHTML = `<header class="history-head"><div><strong>讨论空间</strong><span>把每次思考留在这里</span></div><button id="closeHistory" aria-label="收起聊天记录">${svg('<path d="m14 7-5 5 5 5"/>')}</button></header>
    <button class="history-new" id="historyNew">${svg('<path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M16 3l5 5-9 9-5 1 1-5Z"/>')}<span>新建聊天</span><small>＋</small></button>
    <div class="history-scroll"><div class="history-section"><span>讨论文件夹</span><button id="historyAddFolder" aria-label="新建讨论文件夹">${plus}</button></div><div id="historyFolders"></div><div class="history-section"><span>最近聊天</span><span id="historyCount"></span></div><div id="historyChats"></div></div>
    <footer class="history-foot">记录保存在当前浏览器<span id="historyStorageStatus" role="status"></span></footer>`;
  $('#sidebar').after(panel);
  const homeButton = $('.nav-item[data-nav="home"]');
  homeButton.setAttribute('aria-controls', panel.id);
  homeButton.setAttribute('aria-expanded', 'false');
  function open(value) {
    panel.hidden = !value;
    $('.app-shell').classList.toggle('has-chat-history', value);
    homeButton.setAttribute('aria-expanded', String(value));
    if (value) render();
  }
  function persist() {
    $('#historyStorageStatus').textContent = store.write(data) ? '' : '保存失败：浏览器存储不可用或空间不足';
  }
  function save() {
    if (restoring || resetting || !active) return;
    const chat = data.chats.find(c => c.id === active);
    if (!chat) return;
    chat.snapshot = window.zhituHome.snapshot({ compact: true });
    data.activeChat = active;
    persist();
  }
  function chatRow(c) {
    return `<div class="history-chat-row${c.pinned ? ' is-pinned' : ''}"><button class="history-chat${c.id === active ? ' is-active' : ''}" data-chat="${esc(c.id)}" title="${esc(c.title)}">${c.pinned ? '<i class="history-pin">📌</i>' : ''}<span>${esc(c.title)}</span><small>${c.snapshot.learning?.mode === 'learning' ? '学习' : '日常'}</small></button><button class="history-more" data-more="${esc(c.id)}" aria-label="更多操作">···</button></div>`;
  }
  function render() {
    const sorted = [...data.chats].sort((a,b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updated - a.updated);
    $('#historyFolders').innerHTML = data.folders.map(f => {
      const chats = sorted.filter(c => c.folder === f.id);
      const expanded = !f.closed;
      return `<section class="history-folder"><div class="history-folder-head"><button data-folder="${esc(f.id)}" aria-expanded="${expanded}" title="${esc(f.name)}"><span class="history-chevron">${expanded ? '⌄' : '›'}</span>${folderIcon}<span>${esc(f.name)}</span><small>${data.chats.filter(c => c.folder === f.id).length}</small></button><button data-folder-new="${esc(f.id)}" aria-label="在${esc(f.name)}中新建聊天">${plus}</button><button data-rename="${esc(f.id)}" aria-label="重命名${esc(f.name)}">···</button></div>${expanded ? `<div class="history-folder-chats">${chats.map(chatRow).join('') || '<p class="history-folder-empty">点击 ＋，开始文件夹中的第一场讨论</p>'}</div>` : ''}</section>`;
    }).join('');
    const recent = sorted.filter(c => !c.folder);
    $('#historyCount').textContent = data.chats.filter(c => !c.folder).length || '';
    $('#historyChats').innerHTML = recent.map(chatRow).join('') || '<div class="history-empty">还没有聊天记录<span>新建聊天，开始你的第一场讨论</span></div>';
  }
  function newChat(id = null) {
    save();
    window.zhituHome.reset();
    folder = id; active = null; window.dispatchEvent(new CustomEvent('zhitu:folder-change'));
    window.zhituShowView('home');
    open(true); render(); $('#discussionInput').focus();
  }
  function selectChat(id, showHome = true) {
    if (id === active) { if (showHome) window.zhituShowView('home'); return; }
    save();
    const chat = data.chats.find(c => c.id === id);
    if (!chat) return;
    restoring = true;
    const pending = window.zhituHome.restore(chat.snapshot);
    restoring = false; active = chat.id; folder = chat.folder; window.dispatchEvent(new CustomEvent('zhitu:folder-change'));
    data.activeChat = active; persist();
    pending.catch(e => { console.error(e); $('#historyStorageStatus').textContent = '此条记录恢复未完成，请新建聊天'; });
    if (showHome) window.zhituShowView('home'); render();
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'history-dialog';
  dialog.innerHTML = '<form><h2 id="folderDialogTitle">新建讨论文件夹</h2><label for="folderName">文件夹名称</label><input id="folderName" maxlength="40" autocomplete="off" required placeholder="例如：AI 学习与职业选择" /><p id="folderError" role="alert"></p><div><button type="button" id="cancelFolder">取消</button><button type="submit">保存</button></div></form>';
  dialog.setAttribute('aria-labelledby', 'folderDialogTitle'); document.body.append(dialog);
  let editing = null;
  function editFolder(id = null) {
    editing = id;
    $('#folderDialogTitle').textContent = id ? '重命名讨论文件夹' : '新建讨论文件夹';
    $('#folderName').value = data.folders.find(f => f.id === id)?.name || '';
    $('#folderError').textContent = ''; dialog.showModal(); $('#folderName').focus();
  }
  dialog.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const name = $('#folderName').value.trim();
    if (!name) { $('#folderError').textContent = '请输入文件夹名称'; return; }
    if (editing) data.folders.find(f => f.id === editing).name = name;
    else data.folders.push({ id: store.id(), name, closed: false });
    persist(); render(); dialog.close(); window.dispatchEvent(new CustomEvent('zhitu:folder-change'));
  });
  $('#cancelFolder').onclick = () => dialog.close();
  $('#historyAddFolder').onclick = () => editFolder();
  $('#historyNew').onclick = () => newChat();
  $('#closeHistory').onclick = () => { open(false); homeButton.focus(); };
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.chat) selectChat(b.dataset.chat);
    if (b.dataset.folderNew) newChat(b.dataset.folderNew);
    if (b.dataset.rename) editFolder(b.dataset.rename);
    if (b.dataset.folder) {
      const f = data.folders.find(f => f.id === b.dataset.folder); f.closed = !f.closed; persist(); render();
    }
  });
  homeButton.addEventListener('click', () => open(panel.hidden));
  $('.brand[data-nav="home"]').addEventListener('click', () => open(true));
  window.addEventListener('zhitu:view', e => { save(); if (e.detail !== 'home') open(false); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !dialog.open && !panel.hidden) { open(false); homeButton.focus(); } });
  window.addEventListener('zhitu:before-reset', () => { save(); resetting = true; });
  window.addEventListener('zhitu:after-reset', () => { resetting = false; if (!restoring) { active = null; data.activeChat = null; folder = null; persist(); render(); window.dispatchEvent(new CustomEvent('zhitu:folder-change')); } });
  window.addEventListener('zhitu:chat-submit', e => {
    if (restoring) return;
    if (!active) {
      active = store.id();
      data.chats.push({ id: active, folder, title: e.detail.text.slice(0, 80), updated: Date.now(), snapshot: window.zhituHome.snapshot({ compact: true }) });
      const f = data.folders.find(f => f.id === folder); if (f) f.closed = false;
    }
    data.chats.find(c => c.id === active).updated = Date.now();
    save(); open(false); render();
  });
  function scheduleSave() { if (!timer) timer = setTimeout(() => { timer = null; save(); }, 750); }
  new MutationObserver(scheduleSave).observe($('#chatMessages'), { childList: true, subtree: true, characterData: true, attributes: true });
  new MutationObserver(scheduleSave).observe($('#home'), { attributes: true, attributeFilter: ['data-phase'] });
  $('#home').addEventListener('input', scheduleSave);
  $('#home').addEventListener('click', scheduleSave);
  window.addEventListener('pagehide', save);
  window.addEventListener('zhitu:job-checkpoint', save);
  window.addEventListener('zhitu:busy', e => { if (!e.detail) save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  $('#agentConsoleTrigger').dataset.tooltip = '多 Agent 后台';
  $('#agentConsoleTrigger').setAttribute('aria-label', '多 Agent 后台');
  $('#agentConsoleTrigger').removeAttribute('title');
  $('.ac-trigger-icon > span').innerHTML = svg('<rect x="9" y="2" width="6" height="6" rx="2"/><rect x="2" y="16" width="6" height="6" rx="2"/><rect x="16" y="16" width="6" height="6" rx="2"/><path d="M12 8v4M5 16v-4h14v4"/>');
  window.zhituHistory = { data, render, persist, store, esc, getFolder: () => folder, setFolder: id => { folder = data.folders.some(f => f.id === id) ? id : null; window.dispatchEvent(new CustomEvent('zhitu:folder-change')); }, isActive: id => id === active, newChat };
  render();
  if (data.chats.some(c => c.id === data.activeChat)) selectChat(data.activeChat, false);
})();
