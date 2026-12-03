// GET /.netlify/functions/stock-list?market=KOSPI&page=1 → 시가총액 순 100개
// GET /.netlify/functions/stock-list?index=1            → 검색용 전체 종목 [[code,name,market,type]]
import { getIndex, getPage } from './lib/market.mjs';
export default async function handler(req) {
  const q = new URL(req.url).searchParams;
  const json = (body, status = 200, age = 60) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${age}` } });
  try {
    if (q.get('index')) return json(await getIndex(), 200, 6 * 3600);
    const market = q.get('market') === 'KOSDAQ' ? 'KOSDAQ' : 'KOSPI', page = Math.max(1, Math.min(60, Number(q.get('page')) || 1));
    return json(await getPage(market, page));
  } catch (e) { console.error('[stock-list]', e); return json({ error: '종목 목록을 불러오지 못했습니다.' }, 502, 0); }
}
export const config = { path: '/.netlify/functions/stock-list' };
