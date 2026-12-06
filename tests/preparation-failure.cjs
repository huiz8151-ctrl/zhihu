const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await page.route('**/api/discussions', (r) => r.fulfill({ json: { ok: true, jobId: 'failure-fixture' } }));
    await page.route('**/api/jobs/failure-fixture', (r) => r.fulfill({ json: {
      ok: true, state: 'failed', progress: { stage: 'extracting', label: '正在提取经验 15/18' },
      error: { message: '模型未返回有效的结构化结果。' }
    } }));
    await page.goto('http://127.0.0.1:4173');
    await page.evaluate(() => { window.zhituActiveRuntime().state.config.typingSpeedMs = 1; });
    await page.fill('#discussionInput', '考研还是考公？');
    await page.click('#sendDiscussion');
    await page.waitForSelector('#home[data-phase="error"]');
    assert.equal(await page.locator('.preparation-card strong').innerText(), '本次准备未完成');
    assert.equal(await page.locator('.preparation-card').getAttribute('data-state'), 'failed');
    assert.ok(!(await page.locator('.preparation-card').innerText()).includes('15/18'));
    assert.equal(await page.locator('#sendDiscussion').isEnabled(), true);
    console.log('PASS: failed preparation clears stale progress and enables retry.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
