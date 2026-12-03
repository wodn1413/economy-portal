// 미국은 현재: 미국 지수·금리·달러·유가·빅테크 시세와 미국 관련 뉴스 (네이버 증권 공개 자료, 5분 캐시)
import { cached } from './lib/market.mjs';
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; StockInsight/1.0)', accept: '*/*' };
const num = s => Number(String(s ?? '').replace(/[^\d.-]/g, '')) || 0;
const sg = name => /FALL|LOWER/.test(name || '') ? -1 : 1;
async function get(url) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('naver ' + r.status); return r.json(); }
const INDEX = ['.INX', '.IXIC', '.DJI', '.SOX', '.VIX'];
const KO = { '.INX': 'S&P 500 지수', '.IXIC': '나스닥 종합지수', '.DJI': '다우존스 지수', '.SOX': '필라델피아 반도체 지수', '.VIX': '변동성 지수(공포 지수)', 'NVDA.O': '엔비디아', 'AAPL.O': '애플', 'MSFT.O': '마이크로소프트', 'GOOGL.O': '알파벳(구글)', 'AMZN.O': '아마존', 'META.O': '메타', 'TSLA.O': '테슬라', 'AVGO.O': '브로드컴' };
const STOCKS = ['NVDA.O', 'AAPL.O', 'MSFT.O', 'GOOGL.O', 'AMZN.O', 'META.O', 'TSLA.O', 'AVGO.O'];
const MI = [['bond', 'US10YT=RR', '미국 국채 10년 금리'], ['exchange', '.DXY', '달러인덱스'], ['energy', 'CLcv1', '국제유가(서부텍사스유)'], ['exchange', 'FX_USDKRW', '원/달러 환율']];
// 금리 구조(미국 2년·10년, 한국 3년·10년)
const RATES = [['US2YT=RR', '미국 국채 2년'], ['US10YT=RR', '미국 국채 10년'], ['KR3YT=RR', '한국 국채 3년'], ['KR10YT=RR', '한국 국채 10년']];
const US_NEWS = /미국|뉴욕|美|연준|Fed|FOMC|파월|나스닥|S&P|다우|월가|트럼프|엔비디아|애플|테슬라|빅테크|미 국채|달러|백악관|관세/;
const item = x => ({ code: x.reutersCode, name: KO[x.reutersCode] || x.indexName || x.stockName, price: num(x.closePrice), change: Math.abs(num(x.compareToPreviousClosePrice)) * sg(x.compareToPreviousPrice?.name), ratio: Math.abs(num(x.fluctuationsRatio)) * sg(x.compareToPreviousPrice?.name), at: x.localTradedAt, status: x.marketStatus });
async function build() {
  const [idx, st, mi, rt, news] = await Promise.all([
    get(`https://polling.finance.naver.com/api/realtime/worldstock/index/${INDEX.join(',')}`).then(d => (d.datas || []).map(item)),
    get(`https://polling.finance.naver.com/api/realtime/worldstock/stock/${STOCKS.join(',')}`).then(d => (d.datas || []).map(item)).catch(() => []),
    Promise.all(MI.map(([c, code, name]) => get(`https://m.stock.naver.com/front-api/marketIndex/productDetail?category=${c}&reutersCode=${encodeURIComponent(code)}`).then(d => { const r = d.result; return r ? { name, price: num(r.closePrice), change: Math.abs(num(r.fluctuations)) * sg(r.fluctuationsType?.name), ratio: Math.abs(num(r.fluctuationsRatio)) * sg(r.fluctuationsType?.name), at: r.localTradedAt } : null; }).catch(() => null))),
    Promise.all(RATES.map(([code, name]) => get(`https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=${encodeURIComponent(code)}`).then(d => { const r = d.result; return r ? { code, name, price: num(r.closePrice), change: Math.abs(num(r.fluctuations)) * sg(r.fluctuationsType?.name), at: r.localTradedAt } : null; }).catch(() => null))),
    Promise.all([['mainnews', 1], ['mainnews', 2], ['mainnews', 3], ['flashnews', 1], ['flashnews', 2]].map(([c, p]) => get(`https://m.stock.naver.com/api/news/list?category=${c}&page=${p}&pageSize=20`).catch(() => [])))
  ]);
  const seen = new Set();
  const usNews = news.flat().filter(i => i?.tit && i.oid && i.aid && US_NEWS.test(i.tit) && !seen.has(i.aid) && seen.add(i.aid))
    .sort((a, b) => b.dt.localeCompare(a.dt)).slice(0, 12)
    .map(i => ({ title: i.tit, press: i.ohnm || '', when: `${+i.dt.slice(4, 6)}/${+i.dt.slice(6, 8)} ${i.dt.slice(8, 10)}:${i.dt.slice(10, 12)}`, link: `https://n.news.naver.com/mnews/article/${i.oid}/${i.aid}` }));
  if (!idx.length) throw new Error('no us index');
  const R = Object.fromEntries(rt.filter(Boolean).map(x => [x.code, x]));
  const spread = (a, b) => R[a] && R[b] ? Math.round((R[a].price - R[b].price) * 1000) / 1000 : null;
  const rates = { list: rt.filter(Boolean), us10_2: spread('US10YT=RR', 'US2YT=RR'), kr10_3: spread('KR10YT=RR', 'KR3YT=RR'), kr_us10: spread('KR10YT=RR', 'US10YT=RR') };
  return { checkedAt: new Date().toISOString(), indices: idx, stocks: st, macro: mi.filter(Boolean), rates, news: usNews };
}
export default async function handler() {
  const h = { 'content-type': 'application/json; charset=utf-8' };
  try { return new Response(JSON.stringify(await cached('us:market:v4', 5 * 60e3, 5 * 60e3, build)), { headers: { ...h, 'cache-control': 'public, max-age=120' } }); }
  catch (e) { console.error('[us-market]', e.message); return new Response(JSON.stringify({ error: '미국 시장 자료를 불러오지 못했어요.' }), { status: 502, headers: h }); }
}
export const config = { path: '/.netlify/functions/us-market' };
