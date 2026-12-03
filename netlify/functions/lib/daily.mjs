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

// 시장 체력: 지수 추세(20일 평균 대비·5/20일 등락·20일 변동성) — 최근 30거래일 자료로 계산
function trendOf(series, date) {
  const ds = Object.keys(series).filter(d => d <= date).sort(); const c = ds.map(d => series[d].close), n = c.length; if (n < 21) return null;
  const ma = k => c.slice(-k).reduce((s, x) => s + x, 0) / k, last = c[n - 1], rets = c.slice(-21).map((x, i, a) => i ? Math.log(x / a[i - 1]) : null).slice(1);
  const mean = rets.reduce((s, x) => s + x, 0) / rets.length, sd = Math.sqrt(rets.reduce((s, x) => s + (x - mean) ** 2, 0) / (rets.length - 1));
  const r2 = v => Math.round(v * 100) / 100, h = series[date];
  return { ma20: r2(ma(20)), vsMa20: r2((last / ma(20) - 1) * 100), ch5: r2((last / c[n - 6] - 1) * 100), ch20: r2((last / c[n - 21] - 1) * 100),
    vol20: r2(sd * Math.sqrt(252) * 100), range: h?.high && n > 1 ? r2((h.high - h.low) / c[n - 2] * 100) : null };
}
// 그날까지 5거래일 투자자별 누적 순매수(억원)
async function flows5(sym, date, m) {
  const ds = Object.keys(m.kospi).filter(d => d <= date).sort().slice(-5); if (ds.length < 5) return null;
  const xs = await Promise.all(ds.map(d => flows(sym, d))); if (xs.some(x => !x)) return null;
  return ['personal', 'foreign', 'institution'].reduce((o, k) => (o[k] = xs.reduce((s, x) => s + x[k], 0), o), { from: ds[0] });
}
// 상승·하락 종목 수, 거래대금, 52주 범위, 프로그램 매매 — 네이버가 "가장 최근 거래일" 값만 주므로 그날일 때만 기록
async function structureOf(sym, date) {
  const x = await get(`https://m.stock.naver.com/api/index/${sym}/integration`).catch(() => null);
  if (!x || x.dealTrendInfo?.bizdate !== date.replace(/-/g, '')) return null;
  const info = Object.fromEntries((x.totalInfos || []).map(i => [i.code, i.value])), u = x.upDownStockInfo || {}, pg = x.programTrendInfo || {};
  return { up: num(u.riseCount) + num(u.upperCount), upper: num(u.upperCount), down: num(u.fallCount) + num(u.lowerCount), lower: num(u.lowerCount), flat: num(u.steadyCount),
    value: Math.round(num(info.accumulatedTradingValue) / 100), hi52: num(info.highPriceOf52Weeks), lo52: num(info.lowPriceOf52Weeks),
    program: pg.bizdate === date.replace(/-/g, '') ? { total: num(pg.indexTotalReal), arb: num(pg.indexDifferenceReal), nonArb: num(pg.indexBiDifferenceReal) } : null };
}
async function buildDay(date) {
  const m = await marketDays(), trading = Boolean(m.kospi[date]);
  const [fk, fq, news, caps, f5k, f5q, sk, sq] = await Promise.all([trading ? flows('KOSPI', date) : null, trading ? flows('KOSDAQ', date) : null, newsOfDay(date), trading ? bigCaps(date).catch(() => []) : [],
    trading ? flows5('KOSPI', date, m).catch(() => null) : null, trading ? flows5('KOSDAQ', date, m).catch(() => null) : null,
    trading ? structureOf('KOSPI', date) : null, trading ? structureOf('KOSDAQ', date) : null]);
  const health = trading ? { kospi: { trend: trendOf(m.kospi, date), flows5: f5k, ...(sk ? { breadth: sk } : {}) }, kosdaq: { trend: trendOf(m.kosdaq, date), flows5: f5q, ...(sq ? { breadth: sq } : {}) } } : null;
  return { date, label: labelOf(date), trading, kospi: m.kospi[date] || null, kosdaq: m.kosdaq[date] || null, fx: m.fx[date] || null,
    flows: fk || fq ? { kospi: fk, kosdaq: fq } : null, health, caps, keywords: keywords(news), news, newsCount: news.length, builtAt: new Date().toISOString() };
}
// 지난 날짜는 한 번 만든 뒤 고정(final), 오늘은 장중 10분·장후 30분마다 새로 만듦
export async function getDay(date, force = false) {
  const key = 'daily:v3:day:' + date, hit = force ? null : await store.getJSON(key).catch(() => null), today = kstToday();
  if (hit && (hit.final || Date.now() - Date.parse(hit.builtAt) < (marketHours() ? 10 : 30) * 60e3)) return hit;
  try { const v = await buildDay(date);
    // 예전 저장본(v2)이 뉴스를 더 많이 갖고 있으면(뉴스 목록은 약 2주까지만 거슬러 갈 수 있음) 그 뉴스를 이어서 씀
    if (!hit) { const old = await store.getJSON('daily:v2:day:' + date).catch(() => null); if (old?.news?.length > (v.news?.length || 0)) Object.assign(v, { news: old.news, keywords: old.keywords, newsCount: old.newsCount }); }
    v.final = date < today && (Date.parse(v.builtAt) > Date.parse(date + 'T18:00:00+09:00')); await store.setJSON(key, v).catch(() => {}); return v; }
  catch (e) { if (hit) return { ...hit, stale: true }; throw e; }
}
// 최근 14일 목록 (지수 등락만, 가벼움)
export async function listDays(n = 14) {
  const m = await marketDays(), today = kstToday(), out = [];
  for (let i = 0; i < n; i++) { const date = new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10);
    out.push({ date, label: labelOf(date), trading: Boolean(m.kospi[date]), kospi: m.kospi[date]?.ratio ?? null, kosdaq: m.kosdaq[date]?.ratio ?? null }); }
  return out;
}

