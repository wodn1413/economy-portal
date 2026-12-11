// 익명 접속 기록(모든 페이지) + 회원 현황 띠(있는 페이지에서만 표시). 1분마다 갱신.
(() => {
  'use strict';
  const API = '/.netlify/functions/site-stats';
  const host = document.getElementById('member-strip'); // 없을 수도 있음(띠 제거됨) → 그래도 접속 기록은 함
  const n = v => Number.isSafeInteger(v) ? v.toLocaleString('ko-KR') : '—';
  if (host) host.innerHTML = `<div class="cm-strip panel-card"><img src="/assets/img/q-study.svg" alt="" width="56" height="56">
    <div class="cm-text"><strong>가입 회원 <b data-cm="members">—</b>명</strong><span>오늘 새로 가입 <b data-cm="today">—</b>명 · 지금 보고 있는 분 약 <b data-cm="activeBrowsers">—</b>명</span></div>
    <button class="btn btn-lg" type="button" data-guest-only onclick="showSignIn('signup')">무료 회원가입</button></div>`;
  let busy = false;
  async function refresh() {
    if (document.hidden || busy) return; busy = true;
    try {
      const priv = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
      const res = await fetch(API, { method: priv ? 'GET' : 'POST', headers: priv ? {} : { 'X-SI-Presence': '1' }, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw 0; const d = await res.json();
      if (host) for (const k of ['members', 'today', 'activeBrowsers']) { const el = host.querySelector(`[data-cm="${k}"]`); if (el) el.textContent = n(d[k]); }
    } catch {} finally { busy = false; }
  }
  refresh(); setInterval(refresh, 60000);
})();
