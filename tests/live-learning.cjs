const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' });
  const errors = []; let previous = '', submitted = false;
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  try {
    await page.goto('http://127.0.0.1:4173');
    await page.click('[data-mode="learning"]');
    await page.evaluate(() => Object.assign(window.zhituActiveRuntime().state.config, { typingSpeedMs: 1, readingGapMs: 1, multiBubbleGapMs: 1 }));
    await page.fill('#discussionInput', '每周只有6小时，零基础学习AI应该先学基础还是先做项目？');
    await page.click('#sendDiscussion');
    const end = Date.now() + 600000;
    while (Date.now() < end) {
      const state = await page.evaluate(() => ({ phase: document.querySelector('#home').dataset.phase,
        progress: document.querySelector('#discussionProgress [role="status"]')?.textContent,
        prep: document.querySelector('.preparation-card strong')?.textContent,
        messages: window.zhituActiveRuntime().state.publishedMessages.length }));
      const label = [state.phase, state.phase === 'preparing' ? state.prep : state.progress, state.messages].join(' / ');
      if (label !== previous) { previous = label; console.log(label); }
      if (state.phase === 'error' || state.phase === 'unmatched') throw new Error(await page.locator('#chatMessages').innerText());
      if (state.phase === 'awaiting-start') await page.click('#kanshanStartDebateBtn');
      if (state.phase === 'intake' && !submitted) {
        const count = await page.locator('.profile-custom').count(); assert.ok(count > 0 && count <= 4);
        for (let i = 0; i < count; i++) await page.locator('.profile-field').nth(i).locator('.profile-opt').first().click();
        await page.screenshot({ path: 'scratch/live-learning-intake.png' });
        await page.click('.profile-submit'); submitted = true;
      }
      if (state.phase === 'waiting') {
        const choice = page.locator('.answer-card [data-choice]').last();
        if (await choice.count()) await choice.click();
        else {
          await page.fill('#discussionInput', '没有更多补充，请根据已提供条件给出学习安排。');
          if (await page.locator('#sendDiscussion').isEnabled()) await page.click('#sendDiscussion');
        }
      }
      if (state.phase === 'complete' && await page.locator('.conclusion-card').count()) break;
      await page.waitForTimeout(1000);
    }
    const st = await page.evaluate(() => window.zhituActiveRuntime().state);
    const nodes = await page.evaluate(() => window.zhituLearning.path().getNodes());
    fs.writeFileSync('scratch/live-learning-state.json', JSON.stringify(st));
    assert.ok(st.council.live && st.council.posts.length >= 3 && submitted);
    assert.ok(st.publishedMessages.length >= 2 && nodes.length > 0);
    const publicIds = new Set(st.publishedMessages.flatMap(m => [m.source.id, ...(m.citations || []).map(s => s.id)]));
    assert.ok(nodes.every(n => n.sourceIds.length && n.sourceIds.every(id => publicIds.has(id))));
    assert.match(await page.locator('.conclusion-card').innerText(), /先学什么[\s\S]*做到什么程度[\s\S]*下一步/);
    await page.locator('.lp-node .lp-node-name').first().click();
    assert.match(await page.locator('#sourceContent').innerText(), /生成时参考的经验帖/);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: 'scratch/live-learning-final.png' });
    console.log('PASS: actual Zhihu retrieval and DeepSeek learning discussion end-to-end.', {
      posts: st.council.posts.length, roles: st.council.roles.length, messages: st.publishedMessages.length, nodes: nodes.length });
  } catch (error) {
    fs.writeFileSync('scratch/live-learning-error.json', JSON.stringify(await page.evaluate(() => ({
      text: document.querySelector('#chatMessages').innerText, state: window.zhituActiveRuntime().state }))));
    throw error;
  } finally { await browser.close(); }
})();
