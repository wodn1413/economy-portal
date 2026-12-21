// 회원 인증 API (Netlify Functions v2). 경로: /.netlify/functions/account/<route>
//  GET  /session          현재 세션 + CSRF 토큰
//  GET  /referral?ref=    추천 코드 → 표시 이름
//  GET  /nickname?value=  닉네임 중복 확인      GET /login-id?value=  아이디 중복 확인
//  GET  /start/kakao      카카오 로그인 시작(303 → kauth.kakao.com)
//  GET  /callback/kakao   카카오 콜백(code 교환 → 회원 조회/생성 → 세션 쿠키 → 사이트로 복귀)
//  POST /register /login /logout /profile   가입(휴대폰 번호=로그인 아이디)·로그인·로그아웃·회원정보 저장
//  GET  /materials        회원 전용 자료 목록(비회원 401)
import * as store from './lib/store.mjs';
import * as S from './lib/session.mjs';
import { fakePhone } from './lib/phone.mjs';
export { fakePhone };
import { FULL_MATERIALS } from './lib/materials.mjs';

const json = (data, status = 200, headers = []) => {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of headers) h.append('set-cookie', c);
  return new Response(JSON.stringify(data), { status, headers: h });
};
const redirect = (location, cookies = []) => {
  const h = new Headers({ location, 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 303, headers: h });
};
const siteURL = () => (process.env.SITE_URL || process.env.URL || 'http://localhost:8888').replace(/\/$/, '');
const normNick = v => String(v || '').normalize('NFKC').trim();
const normId = v => String(v || '').normalize('NFKC').trim().toLowerCase();
const NICK_RE = /^[\w가-힣]{2,20}$/u, ID_RE = /^[a-z0-9_]{2,20}$/, PHONE_RE = /^01[016789]\d{7,8}$/;
export const INTERESTS = ['주식 공부 전자책', '2027년 시장·산업 전망 자료', '주식 공부 소통방', '카카오톡 연동 템플릿', '보조지표 보는 법', 'AI 보조지표 해설 자료', '반도체·ETF 산업 공부', '반도체 업종 뉴스·공시 알림', '내 종목 차트 직접 보기'];
const last4 = phone => String(phone || '').replace(/\D/g, '').slice(-4);
const MEMBER_DAYS = Number(process.env.MEMBER_DAYS ?? 30); // 가입 후 이 기간이 지나면 다시 가입 (환경변수 MEMBER_DAYS 로 조정)
const memberStart = m => Date.parse(m.membershipStart || m.createdAt);
const memberExpired = m => m && Number.isFinite(memberStart(m)) && Date.now() - memberStart(m) > MEMBER_DAYS * 864e5;
const digits = v => String(v || '').replace(/\D/g, '');
const cleanInterests = v => (Array.isArray(v) ? v : []).filter(x => INTERESTS.includes(x));
const cleanNote = v => String(v || '').trim().slice(0, 300);

