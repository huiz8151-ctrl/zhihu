(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ZhituFacts = api;
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';
  const skipped = (value) => ['跳过', '不确定', '暂不回答'].includes(value);
  function record(state, question, answer, version) {
    const draft = state.sharedDraft;
    draft.facts ||= [];
    const text = question?.text || '用户主动补充';
    const key = question?.factKey || question?.factLabel || text;
    const fact = { id: `fact-${draft.facts.length + 1}`, factKey: key,
      question: text, answer: String(answer), unit: question?.unit || null,
      source: 'user', status: skipped(answer) ? 'unknown' : 'known', version };
    const changed = new Set();
    if (fact.status === 'known') for (const previous of draft.facts) {
      if (previous.factKey === key && previous.status === 'known') {
        previous.status = 'superseded'; changed.add(previous.id);
        const oldLabel = `${previous.question}：${previous.answer}`;
        draft.knownConditions = draft.knownConditions.filter(x => x !== oldLabel);
        state.council.session.user_context.constraints = state.council.session.user_context.constraints.filter(x => x !== oldLabel);
      }
    }
    draft.facts.push(fact);
    if (fact.status === 'known') {
      const label = `${text}：${answer}`;
      draft.knownConditions.push(label);
      state.council.session.user_context.constraints.push(label);
    } else state.council.session.user_context.uncertain.push(`${text}：未提供`);
    draft.resolvedIssues = (draft.resolvedIssues || []).filter(issue =>
      !issue.factIds.some(id => changed.has(id)));
    return fact;
  }
  function acceptResolved(state, proposals) {
    if (!Array.isArray(proposals)) return;
    const draft = state.sharedDraft;
    const known = new Set((draft.facts || []).filter(f => f.status === 'known').map(f => f.id));
    const version = state.council.session.context_version;
    draft.resolvedIssues ||= [];
    for (const item of proposals.slice(0, 8)) {
      if (typeof item.key !== 'string' || typeof item.conclusion !== 'string' ||
          !item.conclusion.trim() || !Array.isArray(item.factIds) || !item.factIds.length ||
          !item.factIds.every(id => known.has(id))) continue;
      const resolved = { key: item.key, conclusion: item.conclusion, factIds: item.factIds,
        source: 'host-derived', version };
      draft.resolvedIssues = draft.resolvedIssues.filter(x => x.key !== item.key);
      draft.resolvedIssues.push(resolved);
    }
  }
  return { record, acceptResolved };
});
