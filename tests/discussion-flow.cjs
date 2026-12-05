const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const roles = ['先考公', '先考研'].map((name, i) => ({ id: `c${i}`, role_id: `r${i}`, camp_id: `camp${i}`,
  name, reason: name, initial_recommendation: name, current_recommendation: name,
  kanshan_ip: 'scholar', basis_experience_ids: [0, 1, 2].map((n) => `e${i}${n}`) }));
const sources = roles.flatMap((role, i) => Array.from({ length: i === 0 ? 12 : 3 }, (_, n) => ({ id: `p${i}${n}`, experienceId: `e${i}${n}`,
  title: `独立经历${i}${n}`, content: n === 0 ? '原帖明确给出建议并记录实际结果。'.repeat(60) : '这是另一篇独立经验。', author: `作者${i}${n}`,
  sourceUrl: `https://www.zhihu.com/question/1/answer/${i + 1}${n + 1}`, stance: role.id, rank: n < 10 ? n + 1 : null,
  addedBy: 'zhihu', type: 'answer', contentScope: 'partial', sourceLabel: '知乎回答', likes: 100 - n, commentCount: n })));
const council = { live: true, matched: true, roles, sources, posts: sources,
  session: { session_id: 'flow-fixture', question: '考研还是考公？', topic: 'live', context_version: 1,
    user_context: { goal: null, constraints: [], uncertain: [] } },
  experiences: [], camps: roles.map((r) => ({ stance_key: r.id, independent_count: 3 })), supplementalCamps: [] };
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' });
  let stage = { stage: 'extracting', label: '经验提取' }, ready = false, assessments = 0, serial = 0;
  let heldTurn, releaseTurn = false, turnProgress = '先考公正在结合经验组织回答';
  const jobs = new Map(), turns = [], errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route('**/api/discussions', (r) => r.fulfill({ json: { ok: true, jobId: 'council' } }));
  await page.route('**/api/jobs/**', (r) => {
    const id = r.request().url().split('/').pop();
    if (id === heldTurn && !releaseTurn) return r.fulfill({ json: { ok: true, state: 'running', progress: { stage: 'working', label: turnProgress } } });
    r.fulfill({ json: id === 'council' ? { ok: true, state: ready ? 'done' : 'running', progress: stage, result: council }
      : { ok: true, state: 'done', result: jobs.get(id) } });
  });
  await page.route('**/api/agents/*', (r) => {
    const input = r.request().postDataJSON(), id = `job${++serial}`;
    if (r.request().url().endsWith('/turn')) {
      heldTurn ||= id;
      turns.push(input);
      jobs.set(id, { status: 'published', logs: [], accessLogs: [], message: { id, roleId: input.roleId,
        mode: input.task.mode, round: input.round, contextVersion: input.context.version,
        bubbles: ['岗位够用就先以应届生身份考公，先抓住当前的报考机会。'],
        source: sources.find((s) => s.stance === input.roleId),
        citations: sources.filter((s) => s.stance === input.roleId).slice(0, 2),
        verdict: { stance: input.roleId, rec: input.roleId === 'c0' ? '先考公' : '先考研', basis: '对照多篇经历', reservation: '保留另一选择' } } });
      if (input.task.mode === 'r2' && input.roleId === 'c0') jobs.set(id, { status: 'quiet', roleId: input.roleId, logs: [], accessLogs: [], reason: 'no-new-contribution' });
    } else {
      const results = { intake: { questions: [] }, clash: { hostIntro: '两方请比较当前选择的实际收益。', participantIds: ['c0', 'c1'] },
        gap: { done: true }, assess: { consensus: false, contradictions: [{ point: '当前先考公还是考研', roleIds: ['c0', 'c1'] }],
          focus: '比较当前报考机会', hostIntro: '请再核对当前报考机会。', participantIds: ['c0', 'c1'] },
        conclusion: { title: '建议先以应届生身份考公', summary: '当前有可报岗位，先抓住应届生报考机会更合适。',
          nextStep: '筛出符合专业条件的岗位。', caveat: '如果目标岗位明确要求硕士，再评估考研。' } };
      if (input.task === 'assess') assessments++;
      jobs.set(id, { result: results[input.task], packet: { actor: '主持 Agent', allowed: {}, blocked: [] } });
    }
    r.fulfill({ json: { ok: true, jobId: id } });
  });
  try {
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:4173');
    assert.equal(await page.locator('#modeSwitch').isVisible(), true);
    const distinctCamps = await page.evaluate(() => {
      const roles = Array.from({ length: 4 }, (_, i) => ({ id: `test${i}`, name: '理性派', kanshan_ip: 'scholar' }));
      window.kanshanIP.assignUnique(roles);
      return roles.map((r) => window.kanshanIP.catalog[r.kanshan_ip].camp);
    });
    assert.equal(new Set(distinctCamps).size, 4);
    await page.evaluate(() => Object.assign(window.zhituActiveRuntime().state.config,
      { typingSpeedMs: 1, readingGapMs: 1, multiBubbleGapMs: 1 }));
    await page.fill('#discussionInput', '考研还是考公？');
    await page.click('#sendDiscussion');
    assert.equal(await page.locator('#modeSwitch').isVisible(), false);
    await page.waitForSelector('#kanshanAsciiCanvas');
    await page.waitForTimeout(3200);
    assert.equal(await page.locator('#kanshanStageText').innerText(), '经验提取');
    stage = { stage: 'supplementing', label: '定向补搜', completed: 3, total: 6 };
    await page.waitForFunction(() => document.querySelector('#kanshanStageText')?.textContent === '定向补搜');
    stage = { stage: 'generating', label: '阵营生成' };
    await page.waitForFunction(() => document.querySelector('#kanshanStageText')?.textContent === '阵营生成');
    assert.equal(await page.locator('.kanshan-spawn-actor').count(), 0);
    fs.mkdirSync('scratch', { recursive: true });
    await page.screenshot({ path: 'scratch/process-loading.png' });
    ready = true;
    await page.waitForSelector('#home[data-phase="awaiting-start"]', { timeout: 20000 });
    const ips = await page.locator('.kanshan-spawn-actor img').evaluateAll((nodes) => nodes.map((n) => n.dataset.kanshan));
    assert.equal(new Set(ips).size, roles.length);
    await page.locator('.kanshan-spawn-actor').first().click();
    assert.equal(await page.locator('#agentRanking .agent-reference').count(), 10);
    assert.match(await page.locator('#agentRanking .reference-metrics').first().innerText(), /赞同：100.*评论：0/);
    assert.ok(!(await page.locator('#agentRanking').innerText()).includes('热度'));
    const cards = page.locator('#agentRanking .agent-reference');
    const heights = await cards.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
    assert.ok(Math.max(...heights) - Math.min(...heights) < 2, 'collapsed reference cards have equal height');
    await page.screenshot({ path: 'scratch/reference-cards.png' });
    await cards.first().locator('.reference-toggle').click();
    assert.equal(await cards.first().locator('details').getAttribute('open'), '');
    assert.ok((await cards.first().boundingBox()).height > heights[0] + 100);
    await cards.first().locator('.reference-toggle').click();
    await cards.first().locator('[data-save]').click();
    assert.equal(await cards.first().locator('[data-save]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => window.demoData.experiences.filter((e) => e.isDiscussionCollection).length), 1);
    assert.equal(await page.evaluate(() => window.demoData.questions.find((q) => q.title === '考研还是考公？').experienceCount), 1);
    await page.click('#agentRanking [data-close-ranking]');
    await page.locator('.kanshan-spawn-actor').nth(1).click();
    assert.equal(await page.locator('#agentRanking .agent-reference').count(), 3);
    await page.click('#agentRanking [data-close-ranking]');
    await page.evaluate(() => window.zhituShowView('ranking'));
    const savedQuestion = page.locator('.user-question-card').filter({ hasText: '考研还是考公？' });
    await savedQuestion.locator('[data-open-question]').click();
    assert.match(await page.locator('#rankingList').innerText(), /独立经历00/);
    await page.evaluate(() => window.zhituShowView('home'));
    await page.click('#kanshanStartDebateBtn');
    await page.waitForFunction(() => document.querySelector('#discussionProgress')?.textContent.includes('先考公正在结合经验组织回答'));
    assert.equal(await page.locator('#discussionProgress').isVisible(), true);
    const progressBox = await page.locator('#discussionProgress').boundingBox();
    assert.ok(progressBox.y + progressBox.height <= (await page.locator('#discussionForm').boundingBox()).y + 1);
    turnProgress = '正在核对先考公的依据和表达';
    await page.waitForFunction(() => document.querySelector('#discussionProgress')?.textContent.includes('正在核对先考公的依据和表达'));
    await page.screenshot({ path: 'scratch/discussion-progress.png' });
    releaseTurn = true;
    await page.waitForSelector('#home[data-phase="complete"]', { timeout: 120000 });
    assert.equal(assessments, 2, 'remaining disagreement is checked again at the round cap');
    assert.ok(!(await page.locator('#chatMessages').innerText()).includes('本轮未通过审核'), 'quiet turns do not show an audit failure');
    assert.equal(await page.evaluate(() => window.zhituActiveRuntime().state.skippedRolesInRound.length), 0);
    assert.ok(turns.some((t) => t.task.mode === 'reconcile' && t.round === 4));
    assert.ok(turns.every((t) => t.round <= 4));
    assert.ok(turns.every((t) => t.config.maxBubbleChars <= 60 && t.config.maxTurnBubbles <= 2));
    assert.match(await page.locator('.conclusion-card > span').innerText(), /倾向/);
    assert.equal(await page.locator('.conclusion-card h3').innerText(), '建议先以应届生身份考公');
    assert.equal(await page.locator('.conclusion-card > details').getAttribute('open'), null);
    assert.ok((await page.locator('.conclusion-card').innerText()).length < 180);
    assert.equal(await page.evaluate(() => document.body.scrollHeight > innerHeight + 1), false);
    assert.equal(await page.locator('#discussionProgress').isVisible(), false);
    assert.ok(!(await page.locator('#roleStrip').innerText()).includes('当前建议：'));
    await page.locator('[data-citation="p00"]').last().click();
    const boardSave = page.locator('#sourceBoard [data-save="p00"]');
    assert.equal(await boardSave.getAttribute('aria-pressed'), 'true');
    await boardSave.click();
    assert.equal(await boardSave.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.evaluate(() => window.demoData.experiences.filter((e) => e.isDiscussionCollection).length), 0);
    await boardSave.click();
    await page.locator('#roleStrip [data-role="c0"]').click();
    assert.equal(await page.locator('#agentRanking [data-save="p00"]').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(errors, []);
    await page.screenshot({ path: 'scratch/compact-conclusion.png' });
    await page.reload();
    assert.equal(await page.evaluate(() => window.demoData.experiences.filter((e) => e.isDiscussionCollection).length), 1);
    assert.equal(await page.locator('#modeSwitch').isVisible(), false);
    assert.equal(await page.locator('.conclusion-card').count(), 1);
    console.log('PASS: process-driven loading, unique IPs, <=60 chars, fourth-round reconciliation, honest leaning conclusion, collapsed evidence, fixed viewport.');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
