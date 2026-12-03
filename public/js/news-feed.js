// 서버 함수(/.netlify/functions/naver-news)에서 카테고리별 최신 뉴스를 받아 NEWS_ITEMS로 합칩니다.
(() => {
  'use strict';
  const categories = { main: '주요 뉴스', flash: '실시간 속보', rank: '많이 본 뉴스' }; // 네이버 증권 공개 목록(키 불필요)
  const labels = categories;
  const plain = html => new DOMParser().parseFromString(String(html), 'text/html').body.textContent || '';
  const fmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const newsId = url => { let h = 0; for (const c of url) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return 1e10 + h; };
  const feeds = new Map(); let failed = 0;
  function render() {
    const unique = new Map();
    for (const f of feeds.values()) for (const it of f.items) { const p = unique.get(it.url); if (p) { if (!p.categories.includes(it.category)) p.categories.push(it.category); if (!p.tags.includes(it.tag)) p.tags.push(it.tag); } else unique.set(it.url, { ...it, categories: [it.category], tags: [it.tag] }); }
    window.NEWS_ITEMS = [...unique.values()].sort((a, b) => b.publishedAt - a.publishedAt);
    window.onNewsUpdate?.();
    const s = document.getElementById('news-status'); if (s) s.textContent = (window.NEWS_ITEMS.length ? '뉴스 출처: 네이버 증권 · 확인 ' + fmt.format(new Date()) + ' (한국 시간) · 제목을 누르면 원문 기사로 이동해요' : (failed ? '뉴스를 잠시 불러오지 못했어요. 잠시 후 다시 확인해 주세요.' : '뉴스를 불러오는 중…'));
  }
  async function load() {
    await Promise.allSettled(Object.keys(categories).map(async key => {
      const res = await fetch('/.netlify/functions/naver-news?category=' + key, { signal: AbortSignal.timeout(16000) }); if (!res.ok) { failed++; throw 0; }
      const data = await res.json(); if (!data.items?.length) return;
      feeds.set(key, { items: (data.items || []).map(i => ({ id: newsId(i.link), url: i.link, category: categories[key], tag: labels[key], press: i.press || '', title: plain(i.title), summary: plain(i.description), date: fmt.format(new Date(i.pubDate)), publishedAt: Date.parse(i.pubDate), body: [] })) });
      render();
    }));
  }
  document.addEventListener('DOMContentLoaded', load);
  setInterval(() => { if (!document.hidden) load(); }, 10 * 60e3); // 10분마다 새 뉴스
})();
