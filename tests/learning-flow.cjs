const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const roles = ['先做项目', '基础结合项目'].map((name, i) => ({ id: `c${i}`, name, reason: name, initial_recommendation: name,
  current_recommendation: name, basis_experience_ids: [`e${i}1`, `e${i}2`, `e${i}3`] }));
const sources = roles.flatMap(r => [1, 2, 3].map(i => ({ id: `${r.id}p${i}`, title: `学习经验${r.id}${i}`, author: '经验作者',
  stance: r.id, rank: i, content: '先用一个小项目练习，再补项目里用到的基础知识。', likes: 20 - i,
  sourceUrl: `https://www.zhihu.com/question/1/answer/${r.id === 'c0' ? 1 : 2}${i}`, addedBy: 'zhihu', contentScope: 'partial' })));
const council = { live: true, matched: true, roles, sources, posts: [], experiences: [], camps: roles.map(r => ({ stance_key: r.id, independent_count: 3 })),
  session: { session_id: 'learning-fixture', question: '每周六小时如何学习AI？', topic: 'live', context_version: 1,
    user_context: { constraints: [], uncertain: [] } } };
const node = (key, deps, ids) => ({ key, name: key === 'base' ? '运行一个小项目' : key === 'practice' ? '修改项目功能' : '理解用到的基础',
  phase: '实战', desc: '根据经验先做小项目', deliverable: '提交一个可运行的小作品', deps, sourceIds: ids });
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, reducedMotion: 'reduce' });
  const jobs = new Map(), requests = [], errors = []; let serial = 0, intakeCount = 0;
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.route('**/api/discussions', r => { requests.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true, jobId: 'retrieval' } }); });
  await page.route('**/api/jobs/**', r => r.fulfill({ json: { ok: true, state: 'done', result: r.request().url().endsWith('/retrieval') ? council : jobs.get(r.request().url().split('/').pop()) } }));
  await page.route('**/api/learning/*', r => {
    const input = r.request().postDataJSON(), id = `learn${++serial}`;
    requests.push({ path: r.request().url(), ...input });
    if (r.request().url().endsWith('/intake')) {
      intakeCount++; jobs.set(id, { questions: ['目标成果', '已有基础', '学习时间', '现成任务'].map((text, i) => ({ id: `q${i}`, text, choices: ['有明确情况', '还不确定', '暂不方便说，跳过', '跳过'] })) });
    } else jobs.set(id, { nodes: [node('base', [], ['c0p1']), node('practice', ['base'], ['c0p2']), node('theory', ['base'], ['c1p1'])],
      action: { overview: '运行小项目 → 独立修改功能 → 记录问题', firstStep: '先运行一个小项目。', target: '能够独立修改一个功能。', nextStep: '把遇到的问题记录下来。', caveat: '' },
      packet: { actor: '学习主持 Agent', allowed: {}, blocked: [] } });
    return r.fulfill({ json: { ok: true, jobId: id } });
  });
  await page.route('**/api/agents/*', r => {
    const input = r.request().postDataJSON(), id = `agent${++serial}`; requests.push({ path: r.request().url(), ...input });
    if (r.request().url().endsWith('/turn')) {
      const own = sources.filter(s => s.stance === input.roleId);
      const bubbles = [input.task.mode === 'review'
        ? input.roleId === 'c0' ? '我认可先做小项目，完成后再按遇到的问题补基础。' : '我认可用项目起步，但仍要把用到的基础补清楚。'
        : '先运行一个小项目，再补项目里用到的基础。'];
      jobs.set(id, { status: 'published', logs: [], accessLogs: [], message: { id, roleId: input.roleId, mode: input.task.mode,
        round: input.round, contextVersion: input.context.version, text: bubbles[0], bubbles,
        source: own[0], citations: own.slice(0, 2), basisSourceIds: own.slice(0, 2).map(s => s.id),
        verdict: { rec: '先做小项目', reservation: '' }, learningNodes: [node(input.roleId === 'c0' ? 'base' : 'theory', [], own.slice(0, 2).map(s => s.id))] } });
    } else {
      const result = { clash: { hostIntro: '请比较先做项目时需要哪些基础。', participantIds: roles.map(r => r.id) },
        gap: { text: '目前更想做哪类AI产品岗位？', choices: ['行业应用', '平台产品', '两类都在看'] },
        assess: { consensus: true, contradictions: [], participantIds: [], hostIntro: '', focus: '' } }[input.task];
      assert.ok(result, `learning does not call daily intake/conclusion: ${input.task}`);
      jobs.set(id, { result, packet: { actor: '主持 Agent', allowed: {}, blocked: [] } });
    }
    return r.fulfill({ json: { ok: true, jobId: id } });
  });
  try {
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:4173');
    await page.click('[data-mode="learning"]');
    await page.fill('#discussionInput', council.session.question); await page.click('#sendDiscussion');
    await page.waitForFunction(() => ['awaiting-start', 'intake'].includes(document.querySelector('#home').dataset.phase), { timeout: 20000 });
    if (await page.locator('#kanshanStartDebateBtn.is-visible').isVisible()) await page.click('#kanshanStartDebateBtn');
    await page.waitForSelector('.profile-card .profile-custom', { timeout: 30000 });
    assert.equal(await page.locator('.profile-field').count(), 4);
    assert.deepEqual(await page.locator('.profile-field').first().locator('.profile-opt').allTextContents(), ['有明确情况', '跳过']);
    assert.equal(await page.locator('.lp-node').count(), 0, 'no template nodes before sourced discussion');
    await page.fill('[data-answer="0"]', '希望做一个能演示的作品');
    await page.click('.profile-opt[data-field="1"] >> nth=0');
    await page.waitForTimeout(900); await page.reload();
    await page.waitForSelector('.profile-card .profile-custom');
    assert.equal(await page.inputValue('[data-answer="0"]'), '希望做一个能演示的作品');
    assert.equal(intakeCount, 1, 'reload retains AI questionnaire without extra request');
    await page.evaluate(() => Object.assign(window.zhituActiveRuntime().state.config, { typingSpeedMs: 1, readingGapMs: 1, multiBubbleGapMs: 1 }));
    await page.click('.profile-submit');
    await page.waitForSelector('.lp-node', { timeout: 45000 });
    await page.locator('.lp-node .lp-node-name').first().click();
    assert.match(await page.locator('#sourceContent').innerText(), /生成时参考的经验帖/);
    assert.ok(await page.locator('#sourceContent .source-card').count() >= 1);
    await page.waitForSelector('.answer-card:not([hidden])', { timeout: 45000 });
    const beforeReviewCount = await page.locator('.chat-message.is-role').count();
    assert.equal(await page.locator('.conclusion-card').count(), 0);
    await page.click('.answer-option[data-goal="两类都在看"]');
    await page.click('#sendDiscussion');
    await page.waitForSelector('.conclusion-card', { timeout: 90000 });
    assert.equal(await page.locator('.chat-message.is-role').count(), beforeReviewCount + 2);
    const closingOrder = await page.locator('#chatMessages').innerText();
    assert.ok(closingOrder.indexOf('两类都在看') < closingOrder.indexOf('我认可先做小项目'));
    assert.ok(closingOrder.indexOf('我认可用项目起步') < closingOrder.indexOf('运行小项目 → 独立修改功能'));
    const reviews = requests.filter(r => r.path?.endsWith('/turn') && r.task.mode === 'review');
    assert.equal(reviews.length, 2);
    assert.deepEqual(reviews[0].publicMessageIds, reviews[1].publicMessageIds, 'independent review reads a frozen public context');
    assert.equal(await page.locator('.conclusion-card h3').innerText(), '运行小项目 → 独立修改功能 → 记录问题');
    assert.equal((await page.locator('.conclusion-card').innerText()).includes('接下来这样学'), false);
    assert.match(await page.locator('.conclusion-card').innerText(), /先学什么[\s\S]*做到什么程度[\s\S]*下一步/);
    const graph = await page.evaluate(() => window.zhituLearning.path().getNodes());
    assert.deepEqual(graph.find(n => n.id === 'practice').deps, ['base']);
    assert.deepEqual(graph.find(n => n.id === 'theory').deps, ['base']);
    assert.notEqual(graph.find(n => n.id === 'practice').x, graph.find(n => n.id === 'theory').x);
    const turn = requests.find(r => r.path?.endsWith('/turn'));
    assert.equal(turn.context.mode, 'learning'); assert.match(turn.context.known.join(' '), /目标成果：希望做一个能演示的作品/);
    assert.deepEqual(Object.keys(requests.find(r => r.path?.endsWith('/api/learning/path')).decision).includes('ready'), true);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: 'scratch/learning-flow.png' });
    await page.reload(); await page.waitForSelector('.conclusion-card');
    assert.equal(await page.locator('.lp-node').count(), 3);
    assert.deepEqual(errors, []);
    console.log('PASS: shared retrieval, AI four-question card, reload, actual citation nodes, branching, compact action card and history.');
  } catch (error) {
    console.log('DIAGNOSTIC', await page.evaluate(() => ({ phase: document.querySelector('#home').dataset.phase,
      mode: window.zhituLearning?.getMode(), html: document.querySelector('#chatMessages').innerText,
      profile: window.zhituActiveRuntime().state.learningProfile })), errors, requests);
    throw error;
  } finally { await browser.close(); }
})();
