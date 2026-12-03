// 페이지 렌더링: 티커·핫토픽·피드·리모컨·자료실(잠금)·달력·뉴스
'use strict';
const D = window.SITE_DATA, publicStudy = window.STUDY_DATA;
let R = publicStudy, studyUnlocked = false, openDocIndex = null, openNewsId = null, selectedDate = R.days.at(-1)?.date;
let homeTab = '전체', homeLimit = 6, newsCategory = '전체', newsSearch = '';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const page = document.body.dataset.page;
const timeFmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false });
const dateFmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit' });

// ---------- 티커 ----------
// 시장 지수 줄은 ticker-live.js 가 실시간 값으로 채움

// ---------- 기사 모음 ----------
const allNews = () => window.NEWS_ITEMS || [];
const byTag = t => allNews().filter(a => a.tag === t || a.tags?.includes(t));
const findNews = id => allNews().find(a => a.id === id);
const scraps = () => { try { return JSON.parse(localStorage.getItem('si-saved-news') || '[]'); } catch { return []; } };
function toggleSaveNews() {
  if (openNewsId === null) return; let list = scraps();
  list = list.includes(openNewsId) ? list.filter(x => x !== openNewsId) : [...list, openNewsId];
  localStorage.setItem('si-saved-news', JSON.stringify(list)); showToast(list.includes(openNewsId) ? '스크랩했습니다.' : '스크랩을 해제했습니다.'); $('save-news-btn').textContent = list.includes(openNewsId) ? '★ 스크랩됨' : '☆ 스크랩';
}
function openNews(id) {
  const a = findNews(id); if (!a) return; openNewsId = id;
  $('rd-tag').textContent = a.tag || a.category; $('rd-title').textContent = a.title; $('rd-meta').textContent = `${a.press || a.author || '네이버 뉴스'} · ${a.date}`;
  $('save-news-btn').textContent = scraps().includes(id) ? '★ 스크랩됨' : '☆ 스크랩';
  $('rd-body').innerHTML = (a.body?.length ? a.body.map(p => `<p>${esc(p)}</p>`).join('') : `<p>${esc(a.summary)}</p>`) + (a.url ? `<p><a class="btn btn-ghost btn-sm" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">원문 기사 보기 ↗</a></p>` : '');
  const d = $('news-reader'); if (!d.open) d.showModal();
  history.replaceState(null, '', '#news-' + id);
}
function closeNews() { $('news-reader').close(); openNewsId = null; history.replaceState(null, '', location.pathname + location.search); }
async function copyNewsLink() { try { await navigator.clipboard.writeText(location.href); showToast('이 뉴스의 링크를 복사했습니다.'); } catch { showToast('주소창의 링크를 복사해주세요.'); } }
function kakaoShareNews() { const a = findNews(openNewsId); if (a) window.kakaoShare?.({ title: a.title, description: a.summary, url: location.href }); }
const feedRow = a => { const at = a.publishedAt || Date.parse(a.date); return `<button class="feed-item" onclick="openNews(${a.id})"><span class="feed-time">${a.publishedAt ? timeFmt.format(at) : '해설'}<br><small>${Number.isFinite(at) ? dateFmt.format(at) : ''}</small></span><span><h4>${esc(a.title)}</h4><p>${esc(a.summary)}</p><span class="feed-meta"><b>${esc(a.tag || a.category)}</b>${esc(a.press || a.author || '네이버 뉴스')}</span></span></button>`; };

