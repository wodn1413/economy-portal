// 날짜별 시장 정리 · 이슈 (서버: /.netlify/functions/daily-issues) — 사실 기록만, 판단·권유 문구 없음
(() => {
  'use strict';
  const API = '/.netlify/functions/daily-issues';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n2 = v => Number(v).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const won = v => Math.round(v).toLocaleString('ko-KR');
  const tone = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
  const arrow = v => v > 0 ? '▲' : v < 0 ? '▼' : '';
  const pct = v => v == null ? '-' : `${v > 0 ? '+' : ''}${Number(v).toFixed(2)}%`;
  const eok = v => v == null ? '-' : `${v > 0 ? '+' : ''}${won(v)}억`;
  const short = date => { const d = new Date(date + 'T00:00:00Z'); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} (${'일월화수목금토'[d.getUTCDay()]})`; };
  const memo = {};
  const getJSON = async url => { if (memo[url]) return memo[url]; const r = await fetch(url); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || '불러오지 못했어요'); return (memo[url] = await r.json()); };
  const list = () => getJSON(API + '?list=1');
  const day = date => getJSON(API + '?date=' + date);
  const link = p => window.pageURL ? pageURL(p) : p;

  const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const longLabel = date => { const d = new Date(date + 'T00:00:00Z'); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${'일월화수목금토'[d.getUTCDay()]}요일`; };
  // 날짜 이동: 가운데 선택한 날, 왼쪽 ◀ 전날, 오른쪽 다음날 ▶, 아래 '다른 날짜 찾기' 달력
  function dayNav(host, sel, today, min, info, onPick) {
    const prev = addDays(sel, -1), next = addDays(sel, 1);
    host.innerHTML = `<div class="day-nav">
        <button type="button" class="day-step" data-go="${prev}" ${prev < min ? 'disabled' : ''} aria-label="전날 보기, ${short(prev)}"><span class="arw">◀</span><span><b>전날</b><small>${short(prev)}</small></span></button>
        <div class="day-now"><b>${longLabel(sel)}</b><small>${sel === today ? '<em>오늘</em>' : ''}${info ? info.trading ? ` 코스피 <span class="${tone(info.kospi)}">${pct(info.kospi)}</span>` : ' 휴장일' : ''}</small></div>
        <button type="button" class="day-step next" data-go="${next}" ${next > today ? 'disabled' : ''} aria-label="다음날 보기, ${next > today ? '아직 없어요' : short(next)}"><span><b>다음날</b><small>${next > today ? '아직 없어요' : short(next)}</small></span><span class="arw">▶</span></button>
      </div>
      <div class="day-tools"><label class="day-find"><span>📅 다른 날짜 찾기</span><input type="date" min="${min}" max="${today}" value="${sel}"></label>${sel !== today ? `<button type="button" class="btn btn-ghost btn-sm" data-go="${today}">오늘로 돌아가기</button>` : ''}</div>`;
    host.onclick = e => { const b = e.target.closest('[data-go]'); if (b && !b.disabled) onPick(b.dataset.go); };
    host.querySelector('input[type=date]').onchange = e => { const v = e.target.value; if (v && v >= min && v <= today) onPick(v); else e.target.value = sel; };
  }
  const statCard = (name, x, digits = 2) => x ? `<div class="dm-stat"><small>${name}</small><b>${digits ? n2(x.close) : won(x.close)}</b><span class="${tone(x.change)}">${arrow(x.change)} ${n2(Math.abs(x.change))} (${pct(x.ratio)})</span></div>` : '';
  const newsLi = it => `<li><a href="${esc(it.link)}" target="_blank" rel="noopener noreferrer"><span class="dn-time">${esc(KTime.hmStr(it.time))}</span><span class="dn-title">${esc(it.title)}</span><small>${esc(it.press)}</small></a></li>`;

  // 소리로 읽을 요약 문장
  const spoken = d => { const p = (n, x) => x ? `${n}는 ${n2(x.close)}, ${x.change > 0 ? '올라서' : x.change < 0 ? '내려서' : '변동 없이'} ${Math.abs(x.ratio).toFixed(2)}퍼센트.` : '';
    const f = d.flows?.kospi; return `${d.label} 시장 정리입니다. ${p('코스피', d.kospi)} ${p('코스닥', d.kosdaq)} ${d.fx ? `원 달러 환율은 ${n2(d.fx.close)}원.` : ''} ${f ? `코스피에서 외국인은 ${won(Math.abs(f.foreign))}억 원 ${f.foreign >= 0 ? '순매수' : '순매도'}, 기관은 ${won(Math.abs(f.institution))}억 원 ${f.institution >= 0 ? '순매수' : '순매도'}했습니다.` : ''} ${d.keywords?.length ? '이날 많이 나온 이슈는 ' + d.keywords.slice(0, 4).map(k => k.word).join(', ') + '입니다.' : ''}`; };
  // ---------- 시장 정리 (숫자 중심) ----------
  // 금액(억 원)을 조·억으로
  const jo = v => { if (v == null) return '-'; const a = Math.abs(Math.round(v)), sg = v < 0 ? '−' : v > 0 ? '+' : ''; return sg + (a >= 10000 ? `${Math.floor(a / 10000)}조 ${(a % 10000).toLocaleString('ko-KR')}억` : `${a.toLocaleString('ko-KR')}억`); };
  // 시장 체력 표: 코스피·코스닥 나란히 (사실 수치만)
  function healthHTML(d) {
    const H = d.health; if (!H) return '';
    const K = H.kospi || {}, Q = H.kosdaq || {}, both = (f, kx = K, qx = Q) => `<td class="num" data-h="코스피">${f(kx, 'kospi')}</td><td class="num" data-h="코스닥">${f(qx, 'kosdaq')}</td>`;
    const row = (name, help, f) => `<tr><th scope="row">${name}<small>${help}</small></th>${both(f)}</tr>`;
    const b = (x, k) => { const z = x.breadth; if (!z) return '—'; const tot = z.up + z.down + z.flat; return `<b class="up">${z.up.toLocaleString('ko-KR')}</b> / <b class="down">${z.down.toLocaleString('ko-KR')}</b><small>보합 ${z.flat} · 상승 비율 ${Math.round(z.up / tot * 100)}%${z.upper ? ` · 상한가 ${z.upper}` : ''}${z.lower ? ` · 하한가 ${z.lower}` : ''}</small>`; };
    const pos52 = (x, k) => { const z = x.breadth, c = d[k]?.close; if (!z?.hi52 || !c) return '—'; return `${Math.round((c - z.lo52) / (z.hi52 - z.lo52) * 100)}%<small>${won(z.lo52)} ~ ${won(z.hi52)}</small>`; };
    const t = (k, fn) => (x) => x.trend?.[k] == null ? '—' : fn(x.trend[k]);
    const hasB = K.breadth || Q.breadth;
    return `<h4>시장 체력 <small>(지수가 오르내린 "폭"과 "속"을 함께 보는 숫자들)</small></h4>
      ${window.lockBar ? lockBar('지표 이름은 보이고 <b>코스피·코스닥 수치</b>는 회원에게 보여요.') : ''}<div class="an-scroll"><table class="an-table dm-table dm-health mlock-t"><thead><tr><th>지표</th><th>코스피</th><th>코스닥</th></tr></thead><tbody>
      ${hasB ? row('상승 / 하락 종목 수', '지수 등락이 일부 대형주 때문인지, 시장 전반인지', b) : ''}
      ${hasB ? row('거래대금', '그날 사고판 전체 금액', x => x.breadth ? jo(x.breadth.value).replace(/^\+/, '') + '원' : '—') : ''}
      ${hasB ? row('프로그램 순매수', '컴퓨터가 정해진 조건으로 한꺼번에 하는 매매 (차익+비차익)', x => x.breadth?.program ? `<b class="${tone(x.breadth.program.total)}">${jo(x.breadth.program.total)}</b><small>차익 ${jo(x.breadth.program.arb)} · 비차익 ${jo(x.breadth.program.nonArb)}</small>` : '—') : ''}
      ${hasB ? row('52주 범위 위치', '1년 최저(0%)~최고(100%) 중 어디인지', pos52) : ''}
      ${row('20일 이동평균 대비', '최근 한 달 평균 지수보다 얼마나 위·아래인지', t('vsMa20', v => `<b class="${tone(v)}">${pct(v)}</b>`))}
      ${row('5일 · 20일 등락', '1주·1달 전 종가와 비교', x => x.trend ? `<b class="${tone(x.trend.ch5)}">${pct(x.trend.ch5)}</b> · <b class="${tone(x.trend.ch20)}">${pct(x.trend.ch20)}</b>` : '—')}
      ${row('장중 변동폭', '그날 고가−저가 ÷ 전날 종가', t('range', v => `${v.toFixed(2)}%`))}
      ${row('20일 변동성(연율)', '최근 20일 하루 등락률의 표준편차 × √252', t('vol20', v => `${v.toFixed(1)}%`))}
      ${row('투자자 5일 누적', '최근 5거래일 순매수 합계', x => x.flows5 ? `<span class="dm-f5">개인 <b class="${tone(x.flows5.personal)}">${jo(x.flows5.personal)}</b></span><span class="dm-f5">외국인 <b class="${tone(x.flows5.foreign)}">${jo(x.flows5.foreign)}</b></span><span class="dm-f5">기관 <b class="${tone(x.flows5.institution)}">${jo(x.flows5.institution)}</b></span>` : '—')}
      </tbody></table></div>${hasB ? '' : '<p class="dm-muted dm-note">상승·하락 종목 수, 거래대금, 프로그램 매매는 가장 최근 거래일에만 기록돼요.</p>'}`;
  }
  function marketHTML(d) {
    if (!d.trading) return `<div class="panel-card dm-card"><h3>${esc(d.label)} · 휴장일</h3><p class="dm-muted">이날은 한국 주식시장이 열리지 않았어요. 이날 나온 뉴스는 <a href="${link('/hot-topics?date=' + d.date)}#by-date">날짜별 이슈</a>에서 볼 수 있어요.</p>${kwHTML(d, 4)}</div>`;
    const F = d.flows || {}, fr = (name, x) => x ? `<tr><th>${name}</th><td class="num ${tone(x.personal)}">${eok(x.personal)}</td><td class="num ${tone(x.foreign)}">${eok(x.foreign)}</td><td class="num ${tone(x.institution)}">${eok(x.institution)}</td></tr>` : '';
    return `<div class="panel-card dm-card">
      <h3>${esc(d.label)} 시장 정리 <button type="button" class="tts-btn" data-read="#dm-read" aria-pressed="false">🔊 소리로 듣기</button></h3><div id="dm-read" class="sr-only">${esc(spoken(d))}</div>
      <div class="dm-stats">${statCard('코스피', d.kospi)}${statCard('코스닥', d.kosdaq)}${statCard('원/달러 환율', d.fx)}</div>
      ${d.flows ? `<h4>투자자별 매매 금액 <small>(순매수, 억 원)</small></h4>${window.lockBar ? lockBar('개인·외국인·기관 순매수 금액은 회원에게 보여요.') : ''}<div class="an-scroll"><table class="an-table dm-table dm-flow mlock-t"><thead><tr><th>시장</th><th>개인</th><th>외국인</th><th>기관</th></tr></thead><tbody>${fr('코스피', F.kospi)}${fr('코스닥', F.kosdaq)}</tbody></table></div>` : ''}
      ${healthHTML(d)}
      ${d.caps?.length ? `<h4>시가총액 상위 10종목 <small>(코스피, 이날 종가)</small></h4><div class="an-scroll"><table class="an-table dm-table"><thead><tr><th>종목</th><th>종가</th><th>등락률</th></tr></thead><tbody>${d.caps.map(c => `<tr><th><a href="${link('/?code=' + c.code)}#analysis">${esc(c.name)}</a></th><td class="num">${won(c.close)}원</td><td class="num ${tone(c.ratio)}">${pct(c.ratio)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${kwHTML(d, 6)}
      ${d.news?.length ? `<h4>이날의 주요 뉴스</h4><ul class="dn-list">${d.news.slice(0, 6).map(newsLi).join('')}</ul><a class="link-more" href="${link('/hot-topics?date=' + d.date)}#by-date">이날 이슈 전체 보기 ›</a>` : ''}
      <p class="dm-src">출처: 네이버 증권 공개 자료 · ${d.final ? '확정' : '자동 갱신 중'} · 지수·환율·종가는 그날 마감 기준, 장중에는 현재값이에요.</p>
    </div>`;
  }
  const kwHTML = (d, n) => d.keywords?.length ? `<h4>이날 많이 나온 이슈 <small>(뉴스 제목 ${d.newsCount}건 기준)</small></h4><div class="kw-chips">${d.keywords.slice(0, n).map(k => `<span class="kw">#${esc(k.word)} <small>${k.n}건</small></span>`).join('')}</div>` : '';

  // ---------- 날짜별 이슈 (뉴스 중심) ----------
  // 매일 나오는 낱말(지수 이름 등)은 '이슈'가 아니라서 빼고 고름
  const PLAIN = new Set(['코스피', '코스닥', '증시', '주가', '종목', '목표', '주식', '국내', '시장', '투자']);
  const more = (label, n, inner, cls = '', unit = '건') => n > 0 ? `<details class="more-box ${cls}"><summary>＋ ${label} <small>${n}${unit}</small></summary>${inner}</details>` : '';
  function issuesHTML(d) {
    const kws = (d.keywords || []).filter(k => !PLAIN.has(k.word) && k.items?.length);
    const top = kws.slice(0, 3), rest = kws.slice(3);
    const head = `<div class="di-head"><h3>${esc(d.label)}</h3>${d.trading && d.kospi ? `<span class="di-idx">코스피 <b class="${tone(d.kospi.change)}">${pct(d.kospi.ratio)}</b> · 코스닥 <b class="${tone(d.kosdaq?.change)}">${pct(d.kosdaq?.ratio)}</b></span>` : '<span class="di-idx">휴장일</span>'}<button type="button" class="tts-btn" data-read="#di-read" aria-pressed="false">🔊 핵심 이슈 듣기</button><div id="di-read" class="sr-only">${esc(d.label + ' 핵심 이슈입니다. ' + top.map((k, i) => `${i + 1}번, ${k.word}. ${k.items[0].title}`).join('. '))}</div></div>`;
    if (!top.length) return head + `<div class="panel-card di-all"><ul class="dn-list">${(d.news || []).slice(0, 5).map(newsLi).join('') || '<li class="empty">이날은 정리할 뉴스가 없어요.</li>'}</ul></div>`;
    const card = (k, i) => `<article class="panel-card key-issue"><div class="ki-top"><span class="ki-no">${i + 1}</span><h4>#${esc(k.word)}</h4><small>관련 기사 ${k.n}건</small></div>
      <a class="ki-main" href="${esc(k.items[0].link)}" target="_blank" rel="noopener noreferrer">${esc(k.items[0].title)}<small>${esc(k.items[0].press)} · ${esc(KTime.hmStr(k.items[0].time))}</small></a>
      ${more('관련 기사 더 보기', k.items.length - 1, `<ul class="dn-list">${k.items.slice(1).map(newsLi).join('')}</ul>`)}</article>`;
    const restHTML = rest.map(k => `<div class="ki-rest"><h5>#${esc(k.word)} <small>${k.n}건</small></h5><ul class="dn-list">${k.items.slice(0, 2).map(newsLi).join('')}</ul></div>`).join('');
    return `${head}<div class="key-issues">${top.map(card).join('')}</div>
      <div class="more-row">${more('다른 이슈 더 보기', rest.length, restHTML, 'big', '개')}${more('이날 뉴스 전체 보기', d.news?.length || 0, `<ul class="dn-list">${(d.news || []).map(newsLi).join('')}</ul>`, 'big')}</div>
      <p class="dm-src">뉴스 출처: 네이버 증권 주요 뉴스. 제목을 누르면 언론사 원문으로 이동해요. 이슈 순서는 기사 제목에 많이 나온 낱말을 자동으로 센 것이에요.</p>`;
  }

  async function mountArchive(navId, bodyId, render, param = 'date') {
    const nav = $(navId), body = $(bodyId); if (!nav || !body) return;
    body.innerHTML = '<p class="empty">불러오는 중…</p>';
    let L; try { L = await list(); } catch (e) { body.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    const today = L.today, min = addDays(today, -30), info = date => L.days.find(d => d.date === date);
    const wanted = new URL(location.href).searchParams.get(param);
    let sel = wanted && wanted >= min && wanted <= today ? wanted : today;
    const pick = async date => { sel = date; dayNav(nav, sel, today, min, info(sel), pick); body.innerHTML = '<p class="empty">불러오는 중… (처음 여는 날짜는 몇 초 걸릴 수 있어요)</p>';
      try { const d = await day(date); if (sel === date) body.innerHTML = render(d); } catch (e) { body.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
      const u = new URL(location.href); if (date === today) u.searchParams.delete(param); else u.searchParams.set(param, date); history.replaceState(null, '', u); };
    pick(sel);
  }
  // 홈: 최근 거래일 두 날의 요약 카드
  async function homeCards() {
    const host = $('home-market-list'); if (!host) return;
    try { const L = await list(), dates = L.days.filter(d => d.trading).slice(0, 2);
      const ds = await Promise.all(dates.map(d => day(d.date)));
      host.innerHTML = ds.map((d, i) => `<a class="panel-card research-highlight" href="${link('/research?date=' + d.date)}"><span class="research-cover"><img src="/assets/img/study-${i ? 'notes' : 'brief'}.svg" alt="" width="160" height="100" loading="lazy"><b>${short(d.date)}</b></span><span class="research-copy"><small>${esc(d.label)}${i ? '' : ' · 가장 최근'}</small><strong>코스피 <span class="${tone(d.kospi?.change)}">${pct(d.kospi?.ratio)}</span> · 코스닥 <span class="${tone(d.kosdaq?.change)}">${pct(d.kosdaq?.ratio)}</span></strong><span>${d.keywords?.slice(0, 4).map(k => '#' + esc(k.word)).join(' ') || ''}</span><em>시장 정리 보기 ›</em></span></a>`).join('');
    } catch { host.innerHTML = '<p class="empty">시장 정리를 불러오지 못했어요.</p>'; }
  }
  document.addEventListener('DOMContentLoaded', () => {
    mountArchive('dm-days', 'dm-body', marketHTML);
    mountArchive('di-days', 'di-body', issuesHTML);
    homeCards();
  });
})();
