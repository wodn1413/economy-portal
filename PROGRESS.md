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

## 남은 단계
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
