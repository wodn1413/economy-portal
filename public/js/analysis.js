// 종목 분석판: 캔들 차트 + 셀바이 신호 + 외국인·기관 수급 + 가격대 표 + 보조지표 카드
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
  // ---------- 셀바이 신호 (규칙 기반) ----------
  function signals(d, I) {
    const C = d.candles, out = [], last = { buy: -99, sell: -99 };
    for (let i = 61; i < C.length; i++) {
      const goldX = I.macd[i - 1] <= I.signal[i - 1] && I.macd[i] > I.signal[i], deadX = I.macd[i - 1] >= I.signal[i - 1] && I.macd[i] < I.signal[i];
      const upMA = C[i - 1].c <= I.ma20[i - 1] && C[i].c > I.ma20[i], dnMA = C[i - 1].c >= I.ma20[i - 1] && C[i].c < I.ma20[i];
      const buy = [], sell = [];
      if (goldX && I.rsi[i] < 65) buy.push('MACD 골든크로스');
      if (I.rsi[i - 1] < 30 && I.rsi[i] >= 30) buy.push('RSI 과매도 탈출');
      if (upMA && I.vRatio[i] >= 1.3) buy.push('거래량 실린 20일선 돌파');
      if (deadX && I.rsi[i] > 35) sell.push('MACD 데드크로스');
      if (I.rsi[i - 1] > 70 && I.rsi[i] <= 70) sell.push('RSI 과매수 이탈');
      if (dnMA && I.vRatio[i] >= 1.3) sell.push('거래량 실린 20일선 이탈');
      if (buy.length && i - last.buy >= 5) { out.push({ i, t: C[i].t, type: 'buy', price: C[i].c, why: buy.join(' · ') }); last.buy = i; }
      if (sell.length && i - last.sell >= 5) { out.push({ i, t: C[i].t, type: 'sell', price: C[i].c, why: sell.join(' · ') }); last.sell = i; }
    }
    return out;
  }
  // ---------- 수급 이벤트 ----------
  function flowEvents(d) {
    const F = d.investors, out = [];
    for (let i = 1; i < F.length; i++) {
      const both = x => x.foreign > 0 && x.institution > 0;
      if (both(F[i]) && !both(F[i - 1]) && F[i + 1] && both(F[i + 1])) out.push({ t: F[i].t, kind: 'both', label: '외국인·기관 동시 순매수 시작' });
      const fStreak = i >= 2 && F[i].foreign > 0 && F[i - 1].foreign > 0 && F[i - 2].foreign > 0 && !(i >= 3 && F[i - 3].foreign > 0);
      if (fStreak) out.push({ t: F[i].t, kind: 'foreign', label: '외국인 3일 연속 순매수' });
    }
    return out;
  }
  // ---------- 가격대 ----------
  function levels(d, I) {
    const C = d.candles, n = C.length, price = C[n - 1].c, W = 5, from = Math.max(W, n - 120), piv = [];
    for (let i = from; i < n - W; i++) {
      const win = C.slice(i - W, i + W + 1);
      if (C[i].l === Math.min(...win.map(x => x.l))) piv.push({ p: C[i].l, t: C[i].t, kind: 'low' });
      if (C[i].h === Math.max(...win.map(x => x.h))) piv.push({ p: C[i].h, t: C[i].t, kind: 'high' });
    }
    const cluster = arr => { const out = []; for (const x of arr.sort((a, b) => a.p - b.p)) { const g = out.find(o => Math.abs(o.p / x.p - 1) < 0.015); if (g) { g.p = (g.p * g.n + x.p) / (g.n + 1); g.n++; } else out.push({ ...x, n: 1 }); } return out; };
    const all = cluster(piv);
    const supports = all.filter(x => x.p < price * 0.995).sort((a, b) => b.p - a.p).slice(0, 2);
    const resist = all.filter(x => x.p > price * 1.005).sort((a, b) => a.p - b.p).slice(0, 2);
    const F = d.investors.slice(-20), closeOf = t => (C.find(x => x.t === t) || {}).c;
    const avgBuy = key => { let s = 0, q = 0; for (const f of F) if (f[key] > 0 && closeOf(f.t)) { s += f[key] * closeOf(f.t); q += f[key]; } return q ? s / q : null; };
    const ma20 = I.ma20[n - 1], ma60 = I.ma60[n - 1], bbL = I.bbL[n - 1];
    const s1 = supports[0]?.p ?? bbL;
    const zoneLow = Math.min(Math.max(s1, bbL), ma20 ?? s1), zoneHigh = Math.max(Math.max(s1, bbL), Math.min(ma20 ?? price, price));
    const rows = [
      resist[1] && { label: '2차 저항', price: resist[1].p, why: '최근 고점 매물대' },
      resist[0] && { label: '1차 저항 · 목표', price: resist[0].p, why: `최근 고점 매물대 (${resist[0].n}회 확인)` },
      { label: '현재가', price, why: d.candles[n - 1].t + ' 종가', now: true },
      { label: '20일선', price: ma20, why: '단기 추세 기준선' },
      { label: '매수 관심구간', price: zoneHigh, low: zoneLow, why: '1차 지지선·볼린저 하단 ~ 20일선 사이', zone: true },
      { label: '60일선', price: ma60, why: '중기 추세 기준선' },
      avgBuy('foreign') && { label: '외국인 평균 매수가', price: avgBuy('foreign'), why: '최근 20일 순매수일 종가 가중평균 (추정)' },
      avgBuy('institution') && { label: '기관 평균 매수가', price: avgBuy('institution'), why: '최근 20일 순매수일 종가 가중평균 (추정)' },
      supports[0] && { label: '1차 지지', price: supports[0].p, why: `최근 저점 (${supports[0].n}회 확인)` },
      supports[1] && { label: '2차 지지', price: supports[1].p, why: '최근 저점' },
      { label: '손절 기준', price: (supports[1]?.p ?? s1) * 0.98, why: (supports[1] ? '2차 지지' : '1차 지지') + ' 2% 아래 이탈 시' , stop: true }
    ].filter(Boolean).filter(r => r.price).sort((a, b) => b.price - a.price);
    return { rows, supports, resist, zoneLow, zoneHigh, price };
  }
  function verdict(d, I) {
    const n = d.candles.length - 1, F = d.investors.slice(-5), sum = k => F.reduce((s, x) => s + x[k], 0);
    const checks = [
      { ok: d.candles[n].c > I.ma20[n], label: '20일선 위' },
      { ok: I.macd[n] > I.signal[n], label: 'MACD 상승' },
      { ok: I.rsi[n] > 40 && I.rsi[n] < 70, label: 'RSI 안정 구간' },
      { ok: sum('foreign') > 0, label: '외국인 5일 순매수' },
      { ok: sum('institution') > 0, label: '기관 5일 순매수' }
    ];
    const score = checks.filter(c => c.ok).length;
    return { checks, score, label: score >= 4 ? '매수 우위' : score <= 1 ? '매도 우위' : '중립 · 관망', tone: score >= 4 ? 'up' : score <= 1 ? 'down' : 'flat' };
  }
  // ---------- 그리기 ----------
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function drawCharts(d, I, sig, flows, L) {
    charts.forEach(c => c.remove()); charts = [];
    const el = $('an-chart');
    if (!window.LightweightCharts) { el.innerHTML = '<p class="empty">차트 라이브러리를 불러오지 못했습니다.</p>'; return; }
    const LC = window.LightweightCharts, muted = css('--muted'), line = css('--line'), up = css('--up'), down = css('--down');
    el.innerHTML = '';
    const ch = LC.createChart(el, { width: el.clientWidth, height: el.clientHeight, layout: { background: { color: 'transparent' }, textColor: muted, fontFamily: 'Pretendard Variable, sans-serif' },
      grid: { vertLines: { visible: false }, horzLines: { color: line } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false },
      localization: { priceFormatter: p => won(p), dateFormat: 'yyyy-MM-dd' }, crosshair: { mode: 0 }, handleScroll: { vertTouchDrag: false } });
    charts.push(ch);
    const candle = ch.addCandlestickSeries({ upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down, priceLineVisible: false });
    candle.setData(d.candles.map(x => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c })));
    const lineData = arr => d.candles.map((x, i) => arr[i] === null ? null : { time: x.t, value: arr[i] }).filter(Boolean);
    ch.addLineSeries({ color: '#f59e0b', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }).setData(lineData(I.ma20));
    ch.addLineSeries({ color: '#10b981', lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }).setData(lineData(I.ma60));
    const volS = ch.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    ch.priceScale('vol').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    volS.setData(d.candles.map(x => ({ time: x.t, value: x.v, color: (x.c >= x.o ? up : down) + '40' })));
    const markers = [
      ...sig.map(s => ({ time: s.t, position: s.type === 'buy' ? 'belowBar' : 'aboveBar', color: s.type === 'buy' ? up : down, shape: s.type === 'buy' ? 'arrowUp' : 'arrowDown', text: s.type === 'buy' ? 'BUY' : 'SELL' })),
      ...flows.filter(f => f.kind === 'both' && d.candles.some(c => c.t === f.t)).map(f => ({ time: f.t, position: 'belowBar', color: '#7c3aed', shape: 'circle', text: '' }))
    ].sort((a, b) => a.time.localeCompare(b.time));
    candle.setMarkers(markers);
    candle.createPriceLine({ price: L.zoneHigh, color: '#7c3aed', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '관심' });
    candle.createPriceLine({ price: L.zoneLow, color: '#7c3aed', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '관심' });
    candle.createPriceLine({ price: L.stop, color: '#64748b', lineWidth: 1, lineStyle: 1, axisLabelVisible: true, title: '손절' });
    const n = d.candles.length, show = el.clientWidth < 560 ? 60 : 100;
    ch.timeScale().setVisibleLogicalRange({ from: n - show, to: n + 1 });
  }
  const kst = iso => { const k = new Date(Date.parse(iso) + 9 * 36e5); return `${k.getUTCMonth() + 1}/${k.getUTCDate()} ${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`; };
  // 호가 단위로 반올림
  const tick = p => p < 2000 ? 1 : p < 5000 ? 5 : p < 20000 ? 10 : p < 50000 ? 50 : p < 200000 ? 100 : p < 500000 ? 500 : 1000;
  const tk = p => Math.round(p / tick(p)) * tick(p);
  const md = t => t.slice(5).replace('-', '/');
  function sentences(d, I, sig, L) {
    const p = L.price, out = [];
    if (p > L.zoneHigh) out.push(`지금 가격은 <b>매수 관심 가격보다 ${sgn(pct(p, L.zoneHigh)).replace('+', '')} 위</b>에 있어요. 서두르기보다 내려올 때를 기다리는 편이 유리해요.`);
    else if (p >= L.zoneLow) out.push('지금 가격이 <b>매수 관심 가격 안</b>에 들어와 있어요.');
    else if (p > L.stop) out.push(`<b>관심 가격 아래로 내려왔어요.</b> 손절 가격 ${won(L.stop)}원을 꼭 확인하세요.`);
    else out.push(`<b>손절 가격(${won(L.stop)}원) 아래</b>에 있어요. 조심해야 할 구간이에요.`);
    const F = d.investors.slice(-5), sum = k => F.reduce((s, x) => s + x[k], 0), f = sum('foreign'), o = sum('institution');
    if (F.length) out.push(f > 0 && o > 0 ? '최근 5일 동안 <b>외국인과 기관이 함께 사고</b> 있어요.' : f > 0 ? '최근 5일 동안 <b>외국인은 사고</b>, 기관은 팔고 있어요.' : o > 0 ? '최근 5일 동안 <b>기관은 사고</b>, 외국인은 팔고 있어요.' : '최근 5일 동안 <b>외국인과 기관이 모두 팔고</b> 있어요.');
    const s = sig.at(-1);
    if (s) out.push(`마지막 신호는 <b class="${s.type === 'buy' ? 'up' : 'down'}">${md(s.t)} ${s.type === 'buy' ? '매수(BUY)' : '매도(SELL)'}</b>예요 · ${esc(s.why)}`);
    return out;
  }
  function render(d) {
    const I = compute(d), sig = signals(d, I), flows = flowEvents(d), L = levels(d, I), V = verdict(d, I), n = d.candles.length - 1, last = d.candles[n], prev = d.candles[n - 1];
    L.stop = tk(L.rows.find(r => r.stop)?.price); L.zoneLow = tk(L.zoneLow); L.zoneHigh = tk(L.zoneHigh);
    const q = d.quote, open = q?.status === 'OPEN';
    const chgWon = q ? q.change : last.c - prev.c, chg = q ? q.ratio : pct(last.c, prev.c), tone = chg > 0 ? 'up' : chg < 0 ? 'down' : '';
    const when = q?.at ? kst(q.at) : md(last.t);
    $('an-source').innerHTML = d.source === 'sample' ? '<span class="an-tag an-sample">샘플 데이터 · 실제 시세 아님</span>'
      : `<span class="an-tag">${d.source === 'kis' ? '한국투자증권' : '네이버 증권'} · ${esc(when)} 기준${open ? ' · <i class="an-live"></i>장중' : ''}${d.stale ? ' · 갱신 지연' : ''}</span>`;
    const F = d.investors, lastF = F.at(-1), five = k => F.slice(-5).reduce((s, x) => s + x[k], 0);
    const who = (label, k) => `<div class="an-who-item"><small>${label}</small><b class="${lastF[k] >= 0 ? 'up' : 'down'}">${shares(lastF[k])}</b><em>${lastF[k] >= 0 ? '샀어요' : '팔았어요'}<br><span style="white-space:nowrap">5일 ${shares(five(k))}</span></em></div>`;
    const word = { up: ['좋음', '매수 우위'], flat: ['지켜보기', '관망'], down: ['조심', '매도 우위'] }[V.tone];
    const target = L.resist[0] && tk(L.resist[0].p);
    $('an-summary').innerHTML = `<div class="an-hero-top">
        <div class="an-price"><small>${esc(d.name)} · ${esc(when)}${open ? ' 실시간' : ''}</small><strong>${won(last.c)}<span class="won">원</span></strong><span class="an-chg ${tone}">${chgWon > 0 ? '▲' : chgWon < 0 ? '▼' : ''}${won(Math.abs(chgWon))} (${sgn(chg)})</span></div>
        <div class="an-verdict an-${V.tone}"><small>오늘의 판단</small><strong>${word[0]}</strong><em>${word[1]} · ${V.score}/5</em></div></div>
      <ul class="an-say">${sentences(d, I, sig, L).map(x => `<li>${x}</li>`).join('')}</ul>
      <div class="an-keys">
        <div class="an-key k-zone"><small>매수 관심 가격</small><b>${won(L.zoneLow)} ~ ${won(L.zoneHigh)}</b><em>${L.price > L.zoneHigh ? '지금보다 ' + sgn(pct(L.zoneHigh, L.price)) : L.price >= L.zoneLow ? '지금 이 구간 안' : '지금은 이 아래'}</em></div>
        ${target ? `<div class="an-key k-target"><small>1차 목표 가격</small><b>${won(target)}</b><em>지금보다 ${sgn(pct(target, L.price))}</em></div>` : ''}
        <div class="an-key k-stop"><small>손절 가격</small><b>${won(L.stop)}</b><em>이 아래면 정리</em></div></div>
      ${lastF ? `<div class="an-who"><p>${md(lastF.t)} 누가 샀나요?</p>${who('외국인', 'foreign')}${who('기관', 'institution')}${who('개인', 'individual')}</div>` : ''}`;
    $('an-checks').innerHTML = V.checks.map(c => `<li class="${c.ok ? 'ok' : 'no'}">${c.ok ? '●' : '○'} ${c.label}</li>`).join('');
    $('an-levels').innerHTML = `<table class="an-table"><thead><tr><th>구분</th><th>가격</th><th>현재가 대비</th><th>근거</th></tr></thead><tbody>${L.rows.map(r => `<tr class="${r.now ? 'is-now' : r.zone ? 'is-zone' : r.stop ? 'is-stop' : ''}"><td>${esc(r.label)}</td><td class="num">${r.zone ? `${won(r.low)} ~ ${won(r.price)}` : won(r.price)}</td><td class="num">${r.now ? '-' : sgn(pct(r.price, L.price))}</td><td>${esc(r.why)}</td></tr>`).join('')}</tbody></table>`;
    const recentSig = sig.slice(-8).reverse();
    $('an-signals').innerHTML = recentSig.length ? `<table class="an-table"><thead><tr><th>날짜</th><th>신호</th><th>가격</th><th>근거</th></tr></thead><tbody>${recentSig.map(s => `<tr><td>${s.t}</td><td><b class="${s.type === 'buy' ? 'up' : 'down'}">${s.type === 'buy' ? 'BUY' : 'SELL'}</b></td><td class="num">${won(s.price)}</td><td>${esc(s.why)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">최근 신호가 없습니다.</p>';
    const F10 = F.slice(-10).reverse(), closeOf = t => (d.candles.find(x => x.t === t) || {}).c;
    const evOf = t => flows.filter(f => f.t === t).map(f => f.label).join(', ');
    $('an-flows').innerHTML = `<table class="an-table"><thead><tr><th>날짜</th><th>종가</th><th>외국인</th><th>기관</th><th>개인</th><th>메모</th></tr></thead><tbody>${F10.map(f => `<tr><td>${f.t}</td><td class="num">${closeOf(f.t) ? won(closeOf(f.t)) : '-'}</td><td class="num ${f.foreign >= 0 ? 'up' : 'down'}">${shares(f.foreign)}</td><td class="num ${f.institution >= 0 ? 'up' : 'down'}">${shares(f.institution)}</td><td class="num ${f.individual >= 0 ? 'up' : 'down'}">${shares(f.individual)}</td><td>${esc(evOf(f.t))}</td></tr>`).join('')}</tbody></table>`;
    renderCards(d, I);
    drawCharts(d, I, sig, flows, L);
  }
  // 보조지표 카드 (계산값)
  function renderCards(d, I) {
    const n = d.candles.length - 1, v = { rsi: I.rsi[n], k: I.stochK[n], dd: I.stochD[n], macd: I.macd[n], sig: I.signal[n], bb: (d.candles[n].c - I.bbL[n]) / (I.bbU[n] - I.bbL[n]), g20: pct(d.candles[n].c, I.ma20[n]), g60: pct(d.candles[n].c, I.ma60[n]), vr: I.vRatio[n] };
    const piece = (x, lo, a, b, hi) => { const c = Math.max(lo, Math.min(hi, x)); return c <= a ? (c - lo) / (a - lo) * 30 : c <= b ? 30 + (c - a) / (b - a) * 40 : 70 + (c - b) / (hi - b) * 30; };
    const f2 = x => (Math.round(x * 100) / 100).toLocaleString('ko-KR');
    const cards = [
      { name: 'RSI (14)', main: f2(v.rsi), g: v.rsi, z: [30, 70], st: v.rsi >= 70 ? ['과매수', 'hot'] : v.rsi <= 30 ? ['과매도', 'cold'] : ['중립', 'flat'], read: '70 이상 과매수 · 30 이하 과매도' },
      { name: '스토캐스틱 (14,3,3)', main: `${f2(v.k)} / ${f2(v.dd)}`, g: v.k, z: [20, 80], st: v.k >= 80 ? ['과매수', 'hot'] : v.k <= 20 ? ['과매도', 'cold'] : v.k > v.dd ? ['상승 교차', 'up'] : ['하락 교차', 'down'], read: '%K가 %D 위로 교차하면 매수 신호' },
      { name: 'MACD (12,26,9)', main: won(v.macd), g: null, st: v.macd > v.sig ? ['상승 추세', 'up'] : ['하락 추세', 'down'], read: `시그널 ${won(v.sig)} · 위면 상승 추세` },
      { name: '볼린저밴드 %B (20,2)', main: f2(v.bb), g: piece(v.bb, -0.5, 0, 1, 1.5), z: [30, 70], st: v.bb >= 1 ? ['상단 돌파', 'hot'] : v.bb <= 0 ? ['하단 이탈', 'cold'] : v.bb >= 0.5 ? ['중심선 위', 'up'] : ['중심선 아래', 'down'], read: '1 이상 상단 돌파 · 0 이하 하단 이탈' },
      { name: '이동평균 이격도', main: sgn(v.g20), g: null, st: v.g20 >= 8 ? ['과열 이격', 'hot'] : v.g20 <= -8 ? ['침체 이격', 'cold'] : v.g20 >= 0 ? ['20일선 위', 'up'] : ['20일선 아래', 'down'], read: `20일선 대비 · 60일선 대비 ${sgn(v.g60)}` },
      { name: '거래량 비율', main: f2(v.vr) + '배', g: piece(v.vr, 0, 0.7, 1.5, 3), z: [30, 70], st: v.vr >= 1.5 ? ['거래 급증', 'hot'] : v.vr <= 0.7 ? ['거래 위축', 'cold'] : ['평균 수준', 'flat'], read: '20일 평균 대비 · 1.5배 이상이면 힘이 실림' }
    ];
    $('indicator-board').innerHTML = cards.map(c => `<article class="glass-card ind-card"><div class="ind-head"><h3>${c.name}</h3><span class="ind-badge ind-${c.st[1]}">${c.st[0]}</span></div><strong class="ind-value">${esc(c.main)}</strong>${c.g !== null ? `<div class="ind-gauge" style="--lo:${c.z[0]}%;--hi:${c.z[1]}%"><i style="left:${c.g}%"></i></div>` : ''}<p class="ind-read">${esc(c.read)}</p></article>`).join('');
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
  root.addEventListener('click', e => { const b = e.target.closest('#an-tabs button'); if (b) load(b.dataset.code, b.dataset.name); });
  if (window.StockSearch && $('an-q')) { const ss = StockSearch.attach($('an-q'), $('an-results'), pick); $('an-q-btn')?.addEventListener('click', async () => { await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) $('an-q').focus(); }); }
  document.getElementById('theme-toggle')?.addEventListener('click', () => setTimeout(() => cache[current] && render(cache[current]), 50));
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => charts.forEach(c => { const el = c.chartElement().parentElement; c.applyOptions({ width: el.clientWidth }); }), 150); });
  const start = new URL(location.href).searchParams.get('code');
  load(/^[0-9A-Z]{6}$/.test(start || '') ? start : '005930');
})();
