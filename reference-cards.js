window.renderReferenceCard = (source, index, isSaved, escape) => {
  const content = String(source.content || '暂无可用文字');
  const scope = source.addedBy === 'zhihu' ? (source.contentScope === 'snippet' ? '检索摘要' : '部分正文') : '演示材料';
  return `<article class="agent-reference" data-reference="${escape(source.id)}">
    <span class="reference-rank">${String(index + 1).padStart(2, '0')}</span><div>
    <h3>${escape(source.title)}</h3>
    <details class="reference-body"><summary><span class="reference-preview">${escape(content.slice(0, 180))}</span><span class="reference-toggle">展开</span></summary>
      <div class="reference-original"><small>${scope} · 仅展示已获取的文字</small><p>${escape(content)}</p></div>
    </details>
    <p class="reference-metrics">赞同：${source.likes == null ? '暂无数据' : escape(source.likes)} · 评论：${source.commentCount == null ? '暂无数据' : escape(source.commentCount)}</p>
    <footer><span>${escape(source.author)} · ${scope}</span><button type="button" class="save-source" data-save="${escape(source.id)}" aria-pressed="${isSaved}">${isSaved ? '★ 已收藏' : '☆ 收藏'}</button></footer>
  </div></article>`;
};
