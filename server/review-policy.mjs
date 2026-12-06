import { usedEvidence } from './speech.mjs';
export function requiresPublicReview(published, roleId, version) {
  return !published.some(m => m.roleId === roleId && m.mode === 'review' &&
    m.contextVersion === version && m.bubbles?.some(b => typeof b === 'string' && b.trim()));
}
export function silenceUnchangedReview(draft, task, published, materials) {
  if (task?.mode !== 'review' || task.requirePublicStatement || draft.speak === false || draft.learningNodes?.length) return draft;
  if (draft.reviewConfirmed === true && (!Array.isArray(draft.bubbles) || !draft.bubbles.length)) {
    return { ...draft, speak: false, noNewReason: typeof draft.noNewReason === 'string'
      ? draft.noNewReason : '已完成独立复核，无需新增气泡。' };
  }
  const previous = [...published].reverse().find(m => m.roleId === task.roleId && m.verdict?.rec);
  if (!previous) return draft;
  const same = key => typeof draft.verdict?.[key] === 'string' &&
    draft.verdict[key].trim() === String(previous.verdict[key] || '').trim();
  const before = new Set([...(previous.basisSourceIds || []), previous.source?.id,
    ...(previous.citations || []).map(s => s.id)].filter(Boolean));
  const current = usedEvidence(draft, materials);
  if (!same('rec') || !same('reservation') || !current.length || !current.every(p => before.has(p.post_id))) return draft;
  // This is only a presentation choice. Evidence, conditions and the complete verdict are still audited.
  return { ...draft, speak: false, reviewConfirmed: true,
    noNewReason: '已独立复核，当前建议、保留条件与依据来源未改变，不新增重复气泡。' };
}
