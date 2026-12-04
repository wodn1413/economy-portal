// 뉴스 프록시. 10분 메모리 캐시.
// · main/flash/rank: 네이버 증권 모바일의 공개 뉴스 목록(키 불필요) — 제목·언론사·짧은 요약만 쓰고 원문은 네이버 뉴스로 연결
// · 나머지 분야: 네이버 검색 API 키(NAVER_CLIENT_ID/SECRET)가 있을 때만. 없으면 빈 목록(샘플을 공개 화면에 띄우지 않음)
const QUERIES = { economy: '경제 증시', society: '사회 이슈', global_markets: '미국 증시', global_economy: '세계 경제', global_tech: '글로벌 테크', politics: '정치 정책', diplomacy: '외교' };
const STOCK_NEWS = { main: 'mainnews', flash: 'flashnews', rank: 'ranknews' };
const cache = new Map();
const UA = 'Mozilla/5.0 (compatible; StockInsight/1.0)';
const kstDate = dt => { const s = String(dt || ''); return s.length >= 12 ? new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14) || '00'}+09:00`).toUTCString() : new Date().toUTCString(); };
const short = (t, n = 110) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };

async function onePage(cat, page, pageSize) {
  const res = await fetch(`https://m.stock.naver.com/api/news/list?category=${cat}&page=${page}&pageSize=${pageSize}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('naver stock news ' + res.status);
  const list = await res.json();
  return Array.isArray(list) ? list : [];
}
// 여러 페이지를 모아 더 많은 뉴스를 보여 줌(중복 제거). 1페이지는 꼭 성공해야 하고, 뒤 페이지는 실패해도 넘어감.
async function stockNews(cat, pages = 4, pageSize = 30) {
  const results = await Promise.allSettled(Array.from({ length: pages }, (_, k) => onePage(cat, k + 1, pageSize)));
  if (results[0].status === 'rejected') throw results[0].reason;
  const seen = new Set(), out = [];
  for (const r of results) { if (r.status !== 'fulfilled') continue;
    for (const i of r.value) { if (!i.oid || !i.aid || !i.tit) continue; const key = i.oid + '/' + i.aid; if (seen.has(key)) continue; seen.add(key);
      out.push({ title: i.tit, link: `https://n.news.naver.com/mnews/article/${i.oid}/${i.aid}`, press: i.ohnm || '', description: short(i.subcontent), pubDate: kstDate(i.dt) }); } }
  return out;
}

export default async function handler(req) {
  const category = new URL(req.url).searchParams.get('category');
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' };
  if (!QUERIES[category] && !STOCK_NEWS[category]) return new Response(JSON.stringify({ error: 'unknown category' }), { status: 400, headers: h });
  const hit = cache.get(category);
  if (hit && Date.now() - hit.at < 10 * 60e3) return new Response(JSON.stringify(hit.data), { headers: h });
  let data;
  try {
    if (STOCK_NEWS[category]) {
      data = { source: '네이버 증권', checkedAt: new Date().toISOString(), items: await stockNews(STOCK_NEWS[category]) };
    } else {
      const id = process.env.NAVER_CLIENT_ID, secret = process.env.NAVER_CLIENT_SECRET;
      if (!id || !secret) data = { checkedAt: new Date().toISOString(), unavailable: true, items: [] };
      else {
        const res = await fetch('https://openapi.naver.com/v1/search/news.json?display=12&sort=date&query=' + encodeURIComponent(QUERIES[category]), { headers: { 'X-Naver-Client-Id': id, 'X-Naver-Client-Secret': secret } });
        if (!res.ok) throw new Error('naver api ' + res.status);
        const body = await res.json();
        data = { checkedAt: new Date().toISOString(), items: (body.items || []).map(i => ({ title: i.title, link: i.link, originallink: i.originallink, description: i.description, pubDate: i.pubDate })) };
      }
    }
  } catch (e) {
    if (hit) return new Response(JSON.stringify(hit.data), { headers: h });
    return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 502, headers: h });
  }
  cache.set(category, { at: Date.now(), data });
  return new Response(JSON.stringify(data), { headers: h });
}
export const config = { path: '/.netlify/functions/naver-news' };
