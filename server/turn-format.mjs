import { generateJson } from './deepseek.mjs';
import { formatIssues } from './audit-policy.mjs';
export async function prepareFormat(draft, config) {
  if (draft.speak === false) return draft;
  const bubbles = Array.isArray(draft.bubbles) ? draft.bubbles.map(String) : [];
  if (!formatIssues(bubbles, config).length) return { ...draft, bubbles };
  const result = await generateJson(`只整理已有发言的气泡，返回{bubbles:[]}。最多${config.maxTurnBubbles}条、每条${config.maxBubbleChars}字、总计${config.maxTurnChars}字。删除次要观点；保留主要建议、事实、单位及必要条件。不得新增业务阈值或改变含义，不机械截断句子。后续仍有独立内容审核。`, { bubbles }, 700);
  return { ...draft, bubbles: Array.isArray(result.bubbles) ? result.bubbles.map(String) : [] };
}
