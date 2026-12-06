import { randomUUID } from 'node:crypto';
import { extractPosts, groupExperiences } from './extraction.mjs';
import { consolidateCamps, mergeEquivalentCamps } from './camp-groups.mjs';
export function independentPostCount(ids, expMap, postMap) {
  return new Set(ids.map((id) => postMap.get(expMap.get(id)?.post_id))
    .filter((post) => post && post.content_type !== 'comment').map((post) => post.url.split(/[?#]/)[0])).size;
}
export function selectActiveCamps(camps) {
  const eligible = camps.filter(c => !c.is_supplemental);
  const preferred = eligible.filter(c => c.independent_count >= 3);
  const minIndependentCount = preferred.length >= 2 ? 3 : 2;
  return { active: eligible.filter(c => c.independent_count >= minIndependentCount).slice(0, 4),
    minIndependentCount, preferredIndependentCount: 3 };
}
export function importance(exp, post) {
  const s = exp.scores;
  return [post?.metrics?.upvotes ?? -1, post?.metrics?.comments ?? -1,
    s.relevance, s.completeness, s.evidence];
}
export function rankedExperienceIds(ids, expMap, postMap) {
  const urls = new Set();
  return [...ids].sort((a, b) => compareImportance(importance(expMap.get(a), postMap.get(expMap.get(a).post_id)),
    importance(expMap.get(b), postMap.get(expMap.get(b).post_id)))).filter((id) => {
    const post = postMap.get(expMap.get(id)?.post_id), url = post?.url?.split(/[?#]/)[0];
    if (!post || post.content_type === 'comment' || !url || urls.has(url)) return false;
    urls.add(url); return true;
  }).slice(0, 10);
}
export function compareImportance(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i];
  return 0;
}
export function normalizePosts(items) {
  return items.map((item) => ({
    post_id: item.id, provider: 'zhihu', content_type: item.type, parent_post_id: item.parentPostId || null,
    title: item.title, author: item.author, url: item.sourceUrl, content: item.content,
    content_scope: item.contentKind === 'summary' ? 'snippet' : 'partial',
    source_label: item.sourceLabel, metrics: { upvotes: item.likes,
      comments: item.commentCount ?? null, exposure: null, shares: null },
    fetched_at: new Date().toISOString()
  }));
}
export async function createCouncil(question, items, options = {}) {
  const report = options.report || (() => {});
  const posts = normalizePosts(items);
  const old = new Map((options.previous?.experiences || []).map((e) => [e.post_id, e]));
  const fresh = posts.filter((p) => !old.has(p.post_id));
  report({ stage: 'extracting', label: `正在提取经验 0/${fresh.length}` });
  const experiences = options.experiences || [...posts.filter((p) => old.has(p.post_id)).map((p) => old.get(p.post_id)), ...await extractPosts(fresh, question, report)];
  const postMap = new Map(posts.map((p) => [p.post_id, p]));
  const expMap = new Map(experiences.map((e) => [e.experience_id, e]));
  const used = new Set();
  report({ stage: 'grouping', label: '正在按最终建议合并阵营' });
  const grouped = mergeEquivalentCamps(await groupExperiences(experiences, question));
  const merged = options.singlePass ? grouped : await consolidateCamps(grouped, experiences, question);
  report({ stage: 'ranking', label: '正在整理阵营经验榜单' });
  const camps = merged.map((camp, index) => {
    const ids = [...new Set(Array.isArray(camp.experience_ids) ? camp.experience_ids : [])]
      .filter((id) => expMap.get(id)?.recommendation && !used.has(id));
    ids.forEach((id) => used.add(id));
    ids.sort((a, b) => compareImportance(importance(expMap.get(a), postMap.get(expMap.get(a).post_id)), importance(expMap.get(b), postMap.get(expMap.get(b).post_id))));
    return { camp_id: `camp_${index + 1}`, stance_key: `camp${index + 1}`,
      label: String(camp.label || `建议${index + 1}`).slice(0, 16), reason: String(camp.reason || ''),
      recommendation: String(camp.recommendation || camp.reason || camp.label),
      decision_key: camp.decision_key, is_supplemental: camp.is_supplemental === true, independent_count: independentPostCount(ids, expMap, postMap),
      experience_ids: ids, ranking: rankedExperienceIds(ids, expMap, postMap), ranking_rule_version: 'votes-comments-v2' };
  }).filter((c) => c.ranking.length);
  camps.sort((a, b) => {
    const x = expMap.get(a.ranking[0]), y = expMap.get(b.ranking[0]);
    return compareImportance(importance(x, postMap.get(x.post_id)), importance(y, postMap.get(y.post_id)));
  });
  const { active, ...campSelection } = selectActiveCamps(camps);
  report({ stage: 'generating', label: '正在生成经验 Agent' });
  for (const camp of camps) for (const id of camp.ranking) expMap.get(id).camp_key = camp.stance_key;
  const roles = active.map((camp) => ({ id: camp.stance_key, role_id: `role_${camp.stance_key}`,
    camp_id: camp.camp_id, name: camp.label, avatar: camp.label[0], reason: camp.reason,
    initial_recommendation: camp.recommendation, current_recommendation: camp.recommendation,
    shift_note: null, basis_experience_ids: camp.ranking, context_version: 1 }));
  const sources = experiences.map((exp) => {
    const post = postMap.get(exp.post_id);
    const camp = camps.find((c) => c.stance_key === exp.camp_key);
    return { id: post.post_id, experienceId: exp.experience_id, title: post.title,
      content: post.content, author: post.author, sourceLabel: post.source_label,
      sourceUrl: post.url, contentScope: post.content_scope, likes: post.metrics.upvotes,
      commentCount: post.metrics.comments,
      stance: exp.camp_key || 'ungrouped', stanceLabel: camp?.label || '未归组补充材料',
      recommendation: exp.recommendation, rankingReason: exp.ranking_reason,
      extractionStatus: exp.extraction_status || 'complete',
      background: exp.background, actualChoice: exp.actual_choice, outcome: exp.outcome, reasons: exp.reasons,
      importance: importance(exp, post), rank: camp?.ranking.includes(exp.experience_id) ? camp.ranking.indexOf(exp.experience_id) + 1 : null,
      addedBy: 'zhihu', type: post.content_type };
  });
  return { matched: roles.length > 0, live: true,
    session: { session_id: randomUUID(), question, topic: 'live', context_version: 1,
      schema_version: '2.0.0', user_context: { goal: null, constraints: [], uncertain: [] } },
    posts, experiences, camps: active, roles, sources, campSelection,
    extractionFailures: experiences.filter((e) => e.extraction_status === 'failed').length,
    supplementalCamps: camps.filter((c) => !active.includes(c)), ungroupedExperienceIds: experiences.filter((e) => !used.has(e.experience_id)).map((e) => e.experience_id) };
}
