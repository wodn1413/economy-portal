# AGENTS.md — 주식인사이트 작업 안내 (GPT 코덱스/AI 에이전트용)

이 파일은 이 저장소에서 작업하는 **AI 코딩 에이전트(예: GPT 코덱스)**가 프로젝트를 혼자서 이해·수정·테스트·배포할 수 있도록 돕는 안내서입니다.
사람(소유자) 전용 규칙은 `CLAUDE.md`에도 있으며, 그 규칙도 함께 지켜야 합니다.

> ⚠️ **답변·커밋·UI 문구는 모두 한국어.** 사이트 화면에 영어 금지(지표 약어·회사명·종목명만 예외).
> ⚠️ **시크릿(토큰·비밀번호·API 키) 값을 코드/문서에 커밋 금지.** 아래 "환경변수"는 이름·용도만 적혀 있습니다.
> ⚠️ 커밋 메시지·코드·PR에 AI 모델 식별자(예: gpt-xxx, claude-xxx)를 넣지 말 것.

---

## 1. 프로젝트 개요
- **주식인사이트** — 한국 주식 정보 사이트. 라이브: https://jusik-insight.netlify.app
- 목적: 유튜브 유입 → 무료 회원가입(이름+전화) 리드 수집 + 주식 정보/도구 제공.
- 호스팅: **Netlify** (정적 `public/` + Netlify Functions v2 + Netlify Blobs).
- 프런트: **프레임워크 없음(바닐라 JS + HTML + CSS).** 빌드 단계 없음. `public/`가 그대로 배포됨.
- Node 20+, ESM(`"type":"module"`).

## 2. 빠른 시작
```bash
npm install
npm run dev     # 로컬 개발 서버(netlify-cli 불필요, scripts/dev.mjs). 저장소는 JSON 파일 저장소 사용.
npm run check   # 스모크 테스트: 모든 .mjs/.js 문법 검사 + scripts/smoke.mjs 함수 테스트. (오프라인 가능)
```
- **코드를 바꾸면 반드시 `npm run check`가 통과해야 함.** 통과 못 하면 배포 금지.
- 로컬에서 `LOCAL_DEV=1`이면 Blobs 대신 `.data/store.json` 파일 저장소를 씀(`netlify/functions/lib/store.mjs`).

## 3. 폴더/파일 지도
```
public/                     배포되는 정적 파일 (빌드 없음)
  *.html                    각 페이지 (아래 "페이지" 참고)
  css/site.css              전체 디자인. CSS 변수(:root 라이트 / [data-theme=dark] 다크). 색은 변수 사용.
  js/config.js              공개 설정(카카오 JS 키 등 — 공개돼도 되는 값만)
  js/data.js                일부 정적 데이터
  js/layout.js              ★ 공통: 헤더/메뉴/푸터 주입 + 회원 게이트(마스킹·네비 차단) + 캔들 마우스 커서
  js/account.js             회원가입/로그인 모달, 세션, 카카오 로그인, 자동 신청 자료
  js/checker.js             ★ 주식검사기(/checker) — 차트·지지저항·수급·예상경로(회색 예시 캔들)
  js/diagnosis.js           ★ 셀프 종목진단(/diagnosis) — 리포트형(코멘트·기술적·수급·시나리오)
  js/app.js                 홈/피드/자료실 렌더링
  js/stock-search.js        종목 검색(이름/코드 → 자동완성)
  js/ticker-live.js members-live.js  상단 지수 띠 / 회원 현황 띠
  js/kakao.js               카카오 공유·채널 상담 버튼
  vendor/lightweight-charts-4.2.3.js   TradingView lightweight-charts(자체 호스팅)
netlify/functions/          Functions v2 (각 파일이 하나의 엔드포인트)
  stock-data.mjs            ★ 종목 시세/수급: /.netlify/functions/stock-data?code=005930 (네이버 소스)
  account.mjs               세션/CSRF/가입/로그인/카카오 OAuth/회원정보/자동신청
  admin.mjs                 관리자: /.netlify/functions/admin/* (login·회원목록·통계 등)
  site-stats.mjs            회원수/오늘가입/접속 집계
  market-quotes.mjs us-market.mjs dividend.mjs daily-issues.mjs naver-news.mjs stock-list.mjs stock-refresh.mjs
  lib/store.mjs             ★ 저장소 추상화: Netlify Blobs(배포) / JSON 파일(로컬). withRetry 포함.
  lib/session.mjs           서명 쿠키, CSRF, scrypt 비밀번호 해시
  lib/naver.mjs kis.mjs market.mjs daily.mjs materials.mjs phone.mjs
netlify.toml                빌드/함수/리다이렉트/보안 헤더
public/_redirects           깔끔한 주소(/checker → /checker.html 등)
scripts/dev.mjs             로컬 서버
scripts/smoke.mjs           함수 자동 테스트(npm run check)
scripts/deploy.sh           배포 스크립트(아래 "배포")
DEPLOY_LOG.md               ★ 배포할 때마다 한 줄 기록(필수)
CLAUDE.md                   소유자 전용 규칙(배포 정책·한국어 등)
```

