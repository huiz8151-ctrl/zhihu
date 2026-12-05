const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const jobs = new Map(), requests = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  await page.route('**/api/agents/*', route => {
    const input = route.request().postDataJSON(); requests.push(input);
    const id = `audit-${jobs.size}`;
    const result = route.request().url().endsWith('/turn')
      ? { status: 'reviewed', verdict: { rec: '暂缓买房', basis: '存款不足目标首付' }, accessLogs: [],
        logs: [{ passed: true, quiet: true, reviewConfirmed: true, draftText: '维持判断', issues: [], suggestions: [] }] }
      : { packet: { actor: '主持 Agent', allowed: {}, blocked: [] }, result: input.task === 'gap'
        ? { text: '目标户型首付大概要多少钱？', factKey: 'requiredDownPayment', unit: '元', choices: ['30万元以上', '跳过'] }
        : { consensus: false, contradictions: [], resolvedIssues: [{ key: 'gap', conclusion: '当前首付不足', factIds: ['fact-1', 'fact-2'] }] } };
    jobs.set(id, result);
    return route.fulfill({ json: { ok: true, jobId: id } });
  });
  await page.route('**/api/jobs/**', route => route.fulfill({ json: {
    ok: true, state: 'done', result: jobs.get(route.request().url().split('/').pop()) } }));
  try {
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:4173');
    const result = await page.evaluate(async () => {
      const rt = window.zhituActiveRuntime(), st = rt.state;
      st.council = { live: true, matched: true, roles: [{ id: 'a', name: '甲' }],
        session: { session_id: 'runtime-test', context_version: 1, user_context: { constraints: [], uncertain: [] } } };
      st.sharedDraft = { knownConditions: [], unknownConditions: [], facts: [], resolvedIssues: [], gapHintsFromRoles: [] };
      st.intakeQueue = [{ text: '可用存款多少？', factKey: 'savings', unit: '元' }];
      rt.applyIntakeAnswer('5万到15万元');
      await rt.getHostGapPrompt();
      rt.applyUserSupplement('30万元以上');
      await rt.runRoleTurn(st.council.roles[0], 'review');
      const decision = await rt.assessDiscussion();
      const compact = window.zhituHistoryStore.compactSnapshot({ engine: st });
      return { facts: st.sharedDraft.facts, verdict: st.council.roles[0].final_verdict,
        known: st.sharedDraft.knownConditions, published: st.publishedMessages.length,
        savedDraft: compact.engine.auditLogs[0].draftText, decision, resolved: st.sharedDraft.resolvedIssues };
    });
    assert.equal(result.facts[1].question, '目标户型首付大概要多少钱？');
    assert.equal(result.facts[1].answer, '30万元以上');
    assert.equal(result.facts[0].factKey, 'savings');
    assert.equal(result.published, 0, 'a completed silent review is not a public bubble');
    assert.equal(result.verdict.rec, '暂缓买房');
    assert.equal(result.savedDraft, '维持判断');
    assert.equal(result.decision.ready, true);
    assert.equal(result.decision.consensus, false);
    assert.equal(result.resolved.length, 1);
    const turn = requests.find(r => r.roleId === 'a');
    assert.equal(turn.context.facts[1].question, '目标户型首付大概要多少钱？');
    assert.ok(turn.context.known[1].includes('首付'));
    assert.equal(requests.find(r => r.task === 'assess').reviews[0].rec, '暂缓买房');
    await page.click('#agentConsoleTrigger');
    await page.click('[data-ac-tab="audit"]');
    assert.match(await page.locator('#agentConsoleDrawer').innerText(), /已独立复核，维持判断/);
    const downloadPromise = page.waitForEvent('download');
    await page.click('[data-ac-action="export"]');
    const download = await downloadPromise;
    const file = 'scratch/audit-runtime-export.json';
    await download.saveAs(file);
    const exported = JSON.parse(require('node:fs').readFileSync(file, 'utf8'));
    assert.equal(exported.auditLogs[0].draftText, '维持判断');
    assert.equal(exported.facts[1].factKey, 'requiredDownPayment');
    assert.deepEqual(errors, []);
    console.log('PASS: question-bound facts, quiet final review, host review visibility, resolved issues, preserved drafts and JSON export.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
