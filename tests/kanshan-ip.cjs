const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const motion = require('./kanshan-motion-probe.cjs');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_PATH });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const output = path.resolve(__dirname, '../outputs/kanshan-ip');
  fs.mkdirSync(output, { recursive: true });
  const image = actor => actor.locator('img[data-kanshan]');
  const action = async (actor, expected) => assert.equal(await image(actor).getAttribute('data-action'), expected);
  try {
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href + '?demo=1');
    assert.deepEqual(await page.locator('#kanshanTrio img').evaluateAll(els => els.map(e => e.dataset.kanshan)), ['life', 'scholar', 'astronaut']);
    for (const unit of await page.locator('.kanshan-unit').all()) {
      await unit.hover(); await action(unit, 'greet');
      await page.mouse.move(10, 10); await action(unit, 'idle');
    }
    const assets = await page.evaluate(async () => {
      const results = [];
      for (const key of Object.keys(kanshanIP.catalog)) for (const act of ['idle', 'greet', 'think', 'talk']) {
        results.push(await new Promise(resolve => {
          const img = new Image(); img.onload = () => resolve(true); img.onerror = () => resolve(`${key}/${act}`); img.src = kanshanIP.src(key, act);
        }));
      }
      return results;
    });
    assert.ok(assets.every(v => v === true), JSON.stringify(assets));
    assert.deepEqual(await page.evaluate(() => ['理性思考派', '感性思考派', '勇敢探索派', '长期成长派'].map(name => kanshanIP.matchRole({ name }))), ['scholar', 'life', 'astronaut', 'gardener']);
    await page.screenshot({ path: path.join(output, 'home.png') });
    await page.fill('#discussionInput', '零基础学习 AI，先学基础还是先做项目？');
    await page.click('#sendDiscussion');
    await page.waitForSelector('#home[data-phase="awaiting-start"]', { timeout: 20000 });
    assert.equal(await page.locator('.kanshan-spawn-actor').count(), 3);
    const actors = page.locator('.kanshan-spawn-actor');
    assert.deepEqual(await actors.locator('img').evaluateAll(els => els.map(e => e.dataset.kanshan)), ['scholar', 'engineer', 'gardener']);
    await actors.first().hover(); await action(actors.first(), 'greet');
    await actors.first().click();
    assert.ok(['think', 'talk'].includes(await image(actors.first()).getAttribute('data-action')));
    await page.waitForTimeout(2800); await action(actors.first(), 'idle');
    await page.click('[data-close-ranking]');
    await page.waitForSelector('#agentRanking', { state: 'hidden' });
    await page.mouse.move(10, 10);
    await page.screenshot({ path: path.join(output, 'lineup.png') });
    await page.click('#kanshanStartDebateBtn');
    await page.waitForSelector('#home[data-phase="intake"]');
    await page.evaluate(() => { const c = zhituHome.getEngine().state.config; c.typingSpeedMs = 5; c.readingGapMs = 650; });
    await motion.start(page);
    for (let step = 0; step < 2; step++) {
      await page.waitForSelector('.answer-card:not([hidden])');
      const question = await page.locator('#answerQuestion').innerText();
      await page.locator('.answer-option').first().click();
      await page.click('#sendDiscussion');
      await page.waitForFunction(q => document.querySelector('#answerQuestion')?.textContent !== q, question);
    }
    await page.waitForSelector('.role-chip.is-thinking img[data-action="think"]');
    await page.waitForSelector('.role-chip.is-speaking img[data-action="talk"]');
    const speaker = page.locator('.role-chip.is-speaking');
    assert.equal(await speaker.count(), 1);
    await page.waitForFunction(() => Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.role-chip.is-speaking img')).transform).a - 1.12) < .001);
    assert.ok(await page.locator('.role-chip:not(.is-speaking) img').evaluateAll(els => els.every(e => e.dataset.action === 'idle')));
    await page.screenshot({ path: path.join(output, 'speaking.png') });
    await page.waitForSelector('#home[data-phase="waiting"]', { timeout: 30000 });
    await motion.finish(page);
    await require('./kanshan-camp-probe.cjs')(page);
    const passive = page.locator('.role-chip').first();
    await passive.hover(); await action(passive, 'idle');
    await passive.click(); await action(passive, 'idle');
    await page.click('[data-close-ranking]');
    await page.fill('#discussionInput', '跳过');
    await page.click('#sendDiscussion');
    await page.waitForSelector('#home[data-phase="complete"]', { timeout: 30000 });
    await page.waitForFunction(() => !document.querySelector('#sendDiscussion').disabled);
    await require('./kanshan-theme-probe.cjs')(page);
    await page.mouse.move(10, 10);
    await passive.hover(); await action(passive, 'greet');
    await page.mouse.move(10, 10); await action(passive, 'idle');
    await passive.click();
    assert.ok(['think', 'talk'].includes(await image(passive).getAttribute('data-action')));
    await page.waitForTimeout(2800); await action(passive, 'idle');
    await page.click('[data-close-ranking]');
    await page.waitForSelector('#agentRanking', { state: 'hidden' });
    await passive.hover(); await action(passive, 'greet');
    await page.screenshot({ path: path.join(output, 'complete-hover.png') });
    console.log('PASS: hover greeting and click actions still work after the real final conclusion.');
    assert.ok(await page.locator('.message-avatar--kanshan img').evaluateAll(els => els.every(e => e.complete && e.naturalWidth > 0)));
    assert.deepEqual(errors, []);
    console.log('PASS: 32 assets, semantic matching, home hover, lineup hover/click/reset, thinking/talking/idle states, speaker scale, passive-agent behavior, message avatars.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
