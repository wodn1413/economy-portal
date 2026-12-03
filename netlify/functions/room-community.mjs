// 회원 현황 집계: GET → 숫자만 조회, POST(X-Room-Presence) → 익명 접속 기록 후 조회
import * as store from './lib/store.mjs';
import * as S from './lib/session.mjs';

export default async function handler(req) {
  const cookies = [];
  let guest = S.presenceId(req);
  if (req.method === 'POST' && req.headers.get('x-room-presence') === '1') {
    if (!guest) { guest = S.newGuestId(); cookies.push(S.presenceCookie(guest)); }
  }
  const now = Date.now(), windowMs = 5 * 60e3;
  // 접속 기록은 문서 하나에 {id: 시각} 으로 모아 둠 (근사치 집계라 동시 쓰기 손실은 허용)
  const seen = (await store.getJSON('presence-map')) || {};
  for (const [id, ts] of Object.entries(seen)) if (now - ts > windowMs) delete seen[id];
  if (req.method === 'POST' && guest) { seen[guest] = now; await store.setJSON('presence-map', seen); }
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
export const config = { path: '/.netlify/functions/room-community' };
