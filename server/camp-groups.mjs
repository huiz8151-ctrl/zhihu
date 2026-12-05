import { generateJson } from './deepseek.mjs';
export function canonicalConclusion(text = '') {
  return String(text).normalize('NFKC').replace(/[\s，。、“”‘’：:；;！？!?]/g, '')
    .replace(/优先选择|优先考虑|优先|先选/g, '先').replace(/然后再|然后|之后再|之后|以后|后再|再|后/g, '再');
}
export function mergeEquivalentCamps(camps) {
  const groups = new Map();
  for (const camp of camps) {
    const key = canonicalConclusion(camp.decision_key || camp.recommendation || camp.label);
    if (!key) continue;
    const existing = groups.get(key);
    if (existing) existing.experience_ids = [...new Set([...existing.experience_ids, ...(camp.experience_ids || [])])];
    else groups.set(key, { ...camp, decision_key: key, experience_ids: [...new Set(camp.experience_ids || [])] });
  }
  return [...groups.values()];
}
export async function consolidateCamps(camps, experiences, question, generate = generateJson) {
  if (camps.length < 2) return camps;
  const prompt = `复核建议阵营。按对用户当前选择题的最终推荐选项合并，扩大同阵营覆盖面。
先按原问题确定比较粒度。开放式“如何学习/入门/转行”问题，归并原文支持的主要起步行动或学习路线，不要求完整方案、工具、岗位、成果形式逐项一致。共享主要行动而具体做法不同可以合并，细节和适用前提保留在各条经验。例如通过实际成果补能力，可包含复盘旧项目、拆解已有产品、做场景作品；但用户明确比较这些具体做法时不可合并。不得只因最终都要转行而全部合并，不得为了凑人数强并相反行动或无关建议。检查原有组名是否只是细节差异导致的碎片。
同一选择的措辞、理由、实施步骤、先后过程或附带条件不同，不能另设角色。先考研再考公与先考研后考公必须合并。
家庭支持、经济压力、岗位数量是理由或条件，不是独立阵营。不同最终推荐选项才拆组，不为凑角色数拆组。
对当前问题的建议没有明确倾向，放入补充组，不猜立场。保留条件原意到各经验中。
输出 {groups:[{decision_key,label,reason,recommendation,is_supplemental,source_groups:[]}]}，source_groups只填输入的group_id。
无明确推荐倾向、只列条件让用户自己选择的组，is_supplemental=true；不要生成“家庭支持导向”等理由角色。
每个group_id必须恰好使用一次。只决定哪些组需要合并，不改写或重新分配材料ID。`;
  const input = { question,
    camps: camps.map(({ experience_ids, ...camp }, i) => ({ ...camp, group_id: `g${i}`, count: experience_ids.length,
      recommendations: experiences.filter(e => experience_ids.includes(e.experience_id)).map(e => e.recommendation) })) };
  const expected = camps.map((_, i) => `g${i}`);
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await generate(prompt, input, 2400);
    const groups = Array.isArray(result.groups) ? result.groups : [];
    const actual = groups.flatMap((c) => Array.isArray(c.source_groups) ? c.source_groups : []);
    if (groups.length && groups.every((c) => c.source_groups?.length && c.recommendation)
      && actual.length === new Set(actual).size && expected.every((id) => actual.includes(id))
      && actual.every((id) => expected.includes(id))) {
      return mergeEquivalentCamps(groups.map((group) => ({ ...group,
        experience_ids: group.source_groups.flatMap((id) => camps[Number(id.slice(1))].experience_ids) })));
    }
    input.correction = { required_group_ids: expected,
      message: '上次分组遗漏、重复或使用了未知组。请重新覆盖全部组，每个恰好一次。' };
  }
  // 二次归并不能让已完成的提取结果丢失；保留上一步分组再做确定性合并。
  return mergeEquivalentCamps(camps);
}
