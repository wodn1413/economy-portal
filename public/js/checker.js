// 주식검사기 전용 추가 화면: '예상 경로·손절 참고'를 '선택(토글)'으로만 보여줌.
// 예측이 아니라 과거 지지·저항으로 만든 참고용 예시이며, 회원에게만 보임. (analysis.js 가 데이터를 넘겨줌)
(() => {
  'use strict';
  const box = document.getElementById('checker-extra');
  if (!box) return;
  const KEY = 'chk-forecast-on';
  const won = n => Math.round(n).toLocaleString('ko-KR');
  const pct = (a, b) => ((a / b - 1) * 100);
  const sgn = n => (n > 0 ? '+' : '') + (Math.round(n * 10) / 10).toFixed(1) + '%';
  let on = false; try { on = localStorage.getItem(KEY) === '1'; } catch {}
  let drawn = []; // 차트에 그린 priceLine
  let series = []; // 차트에 추가한 선

  function futureDates(lastStr, n) {
    const out = []; const d = new Date(lastStr + 'T00:00:00');
    while (out.length < n) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w === 0 || w === 6) continue; out.push(d.toISOString().slice(0, 10)); }
    return out;
  }
  function clearDraw() {
    const C = window.__CHK;
    if (C && C.candle) drawn.forEach(l => { try { C.candle.removePriceLine(l); } catch {} });
    if (C && C.chart) series.forEach(s => { try { C.chart.removeSeries(s); } catch {} });
    drawn = []; series = [];
  }
  function scenario(C) {
    const price = C.price, L = C.levels || { res: [], sup: [] };
    const nearRes = L.res && L.res.length ? L.res[0].p : price * 1.05;
    const nearSup = L.sup && L.sup.length ? L.sup[0].p : price * 0.95;
    const stop = nearSup * 0.975; // 지지선 약 2.5% 아래(참고 손절선 예시)
    let net = 0; const inv = C.investors.slice(-20);
    inv.forEach(x => { net += (x.foreign || 0) + (x.institution || 0); });
    return { price, nearRes, nearSup, stop, net };
  }
  function drawForecast(C) {
    clearDraw();
    if (!C.member || !window.LightweightCharts || !C.candle) return;
    const s = scenario(C), F = 14, last = C.candles.at(-1).t, fut = futureDates(last, F);
    // 참고 손절선
    try { drawn.push(C.candle.createPriceLine({ price: s.stop, color: '#e8590c', lineWidth: 2, lineStyle: 3, axisLabelVisible: true, title: '참고 손절선(예시)' })); } catch {}
    // 예상 경로(예시) — 상승 시 가까운 저항까지 / 하락 시 참고 손절선까지, 점선 2줄
    const path = (target, color) => {
      try {
        const ls = C.chart.addLineSeries({ color, lineWidth: 2, lineStyle: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
        ls.setData([{ time: last, value: s.price }, ...fut.map((t, i) => ({ time: t, value: s.price + (target - s.price) * ((i + 1) / F) }))]);
        series.push(ls);
      } catch {}
    };
    path(s.nearRes, 'rgba(47,230,163,.75)');
    path(s.stop, 'rgba(232,89,12,.65)');
    // 미래 구간이 보이도록 화면 범위를 살짝 넓힘
    try { const n = C.candles.length; C.chart.timeScale().setVisibleLogicalRange({ from: n - 70, to: n + F + 2 }); } catch {}
  }
  function panel(C) {
    const locked = !C.member;
    const toggle = `<button type="button" id="chk-toggle" class="chk-toggle${on ? ' is-on' : ''}" aria-pressed="${on}">🔮 예상 경로·손절 참고 ${on ? '끄기' : '보기'} <small>(예측 아님)</small></button>`;
    if (locked) {
      box.innerHTML = `<div class="panel-card chk-panel"><h2 class="chk-h">🔮 예상 경로·손절 참고</h2>
        <p class="chk-lock">회원 전용이에요. 무료로 가입하면 가까운 지지·저항을 바탕으로 한 <b>예상 경로(예시)</b>와 <b>참고 손절선</b>을 볼 수 있어요.</p>
        <button type="button" class="btn" onclick="window.showSignIn&&showSignIn('signup')">무료로 가입하고 보기 →</button></div>`;
      return;
    }
    const s = scenario(C);
    const flow = s.net > 0 ? `<b class="up">순매수 우세</b>` : s.net < 0 ? `<b class="down">순매도 우세</b>` : `<b>중립</b>`;
    box.innerHTML = `<div class="panel-card chk-panel">
      <h2 class="chk-h">🔮 예상 경로·손절 참고</h2>
      <p class="chk-sub">보고 싶을 때만 켜세요. 아래 값은 <b>과거 지지·저항으로 만든 참고용 예시</b>이고, 앞으로의 가격을 맞히는 게 아니에요.</p>
      ${toggle}
      <div class="chk-grid${on ? '' : ' is-hidden'}" id="chk-body">
        <div class="chk-row"><span>현재가</span><b>${won(s.price)}원</b></div>
        <div class="chk-row"><span>가까운 저항(위)</span><b>${won(s.nearRes)}원 <small>(${sgn(pct(s.nearRes, s.price))})</small></b></div>
        <div class="chk-row"><span>가까운 지지(아래)</span><b>${won(s.nearSup)}원 <small>(${sgn(pct(s.nearSup, s.price))})</small></b></div>
        <div class="chk-row"><span>참고 손절선(예시)</span><b class="down">${won(s.stop)}원 <small>(${sgn(pct(s.stop, s.price))})</small></b></div>
        <div class="chk-row"><span>최근 20일 외국인·기관 수급</span>${flow}</div>
        <div class="chk-mybuy"><label for="chk-buy">내가 산 가격(선택)</label>
          <div class="chk-buy-row"><input id="chk-buy" type="number" inputmode="numeric" placeholder="예: 70000"><span id="chk-buy-out"></span></div></div>
        <p class="chk-warn">⚠️ <b>예상 경로와 손절선은 예측이 아니라 참고용 예시</b>입니다. 상승 시 저항 부근, 하락 시 지지·손절선 부근을 보기도 한다는 <b>하나의 예시</b>일 뿐, 앞으로의 가격은 아무도 알 수 없습니다. <b>최종 판단과 책임은 본인에게 있으며, 매수·매도 권유가 아닙니다.</b></p>
      </div></div>`;
    const buy = document.getElementById('chk-buy'), out = document.getElementById('chk-buy-out');
    if (buy) buy.addEventListener('input', () => {
      const v = Number(buy.value); if (!v || v <= 0) { out.textContent = ''; return; }
      const r = pct(s.price, v); out.innerHTML = `현재가는 내 가격보다 <b class="${r >= 0 ? 'up' : 'down'}">${sgn(r)}</b>`;
    });
    const tg = document.getElementById('chk-toggle');
    if (tg) tg.addEventListener('click', () => {
      on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
      if (!on) clearDraw();
      if (window.__CHK) panel(window.__CHK); // on 이면 panel() 끝에서 한 번만 그림
    });
    if (on) drawForecast(C);
  }
  // analysis.js 가 차트를 다시 그릴 때마다(검사기 페이지) 데이터가 넘어옴
  window.addEventListener('checker:chart', () => { if (window.__CHK) panel(window.__CHK); });
  // 회원 상태가 바뀌면 다시 그림
  window.addEventListener('member-change', () => { if (window.__CHK) panel(window.__CHK); });
})();
