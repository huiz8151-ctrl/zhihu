import { generateJson } from './deepseek.mjs';
const instruction = `逐篇提取知乎经验，只能依据提供的文字，未提及的标量为null、数组为空。
返回 {recommendation,background,actual_choice,outcome,reasons:[],evidence_refs:[{field,quote}],scores:{relevance,completeness,evidence},ranking_reason}。
recommendation 是作者针对当前问题的最终建议，保留条件；没有明确建议为null。实际选择不等同于最终建议。
quote 必须是材料中的连续原文。scores每项0至100；相关性优先，经历完整度其次，实际结果证据其次；说明排序理由。
不编造作者经历，不根据标题补正文。摘要和部分文字只能支持其明确表述。`;
export async function extractPosts(items, question, report = () => {}, generate = generateJson) {
  const experiences = new Array(items.length);
  let next = 0, completed = 0;
  const extract = async (post) => {
      if (!post.content.trim()) return null;
      let result;
      try {
        result = await generate(instruction, { question, content_scope: post.content_scope, content: post.content }, 1500);
        if (!result || typeof result !== 'object' || Array.isArray(result)) {
          throw Object.assign(new Error('提取结果格式无效'), { code: 'MODEL_JSON_INVALID' });
        }
      } catch (error) {
        if (error.code !== 'MODEL_JSON_INVALID' && !['TimeoutError', 'AbortError'].includes(error.name)) throw error;
        return { experience_id: `exp_${post.post_id}`, post_id: post.post_id,
          recommendation: null, background: null, actual_choice: null, outcome: null, reasons: [], evidence_refs: [],
          scores: { relevance: 0, completeness: 0, evidence: 0 },
          extraction_status: 'failed', extraction_error: error.code || error.name,
          ranking_reason: '自动提取未完成，原文已保留，暂不作为阵营依据。' };
      }
      const refs = (Array.isArray(result.evidence_refs) ? result.evidence_refs : [])
        .filter((r) => typeof r.quote === 'string' && r.quote.trim() && post.content.includes(r.quote));
      const score = (key) => Math.max(0, Math.min(100, Number(result.scores?.[key]) || 0));
      return { experience_id: `exp_${post.post_id}`, post_id: post.post_id,
        recommendation: refs.some((r) => r.field === 'recommendation') ? result.recommendation || null : null,
        background: result.background || null, actual_choice: result.actual_choice || null,
        outcome: result.outcome || null, reasons: Array.isArray(result.reasons) ? result.reasons : [],
        evidence_refs: refs, scores: { relevance: score('relevance'), completeness: score('completeness'), evidence: score('evidence') },
        ranking_reason: String(result.ranking_reason || '') };
  };
  await Promise.all(Array.from({ length: Math.min(8, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      experiences[index] = await extract(items[index]);
      completed++;
      report({ stage: 'extracting', label: '经验提取', completed, total: items.length });
    }
  }));
  return experiences.filter(Boolean);
}
export async function groupExperiences(experiences, question) {
  if (!experiences.some((e) => e.recommendation)) return [];
  const result = await generateJson(`按作者对当前问题的最终推荐选项分组，措辞、理由、过程不同不能拆组。相同推荐选项必须合并，保留各条建议条件。
归组粒度必须匹配原问题。对于“如何入门/学习/转行”这类开放问题，比较原文支持的主要起步行动或学习路线，不把每篇文章的完整步骤、具体工具、成果形式或细分岗位当成独立选项。共享主要行动即可归组，不要求全部细节逐项相同；例如用实际成果补能力可包含复盘旧项目、拆解已有产品、做场景作品，具体做法与前提留在经验里。但若用户正在比较这些具体做法，它们就是不同选项，不能合并。不能仅因都以转行为目标就合成一个阵营，也不能把条件不同且行动相反的建议合并。
先考研再考公与先考研后考公是同一建议。家庭支持不是选项，不得作为阵营。二选一问题通常只有两种有倾向的建议；没有倾向的保留为补充。
生成前在本次请求内复核：同一最终行动的近义表述、条件和实施步骤合为一组，角色名称直接表达推荐选项，不能用理由命名。
无明确建议的材料不强制归组。不得为凑数捏造阵营。保留全部真实不同建议，此处不截断。
返回 {camps:[{decision_key,label,reason,recommendation,is_supplemental,experience_ids:[]}]}。decision_key为统一推荐选项。label为简短中文角色名，reason为简短主张。
只罗列条件分支、让用户自己决定且没有推荐倾向的组，is_supplemental=true，不能包装成独立立场。
只能使用输入中的experience_id，每篇最多归一个阵营。`, {
    question, experiences: experiences.filter((e) => e.recommendation).map((e) => ({ experience_id: e.experience_id, recommendation: e.recommendation }))
  });
  return Array.isArray(result.camps) ? result.camps : [];
}
