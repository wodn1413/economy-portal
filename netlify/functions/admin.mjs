// 관리자 API: /.netlify/functions/admin/<route>   (비밀번호: Netlify 환경변수 ADMIN_PASSWORD)
//  POST /login {password}   GET /me   POST /logout
//  GET  /members            회원 목록(JSON)      GET /members.csv  엑셀용 CSV
//  POST /delete {id}        회원 삭제(탈퇴 처리)
import { createHash, timingSafeEqual } from 'node:crypto';
import * as store from './lib/store.mjs';
import * as S from './lib/session.mjs';
import { fakePhone } from './lib/phone.mjs';

const COOKIE = '__Host-si-admin', HOURS = 12;
const json = (data, status = 200, cookies = []) => { const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }); for (const c of cookies) h.append('set-cookie', c); return new Response(JSON.stringify(data), { status, headers: h }); };
const sha = v => createHash('sha256').update(String(v)).digest();
const pwVersion = () => sha('v:' + process.env.ADMIN_PASSWORD).toString('hex').slice(0, 12);
const isAdmin = req => { if (!process.env.ADMIN_PASSWORD) return false; const t = S.verifyToken(S.readCookie(req, COOKIE)); return t?.adm === true && t.pv === pwVersion(); };
const referralLabel = slug => { try { return JSON.parse(process.env.REFERRALS || '{}')[slug] || slug || ''; } catch { return slug || ''; } };
const kst = iso => iso ? new Date(Date.parse(iso) + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ') : '';

// 가짜로 보이는 번호: 가입 때 막는 규칙(account.mjs fakePhone)에 더해, 같은 숫자가 6번 이상 들어간 번호도 '확인 필요'로 표시
// 수상한 이름: 숫자·링크·특수문자 위주, 한 글자, 같은 글자 반복
const badName = v => { const t = String(v || '').trim(); if (!t) return false; if (t.length < 2) return true;
  if (/https?:|www\.|\.(com|net|kr)|[<>@#$%^*=]|\d{2,}/i.test(t)) return true;
  if (/^(.)\1+$/.test(t.replace(/\s/g, ''))) return true;
  const letters = (t.match(/[가-힣A-Za-z]/g) || []).length; return letters < t.replace(/\s/g, '').length / 2; };
const suspect = p => { const d = String(p || '').replace(/\D/g, ''); if (!d) return false; if (fakePhone(d)) return true; const b = d.slice(3); return Object.values([...b].reduce((a, c) => (a[c] = (a[c] || 0) + 1, a), {})).some(n => n >= 6); };
async function members() {
  const keys = await store.listKeys('member:');
  const all = (await Promise.all(keys.map(k => store.getJSON(k).catch(() => null)))).filter(Boolean);
  return all.map(m => ({ id: m.id, name: m.name || '', nickname: m.nickname || '', phone: m.phone || '', interests: m.interests || [], note: m.note || '', referral: m.referral ? referralLabel(m.referral) : '', provider: m.provider, createdAt: m.createdAt, createdKST: kst(m.createdAt), consentKST: m.consentAt ? kst(m.consentAt) : '', interestsKST: m.interestsAt ? kst(m.interestsAt) : '', ip: m.ip || '', expired: (Date.parse(m.membershipStart || m.createdAt) + 30 * 864e5 < Date.now()), suspect: suspect(m.phone) || badName(m.name), suspectReason: [suspect(m.phone) && '번호 확인 필요', badName(m.name) && '이름 확인 필요', !m.ip && '가입 IP 기록 없음'].filter(Boolean).join(' · ') }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
const phoneFmt = p => p.length === 11 ? `${p.slice(0, 3)}-${p.slice(3, 7)}-${p.slice(7)}` : p.length === 10 ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` : p;
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export default async function handler(req) {
  const url = new URL(req.url), route = url.pathname.replace(/^.*\/admin/, '') || '/', method = req.method;
  try {
    if (!process.env.ADMIN_PASSWORD) return json({ error: '관리자 비밀번호가 아직 설정되지 않았어요.' }, 503);
    if (method === 'POST' && req.headers.get('x-admin') !== '1') return json({ error: 'bad request' }, 400);
    if (method === 'POST' && route === '/login') {
      const ip = req.headers.get('x-nf-client-connection-ip') || 'local', key = 'admin-fail:' + sha(ip).toString('hex').slice(0, 16);
      const fail = (await store.getJSON(key)) || { n: 0, at: 0 };
      if (fail.n >= 8 && Date.now() - fail.at < 15 * 60e3) return json({ error: '여러 번 틀려서 15분 동안 잠겼어요. 잠시 후 다시 시도해 주세요.' }, 429);
      const body = await req.json().catch(() => ({}));
      const ok = timingSafeEqual(sha(body.password || ''), sha(process.env.ADMIN_PASSWORD));
      if (!ok) { await store.setJSON(key, { n: (Date.now() - fail.at < 15 * 60e3 ? fail.n : 0) + 1, at: Date.now() }); await new Promise(r => setTimeout(r, 800)); return json({ error: '비밀번호가 맞지 않아요.' }, 401); }
      await store.del(key).catch(() => {});
      return json({ ok: true }, 200, [S.cookie(COOKIE, S.issueToken({ adm: true, pv: pwVersion() }, HOURS / 24), HOURS * 3600)]);
    }
    if (method === 'POST' && route === '/logout') return json({ ok: true }, 200, [S.cookie(COOKIE, '', 0)]);
    if (!isAdmin(req)) return json({ error: '관리자 로그인이 필요해요.' }, 401);
    if (method === 'GET' && route === '/me') return json({ ok: true });
    if (method === 'GET' && route === '/stats') {
      const v = (await store.getJSON('visit-stats')) || { counts: {} };
      const presence = (await store.getJSON('presence-map')) || {}; const now = Date.now();
      const active = Object.values(presence).filter(ts => now - ts < 5 * 60e3).length;
      const days = Object.entries(v.counts || {}).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14).map(([date, n]) => ({ date, n }));
      const memberKeys = await store.listKeys('member:');
      return json({ visitorsToday: days[0]?.date === new Date(now + 9 * 36e5).toISOString().slice(0, 10) ? days[0].n : 0, days, activeNow: active, members: memberKeys.length });
    }
    if (method === 'GET' && route === '/members') return json({ members: await members(), asOf: new Date().toISOString() });
    if (method === 'GET' && route === '/members.csv') {
      const rows = [['가입일시', '이름', '닉네임', '연락처', '번호 확인', '받고 싶은 자료', '자료 고른 일시', '남긴 말', '추천인', '개인정보 동의 일시'], ...(await members()).map(m => [m.createdKST, m.name, m.nickname, phoneFmt(m.phone), m.suspect ? '확인 필요' : '', m.interests.join(' / ') || '아직 안 고름', m.interestsKST, m.note, m.referral, m.consentKST])];
      const csv = '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="members-${kst(new Date().toISOString()).slice(0, 10)}.csv"`, 'cache-control': 'no-store' } });
    }
    if (method === 'POST' && route === '/delete') {
      const { id } = await req.json().catch(() => ({})); const m = id ? await store.getJSON('member:' + id) : null;
      if (!m) return json({ error: '회원을 찾지 못했어요.' }, 404);
      if (m.loginId) await store.del('index:login:' + m.loginId); if (m.nickname) await store.del('index:nick:' + m.nickname.toLowerCase());
      if (m.provider === 'kakao' && m.providerId) await store.del('index:kakao:' + m.providerId);
      await store.del('member:' + id);
      return json({ ok: true });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) { console.error('[admin]', e);
    try { await store.setJSON('errlog:admin:' + Date.now(), { route, method, msg: String(e?.message || e), stack: String(e?.stack || '').slice(0, 1800), at: new Date().toISOString() }); } catch {}
    return json({ error: '서버 오류가 발생했어요.' }, 500); }
}
export const config = { path: '/.netlify/functions/admin/*' };
