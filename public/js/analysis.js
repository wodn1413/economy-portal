// 종목 차트·수급 보기: 공개 시세와 외국인·기관 매매 기록을 정리해 보여주는 정보·교육용 화면
// (매수·매도 신호, 목표가·손절가, 투자 판단은 제공하지 않음 — 자본시장법상 투자자문으로 보일 수 있는 표현 금지)
// 데이터: /.netlify/functions/stock-data?code=  (한국투자증권 API → 네이버 증권 → 샘플)
(() => {
  'use strict';
  const root = document.getElementById('analysis'); if (!root) return;
  const detailPage = /^\/stocks\/[0-9A-Za-z]{6}/.test(location.pathname);
  const checkerPage = document.body.dataset.page === 'checker'; // 주식검사기 전용 추가 화면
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
  // ---------- 차트에 표시할 기록 (과거 가격·매매 기록을 정리한 것, 매매 신호 아님) ----------
  // 지지·저항: 최근 120거래일의 고점·저점(앞뒤 5일 중 가장 높/낮은 날)을 ±2% 가격대로 묶어, 여러 번 닿은 가격대를 고름
  function levels(d) {
    const C = d.candles.slice(-120), W = 5, piv = [], price = d.candles.at(-1).c;
    for (let i = W; i < C.length - W; i++) { const w = C.slice(i - W, i + W + 1);
      if (C[i].h === Math.max(...w.map(x => x.h))) piv.push({ p: C[i].h, t: C[i].t });
      if (C[i].l === Math.min(...w.map(x => x.l))) piv.push({ p: C[i].l, t: C[i].t }); }
    const cl = [];
    piv.sort((a, b) => a.p - b.p).forEach(x => { const c = cl.find(c => Math.abs(x.p / c.p - 1) <= 0.02); if (c) { c.n++; c.sum += x.p; c.p = c.sum / c.n; if (x.t > c.last) c.last = x.t; } else cl.push({ p: x.p, sum: x.p, n: 1, last: x.t }); });
    const near = (a, b) => Math.abs(a.p / price - 1) - Math.abs(b.p / price - 1);
    const res = cl.filter(c => c.p > price * 1.005).sort((a, b) => b.n - a.n || near(a, b)).slice(0, 2).sort((a, b) => a.p - b.p);
    const sup = cl.filter(c => c.p < price * 0.995).sort((a, b) => b.n - a.n || near(a, b)).slice(0, 2).sort((a, b) => b.p - a.p);
    return { res, sup };
  }
  // 20일 평균선이 60일 평균선을 위로 넘은 날(골든크로스) / 아래로 내려간 날(데드크로스)
  function crosses(d, I) {
    const a = I.ma20, b = I.ma60, out = [];
    for (let i = 1; i < a.length; i++) { if ([a[i - 1], b[i - 1], a[i], b[i]].some(x => x === null)) continue;
      if (a[i - 1] <= b[i - 1] && a[i] > b[i]) out.push({ t: d.candles[i].t, type: 'golden' });
      else if (a[i - 1] >= b[i - 1] && a[i] < b[i]) out.push({ t: d.candles[i].t, type: 'dead' }); }
    return out;
  }
  // 3거래일 이상 연속 순매수한 기간 (k = 'foreign' | 'institution')
  const runs = (d, k, sg = 1) => window.InvCost.runs(d, k, sg);
  // 순매수 수량이 가장 많았던 날 (상위 n일)
  const topDays = (d, k, n = 3) => d.investors.filter(x => x[k] > 0).sort((a, b) => b[k] - a[k]).slice(0, n);
  let layers = { lv: true, cross: true, frun: true, irun: true, big: true, start: true, sell: true, avg: true };
  try { const saved = JSON.parse(localStorage.getItem('chart-layers2')); if (saved) layers = { ...layers, ...saved }; } catch {}
  window.toggleChartLayer = k => { layers[k] = !layers[k]; try { localStorage.setItem('chart-layers2', JSON.stringify(layers)); } catch {} if (cache[current]) { const d = cache[current], I = compute(d); drawCharts(d, I); } };
  const COL = { ma20: '#F59E0B', ma60: '#10B981', res: '#E5323B', sup: '#2E6FE0', golden: '#E0A100', dead: '#4B5563', frn: '#0EA5E9', frun: 'rgba(14,165,233,0.55)', inst: '#8B5CF6', irun: 'rgba(139,92,246,0.55)', gband: 'rgba(224,161,0,0.28)', dband: 'rgba(75,85,99,0.22)' };
  // 차트 아래 날짜 눈금: 한국어 (2026년 · 7월 · 16일)
  const koTick = (t, type) => { const b = typeof t === 'string' ? { year: +t.slice(0, 4), month: +t.slice(5, 7), day: +t.slice(8, 10) } : typeof t === 'number' ? (dt => ({ year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() }))(new Date(t * 1000)) : t;
    return type === 0 ? `${b.year}년` : type === 1 ? `${b.month}월` : `${b.day}일`; };
  // 돼지꼬리 화살표(위쪽을 가리키는 곱슬 화살표) SVG
  const pigtail = (c, h = 30) => `<svg class="pig" width="${Math.round(h * 0.7)}" height="${h}" viewBox="0 0 21 30" aria-hidden="true"><path d="M10.5 3v9c0 6-7 6.5-7 1.5S11.5 9 11.5 16s-4 10-7.5 12" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 8.5 10.5 2 16 8.5" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function legend() {
    const FREE = new Set(['cross']), mem = window.isMember?.();
    const sw = (k, html) => mem || FREE.has(k) ? `<button type="button" class="lg-btn" aria-pressed="${!!layers[k]}" onclick="toggleChartLayer('${k}')">${html}</button>`
      : `<button type="button" class="lg-btn locked" aria-pressed="false" onclick="gate('이 차트 표시')" title="회원 전용">${html}</button>`;
    let lk = $('an-lock'); if (!lk) { lk = document.createElement('div'); lk.id = 'an-lock'; $('an-legend').before(lk); }
    lk.innerHTML = window.lockBar ? lockBar('차트 위 <b>지지·저항선 · 외국인·기관 추정 평단 · 매수·매도 시작 화살표 · 매수 기간 · 많이 산 날</b> 표시는 회원에게 보여요.') : '';
    $('an-legend').innerHTML = `<span><i style="background:${COL.ma20}"></i>20일 평균선</span><span><i style="background:${COL.ma60}"></i>60일 평균선</span>`
      + sw('lv', `<i class="dash" style="border-color:${COL.res}"></i>저항선 <i class="dash" style="border-color:${COL.sup}"></i>지지선`)
      + sw('cross', `<b style="color:${COL.golden}">▲</b>골든·<b style="color:${COL.dead}">▼</b>데드크로스`)
      + sw('frun', `<i class="band" style="background:${COL.frun}"></i>외국인 매수 기간`)
      + sw('irun', `<i class="band" style="background:${COL.irun}"></i>기관 매수 기간`)
      + sw('start', `${pigtail(COL.frn, 14)}${pigtail(COL.inst, 14)}매수 시작`)
      + sw('sell', `<span class="pig-down">${pigtail(COL.frn, 14)}${pigtail(COL.inst, 14)}</span>매도 시작`)
      + sw('avg', `<i class="dash" style="border-color:${COL.frn};border-top-style:dotted"></i><i class="dash" style="border-color:${COL.inst};border-top-style:dotted"></i>추정 평단`)
      + sw('big', `<i class="dot" style="background:${COL.frn}"></i><i class="dot" style="background:${COL.inst}"></i>많이 산 날`);
  }
  function chartNotes(d, I) {
    const L = levels(d), X = crosses(d, I), price = d.candles.at(-1).c, out = [];
    const lv = (c, kind) => `<b>${won(c.p)}원</b> 근처 (최근 120거래일 동안 ${c.n}번 ${kind === 'res' ? '고점' : '저점'} · 현재가 대비 ${sgn(pct(c.p, price))})`;
    out.push(L.res.length ? `<span class="nt" style="color:${COL.res}">저항선</span> <span class="mv">${L.res.map(c => lv(c, 'res')).join(', ')}</span>` : `<span class="nt" style="color:${COL.res}">저항선</span> 현재가가 최근 120거래일 고점들보다 위에 있어 표시할 선이 없어요.`);
    out.push(L.sup.length ? `<span class="nt" style="color:${COL.sup}">지지선</span> <span class="mv">${L.sup.map(c => lv(c, 'sup')).join(', ')}</span>` : `<span class="nt" style="color:${COL.sup}">지지선</span> 현재가가 최근 120거래일 저점들보다 아래에 있어 표시할 선이 없어요.`);
    const lastX = X.slice(-3).reverse();
    out.push(`<span class="nt" style="color:${COL.golden}">교차</span> ` + (lastX.length ? lastX.map(x => `${md(x.t)} ${x.type === 'golden' ? '<b>골든크로스</b>' : '<b>데드크로스</b>'}`).join(' · ') : '최근 1년 동안 20일선과 60일선이 교차한 날이 없어요.'));
    const V = h => `<span class="mv">${h}</span>`;
    const who = (k, label, color) => { const RR = runs(d, k), SS = runs(d, k, -1), B = topDays(d, k), A = window.InvCost.avg(d, k);
      const rl = r => `<b>${md(r.from)}</b>부터 ${r.days}거래일 연속 (합계 ${shares(r.sum)})`;
      const avgTxt = A.cost ? `추정 평단 <b>약 ${won(A.cost)}원</b> <small>(${md(A.since)}부터 쌓인 순매수 ${shares(A.pos)} 기준 · 현재가는 추정 평단보다 ${sgn(pct(price, A.cost))})</small>`
        : `추정 평단 <small>— 자료 기간(${A.from ? md(A.from) : ''}~) 동안 순매도가 순매수보다 많아 남은 순매수분이 없어 계산하지 않았어요.</small>`;
      return `<span class="nt" style="color:${color}">${label}</span> 추정 평단 ${V(avgTxt.replace(/^추정 평단 /, ''))}`
        + `<br>매수 시작: ${V(RR.length ? RR.slice(-3).reverse().map(rl).join(' · ') : '최근 3거래일 이상 이어서 순매수한 기간이 없어요.')}`
        + `<br>매도 시작: ${V(SS.length ? SS.slice(-3).reverse().map(rl).join(' · ') : '최근 3거래일 이상 이어서 순매도한 기간이 없어요.')}`
        + (B.length ? `<br><small>가장 많이 산 날: ${V(B.map(x => `${md(x.t)} ${shares(x[k])}`).join(' · '))}</small>` : ''); };
    out.push(who('foreign', '외국인', COL.frn));
    out.push(who('institution', '기관', COL.inst));
    $('an-notes').innerHTML = `<h3>차트에 표시된 내용 <button type="button" class="tts-btn" data-read="#an-notes ul" aria-pressed="false">🔊 소리로 듣기</button></h3>${window.lockBar ? lockBar('항목 이름은 그대로 두고 <b>가격·날짜·수량</b>만 가렸어요. 가입하면 바로 보여요.') : ''}<ul>${out.map(x => `<li>${x}</li>`).join('')}</ul><div class="an-avg-how"><b>추정 평단 보는 법</b><ol><li>거래소가 공개하는 <b>날마다의 순매수 수량</b>과 그날의 <b>평균 가격(고가·저가·종가의 평균)</b>만으로 계산해요.</li><li>순매수한 날은 그 가격에 샀다고 보고 평균을 다시 내고, 순매도한 날은 수량만 줄여요. 쌓인 수량이 0이 되면 처음부터 다시 셉니다.</li><li>차트의 점선이 그 값이에요. 현재가와의 차이는 <b>이 기간 순매수분의 대략적인 평가 손익 방향</b>을 보여 주는 참고 숫자일 뿐이에요.</li><li><b>실제 매입 단가가 아니에요.</b> 자료 기간(약 120거래일) 이전 보유분, 실제 체결 가격, 주식 대차·공매도, 차익 거래는 반영되지 않아요.</li></ol></div><p class="an-edu">외국인·기관 자료는 최근 약 120거래일치예요. 매수·매도 시작은 3거래일 이상 같은 방향으로 순매수·순매도가 이어진 첫날이에요. 지지선·저항선은 과거에 가격이 여러 번 멈췄던 가격대를, 골든·데드크로스는 두 평균선이 교차한 날을 표시한 것이에요. 모두 지난 기록과 그로 만든 추정치일 뿐 앞으로의 가격을 알려주지 않으며, 매수·매도 신호나 투자 권유가 아니에요.</p>`;
  }
  // ---------- 그리기 ----------
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function drawCharts(d, I) {
    // 비회원: 고급 표시(지지·저항, 추정 평단, 매수·매도 시작, 매수 기간, 많이 산 날)는 그리지 않음
    const L = window.isMember?.() ? layers : { ...layers, lv: false, avg: false, start: false, sell: false, big: false, frun: false, irun: false };
    charts.forEach(c => c.remove()); charts = [];
    const el = $('an-chart'); legend();
    if (!window.LightweightCharts) { el.innerHTML = '<p class="empty">차트 라이브러리를 불러오지 못했습니다.</p>'; return; }
    const LC = window.LightweightCharts, muted = css('--muted'), line = css('--line'), up = css('--up'), down = css('--down');
    el.innerHTML = '';
    const ch = LC.createChart(el, { width: el.clientWidth, height: el.clientHeight, layout: { background: { color: 'transparent' }, textColor: muted, fontFamily: 'Pretendard Variable, sans-serif', fontSize: 13, attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: line } }, rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.13, bottom: 0.2 } }, timeScale: { borderVisible: false, tickMarkFormatter: koTick },
      localization: { locale: 'ko-KR', priceFormatter: p => won(p), dateFormat: 'yyyy-MM-dd' }, crosshair: { mode: 0 }, handleScroll: { vertTouchDrag: false } });
    charts.push(ch);
    const days = new Set(d.candles.map(c => c.t)), X = crosses(d, I);
    // 골든·데드크로스 날: 세로 강조 막대
    if (L.cross) { const xs = new Map(X.map(x => [x.t, x.type]));
      const xb = ch.addHistogramSeries({ priceScaleId: 'xband', lastValueVisible: false, priceLineVisible: false });
      ch.priceScale('xband').applyOptions({ scaleMargins: { top: 0.09, bottom: 0 }, visible: false });
      xb.setData(d.candles.map(x => xs.has(x.t) ? { time: x.t, value: 1, color: xs.get(x.t) === 'golden' ? COL.gband : COL.dband } : { time: x.t })); }
    // 외국인·기관 연속 순매수 기간: 차트 맨 위 두 줄 띠
    const strip = (k, on, color, top) => { if (!on) return; const set = new Set(); for (const r of runs(d, k)) for (const x of d.candles) if (x.t >= r.from && x.t <= r.to) set.add(x.t);
      const sr = ch.addHistogramSeries({ priceScaleId: 'strip-' + k, lastValueVisible: false, priceLineVisible: false, color });
      ch.priceScale('strip-' + k).applyOptions({ scaleMargins: { top, bottom: 1 - top - 0.035 }, visible: false });
      sr.setData(d.candles.map(x => set.has(x.t) ? { time: x.t, value: 1 } : { time: x.t })); };
    strip('foreign', L.frun, COL.frun, 0.005); strip('institution', L.irun, COL.irun, 0.048);
    const candle = ch.addCandlestickSeries({ upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down });
    candle.setData(d.candles.map(x => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c })));
    const lineData = arr => d.candles.map((x, i) => arr[i] === null ? null : { time: x.t, value: arr[i] }).filter(Boolean);
    ch.addLineSeries({ color: COL.ma20, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }).setData(lineData(I.ma20));
    ch.addLineSeries({ color: COL.ma60, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }).setData(lineData(I.ma60));
    const volS = ch.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    ch.priceScale('vol').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    volS.setData(d.candles.map(x => ({ time: x.t, value: x.v, color: (x.c >= x.o ? up : down) + '40' })));
    // 지지·저항선: 굵은 점선 + 오른쪽 가격 표시
    if (L.lv) { const L = levels(d);
      L.res.forEach((c, i) => candle.createPriceLine({ price: c.p, color: COL.res, lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: `저항${L.res.length > 1 ? i + 1 : ''}` }));
      L.sup.forEach((c, i) => candle.createPriceLine({ price: c.p, color: COL.sup, lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: `지지${L.sup.length > 1 ? i + 1 : ''}` })); }
    // 외국인·기관 추정 평균 단가(평단): 점선 가로줄
    if (L.avg) [['foreign', COL.frn, '외국인 평단'], ['institution', COL.inst, '기관 평단']].forEach(([k, c, title]) => { const A = window.InvCost.avg(d, k);
      if (A.cost) candle.createPriceLine({ price: A.cost, color: c, lineWidth: 2, lineStyle: 1, axisLabelVisible: true, title: el.clientWidth >= 560 ? title + '(추정)' : '' }); });
    const mk = [];
    if (L.cross) X.forEach(x => mk.push(x.type === 'golden' ? { time: x.t, position: 'belowBar', color: COL.golden, shape: 'arrowUp', text: '골든크로스', size: 3 } : { time: x.t, position: 'aboveBar', color: COL.dead, shape: 'arrowDown', text: '데드크로스', size: 3 }));
    // 매수 시작 화살표: 글자는 가장 최근 2번만 (겹침 방지)
    if (L.big) { topDays(d, 'foreign').forEach(x => mk.push({ time: x.t, position: 'aboveBar', color: COL.frn, shape: 'circle', text: '', size: 1.4 })); topDays(d, 'institution').forEach(x => mk.push({ time: x.t, position: 'aboveBar', color: COL.inst, shape: 'circle', text: '', size: 1.4 })); }
    candle.setMarkers(mk.filter(m => days.has(m.time)).sort((a, b) => a.time.localeCompare(b.time)));
    // 외국인·기관 매수 시작: 캔들 아래 돼지꼬리 화살표 + 겹치지 않을 때만 이름표
    // 비회원: 매수·매도 시작, 지지·저항선, 추정 평단, 많이 산 날을 '흐리게' 보여 줌(무엇이 있는지만 알 수 있게)
    const guest = !window.isMember?.(), O = guest ? { ...layers, start: true, sell: true } : L;
    if (O.start || O.sell || guest) {
      const ov = document.createElement('div'); ov.className = 'an-pigs' + (guest ? ' guest' : ''); el.appendChild(ov);
      const byT = new Map(d.candles.map(x => [x.t, x]));
      const mkS = (k, kk, sg) => runs(d, k, sg).map(r => ({ t: r.from, k: kk, dn: sg < 0 }));
      const starts = [...(O.start ? [...mkS('foreign', 'f', 1), ...mkS('institution', 'i', 1)] : []), ...(O.sell ? [...mkS('foreign', 'f', -1), ...mkS('institution', 'i', -1)] : [])].filter(s => byT.has(s.t));
      const LV = guest ? levels(d) : null, AV = guest ? ['foreign', 'institution'].map(k => [window.InvCost.avg(d, k).cost, k]) : [];
      const both = new Set(starts.filter(s => s.k === 'f').map(s => s.t + s.dn).filter(t => starts.some(s => s.k === 'i' && s.t + s.dn === t)));
      const drawPigs = () => {
        const W = el.clientWidth, H = el.clientHeight - 30, boxes = [], arrows = []; let html = '';
        const pos = [];
        for (const s of starts.sort((a, b) => a.t.localeCompare(b.t))) {
          let x = ch.timeScale().timeToCoordinate(s.t), y = candle.priceToCoordinate(s.dn ? byT.get(s.t).h : byT.get(s.t).l);
          if (x == null || y == null || x < 4 || x > W - (ch.priceScale('right').width() || 60) - 8) continue;
          if (both.has(s.t + s.dn)) x += s.k === 'f' ? -7 : 7;
          const top = s.dn ? Math.max(y - 34, 26) : Math.min(y + 4, H - 34); pos.push({ s, x, top }); arrows.push({ x: x - 11, y: top, w: 22, h: 30 }); }
        const hit = (bx, by, bw, bh) => arrows.some(a => bx < a.x + a.w && a.x < bx + bw && by < a.y + a.h && a.y < by + bh) || boxes.some(b => bx < b.x + b.w + 4 && b.x < bx + bw + 4 && by < b.y + 22 && b.y < by + bh + 2);
        for (const { s, x, top } of pos.reverse()) {
          const c = s.k === 'f' ? COL.frn : COL.inst, name = s.k === 'f' ? '외국인' : '기관';
          html += `<span class="pig-at${s.dn ? ' pig-down' : ''}" style="left:${(x - 10.5).toFixed(1)}px;top:${top.toFixed(1)}px">${pigtail(c)}</span>`;
          // 이름표: 다른 이름표와 겹치면 생략 (마우스를 올리면 위 정보 줄에 나옴)
          const lw = (name.length + 5) * 12 + 14, lx = Math.max(2, Math.min(W - lw - (ch.priceScale('right').width() || 60) - 6, x - lw / 2)), ly = s.dn ? top - 22 : top + 31;
          if (ly > 24 && ly + 18 < H && !hit(lx, ly, lw, 20)) {
            boxes.push({ x: lx, y: ly, w: lw }); html += `<span class="pig-lbl${s.dn ? ' sell' : ''}" style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px;color:${c};border-color:${c}">${name} ${s.dn ? '매도' : '매수'} 시작</span>`; }
        }
        if (guest) { const aw = ch.priceScale('right').width() || 60; el.style.setProperty('--aw', aw + 'px');
          const lines = [...LV.res.map(c => [c.p, COL.res, '저항', 0]), ...LV.sup.map(c => [c.p, COL.sup, '지지', 0]), ...AV.filter(a => a[0]).map(([p, k]) => [p, k === 'foreign' ? COL.frn : COL.inst, k === 'foreign' ? '외국인 평단' : '기관 평단', 1])];
          const tops = [];
          for (const [p, c, nm, dot] of lines.map(l => [...l, candle.priceToCoordinate(l[0])]).filter(l => l[4] != null && l[4] >= 0 && l[4] <= H).sort((a, b) => a[4] - b[4]).map(l => l.slice(0, 4))) { const y = candle.priceToCoordinate(p);
            let ly = y - 10; while (tops.some(t => Math.abs(t - ly) < 19)) ly += 19; tops.push(ly);
            html += `<i class="g-line${dot ? ' dot' : ''}" style="top:${y.toFixed(1)}px;right:${aw}px;border-color:${c}"></i><span class="g-lbl mv" style="top:${ly.toFixed(1)}px;right:${aw + 4}px;color:${c}">${nm} ${won(p)}</span>`; }
          for (const [k, c] of [['foreign', COL.frn], ['institution', COL.inst]]) for (const x0 of topDays(d, k)) { const b = byT.get(x0.t); if (!b) continue; const x = ch.timeScale().timeToCoordinate(x0.t), y = candle.priceToCoordinate(b.h); if (x == null || y == null) continue;
            html += `<i class="g-dot" style="left:${(x - 5).toFixed(1)}px;top:${(y - 16).toFixed(1)}px;background:${c}"></i>`; } }
        ov.innerHTML = html;
      };
      if (guest) el.insertAdjacentHTML('beforeend', `<button type="button" class="an-guest-badge" onclick="showSignIn('signup')">🔒 흐린 표시는 회원에게 선명하게 보여요</button>`);
      let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawPigs); };
      ch.timeScale().subscribeVisibleLogicalRangeChange(later); ch.timeScale().subscribeSizeChange?.(later); setTimeout(drawPigs, 60);
    }
    // 띠 이름표 + 종목 이름·마우스 올린 날의 정보
    el.insertAdjacentHTML('beforeend', `<span class="an-wm" style="top:${L.frun || L.irun ? Math.round((el.clientHeight - 28) * 0.095) : 6}px">${esc(d.name)}</span>`);
    el.insertAdjacentHTML('beforeend', `${L.frun ? `<span class="strip-lbl" style="top:${Math.round((el.clientHeight - 28) * 0.005)}px;color:${COL.frn}">외국인 매수 기간</span>` : ''}${L.irun ? `<span class="strip-lbl" style="top:${Math.round((el.clientHeight - 28) * 0.048)}px;color:${COL.inst}">기관 매수 기간</span>` : ''}`);
    const inv = new Map(d.investors.map(x => [x.t, x])), cIdx = new Map(d.candles.map((x, i) => [x.t, i])), xt = new Map(X.map(x => [x.t, x.type]));
    const info = t => { const i = cIdx.get(t); if (i === undefined) return; const c = d.candles[i], p = d.candles[i - 1], f = inv.get(t);
      const ch2 = p ? pct(c.c, p.c) : 0;
      $('an-chart-info').innerHTML = `<b>${t.replace(/-/g, '.')}</b> 종가 <b>${won(c.c)}원</b> <span class="${ch2 > 0 ? 'up' : ch2 < 0 ? 'down' : ''}">${p ? sgn(ch2) : ''}</span>`
        + (f ? ` · 외국인 <b class="mv ${f.foreign >= 0 ? 'up' : 'down'}">${shares(f.foreign)}</b> · 기관 <b class="mv ${f.institution >= 0 ? 'up' : 'down'}">${shares(f.institution)}</b>` : '')
        + (xt.has(t) ? ` · <b style="color:${xt.get(t) === 'golden' ? COL.golden : COL.dead}">${xt.get(t) === 'golden' ? '골든크로스' : '데드크로스'}</b>` : ''); };
    $('an-chart-name').innerHTML = `${esc(d.name)} <small>${esc(d.code || current)} · 일봉(하루 단위)</small> <button type="button" class="my-star" data-my-stock="${esc(d.code || current)}" data-name="${esc(d.name)}" aria-pressed="false">☆ 관심 종목 담기</button>`; window.MyStocks?.sync();
    info(d.candles.at(-1).t);
    ch.subscribeCrosshairMove(prm => { const t = typeof prm.time === 'string' ? prm.time : prm.time ? `${prm.time.year}-${String(prm.time.month).padStart(2, '0')}-${String(prm.time.day).padStart(2, '0')}` : null; info(t || d.candles.at(-1).t); });
    const n = d.candles.length, show = el.clientWidth < 560 ? 60 : 120;
    ch.timeScale().setVisibleLogicalRange({ from: n - show, to: n + 3 });
    chartNotes(d, I);
    // 주식검사기: 차트·지지저항·수급 데이터를 검사기 화면(checker.js)에 넘겨, 선택 시 '예상 경로·손절 참고'를 그림
    if (checkerPage) {
      window.__CHK = { candle, chart: ch, price: d.candles.at(-1).c, levels: window.isMember?.() ? levels(d) : null,
        investors: d.investors || [], candles: d.candles, name: d.name, code: d.code || current, member: !!window.isMember?.() };
      try { window.dispatchEvent(new CustomEvent('checker:chart')); } catch (e) {}
    }
  }
  const kst = iso => KTime.full(iso);
  const md = t => t.slice(5).replace('-', '/');
  // 사실만 적은 문장 (권유·판단 표현 없음)
  function facts(d, I) {
    const n = d.candles.length - 1, p = d.candles[n].c, out = [];
    if (I.ma20[n]) out.push(`현재가는 <b>20일 평균가(${won(I.ma20[n])}원)보다 ${Math.abs(pct(p, I.ma20[n])).toFixed(1)}% ${p >= I.ma20[n] ? '높아요' : '낮아요'}</b>.`);
    const F = d.investors.slice(-5);
    if (F.length) { const sum = k => F.reduce((s, x) => s + x[k], 0), w = v => `${shares(v)} ${v >= 0 ? '순매수' : '순매도'}`; out.push(`최근 ${F.length}거래일 동안 외국인은 <b class="mv">${w(sum('foreign'))}</b>, 기관은 <b class="mv">${w(sum('institution'))}</b>했어요.`); }
    if (I.rsi[n] !== null) out.push(`RSI(14)는 <b>${Math.round(I.rsi[n])}</b>이에요. <span class="an-edu">RSI는 0~100 사이 값으로, 보통 70 이상을 '과매수', 30 이하를 '과매도' 구간이라고 불러요.</span>`);
    return out;
  }
  // 로그인·로그아웃하면 차트와 설명을 다시 그림
  window.addEventListener('member-change', () => { if (cache[current]) { try { render(cache[current]); } catch {} } });
  function render(d) {
    const I = compute(d), R = records(d, I), n = d.candles.length - 1, last = d.candles[n], prev = d.candles[n - 1];
    const q = d.quote, open = q?.status === 'OPEN';
    const chgWon = q ? q.change : last.c - prev.c, chg = q ? q.ratio : pct(last.c, prev.c), tone = chg > 0 ? 'up' : chg < 0 ? 'down' : '';
    const when = q?.at ? kst(q.at) : md(last.t);
    $('an-source').innerHTML = `<span class="an-tag">${d.source === 'kis' ? '한국투자증권' : '네이버 증권'} · ${esc(when)} 기준${open ? ' · <i class="an-live"></i>장중' : ''}${d.stale ? ' · 갱신 지연' : ''}</span>`;
    const F = d.investors, lastF = F.at(-1), five = k => F.slice(-5).reduce((s, x) => s + x[k], 0);
    const who = (label, k) => `<div class="an-who-item"><small>${label}</small><b class="mv ${lastF[k] >= 0 ? 'up' : 'down'}">${shares(lastF[k])}</b><em><span class="mv">${lastF[k] >= 0 ? '순매수' : '순매도'}</span><br><span style="white-space:nowrap">5일 <span class="mv">${shares(five(k))}</span></span></em></div>`;
    const box = (cls, label, v, sub) => `<div class="an-key ${cls}"><small>${label}</small><b>${v}</b><em>${sub}</em></div>`;
    $('an-summary').innerHTML = `<div class="an-hero-top">
        <div class="an-price" id="an-price-line"><small>${esc(d.name)} · ${esc(when)}${open ? ' 실시간' : ''}</small><strong>${won(last.c)}<span class="won">원</span></strong><span class="an-chg ${tone}">${chgWon > 0 ? '▲' : chgWon < 0 ? '▼' : ''}${won(Math.abs(chgWon))} (${sgn(chg)})</span></div></div>
      <ul class="an-say" id="an-say">${facts(d, I).map(x => `<li>${x}</li>`).join('')}</ul><div class="an-tools"><button type="button" class="tts-btn" data-read="#an-price-line,#an-say" aria-pressed="false">🔊 소리로 듣기</button><button type="button" class="my-star" data-my-stock="${esc(d.code || current)}" data-name="${esc(d.name)}" aria-pressed="false">☆ 관심 종목 담기</button></div>
      <div class="an-keys">
        ${box('', `최근 ${Math.min(250, d.candles.length)}거래일 최고가`, won(R.yH.h), `${md(R.yH.t)} · 현재가 대비 ${sgn(pct(R.yH.h, R.price))}`)}
        ${box('', `최근 ${Math.min(250, d.candles.length)}거래일 최저가`, won(R.yL.l), `${md(R.yL.t)} · 현재가 대비 ${sgn(pct(R.yL.l, R.price))}`)}
        ${box('', '오늘 거래량', Math.round(last.v).toLocaleString('ko-KR') + '주', I.vRatio[n] ? `20일 평균의 ${I.vRatio[n].toFixed(1)}배` : '')}</div>
      ${lastF ? `<div class="an-who"><p>${md(lastF.t)} 투자자별 매매 (주식 수)</p>${who('외국인', 'foreign')}${who('기관', 'institution')}${who('개인', 'individual')}</div>` : ''}`;
    $('an-levels').innerHTML = `<table class="an-table"><thead><tr><th>구분</th><th>가격</th><th>현재가 대비</th><th>기준</th></tr></thead><tbody>${R.rows.map(r => `<tr class="${r.now ? 'is-now' : ''}"><td>${esc(r.label)}</td><td class="num">${won(r.price)}</td><td class="num">${r.now ? '-' : sgn(pct(r.price, R.price))}</td><td>${esc(r.when)}</td></tr>`).join('')}</tbody></table>`;
    const F10 = F.slice(-10).reverse(), closeOf = t => (d.candles.find(x => x.t === t) || {}).c, both = new Set(bothDays(d));
    $('an-flows').innerHTML = F10.length ? `${window.lockBar ? lockBar('날짜는 보이고 외국인·기관·개인 순매수 수량은 회원에게 보여요.') : ''}<table class="an-table mlock-t"><thead><tr><th>날짜</th><th>종가</th><th>외국인</th><th>기관</th><th>개인</th></tr></thead><tbody>${F10.map(f => `<tr class="${both.has(f.t) ? 'is-both' : ''}"><th scope="row">${f.t}</th><td class="num">${closeOf(f.t) ? won(closeOf(f.t)) : '-'}</td><td class="num ${f.foreign >= 0 ? 'up' : 'down'}">${shares(f.foreign)}</td><td class="num ${f.institution >= 0 ? 'up' : 'down'}">${shares(f.institution)}</td><td class="num ${f.individual >= 0 ? 'up' : 'down'}">${shares(f.individual)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">이 종목은 투자자별 매매 자료가 없어요.</p>';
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
    $('indicator-board').innerHTML = cards.map(c => `<article class="panel-card ind-card"><div class="ind-head"><h3>${c.name}</h3><span class="ind-badge ind-flat">${esc(c.st)}</span></div><strong class="ind-value">${esc(c.main)}</strong>${c.g !== null ? `<div class="ind-gauge" style="--lo:${c.z[0]}%;--hi:${c.z[1]}%"><i style="left:${c.g}%"></i></div>` : ''}<p class="ind-read">${esc(c.read)}</p></article>`).join('');
  }
  let timer;
  function drawTabs() {
    const r = recent().filter(x => !POPULAR.some(p => p.code === x.code));
    const btn = x => `<button aria-pressed="${x.code === current}" data-code="${x.code}" data-name="${esc(x.name)}">${esc(x.name)}</button>`;
    $('an-tabs').innerHTML = (r.length ? `<span class="an-qlabel">최근 본 종목</span>${r.map(btn).join('')}<span class="an-qlabel">인기 종목</span>` : '<span class="an-qlabel">인기 종목</span>') + POPULAR.map(btn).join('');
  }
  // 차트 라이브러리는 처음 그릴 때 한 번만 불러옴 (홈 첫 화면을 빠르게)
  let lcP = null; const ensureLC = () => window.LightweightCharts ? Promise.resolve() : (lcP ||= new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = '/vendor/lightweight-charts-4.2.3.js'; sc.onload = ok; sc.onerror = () => { lcP = null; no(new Error('chart')); }; document.head.appendChild(sc); }));
  async function load(code, name, quiet) {
    current = code; if (!quiet) drawTabs();
    try {
      if (!cache[code] || quiet) {
        if (!quiet) { $('an-status').textContent = `${name || code} 불러오는 중…`; root.classList.add('is-loading'); }
        const res = await fetch('/.netlify/functions/stock-data?code=' + encodeURIComponent(code)); const d = await res.json();
        if (!res.ok || !Array.isArray(d.candles) || d.candles.length < 30) throw new Error(d.error || 'load');
        cache[code] = d;
      }
      await ensureLC(); if (current !== code) return;
      $('an-status').textContent = ''; root.classList.remove('is-loading'); render(cache[code]);
      if (!quiet) { remember(cache[code]); drawTabs();
        if (detailPage) history.replaceState(null, '', '/stocks/' + code);
        else { const u = new URL(location.href); if (code === '005930') u.searchParams.delete('code'); else u.searchParams.set('code', code); history.replaceState(null, '', u); }
        if (detailPage) { document.title = `${cache[code].name}(${code}) 주가·차트·외국인 기관 수급 | 주식인사이트`; const cn = document.getElementById('crumb-name'); if (cn) cn.textContent = cache[code].name; const at = document.getElementById('analysis-title'); if (at) at.firstChild && (at.firstChild.textContent = `${cache[code].name} 차트·수급`); }
      }
      clearTimeout(timer); if (cache[code].quote?.status === 'OPEN') timer = setTimeout(() => !document.hidden && current === code && load(code, name, true), 60e3);
    } catch (e) { root.classList.remove('is-loading'); if (!quiet) $('an-status').textContent = `${name || code} 시세를 불러오지 못했어요. 상장 폐지됐거나 거래가 적은 종목일 수 있어요.`; }
  }
  const pick = s => { load(s.code, s.name); document.getElementById('analysis').scrollIntoView({ block: 'start' }); };
  window.loadStock = (code, name) => pick({ code, name });
  root.addEventListener('click', e => { const b = e.target.closest('#an-tabs button'); if (b) load(b.dataset.code, b.dataset.name); });
  if (window.StockSearch && $('an-q')) { const ss = StockSearch.attach($('an-q'), $('an-results'), pick); $('an-q-btn')?.addEventListener('click', async () => { await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) $('an-q').focus(); }); }
  document.getElementById('dark-toggle')?.addEventListener('click', () => setTimeout(() => cache[current] && render(cache[current]), 50));
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => charts.forEach(c => { const el = c.chartElement().parentElement; c.applyOptions({ width: el.clientWidth }); }), 150); });
  // 주소에 종목이 있거나 #analysis 로 들어오면 바로, 아니면 화면이 종목 분석 근처에 오면 불러옴
  const pathM = location.pathname.match(/^\/stocks\/([0-9A-Za-z]{6})/);
  const qStart = new URL(location.href).searchParams.get('code');
  const startCode = (pathM && pathM[1]) || qStart, first = /^[0-9A-Za-z]{6}$/.test(startCode || '') ? startCode.toUpperCase() : '005930';
  if (pathM || qStart || location.hash === '#analysis' || !('IntersectionObserver' in window)) load(first);
  else { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); if (!cache[current]) load(first); } }, { rootMargin: '900px 0px' }); io.observe(root); }
})();
