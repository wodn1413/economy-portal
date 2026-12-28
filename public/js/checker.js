// 주식검사기(예측기): 종목을 넣으면 지지·저항·박스권·수급을 찍고, 차트 오른쪽 빈(미래) 공간에 예상 경로(참고용 예시)를 그림.
// '예상 경로'는 앞으로를 맞히는 예측이 아니라 과거 지지·저항으로 그린 예시이며, 매수·매도 권유가 아님.
(() => {
  'use strict';
  if (document.body.dataset.page !== 'checker') return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => Math.round(n).toLocaleString('ko-KR');
  const pct = (a, b) => ((a / b - 1) * 100);
  const sgn = n => (n > 0 ? '+' : '') + (Math.round(n * 10) / 10).toFixed(1) + '%';
  const shares = n => { const a = Math.abs(n); const s = a >= 1e4 ? (Math.round(a / 1e3) / 10).toLocaleString('ko-KR') + '만' : a.toLocaleString('ko-KR'); return (n > 0 ? '+' : n < 0 ? '-' : '') + s + '주'; };
  const POPULAR = [['005930', '삼성전자'], ['000660', 'SK하이닉스'], ['005380', '현대차'], ['373220', 'LG에너지솔루션'], ['000270', '기아'], ['035420', 'NAVER'], ['035720', '카카오'], ['247540', '에코프로비엠']];

  let chart = null, cache = {}, current = '', timer = 0, fcTimer = 0, fcDir = 'auto';

  // ── 지지·저항(최근 120일 고·저점을 ±2%로 묶어 자주 닿은 가격대) ──
  function levels(candles) {
    const C = candles.slice(-120), W = 5, piv = [], price = candles.at(-1).c;
    for (let i = W; i < C.length - W; i++) { const w = C.slice(i - W, i + W + 1);
      if (C[i].h === Math.max(...w.map(x => x.h))) piv.push({ p: C[i].h });
      if (C[i].l === Math.min(...w.map(x => x.l))) piv.push({ p: C[i].l }); }
    const cl = [];
    piv.sort((a, b) => a.p - b.p).forEach(x => { const c = cl.find(c => Math.abs(x.p / c.p - 1) <= 0.02); if (c) { c.n++; c.sum += x.p; c.p = c.sum / c.n; } else cl.push({ p: x.p, sum: x.p, n: 1 }); });
    const near = (a, b) => Math.abs(a.p / price - 1) - Math.abs(b.p / price - 1);
    const res = cl.filter(c => c.p > price * 1.005).sort((a, b) => b.n - a.n || near(a, b)).slice(0, 2).sort((a, b) => a.p - b.p);
    const sup = cl.filter(c => c.p < price * 0.995).sort((a, b) => b.n - a.n || near(a, b)).slice(0, 2).sort((a, b) => b.p - a.p);
    return { res, sup, price };
  }
  function flows(inv, days) { const F = inv.slice(-days); return { f: F.reduce((s, x) => s + (x.foreign || 0), 0), i: F.reduce((s, x) => s + (x.institution || 0), 0) }; }
  function rsi14(c, n = 14) { if (c.length < n + 1) return null; let g = 0, l = 0; for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; d > 0 ? g += d : l -= d; } g /= n; l /= n; let r = 100 - 100 / (1 + (l === 0 ? 100 : g / l)); for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + (d > 0 ? d : 0)) / n; l = (l * (n - 1) + (d < 0 ? -d : 0)) / n; r = 100 - 100 / (1 + (l === 0 ? 100 : g / l)); } return r; }
  // 현재 상황을 교육용 문장으로 풀어줌(권유 아님 — '~로 보기도 해요' 식)
  function explain(d, price, boxTop, boxBot, L) {
    const C = d.candles, cl = C.map(x => x.c), out = [];
    const ma = n => cl.length < n ? null : cl.slice(-n).reduce((a, b) => a + b, 0) / n;
    const ma20 = ma(20), ma60 = ma(60), r = rsi14(cl);
    // 1) 현재가 위치
    if (price <= boxTop && price >= boxBot) out.push(`지금 <b>${won(price)}원</b>은 <b>박스권(${won(boxBot)}~${won(boxTop)}원) 안</b>에 있어요. 보통 이 구간에서 오르내려요. 위 <b style="color:var(--down)">저항 ${won(boxTop)}원</b>을 확실히 뚫으면 더 오르는 힘이 생겼다고 보는 사람이 많고, 아래 <b style="color:var(--up)">지지 ${won(boxBot)}원</b>을 깨고 내려가면 약세로 보기도 해요.`);
    else if (price > boxTop) out.push(`지금은 가까운 <b>저항 ${won(boxTop)}원보다 위</b>에 있어요. 최근 고점들을 넘은 상태라 힘이 세다고 보기도 하고, 반대로 눌림(되돌림)이 올 수 있다고 보기도 해요.`);
    else out.push(`지금은 가까운 <b>지지 ${won(boxBot)}원보다 아래</b>에 있어요. 지지로 봤던 가격을 내준 상태라 약세로 보는 사람이 많아요. 다시 그 위로 올라서면 회복 신호로 보기도 해요.`);
    // 2) 추세(이동평균선)
    if (ma20 && ma60) {
      if (ma20 >= ma60) out.push(`단기 평균(20일선)이 장기 평균(60일선) <b>위</b>에 있어요(정배열) — 보통 <b class="up">상승·강세 추세</b>로 봐요.`);
      else out.push(`단기 평균(20일선)이 장기 평균(60일선) <b>아래</b>에 있어요(역배열) — 보통 <b class="down">하락·약세 추세</b>로 봐요. 20일선을 위로 넘어서면 분위기 전환 신호로 보기도 해요.`);
      out.push(`현재가는 20일선(${won(ma20)}원)보다 ${price >= ma20 ? '<b class="up">위</b>에 있어요' : '<b class="down">아래</b>에 있어요'}.`);
    }
    // 3) 수급
    const f5 = flows(d.investors || [], 5);
    if (f5.f > 0 && f5.i > 0) out.push(`최근 5일 <b>외국인·기관이 둘 다 사는 중</b>이에요 — 수급이 좋다고 보기도 해요.`);
    else if (f5.f < 0 && f5.i < 0) out.push(`최근 5일 <b>외국인·기관이 둘 다 파는 중</b>이에요 — 수급이 약하다고 보기도 해요.`);
    else out.push(`최근 5일 외국인·기관 <b>수급이 엇갈려요</b>(한쪽은 사고 한쪽은 팜). 둘 다 같은 방향이면 힘이 더 실린다고 보기도 해요.`);
    // 4) RSI
    if (r != null) {
      if (r >= 70) out.push(`RSI는 <b>${Math.round(r)}</b>로 <b class="down">70 이상(과매수)</b> 구간이에요 — 단기 과열로 보기도 해요.`);
      else if (r <= 30) out.push(`RSI는 <b>${Math.round(r)}</b>로 <b class="up">30 이하(과매도)</b> 구간이에요 — 단기 낙폭과대라 반등을 보기도 해요.`);
      else out.push(`RSI는 <b>${Math.round(r)}</b>로 중간 구간(30~70)이에요.`);
    }
    out.push(`<span class="chk-note">위 설명은 <b>과거 기록으로 본 참고</b>일 뿐, 앞으로의 가격을 알려주는 게 아니에요. 매수·매도 권유가 아니며 <b>최종 판단과 책임은 본인</b>에게 있어요.</span>`);
    return `<ul class="chk-ul">${out.map(x => `<li>${x}</li>`).join('')}</ul>`;
  }
  function futureDates(lastStr, n) { const out = [], d = new Date(lastStr + 'T00:00:00'); while (out.length < n) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w === 0 || w === 6) continue; out.push(d.toISOString().slice(0, 10)); } return out; }

  let lcP = null; const ensureLC = () => window.LightweightCharts ? Promise.resolve() : (lcP ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/vendor/lightweight-charts-4.2.3.js'; s.onload = ok; s.onerror = () => { lcP = null; no(); }; document.head.appendChild(s); }));

  function fcOn() { try { return localStorage.getItem('chk-fc') !== '0'; } catch { return true; } } // 기본 켜짐

  function drawChart(d) {
    const el = $('chk-chart'); if (!window.LightweightCharts) { el.innerHTML = '<p class="empty">차트를 불러오지 못했습니다.</p>'; return; }
    if (fcTimer) { clearInterval(fcTimer); fcTimer = 0; }
    if (chart) { chart.remove(); chart = null; }
    el.innerHTML = '';
    const cs = getComputedStyle(document.documentElement), cv = (n, f) => (cs.getPropertyValue(n).trim() || f);
    const bg = cv('--chart-bg', '#ffffff'), ink = cv('--chart-ink', '#1e2a3a'), muted = cv('--chart-muted', '#5a6b63'), line = cv('--chart-line', '#e3e8ee');
    const LC = window.LightweightCharts;
    const ch = LC.createChart(el, { width: el.clientWidth, height: el.clientHeight,
      layout: { background: { color: bg }, textColor: muted, fontFamily: 'Pretendard Variable, sans-serif', fontSize: 12, attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: line } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.26 } },
      timeScale: { borderVisible: false, rightOffset: 2 },
      localization: { locale: 'ko-KR', priceFormatter: p => won(p) }, crosshair: { mode: 0 }, handleScroll: { vertTouchDrag: false } });
    chart = ch;
    const recent = d.candles.slice(-110);
    const L = levels(d.candles), price = L.price, lastT = recent.at(-1).t;
    const F = 16, fut = futureDates(lastT, F);
    const boxTop = L.res[0] ? L.res[0].p : price * 1.05, boxBot = L.sup[0] ? L.sup[0].p : price * 0.95;
    const allT = [...recent.map(x => x.t), ...fut];
    const futSet = new Set(fut);
    // 미래(아직 오지 않은) 구간을 옅은 회색으로 꽉 채워 '진짜 차트'와 구분
    const fh = ch.addHistogramSeries({ priceScaleId: 'fh', color: 'rgba(120,130,140,.17)', lastValueVisible: false, priceLineVisible: false });
    ch.priceScale('fh').applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false });
    fh.setData(allT.map(t => futSet.has(t) ? { time: t, value: 1 } : { time: t }));
    // 박스권 음영: 가까운 지지~저항 사이를 옅게 채움
    const band = ch.addBaselineSeries({ baseValue: { type: 'price', price: boxBot }, topFillColor1: 'rgba(0,136,63,.08)', topFillColor2: 'rgba(0,136,63,.08)', bottomFillColor1: 'transparent', bottomFillColor2: 'transparent', topLineColor: 'transparent', bottomLineColor: 'transparent', lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
    band.setData(allT.map(t => ({ time: t, value: boxTop })));
    // 일봉 캔들(한국식: 상승 빨강 / 하락 파랑) — 진짜 증권사 차트처럼
    const candle = ch.addCandlestickSeries({ upColor: '#e03131', downColor: '#1971c2', borderUpColor: '#e03131', borderDownColor: '#1971c2', wickUpColor: '#e03131', wickDownColor: '#1971c2', priceLineVisible: false });
    candle.setData([...recent.map(x => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c })), ...fut.map(t => ({ time: t }))]);
    candle.setMarkers([{ time: lastT, position: 'belowBar', color: ink, shape: 'arrowUp', text: '지금' }]);
    // 지지·저항선
    L.res.forEach((c, i) => candle.createPriceLine({ price: c.p, color: '#e8590c', lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: `저항${L.res.length > 1 ? i + 1 : ''}` }));
    L.sup.forEach((c, i) => candle.createPriceLine({ price: c.p, color: '#2b8a3e', lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: `지지${L.sup.length > 1 ? i + 1 : ''}` }));
    // 이동평균선(20·60일)
    const sma = (a, n) => a.map((_, i) => i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n);
    const closes = recent.map(x => x.c);
    const maLine = (arr, color) => { const ls = ch.addLineSeries({ color, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      ls.setData(recent.map((x, i) => arr[i] == null ? null : { time: x.t, value: arr[i] }).filter(Boolean)); };
    maLine(sma(closes, 20), '#f59f00'); maLine(sma(closes, 60), '#7048e8');
    // 거래량 막대(아래)
    const vol = ch.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    ch.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    vol.setData(recent.map(x => ({ time: x.t, value: x.v, color: (x.c >= x.o ? 'rgba(224,49,49,.35)' : 'rgba(25,113,194,.35)') })));
    // 예상 경로(참고용 예시): 켰을 때만. 선택한 방향(상승·횡보·하락)을 '예시 캔들'로 오른쪽에 쭉 그려 → 깜빡 → 멈춤.
    // 기본 방향은 데이터(수급·추세)로 자동 선택하고, 사용자가 버튼으로 바꿀 수 있음. 어디로 갈지는 단정하지 않음(근거는 아래 패널).
    let effDir = 'side';
    if (fcOn()) {
      const stop = boxBot * 0.975;
      // 데이터 기반 기본 방향(lean)
      const invv = d.investors || [], g5 = flows(invv, 5), g20 = flows(invv, 20), closesA = recent.map(x => x.c);
      const ma20v = closesA.length >= 20 ? closesA.slice(-20).reduce((a, b) => a + b, 0) / 20 : price;
      const ma60v = closesA.length >= 60 ? closesA.slice(-60).reduce((a, b) => a + b, 0) / 60 : price;
      let bull = 0, bear = 0;
      [g5.f + g5.i, g20.f + g20.i, price - ma20v, ma20v - ma60v].forEach(v => { if (v > 0) bull++; else if (v < 0) bear++; });
      const lean = bull > bear ? 'up' : bear > bull ? 'down' : 'side';
      effDir = (fcDir === 'up' || fcDir === 'side' || fcDir === 'down') ? fcDir : lean;
      // 선택 방향으로 향하는 예시 캔들(한국식 빨강↑/파랑↓, 반투명=예시). 박스권 안으로 제한.
      const target = effDir === 'up' ? boxTop : effDir === 'down' ? stop : price;
      // 자연스러운 경로: 추세(drift)에 변동(noise)을 섞어 되돌림(눌림·반등)이 나오게. 종목·가격으로 시드 고정(새로고침해도 같은 모양).
      // 변동폭(vol)을 추세(drift)보다 크게 둬야 상승 중에도 음봉, 하락 중에도 양봉이 섞임.
      const drift = (target - price) / F, vol = Math.max(Math.abs(drift) * 1.9, price * 0.013), loB = boxBot * 0.955, hiB = boxTop * 1.045;
      let seed = 0; const sk = (current || '0') + Math.round(price); for (let k = 0; k < sk.length; k++) seed = (seed * 31 + sk.charCodeAt(k)) >>> 0; seed = (seed % 9973) + 1;
      const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      let prev = price; const fc = [];
      for (let i = 0; i < F; i++) {
        let c = prev + drift + (rnd() * 2 - 1) * vol;
        c = Math.max(loB, Math.min(hiB, c));
        const o = prev, hh = Math.max(o, c) + rnd() * vol * 0.8, ll = Math.min(o, c) - rnd() * vol * 0.8;
        fc.push({ time: fut[i], open: o, high: hh, low: ll, close: c }); prev = c;
      }
      if (effDir === 'down') candle.createPriceLine({ price: stop, color: '#e8590c', lineWidth: 1, lineStyle: 3, axisLabelVisible: false, title: '손절(예시)' });
      // 예상 캔들은 실제 캔들(빨강/파랑)과 확실히 구분되도록 '회색 고스트' 색으로(= 아직 오지 않은 예시).
      const fser = ch.addCandlestickSeries({ upColor: 'rgba(140,148,160,0.5)', downColor: 'rgba(90,98,112,0.72)', borderUpColor: '#8c94a0', borderDownColor: '#5a6270', wickUpColor: '#8c94a0', wickDownColor: '#5a6270', priceLineVisible: false, lastValueVisible: false });
      // 애니메이션: 캔들이 왼→오른쪽으로 쭉 나타남 → 몇 번 깜빡 → 멈춤. 모션 최소화면 바로 전체 표시.
      const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
      if (reduce) { try { fser.setData(fc); } catch {} }
      else {
        let i = 0, phase = 'reveal', on = true, cyc = 0, bt = 0;
        fcTimer = setInterval(() => {
          if (phase === 'reveal') { i++; try { fser.setData(fc.slice(0, i)); } catch {} if (i >= fc.length) phase = 'blink'; }
          else { bt++; if (bt % 3 === 0) { on = !on; try { fser.applyOptions({ visible: on }); } catch {} if (on) cyc++; if (cyc >= 3) { try { fser.applyOptions({ visible: true }); } catch {} clearInterval(fcTimer); fcTimer = 0; } } }
        }, 120);
      }
    }
    const total = recent.length + F;
    // 화면이 좁으면 최근 봉을 적게 보여 캔들을 더 굵고 선명하게(모바일 가독성)
    const visBars = el.clientWidth < 420 ? 38 : el.clientWidth < 680 ? 48 : 60;
    try { ch.timeScale().setVisibleLogicalRange({ from: Math.max(0, recent.length - visBars), to: total + 1 }); } catch {}
    // 마우스(손가락) 올린 날의 종가·등락·외국인/기관
    const closeMap = new Map(recent.map((x, i) => [x.t, i])), invMap = new Map((d.investors || []).map(x => [x.t, x])), hv = $('chk-hover');
    const hoverHTML = t => { const idx = closeMap.get(t); if (idx === undefined) return ''; const c = recent[idx], prev = idx > 0 ? recent[idx - 1].c : c.c, ch2 = pct(c.c, prev), f = invMap.get(t);
      return `<b>${t.replace(/-/g, '.')}</b> 종가 <b>${won(c.c)}원</b> <span class="${ch2 >= 0 ? 'up' : 'down'}">${sgn(ch2)}</span>`
        + (f ? ` · 외국인 <b class="${f.foreign >= 0 ? 'up' : 'down'}">${shares(f.foreign)}</b> · 기관 <b class="${f.institution >= 0 ? 'up' : 'down'}">${shares(f.institution)}</b>` : ''); };
    const lastT2 = recent.at(-1).t; if (hv) hv.innerHTML = hoverHTML(lastT2);
    ch.subscribeCrosshairMove(prm => { if (!hv) return; const t = typeof prm.time === 'string' ? prm.time : null; hv.innerHTML = (t && closeMap.has(t)) ? hoverHTML(t) : hoverHTML(lastT2); });
    // 범례
    $('chk-legend').innerHTML = `<span><i class="ln" style="background:#f59f00"></i>20일선</span><span><i class="ln" style="background:#7048e8"></i>60일선</span><span><i class="dash" style="border-color:#2b8a3e"></i>지지선</span><span><i class="dash" style="border-color:#e8590c"></i>저항선</span><span><i class="box"></i>박스권</span>${fcOn() ? '<span><i class="box" style="background:rgba(120,130,140,.5)"></i>예상 경로(회색=예시, 실제 아님)</span>' : ''}<span class="chk-now-lbl">▦ 오른쪽 회색 칸 = 아직 오지 않은 미래</span>`;
    return { L, price, boxTop, boxBot, dir: effDir };
  }

  function render(d) {
    $('chk-main').hidden = false;
    $('chk-name').innerHTML = `${esc(d.name)} <small>${esc(d.code || current)} · 일봉</small>`;
    const price = d.candles.at(-1).c, prev = d.candles.at(-2)?.c || price, ch = pct(price, prev);
    $('chk-price').innerHTML = `${won(price)}원 <b class="${ch >= 0 ? 'up' : 'down'}">${sgn(ch)}</b>`;
    const info = drawChart(d) || {};
    const L = info.L || levels(d.candles);
    // 예상 방향 버튼(선택 방향 캔들). 기본은 데이터 자동 선택(info.dir).
    const dirEl = $('chk-dir');
    if (dirEl) {
      if (!fcOn()) { dirEl.innerHTML = ''; }
      else {
        const cur = info.dir || 'side';
        const btn = (k, label) => `<button type="button" class="chk-dirbtn" data-dir="${k}"${cur === k ? ' aria-pressed="true"' : ''}>${label}</button>`;
        dirEl.innerHTML = `<div class="chk-dir-row"><span class="chk-dir-lbl">예상 방향 캔들</span>${btn('up', '📈 상승')}${btn('side', '➡️ 횡보')}${btn('down', '📉 하락')}${fcDir === 'auto' ? '<span class="chk-dir-auto">데이터 자동</span>' : ''}</div><p class="chk-dir-cap">※ 오른쪽 <b>회색 캔들</b>은 실제가 아니라 "이 조건이면 이렇게 볼 수도 있다"는 <b>조건부 예시</b>예요. 실제 주가는 전혀 다르게 움직일 수 있어요.</p>`;
        dirEl.querySelectorAll('.chk-dirbtn').forEach(b => b.onclick = () => { fcDir = b.dataset.dir; render(d); });
      }
    }
    // 박스권
    const boxT = info.boxTop, boxB = info.boxBot;
    $('chk-box').innerHTML = `<p class="chk-big">${won(boxB)} ~ ${won(boxT)}원</p>
      <p class="chk-mini">가까운 <b style="color:var(--down)">저항 ${L.res[0] ? won(L.res[0].p) + '원 (' + sgn(pct(L.res[0].p, price)) + ')' : '없음'}</b> · <b style="color:var(--up)">지지 ${L.sup[0] ? won(L.sup[0].p) + '원 (' + sgn(pct(L.sup[0].p, price)) + ')' : '없음'}</b></p>
      <p class="chk-note">이 구간 안에서 오르내리는 경우가 많았어요(박스권). 위를 뚫으면 강세, 아래를 깨면 약세로 보기도 해요.</p>`;
    // 쉬운 해설(현재 상황)
    $('chk-explain').innerHTML = explain(d, price, boxT, boxB, L);
    // 수급
    const f5 = flows(d.investors || [], 5), f20 = flows(d.investors || [], 20);
    const badge = (v) => `<b class="${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${shares(v)}</b> <small>${v > 0 ? '순매수' : v < 0 ? '순매도' : '-'}</small>`;
    $('chk-flow').innerHTML = `<div class="chk-flow-row"><span>최근 5일 외국인</span>${badge(f5.f)}</div>
      <div class="chk-flow-row"><span>최근 5일 기관</span>${badge(f5.i)}</div>
      <div class="chk-flow-row"><span>최근 20일 합계</span><b class="${(f20.f + f20.i) >= 0 ? 'up' : 'down'}">${(f20.f + f20.i) >= 0 ? '순매수 우세' : '순매도 우세'}</b></div>`;
    // 예상 경로: 방향을 셋(상승·횡보·하락)으로 나눠 '근거'와 함께 제시(단정 아님)
    const stop = boxB * 0.975;
    const closes = d.candles.map(c => c.c), vols = d.candles.map(c => c.v || 0), rsi = rsi14(closes);
    const maN = n => closes.length >= n ? closes.slice(-n).reduce((a, b) => a + b, 0) / n : null;
    const ma20 = maN(20), ma60 = maN(60), su5 = f5.f + f5.i, su20 = f20.f + f20.i;
    const distRes = pct(boxT, price), distSup = pct(boxB, price);
    const up20 = ma20 && ma60 && price > ma20 && ma20 > ma60, dn20 = ma20 && ma60 && price < ma20 && ma20 < ma60;
    const avgV = (a, n) => a.length >= n ? a.slice(-n).reduce((x, y) => x + y, 0) / n : null;
    const v5 = avgV(vols, 5), v20 = avgV(vols, 20), volUp = v5 && v20 && v5 > v20 * 1.12, volDn = v5 && v20 && v5 < v20 * 0.88;
    const win = closes.slice(-240), hi52 = Math.max(...win), lo52 = Math.min(...win), pos52 = hi52 > lo52 ? (price - lo52) / (hi52 - lo52) * 100 : 50;
    const disp = ma20 ? price / ma20 * 100 : 100;
    let bull = 0, bear = 0; [su5, su20, price - (ma20 || price), (ma20 || 0) - (ma60 || 0)].forEach(v => { if (v > 0) bull++; else if (v < 0) bear++; });
    const lean = bull > bear ? 'up' : bear > bull ? 'down' : 'side', leanLabel = lean === 'up' ? '📈 상승' : lean === 'down' ? '📉 하락' : '➡️ 횡보';
    const li = arr => arr.length ? arr.map(x => `<li>${x}</li>`).join('') : '<li class="muted">지금은 이 방향을 뒷받침할 뚜렷한 신호가 약해요.</li>';
    const upWhy = [];
    if (su5 > 0 || su20 > 0) upWhy.push('외국인·기관 <b class="up">순매수</b> 유입(수급 긍정)');
    if (up20) upWhy.push('단기 이동평균 <b class="up">정배열</b>(20>60일선)');
    if (distSup > -4) upWhy.push(`지지 ${won(boxB)}원 부근 — <b>반등 시도</b> 자리`);
    if (rsi != null && rsi < 65) upWhy.push(`RSI ${Math.round(rsi)} · 과열 아님(위로 갈 여력)`);
    if (pos52 < 32) upWhy.push(`52주 <b>저점권(${Math.round(pos52)}%)</b> — 낙폭과대 반등 기대`);
    if (disp < 96) upWhy.push(`20일선보다 <b>${(disp - 100).toFixed(1)}%</b> 아래 — 되돌림 반등 여지`);
    if (volUp && price >= (closes.at(-2) || price)) upWhy.push('최근 <b>거래량 증가</b>와 함께 반등 시도');
    const dnWhy = [];
    if (su5 < 0 || su20 < 0) dnWhy.push('외국인·기관 <b class="down">순매도</b>(수급 부담)');
    if (dn20) dnWhy.push('이동평균 <b class="down">역배열</b>(20<60일선, 약세 흐름)');
    if (distRes < 4) dnWhy.push(`저항 ${won(boxT)}원이 머리 위 — <b>상단 부담</b>`);
    if (rsi != null && rsi > 70) dnWhy.push(`RSI ${Math.round(rsi)} · <b>과열</b>(차익 매물 가능)`);
    if (pos52 > 70) dnWhy.push(`52주 <b>고점권(${Math.round(pos52)}%)</b> — 차익실현 부담`);
    if (volUp && price <= (closes.at(-2) || price)) dnWhy.push('<b>거래량 늘며 하락</b> — 매도 압력');
    if (disp > 108) dnWhy.push(`20일선보다 <b>+${(disp - 100).toFixed(1)}%</b> 위 — 단기 과열(되돌림 주의)`);
    const sideWhy = [`박스권 <b>${won(boxB)}~${won(boxT)}원</b> 안에서 오르내릴 수 있어요`];
    if (!volUp && !volDn) sideWhy.push('거래량이 평이 — 큰 쏠림 신호 없음');
    if (rsi != null && rsi >= 42 && rsi <= 62) sideWhy.push(`RSI ${Math.round(rsi)} · 중립권`);
    sideWhy.push('뚜렷한 돌파·이탈 전까지는 방향성이 제한적');
    const act = k => lean === k ? ' is-lean' : '';
    $('chk-scenario').innerHTML = `
      <div class="chk-scn-sum">📊 자동 신호 집계 — 강세 <b class="up">${bull}</b> · 약세 <b class="down">${bear}</b> · 중립 ${4 - bull - bear} → 데이터가 상대적으로 가리키는 쪽 <b>${leanLabel}</b> <small>(규칙 기반 참고, 예측 아님)</small></div>
      <div class="chk-scn up${act('up')}"><div class="chk-scn-h"><b>📈 상승 시나리오</b><span class="up">목표 저항 ${won(boxT)}원 (${sgn(distRes)})</span></div>
        <p class="chk-scn-cond">이렇게 되려면 · 저항 <b>${won(boxT)}원</b>을 거래량 동반해 <b>돌파</b></p>
        <p class="chk-scn-why-h">그렇게 볼 근거</p><ul class="chk-scn-why">${li(upWhy)}</ul></div>
      <div class="chk-scn side${act('side')}"><div class="chk-scn-h"><b>➡️ 횡보 시나리오</b><span>박스권 유지</span></div>
        <p class="chk-scn-cond">이렇게 되려면 · 지지~저항 사이에서 <b>관망</b> 지속</p>
        <p class="chk-scn-why-h">그렇게 볼 근거</p><ul class="chk-scn-why">${li(sideWhy)}</ul></div>
      <div class="chk-scn down${act('down')}"><div class="chk-scn-h"><b>📉 하락 시나리오</b><span class="down">지지 ${won(boxB)}원 (${sgn(distSup)})</span></div>
        <p class="chk-scn-cond">이렇게 되려면 · 지지 <b>${won(boxB)}원</b> <b>이탈</b> (참고 손절선 ${won(stop)}원)</p>
        <p class="chk-scn-why-h">그렇게 볼 근거</p><ul class="chk-scn-why">${li(dnWhy)}</ul></div>
      <p class="chk-note">⚠️ 위 회색 캔들은 <b>"이렇게 된다"는 예측이 아니라</b>, 각 조건이 맞을 때 <b>"이렇게 볼 수도 있다"는 예시</b>예요. 세 방향 모두 가능성일 뿐이고 실제 주가는 전혀 다르게 움직일 수 있습니다. 규칙 기반 참고 자료이며 매수·매도 권유가 아니고, <b>최종 투자 판단과 책임은 본인</b>에게 있어요.</p>`;
    // 내 매수가
    const buy = $('chk-buy'), out = $('chk-buy-out');
    if (buy) { buy.oninput = () => { const v = Number(buy.value); if (!v || v <= 0) { out.textContent = ''; return; } const r = pct(price, v); out.innerHTML = `현재가는 내 가격보다 <b class="${r >= 0 ? 'up' : 'down'}">${sgn(r)}</b>`; }; }
  }

  async function load(code, name) {
    current = code; $('chk-status').textContent = `${name || code} 불러오는 중…`;
    try {
      if (!cache[code]) {
        const res = await fetch('/.netlify/functions/stock-data?code=' + encodeURIComponent(code)); const d = await res.json();
        if (!res.ok || !Array.isArray(d.candles) || d.candles.length < 30) throw new Error('load');
        cache[code] = d;
      }
      await ensureLC(); if (current !== code) return;
      $('chk-status').textContent = ''; render(cache[code]);
      const u = new URL(location.href); u.searchParams.set('code', code); history.replaceState(null, '', u);
      clearTimeout(timer); if (cache[code].quote?.status === 'OPEN') timer = setTimeout(() => !document.hidden && current === code && (delete cache[code], load(code, name)), 60e3);
    } catch (e) { $('chk-status').textContent = `${name || code} 시세를 불러오지 못했어요. 상장 폐지됐거나 거래가 적은 종목일 수 있어요.`; }
  }

  // 검색 + 인기 종목
  function chips() { $('chk-chips').innerHTML = `<span class="chk-qlabel">인기 종목</span>` + POPULAR.map(([c, n]) => `<button type="button" data-code="${c}" data-name="${esc(n)}">${esc(n)}</button>`).join(''); }
  chips();
  $('chk-chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) load(b.dataset.code, b.dataset.name); });
  const pick = s => load(s.code, s.name);
  if (window.StockSearch) { const ss = StockSearch.attach($('chk-q'), $('chk-results'), pick);
    $('chk-q-btn')?.addEventListener('click', async () => { await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) $('chk-q').focus(); }); }
  // 예상 경로 토글
  $('chk-fc')?.addEventListener('click', () => { const on = !fcOn(); try { localStorage.setItem('chk-fc', on ? '1' : '0'); } catch {}
    const b = $('chk-fc'); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.firstChild.textContent = `🔮 예상 경로 ${on ? '끄기' : '보기'} `; if (cache[current]) render(cache[current]); });
  if (!fcOn()) { const b = $('chk-fc'); b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); b.firstChild.textContent = '🔮 예상 경로 보기 '; }
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (cache[current]) render(cache[current]); }, 200); });

  // 시작: 주소의 code 또는 삼성전자
  const q = new URL(location.href).searchParams.get('code');
  load(/^[0-9A-Za-z]{6}$/.test(q || '') ? q.toUpperCase() : '005930', '삼성전자');
})();
