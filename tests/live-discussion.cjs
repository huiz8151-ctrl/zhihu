const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const baseUrl = process.env.TEST_URL || 'http://127.0.0.1:4173';
(async () => {
  fs.mkdirSync('scratch', { recursive: true });
  let council;
  if (process.env.LIVE_COUNCIL) {
    council = JSON.parse(fs.readFileSync(process.env.LIVE_COUNCIL, 'utf8').replace(/^\uFEFF/, ''));
  } else {
    const start = await (await fetch(baseUrl + '/api/discussions', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: process.env.TEST_QUESTION || '每周只有6小时，零基础转行AI应先学基础还是先做项目？' }) })).json();
    if (!start.jobId) throw new Error(JSON.stringify(start.error));
    const deadline = Date.now() + 600000;
    let lastStage = '';
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1000));
      const job = await (await fetch(`${baseUrl}/api/jobs/${start.jobId}`)).json();
      if (job.progress?.stage !== lastStage) { lastStage = job.progress?.stage; console.log('preparation:', job.progress?.label); }
      if (job.state === 'done') { council = job.result; break; }
      if (job.state === 'failed') throw new Error(job.error.message);
    }
    assert.ok(council, 'live retrieval completed');
    fs.writeFileSync('scratch/live-council.json', JSON.stringify(council));
  }
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_PATH || chromium.executablePath() });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  // 复用本次真实检索提取结果；主持、角色和审核继续真实调用。
  await page.route('**/api/discussions', (r) => r.fulfill({ json: { ok: true, jobId: 'verified-council' } }));
  await page.route('**/api/jobs/verified-council', (r) => r.fulfill({ json: { ok: true, state: 'done', result: council } }));
  try {
    await page.goto(baseUrl);
    await page.evaluate(() => {
      const cfg = window.zhituActiveRuntime().state.config;
      Object.assign(cfg, { typingSpeedMs: 1, readingGapMs: 1, multiBubbleGapMs: 1 });
    });
    await page.fill('#discussionInput', council.session.question);
    await page.click('#sendDiscussion');
    await page.waitForFunction(() => ['intake', 'discussing', 'waiting', 'complete', 'error'].includes(document.querySelector('#home').dataset.phase), { timeout: 120000 });
    console.log('PASS: real retrieved council appears with dynamic roles.');
    const deadline = Date.now() + 600000;
    let last = '';
    while (Date.now() < deadline) {
      const phase = await page.locator('#home').getAttribute('data-phase');
      if (phase !== last) { console.log('phase:', phase); last = phase; }
      if (phase === 'error') throw new Error(await page.locator('#chatMessages').innerText());
      if (['intake', 'waiting'].includes(phase) && await page.locator('#sendDiscussion').isEnabled()) {
        await page.fill('#discussionInput', '跳过');
        await page.click('#sendDiscussion');
      }
      if (phase === 'complete') break;
      await page.waitForTimeout(1000);
    }
    assert.equal(await page.locator('#home').getAttribute('data-phase'), 'complete');
    const state = await page.evaluate(() => window.zhituActiveRuntime().state);
    fs.writeFileSync('scratch/live-state.json', JSON.stringify(state, null, 2));
    assert.ok(state.publishedMessages.length > 0, 'at least one real model message passed audit');
    assert.ok(state.auditLogs.length >= state.publishedMessages.length);
    for (const m of state.publishedMessages) {
      assert.ok(m.bubbles.every((b) => b.length <= state.config.maxBubbleChars));
      assert.ok(m.bubbles.join('').length <= state.config.maxTurnChars);
      const post = council.posts.find((p) => p.post_id === m.source.id);
      assert.ok(post.content.includes(m.source.content), 'published quote matches saved real source');
    }
    const hosts = state.actualPackets.filter((p) => p.actor === '主持 Agent');
    assert.ok(hosts.length > 0);
    assert.ok(hosts.every((p) => !JSON.stringify(p.allowed).includes('ownCampExperiences')));
    assert.equal(await page.locator('.conclusion-card').count(), 1);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: 'scratch/live-discussion.png', fullPage: false });
    fs.writeFileSync('scratch/live-report.json', JSON.stringify({ published: state.publishedMessages.length,
      auditAttempts: state.auditLogs.length, rejected: state.auditLogs.filter((l) => !l.passed).length,
      skipped: state.skippedRolesInRound.length, hosts: hosts.length, errors }, null, 2));
    console.log('PASS: real host/role/auditor flow, citations, limits, conclusion, isolated host context.');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
