// 평일 16:40 KST(07:40 UTC)에 관심 종목 일봉·수급을 받아 저장. (Netlify Scheduled Function)
import { refreshAll } from './lib/market.mjs';
import { kisConfigured } from './lib/kis.mjs';
export default async function handler() {
  if (!kisConfigured()) { console.log('[stock-refresh] KIS 키가 없어 건너뜀'); return new Response('skip'); }
  const results = await refreshAll(); console.log('[stock-refresh]', JSON.stringify(results));
  return new Response(JSON.stringify(results));
}
export const config = { schedule: '40 7 * * 1-5' };
