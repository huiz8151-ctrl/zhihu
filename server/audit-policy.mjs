export const AUDIT_VERSION = '2026-12-05-evidence-v1';
const expression = /^(expression|表达方式|阅读清晰度)$/;
const increment = /^(increment|信息增量)$/;
export function formatIssues(bubbles, config, quiet = false) {
  if (quiet) return [];
  if (!bubbles.length || bubbles.length > config.maxTurnBubbles ||
      bubbles.some(b => b.length > config.maxBubbleChars) || bubbles.join('').length > config.maxTurnChars) {
    return [{ rule: '表达长度', severity: 'block', detail: '程序检查发现气泡数量或长度不合格',
      fix: `最多${config.maxTurnBubbles}条、每条${config.maxBubbleChars}字、总计${config.maxTurnChars}字；删去次要观点，不追加气泡，不截断必要条件` }];
  }
  return [];
}
export function classifyAudit(audit, { draft, task, published, facts = [], materials = [], question = '' }) {
  const blocking = [], suggestions = [], errors = [];
  if (!audit || !Array.isArray(audit.issues) || typeof audit.passed !== 'boolean') {
    return { blocking, suggestions, errors: ['审核结果缺少passed布尔值或issues数组'] };
  }
  const text = (draft.speak === false
    ? [...Object.values(draft.verdict || {}).flat(), draft.noNewReason || '']
    : draft.bubbles || []).join('\n');
  for (const item of audit.issues) {
    if (!item || typeof item.rule !== 'string' || typeof item.detail !== 'string') {
      errors.push('审核理由结构无效'); continue;
    }
    if (item.severity === 'advice' || /^(表达长度|length)$/.test(item.rule) ||
        /超[过出].{0,8}\d+.{0,4}(字|条)|maxTurnBubbles|字数上限|气泡数量/.test(item.detail) ||
        (increment.test(item.rule) && (task?.mode === 'review' || !published.length))) {
      suggestions.push({ ...item, severity: 'advice' }); continue;
    }
    if (expression.test(item.rule) && (draft.speak === false || !(item.severity === 'block' && item.impact &&
        item.excerpt && text.includes(item.excerpt)))) {
      suggestions.push({ ...item, severity: 'advice' }); continue;
    }
    if (item.severity === 'block' && (!item.excerpt || !text.includes(item.excerpt))) {
      errors.push(`找不到候选原句：${item.rule}`); continue;
    }
    if (increment.test(item.rule) && draft.speak !== false) {
      const ref = item.evidence;
      const message = published.find(m => m.id === ref?.id);
      const publicText = message ? [...(message.bubbles || []), ...Object.values(message.verdict || {})].join('\n') : '';
      if (!message || !ref.quote || !publicText.includes(ref.quote)) {
        errors.push('重复指控没有匹配的已发布消息ID及原句'); continue;
      }
    }
    if (item.severity === 'block' && /^(noAssumption|sourceAccuracy|用户条件|用户事实|来源准确|来源对应|事实)$/.test(item.rule)) {
      const ref = item.evidence;
      const record = ref?.type === 'fact' ? facts.find(f => f.id === ref.id && (!f.status || f.status === 'known'))
        : ref?.type === 'source' ? materials.find(p => p.post_id === ref.id)
          : ref?.type === 'question' && ref.id === 'question' ? question : null;
      const evidenceText = typeof record === 'string' ? record : ref?.type === 'fact'
        ? `${record?.question}\n${record?.answer}` : record?.content || '';
      if (!record || !ref.quote || !evidenceText.includes(ref.quote)) {
        errors.push(`事实或来源指控缺少可核对的依据：${item.rule}`); continue;
      }
    }
    blocking.push({ ...item, severity: 'block' });
  }
  if (!audit.passed && !audit.issues.length) errors.push('审核拒绝但没有提供理由');
  return { blocking, suggestions, errors };
}
