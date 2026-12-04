// 종목 검색: 전체 종목 색인(코스피+코스닥)을 받아 이름·번호·초성(ㅅㅅㅈㅈ)으로 찾기
(() => {
  'use strict';
  const KEY = 'stock-index-v1', CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const cho = s => [...s].map(ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
  let index = null, loading = null;
  async function load() {
    if (index) return index;
    try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.at < 12 * 36e5 && c.list?.length) return (index = prep(c.list)); } catch {}
    loading ||= fetch('/.netlify/functions/stock-list?index=1').then(r => r.ok ? r.json() : Promise.reject(new Error('index'))).then(list => {
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), list })); } catch {}
      return (index = prep(list));
    }).finally(() => { loading = null; });
    return loading;
  }
  const prep = list => list.map(([code, name, market, type], rank) => ({ code, name, market, type, rank, n: norm(name), c: cho(norm(name)) }));
  function find(q, limit = 8) {
    if (!index) return [];
    const k = norm(q); if (!k) return [];
    const onlyCho = /^[ㄱ-ㅎ]+$/.test(k), out = [];
    for (const s of index) {
      let score = -1;
      if (s.code === k.toUpperCase()) score = 0;
      else if (s.n === k) score = 1;
      else if (s.n.startsWith(k)) score = 2;
      else if (s.code.startsWith(k.toUpperCase())) score = 3;
      else if (s.n.includes(k)) score = 4;
      else if (onlyCho && s.c.includes(k)) score = s.c.startsWith(k) ? 5 : 6;
      if (score >= 0) out.push([score, s.rank, s]);
    }
    return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, limit).map(x => x[2]);
  }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 입력창 + 결과 목록 연결. onPick({code,name})
  function attach(input, list, onPick) {
    let items = [], active = -1;
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
    const draw = () => {
      if (!input.value.trim()) return close();
      items = find(input.value);
      list.innerHTML = items.length ? items.map((s, i) => `<li role="option" id="ss-${i}" aria-selected="${i === active}" data-i="${i}"><b>${esc(s.name)}</b><small>${s.code} · ${s.market === 'KOSPI' ? '코스피' : '코스닥'}${s.type !== '주식' ? ' · ' + s.type : ''}</small></li>`).join('')
        : `<li class="none">${index ? '찾는 종목이 없어요. 이름을 다시 확인해 주세요.' : '종목 목록을 불러오는 중…'}</li>`;
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', list.id);
    input.addEventListener('focus', () => load().then(draw).catch(() => {}), { once: true });
    input.addEventListener('input', () => { active = -1; if (index) draw(); else (draw(), load()).then(draw).catch(() => { list.innerHTML = '<li class="none">목록을 불러오지 못했어요.</li>'; list.hidden = false; }); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!items.length) return; active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; draw(); input.setAttribute('aria-activedescendant', 'ss-' + active); }
      else if (e.key === 'Enter') { e.preventDefault(); const s = items[active >= 0 ? active : 0]; if (s) { onPick(s); input.value = ''; close(); input.blur(); } }
      else if (e.key === 'Escape') close();
    });
    list.addEventListener('mousedown', e => e.preventDefault());
    list.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (!li) return; onPick(items[+li.dataset.i]); input.value = ''; close(); });
    input.addEventListener('blur', () => setTimeout(close, 150));
    return { pickFirst: () => { const s = items[0] || find(input.value)[0]; if (s) { onPick(s); input.value = ''; close(); } return !!s; } };
  }
  window.StockSearch = { load, find, attach };
})();
