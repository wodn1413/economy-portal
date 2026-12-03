// 종목 데이터 모음: 저장소(매일 갱신분) → 없으면 KIS 즉시 조회 → 키가 없으면 샘플
import * as store from './store.mjs';
import { kisConfigured, dailyCandles, investorFlows } from './kis.mjs';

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
export async function getStock(code) {
  const saved = await store.getJSON('stock:' + code);
  if (saved && Date.now() - Date.parse(saved.asOf) < 36 * 36e5) return saved;
  if (kisConfigured()) {
    try { const live = await fetchLive(code); await store.setJSON('stock:' + code, live); return live; }
    catch (e) { if (saved) return { ...saved, stale: true, error: e.message }; throw e; }
  }
  return saved || sample(code);
}

// ---- 샘플 데이터 (증권사 키가 없을 때 화면 확인용). 실제 시세가 아님 ----
function rng(seed) { let s = seed; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; }
export function sample(code) {
  const meta = WATCHLIST.find(w => w.code === code) || { code, name: code };
  const base = code === '000660' ? 1137500 : 192800, tick = code === '000660' ? 500 : 100;
  const r = rng(Number(code) + 7), n = 160, candles = [], investors = [];
  let p = base * 0.78, d = new Date(Date.UTC(2026, 10, 17));
  const dates = []; while (dates.length < n) { if (d.getUTCDay() % 6) dates.unshift(d.toISOString().slice(0, 10)); d = new Date(d.getTime() - 864e5); }
  for (let i = 0; i < n; i++) {
    const drift = Math.sin(i / 17) * 0.004 + 0.0016, vol = 0.018;
    const o = p, c = Math.max(tick, o * (1 + drift + (r() - 0.5) * 2 * vol));
    const h = Math.max(o, c) * (1 + r() * 0.012), l = Math.min(o, c) * (1 - r() * 0.012);
    const round = x => Math.round(x / tick) * tick;
    candles.push({ t: dates[i], o: round(o), h: round(h), l: round(l), c: round(c), v: Math.round((1 + r() * 1.6 + Math.abs(c - o) / o * 40) * (code === '000660' ? 2.4e6 : 1.4e7)) });
    const flow = ((c - o) / o) * 6e7 * (code === '000660' ? 0.12 : 1);
    const foreign = Math.round(flow * (0.6 + r()) + (r() - 0.5) * 2e6), institution = Math.round(flow * 0.5 * (0.4 + r()) + (r() - 0.5) * 1.5e6);
    investors.push({ t: dates[i], foreign, institution, individual: -(foreign + institution) });
    p = c;
  }
  // 마지막 종가를 기준가에 맞춤
  const k = base / candles.at(-1).c; for (const c of candles) for (const f of ['o', 'h', 'l', 'c']) c[f] = Math.round(c[f] * k / tick) * tick;
  return { ...meta, source: 'sample', asOf: new Date().toISOString(), candles, investors: investors.slice(-60) };
}
