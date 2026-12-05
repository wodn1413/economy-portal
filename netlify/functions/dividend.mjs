// 대표 고배당 종목의 배당수익률·주당배당금 (네이버 증권 공개 데이터).
// 배당 '날짜(배당락일 등)'는 공시 기준이라 페이지에 운영자 정리로 표기하고, 여기선 수익률·배당금만 제공.
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; StockInsight/1.0)', accept: '*/*' };
const DEFAULT = [
  ['105560', 'KB금융'], ['055550', '신한지주'], ['086790', '하나금융지주'], ['316140', '우리금융지주'],
  ['024110', '기업은행'], ['138040', '메리츠금융지주'], ['017670', 'SK텔레콤'], ['030200', 'KT'],
  ['033780', 'KT&G'], ['032830', '삼성생명'], ['000810', '삼성화재'], ['015760', '한국전력'],
  ['005930', '삼성전자'], ['005380', '현대차'], ['000270', '기아'], ['005490', 'POSCO홀딩스']
];
const pctNum = s => Number(String(s || '').replace(/[^\d.]/g, '')) || 0;
async function one(code, fallbackName) {
  try {
    const r = await fetch(`https://m.stock.naver.com/api/stock/${code}/integration`, { headers: UA, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const d = await r.json();
    const t = Object.fromEntries((d.totalInfos || []).map(e => [e.code, e.value]));
    const yieldNum = pctNum(t.dividendYieldRatio);
    if (!(yieldNum > 0)) return null; // 배당 없거나 N/A 종목은 제외
    return { code, name: d.stockName || fallbackName, yield: t.dividendYieldRatio, yieldNum, dps: t.dividend || '', price: t.lastClosePrice || '' };
  } catch { return null; }
}
export default async function handler() {
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600', 'netlify-cdn-cache-control': 'public, durable, s-maxage=600, stale-while-revalidate=1200' };
  try {
    const rows = (await Promise.all(DEFAULT.map(([c, n]) => one(c, n)))).filter(Boolean).sort((a, b) => b.yieldNum - a.yieldNum);
    if (!rows.length) throw new Error('empty');
    return new Response(JSON.stringify({ asOf: new Date().toISOString(), items: rows }), { headers: h });
  } catch {
    return new Response(JSON.stringify({ error: '배당 정보를 잠시 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.' }), { status: 502, headers: { ...h, 'cache-control': 'no-store', 'netlify-cdn-cache-control': 'no-store' } });
  }
}
export const config = { path: '/.netlify/functions/dividend' };
