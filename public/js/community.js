// 회원 현황 띠: 함께 공부하는 회원 수 · 오늘 가입 (1분마다 갱신)
(() => {
  'use strict';
  const API = '/.netlify/functions/room-community';
  const host = document.getElementById('community'); if (!host) return;
  const n = v => Number.isSafeInteger(v) ? v.toLocaleString('ko-KR') : '—';
  host.innerHTML = `<div class="cm-strip glass-card"><img src="/assets/img/q-study.svg" alt="" width="56" height="56">
    <div class="cm-text"><strong>함께 공부하는 회원 <b data-cm="members">—</b>명</strong><span>오늘 새로 가입 <b data-cm="today">—</b>명 · 지금 보고 있는 분 약 <b data-cm="activeBrowsers">—</b>명</span></div>
    <button class="btn btn-lg" type="button" data-guest-only onclick="openAuthModal('signup')">무료 회원가입</button></div>`;
  let busy = false;
  async function refresh() {
    if (document.hidden || busy) return; busy = true;
    try { const priv = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
      const res = await fetch(API, { method: priv ? 'GET' : 'POST', headers: priv ? {} : { 'X-Room-Presence': '1' }, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw 0; const d = await res.json();
      for (const k of ['members', 'today', 'activeBrowsers']) host.querySelector(`[data-cm="${k}"]`).textContent = n(d[k]);
    } catch {} finally { busy = false; }
  }
  refresh(); setInterval(refresh, 60000);
})();
