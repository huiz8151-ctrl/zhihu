const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const question = '有25万元，应该先买房还是先买车？';
const roles = ['先买房派', '先留钱派'].map((name, i) => ({ id: `r${i}`, name, reason: name, basis_experience_ids: [`e${i}`] }));
const sources = roles.map((r, i) => ({ id: `p${i}`, experienceId: `e${i}`, title: `可收藏的经历${i}`,
  content: '作者记录了自己的选择和结果。', sourceUrl: `https://www.zhihu.com/question/1/answer/${i + 1}`,
  author: '经验作者', addedBy: 'zhihu', type: 'answer', rank: 1, stance: r.id, likes: 12 }));
const council = { live: true, matched: true, roles, sources, posts: sources, experiences: [], camps: [],
  session: { session_id: 'history-fixture', question, user_context: { uncertain: [] }, context_version: 1 } };
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 } });
  let creates = 0, ready = false, releaseSecond = false, serial = 0;
  const jobs = new Map(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/api/discussions', (r) => { creates++; return r.fulfill({ json: { ok: true, jobId: 'preparation-fixture' } }); });
  await page.route('**/api/agents/*', (r) => {
    const input = r.request().postDataJSON(), id = `j${++serial}`;
    let result;
    if (r.request().url().endsWith('/turn')) result = { status: 'published', logs: [], accessLogs: [], message: {
      id, roleId: input.roleId, mode: input.task.mode, round: input.round, contextVersion: input.context.version,
      bubbles: [input.roleId === 'r0' ? '如果付完首付还能负担日常开销，我建议先买房。' : '我建议先把这笔钱留着，用来支付失业或换工作时的生活费。'],
      source: sources.find((s) => s.stance === input.roleId), verdict: { rec: '先留钱', reservation: '' }
    } };
    else result = { packet: { actor: '主持 Agent', allowed: {}, blocked: [] }, result: {
      intake: { questions: [] }, clash: { participantIds: [] }, gap: { text: '目前工作是否稳定？', choices: ['稳定', '不稳定'] }
    }[input.task] };
    jobs.set(id, { result, held: input.roleId === 'r1' });
    return r.fulfill({ json: { ok: true, jobId: id } });
  });
  await page.route('**/api/jobs/**', (r) => {
    const id = r.request().url().split('/').pop();
    const job = jobs.get(id);
    return r.fulfill({ json: id === 'preparation-fixture'
      ? { ok: true, state: ready ? 'done' : 'running', progress: { stage: 'extracting', label: '经验提取' }, result: council }
      : { ok: true, state: job?.held && !releaseSecond ? 'running' : 'done',
        progress: { stage: 'drafting', label: '先留钱派正在结合经验组织回答' }, result: job?.result } });
  });
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('zhitu-chat-history-v1')));
  const showHome = () => page.click('.nav-item[data-nav="home"]');
  try {
    await page.goto('http://127.0.0.1:4173');
    await page.fill('#discussionInput', question); await page.click('#sendDiscussion');
    let history = await stored();
    assert.equal(history.chats.length, 1); assert.equal(history.chats[0].title, question);
    assert.equal(history.chats[0].snapshot.question, question);
    assert.match(history.chats[0].snapshot.html, /有25万元/);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('zhitu-chat-history-v1')).chats[0].snapshot.engine.preparationJobId);
    await page.click('[data-nav="ranking"]'); await showHome();
    assert.equal(await page.locator('[data-chat]').count(), 1);
    await page.reload();
    await page.waitForSelector('#home[data-phase="preparing"]');
    assert.equal(creates, 1, 'reload resumes the existing preparation job');
    assert.equal((await stored()).chats.length, 1);
    ready = true;
    await page.evaluate(() => Object.assign(window.zhituActiveRuntime().state.config, { typingSpeedMs: 1, readingGapMs: 1, multiBubbleGapMs: 1 }));
    await page.waitForSelector('#kanshanStartDebateBtn', { timeout: 30000 });
    await page.click('#kanshanStartDebateBtn');
    await page.waitForSelector('[data-citation="p0"]', { timeout: 30000 });
    await page.waitForFunction(() => document.querySelector('#discussionProgress').textContent.includes('先留钱派正在结合经验组织回答'));
    await page.locator('#sourceBoard [data-save="p0"]').click();
    await page.evaluate(() => { window.historyRuntime = window.zhituActiveRuntime(); });
    await page.click('[data-nav="ranking"]');
    await page.locator('.user-question-card').filter({ hasText: question }).locator('[data-open-question]').click();
    assert.match(await page.locator('#rankingList').innerText(), /可收藏的经历0/);
    await showHome(); await page.locator('[data-chat]').filter({ hasText: question }).click();
    assert.equal(await page.evaluate(() => window.historyRuntime === window.zhituActiveRuntime()), true);
    assert.equal(creates, 1);
    assert.match(await page.locator('#chatMessages').innerText(), /先买房/);
    await page.evaluate(() => {
      window.zhituActiveRuntime().state.actualPackets.push({ debug: 'diagnostic-only'.repeat(100000) });
      window.dispatchEvent(new CustomEvent('zhitu:job-checkpoint'));
      window.zhituActiveRuntime().state.config.typingSpeedMs = 90;
    });
    history = await stored();
    assert.equal(history.chats[0].snapshot.engine.actualPackets.length, 0);
    assert.ok(history.chats[0].snapshot.engine.publishedMessages.length >= 1);
    releaseSecond = true;
    await page.waitForSelector('.is-role[data-speaker="r1"][data-typing="true"]');
    await page.waitForTimeout(1100);
    const duringTyping = (await stored()).chats[0].snapshot;
    assert.equal(duringTyping.busy, true);
    assert.match(duringTyping.html, /data-speaker="r1"/);
    await page.reload();
    await page.waitForSelector('#home[data-phase="complete"]');
    assert.match(await page.locator('#chatMessages').innerText(), /用来支付失业或换工作时的生活费/);
    assert.equal((await stored()).chats.length, 1);
    assert.equal(await page.locator('#sendDiscussion').isEnabled(), true);
    await page.evaluate(() => { window.zhituActiveRuntime().state.config.typingSpeedMs = 1; });
    await page.fill('#discussionInput', '@先买房派 请再说清楚'); await page.click('#sendDiscussion');
    await page.waitForFunction(() => !document.querySelector('#sendDiscussion').disabled);
    assert.equal((await stored()).chats.length, 1, 'follow-up continues the same record');
    assert.equal(creates, 1);
    assert.deepEqual(errors, []);
    console.log('PASS: immediate record, preparation reload resumes job, saved post navigation preserves live chat, compact checkpoints, complete approved speech restore and same-chat follow-up.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
