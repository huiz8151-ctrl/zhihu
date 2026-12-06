import { generateJson } from './deepseek.mjs';
import { createCouncil, normalizePosts } from './council.mjs';
import { extractPosts } from './extraction.mjs';
import { limitTasks } from './task-pool.mjs';
import { port } from './config.mjs';
export function materialKey(item) {
  const url = String(item.sourceUrl || '').split(/[?#]/)[0];
  return item.type === 'comment' ? `comment:${url}:${item.content.trim()}` : `${item.type}:${url}`;
}
function queriesFrom(value, searched, limit) {
  return [...new Set((Array.isArray(value?.queries) ? value.queries : [])
    .filter((q) => typeof q === 'string' && q.trim()).map((q) => q.trim().slice(0, 100)))]
    .filter((q) => !searched.has(q)).slice(0, limit);
}
export async function retrieveCouncil(question, getEvidence, report = () => {}) {
  const pool = new Map(), searched = new Set(), warnings = [];
  const schedule = limitTasks(8);
  let completed = 0;
  const progress = (stage, extra = {}) => report({ stage,
    label: { extracting: '经验提取', supplementing: '定向补搜', generating: '阵营生成' }[stage],
    completed, total: pool.size, ...extra });
  const add = (items) => {
    const fresh = [];
    for (const item of items) {
      const key = materialKey(item);
      if (!pool.has(key) && pool.size < 80) { pool.set(key, item); fresh.push(item); }
    }
    return fresh;
  };
  const search = async (query) => {
    searched.add(query);
    const url = new URL(`http://127.0.0.1:${port}/api/zhihu/evidence`);
    url.searchParams.set('query', query); url.searchParams.set('count', '10');
    try { return (await getEvidence(url)).items; }
    catch (error) {
      warnings.push({ code: error.code || 'SEARCH_FAILED', message: error.message });
      return [];
    }
  };
  const analyze = (items, stage) => extractPosts(normalizePosts(items), question, () => {
    completed++; progress(stage);
  }, (...args) => schedule(() => generateJson(...args)));
  progress('extracting');
  const planning = generateJson(`为知乎经验检索补充一个不同角度的检索词，覆盖用户选择的另一方向，不预设结论。
返回{queries:[一个检索词]}，不超过100字，不重复原问题。`, { question }, 350).catch(() => ({ queries: [] }));
  const searchAndAnalyze = async (query) => analyze(add(await search(query)), 'extracting');
  const initial = await Promise.all([searchAndAnalyze(question), planning.then((plan) =>
    Promise.all(queriesFrom(plan, searched, 1).map(searchAndAnalyze)))]);
  let experiences = [...initial[0], ...initial[1].flat()];
  if (!pool.size && warnings.length) throw Object.assign(new Error(warnings[0].message), warnings[0]);
  // 只核对材料覆盖缺口，不在这里构造角色或完整阵营。
  const coverage = await generateJson(`核对知乎经验是否覆盖用户的主要选择方向，只做补搜规划，不生成阵营或角色。
依据作者最终建议识别同一行动的不同说法。相同最终选择的条件、理由、步骤不同不能拆开计数。
每方向目标5篇独立帖子；评论不计，重复URL只算一篇。无明确建议不计数。
已覆盖主要方向且均达到目标时返回{queries:[]}。否则返回{queries:[最多两个有针对性的检索词]}。
优先补充有实质依据的主要方向和缺失的对立方向，不为零散小众观点反复补搜。不要复用searched。`, {
    question, searched: [...searched], experiences: experiences.filter((e) => e.recommendation).map((e) => {
      const item = [...pool.values()].find((p) => p.id === e.post_id);
      return { recommendation: e.recommendation, url: item?.sourceUrl?.split(/[?#]/)[0], type: item?.type };
    })
  }, 700);
  const supplements = queriesFrom(coverage, searched, 2);
  if (supplements.length) {
    progress('supplementing');
    const results = await Promise.all(supplements.map(search));
    const fresh = add(results.flat());
    experiences.push(...await analyze(fresh, 'supplementing'));
  }
  progress('generating');
  const council = await createCouncil(question, [...pool.values()], {
    experiences, report: () => {}
  });
  council.searchMeta = { searches: searched.size, materialCount: pool.size, targetPerCamp: 5,
    minPerCamp: council.campSelection.minIndependentCount, preferredMinPerCamp: 3,
    maxRankedPerCamp: 10, warning: warnings[0] || null };
  progress('generating');
  return council;
}
