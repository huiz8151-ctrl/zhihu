/* Browser-local history. Render saved message markup through a strict allowlist. */
(() => {
  const key = 'zhitu-chat-history-v1';
  const empty = () => ({ version: 1, folders: [], chats: [] });
  function compactSnapshot(snapshot) {
    if (!snapshot?.engine) return snapshot;
    const { engine } = snapshot;
    return { ...snapshot, engine: { ...engine, actualPackets: [], accessLogs: [],
      auditLogs: (engine.auditLogs || []).slice(-80),
      hostLogs: (engine.hostLogs || []).slice(-80) } };
  }
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data?.version === 1 && Array.isArray(data.folders) && Array.isArray(data.chats)) {
        data.folders = data.folders.filter(f => typeof f.id === 'string' && typeof f.name === 'string');
        data.chats = data.chats.filter(c => typeof c.id === 'string' && typeof c.title === 'string' && c.snapshot);
        data.chats.forEach(c => { c.snapshot = compactSnapshot(c.snapshot); });
        return data;
      }
    } catch { /* Empty or unavailable storage. */ }
    return empty();
  }
  function write(data) {
    try { localStorage.setItem(key, JSON.stringify(data)); return true; }
    catch { return false; }
  }
  function safeMessages(html) {
    const template = document.createElement('template');
    template.innerHTML = html || '';
    const tags = new Set('ARTICLE DIV SPAN P STRONG SMALL B I EM BUTTON IMG BR UL OL LI BLOCKQUOTE DETAILS SUMMARY A H3 H4'.split(' '));
    const attrs = /^(class|title|alt|type|disabled|hidden|role|aria-[\w-]+|data-[\w-]+)$/;
    for (const el of template.content.querySelectorAll('*')) {
      if (!tags.has(el.tagName)) { el.remove(); continue; }
      for (const a of [...el.attributes]) {
        const image = a.name === 'src' && (a.value === 'assets/kanshan-2d.png' ||
          /^assets\/kanshan\/(life|artist|engineer|scholar|astronaut|athlete|traveler|gardener)\/(idle\.png|(greet|think|talk)\.gif)$/.test(a.value));
        const link = a.name === 'href' && /^https:\/\//.test(a.value);
        if (!attrs.test(a.name) && !image && !link) el.removeAttribute(a.name);
      }
    }
    return template.content;
  }
  window.zhituHistoryStore = { read, write, safeMessages, compactSnapshot, id: () => crypto.randomUUID() };
})();