// ---------- 요즘 뉴스에 많이 나오는 테마 (최근 7일 vs 그전 7일, 뉴스 제목 수) ----------
export const THEMES = [
  ['반도체', '고대역폭 메모리(HBM)·메모리·파운드리(위탁 생산) 등 반도체를 만드는 산업', /반도체|HBM|메모리|D램|낸드|파운드리|삼전|하이닉스|삼성전자/],
  ['AI', '인공지능 서비스와 이를 위한 데이터센터·전력 설비', /AI|인공지능|엔비디아|데이터센터|GPU|오픈AI|챗GPT/],
  ['2차전지', '전기차·에너지 저장 장치(ESS)에 들어가는 배터리와 소재', /2차전지|이차전지|배터리|리튬|양극재|에코프로|ESS/],
  ['자동차', '완성차·부품·전기차·자율주행', /자동차|현대차|기아|전기차|자율주행|완성차/],
  ['바이오', '신약 개발·임상시험·바이오의약품 위탁생산', /바이오|제약|신약|임상|셀트리온|비만약/],
  ['방산', '무기·방위 장비와 수출', /방산|방위산업|K-방산|한화에어로|무기|국방/],
  ['원전·전력', '원자력 발전·소형원전(SMR)·전력망 설비', /원전|원자력|SMR|전력망|전력기기|변압기/],
  ['조선', '선박 건조(LNG운반선 등)와 해양 설비', /조선|LNG선|선박|한화오션|HD현대중공업|조선업/],
  ['로봇', '산업용·휴머노이드 로봇과 자동화', /로봇|휴머노이드/],
  ['금융·밸류업', '은행·증권·보험, 기업가치 높이기(밸류업)와 배당', /밸류업|금융지주|은행주|증권주|보험주|배당|자사주/],
  ['가상자산', '비트코인 등 디지털 자산과 관련 제도', /비트코인|가상자산|코인|스테이블코인|이더리움/],
  ['건설·부동산', '건설 경기·부동산 시장과 정책', /건설|부동산|아파트|주택|분양/],
  ['우주항공', '위성·발사체·항공 산업', /우주|위성|발사체|누리호|항공/],
  ['엔터·게임', 'K-콘텐츠·음악·게임', /엔터|K팝|케이팝|콘텐츠|게임|하이브/]
];
// 테마별 대표 종목(시가총액이 큰 상장사, 정보 제공용 · 추천 아님)
const THEME_STOCKS = {
  '반도체': [['005930', '삼성전자'], ['000660', 'SK하이닉스'], ['042700', '한미반도체']],
  'AI': [['035420', 'NAVER'], ['035720', '카카오'], ['018260', '삼성에스디에스']],
  '2차전지': [['373220', 'LG에너지솔루션'], ['006400', '삼성SDI'], ['247540', '에코프로비엠']],
  '자동차': [['005380', '현대차'], ['000270', '기아'], ['012330', '현대모비스']],
  '바이오': [['207940', '삼성바이오로직스'], ['068270', '셀트리온'], ['196170', '알테오젠']],
  '방산': [['012450', '한화에어로스페이스'], ['079550', 'LIG디펜스앤에어로스페이스'], ['064350', '현대로템']],
  '원전·전력': [['034020', '두산에너빌리티'], ['267260', 'HD현대일렉트릭'], ['010120', 'LS ELECTRIC']],
  '조선': [['329180', 'HD현대중공업'], ['042660', '한화오션'], ['010140', '삼성중공업']],
  '로봇': [['277810', '레인보우로보틱스'], ['454910', '두산로보틱스']],
  '금융·밸류업': [['105560', 'KB금융'], ['055550', '신한지주'], ['086790', '하나금융지주']],
  '건설·부동산': [['000720', '현대건설'], ['006360', 'GS건설']],
  '우주항공': [['047810', '한국항공우주'], ['012450', '한화에어로스페이스']],
  '엔터·게임': [['352820', '하이브'], ['259960', '크래프톤'], ['036570', 'NC']],
};
async function stockMoves(list) {
  return (await Promise.all(list.map(async ([code, name]) => {
    const c = await naverCandles(code, 40).catch(() => null); if (!c || c.length < 22) return null;
    const L = c.length, last = c[L - 1].c, r = k => Math.round((last / c[L - 1 - k].c - 1) * 1e4) / 100;
    return { code, name, close: last, d1: r(1), d5: r(5), d20: r(20), at: c[L - 1].t };
  }))).filter(Boolean);
}
export const themeTrend = () => cached('daily:v6:themes', 30 * 60e3, 60 * 60e3, async () => {
  const today = kstToday(), dates = Array.from({ length: 14 }, (_, i) => new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10));
  const days = [];
  for (let i = 0; i < dates.length; i += 7) days.push(...await Promise.all(dates.slice(i, i + 7).map(d => getDay(d).catch(() => null))));
  const total7 = days.slice(0, 7).reduce((s, d) => s + (d?.news?.length || 0), 0);
  const has = days.map(d => (d?.news?.length || 0) > 0), nowDays = has.slice(0, 7).filter(Boolean).length || 1, prevDays = has.slice(7).filter(Boolean).length;
  const out = THEMES.map(([name, desc, re]) => {
    let now = 0, prev = 0; const items = [], daily = dates.map(() => 0);
    days.forEach((d, i) => { if (!d) return; for (const n of d.news || []) if (re.test(n.title)) { daily[i]++; if (i < 7) { now++; if (items.length < 4) items.push({ ...n, date: d.date }); } else prev++; } });
    const avgNow = now / nowDays, avgPrev = prevDays ? prev / prevDays : null;
    return { name, desc, now, prev, avgNow: Math.round(avgNow * 10) / 10, avgPrev: avgPrev == null ? null : Math.round(avgPrev * 10) / 10,
      chg: avgPrev ? Math.round((avgNow / avgPrev - 1) * 1000) / 10 : null, share: total7 ? Math.round(now / total7 * 1000) / 10 : 0,
      daily: daily.map((n, i) => has[i] ? n : null).reverse(), items };
  }).filter(t => t.now > 0).sort((a, b) => b.now - a.now);
  const moves = await Promise.all(out.map(t => stockMoves(THEME_STOCKS[t.name] || [])));
  out.forEach((t, i) => { t.stocks = moves[i]; });
  return { from: dates[6], to: today, total7, nowDays, prevDays, dates: [...dates].reverse(), themes: out };
});

// 홈 맨 위 "시장 브리핑": 최근 30거래일 코스피 흐름 + 가장 최근 거래일의 지수·환율·투자자별 매매(억원)
export const brief = () => cached('daily:v2:brief', 5 * 60e3, 60 * 60e3, async () => {
  const m = await marketDays();
  const dates = Object.keys(m.kospi).sort(); const last = dates.at(-1);
  if (!last) throw new Error('no market days');
  const [fk, fq] = await Promise.all([flows('KOSPI', last), flows('KOSDAQ', last)]);
  return {
    date: last, label: labelOf(last), isToday: last === kstToday(), open: marketHours(), builtAt: new Date().toISOString(),
    kospi: m.kospi[last], kosdaq: m.kosdaq[last] || null, fx: m.fx[last] || m.fx[Object.keys(m.fx).sort().at(-1)] || null,
    flows: { kospi: fk, kosdaq: fq },
    series: dates.map(d => ({ date: d, close: m.kospi[d].close })),
  };
});
