// 한국투자증권 Open API (KIS Developers) 연결
// 필요 환경변수: KIS_APP_KEY, KIS_APP_SECRET  (선택: KIS_BASE_URL — 기본은 실전 서버)
// 문서: https://apiportal.koreainvestment.com
// ※ 필드 이름은 공개 문서 기준. 실제 키로 처음 호출할 때 응답을 확인해 주세요.
import * as store from './store.mjs';

const BASE = (process.env.KIS_BASE_URL || 'https://openapi.koreainvestment.com:9443').replace(/\/$/, '');
export const kisConfigured = () => Boolean(process.env.KIS_APP_KEY && process.env.KIS_APP_SECRET);

// 접근 토큰은 하루 유효, 발급은 1분 1회 제한 → 저장소에 보관해 재사용
async function accessToken() {
  const cached = await store.getJSON('kis:token');
  if (cached && cached.expiresAt > Date.now() + 10 * 60e3) return cached.token;
  const res = await fetch(BASE + '/oauth2/tokenP', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ grant_type: 'client_credentials', appkey: process.env.KIS_APP_KEY, appsecret: process.env.KIS_APP_SECRET }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('KIS 토큰 발급 실패: ' + (data.error_description || data.msg1 || res.status));
  const expiresAt = Date.now() + (Number(data.expires_in) || 86400) * 1000;
  await store.setJSON('kis:token', { token: data.access_token, expiresAt });
  return data.access_token;
}
async function get(path, trId, params) {
  const token = await accessToken();
  const url = new URL(BASE + path); for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { 'content-type': 'application/json; charset=utf-8', authorization: 'Bearer ' + token,
    appkey: process.env.KIS_APP_KEY, appsecret: process.env.KIS_APP_SECRET, tr_id: trId, custtype: 'P' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data.rt_cd && data.rt_cd !== '0')) throw new Error(`KIS ${trId} 실패: ${data.msg1 || res.status}`);
  return data;
}
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const iso = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
const num = v => Number(String(v ?? '').replace(/,/g, '')) || 0;

// 일봉: 한 번에 최대 100개 → 두 번 나눠 약 200 거래일
export async function dailyCandles(code, days = 200) {
  const rows = new Map(); let end = new Date(Date.now() + 9 * 36e5);
  for (let i = 0; i < 3 && rows.size < days; i++) {
    const start = new Date(end.getTime() - 140 * 864e5);
    const data = await get('/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice', 'FHKST03010100', {
      FID_COND_MRKT_DIV_CODE: 'J', FID_INPUT_ISCD: code, FID_INPUT_DATE_1: ymd(start), FID_INPUT_DATE_2: ymd(end), FID_PERIOD_DIV_CODE: 'D', FID_ORG_ADJ_PRC: '0' });
    for (const r of data.output2 || []) if (r.stck_bsop_date) rows.set(r.stck_bsop_date, { t: iso(r.stck_bsop_date), o: num(r.stck_oprc), h: num(r.stck_hgpr), l: num(r.stck_lwpr), c: num(r.stck_clpr), v: num(r.acml_vol) });
    end = new Date(start.getTime() - 864e5);
  }
  return [...rows.values()].filter(r => r.c > 0).sort((a, b) => a.t.localeCompare(b.t)).slice(-days);
}
// 투자자별 순매수(주식 수): 최근 약 30 거래일. 당일분은 장 마감 후 반영.
export async function investorFlows(code) {
  const data = await get('/uapi/domestic-stock/v1/quotations/inquire-investor', 'FHKST01010900', { FID_COND_MRKT_DIV_CODE: 'J', FID_INPUT_ISCD: code });
  return (data.output || []).filter(r => r.stck_bsop_date).map(r => ({ t: iso(r.stck_bsop_date),
    foreign: num(r.frgn_ntby_qty), institution: num(r.orgn_ntby_qty), individual: num(r.prsn_ntby_qty) }))
    .sort((a, b) => a.t.localeCompare(b.t));
}
