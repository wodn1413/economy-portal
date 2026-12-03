// 상단 티커를 실시간 시세로 교체 (실패하면 data.js의 기본값 유지)
(async function liveTicker() {
  const host = document.getElementById('market-ticker'); if (!host) return;
  const fmt = (n, d) => n.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  async function run() {
    try {
      const res = await fetch('/.netlify/functions/market-quotes', { cache: 'no-store' }); if (!res.ok) return;
      const d = await res.json(); if (!Array.isArray(d.items) || !d.items.length) return;
      const items = d.items.map(q => { const dec = q.price < 10000 ? 2 : 0, tone = q.ratio > 0 ? 'up' : q.ratio < 0 ? 'down' : ''; return `<span>${q.name === 'KOSPI' ? '코스피' : q.name === 'KOSDAQ' ? '코스닥' : q.name === 'USD/KRW' ? '원/달러' : q.name} <b class="${tone}">${fmt(q.price, dec)} ${q.ratio > 0 ? '+' : ''}${q.ratio.toFixed(2)}%</b></span>`; }).join('');
      host.innerHTML = `<div class="ticker-track">${items}${items}</div>`;
      if (d.open) setTimeout(() => !document.hidden && run(), 60e3);
    } catch {}
  }
  run();
})();
