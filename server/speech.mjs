export function speechIssues(bubbles) {
  const issues = [];
  const labels = /(?:^|[。；;]\s*)(?:结论|建议|依据|原因|前提|边界|保留条件|当前判断|经验)[：:]/;
  const internal = /(?:已收回.{0,16}前提|已撤回.{0,16}前提|更新底稿|条件版本|context_version|我的前提|调整权重)/;
  const heading = /^[^。！？?!：:]{1,14}[：:](?!\d)/;
  const compressed = /(?:锚定首付|把结余锚定|连首付缺口都不小|职业缓冲|月供不超收入三成|锁(?:成)?首付|通勤刚需|结余为正|持币观望帖)/;
  if (bubbles.some((text) => compressed.test(text))) {
    issues.push({ rule: '阅读清晰度', severity: 'advice', detail: '可以用更直白的表达', fix: '在容量允许时说清动作、对象和单位，不追加气泡' });
  }
  if (bubbles.some((text) => labels.test(text) || heading.test(text) || internal.test(text))) {
    issues.push({ rule: '表达方式', severity: 'advice', detail: '建议减少提纲和内部判断用语', fix: '改成自然口语陈述，直接给出当前建议及经验依据' });
  }
  return issues;
}
export function usedEvidence(draft, materials) {
  const ids = new Set([draft.sourceId, ...(Array.isArray(draft.basisSourceIds) ? draft.basisSourceIds : [])]);
  return materials.filter((p) => ids.has(p.post_id) || ids.has(p.experience_id));
}