// ---------- 홈 ----------
function drawIssueLead() {
  const host = $('issue-lead'); if (!host) return;
  const main = byTag('주요 뉴스'), lead = main[0];
  if (!lead) { host.innerHTML = '<p class="empty">오늘의 주요 뉴스를 불러오는 중이에요…</p>'; return; }
  const more = main.slice(1, 3);
  host.innerHTML = `<span class="tag">오늘의 주요 뉴스</span> <button type="button" class="tts-btn" data-read="#issue-lead h3,#issue-lead .lead-more" aria-pressed="false">🔊 소리로 듣기</button><h3>${esc(lead.title)}</h3><p>${esc(lead.summary)}</p><p class="lead-src">${esc(lead.press)} · ${esc(lead.date)}</p>${more.length ? `<ul class="lead-more">${more.map(a => `<li><button onclick="openNews(${a.id})">${esc(a.title)}<small>${esc(a.press)}</small></button></li>`).join('')}</ul>` : ''}<button class="btn" onclick="openNews(${lead.id})">자세히 보기 →</button>`;
  const st = $('issue-src'); if (st) st.textContent = '뉴스 출처: 네이버 증권 주요 뉴스 · 제목·요약만 보여드리고 원문은 언론사 기사로 연결돼요.';
}
function homeFeedRows() {
  return allNews().filter(a => homeTab === '전체' || a.tags?.includes(homeTab) || (homeTab === '반도체' && /삼성전자|하이닉스|반도체|엔비디아|HBM|메모리/.test(a.title + a.summary)) || a.category === homeTab || a.categories?.includes(homeTab))
    .sort((a, b) => (b.publishedAt || Date.parse(b.date) || 0) - (a.publishedAt || Date.parse(a.date) || 0));
}
function filterHomeNews(v) { homeTab = v; homeLimit = 6; drawHomeFeed(); }
function moreHomeNews() { homeLimit += 6; drawHomeFeed(); }
function drawHomeFeed() {
  const host = $('home-feed'); if (!host) return;
  document.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === homeTab)));
  const rows = homeFeedRows(); host.innerHTML = rows.slice(0, homeLimit).map(feedRow).join('') || '<p class="empty">표시할 뉴스가 없습니다.</p>';
  $('home-feed-more').hidden = rows.length <= homeLimit;
}
function drawIssueRank() { const host = $('issue-rank'); if (!host) return; const list = byTag('많이 본 뉴스').slice(0, 5); host.innerHTML = list.map((a, i) => `<button onclick="openNews(${a.id})"><i>${i + 1}</i><span>${esc(a.title)}</span></button>`).join('') || '<p class="empty">불러오는 중…</p>'; }
let quoteIndex = 0;
function pickQuote(i) { quoteIndex = i; drawQuote(); }
function drawQuote() {
  const host = $('quote-cards'); if (!host) return;
  document.querySelectorAll('[data-stock]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.stock) === quoteIndex)));
  const s = D.radar[quoteIndex];
  host.innerHTML = `<div class="radar"><small style="color:var(--muted)">${esc(s.code)} · ${esc(D.quotes.find(q => q.name === s.name)?.asOf || '')}</small><div><span class="price">${esc(s.price)}</span><span class="chg ${s.tone}">${esc(s.change)}</span></div><dl>${s.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
}
function drawHomeNewsCards() {
  const host = $('home-news-grid'); if (!host) return;
  const cats = ['경제·증시', '글로벌', '정치', '사회이슈'];
  host.innerHTML = cats.map(c => { const a = allNews().filter(x => x.category === c || x.categories?.includes(c)).sort((a, b) => (b.publishedAt || Date.parse(b.date) || 0) - (a.publishedAt || Date.parse(a.date) || 0))[0]; return a ? `<button class="panel-card news-card" onclick="openNews(${a.id})"><small>${esc(c)}</small><h3>${esc(a.title)}</h3><p>${esc(a.summary)}</p></button>` : ''; }).join('');
}

// ---------- 자료실 ----------
const materialEdition = d => `${d.pages || ''}쪽 · ${d.tag}`;
function drawHomeMarket() {
  const host = $('home-market-list'); if (!host || window.DAILY_HOME) return; const day = R.days.find(d => d.date === selectedDate) || R.days.at(-1); if (!day) return;
  host.innerHTML = day.docs.slice(0, 2).map((d, i) => `<button class="panel-card research-highlight" onclick="location.href=pageURL('/research',{date:'${day.date}'})"><span class="research-cover"><img src="/assets/img/study-${i ? 'notes' : 'brief'}.svg" alt="" loading="lazy"><b>${i ? '공부 노트' : '시장 정리'}</b></span><span class="research-copy"><small>${esc(day.label)} · ${esc(materialEdition(d))}</small><strong>${esc(d.title)}</strong><span>${esc(d.description)}</span><em>${studyUnlocked ? '전체 열람' : '상단 미리보기'} ↗</em></span></button>`).join('');
}
function drawHomeStudy() {
  const host = $('home-study-list'); if (!host) return;
  host.innerHTML = R.materials.slice(0, 3).map((d, i) => `<button class="panel-card material study-card" onclick="openStudyItem(${i})"><img src="${studyArt(d)}" alt="" loading="lazy" width="400" height="240"><div class="study-body"><span class="kind">${kindLabel(d)}</span><h3>${esc(d.title)}</h3><p>${esc(d.description)}</p><span class="study-lock">${studyUnlocked ? '바로 보기 ›' : '회원 무료 · 로그인 후 보기 ›'}</span></div></button>`).join('');
}
function kindLabel(d) { return d.kind === 'book' ? '전자책' : d.template ? '지표 템플릿' : /CHECK/.test(d.tag || '') ? '체크리스트' : 'PDF 자료'; }
function studyArt(d) { return '/assets/img/study-' + (d.kind === 'book' ? 'book' : d.template ? 'indicator' : /CHECK/.test(d.tag || '') ? 'check' : /NOTES/.test(d.tag || '') ? 'notes' : 'brief') + '.svg'; }
function drawStudyGrid() {
  const tabs = $('date-tabs'), host = $('study-grid'); if (!host) return;
  const wanted = new URL(location.href).searchParams.get('date'); if (wanted && R.days.some(d => d.date === wanted)) selectedDate = wanted;
  if (tabs && document.body.dataset.page !== 'library') tabs.innerHTML = R.days.map(d => `<button aria-pressed="${d.date === selectedDate}" onclick="selectedDate='${d.date}';drawStudyGrid()">${esc(d.label)}</button>`).join('');
  const day = R.days.find(d => d.date === selectedDate);
  if ($('study-basis')) $('study-basis').textContent = document.body.dataset.page === 'library' ? '' : day ? `${day.status} · ${day.basis}` : '';
  const docs = [...(document.body.dataset.page === 'library' ? [] : day?.docs || []), ...R.materials];
  host.innerHTML = docs.map((d, i) => { const fixed = i >= (docs.length - R.materials.length), locked = fixed && !studyUnlocked;
    return `<article class="panel-card material"><div class="top"><span class="kind">${kindLabel(d)}</span><span style="color:var(--muted)">${locked ? '회원 전용' : fixed ? '고정 자료' : esc(materialEdition(d))}</span></div><h3>${esc(d.title)}</h3><p>${esc(d.description)}</p>
    ${!studyUnlocked ? (fixed ? '<div class="locked"><span>🔒</span><p style="margin:0">로그인 후 열람할 수 있는 자료입니다.</p></div>' : `<div class="teaser"><img src="${esc(d.preview)}" alt="${esc(d.title)} 첫 페이지 상단" loading="lazy"></div>`) : ''}
    <div class="actions">${studyUnlocked ? `<button style="color:var(--accent)" onclick="openStudyDoc(${i})">자료 보기 →</button><a href="${esc(d.path)}" target="_blank" rel="noopener noreferrer">${d.kind === 'book' ? '전자책 원본' : 'PDF 전체'} ↗</a>${d.template ? `<a style="color:var(--accent)" href="${esc(d.template)}" download>템플릿 받기 ↓</a>` : ''}` : `<button class="btn btn-sm" onclick="showSignIn('login')">로그인하여 전체 확인 →</button>`}</div></article>`; }).join('');
}
function openStudyItem(i) { if (!studyUnlocked) { showSignIn('login'); return; } location.href = pageURL('/library'); }
function openStudyDoc(i) {
  const day = document.body.dataset.page === 'library' ? null : R.days.find(d => d.date === selectedDate), docs = [...(day?.docs || []), ...R.materials], d = docs[i]; if (!d) return;
  const fixed = i >= (day?.docs.length || 0); if (fixed && !studyUnlocked) { showSignIn('login'); return; }
  openDocIndex = i; $('doc-title').textContent = d.title;
  const pages = studyUnlocked ? (d.pageImages || [d.preview]) : [d.preview];
  $('doc-pages').innerHTML = pages.map((p, j) => `<img src="${esc(p)}" alt="${esc(d.title)} ${j + 1}페이지">`).join('');
  $('doc-actions').innerHTML = studyUnlocked ? `<span>회원 전체 열람</span><a class="btn btn-sm" href="${esc(d.path)}" target="_blank" rel="noopener noreferrer">${d.kind === 'book' ? '전자책 원본 보기' : 'PDF 전체 보기'} ↗</a>` : `<span>첫 페이지 미리보기 · 로그인 후 전체 자료를 볼 수 있습니다.</span><button class="btn btn-sm" onclick="showSignIn('login')">로그인하고 전체 보기 →</button>`;
  const dlg = $('doc-dialog'); if (!dlg.open) dlg.showModal();
}
// 로그인 상태에 따라 회원 전용 목록(서버)을 받아와 교체. account.js가 세션 변화 때마다 호출.
async function onMemberChange(session) {
  const allowed = Boolean(session?.authenticated && session.member?.nickname);
  if (allowed && !studyUnlocked) {
    try { const res = await fetch('/.netlify/functions/account/materials', { credentials: 'same-origin', cache: 'no-store' }); if (!res.ok) throw 0; const full = await res.json(); if (!Array.isArray(full.days)) throw 0; R = full; studyUnlocked = true; }
    catch { R = publicStudy; studyUnlocked = false; showToast('전체 자료를 불러오지 못했습니다. 다시 로그인해주세요.'); }
  } else if (!allowed) { R = publicStudy; studyUnlocked = false; }
  if (!R.days.some(d => d.date === selectedDate)) selectedDate = R.days.at(-1)?.date;
  drawStudyGrid(); drawHomeMarket(); drawHomeStudy();
}
window.onMemberChange = onMemberChange;

// ---------- 달력 ----------
const EV = window.ECONOMIC_CALENDAR?.events || [];
const kstToday = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
let calMonth = kstToday().slice(0, 7);
function monthGrid(ym) { const [y, m] = ym.split('-').map(Number); const first = new Date(Date.UTC(y, m - 1, 1)); const start = new Date(first); start.setUTCDate(1 - first.getUTCDay()); return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setUTCDate(start.getUTCDate() + i); return d.toISOString().slice(0, 10); }); }
function drawMiniCal() {
  const host = $('week-line'); if (!host) return; const today = kstToday(), end = new Date(Date.parse(today) + 14 * 864e5).toISOString().slice(0, 10);
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  let list = EV.filter(e => e.start >= today && e.start <= end).sort((a, b) => a.start.localeCompare(b.start));
  if (list.length < 3) list = EV.filter(e => e.start >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 4);
  host.innerHTML = list.slice(0, 8).map(e => { const n = Math.round((Date.parse(e.start) - Date.parse(today)) / 864e5), wd = WD[new Date(e.start + 'T00:00:00Z').getUTCDay()];
    return `<li class="wl-item${n <= 1 ? ' soon' : ''}"><div class="wl-date"><b>${+e.start.slice(5, 7)}/${+e.start.slice(8, 10)}</b><span>${wd}요일</span></div><div class="wl-body"><span class="wl-dday">${n === 0 ? '오늘' : n === 1 ? '내일' : 'D-' + n}</span>${(e.priority || 0) >= 5 ? '<span class="wl-key">주목</span>' : ''}<strong>${esc(e.title)}</strong><small>${esc(e.country)} · ${esc(e.timeLabel)} · ${esc(e.kind)}</small></div></li>`; }).join('')
    || '<li class="wl-empty">앞으로 2주 안에 등록된 일정이 없어요. <a href="/calendar">경제 달력</a>에서 확인해 주세요.</li>';
}
function drawFullCal() {
  const host = $('full-calendar'); if (!host) return; const today = kstToday();
  $('cal-title').textContent = calMonth.replace('-', '년 ') + '월';
  host.innerHTML = ['일', '월', '화', '수', '목', '금', '토'].map(d => `<div class="dow" style="text-align:center;font-size:11px;color:var(--muted);font-weight:800">${d}</div>`).join('') + monthGrid(calMonth).map(d => `<div class="cal-cell ${d.slice(0, 7) !== calMonth ? 'other' : ''} ${d === today ? 'today' : ''}"><b>${Number(d.slice(8))}</b>${EV.filter(e => e.start === d).map(e => `<span class="ev" title="${esc(e.title)}">${esc(e.title)}</span>`).join('')}</div>`).join('');
  const list = $('cal-list'); if (list) list.innerHTML = EV.filter(e => e.start.startsWith(calMonth)).sort((a, b) => a.start.localeCompare(b.start)).map(e => `<div class="event"><time>${e.start.slice(5).replace('-', '/')}</time><div>${esc(e.title)} ${'★'.repeat(e.priority || 0)}<small>${esc(e.country)} · ${esc(e.timeLabel)} · ${esc(e.kind)}</small></div></div>`).join('') || '<p class="empty">이 달의 등록된 일정이 없습니다.</p>';
}
function shiftMonth(n) { const [y, m] = calMonth.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); calMonth = d.toISOString().slice(0, 7); drawFullCal(); }

// ---------- 뉴스 페이지 ----------
function setNewsTab(c) { newsCategory = c; renderNews(); }
function renderNews() {
  const host = $('news-container'); if (!host) return;
  document.querySelectorAll('[data-nc]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.nc === newsCategory)));
  const q = newsSearch.trim().toLowerCase(), mine = scraps();
  const rows = allNews().filter(a => newsCategory === '전체' || (newsCategory === '스크랩' ? mine.includes(a.id) : newsCategory === '반도체' ? /삼성전자|하이닉스|반도체|엔비디아|HBM|메모리/.test(a.title + a.summary) : a.tags?.includes(newsCategory) || a.category === newsCategory))
    .filter(a => !q || (a.title + a.summary).toLowerCase().includes(q)).sort((a, b) => (b.publishedAt || Date.parse(b.date) || 0) - (a.publishedAt || Date.parse(a.date) || 0));
  host.innerHTML = rows.map(feedRow).join('') || '<p class="empty">조건에 맞는 뉴스가 없습니다.</p>';
}
function drawHotList() {
  const host = $('hot-list'); if (!host) return; const list = byTag('많이 본 뉴스').slice(0, 12);
  if (!list.length) { host.innerHTML = '<p class="empty">불러오는 중…</p>'; return; }
  const row = (a, i) => `<li><button onclick="openNews(${a.id})"><i>${i + 1}</i><span>${esc(a.title)}<small>${esc(a.press || '')}</small></span></button></li>`;
  const open = host.querySelector('details')?.open ? ' open' : '';
  host.innerHTML = `<ol class="rank-list">${list.slice(0, 5).map(row).join('')}</ol>${list.length > 5 ? `<details class="more-box"${open}><summary>＋ 더 보기 <small>${list.length - 5}건</small></summary><ol class="rank-list" start="6">${list.slice(5).map((a, i) => row(a, i + 5)).join('')}</ol></details>` : ''}`;
}

// 라이브 뉴스가 갱신될 때 다시 그리기
window.onNewsUpdate = () => { drawIssueLead(); drawIssueRank(); drawHotList(); drawHomeFeed(); drawHomeNewsCards(); renderNews(); };
document.addEventListener('DOMContentLoaded', () => {
  drawIssueLead(); drawHomeFeed(); drawIssueRank(); drawQuote(); drawHomeNewsCards(); drawHomeStudy(); drawHomeMarket(); drawStudyGrid(); drawMiniCal(); drawFullCal(); renderNews(); drawHotList();
  const search = $('feed-search-input'); if (search) { search.oninput = () => { newsSearch = search.value; renderNews(); }; const u = new URL(location.href); if (u.searchParams.get('category')) setNewsTab(u.searchParams.get('category')); if (u.searchParams.get('search')) search.focus(); }
  const a = location.hash.match(/^#news-(\d+)$/); if (a) openNews(Number(a[1]));
});

