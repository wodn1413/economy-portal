// 투자 계산기 (페이지의 .calc-wrap[data-calc] 값으로 계산기를 고름). 입력한 숫자로만 계산하는 참고용 도구.
(() => {
  'use strict';
  const host = document.querySelector('.calc-wrap[data-calc]'); if (!host) return;
  const kind = host.dataset.calc;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 숫자 읽기: 쉼표·공백 무시, 비어 있으면 null, 숫자가 아니면 NaN
  const num = v => { const t = String(v ?? '').replace(/[,\s원%주$]/g, ''); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : NaN; };
  const comma = (n, d = 0) => Number(n).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  // 큰 금액은 "1억 2,345만" 처럼 함께 보여 줌
  const korean = n => { const a = Math.abs(Math.round(n)), s = n < 0 ? '-' : ''; if (a < 1e4) return ''; const jo = Math.floor(a / 1e12), eok = Math.floor(a % 1e12 / 1e8), man = Math.floor(a % 1e8 / 1e4);
    return s + [jo && `${comma(jo)}조`, eok && `${comma(eok)}억`, man && `${comma(man)}만`].filter(Boolean).join(' ') + ' 원'; };
  const won = n => `${comma(Math.round(n))}원${korean(n) ? `<small class="calc-kr">(${korean(n)})</small>` : ''}`;
  const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '');
  const tone = n => (n > 0 ? 'up' : n < 0 ? 'down' : '');
  const pct = (n, d = 2) => `<span class="${tone(n)}">${sgn(n)}${comma(Math.abs(n), d)}%</span>`;
  const signedWon = n => `<span class="${tone(n)}">${sgn(n)}${won(Math.abs(n))}</span>`;
  const F = (id, label, o = {}) => ({ id, label, ...o });

  // 계산기 정의: fields(입력 칸), calc(값) → { main:[이름, 값], rows:[[이름, 값]], note } 또는 { error }
  const C = {
    'average-price': {
      lead: '지금 가진 주식의 평균단가·수량과, 새로 산 가격·수량을 넣으세요. 여러 번 샀다면 "추가 매입 줄 더하기"를 누르세요.',
      fields: [F('avg', '지금 평균단가', { unit: '원', ph: '예: 70,000' }), F('qty', '지금 보유 수량', { unit: '주', ph: '예: 10' })],
      repeat: { label: '추가 매입', max: 6, fields: [F('p', '산 가격', { unit: '원', ph: '예: 60,000' }), F('n', '산 수량', { unit: '주', ph: '예: 10' })] },
      calc(v, rep) {
        if (v.avg == null || v.qty == null) return { wait: true };
        if (v.avg < 0 || v.qty < 0) return { error: '가격과 수량은 0보다 작을 수 없어요.' };
        let cost = v.avg * v.qty, qty = v.qty; const used = rep.filter(r => r.p != null && r.n != null);
        if (!used.length) return { wait: true };
        for (const r of used) { if (r.p < 0 || r.n < 0) return { error: '가격과 수량은 0보다 작을 수 없어요.' }; cost += r.p * r.n; qty += r.n; }
        if (qty <= 0) return { error: '총 수량이 0이면 평균단가를 계산할 수 없어요.' };
        const avg = cost / qty, ch = v.avg > 0 ? (avg / v.avg - 1) * 100 : null;
        return { main: ['바뀐 평균단가', won(avg)], rows: [['총 매입금액', won(cost)], ['총 보유 수량', `${comma(qty)}주`], ['추가로 쓴 금액', won(used.reduce((s, r) => s + r.p * r.n, 0))], ['평균단가 변화', ch == null ? '계산할 수 없어요(처음 평균단가가 0)' : pct(ch)]] };
      }
    },
    profit: {
      lead: '수수료와 세율은 거래하는 증권사·시장에 따라 달라요. 정확한 값을 증권사 앱에서 확인해 넣으세요(모르면 비워 두면 0으로 계산해요).',
      fields: [F('buy', '산 가격(1주)', { unit: '원', ph: '예: 50,000' }), F('sell', '판 가격(1주)', { unit: '원', ph: '예: 55,000' }), F('qty', '수량', { unit: '주', ph: '예: 20' }),
        F('bf', '살 때 수수료율', { unit: '%', ph: '예: 0.015', opt: true }), F('sf', '팔 때 수수료율', { unit: '%', ph: '예: 0.015', opt: true }), F('tax', '팔 때 세율(거래세 등)', { unit: '%', ph: '증권사에서 확인', opt: true })],
      calc(v) {
        if (v.buy == null || v.sell == null || v.qty == null) return { wait: true };
        if ([v.buy, v.sell, v.qty, v.bf, v.sf, v.tax].some(x => x != null && x < 0)) return { error: '0보다 작은 값은 넣을 수 없어요.' };
        if ((v.bf || 0) >= 100 || (v.sf || 0) >= 100 || (v.tax || 0) >= 100) return { error: '수수료율·세율은 100% 미만이어야 해요.' };
        const buyAmt = v.buy * v.qty, sellAmt = v.sell * v.qty, bfee = buyAmt * (v.bf || 0) / 100, sfee = sellAmt * (v.sf || 0) / 100, tax = sellAmt * (v.tax || 0) / 100;
        const paid = buyAmt + bfee, got = sellAmt - sfee - tax, pl = got - paid;
        if (paid <= 0) return { error: '산 금액이 0이면 수익률을 계산할 수 없어요.' };
        return { main: ['최종 손익', signedWon(pl)], rows: [['최종 수익률', pct(pl / paid * 100)], ['산 금액(수수료 포함)', won(paid)], ['판 금액', won(sellAmt)], ['살 때 수수료', won(bfee)], ['팔 때 수수료', won(sfee)], ['세금', won(tax)], ['손에 남는 금액', won(got)]] };
      }
    },
    dividend: {
      lead: '주당 배당금은 "한 번 받을 때" 금액이에요. 분기배당(1년 4번)이면 배당 횟수에 4를 넣으세요. 국내 배당소득세는 보통 15.4%(지방세 포함)이지만, 금융소득 종합과세 등 사람마다 다를 수 있어요.',
      fields: [F('qty', '보유 수량', { unit: '주', ph: '예: 100' }), F('dps', '주당 배당금(1회)', { unit: '원', ph: '예: 361' }), F('times', '1년 배당 횟수', { unit: '번', ph: '예: 4', def: '1' }), F('tax', '배당소득 세율', { unit: '%', def: '15.4' }), F('price', '지금 주가(배당수익률 계산용)', { unit: '원', ph: '선택', opt: true })],
      calc(v) {
        if (v.qty == null || v.dps == null) return { wait: true };
        if ([v.qty, v.dps, v.times, v.tax, v.price].some(x => x != null && x < 0)) return { error: '0보다 작은 값은 넣을 수 없어요.' };
        const t = v.times ?? 1, rate = (v.tax ?? 0) / 100; if (!Number.isInteger(t) || t < 1 || t > 12) return { error: '1년 배당 횟수는 1~12 사이 정수로 넣어 주세요.' };
        if (rate >= 1) return { error: '세율은 100% 미만이어야 해요.' };
        const once = v.qty * v.dps, year = once * t;
        const rows = [['1년 세전 배당금', won(year)], ['1회 세후 배당금', won(once * (1 - rate))], ['1회 세전 배당금', won(once)], ['1년 세금', won(year * rate)]];
        if (v.price) rows.push(['세전 배당수익률(1년)', `${comma(v.dps * t / v.price * 100, 2)}%`]);
        return { main: ['1년 세후 배당금', won(year * (1 - rate))], rows };
      }
    },
    compound: {
      lead: '"가정 수익률"은 직접 정하는 숫자예요. 실제 투자 수익은 매년 달라지고 손실이 날 수도 있어요. 매달 넣는 돈은 달마다 끝에 넣는다고 보고 매달 복리로 계산해요(세금·수수료 제외).',
      fields: [F('p', '처음 투자금', { unit: '원', ph: '예: 10,000,000' }), F('m', '매달 넣는 돈', { unit: '원', ph: '예: 500,000', def: '0' }), F('y', '투자 기간', { unit: '년', ph: '예: 10' }), F('r', '가정 연 수익률', { unit: '%', ph: '예: 5' })],
      calc(v) {
        if (v.p == null || v.y == null || v.r == null) return { wait: true };
        const m = v.m ?? 0; if (v.p < 0 || m < 0 || v.y < 0) return { error: '투자금·기간은 0보다 작을 수 없어요.' };
        if (v.y > 60) return { error: '기간은 60년까지 계산해요.' }; if (v.r <= -100) return { error: '연 수익률은 -100%보다 커야 해요.' };
        const n = Math.round(v.y * 12), i = Math.pow(1 + v.r / 100, 1 / 12) - 1;
        const fv = k => i === 0 ? v.p + m * k : v.p * Math.pow(1 + i, k) + m * (Math.pow(1 + i, k) - 1) / i;
        const total = fv(n), paid = v.p + m * n, gain = total - paid;
        const yrs = []; for (let k = 1; k <= Math.ceil(v.y); k++) { const mm = Math.min(k * 12, n); yrs.push(`<tr><th scope="row">${k}년</th><td>${comma(Math.round(v.p + m * mm))}원</td><td>${comma(Math.round(fv(mm)))}원</td></tr>`); }
        return { main: ['예상 평가금액(가정)', won(total)], rows: [['총 납입금액', won(paid)], ['가정 수익금', signedWon(gain)], ['납입금 대비', pct(paid > 0 ? gain / paid * 100 : 0)]],
          extra: `<details class="calc-table"><summary>해마다 얼마가 되는지 보기</summary><div class="an-scroll"><table class="an-table"><thead><tr><th>기간</th><th>넣은 돈</th><th>예상 평가금액</th></tr></thead><tbody>${yrs.join('')}</tbody></table></div></details>`,
          note: '가정한 수익률이 매년 똑같이 나온다고 본 계산이에요. 실제 수익을 보장하지 않아요.' };
      }
    },
    recovery: {
      lead: '손실률을 넣거나, 투자금과 지금 평가금액을 넣으세요(둘 다 넣으면 금액으로 계산해요).',
      fields: [F('loss', '현재 손실률', { unit: '%', ph: '예: 30 (30% 손실)', opt: true }), F('inv', '투자한 원금', { unit: '원', ph: '선택', opt: true }), F('cur', '지금 평가금액', { unit: '원', ph: '선택', opt: true })],
      calc(v) {
        let loss; if (v.inv != null && v.cur != null) { if (v.inv <= 0) return { error: '투자 원금은 0보다 커야 해요.' }; if (v.cur < 0) return { error: '평가금액은 0보다 작을 수 없어요.' }; loss = (1 - v.cur / v.inv) * 100; }
        else if (v.loss != null) loss = v.loss; else return { wait: true };
        if (loss < 0) return { main: ['원금 회복에 필요한 상승률', '이미 원금보다 많아요'], rows: [['지금 수익률', pct(-loss)]] };
        if (loss >= 100) return { error: '100% 손실이면 다시 회복할 수 없어요(평가금액 0원).' };
        const need = loss / (100 - loss) * 100, rows = [['현재 손실률', `<span class="down">−${comma(loss, 2)}%</span>`]];
        if (v.inv != null && v.cur != null) rows.push(['원금까지 남은 금액', won(v.inv - v.cur)]);
        return { main: ['원금 회복에 필요한 상승률', `<span class="up">+${comma(need, 2)}%</span>`], rows, note: '손실이 클수록 되찾는 데 필요한 상승률이 훨씬 커져요. 예: 50% 손실은 100% 올라야 원금이에요.' };
      }
    },
    'break-even': {
      lead: '팔 때 수수료와 세금까지 내고도 손해가 없으려면 최소 얼마에 팔아야 하는지 계산해요. 수수료율·세율은 증권사에서 확인해 넣으세요.',
      fields: [F('buy', '산 가격(1주)', { unit: '원', ph: '예: 50,000' }), F('bf', '살 때 수수료율', { unit: '%', ph: '예: 0.015', opt: true }), F('sf', '팔 때 수수료율', { unit: '%', ph: '예: 0.015', opt: true }), F('tax', '팔 때 세율', { unit: '%', ph: '증권사에서 확인', opt: true })],
      calc(v) {
        if (v.buy == null) return { wait: true }; if ([v.buy, v.bf, v.sf, v.tax].some(x => x != null && x < 0)) return { error: '0보다 작은 값은 넣을 수 없어요.' };
        const out = ((v.sf || 0) + (v.tax || 0)) / 100; if (out >= 1) return { error: '팔 때 수수료율과 세율을 더한 값은 100% 미만이어야 해요.' };
        const be = v.buy * (1 + (v.bf || 0) / 100) / (1 - out);
        return { main: ['본전 매도 가격(1주)', won(be)], rows: [['산 가격 대비', pct(v.buy > 0 ? (be / v.buy - 1) * 100 : 0, 3)]], note: '실제 주문은 호가 단위(가격대마다 정해진 틱)에 맞춰야 해서 이보다 조금 높은 가격이 될 수 있어요.' };
      }
    },
    target: {
      lead: '가지고 있는 주식이 목표 가격이 되면 평가금액과 손익이 얼마인지 계산해요(수수료·세금 제외).',
      fields: [F('avg', '평균단가', { unit: '원', ph: '예: 70,000' }), F('qty', '보유 수량', { unit: '주', ph: '예: 30' }), F('tp', '목표 가격', { unit: '원', ph: '예: 85,000' })],
      calc(v) {
        if (v.avg == null || v.qty == null || v.tp == null) return { wait: true }; if ([v.avg, v.qty, v.tp].some(x => x < 0)) return { error: '0보다 작은 값은 넣을 수 없어요.' };
        const cost = v.avg * v.qty, val = v.tp * v.qty, pl = val - cost;
        return { main: ['목표가 평가금액', won(val)], rows: [['평가손익', signedWon(pl)], ['수익률', cost > 0 ? pct(pl / cost * 100) : '계산할 수 없어요(평균단가 0)'], ['매입금액', won(cost)]] };
      }
    },
    fx: {
      lead: '환율은 직접 넣거나 "오늘 환율 넣기"를 누르세요. 증권사 환전 환율은 우대율에 따라 조금 달라요.',
      fields: [F('usd', '주가(1주)', { unit: '$', ph: '예: 180.5' }), F('qty', '수량', { unit: '주', ph: '예: 10', def: '1' }), F('rate', '원/달러 환율', { unit: '원', ph: '예: 1,320' }), F('fee', '환전 수수료율', { unit: '%', ph: '예: 0.25', opt: true })],
      tool: '<button type="button" class="btn btn-ghost btn-sm" id="calc-fx">오늘 환율 넣기</button><span id="calc-fx-src" class="calc-src"></span>',
      calc(v) {
        if (v.usd == null || v.rate == null) return { wait: true }; const q = v.qty ?? 1;
        if ([v.usd, q, v.rate, v.fee].some(x => x != null && x < 0)) return { error: '0보다 작은 값은 넣을 수 없어요.' };
        const usd = v.usd * q, krw = usd * v.rate, fee = krw * (v.fee || 0) / 100;
        return { main: ['원화 금액', won(krw)], rows: [['달러 금액', `$${comma(usd, 2)}`], ['환전 수수료', won(fee)], ['수수료 포함 살 때 필요한 원화', won(krw + fee)]] };
      }
    }
  };
  const D = C[kind]; if (!D) { host.innerHTML = '<p class="empty">계산기를 찾을 수 없어요.</p>'; return; }
  const field = (f, key = f.id) => `<label class="calc-f"><span>${esc(f.label)}${f.opt ? ' <small>선택</small>' : ''}</span><span class="calc-in"><input name="${key}" inputmode="decimal" autocomplete="off" placeholder="${esc(f.ph || '')}" value="${esc(f.def || '')}"><em>${esc(f.unit || '')}</em></span></label>`;
  let reps = D.repeat ? 1 : 0;
  const repRow = k => `<fieldset class="calc-rep"><legend>${esc(D.repeat.label)} ${k + 1}</legend>${D.repeat.fields.map(f => field(f, `${f.id}_${k}`)).join('')}</fieldset>`;
  host.innerHTML = `<p class="calc-lead">${esc(D.lead)}</p><form class="calc-form" novalidate>${D.fields.map(f => field(f)).join('')}<div class="calc-reps"></div>
    ${D.repeat ? `<button type="button" class="btn btn-ghost calc-add">＋ ${esc(D.repeat.label)} 줄 더하기</button>` : ''}${D.tool ? `<div class="calc-tool">${D.tool}</div>` : ''}
    <button type="reset" class="calc-reset">모두 지우기</button></form><div class="calc-out" aria-live="polite"></div>`;
  const form = host.querySelector('form'), out = host.querySelector('.calc-out'), repBox = host.querySelector('.calc-reps');
  const drawReps = () => { if (!D.repeat) return; const keep = {}; repBox.querySelectorAll('input').forEach(i => { keep[i.name] = i.value; });
    repBox.innerHTML = Array.from({ length: reps }, (_, k) => repRow(k)).join(''); repBox.querySelectorAll('input').forEach(i => { if (keep[i.name]) i.value = keep[i.name]; });
    const add = host.querySelector('.calc-add'); if (add) add.hidden = reps >= D.repeat.max; };
  drawReps();
  const update = () => {
    const v = {}; let bad = null; for (const f of D.fields) { const x = num(form.elements[f.id].value); if (Number.isNaN(x)) bad = f.label; v[f.id] = x; }
    const rep = []; for (let k = 0; k < reps; k++) { const r = {}; for (const f of D.repeat.fields) { const x = num(form.elements[`${f.id}_${k}`].value); if (Number.isNaN(x)) bad = `${D.repeat.label} ${k + 1}의 ${f.label}`; r[f.id] = x; } rep.push(r); }
    if (bad) { out.innerHTML = `<p class="calc-err">"${esc(bad)}" 칸에는 숫자만 넣어 주세요.</p>`; return; }
    const r = D.calc(v, rep);
    if (r.error) { out.innerHTML = `<p class="calc-err">${esc(r.error)}</p>`; return; }
    if (r.wait) { out.innerHTML = '<p class="calc-wait">위 칸을 채우면 결과가 바로 나와요.</p>'; return; }
    out.innerHTML = `<div class="calc-main"><small>${r.main[0]}</small><strong>${r.main[1]}</strong></div><dl class="calc-rows">${r.rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl>${r.extra || ''}${r.note ? `<p class="calc-n">※ ${esc(r.note)}</p>` : ''}`;
  };
  form.addEventListener('input', update);
  form.addEventListener('reset', () => setTimeout(() => { reps = D.repeat ? 1 : 0; drawReps(); update(); }, 0));
  // 칸을 벗어나면 천 단위 쉼표
  form.addEventListener('focusout', e => { const i = e.target; if (i.tagName !== 'INPUT') return; const x = num(i.value); if (x != null && !Number.isNaN(x) && Math.abs(x) >= 1000) i.value = comma(x, x % 1 ? Math.min(4, String(x).split('.')[1]?.length || 0) : 0); });
  host.querySelector('.calc-add')?.addEventListener('click', () => { if (reps < D.repeat.max) { reps++; drawReps(); update(); } });
  // 해외주식: 이 사이트가 모은 오늘 원/달러 환율(출처·시각 표시)
  host.querySelector('#calc-fx')?.addEventListener('click', async () => {
    const src = host.querySelector('#calc-fx-src'); src.textContent = '불러오는 중…';
    try { const r = await fetch('/.netlify/functions/daily-issues?brief=1'); const d = await r.json(); if (!r.ok || !d.fx?.close) throw 0;
      form.elements.rate.value = comma(d.fx.close, 2); src.textContent = `네이버 증권 원/달러 ${window.KTime ? KTime.full(d.builtAt) : ''} 기준 (증권사 환전 환율과 다를 수 있어요)`; update(); }
    catch { src.textContent = '환율을 불러오지 못했어요. 직접 넣어 주세요.'; }
  });
  update();
})();
