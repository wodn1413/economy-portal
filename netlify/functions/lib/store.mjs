// 저장소 추상화: Netlify 배포 시 Netlify Blobs, 로컬(npm run dev)에서는 JSON 파일.
import { promises as fs } from 'node:fs';
import path from 'node:path';

// 로컬 개발 서버(scripts/dev.mjs)는 LOCAL_DEV=1 을 설정합니다. 그 외(Netlify 배포)는 항상 Netlify Blobs 사용.
const onNetlify = !process.env.LOCAL_DEV;
let blobs = null;
async function blobStore() {
  if (!blobs) {
    const { getStore } = await import('@netlify/blobs');
    blobs = getStore({ name: 'members', consistency: 'strong' });
  }
  return blobs;
}

// Blobs 는 가끔 순간적으로 실패할 수 있어 몇 번 다시 시도한다(가입이 서버 오류로 끊기지 않게).
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function withRetry(fn, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); }
    catch (e) { last = e; if (i < tries - 1) await sleep(120 * (i + 1)); }
  }
  throw last;
}

const localFile = path.resolve(process.env.LOCAL_STORE_FILE || '.data/store.json');
async function readLocal() {
  try { return JSON.parse(await fs.readFile(localFile, 'utf8')); } catch { return {}; }
}
async function writeLocal(data) {
  await fs.mkdir(path.dirname(localFile), { recursive: true });
  await fs.writeFile(localFile, JSON.stringify(data, null, 2));
}

export async function getJSON(key) {
  if (onNetlify) return await withRetry(async () => (await (await blobStore()).get(key, { type: 'json' })) ?? null);
  return (await readLocal())[key] ?? null;
}
export async function setJSON(key, value) {
  if (onNetlify) return await withRetry(async () => (await blobStore()).setJSON(key, value));
  const data = await readLocal(); data[key] = value; await writeLocal(data);
}
export async function del(key) {
  if (onNetlify) return await withRetry(async () => (await blobStore()).delete(key));
  const data = await readLocal(); delete data[key]; await writeLocal(data);
}
export async function listKeys(prefix) {
  if (onNetlify) {
    const { blobs: items } = await withRetry(async () => (await blobStore()).list({ prefix }));
    return items.map(b => b.key);
  }
  return Object.keys(await readLocal()).filter(k => k.startsWith(prefix));
}
