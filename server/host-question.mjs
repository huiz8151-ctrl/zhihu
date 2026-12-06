// Only inspect public question text; the host may keep its analysis in other fields.
export const QUESTION_RULE = '只返回用户能直接回答的客观问题。每题最多80字、两句话，写清对象和范围；不要复述阵营观点、矛盾分析、提问理由或内部推演。保留必要背景和完整问句，选项必须与问题对应，不让用户选择阵营或学习路线。';

export function needsQuestionRewrite(task, result) {
  const questions = task === 'intake' ? result.questions : task === 'gap' && !result.done ? [result] : [];
  return questions.some(q => typeof q.text !== 'string' || !q.text.trim() || q.text.length > 80 ||
    /(?:[两三四各双]派|[各双]方|阵营).{0,18}(?:分歧|矛盾|主张|认为|强调|建议|冲突)|(?:派主张|派认为|派强调)|为了判断哪条|现在需要了解你的客观条件/.test(q.text));
}
