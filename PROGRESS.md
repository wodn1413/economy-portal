# 진행 상황 (새 세션에서 이어서 하기)

새 Claude Code 세션을 열 때 이 저장소(wodn1413/economy-portal)를 선택하고
"PROGRESS.md 보고 이어서 해줘" 라고 말하면 됩니다.

## 완료
- [x] 참고 사이트(knowledge-economy-room.netlify.app) 분석 → ANALYSIS.md
- [x] 사이트 코드 작성 + 자동 테스트 통과 (npm run check)
- [x] GitHub 업로드 (Claude GitHub 앱 설치 완료)
- [x] **Netlify 배포 완료 → https://econ-plus.netlify.app** (계정 qpwodn1413, 사이트 이름 econ-plus)
  - GitHub 자동 배포는 연결 안 됨(Netlify GitHub 앱 설치 실패). 수정 후 `NETLIFY_AUTH_TOKEN=... bash scripts/deploy.sh` 로 배포.
  - 토큰은 Netlify > User settings > Applications > Personal access tokens 에서 발급. 저장소에 절대 넣지 말 것.
  - Netlify 환경변수 설정됨: SESSION_SECRET, SITE_URL, REFERRALS
  - 운영 서버에서 가입·로그인·회원자료 열람 확인 완료 (테스트 계정은 삭제함)

- [x] 사이트명 '주식인사이트'로 변경, 홈 첫 화면을 '종목 분석 · 셀바이 신호' 보드로 교체
  - 삼성전자/SK하이닉스 캔들차트 + BUY/SELL 신호 + 외국인·기관 매수 시점 + 가격대 표(관심구간·손절·지지·저항) + 투자자별 순매수 + 보조지표 요약
  - 홈 첫 화면은 '오늘의 종목 체크'(쉬운 요약: 현재가·오늘의 판단·쉬운 문장 3줄·매수 관심/목표/손절 가격·누가 샀나요) + 차트, 표와 보조지표는 '자세히 보기' 안에
  - 시세는 지금 **네이버 증권 공개 데이터**(장중 1분마다 새로고침, 상단 티커도 실시간). 공식 API가 아니라 형식이 바뀌면 멈출 수 있고 이용약관상 문제될 수 있음 → 한국투자증권 키를 넣으면 자동으로 KIS로 전환
- [x] 종목 검색(이름·번호·초성) + 전체 종목 페이지(/stocks, 코스피 2,491 · 코스닥 1,837, 시가총액 순) → 아무 종목이나 홈 분석판으로 열림(?code=)
- [x] 어르신용: 기본 글씨·버튼 크게, 헤더 '가+' 버튼(글자 15% 확대, 기기마다 기억)
- [x] 카카오 로그인 화면에서 숨김(서버 코드는 남겨 둠 → 나중에 member-auth.js 에서 다시 켤 수 있음)
- [x] 회원가입: 이름 · 닉네임 · 휴대폰 번호(=로그인 아이디) · 비밀번호 · 관심 항목 5개 체크 · 하고 싶은 말 · 개인정보 동의
  - 관심 항목 목록은 netlify/functions/member-auth.mjs 의 INTERESTS, public/js/member-auth.js, public/js/admin.js 세 곳을 같이 수정
- [x] 관리자 페이지 https://econ-plus.netlify.app/admin : 회원 목록·검색·관심 항목 통계·엑셀(CSV) 다운로드·삭제
  - 비밀번호는 Netlify 환경변수 ADMIN_PASSWORD (저장소에 없음). 바꾸면 기존 관리자 로그인은 자동으로 풀림. 8번 틀리면 15분 잠금
- [x] 법적 위험 문구 정리 (자본시장법 투자자문·유사투자자문 관련): BUY/SELL 신호, 매수 관심 가격·목표가·손절가, '좋음/조심' 판단, 권유 문장 삭제 → 공개 시세·수급 사실 + 지표 설명(교육용)만 표시
  - 가입 관심 항목도 '보조지표 보는 법 / 주식 공부 전자책 / 반도체·ETF 산업 공부 / 내 종목 차트 직접 보기 / 2027년 시장·산업 전망 자료'로 변경
  - 모든 페이지 하단에 '정보·교육 사이트, 매수·매도 권유 아님, 1:1 상담·유료 추천 없음, 원금 손실 가능' 안내
  - 다시 넣으면 안 되는 것: 매수·매도 신호, 목표가·손절가, 종목 추천, 1:1 진단·상담, 오픈채팅 리딩방, 수익 보장 문구

