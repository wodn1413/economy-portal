// 홈 맨 위 "시장 브리핑" 패널: 코스피 30거래일 흐름 + 코스닥·환율·외국인·기관 매매 (사실만, 해석 없음)
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const fmt = (n, d = 2) => Number(n).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const dir = v => (v > 0 ? 'up' : v < 0 ? 'down' : '');
  const arrow = v => (v > 0 ? '▲' : v < 0 ? '▼' : '');
  const chg = x => x ? `<span class="${dir(x.ratio)}">${arrow(x.ratio)} ${fmt(Math.abs(x.change))} (${x.ratio > 0 ? '+' : ''}${fmt(x.ratio)}%)</span>` : '';
  const eok = v => v == null ? '자료 없음' : `<span class="${dir(v)}">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('ko-KR')}억</span><small>${v > 0 ? '순매수' : v < 0 ? '순매도' : ''}</small>`;
  let rz;
  const pct = x => x ? `<span class="${dir(x.ratio)}">${arrow(x.ratio)} ${fmt(Math.abs(x.ratio))}%</span>` : '';
  const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;

  // 30거래일 선 그래프 (SVG 직접 그림)
  function chart(series, W) {
    const H = 170, P = { l: 6, r: 58, t: 14, b: 26 };
    const v = series.map(s => s.close), lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
    const x = i => P.l + (i * (W - P.l - P.r)) / Math.max(1, v.length - 1);
    const y = c => P.t + (1 - (c - lo) / span) * (H - P.t - P.b);
    const pts = v.map((c, i) => `${x(i).toFixed(1)},${y(c).toFixed(1)}`);
    const iHi = v.indexOf(hi), iLo = v.indexOf(lo), last = v.length - 1;
    const grid = [0, .5, 1].map(f => { const yy = P.t + f * (H - P.t - P.b), val = hi - f * span; return `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" class="g"/><text x="${W - P.r + 8}" y="${yy + 4}" class="ax">${fmt(val, 0)}</text>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
      <defs><linearGradient id="mkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2BD47D" stop-opacity=".32"/><stop offset="1" stop-color="#2BD47D" stop-opacity="0"/></linearGradient></defs>
      ${grid}
      <polygon points="${P.l},${H - P.b} ${pts.join(' ')} ${x(last).toFixed(1)},${H - P.b}" fill="url(#mkg)"/>
      <polyline points="${pts.join(' ')}" fill="none" stroke="#2BD47D" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      <circle cx="${x(iHi)}" cy="${y(hi)}" r="3.5" class="hi"/><circle cx="${x(iLo)}" cy="${y(lo)}" r="3.5" class="lo"/>
      <circle cx="${x(last)}" cy="${y(v[last])}" r="5" class="now"/>
      <text x="${P.l}" y="${H - 6}" class="ax">${md(series[0].date)}</text><text x="${W - P.r}" y="${H - 6}" class="ax" text-anchor="end">${md(series[last].date)}</text>
    </svg><p class="mk-legend"><span><i class="hi"></i>30일 최고 ${fmt(hi)} (${md(series[iHi].date)})</span><span><i class="lo"></i>최저 ${fmt(lo)} (${md(series[iLo].date)})</span></p>`;
  }

  async function load() {
    const panel = $('mk-panel'); if (!panel) return;
    try {
      const r = await fetch('/.netlify/functions/daily-issues?brief=1'); if (!r.ok) throw 0;
      const d = await r.json();
      $('mk-asof').textContent = `${d.label} ${d.open ? '장중 실시간' : '장 마감'} 기준`;
      $('mk-state').textContent = d.open ? '● 장중' : '장 마감';
      $('mk-state').className = 'mk-state' + (d.open ? ' live' : '');
      $('mk-kospi').textContent = fmt(d.kospi.close);
      $('mk-kospi-chg').innerHTML = chg(d.kospi);
      const draw = () => { const w = Math.round($('mk-chart').clientWidth) || 560; if (w !== lastW) { lastW = w; $('mk-chart').innerHTML = chart(d.series || [], w); } };
      let lastW = 0; draw(); window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(draw, 150); });
      const f = d.flows?.kospi;
      $('mk-grid').innerHTML = `
        <div><dt>코스닥</dt><dd>${d.kosdaq ? fmt(d.kosdaq.close) : '—'}<small>${pct(d.kosdaq)}</small></dd></div>
        <div><dt>원/달러</dt><dd>${d.fx ? fmt(d.fx.close) : '—'}<small>${pct(d.fx)}</small></dd></div>
        <div><dt>외국인 · 코스피</dt><dd>${eok(f?.foreign)}</dd></div>
        <div><dt>기관 · 코스피</dt><dd>${eok(f?.institution)}</dd></div>`;
      const t = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(d.builtAt));
      $('mk-src').textContent = `출처: 네이버 증권 · ${md(d.date)} ${t} 집계`;
      panel.classList.add('ready');
      if (d.open) setTimeout(() => { if (!document.hidden) load(); }, 3 * 60e3);
    } catch {
      $('mk-state').textContent = '잠시 후 다시';
      $('mk-chart').innerHTML = '<p class="mk-err">시장 자료를 잠시 불러오지 못했어요. 새로고침해 주세요.</p>';
    }
  }
  document.addEventListener('DOMContentLoaded', load);
})();
