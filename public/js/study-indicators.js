// 공부방 · 기술적 지표 해설: 계산식·기본 설정·해석 표·흔한 오해·함께 볼 지표 + 고른 종목의 실제 값과 차트
// 정보·교육용. 지표 값은 지난 가격으로 계산한 사실이며 매수·매도 신호가 아님.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f0 = v => v == null || !isFinite(v) ? '—' : Math.round(v).toLocaleString('ko-KR');
  const f1 = v => v == null || !isFinite(v) ? '—' : v.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f2 = v => v == null || !isFinite(v) ? '—' : v.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const eok = v => { if (v == null || !isFinite(v)) return '—'; const a = Math.abs(Math.round(v)), sgn = v < 0 ? '−' : v > 0 ? '+' : ''; return sgn + (a >= 10000 ? `${Math.floor(a / 10000)}조 ${(a % 10000).toLocaleString('ko-KR')}억` : `${a.toLocaleString('ko-KR')}억`); };
  const sg = v => (v > 0 ? '+' : '') + f1(v) + '%';
  const tone = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
  const md = t => `${+t.slice(5, 7)}/${+t.slice(8, 10)}`;
  const last = a => a[a.length - 1];

  // ---------- 계산 ----------
  const sma = (a, n) => a.map((_, i) => { if (i < n - 1) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) s += a[k]; return s / n; });
  const ema = (a, n) => { const k = 2 / (n + 1), out = Array(a.length).fill(null); let prev = null;
    for (let i = 0; i < a.length; i++) { if (a[i] == null) continue; if (prev == null) { const st = a.slice(i, i + n); if (st.length < n || st.some(x => x == null)) continue; prev = st.reduce((s, x) => s + x, 0) / n; out[i + n - 1] = prev; i += n - 1; continue; } prev = a[i] * k + prev * (1 - k); out[i] = prev; } return out; };
  const wilder = (a, n) => { const out = Array(a.length).fill(null); let prev = null;
    for (let i = 0; i < a.length; i++) { if (i < n) continue; if (prev == null) { prev = a.slice(1, n + 1).reduce((s, x) => s + x, 0) / n; out[n] = prev; continue; } prev = (prev * (n - 1) + a[i]) / n; out[i] = prev; } return out; };
  const std = (a, n, m) => a.map((_, i) => { if (i < n - 1 || m[i] == null) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) s += (a[k] - m[i]) ** 2; return Math.sqrt(s / n); });

  function compute(d) {
    const K = d.candles, C = K.map(x => x.c), H = K.map(x => x.h), L = K.map(x => x.l), V = K.map(x => x.v), n = K.length;
    const ma = { 5: sma(C, 5), 20: sma(C, 20), 60: sma(C, 60), 120: sma(C, 120) };
    const diff = C.map((c, i) => i ? c - C[i - 1] : 0);
    const ag = wilder(diff.map(x => Math.max(x, 0)), 14), al = wilder(diff.map(x => Math.max(-x, 0)), 14);
    const rsi = ag.map((g, i) => g == null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + g / al[i]));
    const e12 = ema(C, 12), e26 = ema(C, 26), macd = C.map((_, i) => e12[i] != null && e26[i] != null ? e12[i] - e26[i] : null);
    const sig = ema(macd, 9), hist = macd.map((m, i) => m != null && sig[i] != null ? m - sig[i] : null);
    const mid = ma[20], sd = std(C, 20, mid), up = mid.map((m, i) => m == null ? null : m + 2 * sd[i]), lo = mid.map((m, i) => m == null ? null : m - 2 * sd[i]);
    const pb = C.map((c, i) => up[i] == null || up[i] === lo[i] ? null : (c - lo[i]) / (up[i] - lo[i]));
    const bw = mid.map((m, i) => m == null ? null : (up[i] - lo[i]) / m * 100);
    const fk = C.map((c, i) => { if (i < 13) return null; const hh = Math.max(...H.slice(i - 13, i + 1)), ll = Math.min(...L.slice(i - 13, i + 1)); return hh === ll ? 50 : (c - ll) / (hh - ll) * 100; });
    const sk = sma(fk.map(x => x ?? 0), 3).map((x, i) => i < 15 ? null : x), sdd = sma(sk.map(x => x ?? 0), 3).map((x, i) => i < 17 ? null : x);
    const tr = C.map((c, i) => i ? Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1])) : H[i] - L[i]);
    const atr = wilder(tr, 14), atrp = atr.map((a, i) => a == null ? null : a / C[i] * 100);
    let o = 0; const obv = C.map((c, i) => (o += i ? (c > C[i - 1] ? V[i] : c < C[i - 1] ? -V[i] : 0) : 0));
    const vma = sma(V, 20), gap = C.map((c, i) => ma[20][i] ? c / ma[20][i] * 100 : null);
    // 크로스(20/60)
    const crosses = []; for (let i = 61; i < n; i++) { const a = ma[20][i] - ma[60][i], b = ma[20][i - 1] - ma[60][i - 1]; if (a > 0 && b <= 0) crosses.push({ i, kind: 'golden' }); if (a < 0 && b >= 0) crosses.push({ i, kind: 'dead' }); }
    // 지지·저항: 최근 120일 고점·저점(앞뒤 5일 중 극값)을 ±2% 안에서 묶고 2번 이상 닿은 가격대
    const from = Math.max(0, n - 120), piv = [];
    for (let i = from + 5; i < n - 5; i++) { const wh = H.slice(i - 5, i + 6), wl = L.slice(i - 5, i + 6); if (H[i] === Math.max(...wh)) piv.push(H[i]); if (L[i] === Math.min(...wl)) piv.push(L[i]); }
    piv.sort((a, b) => a - b); const zones = [];
    for (const p of piv) { const z = zones.find(z => Math.abs(p / z.p - 1) <= 0.02); if (z) { z.p = (z.p * z.n + p) / (z.n + 1); z.n++; } else zones.push({ p, n: 1 }); }
    const cl = last(C), lv = zones.filter(z => z.n >= 2);
    const res = lv.filter(z => z.p > cl * 1.005).sort((a, b) => a.p - b.p).slice(0, 2), sup = lv.filter(z => z.p < cl * 0.995).sort((a, b) => b.p - a.p).slice(0, 2);
    const w = K.slice(-250), hi52 = Math.max(...w.map(x => x.h)), lo52 = Math.min(...w.map(x => x.l));
    const inv = (d.investors || []).slice(-20), closeOf = new Map(K.map(x => [x.t, x.c]));
    const sum = k => inv.reduce((s, x) => s + (x[k] || 0), 0), amt = k => inv.reduce((s, x) => s + (x[k] || 0) * (closeOf.get(x.t) || cl), 0) / 1e8;
    const streak = k => { let s = 0; const a = d.investors || []; for (let i = a.length - 1; i >= 0; i--) { const v = a[i][k] || 0; if (!s) { if (!v) break; s = Math.sign(v); continue; } if (Math.sign(v) !== Math.sign(s)) break; s += Math.sign(v); } return s; };
    return { K, C, H, L, V, n, ma, rsi, macd, sig, hist, mid, up, lo, pb, bw, sk, sd: sdd, atr, atrp, obv, vma, gap, crosses, res, sup, hi52, lo52,
      inv: d.investors || [], flow: { f: sum('foreign'), i: sum('institution'), p: sum('individual'), fa: amt('foreign'), ia: amt('institution'), pa: amt('individual'), fs: streak('foreign'), is: streak('institution') } };
  }

  // ---------- 작은 차트 (SVG, 글자 없이 선·막대만. 설명은 아래 범례로) ----------
  const COL = { up: '#E5323B', down: '#2E6FE0', ma5: '#F59E0B', ma20: '#10B981', ma60: '#8B5CF6', ma120: '#64748B', a: '#0EA5E9', b: '#F97316', band: 'rgba(16,185,129,.12)' };
  function plot(I, o) {
    const W = 640, Hh = o.h || 200, N = Math.min(o.days || 100, I.n), s = I.n - N, P = 6;
    const vals = [];
    for (const l of o.lines || []) for (let i = s; i < I.n; i++) if (l.d[i] != null) vals.push(l.d[i]);
    for (const b of o.bars || []) for (let i = s; i < I.n; i++) if (b.d[i] != null) vals.push(b.d[i], 0);
    if (o.candles) for (let i = s; i < I.n; i++) vals.push(I.H[i], I.L[i]);
    for (const h of o.hlines || []) vals.push(h.y);
    let mn = o.min ?? Math.min(...vals), mx = o.max ?? Math.max(...vals); if (mx === mn) mx = mn + 1; const pad = (mx - mn) * 0.06; if (o.min == null) mn -= pad; if (o.max == null) mx += pad;
    const x = i => P + (i - s + 0.5) * (W - 2 * P) / N, y = v => P + (1 - (v - mn) / (mx - mn)) * (Hh - 2 * P), bw = Math.max(1.5, (W - 2 * P) / N * 0.62);
    let g = `<rect x="0" y="0" width="${W}" height="${Hh}" fill="none"/>`;
    for (const t of [0.25, 0.5, 0.75]) g += `<line x1="${P}" x2="${W - P}" y1="${P + t * (Hh - 2 * P)}" y2="${P + t * (Hh - 2 * P)}" style="stroke:var(--line)" stroke-width="1"/>`;
    if (o.band) { let top = '', bot = ''; for (let i = s; i < I.n; i++) if (o.band.u[i] != null) { top += `${x(i).toFixed(1)},${y(o.band.u[i]).toFixed(1)} `; bot = `${x(i).toFixed(1)},${y(o.band.l[i]).toFixed(1)} ` + bot; } g += `<polygon points="${top}${bot}" fill="${COL.band}"/>`; }
    for (const h of o.hlines || []) g += `<line x1="${P}" x2="${W - P}" y1="${y(h.y)}" y2="${y(h.y)}" style="stroke:${h.c || 'var(--muted)'}" stroke-width="${h.w || 1.4}" stroke-dasharray="${h.dash || '5 4'}" opacity="${h.op || 0.9}"/>`;
    const nb = (o.bars || []).length, sub = bw / Math.max(1, nb);
    (o.bars || []).forEach((b, j) => { for (let i = s; i < I.n; i++) { const v = b.d[i]; if (v == null) continue; const c = b.c ? b.c(v, i) : COL.a; g += `<rect x="${(x(i) - bw / 2 + j * sub).toFixed(1)}" y="${Math.min(y(v), y(0)).toFixed(1)}" width="${sub.toFixed(1)}" height="${Math.max(0.8, Math.abs(y(v) - y(0))).toFixed(1)}" fill="${c}" opacity="${b.op || 0.85}"/>`; } });
    if (o.candles) for (let i = s; i < I.n; i++) { const k = I.K[i], c = k.c >= k.o ? COL.up : COL.down; g += `<line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${y(k.h).toFixed(1)}" y2="${y(k.l).toFixed(1)}" stroke="${c}" stroke-width="1"/><rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(Math.max(k.o, k.c)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(y(k.o) - y(k.c))).toFixed(1)}" fill="${c}"/>`; }
    for (const l of o.lines || []) { let p = ''; for (let i = s; i < I.n; i++) if (l.d[i] != null) p += `${p ? 'L' : 'M'}${x(i).toFixed(1)} ${y(l.d[i]).toFixed(1)}`; g += `<path d="${p}" fill="none" style="stroke:${l.c}" stroke-width="${l.w || 2}" ${l.dash ? `stroke-dasharray="${l.dash}"` : ''} stroke-linejoin="round"/>`; }
    for (const m of o.marks || []) if (m.i >= s) g += `<circle cx="${x(m.i)}" cy="${y(m.y)}" r="7" fill="none" stroke="${m.c}" stroke-width="2.5"/><circle cx="${x(m.i)}" cy="${y(m.y)}" r="2.5" fill="${m.c}"/>`;
    const lg = (o.legend || []).map(([c, t, dash]) => `<span><i style="background:${dash ? 'transparent' : c};border-top:${dash ? `2px dashed ${c}` : '0'}"></i>${t}</span>`).join('');
    return `<figure class="gx-fig"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(o.label || '')}">${g}</svg><figcaption>${lg}<span class="gx-range">${md(I.K[s].t)} ~ ${md(I.K[I.n - 1].t)} · ${N}거래일</span></figcaption></figure>`;
  }

  // ---------- 해설 12개 ----------
  const T = (head, rows) => `<div class="gx-table-wrap"><table class="gx-table"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, j) => `<td data-h="${head[j]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const G = [
    { id: 'candle', t: '캔들(봉) 구조와 읽는 법', en: 'Candlestick', free: true,
      one: '하루 동안의 <b>시가·고가·저가·종가</b> 네 가격을 한 개의 막대로 압축한 것입니다. 몸통은 시가와 종가 사이, 꼬리는 장중 최고·최저까지의 범위입니다.',
      f: '몸통 = |종가 − 시가|\n위꼬리 = 고가 − (시가·종가 중 높은 값)\n아래꼬리 = (시가·종가 중 낮은 값) − 저가\n하루 변동폭 = 고가 − 저가',
      set: '국내는 종가가 시가보다 높으면 <b class="up">빨강(양봉)</b>, 낮으면 <b class="down">파랑(음봉)</b>으로 표시합니다. 미국·유럽은 초록/빨강으로 반대인 경우가 많아 해외 차트를 볼 때 헷갈리기 쉽습니다.',
      read: T(['모양', '장중에 있었던 일', '함께 확인할 것'], [
        ['긴 몸통 + 짧은 꼬리', '장 시작부터 끝까지 한 방향 우위로 마감', '거래량이 평소보다 많았는지'],
        ['긴 위꼬리', '장중 고점까지 올랐다가 매도 물량에 밀려 내려옴', '그 가격대가 과거 저항 구간인지'],
        ['긴 아래꼬리', '장중 저점에서 매수가 들어와 회복', '그 가격대가 과거 지지 구간인지'],
        ['도지(몸통 거의 없음)', '시가와 종가가 비슷 — 매수·매도가 팽팽', '앞뒤 봉의 흐름과 위치(고점권/저점권)']]),
      miss: ['봉 하나의 모양만으로 방향을 단정하는 것 — 같은 모양도 위치(고점권/저점권)와 거래량에 따라 의미가 달라집니다.', '갭(전날 종가와 오늘 시가의 차이)을 무시하는 것 — 양봉이어도 전날보다 내려서 끝난 날이 있습니다(갭하락 후 양봉).'],
      pair: '거래량(5번), 지지·저항(4번)',
      live: I => { const k = last(I.K), p = I.K[I.n - 2], rng = k.h - k.l || 1, body = Math.abs(k.c - k.o);
        return `${md(k.t)} 봉: 시가 ${f0(k.o)} · 고가 ${f0(k.h)} · 저가 ${f0(k.l)} · 종가 ${f0(k.c)}원 (${k.c >= k.o ? '<b class="up">양봉</b>' : '<b class="down">음봉</b>'}). 하루 변동폭 중 몸통 ${f1(body / rng * 100)}%, 위꼬리 ${f1((k.h - Math.max(k.o, k.c)) / rng * 100)}%, 아래꼬리 ${f1((Math.min(k.o, k.c) - k.l) / rng * 100)}%. 전날 종가 대비 시가 ${sg((k.o / p.c - 1) * 100)}.`; },
      fig: I => plot(I, { candles: true, days: 40, label: '최근 40거래일 캔들', legend: [[COL.up, '양봉(종가>시가)'], [COL.down, '음봉(종가<시가)']] }) },

    { id: 'ma', t: '이동평균선 (단순·지수)', en: 'Moving Average', free: true,
      one: '최근 N일 종가의 평균을 이어 그린 선입니다. 하루하루의 잡음을 걸러 <b>가격의 평균적인 흐름(추세)</b>을 보여 줍니다. 그 기간에 산 사람들의 대략적인 평균 단가로 해석하기도 합니다.',
      f: '단순이동평균(n일) = (최근 n일 종가의 합) ÷ n\n지수이동평균(n일) = 오늘 종가 × k + 어제 지수이동평균 × (1 − k),  k = 2 ÷ (n + 1)',
      set: '국내 관행: <b>5일</b>(1주) · <b>20일</b>(1개월, "생명선") · <b>60일</b>(1분기, "수급선") · <b>120일</b>(반기, "경기선"). 미국은 50일·200일을 많이 씁니다. 지수이동평균은 최근 가격에 가중치를 더 줘서 단순이동평균보다 빨리 반응합니다(MACD가 지수이동평균을 씁니다).',
      read: T(['상태', '뜻하는 사실', '주의'], [
        ['정배열 (5 > 20 > 60 > 120)', '최근 평균 가격일수록 높다 — 상승 추세 중에 나타나는 배열', '이미 많이 오른 뒤에 완성되는 경우가 많음'],
        ['역배열 (5 < 20 < 60 < 120)', '최근 평균 가격일수록 낮다 — 하락 추세 중에 나타나는 배열', '반등이 나와도 위쪽 이평선 근처에서 매물이 나오기 쉬움'],
        ['이평선이 뒤엉킴', '방향이 뚜렷하지 않은 횡보 구간', '이 구간에서는 교차가 자주 일어나 의미가 약함'],
        ['선의 기울기', '평균 자체가 오르는지 내리는지', '가격이 선 위에 있어도 선이 내려가는 중일 수 있음']]),
      miss: ['이평선을 "반드시 지켜지는 선"으로 보는 것 — 계산상 평균일 뿐 가격을 붙잡는 힘은 없습니다.', '기간을 바꿔 가며 맞는 선을 찾는 것(사후 끼워 맞추기) — 미리 정한 기간을 꾸준히 보는 편이 일관됩니다.'],
      pair: '골든·데드크로스(3번), 이격도(12번)',
      live: I => { const c = last(I.C), m = k => last(I.ma[k]); const ord = m(5) > m(20) && m(20) > m(60) && m(60) > m(120) ? '정배열' : m(5) < m(20) && m(20) < m(60) && m(60) < m(120) ? '역배열' : '혼조(뒤엉킴)';
        return `종가 ${f0(c)}원 · 5일 ${f0(m(5))} (${sg((c / m(5) - 1) * 100)}) · 20일 ${f0(m(20))} (${sg((c / m(20) - 1) * 100)}) · 60일 ${f0(m(60))} (${sg((c / m(60) - 1) * 100)}) · 120일 ${f0(m(120))} (${sg((c / m(120) - 1) * 100)}). 배열 상태: <b>${ord}</b>. 20일선 기울기(5일 전 대비) ${sg((m(20) / I.ma[20][I.n - 6] - 1) * 100)}.`; },
      fig: I => plot(I, { candles: true, days: 120, label: '캔들과 이동평균선', lines: [{ d: I.ma[5], c: COL.ma5, w: 1.5 }, { d: I.ma[20], c: COL.ma20 }, { d: I.ma[60], c: COL.ma60 }, { d: I.ma[120], c: COL.ma120 }], legend: [[COL.ma5, '5일'], [COL.ma20, '20일'], [COL.ma60, '60일'], [COL.ma120, '120일']] }) },

    { id: 'cross', t: '골든크로스·데드크로스', en: 'Golden / Dead Cross', free: true,
      one: '짧은 기간 이동평균선이 긴 기간 선을 <b>아래에서 위로 뚫으면 골든크로스</b>, <b>위에서 아래로 뚫으면 데드크로스</b>라고 부릅니다. 단기 평균 가격과 장기 평균 가격의 위치가 바뀌었다는 사실을 나타냅니다.',
      f: '골든크로스: 어제 (단기선 − 장기선) ≤ 0  이고  오늘 (단기선 − 장기선) > 0\n데드크로스: 어제 (단기선 − 장기선) ≥ 0  이고  오늘 (단기선 − 장기선) < 0',
      set: '이 사이트 차트는 <b>20일선과 60일선</b>의 교차를 표시합니다. 단기 매매자는 5/20일, 미국 언론은 50/200일 교차를 주로 인용합니다. 기간이 길수록 교차가 드물고, 늦게 나타납니다.',
      read: T(['상황', '일반적인 해석', '주의'], [
        ['장기선이 오르는 중에 골든크로스', '추세 방향과 같은 쪽의 교차', '교차 시점엔 이미 저점에서 상당히 오른 상태'],
        ['장기선이 내려가는 중에 골든크로스', '하락 추세 속 단기 반등일 가능성', '다시 데드크로스로 바뀌는 일이 잦음(휩소)'],
        ['두 선 간격이 넓어짐', '단기 흐름이 장기 평균에서 멀어짐', '간격이 지나치게 벌어지면 이격도(12번)도 함께 확인'],
        ['교차가 짧은 기간에 반복', '뚜렷한 추세가 없는 횡보장', '이 구간의 교차는 참고 가치가 낮음']]),
      miss: ['교차를 "그날 사거나 팔 신호"로 받아들이는 것 — 평균끼리의 위치 변화라서 본질적으로 늦게 나타납니다.', '교차 이후의 성과만 기억하는 것 — 실패한 교차(곧 반대 교차)도 흔합니다.'],
      pair: '이동평균선(2번), MACD(8번)',
      live: I => { const c = I.crosses.at(-1), gap = (last(I.ma[20]) / last(I.ma[60]) - 1) * 100;
        const cnt = I.crosses.filter(x => x.i >= I.n - 250).length;
        return c ? `가장 최근 교차: <b class="${c.kind === 'golden' ? 'up' : 'down'}">${md(I.K[c.i].t)} ${c.kind === 'golden' ? '골든크로스' : '데드크로스'}</b> (그날 종가 ${f0(I.C[c.i])}원 → 지금 ${f0(last(I.C))}원, ${sg((last(I.C) / I.C[c.i] - 1) * 100)}). 지금 20일선은 60일선보다 ${sg(gap)} ${gap >= 0 ? '위' : '아래'}에 있습니다. 최근 1년 교차 횟수 ${cnt}번.` : `자료 기간 안에 20일·60일선 교차가 없었습니다. 지금 20일선은 60일선 대비 ${sg(gap)}.`; },
      fig: I => plot(I, { days: 200, label: '20일선과 60일선의 교차', lines: [{ d: I.C, c: 'var(--muted)', w: 1.2 }, { d: I.ma[20], c: COL.ma20, w: 2.2 }, { d: I.ma[60], c: COL.ma60, w: 2.2 }], marks: I.crosses.map(x => ({ i: x.i, y: I.ma[20][x.i], c: x.kind === 'golden' ? COL.up : COL.down })), legend: [['#94A3B8', '종가'], [COL.ma20, '20일선'], [COL.ma60, '60일선'], [COL.up, '○ 골든'], [COL.down, '○ 데드']] }) },

    { id: 'sr', t: '지지·저항 구간', en: 'Support / Resistance', free: true,
      one: '과거에 가격이 <b>여러 번 멈추거나 방향을 바꾼 가격대</b>입니다. 현재가 아래쪽을 지지, 위쪽을 저항이라고 부릅니다. 많은 참여자가 그 가격을 기억하고 있어 다시 거래가 몰리기 쉬운 구간이라는 관찰에서 나온 개념입니다.',
      f: '이 사이트의 계산 방식\n① 최근 120거래일에서 앞뒤 5일 중 가장 높은 고가(고점)·가장 낮은 저가(저점)를 찾음\n② 서로 ±2% 안에 있는 고점·저점을 한 가격대로 묶음\n③ 2번 이상 닿은 가격대만 남기고, 현재가 위·아래로 가까운 2개씩 표시',
      set: '선이 아니라 <b>구간</b>으로 보는 것이 정확합니다(±1~2%). 52주 최고·최저가, 10만 원·100만 원 같은 <b>어림수</b>, 대량 거래가 있었던 가격대도 비슷한 역할을 한다고 알려져 있습니다.',
      read: T(['현상', '설명', '주의'], [
        ['역할 전환', '돌파된 저항 구간이 이후 지지 구간으로 바뀌는 경우가 관찰됨', '반대로 깨진 지지 구간은 저항이 되기 쉬움'],
        ['여러 번 닿을수록', '그 가격대를 기억하는 참여자가 많다는 뜻', '닿는 횟수가 많을수록 결국 뚫리는 경우도 있음'],
        ['돌파 시 거래량', '평소보다 거래량이 많으면 참여가 넓었다는 사실', '장중에 뚫었다가 종가로 되돌아오는 경우가 많음'],
        ['간격', '현재가와 가장 가까운 구간까지의 거리(%)', '변동성(11번 ATR)과 비교하면 거리 감각이 생김']]),
      miss: ['지지선을 "바닥 보장"으로 여기는 것 — 실적·뉴스 같은 새로운 정보가 나오면 쉽게 무시됩니다.', '선을 너무 많이 그리는 것 — 모든 가격이 지지·저항이 되어 의미가 사라집니다.'],
      pair: '캔들(1번), 거래량(5번), ATR(11번)',
      live: I => { const c = last(I.C), r = I.res[0], s = I.sup[0];
        return `종가 ${f0(c)}원 기준 · 가장 가까운 저항 구간 ${r ? `<b class="up">${f0(r.p)}원</b> (현재가 대비 ${sg((r.p / c - 1) * 100)}, ${r.n}번 닿음)` : '없음(최근 120일 고점권)'} · 가장 가까운 지지 구간 ${s ? `<b class="down">${f0(s.p)}원</b> (${sg((s.p / c - 1) * 100)}, ${s.n}번 닿음)` : '없음(최근 120일 저점권)'}. 52주 최고 ${f0(I.hi52)}원 · 최저 ${f0(I.lo52)}원.`; },
      fig: I => plot(I, { candles: true, days: 120, label: '지지·저항 구간', hlines: [...I.res.map(z => ({ y: z.p, c: COL.up, w: 2 })), ...I.sup.map(z => ({ y: z.p, c: COL.down, w: 2 }))], legend: [[COL.up, '저항 구간', 1], [COL.down, '지지 구간', 1]] }) },

    { id: 'vol', t: '거래량·거래대금·OBV', en: 'Volume / OBV',
      one: '거래량은 그날 사고팔린 주식 수, 거래대금은 그 금액입니다. 가격이 "얼마나"를 보여 준다면 거래량은 <b>"얼마나 많은 참여 속에서"</b>를 보여 줍니다. OBV는 거래량을 가격 방향에 따라 더하고 빼서 누적한 값입니다.',
      f: '거래량 배율 = 오늘 거래량 ÷ 최근 20일 평균 거래량\n거래대금 ≈ 종가 × 거래량\nOBV(오늘) = OBV(어제) + 거래량   (종가 상승일)\n           = OBV(어제) − 거래량   (종가 하락일)',
      set: '종목마다 평소 거래량이 크게 달라서, 절대량보다 <b>자기 평균 대비 배율</b>로 보는 것이 일반적입니다. 2배 이상이면 "평소보다 크게 늘었다"고 표현하는 경우가 많습니다. 대형주는 거래대금(원)으로 비교하는 편이 직관적입니다.',
      read: T(['가격 / 거래량', '일반적인 해석', '주의'], [
        ['상승 + 거래량 증가', '오르는 과정에 참여가 넓어짐', '단기 급등 후 거래량 폭증은 손바뀜이 컸다는 뜻이기도 함'],
        ['상승 + 거래량 감소', '오르지만 참여는 줄어듦', '그 자체로 하락을 뜻하진 않음'],
        ['하락 + 거래량 증가', '매도 참여가 넓어짐', '바닥권의 대량 거래는 손바뀜으로 해석되기도 함'],
        ['가격은 신고가, OBV는 아님', '다이버전스 — 가격과 누적 거래 흐름이 어긋남', '다이버전스는 길게 지속될 수 있음']]),
      miss: ['배당락·권리락·액면분할 날의 거래량을 그대로 비교하는 것.', '지수 편입·블록딜·옵션 만기일처럼 일회성 이유로 늘어난 거래량을 추세로 해석하는 것.'],
      pair: '캔들(1번), 지지·저항(4번), 수급(6번)',
      live: I => { const v = last(I.V), m = last(I.vma), ob = I.obv, d20 = last(ob) - ob[I.n - 21];
        return `오늘 거래량 ${f0(v)}주 · 20일 평균 ${f0(m)}주 → <b>${f2(v / m)}배</b>. 추정 거래대금 약 ${eok(v * last(I.C) / 1e8).replace(/^\+/, '')} 원. OBV는 20거래일 전보다 ${d20 >= 0 ? '<b class="up">증가</b>' : '<b class="down">감소</b>'} (같은 기간 종가 ${sg((last(I.C) / I.C[I.n - 21] - 1) * 100)}).`; },
      fig: I => { const vm = I.vma; return plot(I, { days: 80, h: 160, label: '거래량과 20일 평균', bars: [{ d: I.V, c: (v, i) => I.C[i] >= (I.C[i - 1] ?? I.C[i]) ? COL.up : COL.down, op: 0.6 }], lines: [{ d: vm, c: 'var(--ink)', w: 1.8 }], min: 0, legend: [[COL.up, '상승일 거래량'], [COL.down, '하락일 거래량'], ['#334155', '20일 평균']] }); } },

    { id: 'flow', t: '투자자별 매매(수급) 읽는 법', en: 'Investor Flow',
      one: '거래소는 매일 장이 끝나면 <b>외국인·기관·개인</b>이 각각 산 수량과 판 수량의 차이(순매수)를 공개합니다. 누가 사고 팔았는지에 대한 사실 기록이지, 이유나 앞으로의 방향을 말해 주지는 않습니다.',
      f: '순매수 = 매수 수량 − 매도 수량  (음수면 순매도)\n누적 순매수(20일) = 최근 20거래일 순매수의 합\n추정 순매수 금액 ≈ Σ(그날 순매수 수량 × 그날 종가)\n추정 평단 = 순매수한 날의 (그날 평균가 × 순매수 수량)을 차례로 평균\n           (순매도한 날은 수량만 빼고, 수량이 0이 되면 다시 시작)\n그날 평균가 = (고가 + 저가 + 종가) ÷ 3\n※ 세 주체(외국인+기관+개인 등)의 순매수 합은 대략 0',
      set: '<b>기관</b>은 금융투자(증권사 자기매매·파생상품 헤지 등), 투신(펀드), 연기금, 보험, 사모, 은행 등으로 나뉘며 성격이 다릅니다. 금융투자는 프로그램·차익 거래 비중이 커서 단기적인 경우가 많고, 연기금은 장기 자금으로 분류됩니다. <b>외국인</b>은 지수를 따라가는 패시브 자금과 환율의 영향을 크게 받습니다. 장중 수치는 잠정치라 마감 후 확정치와 다를 수 있습니다.',
      read: T(['관찰', '알 수 있는 사실', '주의'], [
        ['외국인·기관 동시 순매수', '두 주체가 같은 방향 — 개인은 반대로 순매도', '누군가 사면 누군가는 판 것: 합은 0'],
        ['연속 순매수 일수', '같은 방향 매매가 이어진 기간', '연속성이 끊기는 날의 규모도 함께 볼 것'],
        ['누적 순매수 vs 주가', '돈의 흐름과 가격 흐름이 같은지', '대형주는 지수 리밸런싱·선물 만기 영향이 큼'],
        ['수량 vs 금액', '주가가 다른 종목끼리는 금액으로 비교', '이 사이트의 금액은 종가로 곱한 추정치'],
        ['추정 평단 vs 현재가', '이 기간 순매수분이 대략 어느 가격대에서 쌓였는지', '실제 매입 단가가 아님 — 기간 이전 보유분·실제 체결가·공매도 미반영'],
        ['연속 순매도 시작일', '같은 방향으로 팔기 시작한 날', '차익 실현·지수 비중 조정 등 이유는 공개되지 않음']]),
      miss: ['"주가가 외국인 평단까지 내려오면 외국인이 받쳐 준다"는 믿음 — 추정 평단은 계산상의 숫자일 뿐, 누구도 그 가격을 지킬 의무가 없습니다.', '"외국인이 사면 오른다"는 단정 — 외국인도 손실을 보며, 순매수 자체가 원인이 아니라 결과일 수 있습니다.', '하루 수치에 과민 반응 — 블록딜·지수 변경 같은 일회성 거래가 섞여 있습니다.'],
      pair: '거래량(5번), 이동평균선(2번)',
      live: I => { const F = I.flow, st = (s, who) => s ? `${who} ${Math.abs(s)}일 연속 ${s > 0 ? '<b class="up">순매수</b>' : '<b class="down">순매도</b>'}` : `${who} 최근일 매매 없음`;
        return `최근 20거래일 누적 — 외국인 <b class="${tone(F.f)}">${F.f > 0 ? '+' : ''}${f0(F.f)}주</b> (약 ${eok(F.fa)} 원) · 기관 <b class="${tone(F.i)}">${F.i > 0 ? '+' : ''}${f0(F.i)}주</b> (약 ${eok(F.ia)} 원) · 개인 <b class="${tone(F.p)}">${F.p > 0 ? '+' : ''}${f0(F.p)}주</b>. ${st(F.fs, '외국인')}, ${st(F.is, '기관')}.${(() => { const D = { candles: I.K, investors: I.inv }, a = k => window.InvCost?.avg(D, k), fa = a('foreign'), ia = a('institution'), t = (x, who) => x?.cost ? `${who} 약 <b>${f0(x.cost)}원</b>` : `${who} 계산 불가(기간 중 순매도가 더 많음)`;
          return window.InvCost ? ` 추정 평단(최근 약 ${I.inv.length}거래일 자료) — ${t(fa, '외국인')} · ${t(ia, '기관')}. 실제 매입 단가가 아닌 추정치입니다.` : ''; })()}`; },
      fig: I => { const map = new Map(I.inv.map(x => [x.t, x])), fo = I.K.map(k => map.get(k.t)?.foreign ?? null), ins = I.K.map(k => map.get(k.t)?.institution ?? null);
        return plot(I, { days: 60, h: 170, label: '외국인·기관 일별 순매수', bars: [{ d: fo, c: () => COL.a, op: 0.75 }, { d: ins, c: () => COL.b, op: 0.6 }], hlines: [{ y: 0, c: 'var(--muted)', dash: '0', w: 1 }], legend: [[COL.a, '외국인 순매수(주)'], [COL.b, '기관 순매수(주)']] }); } },

    { id: 'rsi', t: 'RSI (상대강도지수)', en: 'Relative Strength Index',
      one: '일정 기간 동안 <b>오른 날의 상승폭과 내린 날의 하락폭을 비교</b>해 0~100으로 나타낸 지표입니다. 1978년 J. 웰스 와일더가 고안했습니다. 값이 높을수록 최근 상승폭이 하락폭보다 컸다는 뜻입니다.',
      f: 'RS = 평균 상승폭(14일) ÷ 평균 하락폭(14일)\nRSI = 100 − 100 ÷ (1 + RS)\n평균은 와일더 평활: 오늘 평균 = (어제 평균 × 13 + 오늘 값) ÷ 14',
      set: '기본 기간 <b>14일</b>. 관행적으로 <b>70 이상을 과매수 구간, 30 이하를 과매도 구간</b>이라 부르고, 50을 상승·하락 우위의 기준선으로 봅니다. 기간을 짧게 하면 더 민감해지고 극단값이 자주 나옵니다.',
      read: T(['상태', '뜻하는 사실', '주의'], [
        ['70 이상', '최근 14일 상승폭이 하락폭보다 압도적으로 큼', '강한 상승 추세에서는 70 이상이 오래 유지됨 — "곧 하락"이 아님'],
        ['30 이하', '최근 하락폭이 상승폭보다 압도적으로 큼', '급락장에서는 30 아래에 오래 머물 수 있음'],
        ['50선 위/아래', '상승폭 우위 / 하락폭 우위', '횡보장에서는 50 근처를 오르내림'],
        ['다이버전스', '가격은 새 고점인데 RSI 고점은 낮아짐(또는 반대)', '추세 약화를 의미할 수 있으나 시점은 알 수 없음']]),
      miss: ['"70 넘으면 판다, 30 밑이면 산다"를 기계적으로 적용하는 것 — 추세장에서 크게 어긋납니다.', '분봉·일봉·주봉 RSI를 섞어 보는 것 — 기간 단위가 다르면 같은 숫자도 의미가 다릅니다.'],
      pair: '이동평균선(2번), 스토캐스틱(10번)',
      live: I => { const r = last(I.rsi), w = I.rsi.slice(-60).filter(x => x != null), z = r >= 70 ? '70 이상(과매수 구간이라 부르는 영역)' : r <= 30 ? '30 이하(과매도 구간이라 부르는 영역)' : r >= 50 ? '50~70 (상승폭 우위)' : '30~50 (하락폭 우위)';
        return `RSI(14) = <b>${f1(r)}</b> → ${z}. 최근 60거래일 RSI 범위 ${f1(Math.min(...w))} ~ ${f1(Math.max(...w))}. 5거래일 전 ${f1(I.rsi[I.n - 6])}.`; },
      fig: I => plot(I, { days: 120, h: 150, label: 'RSI(14)', lines: [{ d: I.rsi, c: COL.ma60, w: 2 }], hlines: [{ y: 70, c: COL.up }, { y: 50, c: 'var(--muted)', dash: '2 4' }, { y: 30, c: COL.down }], min: 0, max: 100, legend: [[COL.ma60, 'RSI(14)'], [COL.up, '70', 1], [COL.down, '30', 1]] }) },

    { id: 'macd', t: 'MACD (이동평균 수렴·확산 지수)', en: 'Moving Average Convergence Divergence',
      one: '빠른 지수이동평균(12일)과 느린 지수이동평균(26일)의 <b>차이</b>로 추세의 방향과 힘(모멘텀)을 보는 지표입니다. 1970년대 제럴드 아펠이 만들었습니다. 두 평균이 가까워지면(수렴) 줄고, 멀어지면(확산) 커집니다.',
      f: 'MACD = 12일 지수이동평균 − 26일 지수이동평균\n시그널 = MACD의 9일 지수이동평균\n히스토그램 = MACD − 시그널',
      set: '기본값 <b>(12, 26, 9)</b>. 원래 일주일 6일 거래 시절의 2주·1달 반을 기준으로 정해진 값이 관행으로 굳었습니다. 값의 단위가 "원"이라 주가가 다른 종목끼리 크기를 직접 비교할 수 없습니다.',
      read: T(['상태', '뜻하는 사실', '주의'], [
        ['MACD > 0', '12일 지수이동평균이 26일 지수이동평균보다 위 — 단기 평균이 높음', '0선 근처에서는 자주 바뀜'],
        ['MACD가 시그널 위로 교차', 'MACD의 상승 속도가 최근 평균보다 빨라짐', '골든크로스와 마찬가지로 늦게 나타남'],
        ['히스토그램 막대가 줄어듦', '모멘텀(속도)이 둔해짐', '가격 방향이 바뀌었다는 뜻은 아님'],
        ['가격은 신고점인데 MACD 고점은 낮아짐', '다이버전스', '횡보장에서 오판이 많음']]),
      miss: ['MACD 값의 크기로 종목끼리 비교하는 것 — 가격 단위라 비교 불가입니다.', '교차를 매매 시점으로 쓰는 것 — 이동평균의 이동평균이라 지연이 큽니다.'],
      pair: '골든·데드크로스(3번), RSI(7번)',
      live: I => { const m = last(I.macd), s = last(I.sig), h = last(I.hist), h3 = I.hist[I.n - 4];
        return `MACD ${f0(m)} · 시그널 ${f0(s)} · 히스토그램 <b class="${tone(h)}">${h > 0 ? '+' : ''}${f0(h)}</b>. MACD는 0선 ${m >= 0 ? '위' : '아래'}, 시그널 ${m >= s ? '위' : '아래'}. 히스토그램 크기는 3거래일 전(${h3 > 0 ? '+' : ''}${f0(h3)})보다 ${Math.abs(h) >= Math.abs(h3) ? '커짐' : '작아짐'}.`; },
      fig: I => plot(I, { days: 120, h: 160, label: 'MACD(12,26,9)', bars: [{ d: I.hist, c: v => v >= 0 ? COL.up : COL.down, op: 0.5 }], lines: [{ d: I.macd, c: COL.a, w: 2 }, { d: I.sig, c: COL.b, w: 1.8 }], hlines: [{ y: 0, c: 'var(--muted)', dash: '0', w: 1 }], legend: [[COL.a, 'MACD'], [COL.b, '시그널'], [COL.up, '히스토그램(+)'], [COL.down, '히스토그램(−)']] }) },

    { id: 'bb', t: '볼린저 밴드', en: 'Bollinger Bands',
      one: '20일 이동평균을 중심으로 위아래에 <b>표준편차의 2배</b> 폭으로 띠를 그린 지표입니다. 1980년대 존 볼린저가 만들었습니다. 가격의 <b>변동성</b>이 커지면 띠가 넓어지고, 작아지면 좁아집니다.',
      f: '중심선 = 20일 단순이동평균\n상단 = 중심선 + 2 × 표준편차(20일)\n하단 = 중심선 − 2 × 표준편차(20일)\n%B = (종가 − 하단) ÷ (상단 − 하단)\n밴드폭 = (상단 − 하단) ÷ 중심선 × 100',
      set: '기본값 <b>(20, 2)</b>. 정규분포라면 ±2σ 안에 약 95%가 들어가지만, 주가 수익률은 정규분포보다 꼬리가 두꺼워 밴드 밖으로 나가는 일이 생각보다 자주 일어납니다.',
      read: T(['상태', '뜻하는 사실', '주의'], [
        ['%B > 1 (상단 밖)', '종가가 최근 20일 평균보다 2σ 이상 높음', '강한 추세에선 상단을 따라 움직이는 "밴드 워크"가 이어짐'],
        ['%B < 0 (하단 밖)', '종가가 평균보다 2σ 이상 낮음', '급락장에서 하단을 따라 내려가기도 함'],
        ['밴드폭이 몇 달 중 최저 (스퀴즈)', '변동성이 매우 작아진 상태', '이후 변동성이 커지는 경향이 있으나 방향은 알 수 없음'],
        ['중심선(20일선)', '밴드 안 가격의 평균적인 위치', '이동평균선(2번)과 같은 값']]),
      miss: ['"상단에 닿으면 내려간다"는 단정 — 추세장에서는 상단을 타고 오릅니다.', '스퀴즈를 방향 신호로 보는 것 — 변동성의 크기만 알려 줍니다.'],
      pair: 'ATR(11번), RSI(7번)',
      live: I => { const b = last(I.bw), hist = I.bw.slice(-120).filter(x => x != null), rank = hist.filter(x => x <= b).length / hist.length * 100;
        return `상단 ${f0(last(I.up))} · 중심 ${f0(last(I.mid))} · 하단 ${f0(last(I.lo))}원. %B = <b>${f2(last(I.pb))}</b> (${last(I.pb) > 1 ? '상단 밖' : last(I.pb) < 0 ? '하단 밖' : '밴드 안'}). 밴드폭 ${f1(b)}% — 최근 120거래일 중 하위 ${f0(rank)}% 수준${rank <= 10 ? ' (스퀴즈 상태로 부르는 영역)' : ''}.`; },
      fig: I => plot(I, { candles: true, days: 120, label: '볼린저 밴드(20,2)', band: { u: I.up, l: I.lo }, lines: [{ d: I.up, c: COL.ma20, w: 1.4 }, { d: I.mid, c: COL.ma20, w: 1.4, dash: '4 4' }, { d: I.lo, c: COL.ma20, w: 1.4 }], legend: [[COL.ma20, '상단·하단'], [COL.ma20, '중심(20일)', 1]] }) },

    { id: 'stoch', t: '스토캐스틱 (슬로우)', en: 'Stochastic Oscillator',
      one: '최근 14일의 <b>최고가~최저가 범위 안에서 오늘 종가가 어디쯤인지</b>를 0~100으로 나타냅니다. 1950년대 조지 레인이 대중화했습니다. 100이면 기간 최고가 부근, 0이면 최저가 부근에서 마감했다는 뜻입니다.',
      f: '패스트 %K = (종가 − 14일 최저가) ÷ (14일 최고가 − 14일 최저가) × 100\n슬로우 %K = 패스트 %K의 3일 평균\n슬로우 %D = 슬로우 %K의 3일 평균',
      set: '국내 증권사 프로그램 기본값은 대체로 <b>슬로우 (14, 3, 3)</b>. 관행적으로 <b>80 이상을 과매수, 20 이하를 과매도 구간</b>이라 부릅니다. RSI보다 민감해서 신호가 훨씬 자주 나옵니다.',
      read: T(['상태', '뜻하는 사실', '주의'], [
        ['80 이상', '종가가 최근 14일 범위의 윗부분', '상승 추세 내내 80 위에 머물 수 있음'],
        ['20 이하', '종가가 최근 14일 범위의 아랫부분', '하락 추세 내내 20 아래 머물 수 있음'],
        ['%K가 %D를 위로 교차', '범위 내 위치가 최근 평균보다 올라옴', '횡보장에서 너무 자주 발생'],
        ['RSI와의 차이', 'RSI는 상승·하락폭, 스토캐스틱은 범위 내 위치', '둘이 다른 값을 보이는 것은 정상']]),
      miss: ['교차가 나올 때마다 의미를 부여하는 것 — 민감한 만큼 잡음이 많습니다.', '패스트와 슬로우를 섞어 보는 것.'],
      pair: 'RSI(7번), 볼린저 밴드(9번)',
      live: I => { const k = last(I.sk), d = last(I.sd);
        return `슬로우 %K = <b>${f1(k)}</b> · 슬로우 %D = ${f1(d)} → ${k >= 80 ? '80 이상(과매수 구간이라 부르는 영역)' : k <= 20 ? '20 이하(과매도 구간이라 부르는 영역)' : '20~80 사이'}. %K가 %D보다 ${k >= d ? '위' : '아래'}. 최근 14일 범위 ${f0(Math.min(...I.L.slice(-14)))} ~ ${f0(Math.max(...I.H.slice(-14)))}원.`; },
      fig: I => plot(I, { days: 120, h: 150, label: '스토캐스틱 슬로우(14,3,3)', lines: [{ d: I.sk, c: COL.a, w: 2 }, { d: I.sd, c: COL.b, w: 1.6 }], hlines: [{ y: 80, c: COL.up }, { y: 20, c: COL.down }], min: 0, max: 100, legend: [[COL.a, '%K'], [COL.b, '%D'], [COL.up, '80', 1], [COL.down, '20', 1]] }) },

    { id: 'atr', t: 'ATR (평균 실제 변동폭)', en: 'Average True Range',
      one: '하루에 가격이 <b>평균적으로 얼마나 움직이는지</b>를 원 단위로 나타냅니다. 방향(오르내림)과 상관없이 흔들림의 크기만 측정합니다. 와일더가 RSI와 함께 소개했습니다.',
      f: '실제 변동폭 = (고가 − 저가), |고가 − 전일 종가|, |저가 − 전일 종가| 중 가장 큰 값\nATR(14) = 실제 변동폭의 14일 와일더 평균\nATR% = ATR ÷ 종가 × 100',
      set: '기간 <b>14일</b>. 주가가 다른 종목끼리는 <b>ATR%</b>로 비교합니다. 전일 종가를 넣는 이유는 갭(장 시작 전 급변)까지 변동성에 포함하기 위해서입니다.',
      read: T(['관찰', '뜻하는 사실', '활용 맥락']
      , [
        ['ATR% 상승', '하루 흔들림이 커짐 — 불확실성 증가', '실적 발표·급등락 구간에서 흔함'],
        ['ATR% 하락', '하루 흔들림이 작아짐', '볼린저 밴드 스퀴즈와 함께 나타나기도 함'],
        ['종목 간 비교', '같은 1%라도 종목마다 "평소 흔들림"이 다름', '지지·저항 거리(4번)를 ATR 몇 배인지로 보면 감각이 생김'],
        ['리스크 관리 개념', '변동성이 큰 종목은 같은 금액이라도 손익 변동이 큼', '전문 운용에서 비중을 정할 때 쓰이는 개념']]),
      miss: ['ATR이 높으면 "오를 것"이라 보는 것 — 방향 정보가 전혀 없습니다.', '주가가 다른 종목의 ATR(원)을 그대로 비교하는 것.'],
      pair: '볼린저 밴드(9번), 지지·저항(4번)',
      live: I => { const a = last(I.atr), p = last(I.atrp), w = I.atrp.slice(-60).filter(x => x != null), avg = w.reduce((s, x) => s + x, 0) / w.length;
        return `ATR(14) = <b>${f0(a)}원</b> · ATR% = <b>${f2(p)}%</b> (하루 평균 이 정도 움직였다는 뜻). 최근 60거래일 평균 ATR% ${f2(avg)}% 대비 ${p >= avg ? '<b class="up">높음</b>' : '<b class="down">낮음</b>'}.`; },
      fig: I => plot(I, { days: 200, h: 140, label: 'ATR%(14)', lines: [{ d: I.atrp, c: COL.b, w: 2 }], legend: [[COL.b, 'ATR% (종가 대비)']] }) },

    { id: 'gap', t: '이격도·52주 위치', en: 'Disparity / 52-week Range',
      one: '<b>이격도</b>는 현재가가 이동평균에서 얼마나 떨어져 있는지를, <b>52주 위치</b>는 1년 최고가~최저가 범위 중 어디에 있는지를 나타냅니다. "얼마나 많이 올랐나/내렸나"를 평균과 범위로 객관화하는 지표입니다.',
      f: '이격도(20) = 종가 ÷ 20일 이동평균 × 100\n52주 위치 = (종가 − 52주 최저가) ÷ (52주 최고가 − 52주 최저가) × 100',
      set: '이격도 100은 평균과 같은 가격입니다. 국내에서는 20일 이격도 <b>105~110 이상을 과열권, 90~95 이하를 침체권</b>으로 부르는 관행이 있지만, 종목의 변동성에 따라 적정 범위가 크게 다릅니다.',
      read: T(['상태', '뜻하는 사실', '주의'], [
        ['이격도 크게 > 100', '최근 평균보다 가격이 훨씬 높음', '변동성 큰 종목은 120 이상도 흔함'],
        ['이격도 크게 < 100', '최근 평균보다 가격이 훨씬 낮음', '실적 악화 등 이유가 있으면 오래 지속'],
        ['52주 위치 90% 이상', '1년 고점권 — 신고가 근처', '신고가 종목은 위쪽 매물(저항)이 적다는 해석도 있음'],
        ['52주 위치 10% 이하', '1년 저점권', '싸 보이는 것과 가치가 낮아진 것은 구분해야 함']]),
      miss: ['과열·침체 기준 숫자를 모든 종목에 똑같이 적용하는 것.', '52주 저점 근처를 "싸다"와 동일시하는 것 — 기업 가치가 변했을 수 있습니다.'],
      pair: '이동평균선(2번), 지지·저항(4번)',
      live: I => { const g = last(I.gap), pos = (last(I.C) - I.lo52) / (I.hi52 - I.lo52) * 100, w = I.gap.slice(-250).filter(x => x != null);
        return `이격도(20) = <b>${f1(g)}</b> (최근 1년 범위 ${f1(Math.min(...w))} ~ ${f1(Math.max(...w))}). 52주 위치 <b>${f0(pos)}%</b> — 최고가 ${f0(I.hi52)}원 대비 ${sg((last(I.C) / I.hi52 - 1) * 100)}, 최저가 ${f0(I.lo52)}원 대비 ${sg((last(I.C) / I.lo52 - 1) * 100)}.`; },
      fig: I => plot(I, { days: 200, h: 150, label: '이격도(20)', lines: [{ d: I.gap, c: COL.ma60, w: 2 }], hlines: [{ y: 100, c: 'var(--muted)' }], legend: [[COL.ma60, '이격도(20)'], ['#94A3B8', '100 = 20일 평균', 1]] }) },
  ];

  // ---------- 한눈에 보기 표 ----------
  function dash(I, d) {
    const c = last(I.C), m = k => last(I.ma[k]), r = last(I.rsi), pb = last(I.pb), k = last(I.sk), pos = (c - I.lo52) / (I.hi52 - I.lo52) * 100;
    const ord = m(5) > m(20) && m(20) > m(60) && m(60) > m(120) ? '정배열' : m(5) < m(20) && m(20) < m(60) && m(60) < m(120) ? '역배열' : '혼조';
    const FREE = new Set(G.filter(g => g.free).map(g => g.id)), fc = h => FREE.has(h) ? ' class="free"' : '';
    const row = (name, val, note, href) => `<tr><th scope="row"><a href="#gx-${href}">${name}</a></th><td${fc(href)}>${val}</td><td${fc(href)}>${note}</td></tr>`;
    return `${window.lockBar ? lockBar('지표 이름은 보이고 <b>현재 값과 사실 서술</b>은 회원에게 보여요. (이동평균 배열은 누구나 볼 수 있어요)') : ''}<table class="gx-dash mlock-t"><thead><tr><th>지표</th><th>현재 값</th><th>사실 서술</th></tr></thead><tbody>
      ${row('종가 · 52주 위치', `${f0(c)}원 · ${f0(pos)}%`, `52주 범위 ${f0(I.lo52)} ~ ${f0(I.hi52)}원`, 'gap')}
      ${row('이동평균 배열', ord, `20일선 대비 ${sg((c / m(20) - 1) * 100)}, 60일선 대비 ${sg((c / m(60) - 1) * 100)}`, 'ma')}
      ${row('RSI(14)', f1(r), r >= 70 ? '70 이상 영역' : r <= 30 ? '30 이하 영역' : r >= 50 ? '50 이상(상승폭 우위)' : '50 미만(하락폭 우위)', 'rsi')}
      ${row('MACD(12,26,9)', `${last(I.hist) > 0 ? '+' : ''}${f0(last(I.hist))}`, `MACD ${last(I.macd) >= 0 ? '0선 위' : '0선 아래'} · 시그널 ${last(I.macd) >= last(I.sig) ? '위' : '아래'}`, 'macd')}
      ${row('볼린저 %B', f2(pb), pb > 1 ? '상단 밖' : pb < 0 ? '하단 밖' : '밴드 안', 'bb')}
      ${row('스토캐스틱 %K', f1(k), k >= 80 ? '80 이상 영역' : k <= 20 ? '20 이하 영역' : '20~80', 'stoch')}
      ${row('ATR%(14)', f2(last(I.atrp)) + '%', '하루 평균 변동폭(종가 대비)', 'atr')}
      ${row('거래량 배율', f2(last(I.V) / last(I.vma)) + '배', '오늘 ÷ 20일 평균', 'vol')}
      ${row('외국인 20일', eok(I.flow.fa), `기관 ${eok(I.flow.ia)} · 추정 금액`, 'flow')}
      </tbody></table><p class="gx-asof">${esc(d.name)}(${d.code}) · ${md(last(I.K).t)} 종가 기준 · 일봉 ${I.n}개로 계산 · 출처 네이버 증권</p>`;
  }

  const lockBox = '<div class="guide-lock"><p>🔒 회원이면 무료로 볼 수 있어요</p><button type="button" class="btn" onclick="showSignIn(\'signup\')">무료 회원가입</button><button type="button" class="btn btn-ghost" onclick="showSignIn(\'login\')">로그인</button></div>';
  function guides(I) {
    return G.map((g, i) => `<article class="panel-card guide gx ${g.free ? '' : 'guide-locked'}" id="gx-${g.id}">
      <h3><span class="guide-no">${i + 1}</span>${g.t}</h3>
      <div class="guide-body">
        <p class="gx-one">${g.one}</p>
        ${I ? `<div class="gx-live"><span class="gx-live-tag">지금 ${esc(cur.name)}</span><p>${g.live(I)}</p></div>${g.fig(I)}` : ''}
        <h4>계산식</h4><pre class="gx-formula">${esc(g.f)}</pre>
        <h4>기본 설정과 배경</h4><p>${g.set}</p>
        <h4>읽는 법</h4>${g.read}
        <h4>흔한 오해</h4><ul class="gx-miss">${g.miss.map(m => `<li>${m}</li>`).join('')}</ul>
        <p class="gx-pair"><b>함께 보면 좋은 지표</b> ${g.pair}</p>
      </div>${g.free ? '' : lockBox}</article>`).join('');
  }

  // ---------- 종목 고르기 · 불러오기 ----------
  const PRESET = [['005930', '삼성전자'], ['000660', 'SK하이닉스'], ['005380', '현대차'], ['373220', 'LG에너지솔루션'], ['035420', 'NAVER'], ['105560', 'KB금융']];
  let cur = { code: '005930', name: '삼성전자' }, I = null, seq = 0;
  async function load(code, name) {
    const my = ++seq; cur = { code, name: name || code };
    $('gx-chips').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.code === code)));
    $('gx-dash').innerHTML = '<p class="empty">지표를 계산하는 중…</p>';
    try {
      const r = await fetch('/.netlify/functions/stock-data?code=' + encodeURIComponent(code)); if (!r.ok) throw 0; const d = await r.json();
      if (my !== seq) return; if (!d.candles || d.candles.length < 130) throw new Error('short');
      cur.name = d.name || cur.name; I = compute(d);
      $('gx-dash').innerHTML = dash(I, d); $('gx-name').textContent = `${cur.name} (${code})`;
      $('gx-guides').innerHTML = guides(I);
      const u = new URL(location.href); if (code === '005930') u.searchParams.delete('code'); else u.searchParams.set('code', code); history.replaceState(null, '', u);
    } catch (e) {
      if (my !== seq) return;
      $('gx-dash').innerHTML = `<p class="empty">${e?.message === 'short' ? '상장한 지 얼마 안 돼 지표를 계산할 자료(130거래일)가 부족해요.' : '시세를 불러오지 못했어요. 잠시 후 다시 골라 주세요.'}</p>`;
      if (!I) $('gx-guides').innerHTML = guides(null);
    }
  }
  function mount() {
    const host = $('gx-root'); if (!host) return;
    host.innerHTML = `<div class="panel-card gx-top">
        <div class="gx-top-head"><div><h3>지표 한눈에 보기 <small id="gx-name"></small></h3><p>아래 해설 12개가 모두 이 종목의 실제 값과 차트로 바뀌어요.</p></div>
          <div class="gx-pick"><label for="gx-q" class="sr-only">종목 검색</label><input id="gx-q" type="search" placeholder="다른 종목 이름·번호" autocomplete="off"><ul id="gx-results" class="an-results" role="listbox" aria-label="종목 검색 결과" hidden></ul></div></div>
        <div id="gx-chips" class="gx-chips">${PRESET.map(([c, n]) => `<button type="button" data-code="${c}" aria-pressed="false">${n}</button>`).join('')}</div>
        <div id="gx-dash" class="gx-dash-wrap"></div></div>
      <nav class="guide-toc" aria-label="목차">${G.map((g, i) => `<a href="#gx-${g.id}">${i + 1}. ${g.t.replace(/ \(.*\)$/, '')}</a>`).join('')}</nav>
      <div id="gx-guides" class="guides"></div>`;
    $('gx-chips').addEventListener('click', e => { const b = e.target.closest('[data-code]'); if (b) load(b.dataset.code, b.textContent); });
    if (window.StockSearch) window.StockSearch.attach($('gx-q'), $('gx-results'), s => load(s.code, s.name));
    const q = new URL(location.href).searchParams.get('code'), pre = PRESET.find(p => p[0] === q);
    $('gx-guides').innerHTML = guides(null);
    load(/^[0-9A-Z]{6}$/.test(q || '') ? q : '005930', pre?.[1]);
  }
  document.addEventListener('DOMContentLoaded', mount);
  window.StudyIndicators = { compute }; // 시험용
})();
