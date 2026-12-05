// 배당 페이지: 대표 고배당 종목의 배당수익률·주당배당금을 불러와 표로 보여줌
(function () {
  const box = document.getElementById('div-list');
  const asof = document.getElementById('div-asof');
  if (!box) return;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fail = () => { box.innerHTML = '<p class="status-line" style="padding:16px">배당 정보를 잠시 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</p>'; };
  fetch('/.netlify/functions/dividend').then(r => r.json()).then(d => {
    if (!d || !Array.isArray(d.items) || !d.items.length) return fail();
    box.innerHTML = '<ol class="div-rank">' + d.items.map((x, i) =>
      `<li><span class="dr-n">${i + 1}</span>`
      + `<a class="dr-name" href="/stocks/${encodeURIComponent(x.code)}">${esc(x.name)}</a>`
      + `<span class="dr-y">${esc(x.yield)}</span>`
      + `<span class="dr-dps">${x.dps ? '주당 ' + esc(x.dps) : ''}</span></li>`
    ).join('') + '</ol>';
    if (asof && d.asOf) { try { asof.textContent = '기준: ' + new Date(d.asOf).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · 출처: 네이버 증권'; } catch {} }
  }).catch(fail);
})();
