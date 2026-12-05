const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const expected = { text: '你原岗位的工作产出形态更接近下面哪类？',
    choices: ['主要产出可量化数据或指标的分析结果', '主要产出文档、流程或协调交付', '主要产出技术实现或系统交付', '以上都不接近或不便归类'] };
  const serialized = JSON.stringify({ gap: expected });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/api/agents/host', (r) => r.fulfill({ json: { ok: true, jobId: 'card-regression' } }));
  await page.route('**/api/jobs/card-regression', (r) => r.fulfill({ json: { ok: true, state: 'done',
    result: { result: { text: serialized, choices: [] }, packet: { actor: '主持 Agent', allowed: {}, blocked: [] } } } }));
  try {
    await page.goto('http://127.0.0.1:4173');
    await page.evaluate(() => {
      document.querySelector('#chatScroll').hidden = false;
      document.querySelector('#welcomeScreen').hidden = true;
      document.querySelector('#home').dataset.phase = 'waiting';
    });
    const received = await page.evaluate(async () => {
      const rt = window.zhituActiveRuntime();
      rt.state.council = { live: true, session: { session_id: 'test', question: '岗位转型', context_version: 1, user_context: { uncertain: [] } }, roles: [] };
      rt.state.sharedDraft = { knownConditions: [], gapHintsFromRoles: [] };
      return rt.getHostGapPrompt();
    });
    assert.equal(received.text, expected.text);
    assert.deepEqual(received.choices, [...expected.choices, '跳过']);
    await page.evaluate((prompt) => {
      const form = document.querySelector('#discussionForm');
      window.cardUnderTest = window.createAnswerCard(form, document.querySelector('#discussionInput'));
      window.cardUnderTest.show(prompt.text, prompt.choices, 'goal', '补充一个关键条件');
    }, received);
    const card = page.locator('.answer-card').first();
    assert.equal(await card.locator('h2').innerText(), expected.text);
    assert.equal(await card.locator('.answer-option').count(), 5);
    await card.locator('.answer-option').nth(1).click();
    assert.equal(await page.evaluate(() => window.cardUnderTest.value()), expected.choices[1]);
    await page.evaluate((question) => window.cardUnderTest.restore({ question, choices: ['跳过'],
      kind: 'goal', step: '补充一个关键条件', selected: '跳过' }), serialized);
    assert.equal(await card.locator('h2').innerText(), expected.text);
    assert.equal(await card.locator('.answer-option').count(), 5);
    assert.equal(await page.evaluate(() => window.cardUnderTest.value()), '跳过');
    assert.equal((await card.innerText()).includes('"gap"'), false);
    await page.evaluate(() => window.cardUnderTest.restore({ question: '每月生活支出占收入多少？',
      choices: ['30%以下', '30%到50%', '50%以上', '暂不方便说，跳过', '不确定', '跳过'],
      kind: 'goal', step: '补充条件', selected: '暂不方便说，跳过' }));
    assert.equal(await card.locator('.answer-option').count(), 4);
    assert.equal(await page.evaluate(() => window.cardUnderTest.value()), '跳过');
    assert.deepEqual(await card.locator('.answer-option').evaluateAll(nodes => nodes.map(n => n.dataset.goal)), ['30%以下', '30%到50%', '50%以上', '跳过']);
    await card.screenshot({ path: 'scratch/supplement-card-fixed.png' });
    assert.deepEqual(errors, []);
    console.log('PASS: nested host result, five selectable options, answer value, broken history restore, no raw JSON or page errors.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
