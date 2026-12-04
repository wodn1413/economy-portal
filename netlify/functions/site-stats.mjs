// 회원 현황 집계: GET → 숫자만 조회, POST(X-SI-Presence) → 익명 접속 기록 후 조회
import * as store from './lib/store.mjs';
import * as S from './lib/session.mjs';

export default async function handler(req) {
  const cookies = [];
  let guest = S.presenceId(req);
  if (req.method === 'POST' && req.headers.get('x-si-presence') === '1') {
    if (!guest) { guest = S.newGuestId(); cookies.push(S.presenceCookie(guest)); }
  }
  const now = Date.now(), windowMs = 5 * 60e3;
  // 접속 기록은 문서 하나에 {id: 시각} 으로 모아 둠 (근사치 집계라 동시 쓰기 손실은 허용)
  const seen = (await store.getJSON('presence-map')) || {};
  for (const [id, ts] of Object.entries(seen)) if (now - ts > windowMs) delete seen[id];
  if (req.method === 'POST' && guest) { seen[guest] = now; await store.setJSON('presence-map', seen); }
  // 하루 방문자(브라우저) 수: KST 날짜별로 중복 없이 셈. id 집합은 당일만 보관, 집계는 최근 60일 보관.
  const todayKey = new Date(now + 9 * 36e5).toISOString().slice(0, 10);
  if (req.method === 'POST' && guest) {
    const v = (await store.getJSON('visit-stats')) || { idsDay: todayKey, ids: {}, counts: {} };
    if (v.idsDay !== todayKey) { v.idsDay = todayKey; v.ids = {}; }
    if (!v.ids[guest]) { v.ids[guest] = 1; v.counts[todayKey] = (v.counts[todayKey] || 0) + 1;
      const cutoff = new Date(now - 60 * 864e5 + 9 * 36e5).toISOString().slice(0, 10);
      for (const d of Object.keys(v.counts)) if (d < cutoff) delete v.counts[d];
      await store.setJSON('visit-stats', v); }
  }
  const memberKeys = await store.listKeys('member:');
  const members = memberKeys.length;
  const today = new Date(now + 9 * 36e5).toISOString().slice(0, 10); // KST
  const all = await Promise.all(memberKeys.map(k => store.getJSON(k).catch(() => null)));
  const todayCount = all.filter(m => m?.createdAt && new Date(Date.parse(m.createdAt) + 9 * 36e5).toISOString().slice(0, 10) === today).length;
  const active = Object.keys(seen).length;
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify({ members, today: todayCount, activeBrowsers: active, asOf: new Date(now).toISOString(), windowMinutes: 5 }), { headers: h });
}
export const config = { path: '/.netlify/functions/site-stats' };
