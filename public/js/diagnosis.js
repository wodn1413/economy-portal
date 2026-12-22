// 셀프 종목진단: 공개 시세·수급을 애널리스트 리포트처럼 정리(코멘트·기술적·수급·강점/리스크·시나리오).
// 예측(단정)이 아니라 조건부 설명이며, 매수·매도 권유 아님. 투자 판단·책임은 본인.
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
  const ema = (a, n) => { const k = 2 / (n + 1); let e = a[0]; const o = [e]; for (let i = 1; i < a.length; i++) { e = a[i] * k + e * (1 - k); o.push(e); } return o; };
  function suStreak(inv) { let n = 0, dir = 0; for (let i = inv.length - 1; i >= 0; i--) { const s = (inv[i].foreign || 0) + (inv[i].institution || 0), dd = s > 0 ? 1 : s < 0 ? -1 : 0; if (dd === 0) break; if (n === 0) { dir = dd; n = 1; } else if (dd === dir) n++; else break; } return { n, dir }; }
  function spark(vals) { if (vals.length < 2) return ''; const w = 150, h = 38, mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - ((v - mn) / r) * h).toFixed(1)}`).join(' ');
    const up = vals.at(-1) >= vals[0]; return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="diag-spark-svg"><polyline points="${pts}" fill="none" stroke="${up ? '#e03131' : '#1971c2'}" stroke-width="1.8" stroke-linejoin="round"/></svg>`; }
  const pill = (txt, st) => `<span class="diag-pill ${st}">${txt}</span>`;
  const ul = arr => `<ul>${arr.map(x => `<li>${x}</li>`).join('')}</ul>`;

  function report(d) {
    const C = d.candles, cl = C.map(x => x.c), vols = C.map(x => x.v), price = cl.at(-1), prev = cl.at(-2) || price;
    const chg = pct(price, prev), ma5 = avg(cl, 5), ma20 = avg(cl, 20), ma60 = avg(cl, 60), ma120 = avg(cl, 120);
    const L = levels(C), res = L.res, sup = L.sup;
    const boxTop = res[0] ? res[0].p : null, boxBot = sup[0] ? sup[0].p : null;
    const hi = Math.max(...cl.slice(-250)), lo = Math.min(...cl.slice(-250)), pos52 = (price - lo) / ((hi - lo) || 1) * 100;
    const r = rsi14(cl), v20 = avg(vols, 20), volRatio = v20 ? vols.at(-1) / v20 : 1;
    const inv = d.investors || [], f5 = flows(inv, 5), f20 = flows(inv, 20), st = suStreak(inv);
    const up20 = ma20 && ma60 && ma20 >= ma60, aboveMa20 = ma20 && price >= ma20;
    const e12 = ema(cl, 12), e26 = ema(cl, 26), macd = cl.map((_, i) => e12[i] - e26[i]), sig = ema(macd, 9);
    const macdGolden = macd.at(-1) >= sig.at(-1), dis = ma20 ? price / ma20 * 100 : null;
    const rets = []; for (let i = Math.max(1, cl.length - 20); i < cl.length; i++) rets.push(Math.abs(cl[i] / cl[i - 1] - 1));
    const volat = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length * 100 : 0;
    const rsiState = r == null ? '-' : r >= 70 ? '과매수' : r <= 30 ? '과매도' : '중립';

    // 강세·약세 요인
    const why = { bull: [], bear: [] };
    up20 ? why.bull.push('이동평균 정배열(20>60일선)') : why.bear.push('이동평균 역배열(20<60일선)');
    aboveMa20 ? why.bull.push('현재가가 20일선 위') : why.bear.push('현재가가 20일선 아래');
    (f5.f + f5.i) > 0 ? why.bull.push('최근 5일 수급 순매수') : (f5.f + f5.i) < 0 ? why.bear.push('최근 5일 수급 순매도') : 0;
    (f20.f + f20.i) > 0 ? why.bull.push('최근 20일 수급 순매수') : (f20.f + f20.i) < 0 ? why.bear.push('최근 20일 수급 순매도') : 0;
    macdGolden ? why.bull.push('MACD 골든(단기 모멘텀 개선)') : why.bear.push('MACD 데드(단기 모멘텀 약화)');
    if (r != null && r >= 70) why.bear.push('RSI 과매수(단기 과열)'); if (r != null && r <= 30) why.bull.push('RSI 과매도(낙폭과대)');
    if (pos52 >= 75) why.bull.push('52주 상단부(가격 강세)'); if (pos52 <= 25) why.bear.push('52주 하단부(가격 약세)');
    const bull = why.bull.length, bear = why.bear.length;
    const lean = bull >= bear + 2 ? '강세' : bear >= bull + 2 ? '약세' : '중립';
    const leanCls = lean === '강세' ? 'good' : lean === '약세' ? 'bad' : 'warn';

    const posPhrase = (boxTop && boxBot && price <= boxTop && price >= boxBot) ? `박스권(${won(boxBot)}~${won(boxTop)}원) 안` : (boxTop && price > boxTop) ? `가까운 저항 위` : (boxBot && price < boxBot) ? `가까운 지지 아래` : '최근 등락 구간';
    const volPhrase = volRatio >= 1.5 ? '거래가 크게 실린 상태' : volRatio <= 0.7 ? '관망세가 짙은 상태' : '평소와 비슷한 수준';
    const suPhrase = (f5.f >= 0 && f5.i >= 0) ? '외국인·기관이 동반 순매수' : (f5.f < 0 && f5.i < 0) ? '외국인·기관이 동반 순매도' : '외국인·기관 수급이 엇갈리는';

    // 애널리스트 코멘트(흐르는 문장)
    const comment = [
      `<b>${esc(d.name)}</b>은(는) 지금 20일 평균선 ${ma20 ? won(ma20) + '원' : '-'}·60일 평균선 ${ma60 ? won(ma60) + '원' : '-'}이 만든 <b>${up20 ? '정배열(짧은 평균이 위 → 상승 흐름)' : '역배열(짧은 평균이 아래 → 약세 흐름)'}</b> 속에서 <b>${posPhrase}</b>에 있습니다.`,
      `수급(외국인·기관이 사고파는 흐름)은 최근 5일 ${suPhrase} 모습이며${st.n > 1 ? ` (합산 기준 ${st.n}일 연속 ${st.dir > 0 ? '순매수' : '순매도'})` : ''}, 거래량은 평소(20일 평균)의 <b>${volRatio.toFixed(1)}배</b>로 ${volPhrase}입니다.`,
      `흐름의 힘을 보면, 단기·장기 평균의 힘 차이(MACD)는 <b>${macdGolden ? '좋아지는 쪽' : '약해지는 쪽'}</b>, 과열·침체 정도(RSI)는 <b>${r != null ? Math.round(r) : '-'}</b>로 <b>${rsiState}</b>이고, 현재가는 20일 평균 대비 <b>${dis ? sgn(dis - 100) : '-'}</b> 수준, 최근 1년 가격 범위에서는 <b>${Math.round(pos52)}% 지점</b>에 있습니다.`,
      `쉽게 말하면, ${boxTop ? `저항선 <b>${won(boxTop)}원</b>을 넘어서는지` : '최근 고점을 다시 넘는지'}와 ${boxBot ? `지지선 <b>${won(boxBot)}원</b>을 지키는지` : '최근 저점을 지키는지'}가 앞으로 방향을 가르는 <b>중요한 갈림길</b>이에요(한쪽을 확실히 넘으면 그쪽으로 분위기가 실린다고 보기도 해요).`,
      `정리하면 지금 데이터는 <b>${lean}</b> 쪽에 가깝습니다(강세 요인 ${bull}개 · 약세 요인 ${bear}개). 다만 이는 과거 기록으로 본 참고일 뿐, 앞으로의 가격을 보장하지는 않아요.`
    ].join(' ');

    // 섹션들
    const tech = [
      `추세 <small>(평균선 줄세우기)</small>: 20일 ${ma20 ? won(ma20) : '-'} / 60일 ${ma60 ? won(ma60) : '-'} / 120일 ${ma120 ? won(ma120) : '-'}원 → ${up20 ? pill('정배열', 'good') : pill('역배열', 'bad')} <small>(짧은 평균이 긴 평균 ${up20 ? '위=상승 신호' : '아래=약세 신호'})</small>`,
      `힘(모멘텀): MACD ${macdGolden ? pill('개선', 'good') : pill('약화', 'bad')} <small>(단기·장기 평균 힘 차이)</small> · RSI <b>${r != null ? Math.round(r) : '-'}</b> ${r == null ? '' : r >= 70 ? pill('과매수', 'bad') : r <= 30 ? pill('과매도', 'good') : pill('중립', 'warn')} <small>(과열·침체 정도)</small>`,
      `이격도 <small>(현재가가 20일 평균에서 떨어진 정도)</small>: <b>${dis ? dis.toFixed(1) : '-'}%</b> ${dis && dis >= 110 ? pill('과열권', 'bad') : dis && dis <= 92 ? pill('바닥권', 'good') : pill('정상', 'warn')}`,
      `변동성 <small>(하루 평균 등락폭)</small>: <b>${volat.toFixed(1)}%</b> · 1년 중 가격 위치 <b>${Math.round(pos52)}%</b> <small>(고점 ${won(hi)} / 저점 ${won(lo)})</small>`,
      `지지·저항 <small>(과거에 자주 멈췄던 가격대)</small>: 저항 ${res[0] ? `<b style="color:var(--down)">${won(res[0].p)}원</b> (${sgn(pct(res[0].p, price))})` : '없음'} · 지지 ${sup[0] ? `<b style="color:var(--up)">${won(sup[0].p)}원</b> (${sgn(pct(sup[0].p, price))})` : '없음'}`
    ];
    const lastF = inv.at(-1);
    const supply = [
      `외국인: 5일 <b class="${f5.f >= 0 ? 'up' : 'down'}">${shares(f5.f)}</b> · 20일 <b class="${f20.f >= 0 ? 'up' : 'down'}">${shares(f20.f)}</b>`,
      `기관: 5일 <b class="${f5.i >= 0 ? 'up' : 'down'}">${shares(f5.i)}</b> · 20일 <b class="${f20.i >= 0 ? 'up' : 'down'}">${shares(f20.i)}</b>`,
      `합산 수급: ${st.n > 1 ? `<b>${st.n}일 연속 ${st.dir > 0 ? '순매수' : '순매도'}</b>` : '연속성 약함'} → ${(f20.f + f20.i) >= 0 ? pill('20일 순매수 우세', 'good') : pill('20일 순매도 우세', 'bad')}`,
      lastF ? `직전 거래일 개인: <b class="${(lastF.individual || 0) >= 0 ? 'up' : 'down'}">${shares(lastF.individual || 0)}</b> <small>(개인과 외국인·기관은 보통 반대 방향)</small>` : ''
    ].filter(Boolean);
    const stop = boxBot ? boxBot * 0.975 : price * 0.93;
    const scen = [
      `<b class="up">상승</b> — ${boxTop ? `저항 ${won(boxTop)}원을 거래량 동반 돌파 시` : '최근 고점 회복 시'} 다음 저항/추가 상승 여지로 보기도 함.`,
      `<b>횡보</b> — ${boxTop && boxBot ? `${won(boxBot)}~${won(boxTop)}원 박스권 내` : '뚜렷한 방향 없이'} 등락 가능성.`,
      `<b class="down">하락</b> — ${boxBot ? `지지 ${won(boxBot)}원 이탈 시` : '최근 저점 이탈 시'} 약세 전환으로 보는 시각 우세, 참고 ${won(stop)}원 부근까지 열어두기도 함.`,
      `체크포인트: ①${boxTop ? won(boxTop) + '원 돌파' : '고점 회복'} ②${boxBot ? won(boxBot) + '원 지지' : '저점 방어'} ③수급 전환 ④실적·배당·공시 일정.`
    ];

    $('diag-report').hidden = false;
    $('diag-report').innerHTML = `
      <div class="panel-card diag-head">
        <div class="diag-top">
          <div><div class="diag-title">${esc(d.name)} <small>${esc(d.code || current)} · 일봉 · 오늘 기준</small></div>
            <div class="diag-price">${won(price)}원 <b class="${chg >= 0 ? 'up' : 'down'}">${sgn(chg)}</b></div></div>
          <div class="diag-spark">${spark(cl.slice(-60))}<small>최근 60일</small></div>
        </div>
        <div class="diag-verdict ${leanCls}"><b>자동 신호 요약: ${lean}</b> <span>· 강세 요인 ${bull} · 약세 요인 ${bear}</span><small class="diag-dis">※ 지표로 자동 계산한 참고 신호일 뿐, 매수·매도 추천이 아니며 최종 투자 판단과 책임은 본인에게 있습니다.</small></div>
      </div>
      <div class="panel-card diag-comment"><h3>🧑‍💼 애널리스트 코멘트</h3><p>${comment}</p></div>
      <div class="diag-grid">
        <div class="panel-card diag-sec"><h3>📈 기술적 분석</h3>${ul(tech)}</div>
        <div class="panel-card diag-sec"><h3>💰 수급 분석</h3>${ul(supply)}</div>
        <div class="panel-card diag-sec diag-sec-split"><h3>⚖️ 강점 vs 리스크</h3>
          <div class="diag-sr"><div><b class="up">강점</b>${ul(why.bull.length ? why.bull : ['뚜렷한 강점 신호 없음'])}</div><div><b class="down">리스크</b>${ul(why.bear.length ? why.bear : ['뚜렷한 리스크 신호 없음'])}</div></div></div>
        <div class="panel-card diag-sec"><h3>🧭 방향 시나리오 <small>(조건부·예측 아님)</small></h3>${ul(scen)}</div>
      </div>
      <p class="diag-foot">⚠️ 이 진단은 공개 자료를 규칙으로 정리한 <b>참고 리포트</b>이고 앞으로의 가격을 맞히는 예측이 아니에요. 지표·시나리오는 "이러면 이렇게 보기도 한다"는 설명일 뿐, 매수·매도 권유가 아니며 <b>최종 판단과 책임은 본인</b>에게 있어요.</p>`;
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
