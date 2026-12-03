// GET /.netlify/functions/stock-data?code=005930 → { code, name, source, asOf, candles[], investors[] }
import { getStock, validCode } from './lib/market.mjs';
export default async function handler(req) {
  const code = new URL(req.url).searchParams.get('code') || '005930';
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' };
  if (!validCode(code)) return new Response(JSON.stringify({ error: '종목 번호가 올바르지 않습니다.' }), { status: 400, headers: h });
  try { return new Response(JSON.stringify(await getStock(code)), { headers: h }); }
  catch (e) { console.error('[stock-data]', e); return new Response(JSON.stringify({ error: '시세를 불러오지 못했습니다.' }), { status: 502, headers: h }); }
}
export const config = { path: '/.netlify/functions/stock-data' };
