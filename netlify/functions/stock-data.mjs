// GET /.netlify/functions/stock-data?code=005930 → { code, name, source, asOf, candles[], investors[] }
import { getStock, validCode } from './lib/market.mjs';
export default async function handler(req) {
  const code = new URL(req.url).searchParams.get('code') || '005930';
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'netlify-cdn-cache-control': 'public, durable, s-maxage=60, stale-while-revalidate=120' };
  if (!validCode(code)) return new Response(JSON.stringify({ error: '종목 번호가 올바르지 않습니다.' }), { status: 400, headers: h });
  try { return new Response(JSON.stringify(await getStock(code)), { headers: h }); }
  catch (e) {
    const nh = { ...h, 'cache-control': 'no-store', 'netlify-cdn-cache-control': 'no-store' };
    if (e.notFound) return new Response(JSON.stringify({ error: '종목을 찾을 수 없어요. 종목 번호를 다시 확인해 주세요.' }), { status: 404, headers: nh });
    console.error('[stock-data]', e.message); return new Response(JSON.stringify({ error: '시세를 잠시 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.' }), { status: 502, headers: nh }); }
}
export const config = { path: '/.netlify/functions/stock-data' };
