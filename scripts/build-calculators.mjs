// 투자 계산기 페이지 만들기: node scripts/build-calculators.mjs
// 계산기마다 자기 주소·제목·설명(검색엔진용)을 가진 정적 HTML을 public/calculator/<slug>/index.html 로 만듭니다.
// 계산 로직은 public/js/calc.js (페이지의 data-calc 값으로 어떤 계산기인지 고름)
import { mkdirSync, writeFileSync } from 'node:fs';
const SITE = 'https://jusik-insight.netlify.app';
export const CALCS = [
  { slug: 'average-price', name: '평균단가 계산기', short: '물타기·불타기 평균단가', title: '주식 물타기 계산기 - 평균단가 자동 계산 | 주식인사이트', desc: '기존 평균단가와 보유 수량, 추가로 산 가격과 수량을 넣으면 바뀐 평균단가와 총 매입금액을 바로 계산해 드려요.' },
  { slug: 'profit', name: '주식 수익률 계산기', short: '수수료·세금까지 반영한 손익', title: '주식 수익률 계산기 - 수수료·세금 반영 손익 계산 | 주식인사이트', desc: '산 가격, 판 가격, 수량과 수수료·세율을 넣으면 실제로 남는 손익과 수익률을 계산해 드려요.' },
  { slug: 'dividend', name: '배당금 계산기', short: '세전·세후 배당금', title: '배당금 계산기 - 세전·세후 배당금 계산 | 주식인사이트', desc: '보유 수량과 주당 배당금, 1년 배당 횟수를 넣으면 세전·세후 배당금을 계산해 드려요.' },
  { slug: 'compound', name: '복리 계산기', short: '적립식 투자 가정 계산', title: '복리 계산기 - 적립식 투자 복리 효과 계산 | 주식인사이트', desc: '처음 투자금, 매달 넣는 돈, 기간과 가정 수익률로 복리 효과를 계산해 드려요. 실제 수익을 보장하지 않는 가정 계산이에요.' },
  { slug: 'recovery', name: '원금 회복률 계산기', short: '손실 뒤 필요한 상승률', title: '원금 회복 계산기 - 손실률별 필요한 상승률 계산 | 주식인사이트', desc: '손실률이나 투자금·현재 평가금액을 넣으면 원금을 되찾으려면 몇 % 올라야 하는지 계산해 드려요.' },
  { slug: 'break-even', name: '손익분기점 계산기', short: '수수료·세금 뺀 본전 가격', title: '주식 손익분기점 계산기 - 본전 매도가격 계산 | 주식인사이트', desc: '산 가격과 수수료·세율을 넣으면 손해 없이 팔 수 있는 최소 가격(본전 가격)을 계산해 드려요.' },
  { slug: 'target', name: '목표가 평가금액 계산기', short: '목표 가격 도달 시 평가금액', title: '목표 가격 평가금액 계산기 - 목표가 도달 시 손익 | 주식인사이트', desc: '평균단가와 보유 수량, 목표 가격을 넣으면 그 가격에 도달했을 때의 평가금액과 손익을 계산해 드려요.' },
  { slug: 'fx', name: '해외주식 환율 계산기', short: '달러 주식 원화 환산', title: '해외주식 환율 계산기 - 미국 주식 원화 환산 | 주식인사이트', desc: '미국 주식 가격과 수량, 환율과 환전 수수료를 넣으면 원화로 얼마인지 계산해 드려요.' }
];
const head = (title, desc, path) => `<!DOCTYPE html>
<html lang="ko"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="주식인사이트"><meta property="og:locale" content="ko_KR"><meta property="og:url" content="${SITE}${path}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:image" content="${SITE}/assets/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#00883F">
<link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/assets/icon-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="주식인사이트"><meta name="mobile-web-app-capable" content="yes">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css">
<script>document.documentElement.dataset.theme="light";try{if(localStorage.getItem("economy-theme")==="dark")document.documentElement.dataset.theme="dark";if(localStorage.getItem("font-size")==="lg")document.documentElement.dataset.size="lg"}catch{}</script>
<link rel="stylesheet" href="/css/site.css">
<script src="/js/config.js"></script><script src="/js/data.js"></script>
</head>`;
const tail = `<script src="/js/stock-search.js"></script><script src="/js/layout.js"></script><script src="/js/read-aloud.js"></script><script src="/js/my-stocks.js"></script><script src="/js/app.js"></script>
<script src="/js/ticker-live.js"></script><script src="/js/account.js"></script><script src="/js/kakao.js"></script><script src="/js/calc.js"></script>
</body></html>
`;
const others = cur => `<nav class="calc-others" aria-label="다른 계산기"><h2>다른 계산기</h2><ul>${CALCS.filter(c => c.slug !== cur).map(c => `<li><a href="/calculator/${c.slug}/">${c.name}<small>${c.short}</small></a></li>`).join('')}</ul></nav>`;
for (const c of CALCS) {
  const path = `/calculator/${c.slug}/`;
  const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: c.name, applicationCategory: 'FinanceApplication', operatingSystem: 'Web', url: SITE + path, inLanguage: 'ko-KR', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } };
  const html = head(c.title, c.desc, path).replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`) + `<body data-page="calc">
<main id="main" class="wrap">
<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="/calculator/">투자 계산기</a> › <span>${c.name}</span></nav>
<section class="section calc-page"><div class="sec-head"><div><h1 class="page-h1">${c.name}</h1><p>${c.desc}</p></div></div>
<div class="calc-wrap" data-calc="${c.slug}"><noscript><p class="empty">계산기를 쓰려면 브라우저에서 자바스크립트를 켜 주세요.</p></noscript></div>
${others(c.slug)}
<p class="calc-note">이 계산기는 입력하신 숫자로만 계산하는 참고용 도구예요. 실제 수수료·세금은 증권사와 거래 조건에 따라 다를 수 있어요. 투자 권유가 아니에요.</p>
</section>
</main>
${tail}`;
  mkdirSync(`public/calculator/${c.slug}`, { recursive: true }); writeFileSync(`public/calculator/${c.slug}/index.html`, html);
}
// 계산기 모음 페이지
const hub = head('주식 투자 계산기 모음 - 평균단가·수익률·배당금·복리 | 주식인사이트', '물타기 평균단가, 수수료·세금 반영 수익률, 배당금, 복리, 원금 회복률, 손익분기점, 환율 계산기를 무료로 쓰세요. 회원가입 없이 바로 쓸 수 있어요.', '/calculator/') + `<body data-page="calc">
<main id="main" class="wrap">
<section class="section calc-page"><div class="sec-head"><div><h1 class="page-h1">투자 계산기</h1><p>회원가입 없이 누구나 쓸 수 있어요. 숫자만 넣으면 바로 계산돼요.</p></div></div>
<ul class="calc-hub">${CALCS.map(c => `<li><a href="/calculator/${c.slug}/"><b>${c.name}</b><span>${c.desc}</span></a></li>`).join('')}</ul>
<p class="calc-note">모든 계산은 입력하신 숫자로만 하는 참고용이에요. 실제 수수료·세금은 증권사와 거래 조건에 따라 다를 수 있어요.</p>
</section>
</main>
${tail}`;
writeFileSync('public/calculator/index.html', hub);
console.log('계산기 페이지', CALCS.length + 1, '개 생성');