function publicMember(m) {
  if (!m) return null;
  return { id: m.id, name: m.name || '', phone: m.phone || '', nickname: m.nickname || '', login_id: m.loginId || '', interests: m.interests || [], note: m.note || '', marketing: !!m.marketing, createdAt: m.createdAt };
}
async function sessionPayload(req) {
  let guest = S.guestId(req); const cookies = [];
  if (!guest) { guest = S.newGuestId(); cookies.push(S.guestCookie(guest)); }
  const id = S.currentMemberId(req);
  let member = id ? await store.getJSON('member:' + id) : null;
  let expired = false;
  if (member && memberExpired(member)) { member = null; expired = true; cookies.push(S.clearSessionCookie()); }
  if (member) { const fresh = S.renewSessionCookie(req); if (fresh) cookies.push(fresh); }  // 활동하면 1시간 타이머 연장
  return { cookies, guest, data: member
    ? { authenticated: true, csrf: S.csrfFor(guest), provider: member.provider, member: publicMember(member) }
    : { authenticated: false, expired, csrf: S.csrfFor(guest) } };
}
function checkCSRF(req) {
  const guest = S.guestId(req);
  return guest && req.headers.get('x-si-csrf') === S.csrfFor(guest);
}
function referralLabel(slug) {
  try { const map = JSON.parse(process.env.REFERRALS || '{}'); return typeof map[slug] === 'string' ? map[slug] : null; } catch { return null; }
}
const kstStr = iso => { try { return new Date(Date.parse(iso) + 9 * 36e5).toISOString().replace('T', ' ').slice(0, 16); } catch { return ''; } };
const phoneFmt2 = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0,3)}-${d.slice(3,7)}-${d.slice(7)}` : d; };
// 가입/변경 시 구글 스프레드시트(운영자 계정)로 한 줄 보냄. 환경변수 SHEETS_WEBHOOK_URL 이 있을 때만. 가입을 막지 않도록 await 하지 않음.
function pushToSheet(m, event) {
  // SHEETS_WEBHOOK_URL 에 여러 주소를 쉼표/줄바꿈으로 넣으면 구글 시트·회사 엑셀(파워오토메이트) 등 여러 곳에 동시에 보냄
  const urls = String(process.env.SHEETS_WEBHOOK_URL || '').split(/[,\s]+/).filter(u => /^https?:\/\//.test(u)); if (!urls.length) return;
  const payload = { token: process.env.SHEETS_WEBHOOK_TOKEN || '', event,
    createdKST: kstStr(m.createdAt), name: m.name || '', nickname: m.nickname || '', phone: phoneFmt2(m.phone),
    interests: (m.interests || []).join(', '), note: m.note || '', consentKST: kstStr(m.consentAt), ip: m.ip || '', referral: m.referral || '' };
  const body = JSON.stringify(payload);
  for (const url of urls) fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(5000) }).catch(() => {});
}
// 가입이 새로 생길 때(일반/재가입/카카오)·자료를 고를 때, 운영자 구글 신청 엑셀로 한 줄(GET) 보냄.
// 기존 가입/로그인 동작은 그대로 두고 "추가로 한 번 더" 보내는 것. 3초 제한·예외 무시 → 실패해도 가입은 성공.
const APPLY_SHEET_URL = 'https://script.google.com/macros/s/AKfycbzXk6ttUufhJMq3-rTrn-SYMFyspv_I7qhivZj4Q58fQlF0HjIjsxb8j2NYsyVdM5L1/exec';
const APPLY_ITEMS_ALL = ['주식 공부 전자책', '관심 종목 분석 자료', '2027년 시장·산업 전망 자료', '주식 공부 소통방', '카카오톡 연동 템플릿', '보조지표 보는 법', 'AI 보조지표 해설 자료', '반도체·ETF 산업 공부', '반도체 업종 뉴스·공시 알림', '내 종목 차트 직접 보기'];
function pushToApplyExcel(m) {
  try {
    const materials = (m.interests || []).filter(Boolean).join(', ') || '주식 공부 소통방, 반도체 업종 뉴스·공시 알림';
    const q = new URLSearchParams({
      key: 'tjmr-2026', page: '1204_주식인사이트_하도윤', from: '1204_주식인사이트_하도윤',
      kind: '주식인사이트', day: '20261204',
      name: m.name || '', phone: String(m.phone || '').replace(/\D/g, ''),
      materials, agree: 'Y', ip: m.ip || '', items: APPLY_ITEMS_ALL.join('|')
    });
    fetch(APPLY_SHEET_URL + '?' + q.toString(), { method: 'GET', signal: AbortSignal.timeout(3000) }).catch(() => {});
  } catch {}
}
async function createMember(fields) {
  const id = S.newGuestId().slice(0, 16);
  const now = new Date().toISOString();
  const member = { id, createdAt: now, membershipStart: now, ...fields };
  await store.setJSON('member:' + id, member);
  return member;
}

export default async function handler(req) {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^.*\/functions\/account/, '') || '/';
  const method = req.method;
  try {
    if (method === 'GET' && route === '/session') { const s = await sessionPayload(req); return json(s.data, 200, s.cookies); }

    if (method === 'GET' && route === '/referral') {
      const ref = url.searchParams.get('ref'); const label = ref ? referralLabel(ref) : null;
      return json(label ? { slug: ref, label } : { slug: null, label: null });
    }
    if (method === 'GET' && route === '/nickname') {
      const nickname = normNick(url.searchParams.get('value'));
      if (!NICK_RE.test(nickname)) return json({ error: '닉네임은 한글·영문·숫자·밑줄 2~20자여야 합니다.' }, 400);
      const taken = await store.getJSON('index:nick:' + nickname.toLowerCase());
      return json({ available: !taken, nickname });
    }
    if (method === 'GET' && route === '/login-id') {
      const loginId = normId(url.searchParams.get('value'));
      if (!ID_RE.test(loginId)) return json({ error: '아이디는 영문 소문자·숫자·밑줄 2~20자여야 합니다.' }, 400);
      return json({ available: !(await store.getJSON('index:login:' + loginId)), loginId });
    }

    // ---------- 카카오 로그인 ----------
    if (method === 'GET' && route === '/start/kakao') {
      const key = process.env.KAKAO_REST_API_KEY;
      if (!key) return json({ error: 'KAKAO_REST_API_KEY 환경변수가 없습니다.' }, 500);
      const state = S.randomState();
      const ref = url.searchParams.get('ref');
      const auth = new URL('https://kauth.kakao.com/oauth/authorize');
      auth.searchParams.set('response_type', 'code');
      auth.searchParams.set('client_id', key);
      auth.searchParams.set('redirect_uri', siteURL() + '/.netlify/functions/account/callback/kakao');
      auth.searchParams.set('state', state + (ref && referralLabel(ref) ? '.' + ref : ''));
      return redirect(auth.href, [S.stateCookie(state)]);
    }
    if (method === 'GET' && route === '/callback/kakao') {
      const code = url.searchParams.get('code'), [state, ref] = (url.searchParams.get('state') || '').split('.');
      const expected = S.readState(req);
      const fail = reason => redirect(siteURL() + '/?auth=' + encodeURIComponent(reason), [S.stateCookie('')]);
      if (!code || !state || !expected || state !== expected) return fail('state');
      const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: process.env.KAKAO_REST_API_KEY,
        redirect_uri: siteURL() + '/.netlify/functions/account/callback/kakao', code });
      if (process.env.KAKAO_CLIENT_SECRET) body.set('client_secret', process.env.KAKAO_CLIENT_SECRET);
      const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' }, body });
      const token = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !token.access_token) return fail('token');
      const meRes = await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: 'Bearer ' + token.access_token } });
      const me = await meRes.json().catch(() => ({}));
      if (!meRes.ok || !me.id) return fail('profile');
      const kakaoId = String(me.id);
      let memberId = await store.getJSON('index:kakao:' + kakaoId), member = memberId ? await store.getJSON('member:' + memberId) : null;
      if (!member) {
        member = await createMember({ provider: 'kakao', providerId: kakaoId,
          name: me.kakao_account?.profile?.nickname || '', email: me.kakao_account?.email || '',
          referral: ref && referralLabel(ref) ? ref : null, ip: req.headers.get('x-nf-client-connection-ip') || '' });
        await store.setJSON('index:kakao:' + kakaoId, member.id);
        pushToApplyExcel(member); // 카카오로 '새로' 가입할 때만 한 줄 더(기존 회원 로그인은 제외)
      }
      // 프런트는 ?auth=ready 를 보고 sessionStorage에 저장해 둔 원래 페이지로 복귀합니다.
      return redirect(siteURL() + '/?auth=ready', [S.sessionCookie(member.id), S.stateCookie('')]);
    }

    // ---------- 쓰기 요청: CSRF 확인 ----------
    if (method === 'POST') {
      if (!checkCSRF(req)) return json({ error: '세션이 만료됐습니다. 새로고침 후 다시 시도해주세요.' }, 403);
      const body = await req.json().catch(() => ({}));

      if (route === '/logout') return json({ ok: true }, 200, [S.clearSessionCookie()]);
      // 회원 탈퇴: 본인 확인(휴대폰 뒤 4자리) 후 회원 정보와 색인을 바로 지움
      if (route === '/withdraw') {
        const id = S.currentMemberId(req), member = id ? await store.getJSON('member:' + id) : null;
        if (!member) return json({ error: '로그인이 필요합니다.' }, 401);
        const pw = String(body.password || '');
        if (!((member.phone && pw === last4(member.phone)) || S.checkPassword(pw, member.passwordHash))) return json({ error: '휴대폰 번호 뒤 4자리가 맞지 않아요.' }, 401);
        if (member.loginId) await store.del('index:login:' + member.loginId).catch(() => {});
        if (member.phone && member.phone !== member.loginId) await store.del('index:login:' + member.phone).catch(() => {});
        if (member.nickname) await store.del('index:nick:' + member.nickname.toLowerCase()).catch(() => {});
        if (member.provider === 'kakao' && member.providerId) await store.del('index:kakao:' + member.providerId).catch(() => {});
        await store.del('member:' + member.id);
        return json({ ok: true, authenticated: false }, 200, [S.clearSessionCookie()]);
      }

      if (route === '/register') {
        // 휴대폰 번호가 로그인 아이디 역할
        const phone = digits(body.phone), name = String(body.name || '').trim().slice(0, 40), nickname = normNick(body.nickname) || name.slice(0, 20);
        if (!name) return json({ error: '이름을 입력해 주세요.' }, 400);
        if (!PHONE_RE.test(phone)) return json({ error: '휴대폰 번호를 다시 확인해 주세요.' }, 400);
        if (fakePhone(phone)) return json({ error: '실제로 쓰는 휴대폰 번호를 넣어 주세요.' }, 400);
        if (body.consent !== true) return json({ error: '개인정보 수집·이용에 동의해 주세요.' }, 400);
        const existingId = await store.getJSON('index:login:' + phone);
        const existing = existingId ? await store.getJSON('member:' + existingId) : null;
        // 가입 후 30일이 지나지 않은 번호는 중복 → 로그인 안내. 지났으면 다시 가입(기존 기록을 새로 고쳐 씀).
        if (existing && !memberExpired(existing)) return json({ error: '이미 가입된 휴대폰 번호예요. 로그인해 주세요.' }, 409);
        const ref = body.ref && referralLabel(body.ref) ? body.ref : null;
        const now2 = new Date().toISOString();
        // 가입만 해도 소통방·반도체 알림은 자동 신청(브라우저 상관없이 서버에서 확실히 등록)
        const interests = (() => { const c = cleanInterests(body.interests); return c.length ? c : ['주식 공부 소통방', '반도체 업종 뉴스·공시 알림']; })();
        let member;
        if (existing) { // 만료된 기존 회원: 같은 id 로 새 가입 처리(가입일·동의일 갱신)
          if (existing.nickname && existing.nickname.toLowerCase() !== nickname.toLowerCase()) await store.del('index:nick:' + existing.nickname.toLowerCase()).catch(() => {});
          member = { ...existing, loginId: phone, passwordHash: S.hashPassword(last4(phone)), name, phone, nickname,
            interests, interestsAt: now2, note: cleanNote(body.note), referral: ref,
            createdAt: now2, membershipStart: now2, consentAt: now2, ip: req.headers.get('x-nf-client-connection-ip') || '', renewedFrom: existing.createdAt };
          await store.setJSON('member:' + member.id, member);
        } else {
          member = await createMember({ provider: 'local', loginId: phone, passwordHash: S.hashPassword(last4(phone)), name, phone, nickname,
            interests, interestsAt: now2, note: cleanNote(body.note),
            referral: ref, consentAt: now2, ip: req.headers.get('x-nf-client-connection-ip') || '' });
        }
        await store.setJSON('index:login:' + phone, member.id);
        await store.setJSON('index:nick:' + nickname.toLowerCase(), member.id);
        pushToSheet(member, existing ? '재가입' : '가입');
        pushToApplyExcel(member); // 구글 신청 엑셀로 한 줄 더(가입/재가입)
        return json({ authenticated: true, provider: 'local', member: publicMember(member) }, 200, [S.sessionCookie(member.id)]);
      }
      if (route === '/login') {
        const key = body.phone ? digits(body.phone) : normId(body.loginId);
        const id = key ? await store.getJSON('index:login:' + key) : null, member = id ? await store.getJSON('member:' + id) : null;
        // 비밀번호 = 휴대폰 번호 뒤 4자리. 숫자 4자리는 맞혀 보기 쉬워서 10번 틀리면 15분 동안 막음
        const lock = key ? await store.getJSON('loginfail:' + key).catch(() => null) : null, now = Date.now();
        if (lock?.until > now) return json({ error: `비밀번호를 여러 번 틀려서 잠시 막혔어요. ${Math.ceil((lock.until - now) / 60000)}분 뒤에 다시 해 주세요.` }, 429);
        const pw = String(body.password || ''), ok = member && ((member.phone && pw === last4(member.phone)) || S.checkPassword(pw, member.passwordHash));
        if (!ok) { if (key) { const n = (lock && now - (lock.at || 0) < 36e5 ? lock.n : 0) + 1; await store.setJSON('loginfail:' + key, { n, at: now, until: n >= 10 ? now + 15 * 6e4 : 0 }); }
          await new Promise(r => setTimeout(r, 600)); return json({ error: '휴대폰 번호 또는 비밀번호(뒤 4자리)가 맞지 않아요.' }, 401); }
        if (lock) await store.del('loginfail:' + key).catch(() => {});
        if (memberExpired(member)) return json({ error: '가입하신 지 30일이 지나서 다시 가입해야 해요. 같은 번호로 다시 가입해 주세요.', expired: true }, 403);
        return json({ authenticated: true, provider: 'local', member: publicMember(member) }, 200, [S.sessionCookie(member.id)]);
      }
      // 가입 뒤 "받고 싶은 자료" 고르기 (관리자 화면·엑셀에 그대로 보임)
      if (route === '/interests') {
        const id = S.currentMemberId(req), member = id ? await store.getJSON('member:' + id) : null;
        if (!member) return json({ error: '로그인이 필요합니다.' }, 401);
        Object.assign(member, { interests: cleanInterests(body.interests), interestsAt: new Date().toISOString() });
        await store.setJSON('member:' + member.id, member);
        pushToSheet(member, '자료선택');
        // 구글 시트 중복 방지: 자료 선택 때는 시트로 다시 보내지 않음(가입 시 한 번만 전송)
        return json({ authenticated: true, provider: member.provider, member: publicMember(member) });
      }
      if (route === '/profile') {
        const id = S.currentMemberId(req), member = id ? await store.getJSON('member:' + id) : null;
        if (!member) return json({ error: '로그인이 필요합니다.' }, 401);
        const nickname = normNick(body.nickname), name = String(body.name || '').trim().slice(0, 40), phone = member.phone || digits(body.phone);
        if (!NICK_RE.test(nickname)) return json({ error: '닉네임은 한글·영문·숫자 2~20자로 적어 주세요.' }, 400);
        if (!name || !PHONE_RE.test(phone)) return json({ error: '이름과 휴대폰 번호를 확인해 주세요.' }, 400);
        if (!member.consentAt && body.consent !== true) return json({ error: '개인정보 수집·이용에 동의해주세요.' }, 400);
        const owner = await store.getJSON('index:nick:' + nickname.toLowerCase());
        if (owner && owner !== member.id) return json({ error: '이미 사용 중인 닉네임입니다.' }, 409);
        if (member.nickname && member.nickname.toLowerCase() !== nickname.toLowerCase()) await store.del('index:nick:' + member.nickname.toLowerCase());
        Object.assign(member, { name, phone, nickname, consentAt: member.consentAt || new Date().toISOString() });
        if (Array.isArray(body.interests)) Object.assign(member, { interests: cleanInterests(body.interests), interestsAt: new Date().toISOString() });
        if (typeof body.note === 'string') member.note = cleanNote(body.note);
        await store.setJSON('member:' + member.id, member);
        await store.setJSON('index:nick:' + nickname.toLowerCase(), member.id);
        return json({ authenticated: true, provider: member.provider, member: publicMember(member) });
      }
    }

    if (method === 'GET' && route === '/materials') {
      const id = S.currentMemberId(req), member = id ? await store.getJSON('member:' + id) : null;
      if (!member?.nickname) return json({ error: '회원 전용 자료입니다.' }, 401);
      return json(FULL_MATERIALS);
    }
    return json({ error: 'not found' }, 404);
  } catch (error) {
    console.error('[account]', error);
    // 원인 추적용: 오류를 저장소에 남겨 둔다(관리자가 읽어 원인 확인). 실패해도 무시.
    try { await store.setJSON('errlog:' + Date.now(), { route, method, msg: String(error?.message || error), stack: String(error?.stack || '').slice(0, 1800), at: new Date().toISOString() }); } catch {}
    return json({ error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.' }, 500);
  }
}
export const config = { path: '/.netlify/functions/account/*' };
