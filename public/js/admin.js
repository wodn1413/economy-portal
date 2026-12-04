// 관리자: 회원 목록 보기 · 검색 · 관심 항목 통계 · CSV 다운로드 · 삭제
(() => {
  'use strict';
  const API = '/.netlify/functions/admin', $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const phone = p => p.length === 11 ? `${p.slice(0, 3)}-${p.slice(3, 7)}-${p.slice(7)}` : p;
  const INTERESTS = ['보조지표 보는 법', '주식 공부 전자책', '반도체·ETF 산업 공부', '내 종목 차트 직접 보기', '2027년 시장·산업 전망 자료'];
  let all = [];
  const call = (path, body) => fetch(API + path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin': '1' }, body: JSON.stringify(body) });
  const show = logged => { $('adm-login').hidden = logged; $('adm-main').hidden = !logged; $('adm-logout').hidden = !logged; if (!logged) $('adm-pw').focus(); };
  async function load() {
    const r = await call('/members'); if (r.status === 401) return show(false);
    const d = await r.json(); if (!r.ok) { show(false); $('adm-login-msg').textContent = d.error; return; }
    all = d.members; show(true);
    call('/stats').then(r => r.ok ? r.json() : null).then(st => { if (!st) return;
      $('adm-active').textContent = `지금 보는 분 약 ${st.activeNow}명`;
      const mx = Math.max(1, ...st.days.map(x => x.n));
      $('adm-vbars').innerHTML = st.days.length ? st.days.map(x => { const d = x.date.slice(5).replace('-', '/'); return `<div class="adm-vbar"><span>${d}</span><i style="--w:${x.n / mx * 100}%"></i><b>${x.n.toLocaleString('ko-KR')}명</b></div>`; }).join('') : '<p class="empty">아직 방문 기록이 없어요.</p>'; }).catch(() => {});
    $('adm-asof').textContent = '불러온 시각 ' + new Date(d.asOf).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
    const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), week = new Date(Date.now() + 9 * 36e5 - 6 * 864e5).toISOString().slice(0, 10);
    $('adm-stats').innerHTML = [['전체 회원', all.length], ['오늘 가입', all.filter(m => m.createdKST.startsWith(today)).length], ['최근 7일', all.filter(m => m.createdKST.slice(0, 10) >= week).length], ['확인 필요 회원', all.filter(m => m.suspect).length]].map(([k, v]) => `<div class="panel-card"><small>${k}</small><b>${v.toLocaleString('ko-KR')}명</b></div>`).join('');
    const max = Math.max(1, ...INTERESTS.map(x => all.filter(m => m.interests.includes(x)).length));
    $('adm-bars').innerHTML = INTERESTS.map(x => { const n = all.filter(m => m.interests.includes(x)).length; return `<div class="adm-bar"><span>${esc(x)}</span><i style="--w:${n / max * 100}%"></i><b>${n}명</b></div>`; }).join('');
    $('adm-filter').innerHTML = '<option value="">관심 항목 전체</option>' + INTERESTS.map(x => `<option>${esc(x)}</option>`).join('');
    draw();
  }
  function draw() {
    const q = $('adm-q').value.trim().toLowerCase().replace(/-/g, ''), f = $('adm-filter').value, sus = $('adm-suspect-only').checked;
    const list = all.filter(m => (!f || m.interests.includes(f)) && (!sus || m.suspect) && (!q || [m.name, m.nickname, m.phone].some(v => String(v).toLowerCase().includes(q))));
    $('adm-count').textContent = `${list.length}명 표시 중`;
    $('adm-list').innerHTML = list.length ? list.map(m => `<article class="panel-card adm-card${m.suspect ? ' is-sus' : ''}">
      <div class="adm-card-head"><div><b>${esc(m.name)}</b> <span>(${esc(m.nickname)})</span></div><time>${esc(m.createdKST)}</time></div>
      <a class="adm-phone" href="tel:${esc(m.phone)}">${esc(phone(m.phone)) || '-'}</a>
      <div class="adm-pick"><b>받고 싶은 자료</b>${m.interestsKST ? `<small>${esc(m.interestsKST)} 선택</small>` : ''}</div><div class="adm-tags">${m.interests.map(x => `<span>${esc(x)}</span>`).join('') || '<em>아직 안 고름</em>'}</div>
      ${m.note ? `<p class="adm-note">“${esc(m.note)}”</p>` : ''}
      ${m.suspect ? `<p class="adm-suspect">⚠ ${esc(m.suspectReason || '확인 필요')} — 실제 회원이 아닌 것 같으면 삭제하세요.</p>` : ''}
      ${m.expired ? '<p class="adm-expired">⏳ 가입 후 30일이 지나 만료됨 — 다시 가입해야 볼 수 있어요.</p>' : ''}
      <p class="adm-consent">개인정보 동의 ${esc(m.consentKST || '기록 없음')} · 가입 IP ${esc(m.ip || '기록 없음')}</p>
      <div class="adm-card-foot"><small>${m.referral ? '추천인: ' + esc(m.referral) : ''}</small><button data-del="${esc(m.id)}" data-name="${esc(m.name)}">삭제</button></div></article>`).join('') : '<p class="empty">아직 가입한 회원이 없어요.</p>';
  }
  $('adm-form').onsubmit = async e => {
    e.preventDefault(); $('adm-login-msg').textContent = '확인 중…';
    const r = await call('/login', { password: $('adm-pw').value }), d = await r.json().catch(() => ({}));
    if (!r.ok) { $('adm-login-msg').textContent = d.error || '로그인하지 못했어요.'; return; }
    $('adm-pw').value = ''; $('adm-login-msg').textContent = ''; load();
  };
  $('adm-logout').onclick = async () => { await call('/logout', {}); all = []; show(false); };
  $('adm-q').oninput = draw; $('adm-filter').onchange = draw; $('adm-suspect-only').onchange = draw;
  $('adm-list').onclick = async e => {
    const b = e.target.closest('button[data-del]'); if (!b) return;
    if (!confirm(`${b.dataset.name} 회원을 삭제할까요? 되돌릴 수 없어요.`)) return;
    const r = await call('/delete', { id: b.dataset.del }); if (r.ok) { all = all.filter(m => m.id !== b.dataset.del); draw(); } else alert((await r.json().catch(() => ({}))).error || '삭제하지 못했어요.');
  };
  load().catch(() => show(false));
})();