### 페이지(라우트)
`/`(index) · `/stocks`(종목분석) · `/checker`(주식검사기·회원전용) · `/diagnosis`(셀프 종목진단·회원전용) · `/calendar` · `/dividend` · `/news` · `/hot-topics` · `/research` · `/library`(자료실) · `/policy` · `/admin`(관리자)

## 4. 핵심 개념
### 회원 게이트(비회원 차단)
- `window.isMember()` = `document.body.classList.contains('is-member')` (`js/layout.js`).
- 로그인하면 `account.js`가 세션 확인 후 `is-member` 클래스를 붙임(로컬스토리지 `si-member='1'`로 깜빡임 방지).
- **하드 게이트(검사기·진단)**: `.html`에서 도구를 `<div class="member-only">`로 감싸고, 그 앞에 `.member-wall`(가입/로그인 벽)을 둠. CSS:
  - `body:not(.is-member) .member-only{display:none}` / `body:not(.is-member) .member-wall{display:block}`
- **소프트 게이트**: `.mv`, `.mlock-t td` 안 숫자를 0으로 마스킹 + 비회원이 메뉴·링크 누르면 가입 안내.
- **미리보기 잠금해제**(개발용): URL에 `?preview=jusik2026` → is-member 부여(localStorage `si-preview`). `?preview=off`로 해제. 공개 시세만 풀림(회원정보·관리자와 무관).

### 데이터(검사기·진단이 쓰는 함수)
- `GET /.netlify/functions/stock-data?code=<6자리>` →
  ```
  { code, name, candles:[{t,o,h,l,c,v}], investors:[{t,foreign,institution,individual}], quote:{price,status}, source }
  ```
- 검사기/진단은 이 응답만으로 그림·지표를 계산함(별도 저장 안 함).

### 관리자
- `/admin` → `admin.html`. 로그인: `POST /.netlify/functions/admin/login` (헤더 `x-admin:1`, 본문 `{password}`) → 비번은 Netlify 환경변수 `ADMIN_PASSWORD`와 비교.
- 비번 값은 소유자만 보유(문서/코드에 쓰지 말 것).

### 저장소(Blobs)
- `lib/store.mjs`의 `getJSON/setJSON/del/listKeys` 사용. 배포 환경은 Netlify Blobs store `members`(강한 일관성), 로컬은 JSON 파일.
- Blobs 순간 오류 대비 `withRetry`(3회) 내장. 오류는 `errlog:<ts>` 키로 남기기도 함.

## 5. 환경변수 / 시크릿 (값은 여기 적지 말 것)
Netlify 대시보드(Site → Environment variables) 또는 실행 환경에 설정:
| 이름 | 용도 |
|---|---|
| `NETLIFY_AUTH_TOKEN` | 배포(`scripts/deploy.sh`)에 필요. Netlify 개인 액세스 토큰. |
| `ADMIN_PASSWORD` | 관리자 로그인 비교값. |
| `SESSION_SECRET` | 세션 쿠키 서명. |
| `SITE_URL` | 사이트 절대주소. |
| `REFERRALS` | 추천코드 설정(선택). |
- 카카오 JS 키 등 **공개돼도 되는 값**만 `public/js/config.js`에 있음.
- 로컬 테스트: `ADMIN_PASSWORD='testpw' LOCAL_DEV=1 npm run dev`처럼 임시값 사용 가능.

