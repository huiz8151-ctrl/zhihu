(() => {
  const home = document.querySelector('#home');
  const box = document.createElement('div');
  box.id = 'discussionProgress'; box.className = 'discussion-progress'; box.hidden = true;
  box.innerHTML = '<span class="progress-pulse" aria-hidden="true"></span><span role="status" aria-live="polite"></span><small aria-hidden="true"></small>';
  document.querySelector('#discussionForm').before(box);
  let busy = false, label = '', since = 0, timer;
  function render() {
    const visible = busy && !['idle', 'preparing', 'awaiting-start', 'ready', 'intake', 'waiting', 'goal'].includes(home.dataset.phase);
    box.hidden = !visible;
    box.querySelector('[role="status"]').textContent = label || '正在处理本轮讨论';
    const seconds = Math.floor((Date.now() - since) / 1000);
    box.querySelector('small').textContent = seconds >= 15 ? `这一步已等待 ${seconds} 秒` : '';
  }
  window.addEventListener('zhitu:busy', ({ detail }) => {
    busy = detail; clearInterval(timer);
    if (busy) { label = ''; since = Date.now(); timer = setInterval(render, 1000); }
    render();
  });
  window.addEventListener('zhitu:work', ({ detail }) => {
    if (detail.label !== label) { label = detail.label; since = Date.now(); }
    render();
  });
  new MutationObserver(render).observe(home, { attributes: true, attributeFilter: ['data-phase'] });
})();
