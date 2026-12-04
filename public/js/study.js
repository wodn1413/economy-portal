// 공부방: 보조지표 보는 방법 · 앞으로 있을 테마 · 미국은 현재 (정보·교육용, 종목 추천 없음)
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tone = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
  const arrow = v => v > 0 ? '▲' : v < 0 ? '▼' : '';
  const pct = v => `${v > 0 ? '+' : ''}${Number(v).toFixed(2)}%`;
  const fmt = (v, d = 2) => Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const TABS = ['indicator', 'theme', 'us'], loaded = {};
  function show(tab, push) {
    if (!TABS.includes(tab)) tab = 'indicator';
    for (const t of TABS) { $('t-' + t).setAttribute('aria-selected', String(t === tab)); $('p-' + t).hidden = t !== tab; }
    if (push) { const u = new URL(location.href); u.searchParams.set('tab', tab); u.hash = ''; history.replaceState(null, '', u); }
    if (!loaded[tab]) { loaded[tab] = true; if (tab === 'theme') loadTheme(); if (tab === 'us') loadUS(); }
  }
  // 회원이면 5~10번 설명 열기 (account.js 가 로그인 상태를 알려줌)
  const prevHook = window.onMemberChange;
  window.onMemberChange = s => { prevHook?.(s); document.body.classList.toggle('is-member', Boolean(s?.authenticated && s.member?.nickname)); };

  // ---------- 앞으로 있을 테마 ----------
  // 일정별 "시장이 보는 포인트" (사실 설명, 방향 예측 없음)
  const WATCH = {
    'us-jobs': ['비농업 고용자 수 증감', '실업률', '시간당 평균임금(전년 대비)'],
    'fomc-dec': ['기준금리 결정(동결·인상·인하)', '점도표 — 위원들이 예상하는 내년 말 금리', '의장 기자회견의 물가·고용 평가'],
    'kr-expiry-dec': ['코스피200 선물·옵션 최종 거래일(3·6·9·12월 둘째 목요일)', '장 마감 동시호가 때 대형주 거래 급증 가능', '프로그램 매매(차익 거래) 청산 규모'],
    'xmas-close': ['한국·미국 증시 모두 하루 휴장', '전후로 거래량이 줄어드는 경향'],
    'kr-last-day': ['올해 마지막 거래일 — 다음 날은 휴장', '연말 종가가 각종 연간 수익률 계산의 기준이 됨', '대주주 양도세 기준(보유 금액 판단일) 관련 매도 뉴스가 많아지는 시기'],
    'kr-yearend-close': ['한국 증시 휴장 — 1월 2일 개장', '해외 증시는 정상 거래하는 곳이 많음'],
  };
  const KIND = { '통화정책': ['금리 결정과 향후 방향에 대한 표현', '채권 금리·환율 반응'], '지표': ['시장 예상치와 실제 발표치의 차이', '금리 전망 변화'], '실적': ['매출·영업이익의 예상치 대비 결과', '다음 분기 가이던스'], '시장': ['거래 일정 변화', '거래량 변동'], '휴장': ['거래 없음'] };
  const spark = (arr, max) => `<span class="tm-spark" aria-hidden="true">${arr.map(v => v == null ? '<i class="na"></i>' : `<i style="height:${Math.max(6, Math.round(v / max * 100))}%"></i>`).join('')}</span>`;
  async function loadTheme() {
    const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
    const WD = ['일', '월', '화', '수', '목', '금', '토'];
    const EV = (window.ECONOMIC_CALENDAR?.events || []).filter(e => e.start >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 8);
    const dday = d => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); return n === 0 ? '오늘' : n === 1 ? '내일' : 'D-' + n; };
    $('th-events').innerHTML = EV.length ? EV.map(e => { const pts = WATCH[e.id] || KIND[e.kind] || [];
      return `<div class="th-ev"><div class="th-ev-d"><span class="th-dday">${dday(e.start)}</span><time>${+e.start.slice(5, 7)}/${+e.start.slice(8, 10)} (${WD[new Date(e.start + 'T00:00:00Z').getUTCDay()]})</time></div><div class="th-ev-b"><b>${esc(e.title)}</b><small>${esc(e.country)} · ${esc(e.timeLabel)} · ${esc(e.kind)}</small>${pts.length ? `<ul class="th-watch"><li class="h">시장이 보는 포인트</li>${pts.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</div></div>`; }).join('') + '<a class="link-more" href="/calendar">경제 달력 전체 보기 ›</a>'
      : '<p class="empty">등록된 일정이 없어요. <a href="/calendar">경제 달력</a>을 확인해 주세요.</p>';
    try {
      const r = await fetch('/.netlify/functions/daily-issues?themes=1'); if (!r.ok) throw 0; const T = await r.json();
      const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
      $('th-basis').innerHTML = `${md(T.from)} ~ ${md(T.to)} 네이버 증권 주요 뉴스 <b>${T.total7.toLocaleString('ko-KR')}건</b>의 제목을 테마 낱말로 분류했어요. <b>점유율</b>은 전체 기사 중 그 테마 기사의 비율, <b>관심 변화</b>는 하루 평균 기사 수를 그 전 기간과 비교한 값이에요.`;
      const max = Math.max(1, ...T.themes.flatMap(t => t.daily.filter(v => v != null)));
      const ret = v => `<b class="${tone(v)}">${pct(v)}</b>`;
      $('th-list').innerHTML = (window.lockBar ? lockBar('테마 이름·기사 수·관련 기사는 보이고 <b>관심 변화와 대표 종목 등락</b>은 회원에게 보여요.') : '') + `<div class="tm-head" aria-hidden="true"><span>#</span><span>테마</span><span>최근 7일 기사</span><span>관심 변화</span><span>14일 추이</span><span>대표 종목 5일 평균</span></div>` + T.themes.map((t, i) => {
        const avg5 = t.stocks?.length ? t.stocks.reduce((s, x) => s + x.d5, 0) / t.stocks.length : null;
        return `<details class="tm-row"${i === 0 ? ' open' : ''}><summary>
          <span class="tm-rank">${i + 1}</span><span class="tm-name">${esc(t.name)}</span>
          <span class="tm-n"><b>${t.now}건</b><small>점유율 ${t.share}%</small></span>
          <span class="tm-chg mv">${t.chg == null ? '<small>비교 자료 없음</small>' : `<b class="${tone(t.chg)}">${t.chg > 0 ? '▲' : t.chg < 0 ? '▼' : ''} ${Math.abs(t.chg)}%</b><small>하루 ${t.avgNow}건 ← ${t.avgPrev}건</small>`}</span>
          ${spark(t.daily, max)}
          <span class="tm-ret mv">${avg5 == null ? '<small>해당 없음</small>' : ret(avg5)}</span>
          <span class="tm-open" aria-hidden="true"></span></summary>
          <div class="tm-body"><p class="tm-desc">${esc(t.desc)}</p>
            ${t.stocks?.length ? `<div class="tm-stocks"><h5>대표 종목 등락 <small>(시가총액이 큰 관련 상장사 · ${md(t.stocks[0].at)} 종가 기준 · 추천 아님)</small></h5><table class="an-table tm-table mlock-t"><thead><tr><th>종목</th><th>종가</th><th>1일</th><th>5일</th><th>20일</th></tr></thead><tbody>${t.stocks.map(x => `<tr><th scope="row"><a href="/?code=${x.code}#analysis">${esc(x.name)}</a></th><td>${x.close.toLocaleString('ko-KR')}</td><td>${ret(x.d1)}</td><td>${ret(x.d5)}</td><td>${ret(x.d20)}</td></tr>`).join('')}</tbody></table></div>` : ''}
            ${t.items.length ? `<h5>최근 관련 기사</h5><ul class="dn-list">${t.items.map(n => `<li><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><span class="dn-time">${md(n.date)}</span><span class="dn-title">${esc(n.title)}</span><small>${esc(n.press)}</small></a></li>`).join('')}</ul>` : ''}
          </div></details>`; }).join('');
    } catch { $('th-list').innerHTML = '<p class="empty">테마 자료를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>'; }
  }

  // ---------- 미국은 현재 ----------
  // 미국 지표 ↔ 한국 증시 연결고리 (일반적으로 알려진 관계 · 인과나 예측이 아님)
  const LINK = [
    ['.SOX', '필라델피아 반도체', [['005930', '삼성전자'], ['000660', 'SK하이닉스']], '같은 업종 — 메모리 가격·AI 반도체 수요 같은 공통 재료에 함께 반응하는 경우가 많아요.'],
    ['.IXIC', '나스닥 종합', [['035420', 'NAVER'], ['035720', '카카오']], '기술·성장주 비중이 커서 금리 변화에 민감한 종목군끼리 비교돼요.'],
    ['.INX', 'S&P 500', [['005380', '현대차'], ['105560', 'KB금융']], '미국 경기 전반 — 수출주·금융주의 투자 심리와 함께 언급돼요.'],
  ];
  const nyTime = at => { if (!at) return ''; const d = new Date(at); return isNaN(d) ? '' : new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d) + ' (한국시간)'; };
  const bp = v => v == null ? '—' : `${v > 0 ? '+' : ''}${Math.round(v * 100)}bp`;
  async function loadUS() {
    const host = $('us-body');
    try {
      const [U, KQ] = await Promise.all([
        fetch('/.netlify/functions/us-market').then(r => r.ok ? r.json() : Promise.reject(0)),
        fetch('/.netlify/functions/market-quotes?codes=' + [...new Set(LINK.flatMap(l => l[2].map(x => x[0])))].join(',')).then(r => r.ok ? r.json() : { quotes: [] }).catch(() => ({ quotes: [] })),
      ]);
      const open = U.indices.some(x => x.status === 'OPEN'), at = U.indices[0]?.at, IX = Object.fromEntries(U.indices.map(x => [x.code, x])), KR = Object.fromEntries((KQ.quotes || []).map(q => [q.code, q]));
      const card = (x, help) => { const dg = x.price < 20 ? 3 : 2; return `<div class="us-stat"><small>${esc(x.name)}</small><b>${fmt(x.price, dg)}</b><span class="${tone(x.change)}">${arrow(x.change)} ${fmt(Math.abs(x.change), dg)} (${pct(x.ratio)})</span>${help ? `<em>${help}</em>` : ''}</div>`; };
      const IH = { '.INX': '미국 대형주 500개 · 시가총액 가중', '.IXIC': '나스닥 상장 전 종목 · 기술주 비중 큼', '.DJI': '대표 30개 기업 · 주가 가중(가격이 큰 종목 영향 큼)', '.SOX': '반도체 설계·장비·생산 30개 기업', '.VIX': 'S&P 500 지수 옵션 가격으로 계산한 향후 30일 예상 변동성 · 20 위면 불안이 큰 편으로 봄' };
      const MH = { '달러인덱스': '유로·엔·파운드 등 6개 통화 대비 달러 가치', '국제유가(서부텍사스유)': '미국 서부텍사스산 원유 · 달러/배럴', '원/달러 환율': '1달러당 원화 · 오르면 원화 약세', '미국 국채 10년 금리': '' };
      const R = U.rates || {}, RL = Object.fromEntries((R.list || []).map(x => [x.code, x]));
      const rrow = (code, note) => { const x = RL[code]; return x ? `<tr><th scope="row">${esc(x.name)}</th><td>${x.price.toFixed(3)}%</td><td class="${tone(x.change)}">${bp(x.change)}</td><td class="free">${note}</td></tr>` : ''; };
      const srow = (name, v, note) => v == null ? '' : `<tr class="us-spread"><th scope="row">${name}</th><td>${v > 0 ? '+' : ''}${v.toFixed(2)}%p</td><td>${v < 0 ? '<b class="down">역전</b>' : '정상'}</td><td class="free">${note}</td></tr>`;
      const linkRows = LINK.map(([code, name, ks, why]) => { const u = IX[code]; if (!u) return '';
        return `<tr><th scope="row">${name}<small class="${tone(u.ratio)}">${pct(u.ratio)}</small></th><td>${ks.map(([c, n]) => { const q = KR[c]; return `<a href="/?code=${c}#analysis">${n}</a> ${q ? `<b class="mv ${tone(q.ratio)}">${pct(q.ratio)}</b>` : '—'}`; }).join('<br>')}</td><td>${why}</td></tr>`; }).join('');
      host.innerHTML = `<p class="us-status"><span class="${open ? 'us-open' : 'us-closed'}">${open ? '● 미국 장 열림' : '미국 장 마감'}</span> ${esc(nyTime(at))} 기준 · 정규장은 한국시간 23:30~06:00(서머타임 22:30~05:00).</p>
        <h3 class="study-h">미국 대표 지수</h3><div class="us-grid">${U.indices.map(x => card(x, IH[x.code])).join('')}</div>
        <h3 class="study-h">금리 구조 <small>· 국채 금리와 장단기 금리차</small></h3>${window.lockBar ? lockBar('구분과 설명은 보이고 <b>금리 수치와 변화</b>는 회원에게 보여요.') : ''}
        <div class="panel-card an-scroll"><table class="an-table us-rates mlock-t"><thead><tr><th>구분</th><th>금리</th><th>변화</th><th>무엇을 보나</th></tr></thead><tbody>
          ${rrow('US2YT=RR', '기준금리 전망에 가장 민감한 단기 금리')}
          ${rrow('US10YT=RR', '주택담보대출·회사채 등 장기 자금 비용의 기준. 오르면 성장주의 미래 이익 가치가 낮게 평가되는 경향')}
          ${srow('미국 10년 − 2년', R.us10_2, '음수(역전)는 단기 금리가 장기보다 높은 상태 — 과거 경기 둔화 전에 자주 나타났다는 연구가 있어요(시점은 제각각)')}
          ${rrow('KR3YT=RR', '한국은행 기준금리 전망을 반영하는 대표 단기물')}
          ${rrow('KR10YT=RR', '국내 장기 시장금리의 기준')}
          ${srow('한국 10년 − 3년', R.kr10_3, '한국의 장단기 금리차')}
          ${R.kr_us10 == null ? '' : `<tr class="us-spread"><th scope="row">한국 10년 − 미국 10년</th><td>${R.kr_us10 > 0 ? '+' : ''}${R.kr_us10.toFixed(2)}%p</td><td>${R.kr_us10 < 0 ? '미국이 높음' : '한국이 높음'}</td><td class="free">금리차가 클수록 달러 자산의 이자 매력이 커져 환율·외국인 자금 흐름과 함께 언급돼요</td></tr>`}
        </tbody></table><p class="us-note">bp(베이시스포인트) = 0.01%p. 변화는 직전 거래일 대비.</p></div>
        <h3 class="study-h">달러 · 원자재</h3><div class="us-grid">${U.macro.filter(x => x.name !== '미국 국채 10년 금리').map(x => card(x, MH[x.name])).join('')}</div>
        <h3 class="study-h">한국 증시와의 연결고리 <small>· 전날 밤 미국 → 오늘 한국</small></h3>${window.lockBar ? lockBar('어떤 종목을 함께 보는지는 보이고 <b>국내 종목 등락률</b>은 회원에게 보여요.') : ''}
        <div class="panel-card an-scroll"><table class="an-table us-link"><thead><tr><th>미국 지수(전일)</th><th>함께 비교되는 국내 종목(오늘)</th><th>왜 함께 보나</th></tr></thead><tbody>${linkRows}</tbody></table>
        <p class="us-note">미국 장이 한국시간 새벽에 끝나므로, 미국의 "어제" 움직임이 한국의 "오늘" 장에 반영되는 시간 순서예요. 같은 방향으로 움직이지 않는 날도 많고, 인과 관계를 뜻하지 않아요.</p></div>
        ${U.stocks.length ? `<h3 class="study-h">미국 대형 기술주 <small>· 달러 기준</small></h3><div class="panel-card an-scroll"><table class="an-table dm-table us-table"><thead><tr><th>기업</th><th>주가($)</th><th>등락률</th></tr></thead><tbody>${U.stocks.map(x => `<tr><td>${esc(x.name)}</td><td>${fmt(x.price)}</td><td class="${tone(x.ratio)}">${arrow(x.ratio)} ${pct(x.ratio)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${U.news.length ? `<h3 class="study-h">미국 관련 뉴스</h3><div class="panel-card di-all"><ul class="dn-list">${U.news.slice(0, 5).map(n => `<li><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><span class="dn-time">${esc(n.when)}</span><span class="dn-title">${esc(n.title)}</span><small>${esc(n.press)}</small></a></li>`).join('')}</ul>${U.news.length > 5 ? `<details class="more-box"><summary>＋ 더 보기 <small>${U.news.length - 5}건</small></summary><ul class="dn-list">${U.news.slice(5).map(n => `<li><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><span class="dn-time">${esc(n.when)}</span><span class="dn-title">${esc(n.title)}</span><small>${esc(n.press)}</small></a></li>`).join('')}</ul></details>` : ''}</div>` : ''}
        <p class="legal-note">출처: 네이버 증권 공개 자료. 해외 시세는 지연될 수 있어요. 지표 간 관계는 일반적으로 알려진 설명이며 예측이나 투자 권유가 아니에요.</p>`;
    } catch { host.innerHTML = '<p class="empty">미국 시장 자료를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>'; }
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('.study-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab, true); });
    show(new URL(location.href).searchParams.get('tab'), false);
  });
})();
