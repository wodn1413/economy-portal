// 종목 차트·수급 보기: 공개 시세와 외국인·기관 매매 기록을 정리해 보여주는 정보·교육용 화면
// (매수·매도 신호, 목표가·손절가, 투자 판단은 제공하지 않음 — 자본시장법상 투자자문으로 보일 수 있는 표현 금지)
// 데이터: /.netlify/functions/stock-data?code=  (한국투자증권 API → 네이버 증권 → 샘플)
(() => {
  'use strict';
  const root = document.getElementById('analysis'); if (!root) return;
  const POPULAR = [['005930', '삼성전자'], ['000660', 'SK하이닉스'], ['005380', '현대차'], ['373220', 'LG에너지솔루션'], ['207940', '삼성바이오로직스'], ['000270', '기아'], ['068270', '셀트리온'], ['035420', 'NAVER'], ['035720', '카카오'], ['196170', '알테오젠']].map(([code, name]) => ({ code, name }));
  const RECENT = 'recent-stocks';
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || '[]'); } catch { return []; } };
  const remember = s => { try { localStorage.setItem(RECENT, JSON.stringify([{ code: s.code, name: s.name }, ...recent().filter(x => x.code !== s.code)].slice(0, 6))); } catch {} };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => Math.round(n).toLocaleString('ko-KR');
  const pct = (a, b) => ((a / b - 1) * 100);
  const sgn = n => (n > 0 ? '+' : '') + (Math.round(n * 10) / 10).toFixed(1) + '%';
  const shares = n => { const a = Math.abs(n); const s = a >= 1e6 ? Math.round(a / 1e4).toLocaleString('ko-KR') + '만' : a >= 1e4 ? (Math.round(a / 1e3) / 10).toLocaleString('ko-KR') + '만' : a.toLocaleString('ko-KR'); return (n > 0 ? '+' : n < 0 ? '-' : '') + s + '주'; };
  let current = '005930', cache = {}, charts = [];

  // ---------- 지표 계산 ----------
  const sma = (a, n) => a.map((_, i) => i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n);
  const ema = (a, n) => { const k = 2 / (n + 1); let e = null; return a.map((v, i) => (e = i === 0 ? v : v * k + e * (1 - k))); };
  function rsi(c, n = 14) { const out = Array(c.length).fill(null); let g = 0, l = 0;
    for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } }
      else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } } return out; }
  function compute(d) {
    const C = d.candles, c = C.map(x => x.c), v = C.map(x => x.v);
    const ma20 = sma(c, 20), ma60 = sma(c, 60), e12 = ema(c, 12), e26 = ema(c, 26);
    const macd = c.map((_, i) => e12[i] - e26[i]), signal = ema(macd, 9), r = rsi(c);
    const sd = c.map((_, i) => i < 19 ? null : Math.sqrt(c.slice(i - 19, i + 1).reduce((s, x) => s + (x - ma20[i]) ** 2, 0) / 20));
    const bbU = ma20.map((m, i) => m === null ? null : m + 2 * sd[i]), bbL = ma20.map((m, i) => m === null ? null : m - 2 * sd[i]);
    const k = C.map((x, i) => { if (i < 13) return null; const w = C.slice(i - 13, i + 1), hh = Math.max(...w.map(y => y.h)), ll = Math.min(...w.map(y => y.l)); return hh === ll ? 50 : (x.c - ll) / (hh - ll) * 100; });
    const kS = k.map((_, i) => i < 15 || k[i - 2] === null ? null : (k[i] + k[i - 1] + k[i - 2]) / 3), dS = kS.map((_, i) => i < 17 || kS[i - 2] === null ? null : (kS[i] + kS[i - 1] + kS[i - 2]) / 3);
    const vAvg = sma(v, 20), vRatio = v.map((x, i) => vAvg[i] ? x / vAvg[i] : null);
    return { ma20, ma60, macd, signal, rsi: r, bbU, bbL, stochK: kS, stochD: dS, vRatio };
  }
  // ---------- 외국인·기관 동시 순매수일 (공개 데이터 그대로) ----------
  const bothDays = d => d.investors.filter(x => x.foreign > 0 && x.institution > 0).map(x => x.t);
  // ---------- 가격 기록 (사실) ----------
  function records(d, I) {
    const C = d.candles, n = C.length - 1, price = C[n].c, y = C.slice(-250), r120 = C.slice(-120);
    const hi = a => a.reduce((m, x) => x.h > m.h ? x : m), lo = a => a.reduce((m, x) => x.l < m.l ? x : m);
    const yH = hi(y), yL = lo(y), rH = hi(r120), rL = lo(r120);
    return { price, rows: [
      { label: `최근 ${y.length}거래일 최고가`, price: yH.h, when: yH.t },
      { label: '최근 120거래일 최고가', price: rH.h, when: rH.t },
      { label: '볼린저밴드 상단 (20일, 2σ)', price: I.bbU[n], when: '오늘 계산값' },
      { label: '현재가', price, when: C[n].t, now: true },
      { label: '20일 평균가', price: I.ma20[n], when: '최근 20거래일 종가 평균' },
      { label: '60일 평균가', price: I.ma60[n], when: '최근 60거래일 종가 평균' },
      { label: '볼린저밴드 하단 (20일, 2σ)', price: I.bbL[n], when: '오늘 계산값' },
      { label: '최근 120거래일 최저가', price: rL.l, when: rL.t },
      { label: `최근 ${y.length}거래일 최저가`, price: yL.l, when: yL.t }
    ].filter(r => r.price).sort((a, b) => b.price - a.price), yH, yL };
  }
  // ---------- 그리기 ----------
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function drawCharts(d, I) {
    charts.forEach(c => c.remove()); charts = [];
    const el = $('an-chart');
    if (!window.LightweightCharts) { el.innerHTML = '<p class="empty">차트 라이브러리를 불러오지 못했습니다.</p>'; return; }
    const LC = window.LightweightCharts, muted = css('--muted'), line = css('--line'), up = css('--up'), down = css('--down');
    el.innerHTML = '';
    const ch = LC.createChart(el, { width: el.clientWidth, height: el.clientHeight, layout: { background: { color: 'transparent' }, textColor: muted, fontFamily: 'Pretendard Variable, sans-serif' },
      grid: { vertLines: { visible: false }, horzLines: { color: line } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false },
      localization: { priceFormatter: p => won(p), dateFormat: 'yyyy-MM-dd' }, crosshair: { mode: 0 }, handleScroll: { vertTouchDrag: false } });
    charts.push(ch);
    const candle = ch.addCandlestickSeries({ upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down });
    candle.setData(d.candles.map(x => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c })));
    const lineData = arr => d.candles.map((x, i) => arr[i] === null ? null : { time: x.t, value: arr[i] }).filter(Boolean);
    ch.addLineSeries({ color: '#f59e0b', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }).setData(lineData(I.ma20));
    ch.addLineSeries({ color: '#10b981', lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }).setData(lineData(I.ma60));
    const volS = ch.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    ch.priceScale('vol').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    volS.setData(d.candles.map(x => ({ time: x.t, value: x.v, color: (x.c >= x.o ? up : down) + '40' })));
    const days = new Set(d.candles.map(c => c.t));
    candle.setMarkers(bothDays(d).filter(t => days.has(t)).map(t => ({ time: t, position: 'belowBar', color: '#7c3aed', shape: 'circle', text: '' })));
    const n = d.candles.length, show = el.clientWidth < 560 ? 60 : 100;
    ch.timeScale().setVisibleLogicalRange({ from: n - show, to: n + 1 });
  }
  const kst = iso => { const k = new Date(Date.parse(iso) + 9 * 36e5); return `${k.getUTCMonth() + 1}/${k.getUTCDate()} ${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`; };
  const md = t => t.slice(5).replace('-', '/');
  // 사실만 적은 문장 (권유·판단 표현 없음)
  function facts(d, I) {
    const n = d.candles.length - 1, p = d.candles[n].c, out = [];
    if (I.ma20[n]) out.push(`현재가는 <b>20일 평균가(${won(I.ma20[n])}원)보다 ${Math.abs(pct(p, I.ma20[n])).toFixed(1)}% ${p >= I.ma20[n] ? '높아요' : '낮아요'}</b>.`);
    const F = d.investors.slice(-5);
    if (F.length) { const sum = k => F.reduce((s, x) => s + x[k], 0), w = v => `${shares(v)} ${v >= 0 ? '순매수' : '순매도'}`; out.push(`최근 ${F.length}거래일 동안 외국인은 <b>${w(sum('foreign'))}</b>, 기관은 <b>${w(sum('institution'))}</b>했어요.`); }
    if (I.rsi[n] !== null) out.push(`RSI(14)는 <b>${Math.round(I.rsi[n])}</b>이에요. <span class="an-edu">RSI는 0~100 사이 값으로, 보통 70 이상을 '과매수', 30 이하를 '과매도' 구간이라고 불러요.</span>`);
    return out;
  }
  function render(d) {
    const I = compute(d), R = records(d, I), n = d.candles.length - 1, last = d.candles[n], prev = d.candles[n - 1];
    const q = d.quote, open = q?.status === 'OPEN';
    const chgWon = q ? q.change : last.c - prev.c, chg = q ? q.ratio : pct(last.c, prev.c), tone = chg > 0 ? 'up' : chg < 0 ? 'down' : '';
    const when = q?.at ? kst(q.at) : md(last.t);
    $('an-source').innerHTML = d.source === 'sample' ? '<span class="an-tag an-sample">샘플 데이터 · 실제 시세 아님</span>'
      : `<span class="an-tag">${d.source === 'kis' ? '한국투자증권' : '네이버 증권'} · ${esc(when)} 기준${open ? ' · <i class="an-live"></i>장중' : ''}${d.stale ? ' · 갱신 지연' : ''}</span>`;
    const F = d.investors, lastF = F.at(-1), five = k => F.slice(-5).reduce((s, x) => s + x[k], 0);
    const who = (label, k) => `<div class="an-who-item"><small>${label}</small><b class="${lastF[k] >= 0 ? 'up' : 'down'}">${shares(lastF[k])}</b><em>${lastF[k] >= 0 ? '순매수' : '순매도'}<br><span style="white-space:nowrap">5일 ${shares(five(k))}</span></em></div>`;
    const box = (cls, label, v, sub) => `<div class="an-key ${cls}"><small>${label}</small><b>${v}</b><em>${sub}</em></div>`;
    $('an-summary').innerHTML = `<div class="an-hero-top">
        <div class="an-price"><small>${esc(d.name)} · ${esc(when)}${open ? ' 실시간' : ''}</small><strong>${won(last.c)}<span class="won">원</span></strong><span class="an-chg ${tone}">${chgWon > 0 ? '▲' : chgWon < 0 ? '▼' : ''}${won(Math.abs(chgWon))} (${sgn(chg)})</span></div></div>
      <ul class="an-say">${facts(d, I).map(x => `<li>${x}</li>`).join('')}</ul>
      <div class="an-keys">
        ${box('', `최근 ${Math.min(250, d.candles.length)}거래일 최고가`, won(R.yH.h), `${md(R.yH.t)} · 현재가 대비 ${sgn(pct(R.yH.h, R.price))}`)}
        ${box('', `최근 ${Math.min(250, d.candles.length)}거래일 최저가`, won(R.yL.l), `${md(R.yL.t)} · 현재가 대비 ${sgn(pct(R.yL.l, R.price))}`)}
        ${box('', '오늘 거래량', Math.round(last.v).toLocaleString('ko-KR') + '주', I.vRatio[n] ? `20일 평균의 ${I.vRatio[n].toFixed(1)}배` : '')}</div>
      ${lastF ? `<div class="an-who"><p>${md(lastF.t)} 투자자별 매매 (주식 수)</p>${who('외국인', 'foreign')}${who('기관', 'institution')}${who('개인', 'individual')}</div>` : ''}`;
    $('an-levels').innerHTML = `<table class="an-table"><thead><tr><th>구분</th><th>가격</th><th>현재가 대비</th><th>기준</th></tr></thead><tbody>${R.rows.map(r => `<tr class="${r.now ? 'is-now' : ''}"><td>${esc(r.label)}</td><td class="num">${won(r.price)}</td><td class="num">${r.now ? '-' : sgn(pct(r.price, R.price))}</td><td>${esc(r.when)}</td></tr>`).join('')}</tbody></table>`;
    const F10 = F.slice(-10).reverse(), closeOf = t => (d.candles.find(x => x.t === t) || {}).c, both = new Set(bothDays(d));
    $('an-flows').innerHTML = F10.length ? `<table class="an-table"><thead><tr><th>날짜</th><th>종가</th><th>외국인</th><th>기관</th><th>개인</th></tr></thead><tbody>${F10.map(f => `<tr class="${both.has(f.t) ? 'is-both' : ''}"><td>${f.t}</td><td class="num">${closeOf(f.t) ? won(closeOf(f.t)) : '-'}</td><td class="num ${f.foreign >= 0 ? 'up' : 'down'}">${shares(f.foreign)}</td><td class="num ${f.institution >= 0 ? 'up' : 'down'}">${shares(f.institution)}</td><td class="num ${f.individual >= 0 ? 'up' : 'down'}">${shares(f.individual)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">이 종목은 투자자별 매매 자료가 없어요.</p>';
    renderCards(d, I);
    drawCharts(d, I);
  }
  // 보조지표 카드: 계산값 + 일반적인 뜻 설명(교육용). 매수·매도 판단 문구 없음
  function renderCards(d, I) {
    const n = d.candles.length - 1, v = { rsi: I.rsi[n], k: I.stochK[n], dd: I.stochD[n], macd: I.macd[n], sig: I.signal[n], bb: (d.candles[n].c - I.bbL[n]) / (I.bbU[n] - I.bbL[n]), g20: pct(d.candles[n].c, I.ma20[n]), g60: pct(d.candles[n].c, I.ma60[n]), vr: I.vRatio[n] };
    const piece = (x, lo, a, b, hi) => { const c = Math.max(lo, Math.min(hi, x)); return c <= a ? (c - lo) / (a - lo) * 30 : c <= b ? 30 + (c - a) / (b - a) * 40 : 70 + (c - b) / (hi - b) * 30; };
    const f2 = x => (Math.round(x * 100) / 100).toLocaleString('ko-KR');
    const cards = [
      { name: 'RSI (14)', main: f2(v.rsi), g: v.rsi, z: [30, 70], st: v.rsi >= 70 ? '70 이상' : v.rsi <= 30 ? '30 이하' : '30~70', read: '최근 14일 오른 폭과 내린 폭의 비율. 보통 70 이상을 과매수, 30 이하를 과매도 구간이라고 불러요.' },
      { name: '스토캐스틱 (14,3,3)', main: `${f2(v.k)} / ${f2(v.dd)}`, g: v.k, z: [20, 80], st: v.k > v.dd ? '%K가 %D 위' : '%K가 %D 아래', read: '최근 14일 가격 범위에서 지금 가격의 위치(0~100). %K와 %D 두 선의 위치를 함께 봐요.' },
      { name: 'MACD (12,26,9)', main: won(v.macd), g: null, st: v.macd > v.sig ? '시그널선 위' : '시그널선 아래', read: `단기·장기 평균의 차이. 시그널선 ${won(v.sig)}. 두 선이 교차하는 것을 '골든크로스·데드크로스'라고 불러요.` },
      { name: '볼린저밴드 %B (20,2)', main: f2(v.bb), g: piece(v.bb, -0.5, 0, 1, 1.5), z: [30, 70], st: v.bb >= 1 ? '상단 밖' : v.bb <= 0 ? '하단 밖' : '밴드 안', read: '밴드 안에서 지금 가격의 위치. 1이면 상단선, 0이면 하단선과 같은 가격이에요.' },
      { name: '이동평균 이격도', main: sgn(v.g20), g: null, st: v.g20 >= 0 ? '20일 평균 위' : '20일 평균 아래', read: `현재가가 20일 평균가와 얼마나 떨어져 있는지. 60일 평균 대비 ${sgn(v.g60)}.` },
      { name: '거래량 비율', main: f2(v.vr) + '배', g: piece(v.vr, 0, 0.7, 1.5, 3), z: [30, 70], st: v.vr >= 1 ? '평균보다 많음' : '평균보다 적음', read: '오늘 거래량이 최근 20일 평균의 몇 배인지 보여줘요.' }
    ];
    $('indicator-board').innerHTML = cards.map(c => `<article class="glass-card ind-card"><div class="ind-head"><h3>${c.name}</h3><span class="ind-badge ind-flat">${esc(c.st)}</span></div><strong class="ind-value">${esc(c.main)}</strong>${c.g !== null ? `<div class="ind-gauge" style="--lo:${c.z[0]}%;--hi:${c.z[1]}%"><i style="left:${c.g}%"></i></div>` : ''}<p class="ind-read">${esc(c.read)}</p></article>`).join('');
  }
  let timer;
  function drawTabs() {
    const r = recent().filter(x => !POPULAR.some(p => p.code === x.code));
    const btn = x => `<button aria-pressed="${x.code === current}" data-code="${x.code}" data-name="${esc(x.name)}">${esc(x.name)}</button>`;
    $('an-tabs').innerHTML = (r.length ? `<span class="an-qlabel">최근 본 종목</span>${r.map(btn).join('')}<span class="an-qlabel">인기 종목</span>` : '<span class="an-qlabel">인기 종목</span>') + POPULAR.map(btn).join('');
  }
  async function load(code, name, quiet) {
    current = code; if (!quiet) drawTabs();
    try {
      if (!cache[code] || quiet) {
        if (!quiet) { $('an-status').textContent = `${name || code} 불러오는 중…`; root.classList.add('is-loading'); }
        const res = await fetch('/.netlify/functions/stock-data?code=' + encodeURIComponent(code), { cache: 'no-store' }); const d = await res.json();
        if (!res.ok || !Array.isArray(d.candles) || d.candles.length < 30) throw new Error(d.error || 'load');
        cache[code] = d;
      }
      if (current !== code) return;
      $('an-status').textContent = ''; root.classList.remove('is-loading'); render(cache[code]);
      if (!quiet) { remember(cache[code]); drawTabs(); const u = new URL(location.href); if (code === '005930') u.searchParams.delete('code'); else u.searchParams.set('code', code); history.replaceState(null, '', u); }
      clearTimeout(timer); if (cache[code].quote?.status === 'OPEN') timer = setTimeout(() => !document.hidden && current === code && load(code, name, true), 60e3);
    } catch (e) { root.classList.remove('is-loading'); if (!quiet) $('an-status').textContent = `${name || code} 시세를 불러오지 못했어요. 상장 폐지됐거나 거래가 적은 종목일 수 있어요.`; }
  }
  const pick = s => { load(s.code, s.name); document.getElementById('analysis').scrollIntoView({ block: 'start' }); };
  window.loadStock = (code, name) => pick({ code, name });
  root.addEventListener('click', e => { const b = e.target.closest('#an-tabs button'); if (b) load(b.dataset.code, b.dataset.name); });
  if (window.StockSearch && $('an-q')) { const ss = StockSearch.attach($('an-q'), $('an-results'), pick); $('an-q-btn')?.addEventListener('click', async () => { await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) $('an-q').focus(); }); }
  document.getElementById('theme-toggle')?.addEventListener('click', () => setTimeout(() => cache[current] && render(cache[current]), 50));
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => charts.forEach(c => { const el = c.chartElement().parentElement; c.applyOptions({ width: el.clientWidth }); }), 150); });
  const start = new URL(location.href).searchParams.get('code');
  load(/^[0-9A-Z]{6}$/.test(start || '') ? start : '005930');
})();
