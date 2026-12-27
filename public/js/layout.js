// 공통 레이아웃(티커·헤더·메뉴·푸터·다이얼로그)을 한 곳에서 주입합니다.
(() => {
  'use strict';
  const C = window.SITE_CONFIG || {};
  const page = document.body.dataset.page || 'home';
  const NAV = [['/', '홈', 'home'], ['/stocks', '전체 종목', 'stocks'], ['/hot-topics', '오늘의 이슈', 'hot'], ['/research', '시장 정리', 'research'], ['/news', '뉴스', 'news'], ['/library', '공부방', 'library'], ['/calendar', '경제 달력', 'calendar'], ['/dividend', '배당', 'dividend'], ['/calculator/', '계산기', 'calc'], ['/checker', '주식검사기', 'checker'], ['/diagnosis', '셀프 종목진단', 'diagnosis']];
  const KAKAO_ICON = '<svg class="kakao-icon" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.3 4.8 6.7l-1 3.5c-.1.4.3.7.6.4l4.1-2.8 1.5.1c5.5 0 10-3.5 10-7.9S17.5 3 12 3Z"/></svg>';
  window.KAKAO_ICON = KAKAO_ICON;
  // 누가 봐도 가짜인 휴대폰 번호 (서버 account.mjs 의 같은 규칙과 맞출 것)
  window.fakePhone = d => { d = String(d || '').replace(/\D/g, ''); if (!/^01[016789]\d{7,8}$/.test(d)) return true; const b = d.slice(3);
    if (d.startsWith('010') && (d.length !== 11 || !/[2-9]/.test(b[0]))) return true;
    if (/^(\d)\1+$/.test(b) || ['12345678', '23456789', '87654321', '98765432', '12341234', '56785678', '11112222', '12121212'].includes(b)) return true;
    return false; };
  // ── 날짜·시각을 헷갈리지 않게: "12월 4일", "오전 11시 16분" (11:16 이 11월 16일로 읽히지 않도록) ──
  const kp = x => { const d = new Date(Date.parse(x instanceof Date ? x.toISOString() : typeof x === 'number' ? new Date(x).toISOString() : x) + 9 * 36e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), H: d.getUTCHours(), M: d.getUTCMinutes() }; };
  const hmK = (H, M) => `${H < 12 ? '오전' : '오후'} ${H % 12 || 12}시${M ? ` ${M}분` : ''}`;
  const dayK = p => { const t = kp(Date.now()), y = kp(Date.now() - 864e5); return p.m === t.m && p.d === t.d ? '오늘' : p.m === y.m && p.d === y.d ? '어제' : `${p.m}월 ${p.d}일`; };
  window.KTime = {
    hm: x => { const p = kp(x); return hmK(p.H, p.M); },                      // 오전 11시 16분
    day: x => dayK(kp(x)),                                                     // 오늘 / 어제 / 12월 3일
    full: x => { const p = kp(x); return `${dayK(p)} ${hmK(p.H, p.M)}`; },     // 오늘 오전 11시 16분
    hmStr: s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); return m ? hmK(+m[1], +m[2]) : String(s || ''); },          // "11:16" → 오전 11시 16분
    mdStr: s => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${+m[2]}월 ${+m[3]}일` : String(s || ''); },     // "2026-12-03" → 12월 3일
    mdhmStr: s => { const m = /^(\d{1,2})\/(\d{1,2}) (\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); return m ? `${+m[1]}월 ${+m[2]}일 ${hmK(+m[3], +m[4])}` : String(s || ''); } // "12/3 22:10"
  };
  // ── 회원 전용 잠금 ──
  // 비회원에게는 값(.mv, .mlock-t 의 td)을 흐리게 보이고, 화면 글자 속 숫자도 0으로 바꿔 둠(원래 값은 메모리에만 보관).
  // 제목·항목 이름은 그대로 보여서 무엇이 가려졌는지 알 수 있음. 로그인하면 원래 값으로 되돌림.
  window.isMember = () => document.body.classList.contains('is-member');
  // 깜빡임 방지: 이전에 로그인한 적이 있으면 세션 확인 전에도 '회원'으로 간주해
  // 숫자가 0 → 실제값으로 깜빡이지 않게 함. 세션 확인(account.js nav) 후 정확히 보정됨.
  try { if (sessionStorage.getItem('si-auth') === '1' || localStorage.getItem('si-member') === '1') document.body.classList.add('is-member'); } catch {}
  // 녹화·시연용: 주소 뒤에 ?preview=jusik2026 을 붙여 열면 이 브라우저에서만 잠금(블러·가입 안내)을 모두 풀어 전부 보이게 함.
  // 해제하려면 ?preview=off 로 한 번 열면 됨. (공개 시세 데이터만 풀리고, 회원정보·관리자와는 무관)
  try {
    const pv = new URLSearchParams(location.search).get('preview');
    if (pv === 'jusik2026') localStorage.setItem('si-preview', '1');
    else if (pv === 'off') localStorage.removeItem('si-preview');
    if (localStorage.getItem('si-preview') === '1') document.body.classList.add('is-member');
  } catch {}
  window.lockBar = what => `<div class="lock-bar" role="note"><span class="lock-bar-t">🔒 <b>회원 전용</b> · ${what}</span><span class="lock-bar-b"><button type="button" class="btn btn-sm" onclick="showSignIn('signup')">무료 회원가입</button><button type="button" class="btn btn-ghost btn-sm" onclick="showSignIn('login')">로그인</button></span></div>`;
  // ── 회원 전용 페이지 통째 차단(body[data-require-member]): 비회원이면 본문 숨기고 가입 벽 ──
  window.memberWallHTML = (title = '회원 전용 페이지예요') => `<div class="member-wall panel-card" role="note"><div class="mw-ico" aria-hidden="true">🔒</div><h2>${title}</h2><p>이 내용은 <b>무료 회원가입</b> 후에 볼 수 있어요. 가입은 <b>1분</b>이면 끝나고, 가입비·이용료는 없어요.</p><div class="mw-btns"><button type="button" class="btn btn-block" onclick="showSignIn('signup')">무료 회원가입하고 바로 보기</button><button type="button" class="btn btn-ghost btn-block" onclick="showSignIn('login')">이미 회원이에요 · 로그인</button></div></div>`;
  (function gatePage() {
    if (!document.body.hasAttribute('data-require-member')) return;
    const apply = () => {
      const main = document.getElementById('main') || document.querySelector('main'); if (!main) return;
      if (window.isMember()) { main.querySelector(':scope > .member-wall')?.remove(); return; }
      if (!main.querySelector(':scope > .member-wall')) { const d = document.createElement('div'); d.innerHTML = window.memberWallHTML(); main.prepend(d.firstElementChild); }
    };
    apply();
    // 로그인되면 숨겨진 본문(차트 등)을 정상 크기로 다시 그리기 위해 새로고침
    window.addEventListener('member-change', () => { if (window.isMember()) location.reload(); });
  })();
  const ORIG = new Map(), SEL = '.mv, .mlock-t td';
  const maskNode = n => { const el = n.parentElement; if (!el || !el.closest(SEL) || el.closest('.free') || window.isMember()) return; const t = n.nodeValue; if (!/\d/.test(t)) return; const o = ORIG.get(n); if (o && o.masked === t) return; const m = t.replace(/\d/g, '0'); ORIG.set(n, { orig: t, masked: m }); n.nodeValue = m; };
  const maskTree = root => { if (window.isMember()) return; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n; (n = tw.nextNode());) maskNode(n); };
  new MutationObserver(ms => { if (window.isMember()) return; for (const m of ms) { if (m.type === 'characterData') maskNode(m.target); else m.addedNodes.forEach(n => n.nodeType === 3 ? maskNode(n) : n.nodeType === 1 && maskTree(n)); } })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  // 흐린 곳을 누르면: 부드러운 안내 창 → 무료 회원가입 / 로그인
  const GATE_SEL = '.mv, .mlock-t td:not(.free), body:not(.is-member) .guide-locked .guide-body, .an-guest-badge';
  window.gate = (what = '') => {
    let g = document.getElementById('gate-dialog');
    if (!g) { g = document.createElement('dialog'); g.id = 'gate-dialog'; g.className = 'gate-dialog'; g.setAttribute('aria-labelledby', 'gate-title'); document.body.appendChild(g); }
    g.innerHTML = `<div class="gate-box"><div class="gate-ico" aria-hidden="true">🔓</div>
      <h2 id="gate-title">회원님께만 보여 드리는 내용이에요</h2>
      ${what ? `<p class="gate-what">📌 ${what}</p>` : ''}<p><b>무료 회원가입</b>만 하시면 흐린 부분이 바로 선명하게 보여요.<br>가입은 <b>1분</b>이면 끝나요.</p>
      <ul class="gate-list"><li>✔ 가입비·이용료 없어요</li></ul>
      <button type="button" class="btn btn-block gate-go">무료 회원가입하고 바로 보기</button>
      <button type="button" class="btn btn-ghost btn-block gate-login">이미 회원이에요 · 로그인</button>
      <button type="button" class="gate-close">다음에 볼게요</button></div>`;
    g.querySelector('.gate-go').onclick = () => { g.close(); window.showSignIn?.('signup'); };
    g.querySelector('.gate-login').onclick = () => { g.close(); window.showSignIn?.('login'); };
    g.querySelector('.gate-close').onclick = () => g.close();
    g.onclick = e => { if (e.target === g) g.close(); };
    if (!g.open) g.showModal();
  };
  document.addEventListener('click', e => {
    if (window.isMember()) return; const t = e.target.closest?.(GATE_SEL); if (!t || t.closest('.lock-bar, #member-dialog, #pick-dialog, #gate-dialog')) return;
    e.preventDefault(); e.stopPropagation(); window.gate(t.classList.contains('an-guest-badge') ? '차트의 흐린 표시' : '');
  }, true);
  // 차트: 비회원이 차트를 (끌지 않고) 누르면 안내
  let down = null;
  document.addEventListener('pointerdown', e => { down = e.target.closest?.('#an-chart') && !window.isMember() ? [e.clientX, e.clientY] : null; }, true);
  document.addEventListener('pointerup', e => { if (!down || window.isMember()) return; const [x, y] = down; down = null; if (Math.hypot(e.clientX - x, e.clientY - y) < 6 && e.target.closest?.('#an-chart') && !e.target.closest('.an-guest-badge')) window.gate('차트의 매수·매도 시작, 지지·저항선, 추정 평단'); }, true);
  window.addEventListener('member-change', () => { if (window.isMember()) { ORIG.forEach((v, n) => { if (n.nodeValue === v.masked) n.nodeValue = v.orig; }); ORIG.clear(); } else maskTree(document.body); });
  // ── 비회원: 메뉴·링크·검색 등 무엇을 눌러도 회원가입 안내 ──
  //   홈 첫 화면은 보되, 다른 데로 넘어가려 하면 가입을 유도.
  //   예외: 로그인/가입 버튼, 안내창 내부, 글자크기·밝기, 약관/정책, 외부·메일 링크.
  const gateNav = () => (window.showSignIn ? window.showSignIn('signup') : window.gate && window.gate(''));
  document.addEventListener('click', e => {
    if (e.defaultPrevented || window.isMember()) return;
    const t = e.target.closest && e.target.closest('a[href], .hd-search-btn, [data-focus-search], [data-open-menu], #all-menu-btn');
    if (!t) return;
    if (t.closest('#hd-auth, #member-dialog, #pick-dialog, #gate-dialog, .lock-bar')) return;
    if (t.id === 'size-toggle' || t.id === 'dark-toggle') return;
    if (t.tagName === 'A') {
      const raw = t.getAttribute('href') || '';
      if (/^(mailto:|tel:)/i.test(raw)) return;                       // 메일·전화 허용
      let u = null; try { u = new URL(t.href, location.href); } catch {}
      if (u) {
        if (u.origin !== location.origin) return;                     // 다른 사이트(외부) 허용
        if (/^\/policy/.test(u.pathname)) return;                     // 약관·개인정보 열람 허용
        if (/^\/(index\.html)?$/.test(u.pathname) || /^\/(news|hot-topics)(\.html)?$/.test(u.pathname)) return; // 공개 페이지(홈·뉴스·핫이슈)와 로고 이동 허용
        if (u.pathname === location.pathname && (!u.hash || u.hash === '#main' || u.hash === '#')) return; // 지금 이 페이지(이동 아님)
      }
    }
    e.preventDefault(); e.stopPropagation(); gateNav();
  }, true);
  document.addEventListener('submit', e => {
    if (window.isMember()) return;
    if (e.target.closest && e.target.closest('#member-dialog, #pick-dialog, #gate-dialog')) return;
    e.preventDefault(); e.stopPropagation(); gateNav();
  }, true);
  const brand = `<a class="brand" href="/" aria-label="${C.siteName} 홈"><img class="brand-logo" src="/assets/logo.svg" alt="" width="40" height="40"><span>주식<b class="brand-accent">인사이트</b></span></a>`;
  const links = cls => NAV.map(([href, label, key]) => `<a href="${href}" ${key === page ? 'aria-current="page"' : ''}>${label}</a>`).join('');
  const top = `
  <a class="skip-main" href="#main">본문 바로가기</a>
  <div id="toast" role="status" aria-live="polite"></div>
  <header class="page-head">
    <div class="hd-top">
      ${brand}
      <form class="hd-search" role="search" id="hd-search" autocomplete="off">
        <label for="hd-q" class="sr-only">종목 검색</label>
        <svg class="hd-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M16.5 16.5L21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
        <input id="hd-q" type="search" inputmode="search" placeholder="종목 이름·번호 검색">
        <button type="submit" class="hd-search-btn">검색</button>
        <ul id="hd-results" class="an-results" role="listbox" aria-label="종목 검색 결과" hidden></ul>
      </form>
      <div class="header-actions"><button id="size-toggle" class="hd-btn size-toggle" aria-pressed="false" title="글자 크게 보기"><span class="sz-big">가</span><span class="sz-txt">글자 크게</span></button><button id="dark-toggle" class="hd-btn" aria-label="어두운 화면 전환" title="화면 밝기">◐</button><div id="hd-auth"></div><button type="button" class="hd-btn hd-menu" data-open-menu aria-haspopup="dialog" aria-controls="all-menu" aria-label="전체 메뉴" title="전체 메뉴"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>
    </div>
    <nav class="tab-nav" aria-label="주요 메뉴"><div class="tab-inner">${links()}</div></nav>
    <div class="index-strip" aria-label="오늘의 시장 지수"><div class="index-inner" id="market-ticker"><span class="index-wait">시장 지수를 불러오는 중…</span></div></div>
  </header>`;
  const bottom = `
  <footer class="page-foot">${brand}<p>${C.tagline || ''}</p>
    <div class="foot-links">${NAV.slice(1).map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}<a href="/#how-to">처음 오셨나요? 이용 방법</a><a href="/policy">약관·정책</a><a href="/policy#privacy">개인정보처리방침</a><a href="/policy#risk">투자 위험 안내</a>${C.operator&&C.operator.contact?`<a href="mailto:${C.operator.contact}">문의하기</a>`:""}</div>
    <small class="legal-note">${C.siteName}는 공개된 시세·뉴스·공시를 정리한 정보·교육 사이트입니다. 특정 종목의 매수·매도를 권유하지 않고 투자 판단을 대신하지 않으며, 1:1 투자 상담이나 유료 종목 추천을 하지 않습니다. 주식 투자는 원금 손실이 생길 수 있고, 투자 판단과 책임은 본인에게 있습니다.</small><small>시세 출처: 네이버 증권. 화면의 숫자는 각 항목 옆에 적힌 시각 기준이라 실제 시세와 차이가 날 수 있어요.</small><small class="foot-copy">© ${new Date().getFullYear()} ${C.siteName}. 이 사이트의 구성·문구·화면은 ${C.siteName}의 저작물입니다. 무단 복제·배포를 금합니다.</small><small>© 2026 ${C.siteName}</small></footer>
  <nav class="bottom-nav" aria-label="아래 바로가기">${[['/', '🏠', '홈', 'home'], ['#search', '🔍', '종목 찾기', ''], ['/hot-topics', '🔥', '오늘 이슈', 'hot'], ['/research', '📊', '시장 정리', 'research'], ['#menu', '☰', '전체 메뉴', '']].map(([h, i, l, k]) => h === '#search' ? `<button type="button" data-focus-search><span>${i}</span>${l}</button>` : h === '#menu' ? `<button type="button" id="all-menu-btn" aria-haspopup="dialog" aria-controls="all-menu"><span>${i}</span>${l}</button>` : `<a href="${h}" ${k === page ? 'aria-current="page"' : ''}><span>${i}</span>${l}</a>`).join('')}</nav>
  <dialog id="all-menu" class="all-menu" aria-labelledby="all-menu-title"><div class="am-box"><div class="am-head"><h2 id="all-menu-title">전체 메뉴</h2><button type="button" class="am-close" aria-label="닫기">✕</button></div>
    <ul class="am-list">${[['/', '🏠', '홈'], ['/stocks', '📋', '전체 종목'], ['/stocks/005930', '📈', '종목 차트·수급'], ['/research', '📊', '시장 정리'], ['/hot-topics', '🔥', '오늘의 이슈'], ['/news', '📰', '뉴스'], ['/calendar', '📅', '경제 달력'], ['/dividend', '💰', '배당 달력'], ['/library', '📘', '공부방'], ['/calculator/', '🧮', '투자 계산기'], ['/checker', '🔎', '주식검사기'], ['/diagnosis', '🩺', '셀프 종목진단']].map(([h, i, l]) => `<li><a href="${h}"><span aria-hidden="true">${i}</span>${l}</a></li>`).join('')}</ul>
    <div class="am-tools"><button type="button" class="am-size">가 글자 크게 / 보통</button><button type="button" class="am-my">👤 로그인 · 마이페이지</button></div><button type="button" id="am-install" class="am-install" hidden>📲 홈 화면에 앱으로 추가</button></div></dialog>
  <button id="kakao-fab" class="kakao-fab" type="button" hidden>${KAKAO_ICON} 카카오톡 문의</button>
  <dialog id="news-reader" aria-labelledby="rd-title"><div class="dialog-box">
    <div class="dialog-head"><span id="rd-tag" class="rd-tag"></span><button type="button" class="tts-btn" data-read="#rd-title,#rd-body" aria-pressed="false">🔊 소리로 듣기</button><button class="hd-btn" onclick="closeNews()" aria-label="닫기">✕</button></div>
    <h2 id="rd-title" class="rd-title"></h2>
    <div class="rd-meta"><span id="rd-meta"></span><span><button id="save-news-btn" data-member-save hidden onclick="toggleSaveNews()">★ 스크랩</button> <button onclick="copyNewsLink()">링크 복사</button> <button class="share-kakao" onclick="kakaoShareNews()">${KAKAO_ICON}카톡 공유</button></span></div>
    <div id="rd-body" class="rd-body"></div>
    <div class="rd-foot"><span>출처 기반 요약 · 분석은 별도 표시</span><button class="btn btn-sm" onclick="closeNews()">닫기</button></div>
  </div></dialog>
  <dialog id="doc-dialog" aria-labelledby="doc-title"><div class="dialog-box">
    <div class="dialog-head"><h2 id="doc-title"></h2><button class="hd-btn" id="doc-close" aria-label="닫기">✕</button></div>
    <div id="doc-pages" class="doc-pages"></div><div id="doc-actions" class="rd-foot"></div>
  </div></dialog>`;
  document.body.insertAdjacentHTML('afterbegin', top);
  document.body.insertAdjacentHTML('beforeend', bottom); // layout.js 는 </main> 뒤에서 로드됨

  // ── 전체 로그인 벽은 사용하지 않음 (운영자 결정 2026-12-04) ──
  //   비회원도 사이트를 둘러볼 수 있게 하고, 핵심 값(.mv / .mlock-t td 등)만
  //   위쪽 블러·게이트 시스템으로 가립니다. 흐린 곳을 누르면 가입 안내가 뜹니다.
  //   혹시 남아 있을 수 있는 과거 상태를 지워 둠.
  document.body.classList.remove('wall-on');


  document.getElementById('doc-close').onclick = () => document.getElementById('doc-dialog').close();
  // 테마
  const themeBtn = document.getElementById('dark-toggle');
  themeBtn.onclick = () => { const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = next; try { localStorage.setItem('economy-theme', next); } catch {} };
  // 글자 크게
  const sizeBtn = document.getElementById('size-toggle');
  // 휴대폰 아래 '전체 메뉴': 모든 페이지·글자 크기·로그인을 한곳에서
  const am = document.getElementById('all-menu');
  document.querySelectorAll('[data-open-menu], #all-menu-btn').forEach(btn => btn.addEventListener('click', () => am?.showModal()));
  am?.addEventListener('click', e => { if (e.target === am || e.target.closest('.am-close')) am.close(); });
  am?.querySelector('.am-size')?.addEventListener('click', () => { document.getElementById('size-toggle')?.click(); });
  am?.querySelector('.am-my')?.addEventListener('click', () => { am.close(); window.showSignIn?.(document.body.classList.contains('is-member') ? 'account' : 'login'); });
  // 홈 화면에 앱으로 추가(PWA 설치)
  let installEvent = null; const installBtn = document.getElementById('am-install');
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (installBtn) installBtn.hidden = false; });
  if (installBtn && iOS && !standalone) installBtn.hidden = false;
  installBtn?.addEventListener('click', async () => {
    if (installEvent) { installEvent.prompt(); await installEvent.userChoice.catch(() => {}); installEvent = null; installBtn.hidden = true; }
    else if (iOS) alert('아이폰에서는 사파리 아래 공유 버튼(□↑)을 누른 뒤 "홈 화면에 추가"를 선택하면 앱처럼 쓸 수 있어요.');
    else alert('브라우저 메뉴에서 "홈 화면에 추가" 또는 "앱 설치"를 누르면 앱처럼 쓸 수 있어요.');
  });
  window.addEventListener('appinstalled', () => { if (installBtn) installBtn.hidden = true; });
  const syncSize = () => sizeBtn.setAttribute('aria-pressed', String(document.documentElement.dataset.size === 'lg'));
  syncSize(); sizeBtn.onclick = () => { const lg = document.documentElement.dataset.size !== 'lg'; if (lg) document.documentElement.dataset.size = 'lg'; else delete document.documentElement.dataset.size; try { localStorage.setItem('font-size', lg ? 'lg' : ''); } catch {} syncSize(); window.dispatchEvent(new Event('resize')); };
  // 헤더 종목 검색: 홈이면 분석판에 바로 열고, 다른 페이지면 홈으로 이동
  const goStock = st => { if (window.loadStock) window.loadStock(st.code, st.name); else location.href = (window.pageURL ? pageURL('/stocks/' + st.code) : '/stocks/' + st.code); };
  const hdForm = document.getElementById('hd-search');
  const hookSearch = () => { if (!window.StockSearch) return false; const ss = StockSearch.attach(document.getElementById('hd-q'), document.getElementById('hd-results'), goStock);
    hdForm.onsubmit = async e => { e.preventDefault(); const q = document.getElementById('hd-q'); if (!q.value.trim()) { showToast('찾고 싶은 종목 이름이나 번호를 먼저 써 주세요. 예) 삼성전자, 005930'); q.focus(); return; }
      await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) { showToast(`'${q.value.trim()}'(으)로 찾은 종목이 없어요. 이름을 다시 확인해 주세요. 초성(예: ㅅㅅㅈㅈ)으로도 찾을 수 있어요.`); q.focus(); } }; return true; };
  hdForm.onsubmit = e => e.preventDefault(); hookSearch();
  document.addEventListener('click', e => { if (e.target.closest('[data-focus-search]')) { const q = document.getElementById('hd-q'); q.scrollIntoView({ block: 'center' }); q.focus(); } });
  // 토스트
  let toastTimer; window.showToast = text => { const t = document.getElementById('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); };
  // 추천(ref) 코드 유지: 내부 링크에 ?ref= 를 붙여 가입 시까지 전달
  window.pageURL = (file, params = {}) => {
    const url = new URL(file, location.href), ref = new URL(location.href).searchParams.get('ref') || window.SI_REFERRAL;
    if (ref && (C.referralCodes || []).includes(ref)) url.searchParams.set('ref', ref);
    for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
    return url.href;
  };
  window.keepRefLinks = () => document.querySelectorAll('a[href^="/"]').forEach(a => { const u = new URL(a.getAttribute('href'), location.href); a.href = pageURL(u.pathname + u.search + u.hash); });
  keepRefLinks();
  window.goStudy = () => { location.href = pageURL('/library'); };
  window.showSignIn = () => showToast('로그인 화면을 불러오는 중입니다. 잠시 후 다시 눌러주세요.'); // member-auth.js가 덮어씀
})();

// 무료 호스팅 안내 배지(Netlify)가 휴대폰 아래 메뉴를 가리지 않도록, 배지가 떠 있는 동안만 메뉴를 그 위로 올림
(() => {
  const check = () => {
    const f = document.getElementById('nl-badge-frame');
    const r = f && f.getBoundingClientRect(); const s = f && getComputedStyle(f);
    const on = !!(r && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden');
    document.documentElement.classList.toggle('nf-badge', on);
    const h = on ? Math.round(window.innerHeight - r.top) + 'px' : '';
    if (on && document.documentElement.style.getPropertyValue('--nf-badge-h') !== h) document.documentElement.style.setProperty('--nf-badge-h', h);
  };
  let watched = null; const attrObs = new MutationObserver(check);
  const find = () => { const f = document.getElementById('nl-badge-frame'); if (f && f !== watched) { watched = f; attrObs.disconnect(); attrObs.observe(f, { attributes: true }); } check(); };
  const start = () => new MutationObserver(find).observe(document.body, { childList: true });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.addEventListener('resize', check); document.addEventListener('DOMContentLoaded', find);
})();

// ── 캔들(봉) 마우스 커서 (PC 전용) ──────────────────────────────
(function () {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return; // 모바일·터치 제외
  var mint = '#2fe6a3';
  var el = document.createElement('div');
  el.id = 'rocket-cursor'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg width="26" height="40" viewBox="0 0 26 40">'
    + '<line x1="13" y1="2" x2="13" y2="38" stroke="' + mint + '" stroke-width="2.4" stroke-linecap="round"/>'
    + '<rect x="4" y="12" width="18" height="18" rx="3.5" fill="' + mint + '" stroke="#06231a" stroke-width="1.3"/></svg>';
  var css = document.createElement('style');
  css.textContent = '@media (hover:hover) and (pointer:fine){'
    + 'html.rk-on,html.rk-on *{cursor:none !important}'
    + 'html.rk-on input,html.rk-on textarea,html.rk-on select,html.rk-on [contenteditable="true"]{cursor:auto !important}'
    + '#rocket-cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .2s;will-change:transform}'
    + '#rocket-cursor.show{opacity:1}'
    + '#rocket-cursor svg{display:block;filter:drop-shadow(0 2px 5px rgba(0,0,0,.4));transition:transform .12s}'
    + '#rocket-cursor.hot svg{transform:scale(1.28)}'
    + '}';
  function init() {
    document.head.appendChild(css);
    document.body.appendChild(el);
    document.documentElement.classList.add('rk-on');
  }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
  var shown = false, lastX = 0, lastY = 0;
  // 모달(회원가입 등)은 화면 최상위에 떠서, 커서를 그 다이얼로그 안으로 옮겨야 창 위에 보인다.
  function placeHost() {
    var dlgs = document.querySelectorAll('dialog[open]');
    var host = dlgs.length ? dlgs[dlgs.length - 1] : document.body;
    if (host && el.parentNode !== host) host.appendChild(el);
  }
  function move() { el.style.transform = 'translate(' + (lastX - 13) + 'px,' + (lastY - 20) + 'px)'; }
  addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    lastX = e.clientX; lastY = e.clientY;
    placeHost(); move();
    if (!shown) { shown = true; el.classList.add('show'); }
    var t = e.target, hot = t && t.closest && t.closest('a,button,[role="link"],input,textarea,select,summary,label,.hr-card,.hr-nav');
    el.classList.toggle('hot', !!hot);
  }, { passive: true });
  try {
    var mo = new MutationObserver(function () { placeHost(); move(); });
    var startObs = function () { mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] }); };
    if (document.body) startObs(); else document.addEventListener('DOMContentLoaded', startObs);
  } catch (e) {}
  addEventListener('pointerdown', function (e) { if (!e.pointerType || e.pointerType === 'mouse') el.classList.add('hot'); }, { passive: true });
  addEventListener('pointerup', function () { setTimeout(function () { el.classList.remove('hot'); }, 90); }, { passive: true });
  document.addEventListener('mouseleave', function () { el.classList.remove('show'); shown = false; });
  window.addEventListener('blur', function () { el.classList.remove('show'); shown = false; });
})();
