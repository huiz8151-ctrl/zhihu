import { readFile } from 'node:fs/promises';
const file = new URL('../.env', import.meta.url);
try {
  for (const line of (await readFile(file, 'utf8')).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].trim();
  }
} catch (error) { if (error.code !== 'ENOENT') throw error; }
// 统一使用用户自己的 OpenAI 兼容接口配置；保留 DEEPSEEK_* 作为旧配置的兼容回退。
export const apiKey = process.env.OPENAI_API_KEY || process.env.DEEPSEEK_API_KEY || '';
export const model = process.env.OPENAI_MODEL || process.env.DEEPSEEK_MODEL || 'gpt-4o-mini';
export const baseUrl = (process.env.OPENAI_BASE_URL || process.env.DEEPSEEK_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
export const port = Number(process.env.PORT || 4173);
