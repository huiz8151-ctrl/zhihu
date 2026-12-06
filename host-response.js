(function (root) {
  'use strict';
  function choiceText(item) {
    const value = typeof item === 'string' ? item : item?.text || item?.label;
    return typeof value === 'string' ? value.trim() : '';
  }
  function isSkipChoice(value) {
    const parts = choiceText(value).split(/[\s，,、/／;；|（）()或]+/).filter(Boolean);
    return parts.length > 0 && parts.every(part => /^(?:我)?(?:目前|现在|暂时|暂|还|尚|先|请)?(?:不太确定|不确定|未确定|未知|不清楚|不知道|说不清|无法判断|没想好|未想好|不方便(?:说|回答|透露)?|不便(?:说|回答|透露)?|不愿(?:说|回答|透露)|不想(?:说|回答|透露)|不回答|不提供|跳过(?:本题|此题|这题)?)[。.!！]*$/.test(part));
  }
  function normalizeChoices(items, { includeSkip = false } = {}) {
    const choices = [], seen = new Set();
    for (const item of Array.isArray(items) ? items : []) {
      const label = choiceText(item);
      if (!label) continue;
      if (isSkipChoice(label)) { includeSkip = true; continue; }
      if (!seen.has(label)) { seen.add(label); choices.push(label); }
    }
    if (includeSkip) choices.push('跳过');
    return choices;
  }
  function objectFrom(value) {
    if (typeof value !== 'string') return value;
    const text = value.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    if (!text.startsWith('{')) return value;
    try { return JSON.parse(text); }
    catch { throw new Error('主持返回的补充问题格式不完整，请重试。'); }
  }
  function normalizeHostResult(task, value) {
    let result = value;
    for (let depth = 0; depth < 6; depth++) {
      const parsed = objectFrom(result);
      if (parsed !== result) { result = parsed; continue; }
      if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('主持返回的内容格式不正确。');
      if (result[task] !== undefined) { result = result[task]; continue; }
      if (task === 'gap' && result.text !== undefined) {
        const nested = objectFrom(result.text);
        if (nested && typeof nested === 'object') { result = nested; continue; }
      }
      if (task === 'gap') {
        if (result.done === true) return { done: true };
        if (typeof result.text !== 'string' || !result.text.trim()) throw new Error('主持未返回可展示的补充问题。');
        return { ...result, text: result.text.trim(), choices: normalizeChoices(result.choices) };
      }
      if (task === 'intake') {
        if (!Array.isArray(result.questions)) throw new Error('主持未返回有效的摸底问题列表。');
        return { ...result, questions: result.questions.map((q) => normalizeHostResult('gap', q)) };
      }
      if (task === 'assess' && (typeof result.consensus !== 'boolean' || !Array.isArray(result.contradictions))) {
        throw Object.assign(new Error('主持未返回有效的分歧核对结果。'), { code: 'HOST_ASSESS_INVALID' });
      }
      return result;
    }
    throw new Error('主持返回的结构嵌套过深，请重试。');
  }
  const api = { normalizeHostResult, normalizeChoices, isSkipChoice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZhituHostResponse = api;
})(typeof window === 'undefined' ? globalThis : window);
