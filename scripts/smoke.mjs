// 함수 동작 확인: 세션→추천코드→닉네임 확인→가입(휴대폰·관심 항목)→자료 열람→로그아웃→휴대폰 로그인→관리자 회원 목록
import { spawn } from 'node:child_process';
process.env.PORT = '8899'; process.env.SITE_URL = 'http://localhost:8899'; process.env.LOCAL_STORE_FILE = '.data/smoke-store.json';
process.env.REFERRALS = '{"db-3tc93":"정석"}'; process.env.KAKAO_REST_API_KEY = 'dummy-rest-key'; process.env.ADMIN_PASSWORD = 'admin-test-pw';
import('node:fs').then(fs => fs.rmSync('.data/smoke-store.json', { force: true }));
const server = spawn(process.execPath, ['scripts/dev.mjs'], { stdio: 'inherit', env: process.env });
await new Promise(r => setTimeout(r, 800));
const B = 'http://localhost:8899/.netlify/functions/account';
let jar = {}; const cookieHeader = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
async function call(path, body, extra = {}) {
  const res = await fetch(B + path, { method: body ? 'POST' : 'GET', redirect: 'manual', headers: { cookie: cookieHeader(), ...(body ? { 'content-type': 'application/json', 'x-si-csrf': extra.csrf || '' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of res.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) jar[k] = v; else delete jar[k]; }
  return res;
}
const assert = (c, msg) => { if (!c) { console.error('✗ ' + msg); server.kill(); process.exit(1); } console.log('✓ ' + msg); };
try {
  let r = await call('/session'); let s = await r.json(); assert(r.ok && s.authenticated === false && s.csrf, '세션: 비로그인 + CSRF 발급');
  const csrf = s.csrf;
  r = await call('/referral?ref=db-3tc93'); assert((await r.json()).label === '정석', '추천 코드 db-3tc93 → 정석');
  r = await call('/referral?ref=nope'); assert((await r.json()).slug === null, '없는 추천 코드 → null');
  r = await call('/nickname?value=테스터'); assert((await r.json()).available === true, '닉네임 사용 가능');
  r = await call('/register', { name: '홍길동', phone: '010-0000-0000', nickname: '가짜번호', interests: ['주식 공부 전자책'], consent: true }, { csrf }); assert(r.status === 400, '가짜 휴대폰 번호 → 400');
  r = await call('/register', { password: 'pass234', passwordConfirm: 'pass234', name: '홍길동', phone: '010-2938-4756', nickname: '테스터', interests: ['주식 공부 전자책', '내 종목 차트 직접 보기', '가짜항목'], note: '반도체가 궁금해요', consent: true, age14: true, marketing: true, ref: 'db-3tc93' }); assert(r.status === 403, 'CSRF 없는 POST 는 403');
  r = await call('/register', { password: 'pass234', passwordConfirm: 'pass234', name: '홍길동', phone: '010-2938-4756', nickname: '테스터', interests: ['주식 공부 전자책', '내 종목 차트 직접 보기', '가짜항목'], note: '반도체가 궁금해요', consent: true, age14: true, marketing: true, ref: 'db-3tc93' }, { csrf }); s = await r.json(); assert(r.ok && s.member.nickname === '테스터' && s.member.interests.join() === '주식 공부 전자책,내 종목 차트 직접 보기', '가입 성공 (관심 항목 저장, 없는 항목은 제외)');
  r = await call('/register', { ...({ password: 'pass234', passwordConfirm: 'pass234', name: '홍길동', phone: '010-2938-4756', nickname: '테스터', interests: ['주식 공부 전자책', '내 종목 차트 직접 보기', '가짜항목'], note: '반도체가 궁금해요', consent: true, age14: true, marketing: true, ref: 'db-3tc93' }), nickname: '다른사람' }, { csrf }); assert(r.status === 409, '같은 휴대폰 번호 재가입 → 409');
  r = await call('/nickname?value=테스터'); assert((await r.json()).available === false, '가입 후 닉네임 중복 → 불가');
  r = await call('/session'); s = await r.json(); assert(s.authenticated && s.provider === 'local', '가입 후 세션 유지');
  { const saved = { ...jar }; await call('/register', { name: '탈퇴테스트', phone: '010-5821-3947', nickname: '탈퇴할사람', consent: true }, { csrf });
    let w = await call('/withdraw', { password: '0000' }, { csrf }); assert(w.status === 401, '탈퇴: 뒤 4자리 틀리면 거절');
    w = await call('/withdraw', { password: '3947' }, { csrf }); assert(w.ok, '탈퇴: 회원 정보 삭제');
    w = await call('/login', { phone: '01058213947', password: '3947' }, { csrf }); assert(w.status === 401, '탈퇴한 번호로 로그인 불가');
    jar = saved; }
  r = await call('/interests', { interests: ['AI 보조지표 해설 자료', '없는항목'] }, { csrf }); s = await r.json(); assert(r.ok && s.member.interests.join() === 'AI 보조지표 해설 자료', '가입 뒤 받고 싶은 자료 저장');
  r = await call('/materials'); s = await r.json(); assert(r.ok && s.full === true && s.days.length, '회원 전용 자료 목록 수신');
  r = await call('/logout', {}, { csrf }); r = await call('/session'); assert((await r.json()).authenticated === false, '로그아웃');
  r = await call('/materials'); assert(r.status === 401, '비회원 자료 요청 → 401');
  r = await call('/login', { phone: '010-2938-4756', password: 'wrong' }, { csrf }); assert(r.status === 401, '틀린 비밀번호 → 401');
  r = await call('/login', { phone: '01029384756', password: '4756' }, { csrf }); assert(r.ok, '휴대폰 번호 + 뒤 4자리로 로그인 성공');
  r = await call('/profile', { name: '홍길동', nickname: '새닉네임', interests: ['보조지표 보는 법'] }, { csrf }); s = await r.json(); assert(r.ok && s.member.nickname === '새닉네임' && s.member.interests[0] === '보조지표 보는 법', '회원정보 수정');
  r = await call('/start/kakao?ref=db-3tc93'); const loc = r.headers.get('location') || '';
  assert(r.status === 303 && loc.startsWith('https://kauth.kakao.com/oauth/authorize?') && loc.includes('client_id=dummy-rest-key') && loc.includes(encodeURIComponent('http://localhost:8899/.netlify/functions/account/callback/kakao')) && /state=[^&]+\.db-3tc93/.test(loc), '카카오 시작 → kauth 리다이렉트 + state 쿠키 + ref 전달');
  assert(jar['si-state'], 'state 쿠키 저장');
  r = await call('/callback/kakao?code=x&state=bad'); assert(r.status === 303 && r.headers.get('location').includes('auth=state'), '잘못된 state → auth=state 로 복귀');
  r = await fetch('http://localhost:8899/.netlify/functions/site-stats', { method: 'POST', headers: { 'x-si-presence': '1' } }); s = await r.json(); assert(s.members === 1 && s.activeBrowsers === 1, '회원 현황 집계 (회원 1, 접속 1)');
  r = await fetch('http://localhost:8899/.netlify/functions/naver-news?category=economy'); s = await r.json(); assert(r.ok && s.unavailable && !s.items.length && !JSON.stringify(s).includes('샘플'), '검색 API 키 없으면 빈 목록(샘플 노출 안 함)');
  r = await fetch('http://localhost:8899/.netlify/functions/naver-news?category=nope'); assert(r.status === 400, '없는 뉴스 분류 → 400');
  const A = 'http://localhost:8899/.netlify/functions/admin';
  r = await fetch(A + '/members'); assert(r.status === 401, '관리자: 로그인 없이 회원 목록 → 401');
  r = await fetch(A + '/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin': '1' }, body: JSON.stringify({ password: 'nope' }) }); assert(r.status === 401, '관리자: 틀린 비밀번호 → 401');
  r = await fetch(A + '/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'admin-test-pw' }) }); assert(r.status === 400, '관리자: x-admin 헤더 없는 POST 거부');
  r = await fetch(A + '/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin': '1' }, body: JSON.stringify({ password: 'admin-test-pw' }) });
  const adm = (r.headers.getSetCookie?.() || [])[0]?.split(';')[0]; assert(r.ok && adm, '관리자 로그인');
  r = await fetch(A + '/members', { headers: { cookie: adm } }); s = await r.json(); assert(r.ok && s.members.length === 1 && s.members[0].phone === '01029384756' && s.members[0].referral === '정석' && !('passwordHash' in s.members[0]), '관리자: 회원 목록 (비밀번호 제외)');
  r = await fetch(A + '/stats', { headers: { cookie: adm } }); s = await r.json(); assert(r.ok && typeof s.members === 'number' && Array.isArray(s.days), '관리자: 방문자 통계 조회');
  r = await fetch(A + '/members.csv', { headers: { cookie: adm } }); const csv = await r.text(); assert(r.ok && csv.includes('010-2938-4756') && csv.includes('보조지표 보는 법') && csv.includes('개인정보 동의 일시') && csv.includes('번호 확인'), '관리자: CSV 다운로드(동의 기록 포함)');
  r = await fetch(A + '/members', { headers: { cookie: 'si-session=' + jar['si-session'] } }); assert(r.status === 401, '관리자: 일반 회원 쿠키로는 접근 불가');
  r = await fetch('http://localhost:8899/.netlify/functions/daily-issues?date=2020-01-01'); assert(r.status === 400, '날짜별 정리: 한 달보다 오래된 날짜 → 400');
  r = await fetch('http://localhost:8899/.netlify/functions/daily-issues?date=x'); assert(r.status === 400, '날짜별 정리: 잘못된 날짜 → 400');
  r = await fetch('http://localhost:8899/.netlify/functions/stock-data?code=abc'); assert(r.status === 400, '잘못된 종목 번호 → 400');
  for (const p of ['/', '/news', '/library', '/research', '/calendar', '/hot-topics', '/stocks', '/admin']) { r = await fetch('http://localhost:8899' + p); assert(r.ok && (await r.text()).includes('<main'), '페이지 ' + p); }
  console.log('\n모든 스모크 테스트 통과');
} finally { server.kill(); }
