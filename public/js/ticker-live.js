// 헤더 아래 시장 지수 줄 (코스피·코스닥·관심 종목·환율, 장중 1분마다 갱신)
(async function liveTicker() {
  const host = document.getElementById('market-ticker'); if (!host) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d) => n.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  async function run() {
    try {
      const res = await fetch('/.netlify/functions/market-quotes', { cache: 'no-store' }); if (!res.ok) throw 0;
      const d = await res.json(); if (!Array.isArray(d.items) || !d.items.length) throw 0;
      host.innerHTML = d.items.map(q => { const dec = q.price < 10000 ? 2 : 0, tone = q.ratio > 0 ? 'up' : q.ratio < 0 ? 'down' : ''; const href = q.code ? `/?code=${q.code}#analysis` : q.name === 'USD/KRW' ? '/library?tab=us' : '/research'; return `<a class="index-chip" href="${href}" title="${q.code ? '차트 보기' : '시장 정리 보기'}"><em>${q.name === 'KOSPI' ? '코스피' : q.name === 'KOSDAQ' ? '코스닥' : q.name === 'USD/KRW' ? '원/달러' : esc(q.name)}</em><b>${fmt(q.price, dec)}</b><i class="${tone}">${q.ratio > 0 ? '▲' : q.ratio < 0 ? '▼' : ''}${Math.abs(q.ratio).toFixed(2)}%</i></a>`; }).join('') + `<span class="index-time">${d.open ? '장중' : '장 마감'} · 네이버 증권</span>`;
      if (d.open) setTimeout(() => !document.hidden && run(), 60e3);
    } catch { host.innerHTML = '<span class="index-wait">시장 지수를 불러오지 못했어요.</span>'; }
  }
  run();
})();
