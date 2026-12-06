const assert = require('node:assert/strict');
module.exports = async function(page) {
  const results = await page.evaluate(() => {
    const root = document.getElementById('chatMessages');
    const results = [];
    for (const key of Object.keys(kanshanIP.catalog)) {
      const node = document.createElement('article');
      node.className = 'chat-message is-role';
      node.dataset.speaker = 'arbitrary-camp-id';
      node.innerHTML = `${kanshanIP.image({ kanshan_ip: key })}<div class="message-body">配色检查</div>`;
      kanshanIP.applyMessageCamp(node);
      root.append(node);
      results.push({ key, camp: node.dataset.ipCamp, color: getComputedStyle(node.querySelector('.message-body')).backgroundColor });
      node.remove();
    }
    return results;
  });
  const colors = { life: 'rgb(252, 235, 234)', artist: 'rgb(248, 225, 231)', engineer: 'rgb(226, 241, 248)', scholar: 'rgb(234, 244, 255)', gardener: 'rgb(233, 244, 236)', traveler: 'rgb(222, 239, 229)', astronaut: 'rgb(240, 235, 250)', athlete: 'rgb(230, 223, 246)' };
  for (const item of results) assert.equal(item.color, colors[item.key], item.key);
  const restored = await page.evaluate(() => {
    const fragment = zhituHistoryStore.safeMessages('<article class="chat-message is-role" data-speaker="onjob"><div class="message-body">历史发言</div></article>');
    const node = fragment.firstElementChild;
    kanshanIP.applyMessageCamp(node, { id: 'onjob', kanshan_ip: 'life' });
    return node.dataset.ipCamp;
  });
  assert.equal(restored, '感性思考');
  console.log('PASS: all 8 roles follow their 4 IP camp colors, independent of speaker ID; old history receives camp colors.');
};
