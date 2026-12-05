import { readFile } from 'node:fs/promises';
const file = new URL('../.env', import.meta.url);
try {
  for (const line of (await readFile(file, 'utf8')).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].trim();
  }
} catch (error) { if (error.code !== 'ENOENT') throw error; }
export const model = process.env.DEEPSEEK_MODEL || 'deepseek-flash';
export const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
