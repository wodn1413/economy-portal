// 전체 종목 페이지: 코스피/코스닥 시가총액 순 목록 + 검색
(() => {
  'use strict';
  const $ = id => document.getElementById(id); if (!$('sl-rows')) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const go = code => { location.href = (window.pageURL ? pageURL('/?code=' + code) : '/?code=' + code) + '#analysis'; };
  let market = 'KOSPI', page = 0, total = 0, busy = false;
  async function more(reset) {
    if (busy) return; busy = true;
    if (reset) { page = 0; $('sl-rows').innerHTML = ''; }
    $('sl-status').textContent = '불러오는 중…'; $('sl-more').disabled = true;
    try {
      const res = await fetch(`/.netlify/functions/stock-list?market=${market}&page=${page + 1}`); const d = await res.json();
      if (!res.ok || !Array.isArray(d.items)) throw new Error();
      page++; total = d.total;
      const start = (page - 1) * 100;
      $('sl-rows').insertAdjacentHTML('beforeend', d.items.map((s, i) => { const tone = s.ratio > 0 ? 'up' : s.ratio < 0 ? 'down' : ''; return `<li><button type="button" data-code="${esc(s.code)}"><span class="sl-name"><em>${start + i + 1}</em><b>${esc(s.name)}</b><small>${esc(s.code)}${s.type !== '주식' ? ' · ' + esc(s.type) : ''} · 시총 ${esc(s.cap.replace(/\s?\d[\d,]*억원$/, '') || s.cap)}</small></span><span class="sl-price">${s.price.toLocaleString('ko-KR')}</span><span class="sl-chg ${tone}">${s.ratio > 0 ? '▲' : s.ratio < 0 ? '▼' : ''}${Math.abs(s.ratio).toFixed(2)}%</span></button></li>`; }).join(''));
      $('sl-status').textContent = `${market === 'KOSPI' ? '코스피' : '코스닥'} ${total.toLocaleString('ko-KR')}개 중 ${Math.min(page * 100, total).toLocaleString('ko-KR')}개`;
      $('sl-more').hidden = page * 100 >= total;
    } catch { $('sl-status').textContent = '목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'; }
    $('sl-more').disabled = false; busy = false;
  }
  $('sl-rows').addEventListener('click', e => { const b = e.target.closest('button[data-code]'); if (b) go(b.dataset.code); });
  $('sl-more').addEventListener('click', () => more());
  document.querySelector('.sl-tabs').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b || b.dataset.m === market) return; market = b.dataset.m; document.querySelectorAll('.sl-tabs button').forEach(x => x.setAttribute('aria-selected', String(x === b))); more(true); });
  if (window.StockSearch) { const ss = StockSearch.attach($('sl-q'), $('sl-results'), s => go(s.code)); $('sl-q-btn').addEventListener('click', async () => { await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) $('sl-q').focus(); }); }
  more(true);
})();
