// GET /.netlify/functions/market-quotes → 상단 티커용 코스피·코스닥·관심종목·환율
import { getMarket } from './lib/market.mjs';
export default async function handler() {
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' };
  try { return new Response(JSON.stringify(await getMarket()), { headers: h }); }
  catch (e) { console.error('[market-quotes]', e); return new Response(JSON.stringify({ error: '시세를 불러오지 못했습니다.' }), { status: 502, headers: h }); }
}
export const config = { path: '/.netlify/functions/market-quotes' };
