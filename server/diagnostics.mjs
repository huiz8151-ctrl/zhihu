import { mkdir, appendFile } from 'node:fs/promises';
const directory = new URL('../scratch/diagnostics/', import.meta.url);
export async function saveDiagnostic(sessionId, packet) {
  const id = String(sessionId || 'test').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 90);
  try {
    await mkdir(directory, { recursive: true });
    await appendFile(new URL(`${id}.jsonl`, directory), `${JSON.stringify(packet)}\n`, 'utf8');
    return true;
  } catch (error) {
    console.warn(`审核诊断保存失败：${error.code || 'IO_ERROR'}`);
    return false;
  }
}
