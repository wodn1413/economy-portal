// 셀프 종목진단: 공개 시세·수급으로 '현재 상황 → 핵심 지표 → 지켜볼 것 → 방향 시나리오'를 리포트처럼 정리.
// 예측(단정)이 아니라 '이러면 이렇게 보기도 한다'는 조건부 설명. 매수·매도 권유 아님.
(() => {
  'use strict';
  if (document.body.dataset.page !== 'diagnosis') return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => Math.round(n).toLocaleString('ko-KR');
  const pct = (a, b) => ((a / b - 1) * 100);
  const sgn = n => (n > 0 ? '+' : '') + (Math.round(n * 10) / 10).toFixed(1) + '%';
  const shares = n => { const a = Math.abs(n); const s = a >= 1e4 ? (Math.round(a / 1e3) / 10).toLocaleString('ko-KR') + '만' : a.toLocaleString('ko-KR'); return (n > 0 ? '+' : n < 0 ? '-' : '') + s + '주'; };
  const POPULAR = [['005930', '삼성전자'], ['000660', 'SK하이닉스'], ['005380', '현대차'], ['373220', 'LG에너지솔루션'], ['000270', '기아'], ['035420', 'NAVER'], ['035720', '카카오'], ['247540', '에코프로비엠']];
  let cache = {}, current = '';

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
    return { res, sup };
  }
  const flows = (inv, days) => { const F = inv.slice(-days); return { f: F.reduce((s, x) => s + (x.foreign || 0), 0), i: F.reduce((s, x) => s + (x.institution || 0), 0) }; };
  function rsi14(c, n = 14) { if (c.length < n + 1) return null; let g = 0, l = 0; for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; d > 0 ? g += d : l -= d; } g /= n; l /= n; let r = 100 - 100 / (1 + (l === 0 ? 100 : g / l)); for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + (d > 0 ? d : 0)) / n; l = (l * (n - 1) + (d < 0 ? -d : 0)) / n; r = 100 - 100 / (1 + (l === 0 ? 100 : g / l)); } return r; }
  const avg = (a, n) => a.length < n ? null : a.slice(-n).reduce((x, y) => x + y, 0) / n;
  function spark(vals) { if (vals.length < 2) return ''; const w = 150, h = 38, mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - ((v - mn) / r) * h).toFixed(1)}`).join(' ');
    const up = vals.at(-1) >= vals[0]; return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="diag-spark-svg"><polyline points="${pts}" fill="none" stroke="${up ? '#e03131' : '#1971c2'}" stroke-width="1.8" stroke-linejoin="round"/></svg>`; }
  const pill = (txt, st) => `<span class="diag-pill ${st}">${txt}</span>`;

  function report(d) {
    const C = d.candles, cl = C.map(x => x.c), vols = C.map(x => x.v), price = cl.at(-1), prev = cl.at(-2) || price;
    const chg = pct(price, prev), ma5 = avg(cl, 5), ma20 = avg(cl, 20), ma60 = avg(cl, 60);
    const L = levels(C), res = L.res, sup = L.sup;
    const boxTop = res[0] ? res[0].p : null, boxBot = sup[0] ? sup[0].p : null;
    const hi = Math.max(...cl.slice(-250)), lo = Math.min(...cl.slice(-250));
    const r = rsi14(cl), v20 = avg(vols, 20), vLast = vols.at(-1), volRatio = v20 ? vLast / v20 : 1;
    const f5 = flows(d.investors || [], 5), f20 = flows(d.investors || [], 20);
    const up20 = ma20 && ma60 && ma20 >= ma60;

    // 강세·약세 요인 집계 → 방향 '무게'
    let bull = 0, bear = 0; const why = { bull: [], bear: [] };
    (up20 ? (bull++, why.bull.push('20일선>60일선(정배열)')) : (bear++, why.bear.push('20일선<60일선(역배열)')));
    (ma20 && price >= ma20 ? (bull++, why.bull.push('현재가가 20일선 위')) : (bear++, why.bear.push('현재가가 20일선 아래')));
    ((f5.f + f5.i) > 0 ? (bull++, why.bull.push('최근 5일 수급 순매수')) : (f5.f + f5.i) < 0 ? (bear++, why.bear.push('최근 5일 수급 순매도')) : 0);
    ((f20.f + f20.i) > 0 ? (bull++, why.bull.push('최근 20일 수급 순매수')) : (f20.f + f20.i) < 0 ? (bear++, why.bear.push('최근 20일 수급 순매도')) : 0);
    (r != null && r >= 70 ? (bear++, why.bear.push('RSI 과매수(70↑)')) : r != null && r <= 30 ? (bull++, why.bull.push('RSI 과매도(30↓)')) : 0);
    const lean = bull >= bear + 2 ? '강세' : bear >= bull + 2 ? '약세' : '중립';
    const leanCls = lean === '강세' ? 'good' : lean === '약세' ? 'bad' : 'warn';
    const verdict = lean === '강세' ? '현재 데이터는 <b>강세 쪽에 무게</b>가 실리는 모습이에요.'
      : lean === '약세' ? '현재 데이터는 <b>약세 쪽에 무게</b>가 실리는 모습이에요.'
        : '현재 데이터는 <b>뚜렷한 방향이 없는(중립) 모습</b>이에요.';

    // ① 지금 상황
    const posTxt = (boxTop && boxBot && price <= boxTop && price >= boxBot) ? `박스권(${won(boxBot)}~${won(boxTop)}원) <b>안</b>`
      : (boxTop && price > boxTop) ? `가까운 저항(${won(boxTop)}원)보다 <b>위</b>` : (boxBot && price < boxBot) ? `가까운 지지(${won(boxBot)}원)보다 <b>아래</b>` : '최근 등락 구간 안';
    const s1 = [
      `추세: 20일선 ${ma20 ? won(ma20) + '원' : '-'} / 60일선 ${ma60 ? won(ma60) + '원' : '-'} → <b>${up20 ? '정배열(상승 흐름)' : '역배열(약세 흐름)'}</b>, 현재가는 20일선 ${ma20 && price >= ma20 ? '위' : '아래'}.`,
      `위치: 지금은 ${posTxt}에 있어요. 최근 1년 고점 ${won(hi)}원 대비 <b>${sgn(pct(price, hi))}</b>, 저점 ${won(lo)}원 대비 <b>${sgn(pct(price, lo))}</b>.`,
      `거래량: 최근 거래량이 20일 평균의 <b>${volRatio.toFixed(1)}배</b> ${volRatio >= 1.5 ? '— 평소보다 크게 늘어 관심이 몰린 모습' : volRatio <= 0.7 ? '— 평소보다 줄어 소강 상태' : '— 평소와 비슷'}.`
    ];
    // ② 핵심 지표
    const s2 = [
      `외국인·기관 수급: 5일 ${(f5.f + f5.i) >= 0 ? pill('순매수', 'good') : pill('순매도', 'bad')} <small>(외 ${shares(f5.f)} · 기 ${shares(f5.i)})</small>`,
      `RSI(14): <b>${r != null ? Math.round(r) : '-'}</b> ${r == null ? '' : r >= 70 ? pill('과매수', 'bad') : r <= 30 ? pill('과매도', 'good') : pill('중립', 'warn')}`,
      `이동평균 배열: ${up20 ? pill('정배열', 'good') : pill('역배열', 'bad')}`,
      `지지·저항: 저항 ${res[0] ? `<b style="color:var(--down)">${won(res[0].p)}원</b> (${sgn(pct(res[0].p, price))})` : '없음'} · 지지 ${sup[0] ? `<b style="color:var(--up)">${won(sup[0].p)}원</b> (${sgn(pct(sup[0].p, price))})` : '없음'}`
    ];
    // ③ 지켜볼 것
    const s3 = [
      boxTop ? `<b>저항 ${won(boxTop)}원</b>: 거래량이 늘며 확실히 뚫는지 — 뚫으면 힘이 세졌다고 보기도 해요.` : `가까운 저항이 없어요(최근 고점 위). 눌림이 오는지 지켜봐요.`,
      boxBot ? `<b>지지 ${won(boxBot)}원</b>: 이 가격을 지키는지 — 깨고 내려가면 약세로 보기도 해요.` : `가까운 지지가 없어요(최근 저점 아래). 반등이 나오는지 지켜봐요.`,
      `<b>수급 전환</b>: 지금 ${(f5.f + f5.i) >= 0 ? '순매수' : '순매도'}인 외국인·기관이 방향을 바꾸는지.`,
      `실적·배당·공시 같은 <b>일정/뉴스</b>도 가격을 크게 흔들 수 있으니 함께 확인하세요.`
    ];
    // ④ 방향 시나리오(조건부)
    const stop = boxBot ? boxBot * 0.975 : price * 0.93;
    const s4 = [
      `<b class="up">상승 시나리오</b> — ${boxTop ? `저항 ${won(boxTop)}원을 거래량 동반해 돌파하면` : '최근 고점을 다시 넘어서면'} 추가 상승 여지로 보기도 해요.`,
      `<b>횡보 시나리오</b> — ${boxTop && boxBot ? `${won(boxBot)}~${won(boxTop)}원 박스권 안에서 오르내릴` : '뚜렷한 돌파 없이 등락할'} 가능성도 있어요.`,
      `<b class="down">하락 시나리오</b> — ${boxBot ? `지지 ${won(boxBot)}원을 깨면` : '최근 저점을 내주면'} 약세 전환으로 보는 사람이 많고, 참고로 <b>${won(stop)}원</b> 부근까지 열어두기도 해요.`
    ];

    $('diag-report').hidden = false;
    $('diag-report').innerHTML = `
      <div class="panel-card diag-head">
        <div class="diag-top">
          <div><div class="diag-title">${esc(d.name)} <small>${esc(d.code || current)} · 일봉 · 오늘 기준</small></div>
            <div class="diag-price">${won(price)}원 <b class="${chg >= 0 ? 'up' : 'down'}">${sgn(chg)}</b></div></div>
          <div class="diag-spark">${spark(cl.slice(-60))}<small>최근 60일</small></div>
        </div>
        <div class="diag-verdict ${leanCls}"><b>종합: ${lean}</b> — ${verdict} <span>(강세 요인 ${bull} · 약세 요인 ${bear})</span></div>
      </div>
      <div class="diag-grid">
        <div class="panel-card diag-sec"><h3>① 지금 상황</h3><ul>${s1.map(x => `<li>${x}</li>`).join('')}</ul></div>
        <div class="panel-card diag-sec"><h3>② 핵심 지표 체크</h3><ul>${s2.map(x => `<li>${x}</li>`).join('')}</ul></div>
        <div class="panel-card diag-sec"><h3>③ 앞으로 지켜볼 것</h3><ul>${s3.map(x => `<li>${x}</li>`).join('')}</ul></div>
        <div class="panel-card diag-sec"><h3>④ 방향 시나리오 <small>(조건부·예측 아님)</small></h3><ul>${s4.map(x => `<li>${x}</li>`).join('')}</ul></div>
      </div>
      <p class="diag-foot">⚠️ 이 진단은 <b>과거 기록으로 만든 참고 자료</b>이고 앞으로의 가격을 맞히는 예측이 아니에요. 매수·매도 권유가 아니며, <b>최종 판단과 책임은 본인</b>에게 있어요.</p>`;
  }

  async function load(code, name) {
    current = code; $('diag-status').textContent = `${name || code} 진단 중…`;
    try {
      if (!cache[code]) { const res = await fetch('/.netlify/functions/stock-data?code=' + encodeURIComponent(code)); const d = await res.json();
        if (!res.ok || !Array.isArray(d.candles) || d.candles.length < 30) throw new Error('load'); cache[code] = d; }
      if (current !== code) return; $('diag-status').textContent = ''; report(cache[code]);
      const u = new URL(location.href); u.searchParams.set('code', code); history.replaceState(null, '', u);
    } catch (e) { $('diag-status').textContent = `${name || code} 자료를 불러오지 못했어요. 상장 폐지됐거나 거래가 적은 종목일 수 있어요.`; }
  }

  $('diag-chips').innerHTML = `<span class="chk-qlabel">인기 종목</span>` + POPULAR.map(([c, n]) => `<button type="button" data-code="${c}" data-name="${esc(n)}">${esc(n)}</button>`).join('');
  $('diag-chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) load(b.dataset.code, b.dataset.name); });
  if (window.StockSearch) { const ss = StockSearch.attach($('diag-q'), $('diag-results'), s => load(s.code, s.name));
    $('diag-q-btn')?.addEventListener('click', async () => { await StockSearch.load().catch(() => {}); if (!ss.pickFirst()) $('diag-q').focus(); }); }
  const q = new URL(location.href).searchParams.get('code');
  load(/^[0-9A-Za-z]{6}$/.test(q || '') ? q.toUpperCase() : '005930', '삼성전자');
})();
