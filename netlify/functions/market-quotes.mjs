// GET /.netlify/functions/market-quotes → 상단 지수 줄 (코스피·코스닥·대형주·환율)
// GET ?codes=005930,000660 → 내 관심 종목 시세 (최대 12개)
import { getMarket, getQuotes, validCode } from './lib/market.mjs';
export default async function handler(req) {
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'netlify-cdn-cache-control': 'public, durable, s-maxage=60, stale-while-revalidate=120' };
  try {
    const raw = new URL(req.url).searchParams.get('codes');
    if (raw !== null) {
      const codes = [...new Set(raw.split(',').map(s => s.trim().toUpperCase()))].filter(validCode).slice(0, 12);
      if (!codes.length) return new Response(JSON.stringify({ error: '종목 번호가 올바르지 않아요.' }), { status: 400, headers: h });
      return new Response(JSON.stringify(await getQuotes(codes.sort())), { headers: h });
    }
    return new Response(JSON.stringify(await getMarket()), { headers: h });
  } catch (e) { console.error('[market-quotes]', e); return new Response(JSON.stringify({ error: '시세를 불러오지 못했습니다.' }), { status: 502, headers: h }); }
}
export const config = { path: '/.netlify/functions/market-quotes' };
