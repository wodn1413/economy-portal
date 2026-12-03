// 날짜별 시장 정리 · 이슈 (네이버 증권 공개 데이터로 자동 작성, 사실만)
// · 지수: 코스피·코스닥 종가/등락, 원/달러 환율
// · 투자자별 매매(억원): 코스피·코스닥 개인/외국인/기관
// · 시가총액 상위 10종목의 그날 종가·등락
// · 그날의 주요 뉴스 제목과, 제목에 많이 나온 키워드로 묶은 이슈
import * as store from './store.mjs';
import { cached, marketHours } from './market.mjs';
import { naverCandles, naverPage } from './naver.mjs';

const UA = { 'user-agent': 'Mozilla/5.0 (compatible; StockInsight/1.0)', accept: '*/*' };
const num = s => Number(String(s ?? '').replace(/[^\d.-]/g, '')) || 0;
const sign = name => /FALL|LOWER/.test(name || '') ? -1 : 1;
async function get(url) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('naver ' + r.status); return r.json(); }
export const kstToday = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const WD = ['일', '월', '화', '수', '목', '금', '토'];
export const labelOf = date => { const d = new Date(date + 'T00:00:00Z'); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${WD[d.getUTCDay()]}요일`; };
export const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && s <= kstToday() && (Date.parse(kstToday()) - Date.parse(s)) <= 31 * 864e5;

async function indexDays(sym) {
  const rows = await get(`https://m.stock.naver.com/api/index/${sym}/price?pageSize=30&page=1`);
  return Object.fromEntries((rows || []).map(x => [x.localTradedAt, { close: num(x.closePrice), change: Math.abs(num(x.compareToPreviousClosePrice)) * sign(x.compareToPreviousPrice?.name), ratio: Math.abs(num(x.fluctuationsRatio)) * sign(x.compareToPreviousPrice?.name), high: num(x.highPrice), low: num(x.lowPrice) }]));
}
async function fxDays() {
  const d = await get('https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=FX_USDKRW&page=1&pageSize=30');
  return Object.fromEntries((d.result || []).map(x => [x.localTradedAt, { close: num(x.closePrice), change: Math.abs(num(x.fluctuations)) * sign(x.fluctuationsType?.name), ratio: Math.abs(num(x.fluctuationsRatio)) * sign(x.fluctuationsType?.name) }]));
}
// 10분 캐시: 최근 30거래일 지수·환율
const marketDays = () => cached('daily:market-days', 10 * 60e3, 60 * 60e3, async () => {
  const [kospi, kosdaq, fx] = await Promise.all([indexDays('KOSPI'), indexDays('KOSDAQ'), fxDays().catch(() => ({}))]);
  return { kospi, kosdaq, fx };
});

async function flows(sym, date) {
  const x = await get(`https://m.stock.naver.com/api/index/${sym}/trend?bizdate=${date.replace(/-/g, '')}`).catch(() => null);
  if (!x || x.bizdate !== date.replace(/-/g, '')) return null;
  return { personal: num(x.personalValue), foreign: num(x.foreignValue), institution: num(x.institutionalValue) }; // 억원
}

