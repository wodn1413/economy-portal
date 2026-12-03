// 공통 레이아웃(티커·헤더·메뉴·푸터·다이얼로그)을 한 곳에서 주입합니다.
(() => {
  'use strict';
  const C = window.SITE_CONFIG || {};
  const page = document.body.dataset.page || 'home';
  const NAV = [['/', '홈', 'home'], ['/stocks', '전체 종목', 'stocks'], ['/hot-topics', '오늘의 이슈', 'hot'], ['/research', '시장 정리', 'research'], ['/news', '뉴스', 'news'], ['/library', '공부방', 'library'], ['/calendar', '경제 달력', 'calendar']];
  const KAKAO_ICON = '<svg class="kakao-icon" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.3 4.8 6.7l-1 3.5c-.1.4.3.7.6.4l4.1-2.8 1.5.1c5.5 0 10-3.5 10-7.9S17.5 3 12 3Z"/></svg>';
  window.KAKAO_ICON = KAKAO_ICON;
  const brand = `<a class="brand" href="/" aria-label="${C.siteName} 홈"><img class="brand-logo" src="/assets/logo.svg" alt="" width="40" height="40"><span>주식<b class="brand-accent">인사이트</b></span></a>`;
  const links = cls => NAV.map(([href, label, key]) => `<a href="${href}" ${key === page ? 'aria-current="page"' : ''}>${label}</a>`).join('');
  const top = `
  <a class="skip-link" href="#main">본문 바로가기</a>
  <div id="toast" role="status" aria-live="polite"></div>
  <header class="site-header">
    <div class="hd-top">
      ${brand}
      <form class="hd-search" role="search" id="hd-search" autocomplete="off">
        <label for="hd-q" class="sr-only">종목 검색</label>
        <svg class="hd-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M16.5 16.5L21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
        <input id="hd-q" type="search" inputmode="search" placeholder="종목 이름·번호 검색">
        <button type="submit" class="hd-search-btn">검색</button>
        <ul id="hd-results" class="an-results" role="listbox" aria-label="종목 검색 결과" hidden></ul>
      </form>
      <div class="header-actions"><button id="size-toggle" class="icon-button size-toggle" aria-pressed="false" title="글자 크게 보기">가<small>+</small></button><button id="theme-toggle" class="icon-button" aria-label="어두운 화면 전환" title="화면 밝기">◐</button><div id="auth-nav-box"></div></div>
    </div>
    <nav class="tab-nav" aria-label="주요 메뉴"><div class="tab-inner">${links()}</div></nav>
    <div class="index-strip" aria-label="오늘의 시장 지수"><div class="index-inner" id="market-ticker"><span class="index-wait">시장 지수를 불러오는 중…</span></div></div>
  </header>`;
  const bottom = `
  <footer class="site-footer">${brand}<p>${C.tagline || ''}</p>
    <div class="footer-links">${NAV.slice(1).map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}<button onclick="openAuthModal('signup')">회원가입·개인정보 안내</button></div>
    <small class="legal-note">${C.siteName}는 공개된 시세·뉴스·공시를 정리한 정보·교육 사이트입니다. 특정 종목의 매수·매도를 권유하지 않고 투자 판단을 대신하지 않으며, 1:1 투자 상담이나 유료 종목 추천을 하지 않습니다. 주식 투자는 원금 손실이 생길 수 있고, 투자 판단과 책임은 본인에게 있습니다.</small><small>시세 출처: 네이버 증권. 시세와 자료는 각 항목에 표시된 기준 시점의 값입니다.</small><small>© 2026 ${C.siteName}</small></footer>
  <button id="kakao-fab" class="kakao-fab" type="button" hidden>${KAKAO_ICON} 카카오톡 문의</button>
  <dialog id="article-modal" aria-labelledby="read-title"><div class="dialog-box">
    <div class="dialog-head"><span id="read-tag" class="read-tag"></span><button class="icon-button" onclick="closeArticleReader()" aria-label="닫기">✕</button></div>
    <h2 id="read-title" class="read-title"></h2>
    <div class="read-meta"><span id="read-meta"></span><span><button id="modal-scrap-btn" data-member-scrap hidden onclick="toggleScrapCurrent()">★ 스크랩</button> <button onclick="shareCurrentArticle()">링크 복사</button> <button class="share-kakao" onclick="shareCurrentArticleKakao()">${KAKAO_ICON}카톡 공유</button></span></div>
    <div id="read-body" class="read-body"></div>
    <div class="read-foot"><span>출처 기반 요약 · 분석은 별도 표시</span><button class="btn btn-sm" onclick="closeArticleReader()">닫기</button></div>
  </div></dialog>
  <dialog id="material-dialog" aria-labelledby="material-title"><div class="dialog-box">
    <div class="dialog-head"><h2 id="material-title"></h2><button class="icon-button" id="material-close" aria-label="닫기">✕</button></div>
    <div id="material-pages" class="material-pages"></div><div id="material-actions" class="read-foot"></div>
  </div></dialog>`;
  document.body.insertAdjacentHTML('afterbegin', top);
  document.body.insertAdjacentHTML('beforeend', bottom); // layout.js 는 </main> 뒤에서 로드됨

  document.getElementById('material-close').onclick = () => document.getElementById('material-dialog').close();
  // 테마
  const themeBtn = document.getElementById('theme-toggle');
  themeBtn.onclick = () => { const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = next; try { localStorage.setItem('economy-theme', next); } catch {} };
  // 글자 크게
  const sizeBtn = document.getElementById('size-toggle');
  const syncSize = () => sizeBtn.setAttribute('aria-pressed', String(document.documentElement.dataset.size === 'lg'));
  syncSize(); sizeBtn.onclick = () => { const lg = document.documentElement.dataset.size !== 'lg'; if (lg) document.documentElement.dataset.size = 'lg'; else delete document.documentElement.dataset.size; try { localStorage.setItem('font-size', lg ? 'lg' : ''); } catch {} syncSize(); window.dispatchEvent(new Event('resize')); };
  // 헤더 종목 검색: 홈이면 분석판에 바로 열고, 다른 페이지면 홈으로 이동
  const goStock = st => { if (window.loadStock) window.loadStock(st.code, st.name); else location.href = pageURL('/?code=' + st.code) + '#analysis'; };
  const hdForm = document.getElementById('hd-search');
  const hookSearch = () => { if (!window.StockSearch) return false; const ss = StockSearch.attach(document.getElementById('hd-q'), document.getElementById('hd-results'), goStock);
    hdForm.onsubmit = async e => { e.preventDefault(); await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) document.getElementById('hd-q').focus(); }; return true; };
  hdForm.onsubmit = e => e.preventDefault(); hookSearch();
  document.addEventListener('click', e => { if (e.target.closest('[data-focus-search]')) { const q = document.getElementById('hd-q'); q.scrollIntoView({ block: 'center' }); q.focus(); } });
  // 토스트
  let toastTimer; window.triggerToast = text => { const t = document.getElementById('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); };
  // 추천(ref) 코드 유지: 내부 링크에 ?ref= 를 붙여 가입 시까지 전달
  window.pageURL = (file, params = {}) => {
    const url = new URL(file, location.href), ref = new URL(location.href).searchParams.get('ref') || window.ROOM_REFERRAL;
    if (ref && (C.referralCodes || []).includes(ref)) url.searchParams.set('ref', ref);
    for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
    return url.href;
  };
  window.decorateSiteLinks = () => document.querySelectorAll('a[href^="/"]').forEach(a => { const u = new URL(a.getAttribute('href'), location.href); a.href = pageURL(u.pathname + u.search + u.hash); });
  decorateSiteLinks();
  window.openMaterialsPage = () => { location.href = pageURL('/library'); };
  window.openAuthModal = () => triggerToast('로그인 화면을 불러오는 중입니다. 잠시 후 다시 눌러주세요.'); // member-auth.js가 덮어씀
})();
