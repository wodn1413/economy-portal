// 평일 16:40 KST(07:40 UTC): 검색용 전체 종목 목록 갱신 + (KIS 키가 있으면) 관심 종목 일봉·수급 저장
import { refreshAll, refreshIndex } from './lib/market.mjs';
import { kisConfigured } from './lib/kis.mjs';
export default async function handler() {
  const out = {};
  try { out.index = await refreshIndex(); } catch (e) { out.index = 'error: ' + e.message; }
  if (kisConfigured()) out.kis = await refreshAll();
  console.log('[stock-refresh]', JSON.stringify(out));
  return new Response(JSON.stringify(out));
}
export const config = { schedule: '40 7 * * 1-5' };
