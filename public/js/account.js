// 회원 다이얼로그: 가입(이름·닉네임·휴대폰·관심 항목), 휴대폰 번호 로그인, 회원정보 수정, 마이페이지, 추천(ref) 코드 처리
// (카카오 로그인은 화면에서 숨김. 서버 코드는 남아 있어 나중에 다시 켤 수 있음)
(() => {
  'use strict';
  const endpoint = '/.netlify/functions/account';
  const K = window.KAKAO_ICON;
  let state = null, busy = false, mode = 'signup', source = null, providerStarting = false, waitTimer = null;
  const incomingRef = new URL(location.href).searchParams.get('ref');
  // 추천 코드 확인(가입·카카오 시작 전에 완료를 기다림)
  const referralReady = request('/referral' + (incomingRef ? '?ref=' + encodeURIComponent(incomingRef) : '')).then(d => { source = d; window.SI_REFERRAL = d.slug; window.keepRefLinks?.(); if (d.label && !sessionStorage.getItem('si-ref-toast')) { showToast(`${d.label}님의 추천으로 방문하셨습니다.`); try { sessionStorage.setItem('si-ref-toast', '1'); } catch {} } return null; }).catch(e => e);

  const dialog = document.createElement('dialog'); dialog.id = 'member-dialog'; dialog.setAttribute('aria-labelledby', 'member-title');
  dialog.innerHTML = `<div class="dialog-box"><div class="dialog-head"><h2 id="member-title">무료 회원가입</h2><button class="hd-btn" id="member-close" aria-label="닫기">✕</button></div><p id="member-message" class="member-message" role="status" aria-live="polite"></p><div id="member-content"></div></div>`;
  document.body.append(dialog);
  const content = dialog.querySelector('#member-content'), message = dialog.querySelector('#member-message'), title = dialog.querySelector('#member-title');
  dialog.querySelector('#member-close').onclick = () => dialog.close();
  const notice = (t, s = 'pending') => { message.textContent = t; message.dataset.state = s; };

  async function request(path, body) {
    const res = await fetch(endpoint + path, { credentials: 'same-origin', cache: 'no-store', ...(body === undefined ? { signal: AbortSignal.timeout(10000) } : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SI-CSRF': state?.csrf || '' }, body: JSON.stringify(body) }) });
    let data; try { data = await res.json(); } catch { throw new Error('로그인 서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.'); }
    if (!res.ok) { const e = new Error(data.error || '저장하지 못했습니다. 다시 시도해주세요.'); e.data = data; throw e; } return data;
  }
  function waiting(h, p) {
    clearTimeout(waitTimer); title.textContent = '로그인'; notice('');
    content.innerHTML = `<div class="auth-wait"><div class="auth-mark">${K}</div><h3>${h}</h3><p>${p}</p></div><div id="auth-wait-help" hidden style="text-align:center;font-size:12px;color:var(--muted)"><p>연결이 조금 길어지고 있어요.</p><button id="member-retry" class="btn btn-ghost btn-sm">다시 시도</button></div>`;
    waitTimer = setTimeout(() => { const h = content.querySelector('#auth-wait-help'); if (h) h.hidden = false; }, 8000);
  }
  // 헤더 우측 로그인/회원 메뉴
  function nav() {
    let preview = false; try { preview = localStorage.getItem('si-preview') === '1'; } catch {}
    const was = document.body.classList.contains('is-member'), now = Boolean(state?.authenticated && state.member?.nickname) || preview;
    document.body.classList.toggle('is-member', now); document.body.classList.add('member-known');
    try { if (now) { sessionStorage.setItem('si-auth', '1'); localStorage.setItem('si-member', '1'); } else { sessionStorage.removeItem('si-auth'); localStorage.setItem('si-member', '0'); } } catch {}
    if (was !== now || !nav.fired) { nav.fired = true; window.dispatchEvent(new CustomEvent('member-change', { detail: state })); }
    window.onMemberChange?.(state);
    document.querySelectorAll('[data-member-save]').forEach(el => { el.hidden = !state?.authenticated; }); document.querySelectorAll('[data-guest-only]').forEach(el => { el.hidden = Boolean(state?.authenticated); });
    const box = document.getElementById('hd-auth'); if (!box) return;
    if (state?.authenticated) {
      box.innerHTML = `<details id="member-menu" class="member-menu"><summary>${escH(state.member?.nickname || state.member?.name || '내 계정')}님</summary><div class="member-menu-panel"><span class="member-menu-label">내 계정</span><button id="menu-mypage">마이페이지 <span>→</span></button><button id="menu-materials">전체 자료실 <span>→</span></button><button id="menu-logout">로그아웃</button></div></details>`;
      box.querySelector('#menu-mypage').onclick = () => open('account');
      box.querySelector('#menu-materials').onclick = () => { if (state.member?.nickname) goStudy(); else open('profile'); };
      box.querySelector('#menu-logout').onclick = logout;
    } else {
      box.innerHTML = `<button class="btn btn-ghost btn-sm" id="member-nav-login">로그인</button><button class="btn btn-sm" id="member-nav-signup">회원가입</button>`;
      box.querySelector('#member-nav-login').onclick = () => open('login'); box.querySelector('#member-nav-signup').onclick = () => open('signup');
    }
  }
  async function logout() { try { await request('/logout', {}); state = await request('/session'); mode = 'login'; nav(); if (!dialog.open) dialog.showModal(); render(); notice('로그아웃했습니다.', 'success'); } catch (e) { notice(e.message, 'error'); } }
  function account() {
    title.textContent = '마이페이지'; const m = state.member, kakao = state.provider === 'kakao';
    content.innerHTML = `<div class="account-cover"><div class="account-hero"><span class="avatar">${(m.nickname || '?').slice(0, 1)}</span><div><strong>${escH(m.nickname)}님</strong><span class="pill">회원</span></div></div><p style="margin:0;font-size:13px;color:var(--muted)">관심 있는 뉴스와 필요한 자료를 한곳에서.</p></div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:14px"><span>내 프로필</span><button id="account-profile" style="font-size:12px;color:var(--accent)">회원정보 수정 ↗</button></div>
      <dl class="account-info"><dt>이름</dt><dd>${escH(m.name) || '-'}</dd><dt>휴대폰 번호</dt><dd>${(m.phone || '').replace(/^(\d{3})\d+(\d{4})$/, '$1-****-$2') || '-'}</dd><dt>받고 싶은 자료</dt><dd>${(m.interests || []).map(v => escH(ITEMS.find(x => x.v === v)?.t || v)).join(', ') || '아직 안 골랐어요'} <button id="account-pick" class="link-btn">다시 고르기 ›</button></dd></dl>
      <div class="account-actions"><button id="account-scraps"><i>☆</i><strong>내 스크랩</strong><span>이 브라우저에 저장한 기사</span></button><button id="account-materials"><i>▤</i><strong>나의 자료실</strong><span>날짜별 시황 · 전자책 · 고정 자료</span></button></div>
      <div class="account-bottom"><span>${window.SITE_CONFIG.siteName}</span><button id="account-logout">로그아웃</button></div>
      <details class="withdraw"><summary>회원 탈퇴</summary><p>탈퇴하면 이름·닉네임·휴대폰 번호·고른 자료 등 회원 정보가 <b>바로 지워지고 되돌릴 수 없어요.</b> 이 기기에 저장된 관심 종목·스크랩은 그대로 남아요.</p>
        <label for="wd-pw">본인 확인: 휴대폰 번호 뒤 4자리</label><input id="wd-pw" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="뒤 4자리">
        <button type="button" id="account-withdraw" class="btn btn-ghost btn-block wd-btn">회원 탈퇴하기</button></details>`;
    content.querySelector('#account-profile').onclick = () => { mode = 'profile'; render(); };
    content.querySelector('#account-pick').onclick = () => { dialog.close(); showPicker(false); };
    content.querySelector('#account-scraps').onclick = () => { location.href = pageURL('/news', { category: '스크랩' }); };
    content.querySelector('#account-materials').onclick = () => { dialog.close(); goStudy(); };
    content.querySelector('#account-logout').onclick = logout;
    content.querySelector('#account-withdraw').onclick = async () => {
      const pw = content.querySelector('#wd-pw').value.trim(); if (!/^\d{4}$/.test(pw)) { notice('휴대폰 번호 뒤 4자리를 넣어 주세요.', 'error'); return; }
      if (!confirm('정말 탈퇴할까요? 회원 정보가 바로 지워지고 되돌릴 수 없어요.')) return;
      try { await request('/withdraw', { password: pw }); state = await request('/session'); mode = 'signup'; nav(); render(); notice('탈퇴가 끝났어요. 그동안 이용해 주셔서 감사합니다.', 'success'); }
      catch (e) { notice(e.message, 'error'); } };
  }
  // ── 가입 직후(홈 화면) "잠깐! 받고 싶은 자료를 골라 주세요" 창 ──
  function showPicker(first) {
    if (first && document.body.dataset.page !== 'home') { try { sessionStorage.setItem('si-pick', '1'); } catch {} location.href = '/'; return; }
    let pd = document.getElementById('pick-dialog');
    if (!pd) { pd = document.createElement('dialog'); pd.id = 'pick-dialog'; pd.className = 'dialog pick-dialog'; pd.setAttribute('aria-labelledby', 'pick-title'); document.body.appendChild(pd); }
    const mine = new Set([...(state?.member?.interests || []), ...(first ? AUTO : [])]);
    const chooseView = () => {
      pd.innerHTML = `<form method="dialog" class="dialog-box member-form pick-form pick-choose">
        ${first ? '' : '<button type="button" class="pick-x" aria-label="닫기">✕</button>'}
        <h2 id="pick-title">무엇이 필요하세요?</h2><p class="pick-sub">받고 싶은 자료를 <b>여러 개</b> 골라 주세요. 골라 주시면 맞춰서 준비해 드려요.</p>
        <fieldset class="interest-box ic-grid">${ITEMS.map(x => `<label class="ic-card"><input type="checkbox" name="interests" value="${escH(x.v)}" ${mine.has(x.v) ? 'checked' : ''}>${icon(x)}<span class="ic-t">${escH(x.t)}</span><i class="ic-box" aria-hidden="true"></i></label>`).join('')}</fieldset>
        <p class="pick-msg" role="status"></p>
        <label class="pick-confirm"><input type="checkbox" id="pick-ok"><span>실제로 자료를 받아보실 분만 신청해 주세요. 연락이 닿지 않거나 확인되지 않은 번호, 중복·허위 신청은 부득이 취소될 수 있어요. 이해했어요 🙂</span></label>
        <button type="submit" class="btn btn-block">선택 완료</button></form>`;
      pd.querySelector('.pick-x')?.addEventListener('click', () => pd.close());
      const form = pd.querySelector('form'), msg = pd.querySelector('.pick-msg');
      form.onsubmit = async e => { e.preventDefault();
        const v = [...new Set([...form.querySelectorAll('input[name=interests]:checked')].map(x => x.value).concat(first ? AUTO : []))];
        if (!v.length) { msg.textContent = '하나 이상 골라 주세요.'; msg.dataset.state = 'error'; return; }
        if (!form.querySelector('#pick-ok')?.checked) { msg.textContent = '아래 안내에 체크해 주세요 🙂'; msg.dataset.state = 'error'; return; }
        const btn = form.querySelector('[type=submit]'); btn.disabled = true; msg.textContent = '저장 중…'; msg.dataset.state = '';
        try { const r = await request('/interests', { interests: v }); state = { ...state, ...r }; pd.close(); window.showToast?.('받고 싶은 자료를 저장했어요. 감사합니다!'); }
        catch (e2) { msg.textContent = e2.message; msg.dataset.state = 'error'; btn.disabled = false; } };
    };
    if (first) {
      // 1단계: 작은 안내창
      pd.innerHTML = `<div class="dialog-box pick-intro">
        <div class="pick-emoji" aria-hidden="true">🎁</div>
        <h2 id="pick-title">잠깐! 필요한 게 있으신가요?</h2>
        <p class="pick-sub">${escH(state?.member?.nickname || '')}님, 가입을 환영해요!<br>받고 싶은 자료를 고르시면 맞춰서 준비해 드릴게요.<br><small>전자책과 소통방 입장은 이미 신청돼 있어요.</small></p>
        <button type="button" class="btn btn-block pick-go">필요한 자료 고르기 →</button></div>`;
      pd.querySelector('.pick-go').onclick = chooseView;
    } else chooseView();
    pd.addEventListener('cancel', e => { if (first) e.preventDefault(); });
    if (!pd.open) pd.showModal();
  }
  window.showPicker = showPicker;
  function success(result, joined) {
    state = { ...state, ...result }; nav();
    if (joined) { dialog.close();
      // 가입하면 전자책·소통방은 자동 신청(고르는 창에서 나가도 기록에 남게)
      const base = [...new Set([...(state?.member?.interests || []), ...AUTO])];
      request('/interests', { interests: base }).then(r => { state = { ...state, ...r }; }).catch(() => {});
      showPicker(true); return; }
    notice('회원 정보가 저장됐습니다.', 'success');
    content.innerHTML = `<p style="font-size:14px">뉴스와 자료를 자유롭게 볼 수 있습니다.</p><button class="btn btn-block" id="member-view">전체 자료 보기 →</button>`;
    content.querySelector('#member-view').onclick = () => { dialog.close(); goStudy(); };
  }
  // 가입할 때 고르는 자료 (v: 저장되는 이름 — 바꾸면 기존 회원 기록과 달라지니 그대로 둘 것, t: 화면 제목, c: 아이콘 색, i: 아이콘)
  const IC = {
    book: '<path d="M8 11c3-1.5 6-1.5 8 0v18c-2-1.5-5-1.5-8 0zM32 11c-3-1.5-6-1.5-8 0v18c2-1.5 5-1.5 8 0z" fill="#fff"/><path d="M11 15h3M11 19h3M26 15h3M26 19h3" stroke="#E8590C" stroke-width="1.6" stroke-linecap="round"/><circle cx="31" cy="29" r="5" fill="#FFD43B"/><path d="m28.8 29 1.6 1.6 2.9-3" stroke="#E8590C" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    chart: '<path d="M9 28l7-7 5 4 10-11" stroke="#2BD47D" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 14h5v5" stroke="#2BD47D" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.3" fill="#9AE6B4"/><circle cx="31" cy="30" r="1.6" fill="#FCD34D"/>',
    chat: '<path d="M9 12h22a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H18l-6 5v-5H9a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3z" fill="#1F2937"/><circle cx="15" cy="20" r="1.8" fill="#FCD34D"/><circle cx="20" cy="20" r="1.8" fill="#FCD34D"/><circle cx="25" cy="20" r="1.8" fill="#FCD34D"/>',
    kakao: '<path d="M20 9c-7 0-12.5 4.3-12.5 9.6 0 3.4 2.3 6.4 5.8 8.1l-1.4 5 5.5-3.6c.9.1 1.7.2 2.6.2 7 0 12.5-4.3 12.5-9.7S27 9 20 9z" fill="#3C1E1E"/><path d="M14 17h12M14 21h8" stroke="#FEE500" stroke-width="2" stroke-linecap="round"/>',
    ai: '<rect x="10" y="20" width="4" height="10" rx="1" fill="#fff"/><rect x="17" y="16" width="4" height="14" rx="1" fill="#C4B5FD"/><rect x="24" y="11" width="4" height="19" rx="1" fill="#fff"/><text x="9" y="15" font-size="7" font-weight="900" fill="#FDE68A" font-family="sans-serif">AI</text>',
    bell: '<path d="M20 9a7 7 0 0 0-7 7v6l-3 4h20l-3-4v-6a7 7 0 0 0-7-7z" fill="#fff"/><path d="M17 29a3 3 0 0 0 6 0" fill="#fff"/><circle cx="28" cy="11" r="3.5" fill="#FCD34D"/>',
    search: '<circle cx="18" cy="18" r="8" stroke="#fff" stroke-width="3" fill="none"/><path d="m24 24 7 7" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><path d="m14.5 18.5 2.5 2.5 4.5-5" stroke="#FCD34D" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    candle: '<path d="M13 9v22M27 11v20M20 13v14" stroke="#fff" stroke-width="1.6"/><rect x="10.5" y="14" width="5" height="11" rx="1" fill="#FCA5A5"/><rect x="24.5" y="16" width="5" height="9" rx="1" fill="#93C5FD"/><rect x="17.5" y="16" width="5" height="7" rx="1" fill="#fff"/>',
    chip: '<rect x="12" y="12" width="16" height="16" rx="2" fill="#fff"/><rect x="16" y="16" width="8" height="8" rx="1" fill="#60A5FA"/><path d="M15 9v3M20 9v3M25 9v3M15 28v3M20 28v3M25 28v3M9 15h3M9 20h3M9 25h3M28 15h3M28 20h3M28 25h3" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'
  };
  const ITEMS = [
    { v: '주식 공부 전자책', t: '주식 공부 전자책 무료받기', c: '#E8590C', i: 'book' },
    { v: '관심 종목 분석 자료', t: '관심 종목 분석 자료 받기', c: '#0E7490', i: 'chart' },
    { v: '2027년 시장·산업 전망 자료', t: '2027년 국내·해외 시장·산업 전망 자료 (무료)', c: '#0E1A33', i: 'chart' },
    { v: '주식 공부 소통방', t: '주식 공부 소통방 입장 (무료)', c: '#F5B82E', i: 'chat' },
    { v: '카카오톡 연동 템플릿', t: '카카오톡 연동 템플릿 받기', c: '#FEE500', i: 'kakao' },
    { v: '보조지표 보는 법', t: '보조지표 보는 법', c: '#0F9D58', i: 'candle' },
    { v: 'AI 보조지표 해설 자료', t: 'AI 보조지표 해설 받기', c: '#6D4AE0', i: 'ai' },
    { v: '반도체·ETF 산업 공부', t: '반도체·ETF 산업 공부', c: '#2563EB', i: 'chip' },
    { v: '반도체 업종 뉴스·공시 알림', t: '반도체 업종 뉴스·공시 알림 받기', c: '#E03131', i: 'bell' },
    { v: '내 종목 차트 직접 보기', t: '내 종목 차트·수급 직접 보기', c: '#0C9488', i: 'search' }
  ];
  const INTERESTS = ITEMS.map(x => x.v);
  const AUTO = ['주식 공부 전자책', '주식 공부 소통방']; // 가입하면 자동으로 신청되는 자료
  const icon = x => `<svg class="ic-ico" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="${x.c}"/>${IC[x.i]}</svg>`;
  const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const phoneFmt = v => { const d = String(v || '').replace(/\D/g, '').slice(0, 11); return d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`; };
  function render() {
    clearTimeout(waitTimer); const auth = state?.authenticated; notice('');
    if (!auth && mode === 'account') mode = 'signup';
    if (auth && state.member?.nickname && mode !== 'profile') { account(); return; }
    const login = mode === 'login' && !auth, signup = !auth && !login, m = state?.member || {};
    title.textContent = auth ? '내 회원 정보' : login ? '로그인' : '회원가입';
    const mine = new Set(m.interests || []);
    content.innerHTML = `<form id="member-form" class="member-form big-form" novalidate>
      ${login ? `<label for="m-phone">휴대폰 번호</label><input id="m-phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" required maxlength="13" placeholder="010-0000-0000">
        <label for="m-pw">비밀번호 <small>휴대폰 번호 뒤 4자리</small></label><input type="password" id="m-pw" name="password" inputmode="numeric" autocomplete="current-password" required maxlength="4" placeholder="예: 010-1234-5678 이면 5678">`
      : `<label for="m-name">이름</label><input id="m-name" name="name" autocomplete="name" required maxlength="40" placeholder="예: 홍길동">
        <label for="m-nick">닉네임 <small>사이트에서 보이는 이름</small></label><input id="m-nick" name="nickname" autocomplete="nickname" required minlength="2" maxlength="20" placeholder="한글·영문·숫자 2~20자"><p id="nick-status" class="field-note" role="status"></p>
        ${signup ? `<label for="m-phone">휴대폰 번호 <small>로그인할 때 써요</small></label><input id="m-phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" required maxlength="13" placeholder="010-0000-0000">
        <p class="field-note pw-note">🔑 비밀번호는 따로 정하지 않아요. 로그인할 때 <b>휴대폰 번호 뒤 4자리</b>를 넣으면 돼요.</p>` : `<p class="field-note">휴대폰 번호: ${escH(phoneFmt(m.phone))} (로그인 번호는 바꿀 수 없어요)</p>`}
        ${signup ? `<details class="privacy"><summary>개인정보 수집·이용 안내 (눌러서 보기)</summary><p><b>수집 항목</b>: 이름, 닉네임, 휴대폰 번호, 관심 항목, 남기신 말, 가입 일시, 가입 시 IP 주소, 로그인용 휴대폰 번호 뒤 4자리(암호화 저장)<br><b>이용 목적</b>: 회원 확인, 자료 제공과 이용 안내, 부정 가입 방지<br><b>보유 기간</b>: 회원 탈퇴 시까지 (탈퇴하면 바로 지웁니다)<br><b>동의 거부</b>: 동의하지 않을 수 있으며, 이 경우 회원가입이 제한됩니다.</p></details><label class="consent consent-one"><input type="checkbox" id="m-consent" required><span><b class="req">[필수]</b> 개인정보 수집·이용 동의</span></label>` : ''}`}
      <button type="submit" class="btn btn-block">${login ? '로그인' : auth ? '저장하기' : '가입하기'}</button></form>
      <div class="member-options">${login ? '<span>아직 회원이 아니신가요?</span><button type="button" id="member-back">회원가입</button>' : auth ? '<button type="button" id="member-logout">로그아웃</button>' : '<span>이미 회원이신가요?</span><button type="button" id="member-login">로그인</button>'}</div>`;
    const form = content.querySelector('#member-form'), nick = form.querySelector('#m-nick'), nickStatus = form.querySelector('#nick-status'), phone = form.querySelector('#m-phone');
    if (!login) { form.querySelector('#m-name').value = m.name || ''; nick.value = m.nickname || ''; }
    if (phone) phone.addEventListener('input', () => { const c = phone.selectionStart === phone.value.length; phone.value = phoneFmt(phone.value); if (c) phone.selectionStart = phone.selectionEnd = phone.value.length; });
    if (nick) nick.addEventListener('blur', async () => { const v = nick.value.normalize('NFKC').trim(); if (!v || v === m.nickname) { nickStatus.textContent = ''; return; } try { const r = await request(`/nickname?value=${encodeURIComponent(v)}`); nickStatus.textContent = r.available ? '사용할 수 있는 닉네임이에요.' : '이미 다른 분이 쓰는 닉네임이에요.'; nickStatus.dataset.state = r.available ? 'success' : 'error'; } catch (e) { nickStatus.textContent = e.message; nickStatus.dataset.state = 'error'; } });
    form.onsubmit = async e => {
      e.preventDefault(); if (busy) return;
      const fd = new FormData(form), body = Object.fromEntries(fd);
      const fail = (msg, el) => { notice(msg, 'error'); el?.focus(); message.scrollIntoView({ block: 'nearest' }); };
      if (!login) {
        if (!body.name?.trim()) return fail('이름을 입력해 주세요.', form.querySelector('#m-name'));
        if (!/^[\w가-힣]{2,20}$/u.test(nick.value.normalize('NFKC').trim())) return fail('닉네임은 한글·영문·숫자 2~20자로 적어 주세요.', nick);
      }
      const pd = String(body.phone || '').replace(/\D/g, '');
      if (phone && !/^01[016789]\d{7,8}$/.test(pd)) return fail('휴대폰 번호를 다시 확인해 주세요. (예: 010-1234-5678)', phone);
      if (signup && window.fakePhone?.(pd)) return fail('실제로 쓰는 휴대폰 번호를 넣어 주세요. 확인되지 않는 번호는 가입이 취소될 수 있어요.', phone);
      if (login && !/^\d{4}$/.test(String(body.password || ''))) return fail('비밀번호는 휴대폰 번호 뒤 4자리 숫자예요.', form.querySelector('#m-pw'));
      if (signup) {
        if (!form.querySelector('#m-consent').checked) return fail('개인정보 수집·이용 동의에 체크해 주세요.', form.querySelector('#m-consent'));
        body.consent = true;
      }
      body.ref = source?.slug || undefined;
      busy = true; notice(login ? '로그인 중…' : auth ? '저장 중…' : '가입 처리 중…'); form.querySelector('[type=submit]').disabled = true;
      try { const err = await referralReady; if (err) throw err; success(await request(login ? '/login' : auth ? '/profile' : '/register', body), signup); notice(login ? '로그인했습니다.' : auth ? '저장했습니다.' : '가입을 환영합니다!', 'success'); }
      catch (e2) { if (e2.data?.expired) { const ph = form.querySelector('#m-phone')?.value || ''; mode = 'signup'; render(); notice(e2.message, 'error'); const np = content.querySelector('#m-phone'); if (np) np.value = ph; }
          else { notice(e2.message, 'error'); } form.querySelector('[type=submit]').disabled = false; } finally { busy = false; }
    };
    content.querySelector('#member-logout')?.addEventListener('click', logout);
  }
  // 카카오 버튼: 복귀 위치 저장 → 추천 코드 확인 완료 대기 → 서버 /start/kakao 로 이동
  content.addEventListener('click', async e => {
    const provider = e.target.closest('a.provider-kakao');
    if (provider?.href) {
      e.preventDefault(); if (providerStarting) return; providerStarting = true;
      try {
        const back = new URL(location.href); back.searchParams.delete('auth'); if (openNewsHash()) back.hash = 'news-' + openNewsHash();
        try { sessionStorage.setItem('si-auth-return', back.pathname + back.search + back.hash); } catch {}
        waiting('카카오로 연결하고 있어요', '잠시 후 카카오 로그인 화면으로 이동합니다.');
        const err = await referralReady; if (err) throw err;
        const dest = new URL(provider.href); if (source?.slug) dest.searchParams.set('ref', source.slug);
        location.assign(dest.href);
      } catch { clearTimeout(waitTimer); providerStarting = false; render(); notice('카카오에 연결하지 못했어요. 다시 눌러주세요.', 'error'); }
      return;
    }
    const id = e.target.closest('button')?.id;
    if (id === 'member-retry') { providerStarting = false; sessionReady = loadSession(); state = null; open('login'); return; }
    if (['member-register', 'member-login', 'member-back'].includes(id)) { mode = id === 'member-login' ? 'login' : 'signup'; render(); }
  });
  const openNewsHash = () => (location.hash.match(/^#news-(\d+)$/) || [])[1];
  async function open(view = 'signup') {
    document.getElementById('doc-dialog')?.close();
    mode = ['login', 'profile', 'account'].includes(view) ? view : 'signup'; if (!dialog.open) dialog.showModal(); notice('');
    if (state) { render(); return; }
    waiting('로그인을 준비하고 있어요', '곧 이어집니다. 잠시만 기다려주세요.');
    const r = await sessionReady; if (r instanceof Error) { clearTimeout(waitTimer); notice('연결이 지연되고 있어요. 다시 시도해주세요.', 'error'); content.innerHTML = '<button id="member-retry" class="provider provider-general">다시 시도</button>'; } else render();
  }
  window.showSignIn = open;
  const loadSession = () => request('/session').then(d => { state = d; nav(); maybePick(); return d; }).catch(e => e);
  function maybePick() {
    if (!state?.authenticated || !state.member?.nickname || document.body.dataset.page !== 'home') return;
    let flag = null, later = 0; try { flag = sessionStorage.getItem('si-pick'); sessionStorage.removeItem('si-pick'); later = +localStorage.getItem('si-pick-later-' + state.member.id) || 0; } catch {}
    if (flag || (!(state.member.interests || []).length && Date.now() - later > 7 * 864e5)) setTimeout(() => showPicker(Boolean(flag)), 600);
  }
  let sessionReady = loadSession();
  nav();
  // 카카오 콜백 복귀(?auth=ready | state | token | profile)
  const url = new URL(location.href), result = url.searchParams.get('auth');
  if (result) {
    url.searchParams.delete('auth'); history.replaceState(null, '', url);
    if (!dialog.open) dialog.showModal(); waiting('카카오 연결을 마무리하고 있어요', '로그인이 끝나면 이어서 안내할게요.');
    sessionReady.then(data => {
      clearTimeout(waitTimer);
      if (data instanceof Error) { notice('연결이 지연되고 있어요. 다시 시도해주세요.', 'error'); return; }
      let target = null; try { target = sessionStorage.getItem('si-auth-return'); sessionStorage.removeItem('si-auth-return'); } catch {}
      if (result === 'ready' && data.authenticated && data.member?.nickname && target) { const back = new URL(target, location.href); if (source?.slug) back.searchParams.set('ref', source.slug); if (back.pathname !== url.pathname) { location.replace(back.href); return; } }
      mode = result === 'ready' ? (data.member?.nickname ? 'account' : 'profile') : 'login'; render();
      if (result !== 'ready') notice('카카오 로그인이 완료되지 않았습니다. 다시 시작해주세요.', 'error');
      else if (!data.member?.nickname) notice('카카오 연결 완료! 공부방 이용을 위해 회원정보를 입력해주세요.', 'success');
    });
  }
  // 다른 탭/복귀 시 세션 동기화
  // 로그인 상태를 주기적으로 확인: 1시간 이상 쉬었거나 30일이 지났으면 자동 로그아웃
  const recheck = () => request('/session').then(d => { const was = state?.authenticated; state = d; nav();
    if (was && !d.authenticated) { try { showToast(d.expired ? '가입하신 지 30일이 지났어요. 다시 가입해 주세요.' : '안전을 위해 로그아웃됐어요. 다시 로그인해 주세요.'); } catch {} if (d.expired) open('signup'); } }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state) recheck(); });
  setInterval(() => { if (!document.hidden && state?.authenticated) recheck(); }, 5 * 60e3);
  window.addEventListener('pageshow', e => { if (e.persisted) { providerStarting = false; if (state) render(); } });
  document.addEventListener('click', e => { if (!e.target.closest('#member-menu')) { const m = document.getElementById('member-menu'); if (m) m.open = false; } });
})();
