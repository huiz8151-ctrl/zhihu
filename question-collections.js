window.createQuestionCollections = ({ data, normalize, saveQuestions, renderQuestions, refresh }) => {
  const key = 'zhitu-discussion-collections';
  let records = [];
  try { const saved = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(saved)) records = saved; } catch { /* Optional local storage. */ }
  function sync() {
    data.experiences = [...data.experiences.filter((item) => !item.isDiscussionCollection), ...records];
    for (const question of data.questions) {
      question.experienceCount = data.experiences.filter((item) => item.questionId === question.id).length;
    }
  }
  sync();
  return {
    sources: () => records.map((item) => ({ ...item, id: item.originalSourceId })),
    set(source, questionText, enabled) {
      if (enabled) {
        const title = String(questionText || source.title || '讨论收藏');
        let question = data.questions.find((item) => normalize(item.title) === normalize(title));
        if (!question) {
          question = { id: `discussion-${Date.now()}`, title, source: '讨论收藏', addedBy: 'user',
            answerCount: null, experienceCount: 0, updatedAt: '刚刚', status: '已收藏经验' };
          data.questions.unshift(question);
        }
        const id = `collection-${question.id}-${source.id}`;
        records = records.filter((item) => item.id !== id);
        records.push({ ...source, id, originalSourceId: source.id, questionId: question.id,
          isDiscussionCollection: true, type: source.type || 'answer',
          contentKind: source.contentScope === 'snippet' ? 'summary' : 'partial' });
      } else records = records.filter((item) => item.originalSourceId !== source.id);
      sync(); saveQuestions();
      try { localStorage.setItem(key, JSON.stringify(records)); } catch { /* Keep this session usable. */ }
      renderQuestions(); refresh();
      window.dispatchEvent(new CustomEvent('zhitu:collections-changed'));
    }
  };
};
