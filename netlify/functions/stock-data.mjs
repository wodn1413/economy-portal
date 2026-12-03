// GET /.netlify/functions/stock-data?code=005930 → { code, name, source, asOf, candles[], investors[] }
import { getStock, WATCHLIST } from './lib/market.mjs';
export default async function handler(req) {
  const code = new URL(req.url).searchParams.get('code') || '005930';
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' };
  if (!WATCHLIST.some(w => w.code === code)) return new Response(JSON.stringify({ error: '지원하지 않는 종목입니다.', watchlist: WATCHLIST }), { status: 400, headers: h });
  try { return new Response(JSON.stringify(await getStock(code)), { headers: h }); }
  catch (e) { console.error('[stock-data]', e); return new Response(JSON.stringify({ error: '시세를 불러오지 못했습니다.' }), { status: 502, headers: h }); }
}
export const config = { path: '/.netlify/functions/stock-data' };
