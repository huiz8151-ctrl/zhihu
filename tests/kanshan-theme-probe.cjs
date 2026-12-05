const assert = require('node:assert/strict');
module.exports = async page => {
  const results = await page.evaluate(() => {
    const home = document.getElementById('home');
    const original = home.dataset.mode;
    const results = [];
    for (const mode of ['daily', 'learning']) {
      home.dataset.mode = mode;
      const cards = [...document.querySelectorAll('.role-chip')].map(card => ({
        camp: card.dataset.ipCamp,
        color: getComputedStyle(card).backgroundColor,
        avatar: getComputedStyle(card.querySelector('.role-avatar')).backgroundColor,
        bubble: getComputedStyle(card).getPropertyValue('--bubble').trim()
      }));
      const messages = [...document.querySelectorAll('.chat-message.is-role')].map(node => ({
        avatar: getComputedStyle(node.querySelector('.message-avatar')).backgroundColor,
        bubble: getComputedStyle(node.querySelector('.message-body')).backgroundColor,
        portrait: parseFloat(getComputedStyle(node.querySelector('img')).width)
      }));
      results.push({ mode, cards, messages });
    }
    if (original === undefined) delete home.dataset.mode; else home.dataset.mode = original;
    return results;
  });
  for (const { cards, messages } of results) {
    assert.ok(cards.every(c => c.camp && c.bubble && c.color !== 'rgb(255, 255, 255)'));
    assert.ok(new Set(cards.map(c => c.color)).size > 1);
    assert.ok(messages.length > 0);
    assert.ok(messages.every(m => m.avatar === m.bubble && m.portrait === 80));
  }
  console.log('PASS: themed cards, avatar/bubble color equality, independently enlarged message portraits, daily and learning themes.');
};
