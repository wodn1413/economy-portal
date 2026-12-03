// GET ?brief=1 → 홈 시장 브리핑 / ?list=1 → 최근 14일 목록 / ?date=YYYY-MM-DD → 그날의 시장 정리·이슈 / ?themes=1 → 요즘 뉴스에 많이 나온 테마
import { getDay, listDays, validDate, kstToday, themeTrend, brief } from './lib/daily.mjs';
export default async function handler(req) {
  const u = new URL(req.url), h = { 'content-type': 'application/json; charset=utf-8' };
  try {
    if (u.searchParams.get('list')) return new Response(JSON.stringify({ today: kstToday(), days: await listDays() }), { headers: { ...h, 'cache-control': 'public, max-age=300' } });
    if (u.searchParams.get('brief')) return new Response(JSON.stringify(await brief()), { headers: { ...h, 'cache-control': 'public, max-age=120' } });
    if (u.searchParams.get('themes')) return new Response(JSON.stringify(await themeTrend()), { headers: { ...h, 'cache-control': 'public, max-age=600' } });
    const date = u.searchParams.get('date') || kstToday();
    if (!validDate(date)) return new Response(JSON.stringify({ error: '최근 한 달 안의 날짜만 볼 수 있어요.' }), { status: 400, headers: h });
    const d = await getDay(date);
    return new Response(JSON.stringify({ ...d, news: (d.news || []).slice(0, 40) }), { headers: { ...h, 'cache-control': `public, max-age=${d.final ? 86400 : 300}` } });
  } catch (e) { console.error('[daily-issues]', e.message); return new Response(JSON.stringify({ error: '자료를 불러오지 못했어요.' }), { status: 502, headers: h }); }
}
export const config = { path: '/.netlify/functions/daily-issues' };
