const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const file = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const roles = ['项目先行派', '基础先行派'].map((name, i) => ({ id: `r${i}`, name, reason: name, basis_experience_ids: [] }));
const council = { live: true, matched: true, roles, sources: [], posts: [], experiences: [], camps: [],
  session: { session_id: 'entry-test', question: '如何转行AI产品经理？', context_version: 1, user_context: { constraints: [], uncertain: [] } } };
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' });
  let progress = { stage: 'extracting', label: '经验提取' }, done = false, started = 0;
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.route('**/api/discussions', r => { started++; return r.fulfill({ json: { ok: true, jobId: 'entry-prep' } }); });
  await page.route('**/api/jobs/entry-prep', r => r.fulfill({ json: { ok: true, state: done ? 'done' : 'running', progress, result: council } }));
  try {
    await page.goto(file, { waitUntil: 'commit' });
    await page.waitForURL('http://127.0.0.1:4173/');
    await page.waitForSelector('[data-mode="learning"]');
    await page.evaluate(question => window.zhituEntry.openLive(question, 'learning'), council.session.question);
    await page.waitForSelector('#home[data-phase="preparing"]');
    assert.equal(await page.evaluate(() => window.zhituLearning.getMode()), 'learning');
    await page.waitForFunction(() => window.zhituActiveRuntime().state.preparationJobId === 'entry-prep');
    for (const [stage, label] of [['extracting', '经验提取'], ['supplementing', '定向补搜'], ['generating', '阵营生成']]) {
      progress = { stage, label };
      await page.waitForFunction(label => document.querySelector('.preparation-card strong')?.textContent === label, label);
      assert.equal(await page.locator('.lp-node').count(), 0);
      assert.equal(await page.locator('.kanshan-spawn-actor').count(), 0);
    }
    done = true;
    await page.waitForSelector('#home[data-phase="awaiting-start"]', { timeout: 20000 });
    assert.equal(await page.locator('.kanshan-spawn-actor').count(), 2);
    assert.equal(await page.locator('.lp-node').count(), 0, 'live mode never inserts the preset learning root');
    assert.equal(started, 1);
    await page.goto(file + '?demo=1');
    assert.ok(page.url().startsWith('file:'));
    assert.match(await page.locator('.demo-footnote').innerText(), /离线演示/);
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(() => window.zhituHistory.newChat());
    await page.route('**/api/discussions', r => r.fulfill({ status: 503, json: { ok: false, error: { message: '检索服务暂不可用' } } }));
    await page.fill('#discussionInput', '如何学习AI？'); await page.click('#sendDiscussion');
    await page.waitForSelector('#home[data-phase="error"]');
    assert.equal(await page.locator('.kanshan-spawn-actor').count(), 0);
    assert.equal(await page.locator('.lp-node').count(), 0);
    assert.match(await page.locator('#chatMessages').innerText(), /检索服务暂不可用/);
    assert.deepEqual(errors, []);
    console.log('PASS: direct file opens live service; real progress precedes roles; demo is explicit; API errors never become preset camps.');
  } finally { await browser.close(); }
})();
