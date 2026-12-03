// 내 관심 종목: 로그인 없이 이 기기에 저장 (localStorage). 홈 맨 위에 현재가를 크게 보여줌.
(() => {
  'use strict';
  const KEY = 'si-my-stocks', MAX = 12;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(x => /^[0-9A-Z]{6}$/.test(x?.code || '')) : []; } catch { return []; } };
  const write = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, MAX))); } catch {} };
  const has = code => read().some(x => x.code === code);
  function toggle(code, name) {
    let a = read();
    if (a.some(x => x.code === code)) { a = a.filter(x => x.code !== code); window.showToast?.(`${name}을(를) 내 관심 종목에서 뺐어요.`); }
    else { if (a.length >= MAX) { window.showToast?.(`관심 종목은 ${MAX}개까지 담을 수 있어요.`); return; } a.unshift({ code, name }); window.showToast?.(`${name}을(를) 내 관심 종목에 담았어요. 홈 맨 위에서 볼 수 있어요.`); }
    write(a); sync(); draw();
  }
  // 차트 제목 옆 ☆ 버튼 상태 맞추기
  function sync() {
    document.querySelectorAll('[data-my-stock]').forEach(b => { const on = has(b.dataset.myStock); b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? '★ 관심 종목에 담김' : '☆ 관심 종목 담기'; });
  }
  let timer;
  async function draw() {
    const host = document.getElementById('my-stocks'); if (!host) return;
    const list = read();
    if (!list.length) { host.innerHTML = `<div class="my-empty"><b>⭐ 내 관심 종목</b><span>자주 보는 종목을 담아 두면 여기에서 바로 볼 수 있어요. 종목 차트 위의 <em>☆ 관심 종목 담기</em>를 눌러 보세요.</span></div>`; return; }
    host.innerHTML = `<div class="my-head"><b>⭐ 내 관심 종목</b><small id="my-time"></small></div><div class="my-list">${list.map(s => `<a class="my-item" href="/?code=${s.code}#analysis" data-code="${s.code}"><span class="my-name">${esc(s.name)}</span><b class="my-price">…</b><span class="my-chg"></span></a>`).join('')}</div>`;
    host.querySelectorAll('.my-item').forEach(a => a.addEventListener('click', e => { if (window.loadStock) { e.preventDefault(); window.loadStock(a.dataset.code, a.querySelector('.my-name').textContent); document.getElementById('analysis')?.scrollIntoView({ behavior: 'smooth' }); } }));
    try {
      const r = await fetch('/.netlify/functions/market-quotes?codes=' + list.map(s => s.code).join(',')); if (!r.ok) throw 0;
      const d = await r.json(), Q = new Map((d.quotes || []).map(q => [q.code, q]));
      host.querySelectorAll('.my-item').forEach(a => { const q = Q.get(a.dataset.code); if (!q) return;
        const t = q.ratio > 0 ? 'up' : q.ratio < 0 ? 'down' : '';
        a.querySelector('.my-price').textContent = Math.round(q.price).toLocaleString('ko-KR') + '원';
        const c = a.querySelector('.my-chg'); c.className = 'my-chg ' + t; c.textContent = `${q.ratio > 0 ? '▲' : q.ratio < 0 ? '▼' : ''} ${Math.abs(q.ratio).toFixed(2)}%`; });
      const tm = document.getElementById('my-time'); if (tm) tm.textContent = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()) + ' 기준';
    } catch { const tm = document.getElementById('my-time'); if (tm) tm.textContent = '시세를 잠시 불러오지 못했어요'; }
    clearTimeout(timer); timer = setTimeout(() => { if (!document.hidden) draw(); }, 60e3);
  }
  window.MyStocks = { toggle, has, sync, draw, list: read };
  document.addEventListener('click', e => { const b = e.target.closest('[data-my-stock]'); if (b) toggle(b.dataset.myStock, b.dataset.name || b.dataset.myStock); });
  document.addEventListener('DOMContentLoaded', draw);
})();
