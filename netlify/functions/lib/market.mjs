// 종목 데이터: 한국투자증권 키가 있으면 KIS → 없으면 네이버 증권. 실패하면 오류를 그대로 알림(가짜·샘플 시세는 절대 만들지 않음)
import * as store from './store.mjs';
import { kisConfigured, dailyCandles, investorFlows } from './kis.mjs';
import { naverCandles, naverInvestors, naverQuotes, naverMarket, naverPage, naverIndex } from './naver.mjs';

export const WATCHLIST = [
  { code: '005930', name: '삼성전자' },
  { code: '000660', name: 'SK하이닉스' }
];

export async function fetchLive(code) {
  const meta = WATCHLIST.find(w => w.code === code) || { code, name: code };
  const [candles, investors] = await Promise.all([dailyCandles(code), investorFlows(code)]);
  return { ...meta, source: 'kis', asOf: new Date().toISOString(), candles, investors };
}
export async function refreshAll() {
  const results = [];
  for (const w of WATCHLIST) {
    try { const data = await fetchLive(w.code); await store.setJSON('stock:' + w.code, data); results.push({ code: w.code, ok: true, candles: data.candles.length, investors: data.investors.length }); }
    catch (e) { results.push({ code: w.code, ok: false, error: e.message }); }
  }
  return results;
}
// 한국 장 시간(평일 08:30~16:30 KST)에는 짧게, 그 외에는 길게 캐시
export function marketHours() { const k = new Date(Date.now() + 9 * 36e5), m = k.getUTCHours() * 60 + k.getUTCMinutes(), wd = k.getUTCDay(); return wd > 0 && wd < 6 && m >= 510 && m <= 990; }
export async function cached(key, ttlOpen, ttlClosed, fn) {
  const hit = await store.getJSON(key).catch(() => null), ttl = marketHours() ? ttlOpen : ttlClosed;
  if (hit && Date.now() - hit.cachedAt < ttl) return hit.value;
  try { const value = await fn(); await store.setJSON(key, { cachedAt: Date.now(), value }).catch(() => {}); return value; }
  catch (e) { console.error('[market]', key, e.message); if (hit) return { ...hit.value, stale: true }; throw e; }
}
export const validCode = c => /^[0-9A-Z]{6}$/.test(c || '');
async function fetchNaver(code) {
  const [candles, investors, quotes] = await Promise.all([naverCandles(code).catch(e => e), naverInvestors(code).catch(() => []), naverQuotes([code]).catch(() => null)]);
  // 차트 자료가 없고 시세 조회에서도 이름이 안 나오면 '없는 종목'으로 봄 (일시 장애와 구분)
  if (candles instanceof Error || !candles?.length) { const e = new Error('종목을 찾을 수 없어요.'); e.notFound = Array.isArray(quotes) && !quotes.some(q => q?.name); throw e; }
  const q = quotes[0], last = candles.at(-1);
  const meta = WATCHLIST.find(w => w.code === code) || { code, name: q?.name || code };
  // 장중이면 현재가로 마지막 봉을 맞춤
  if (q && q.at && q.at.slice(0, 10) === last.t && q.price) Object.assign(last, { c: q.price, h: Math.max(last.h, q.high || q.price), l: Math.min(last.l, q.low || q.price), v: q.volume || last.v });
  return { ...meta, source: 'naver', asOf: new Date().toISOString(), quote: q || null, candles, investors };
}
// 내 관심 종목 시세 (최대 12개, 1분 캐시)
export const getQuotes = codes => cached('nv:q:' + codes.join(','), 60e3, 30 * 60e3, async () => ({ asOf: new Date().toISOString(), quotes: (await naverQuotes(codes)).map(x => ({ code: x.code, name: x.name, price: x.price, ratio: x.ratio })) }));
export async function getMarket() { return cached('nv:market', 60e3, 30 * 60e3, async () => {
  const [idx, q] = await Promise.all([naverMarket(), naverQuotes(WATCHLIST.map(w => w.code))]);
  const items = [...idx.slice(0, 2), ...q.map(x => ({ code: x.code, name: x.name, price: x.price, ratio: x.ratio, at: x.at, status: x.status })), ...idx.slice(2)];
  return { asOf: new Date().toISOString(), open: marketHours(), items };
}); }

export async function refreshIndex() { const value = await naverIndex(); await store.setJSON('nv:index', { cachedAt: Date.now(), value }); return value.length; }
export const getIndex = () => cached('nv:index', 7 * 864e5, 7 * 864e5, naverIndex); // 평일 16:40 자동 갱신(stock-refresh)
export const getPage = (market, page) => cached(`nv:page:${market}:${page}`, 60e3, 30 * 60e3, () => naverPage(market, page));

export async function getStock(code) {
  if (!kisConfigured()) {
    return await cached('nv:' + code, 2 * 60e3, 30 * 60e3, () => fetchNaver(code));
  }
  const saved = await store.getJSON('stock:' + code);
  if (saved && Date.now() - Date.parse(saved.asOf) < 36 * 36e5) return saved;
  if (kisConfigured()) {
    try { const live = await fetchLive(code); await store.setJSON('stock:' + code, live); return live; }
    catch (e) { if (saved) return { ...saved, stale: true, error: e.message }; throw e; }
  }
  if (saved) return saved;
  throw new Error('시세를 불러오지 못했습니다.');
}
