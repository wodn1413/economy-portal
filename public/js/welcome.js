// 홈 첫 방문 환영 팝업(빵빠레). 한 브라우저당 한 번만. 회원·시연(preview) 모드에는 안 뜸.
(function () {
  if (document.body.dataset.page !== 'home') return;
  try {
    if (localStorage.getItem('si-welcomed') === '1') return;          // 이미 봤으면 패스
    if (localStorage.getItem('si-preview') === '1') return;           // 녹화·시연 모드 패스
    if (sessionStorage.getItem('si-auth') === '1' || localStorage.getItem('si-member') === '1') return; // 회원 패스
  } catch {}
  function show() {
    if (window.isMember && window.isMember()) return;                 // 회원/시연이면 안 띄움
    if (document.getElementById('welcome-ov')) return;
    const ov = document.createElement('div'); ov.id = 'welcome-ov'; ov.className = 'welcome-ov';
    ov.innerHTML = `<div class="welcome-confetti" aria-hidden="true"></div>
      <div class="welcome-card" role="dialog" aria-label="환영합니다">
        <button class="welcome-x" aria-label="닫기">✕</button>
        <div class="welcome-emoji">🎉🎁🎉</div>
        <h2>주식인사이트에 오신 것을<br>환영합니다!</h2>
        <p>유튜브 <b>구독자님은 100% 무료</b>로<br>모든 기능을 즐기실 수 있어요 🎁<br><small style="color:var(--muted)">부담 없이 천천히 둘러보세요 😊</small></p>
        <button class="btn btn-lg welcome-signup">무료로 시작하기 →</button>
        <p class="welcome-login">이미 구독자이신가요? <button type="button" class="welcome-login-btn">로그인</button></p>
      </div>`;
    document.body.appendChild(ov);
    try { localStorage.setItem('si-welcomed', '1'); } catch {}
    // 색종이(빵빠레)
    const colors = ['#00883F', '#F5B82E', '#E8590C', '#2563EB', '#E03131', '#0E7490'];
    const box = ov.querySelector('.welcome-confetti');
    for (let i = 0; i < 28; i++) {
      const p = document.createElement('i'); p.className = 'confetti-piece';
      p.style.left = (Math.random() * 100) + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = (2.2 + Math.random() * 1.8) + 's';
      p.style.animationDelay = (Math.random() * 0.6) + 's';
      if (i % 3 === 0) p.style.borderRadius = '50%';
      box.appendChild(p);
    }
    const close = () => ov.remove();
    ov.querySelector('.welcome-x').onclick = close;
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    ov.querySelector('.welcome-signup').onclick = () => { close(); window.showSignIn ? window.showSignIn('signup') : 0; };
    ov.querySelector('.welcome-login-btn').onclick = () => { close(); window.showSignIn ? window.showSignIn('login') : 0; };
  }
  // 들어오자마자 말고, 좀 둘러본 뒤에(스크롤 내리거나 ~20초) 띄움
  let shown = false;
  function cleanup() { clearTimeout(timer); window.removeEventListener('scroll', onScroll); }
  function trigger() { if (shown) return; shown = true; cleanup(); show(); }
  function onScroll() { if (window.scrollY > 500) trigger(); }
  const timer = setTimeout(trigger, 20000);
  function start() { window.addEventListener('scroll', onScroll, { passive: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