## 6. 배포
- 스크립트: `NETLIFY_AUTH_TOKEN=<토큰> bash scripts/deploy.sh` (내부적으로 `netlify-cli@17` 사용, 프로덕션 배포).
- **배포 전 체크리스트**: ① `npm run check` 통과 ② 모바일·PC 화면 점검 ③ 변경이 의도대로 동작하는지 라이브/프리뷰 확인.
- **배포할 때마다 `DEPLOY_LOG.md`에 한 줄 추가**: `| 기간 | 번호 | 날짜 | 내용 | 크레딧 |`.
- Netlify 요금제는 크레딧제(프로덕션 배포 1회≈15크레딧). 불필요한 배포 자제, 변경을 모아서 한 번에 배포.
- 소유자는 보통 변경을 PR/커밋으로 검토 후 배포. 코덱스는 **코드 변경 + `npm run check` 통과 + 커밋/PR**까지 하고, 실제 프로덕션 배포는 토큰이 있는 환경에서만.

## 7. 코딩 규칙 / 컨벤션
- **바닐라 JS만**(프레임워크·번들러 추가 금지). 각 페이지는 필요한 `js/*.js`만 `<script>`로 로드.
- **CSS는 `site.css`에 추가**하고 색은 변수(`var(--ink)`, `var(--accent)`, `var(--up)`=빨강, `var(--down)`=파랑 등) 사용. 라이트/다크 모두 확인.
- 차트: TradingView **lightweight-charts v4.2.3**(자체 호스팅 `/vendor/...`). 한국식 캔들(상승 빨강 `#e03131` / 하락 파랑 `#1971c2`).
- **접근성**: 모션 많은 효과는 `prefers-reduced-motion` 존중.
- **법적 안전(중요)**: 투자 관련 화면은 **매매 추천·단정 예측 금지**. 조건부 표현 + "참고/예시" + "최종 투자 판단과 책임은 본인" 면책 문구를 유지/추가할 것. (자본시장법 고려)
- 새 기능도 비회원 차단이 필요하면 위 "하드 게이트" 패턴을 따를 것.
- 작은 수정은 모아서 배포(크레딧 절약).

## 8. 하지 말 것
- 시크릿(토큰·관리자 비번·세션 시크릿) 값을 커밋/문서/로그에 남기기.
- 사이트 화면·커밋·답변에 영어 쓰기(지표 약어·회사명·종목명 예외).
- 매수/매도 추천, "오른다/내린다" 단정, 수익 보장성 문구.
- `npm run check` 실패 상태로 배포.
- 커밋/코드/PR에 AI 모델 식별자 삽입.

## 8-1. 그림(이미지) 제작
- 사이트 그림은 **집 컴퓨터의 코덱스(ChatGPT 구독)**로 뽑습니다. **클라우드 작업창에서는 OpenAI 접속이 막혀 생성 불가.**
- 필요한 그림은 저장소의 **`코덱스요청.md`**에 "파일명·크기·저장위치·내용·넣을자리"로 적어 두면 집 컴퓨터 코덱스가 처리합니다.
- 유료 API 키(`OPENAI_API_KEY`) 사용 금지(추가 결제 금지). 코덱스는 이미지 전용(코드·대본 아님).

## 9. 자주 하는 작업 예시
- **검사기/진단 로직 수정**: `public/js/checker.js` / `public/js/diagnosis.js` → `npm run check` → 프리뷰 확인.
- **디자인 수정**: `public/css/site.css` (변수 활용, 다크모드 확인).
- **새 회원전용 페이지**: `public/<name>.html` 만들고 `netlify.toml`/`public/_redirects`에 라우트 추가, `.member-only` + `.member-wall` 패턴 적용.
- **데이터/시세 관련**: `netlify/functions/*.mjs`, 저장은 `lib/store.mjs` 통해서만.
