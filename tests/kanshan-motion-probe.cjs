const assert = require('node:assert/strict');

async function start(page) {
  const frame = await page.locator('.role-avatar--kanshan').first().boundingBox();
  assert.equal(frame.width, 96);
  assert.equal(frame.height, 100);
  await page.evaluate(() => {
    const originals = new Map([...document.querySelectorAll('.role-chip')].map(el => [el.dataset.role, el.querySelector('img')]));
    const data = window.kanshanMotionProbe = { samples: [], changedNodes: 0, stopped: false };
    let previous = '', since = 0;
    function frame(now) {
      if (data.stopped) return;
      const actor = document.querySelector('.role-chip.is-active-turn');
      const id = actor?.dataset.role || '';
      if (id !== previous) { previous = id; since = now; }
      for (const el of document.querySelectorAll('.role-chip')) {
        if (originals.get(el.dataset.role) !== el.querySelector('img')) data.changedNodes++;
        const avatar = el.querySelector('.role-avatar');
        const rect = avatar.getBoundingClientRect();
        if (rect.width !== 96 || rect.height !== 100 || getComputedStyle(avatar).overflow !== 'visible') data.invalidFrame = true;
        const img = el.querySelector('img');
        const artwork = img.getBoundingClientRect();
        // 17% of the original square is trimmed below the visible artwork.
        const bottom = artwork.top + artwork.height * .83;
        if (Math.abs(bottom - (rect.bottom - 1)) > .06) data.movingBottom = true;
        const style = getComputedStyle(img);
        if (Math.abs(parseFloat(style.width) - 115.2) > .03) data.wrongInitialSize = true;
        if (getComputedStyle(avatar).clipPath !== 'inset(-200px -200px 0px)') data.wrongClipping = true;
      }
      if (actor) {
        const img = actor.querySelector('img');
        const text = actor.querySelector('strong');
        data.samples.push({ id, elapsed: now - since, action: img.dataset.action,
          scale: new DOMMatrix(getComputedStyle(img).transform).a,
          textTransform: getComputedStyle(text).transform, textSize: getComputedStyle(text).fontSize });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

async function finish(page) {
  const data = await page.evaluate(() => { kanshanMotionProbe.stopped = true; return kanshanMotionProbe; });
  assert.equal(data.changedNodes, 0, 'Avatar DOM must survive every action change');
  assert.ok(!data.invalidFrame, 'Frames keep the same size and allow artwork outside');
  assert.ok(!data.movingBottom, 'Visible artwork bottom stays pinned during the whole transition');
  assert.ok(!data.wrongInitialSize, 'Artwork starts at 80% of the previous size');
  assert.ok(!data.wrongClipping, 'Only the bottom edge clips the artwork');
  assert.ok(data.samples.some(s => s.scale > 1.001 && s.scale < 1.119), 'Scale must pass through intermediate sizes');
  const settled = data.samples.filter(s => s.elapsed > 220);
  assert.ok(settled.some(s => s.action === 'think'), 'Thinking was observed');
  assert.ok(settled.some(s => s.action === 'idle'), 'Ready-to-speak hold was observed');
  assert.ok(settled.some(s => s.action === 'talk'), 'Speaking was observed');
  assert.ok(settled.every(s => Math.abs(s.scale - 1.12) < .002), 'One size across thinking, hold and speaking');
  assert.ok(data.samples.every(s => s.textTransform === 'none' && s.textSize === '15px'), 'Text stays at its original size');
  console.log(`PASS: ${data.samples.length} motion frames; stable nodes and text; smooth entry; same size across thinking/hold/talking.`);
}
module.exports = { start, finish };
