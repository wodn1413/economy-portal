// 소리로 듣기: [data-read="#요소id"] 버튼을 누르면 그 내용을 한국어 음성으로 읽어 줌 (브라우저 내장 음성, 무료)
(() => {
  'use strict';
  const ok = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let current = null;
  const clean = t => String(t || '').replace(/[▲]/g, ' 올라서 ').replace(/[▼]/g, ' 내려서 ').replace(/\+(\d)/g, '플러스 $1').replace(/-(\d[\d,.]*%)/g, '마이너스 $1').replace(/[↗›→★☆🔒📅🔥⭐●]/g, ' ').replace(/\s+/g, ' ').trim();
  function stop() { if (ok) speechSynthesis.cancel(); if (current) { current.setAttribute('aria-pressed', 'false'); current.textContent = current.dataset.label; } current = null; }
  function speak(btn) {
    if (!ok) { window.showToast?.('이 브라우저는 소리로 듣기를 지원하지 않아요.'); return; }
    if (current === btn) { stop(); return; }
    stop();
    const els = btn.dataset.read.split(',').map(s => document.querySelector(s.trim())).filter(Boolean); if (!els.length) return;
    // 비회원: 가려진 값(.mv, 잠긴 표 칸)은 '회원 전용'으로 읽음
    const say = e => { if (window.isMember?.() !== false) return e.innerText; const c = e.cloneNode(true); c.querySelectorAll('.mv, .mlock-t td:not(.free)').forEach(x => { x.textContent = '회원 전용'; }); c.querySelectorAll('.lock-bar').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' '); };
    const text = clean(els.map(say).join('. ')).slice(0, 3000); if (!text) return;
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.92;
    const v = speechSynthesis.getVoices().find(v => /ko/i.test(v.lang)); if (v) u.voice = v;
    u.onend = u.onerror = () => { if (current === btn) stop(); };
    current = btn; btn.dataset.label = btn.dataset.label || btn.textContent; btn.setAttribute('aria-pressed', 'true'); btn.textContent = '■ 그만 듣기';
    speechSynthesis.speak(u);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-read]'); if (b) { e.preventDefault(); speak(b); } });
  window.addEventListener('pagehide', stop);
  // 지원하지 않는 브라우저에서는 버튼 숨김
  document.addEventListener('DOMContentLoaded', () => { if (!ok) document.documentElement.classList.add('no-tts'); });
  window.readAloudButton = (target, label = '🔊 소리로 듣기') => `<button type="button" class="tts-btn" data-read="${target}" aria-pressed="false">${label}</button>`;
})();
