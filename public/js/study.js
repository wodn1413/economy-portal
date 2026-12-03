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
  async function loadTheme() {
    const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
    const EV = (window.ECONOMIC_CALENDAR?.events || []).filter(e => e.start >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 8);
    const dday = d => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); return n === 0 ? '오늘' : 'D-' + n; };
    $('th-events').innerHTML = EV.length ? EV.map(e => `<div class="th-ev"><span class="th-dday">${dday(e.start)}</span><time>${+e.start.slice(5, 7)}/${+e.start.slice(8, 10)}</time><div><b>${esc(e.title)}</b><small>${esc(e.country)} · ${esc(e.timeLabel)} · ${esc(e.kind)}</small></div></div>`).join('') + '<a class="link-more" href="/calendar">경제 달력 전체 보기 ›</a>'
      : '<p class="empty">등록된 다가오는 일정이 없어요. <a href="/calendar">경제 달력</a>을 확인해 주세요.</p>';
    try {
      const r = await fetch('/.netlify/functions/daily-issues?themes=1'); if (!r.ok) throw 0; const T = await r.json();
      const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
      $('th-basis').textContent = `${md(T.from)} ~ ${md(T.to)} 최근 7일 동안 뉴스 제목에 나온 횟수예요. 괄호 안은 그 전 7일과 비교한 변화예요.`;
      const max = Math.max(1, ...T.themes.map(t => t.now));
      $('th-list').innerHTML = T.themes.map((t, i) => { const diff = t.now - t.prev;
        return `<article class="panel-card th-card"><div class="th-top"><span class="th-rank">${i + 1}</span><h4>${esc(t.name)}</h4><span class="th-n">${t.now}건 <small class="${tone(diff)}">(${diff > 0 ? '▲' + diff : diff < 0 ? '▼' + Math.abs(diff) : '변화 없음'})</small></span></div>
          <div class="th-bar"><i style="width:${Math.round(t.now / max * 100)}%"></i></div><p class="th-desc">${esc(t.desc)}</p>
          ${t.items.length ? `<ul class="dn-list">${t.items.map(n => `<li><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><span class="dn-time">${md(n.date)}</span><span class="dn-title">${esc(n.title)}</span><small>${esc(n.press)}</small></a></li>`).join('')}</ul>` : ''}</article>`; }).join('') || '<p class="empty">자료가 아직 없어요.</p>';
    } catch { $('th-list').innerHTML = '<p class="empty">테마 자료를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>'; }
  }

  // ---------- 미국은 현재 ----------
  const HELP = { '.INX': '미국 대표 500개 기업', '.IXIC': '기술주가 많은 시장', '.DJI': '미국 대표 30개 기업', '.SOX': '미국 반도체 기업 모음', '.VIX': '"공포지수" · 높을수록 불안이 큼' };
  const MHELP = { '미국 국채 10년 금리': '미국 시장금리의 기준. 오르면 돈 빌리는 비용이 커져요', '달러인덱스': '여러 나라 돈과 비교한 달러 가치', '국제유가(WTI)': '미국 원유 가격 (달러/배럴)', '원/달러 환율': '1달러를 사는 데 드는 원화' };
  const nyTime = at => { if (!at) return ''; const d = new Date(at); return isNaN(d) ? '' : new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d) + ' (한국시간)'; };
  async function loadUS() {
    const host = $('us-body');
    try {
      const r = await fetch('/.netlify/functions/us-market'); if (!r.ok) throw 0; const U = await r.json();
      const open = U.indices.some(x => x.status === 'OPEN'), at = U.indices[0]?.at;
      const card = x => { const dg = x.price < 20 ? 3 : 2; return `<div class="us-stat"><small>${esc(x.name)}</small><b>${fmt(x.price, dg)}</b><span class="${tone(x.change)}">${arrow(x.change)} ${fmt(Math.abs(x.change), dg)} (${pct(x.ratio)})</span><em>${esc(HELP[x.code] || MHELP[x.name] || '')}</em></div>`; };
      host.innerHTML = `<p class="us-status"><span class="${open ? 'us-open' : 'us-closed'}">${open ? '● 미국 장 열림' : '미국 장 마감'}</span> ${esc(nyTime(at))} 기준 · 미국 장은 한국시간 밤 11시 30분(서머타임 때 10시 30분)에 열려요.</p>
        <h3 class="study-h">미국 대표 지수</h3><div class="us-grid">${U.indices.map(card).join('')}</div>
        <h3 class="study-h">금리 · 달러 · 유가</h3><div class="us-grid">${U.macro.map(card).join('')}</div>
        ${U.stocks.length ? `<h3 class="study-h">미국 대형 기술주 <small>(시가총액이 큰 기업 · 달러)</small></h3><div class="panel-card an-scroll"><table class="an-table dm-table us-table"><thead><tr><th>기업</th><th>주가($)</th><th>등락률</th></tr></thead><tbody>${U.stocks.map(s => `<tr><th>${esc(s.name)}</th><td class="num">${fmt(s.price)}</td><td class="num ${tone(s.ratio)}">${pct(s.ratio)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${U.news.length ? `<h3 class="study-h">미국 관련 뉴스</h3><div class="panel-card di-all"><ul class="dn-list">${U.news.map(n => `<li><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><span class="dn-time">${esc(n.when)}</span><span class="dn-title">${esc(n.title)}</span><small>${esc(n.press)}</small></a></li>`).join('')}</ul></div>` : ''}
        <p class="legal-note">출처: 네이버 증권 공개 자료. 미국 시세는 거래소 사정에 따라 늦게 반영될 수 있어요. 정보 제공용이며 특정 종목을 추천하지 않아요.</p>`;
    } catch { host.innerHTML = '<p class="empty">미국 시장 자료를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>'; }
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('.study-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab, true); });
    show(new URL(location.href).searchParams.get('tab'), false);
  });
})();