## 남은 단계
0. **실시세 연결 (한국투자증권 KIS Open API)**
   - 한국투자증권 계좌 → apiportal.koreainvestment.com 에서 Open API 신청 → 실전투자 App Key / App Secret 발급
   - Netlify 환경변수에 `KIS_APP_KEY`, `KIS_APP_SECRET` 추가 후 재배포 (키는 채팅·저장소에 넣지 말 것)
   - 코드는 시세 조회(일봉, 투자자별 매매동향)만 호출. 잔고·주문 기능 없음 → 사이트 방문자에게 계좌가 보이지 않음
   - 평일 16:40(KST) 자동 갱신(stock-refresh), 종목 추가는 `netlify/functions/lib/market.mjs` 의 WATCHLIST + `public/js/analysis.js` 의 STOCKS
   - 키움 REST API는 고정 IP 등록이 필요해서 Netlify(IP 고정 안 됨)와 맞지 않음
1. **카카오 설정** (developers.kakao.com) — 지금은 화면에서 숨겨 둔 상태
   - 앱 만들기 → REST API 키, JavaScript 키 확인
   - 플랫폼 Web 도메인에 사이트 주소 등록
   - 카카오 로그인 활성화 + Redirect URI:
     `https://econ-plus.netlify.app/.netlify/functions/member-auth/callback/kakao`
   - 동의항목: 닉네임 필수
   - Netlify 환경변수에 `KAKAO_REST_API_KEY` 추가 후 재배포
2. **카카오 채널/공유 (선택)**: `public/js/config.js` 의 `kakaoJsKey`, `kakaoChannelPublicId` 또는 `kakaoOpenChatUrl`
3. **내용 채우기**: `public/js/data.js`, `netlify/functions/lib/materials.mjs`, `public/assets/library/`
4. **공개 전**: 카카오 비즈 앱 전환(사업자번호 필요) 해야 다른 사람도 카카오 로그인 가능

자세한 설명은 README.md 참고.

## 2026-12-03 · 디자인 전면 개편 (참고 사이트와 차별화)
- 색: 네이버풍 밝은 초록(#03C75A, 글자·버튼용 #00883F) + 연회색 배경 + 흰 카드. 네이버 로고·이름은 쓰지 않음.
- 헤더: 큰 종목 검색창 + 메뉴 탭(홈/전체 종목/오늘의 이슈/시장 정리/뉴스/공부방/경제 달력) + 지수 칩 줄.
- 홈: 큰 글씨 소개 + 일러스트 → 빠른 메뉴 6개 → 종목 차트 → 오늘의 이슈 → 뉴스 → 공부방 → 시장 정리 → 달력 → 회원 현황.
- 그림: `public/assets/img/*.svg` 직접 제작. 교체 방법은 `IMAGE_GUIDE.md`.
- 뉴스: 네이버 증권 공개 목록(주요 뉴스·실시간 속보·많이 본 뉴스, 키 불필요)으로 교체. 제목·언론사·짧은 요약만, 원문은 네이버 뉴스로 연결.
  지난 정적 "편집부" 기사는 화면에서 제거. 샘플 뉴스는 더 이상 공개 화면에 안 나옴.
- 공유 썸네일 `og-image.png`(1200×630) 생성.

## 2026-12-03 · 차트 표시 추가 + 날짜별 시장 정리·이슈 자동화
- 종목 차트: 지지선·저항선(최근 120거래일 고점·저점이 여러 번 모인 가격대, 굵은 점선 + 가격 표시),
  골든·데드크로스(20일선↔60일선 교차), 외국인 3거래일 이상 연속 순매수 기간(하늘색 띠), 기관 순매수 상위 5일(보라 점).
  버튼으로 각 표시를 켜고 끌 수 있고(localStorage `chart-layers`), 차트 아래 "차트에 표시된 내용"에 사실만 적음 + "매매 신호 아님" 안내.
- 시장 정리(/research): 지난 샘플 PDF(11월) 대신 `daily-issues` 함수가 매일 자동 작성.
  지수·환율, 투자자별 매매 금액(억 원), 시총 상위 10종목 종가·등락, 이슈 키워드, 주요 뉴스. 최근 14일 날짜 칩.
- 오늘의 이슈(/hot-topics): "날짜별 이슈" — 그날 뉴스 제목에 많이 나온 키워드별 묶음 + 주요 뉴스 40건.
- 지난 날짜는 저녁 6시 이후 만든 정리를 확정본으로 Blobs(`daily:day:YYYY-MM-DD`)에 고정, 오늘은 10~30분마다 갱신.
  평일 16:40 `stock-refresh` 가 오늘 정리를 미리 만듦.
- 공부방은 고정 자료(전자책·체크리스트·지표 템플릿)만 표시.
- 차트 개선(같은 날 추가): 차트 위에 종목 이름·코드 + 마우스/손가락을 올린 날의 종가·외국인·기관 매매 표시, 배경에 종목 이름 워터마크.
  골든·데드크로스 날은 세로 강조 막대 + 큰 화살표. 외국인·기관 3일 이상 연속 순매수 기간을 차트 맨 위 두 줄 띠로,
  시작한 날에 ↑ 화살표(글자는 최근 2번만), 가장 많이 산 날 동그라미. 투자자 자료 120거래일로 확대(bizdate 페이지 2번).
