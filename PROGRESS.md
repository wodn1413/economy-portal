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

## 남은 단계
0. **실시세 연결 (한국투자증권 KIS Open API)**
   - 한국투자증권 계좌 → apiportal.koreainvestment.com 에서 Open API 신청 → 실전투자 App Key / App Secret 발급
   - Netlify 환경변수에 `KIS_APP_KEY`, `KIS_APP_SECRET` 추가 후 재배포 (키는 채팅·저장소에 넣지 말 것)
   - 코드는 시세 조회(일봉, 투자자별 매매동향)만 호출. 잔고·주문 기능 없음 → 사이트 방문자에게 계좌가 보이지 않음
   - 평일 16:40(KST) 자동 갱신(stock-refresh), 종목 추가는 `netlify/functions/lib/market.mjs` 의 WATCHLIST + `public/js/analysis.js` 의 STOCKS
   - 키움 REST API는 고정 IP 등록이 필요해서 Netlify(IP 고정 안 됨)와 맞지 않음
1. **카카오 설정** (developers.kakao.com)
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