// 주요 뉴스 목록은 최신순 페이지. 원하는 날짜가 시작되는 페이지를 이분 탐색으로 찾고 그 뒤 몇 페이지를 읽음
const newsPage = p => get(`https://m.stock.naver.com/api/news/list?category=mainnews&page=${p}&pageSize=20`).then(a => Array.isArray(a) ? a : []).catch(() => []);
async function newsOfDay(date) {
  const ymd = date.replace(/-/g, ''), memo = {};
  const page = async p => (memo[p] ??= await newsPage(p));
  let lo = 1, hi = 160;
  while (lo < hi) { const mid = (lo + hi) >> 1, a = await page(mid); if (!a.length || a.at(-1).dt.slice(0, 8) <= ymd) hi = mid; else lo = mid + 1; }
  const items = [];
  for (let p = lo; p < lo + 16; p += 4) {
    const batch = await Promise.all([p, p + 1, p + 2, p + 3].map(page));
    for (const a of batch) for (const i of a) if (i.dt?.slice(0, 8) === ymd) items.push(i);
    if (batch.some(a => !a.length || a.at(-1).dt.slice(0, 8) < ymd)) break;
  }
  const seen = new Set();
  return items.filter(i => i.oid && i.aid && i.tit && !seen.has(i.aid) && seen.add(i.aid)).map(i => ({
    title: i.tit, press: i.ohnm || '', time: `${i.dt.slice(8, 10)}:${i.dt.slice(10, 12)}`, link: `https://n.news.naver.com/mnews/article/${i.oid}/${i.aid}` }))
    .sort((a, b) => b.time.localeCompare(a.time));
}
// 제목에 자주 나온 낱말로 그날의 이슈 묶기 (조사 떼고 셈)
const STOP = new Set('속보 종합 단독 오늘 이번 지난 올해 내년 전망 기자 관련 대해 위해 이후 상승 하락 마감 출발 개장 장중 오전 오후 한국 국내 시장 증시 투자 투자자 주가 주식 기업 이유 가능 확대 추진 발표 예상 기록 최대 최고 최저 사상 처음 정부 지원 우리 이제 다시 이상 이하 만에 vs 등 것 수 더 왜 뭐 신규 사업 공개 강화 돌파 하루 연속 영향 우려 기대 효과 시대 결국 경제'.split(' '));
const JOSA = /(으로|에서|에게|까지|부터|보다|처럼|이라|라는|하는|했다|한다|하고|하며|으며|에도|에는|이나|과의|와의|은|는|이|가|을|를|의|에|도|로|와|과|만|급|株|發|式)$/;
function keywords(items) {
  const count = new Map();
  for (const it of items) {
    const words = new Set((it.title.replace(/\[[^\]]*\]/g, ' ').match(/[가-힣A-Za-z0-9]{2,}/g) || []).map(w => { let x = w; for (let k = 0; k < 2 && x.length > 2 && JOSA.test(x); k++) x = x.replace(JOSA, ''); return x; }).filter(w => w.length >= 2 && !STOP.has(w) && !/^\d+$/.test(w)));
    for (const w of words) { const c = count.get(w) || { word: w, n: 0, items: [] }; c.n++; if (c.items.length < 4) c.items.push(it); count.set(w, c); }
  }
  return [...count.values()].filter(c => c.n >= 3).sort((a, b) => b.n - a.n).slice(0, 8);
}
// 시가총액 상위 10종목(코스피, ETF 제외)의 그날 종가·등락
async function bigCaps(date) {
  const top = (await cached('daily:top10', 6 * 36e5, 6 * 36e5, async () => (await naverPage('KOSPI', 1, 20)).items.filter(x => x.type === '주식').slice(0, 10).map(x => ({ code: x.code, name: x.name }))));
  const rows = await Promise.all(top.map(async s => {
    const c = await naverCandles(s.code, 40).catch(() => null); if (!c) return null;
    const i = c.findIndex(x => x.t === date); if (i < 1) return null;
    return { ...s, close: c[i].c, ratio: Math.round((c[i].c / c[i - 1].c - 1) * 1e4) / 100, volume: c[i].v };
  }));
  return rows.filter(Boolean);
}

async function buildDay(date) {
  const m = await marketDays(), trading = Boolean(m.kospi[date]);
  const [fk, fq, news, caps] = await Promise.all([trading ? flows('KOSPI', date) : null, trading ? flows('KOSDAQ', date) : null, newsOfDay(date), trading ? bigCaps(date).catch(() => []) : []]);
  return { date, label: labelOf(date), trading, kospi: m.kospi[date] || null, kosdaq: m.kosdaq[date] || null, fx: m.fx[date] || null,
    flows: fk || fq ? { kospi: fk, kosdaq: fq } : null, caps, keywords: keywords(news), news: news.slice(0, 40), newsCount: news.length, builtAt: new Date().toISOString() };
}
// 지난 날짜는 한 번 만든 뒤 고정(final), 오늘은 장중 10분·장후 30분마다 새로 만듦
export async function getDay(date, force = false) {
  const key = 'daily:day:' + date, hit = force ? null : await store.getJSON(key).catch(() => null), today = kstToday();
  if (hit && (hit.final || Date.now() - Date.parse(hit.builtAt) < (marketHours() ? 10 : 30) * 60e3)) return hit;
  try { const v = await buildDay(date); v.final = date < today && (Date.parse(v.builtAt) > Date.parse(date + 'T18:00:00+09:00')); await store.setJSON(key, v).catch(() => {}); return v; }
  catch (e) { if (hit) return { ...hit, stale: true }; throw e; }
}
// 최근 14일 목록 (지수 등락만, 가벼움)
export async function listDays(n = 14) {
  const m = await marketDays(), today = kstToday(), out = [];
  for (let i = 0; i < n; i++) { const date = new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10);
    out.push({ date, label: labelOf(date), trading: Boolean(m.kospi[date]), kospi: m.kospi[date]?.ratio ?? null, kosdaq: m.kosdaq[date]?.ratio ?? null }); }
  return out;
}
