(() => {
  'use strict';
  const isOfflineDemo = location.protocol === 'file:' && new URLSearchParams(location.search).get('demo') === '1';
  function openLive(question = '', mode = 'daily') {
    const url = new URL('http://127.0.0.1:4173/');
    if (question.trim()) url.hash = 'start=' + encodeURIComponent(JSON.stringify({ question: question.trim().slice(0, 200), mode }));
    document.documentElement.style.visibility = 'hidden';
    location.replace(url.href);
  }
  window.zhituEntry = { isOfflineDemo, openLive };
  if (location.protocol === 'file:' && !isOfflineDemo) { openLive(); return; }
  if (location.protocol === 'file:') return;
  function consumeStart() {
    if (!location.hash.startsWith('#start=')) return;
    let start;
    try { start = JSON.parse(decodeURIComponent(location.hash.slice(7))); } catch { return; }
    history.replaceState(null, '', location.pathname + location.search);
    document.documentElement.style.visibility = '';
    if (typeof start.question !== 'string' || !start.question.trim()) return;
    window.zhituHistory?.newChat();
    window.zhituLearning?.setMode(start.mode === 'learning' ? 'learning' : 'daily');
    const input = document.querySelector('#discussionInput');
    if (!input) return;
    input.value = start.question.trim().slice(0, 200);
    document.querySelector('#discussionForm').requestSubmit();
  }
  document.addEventListener('DOMContentLoaded', consumeStart);
  window.addEventListener('hashchange', consumeStart);
})();
