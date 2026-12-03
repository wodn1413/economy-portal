// 네이버 증권 공개 데이터 (공식 API 아님 → 형식이 바뀌면 멈출 수 있음. 장기적으로는 한국투자증권 API 사용 권장)
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; StockInsight/1.0)', accept: '*/*' };
const num = s => Number(String(s ?? '').replace(/[^\d.-]/g, '')) || 0;
const signed = (v, x) => { const n = Math.abs(num(v)), k = x?.compareToPreviousPrice?.name || ''; return /FALL|LOWER/.test(k) ? -n : /RIS|UPPER/.test(k) ? n : num(v); };
const day = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
async function get(url, type = 'json') {
  const ctl = AbortSignal.timeout(8000);
  const res = await fetch(url, { headers: UA, signal: ctl });
  if (!res.ok) throw new Error(`naver ${res.status} ${new URL(url).pathname}`);
  return type === 'json' ? res.json() : res.text();
}

// 일봉: date|open|high|low|close|volume
export async function naverCandles(code, count = 260) {
  const xml = await get(`https://fchart.stock.naver.com/sise.nhn?symbol=${code}&timeframe=day&count=${count}&requestType=0`, 'text');
  const out = [...xml.matchAll(/data="(\d{8})\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)"/g)]
    .map(m => ({ t: day(m[1]), o: +m[2], h: +m[3], l: +m[4], c: +m[5], v: +m[6] }))
    .filter(x => x.c > 0);
  if (out.length < 30) throw new Error('naver candles: too few rows');
  return out;
}

// 투자자별 순매수(주) — 최근 약 120거래일(60일씩 2번), 오래된 날 → 최근 순
export async function naverInvestors(code) {
  const page = async bizdate => { const rows = await get(`https://m.stock.naver.com/api/stock/${code}/trend?pageSize=60${bizdate ? '&bizdate=' + bizdate : ''}`); if (!Array.isArray(rows)) throw new Error('naver trend: bad format'); return rows; };
  const first = await page(), oldest = first.at(-1)?.bizdate;
  const more = oldest && first.length >= 60 ? await page(oldest).catch(() => []) : [];
  const seen = new Set();
  return [...first, ...more].filter(r => r.bizdate && !seen.has(r.bizdate) && seen.add(r.bizdate))
    .map(r => ({ t: day(r.bizdate), foreign: num(r.foreignerPureBuyQuant), institution: num(r.organPureBuyQuant), individual: num(r.individualPureBuyQuant) }))
    .sort((a, b) => a.t.localeCompare(b.t));
}

const quoteOf = x => ({ code: x.itemCode, name: x.stockName, price: num(x.closePriceRaw ?? x.closePrice), change: signed(x.compareToPreviousClosePriceRaw ?? x.compareToPreviousClosePrice, x), ratio: signed(x.fluctuationsRatioRaw ?? x.fluctuationsRatio, x), open: num(x.openPriceRaw ?? x.openPrice), high: num(x.highPriceRaw ?? x.highPrice), low: num(x.lowPriceRaw ?? x.lowPrice), volume: num(x.accumulatedTradingVolumeRaw ?? x.accumulatedTradingVolume), status: x.marketStatus, at: x.localTradedAt });

// 현재가 (장중 실시간에 가까움)
export async function naverQuotes(codes) {
  const d = await get(`https://polling.finance.naver.com/api/realtime/domestic/stock/${codes.join(',')}`);
  return (d.datas || []).map(quoteOf);
}

// 티커용: 코스피·코스닥·환율
export async function naverMarket() {
  const [idx, fx] = await Promise.all([
    get('https://polling.finance.naver.com/api/realtime/domestic/index/KOSPI,KOSDAQ'),
    get('https://m.stock.naver.com/front-api/marketIndex/productDetail?category=exchange&reutersCode=FX_USDKRW').catch(() => null)
  ]);
  const list = (idx.datas || []).map(x => ({ name: x.itemCode, price: num(x.closePrice), ratio: signed(x.fluctuationsRatio, x), at: x.localTradedAt, status: x.marketStatus }));
  const r = fx?.result; if (r) list.push({ name: 'USD/KRW', price: num(r.closePrice), ratio: num(r.fluctuationsRatio), at: r.localTradedAt, status: r.marketStatus });
  return list;
}

// 시가총액 순 종목 목록 (한 번에 최대 100개)
export async function naverPage(market, page = 1, size = 100) {
  const d = await get(`https://m.stock.naver.com/api/stocks/marketValue/${market}?page=${page}&pageSize=${size}`);
  return { total: d.totalCount || 0, status: d.marketStatus, items: (d.stocks || []).map(x => ({ code: x.itemCode, name: x.stockName, market, type: x.stockEndType === 'etf' ? 'ETF' : x.stockEndType === 'etn' ? 'ETN' : '주식', price: num(x.closePrice), ratio: signed(x.fluctuationsRatio, x), cap: x.marketValueHangeul || '' })) };
}
// 전체 종목 색인 (코스피+코스닥): [[code, name, market, type], ...]
export async function naverIndex() {
  const out = [];
  for (const market of ['KOSPI', 'KOSDAQ']) {
    const first = await naverPage(market, 1); const pages = Math.ceil(first.total / 100);
    const rest = []; for (let p = 2; p <= pages; p += 6) rest.push(...await Promise.all(Array.from({ length: Math.min(6, pages - p + 1) }, (_, i) => naverPage(market, p + i))));
    for (const pg of [first, ...rest]) for (const x of pg.items) out.push([x.code, x.name, market, x.type]);
  }
  if (out.length < 1000) throw new Error('naver index: too few');
  return out;
}
