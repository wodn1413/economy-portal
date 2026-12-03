// 외국인·기관 "추정 평균 단가(평단)" 계산 — 공개된 일별 순매수 수량과 그날 평균 가격만으로 만든 추정치
// 방법(이동평균 원가법): 순매수한 날은 (그날 고가+저가+종가)/3 가격에 샀다고 보고 평균 단가를 갱신,
// 순매도한 날은 보유 수량만 줄임(단가 유지). 누적 수량이 0 이하가 되면 처음부터 다시 쌓음.
// 실제 매입 단가가 아니며, 자료 기간 이전 보유분·실제 체결가·대차/공매도·차익거래는 반영되지 않음.
(() => {
  'use strict';
  const typical = c => (c.h + c.l + c.c) / 3;
  function avg(d, k) {
    const C = new Map((d.candles || []).map(c => [c.t, c])), F = d.investors || [];
    let pos = 0, cost = null, since = null, bought = 0, sold = 0;
    for (const x of F) {
      const c = C.get(x.t), n = x[k] || 0; if (!c || !n) continue;
      if (n > 0) { const p = typical(c); cost = pos > 0 ? (cost * pos + p * n) / (pos + n) : p; if (pos <= 0) { since = x.t; bought = 0; sold = 0; } pos += n; bought += n; }
      else { pos += n; sold -= n; if (pos <= 0) { pos = 0; cost = null; since = null; } }
    }
    return { cost: cost == null ? null : Math.round(cost), pos, since, bought, sold, from: F[0]?.t, to: F.at(-1)?.t, days: F.length };
  }
  // 같은 방향(sg=1 순매수, -1 순매도)으로 min일 이상 이어진 구간
  function runs(d, k, sg = 1, min = 3) {
    const out = []; let cur = null;
    for (const x of d.investors || []) { if ((x[k] || 0) * sg > 0) { if (!cur) cur = { from: x.t, to: x.t, days: 0, sum: 0 }; cur.to = x.t; cur.days++; cur.sum += x[k]; } else { if (cur && cur.days >= min) out.push(cur); cur = null; } }
    if (cur && cur.days >= min) out.push(cur);
    return out;
  }
  window.InvCost = { avg, runs, typical };
})();
