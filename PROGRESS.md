# 진행 상황 (새 세션에서 이어서 하기)

새 Claude Code 세션을 열 때 이 저장소(wodn1413/economy-portal)를 선택하고
"PROGRESS.md 보고 이어서 해줘" 라고 말하면 됩니다.

## 완료
- [x] 참고 사이트(knowledge-economy-room.netlify.app) 분석 → ANALYSIS.md
- [x] 사이트 코드 작성 + 자동 테스트 통과 (npm run check)
- [x] GitHub 업로드 (Claude GitHub 앱 설치 완료)
- [x] Netlify GitHub 앱 설치 화면까지 진행

## 남은 단계
1. **Netlify 배포**
   - app.netlify.com → Add new project → Import an existing project → GitHub → `economy-portal` 선택
   - Project name 정하기 (예: econ-plus → https://econ-plus.netlify.app)
   - 빌드 설정은 비워둠 (netlify.toml 에 있음)
   - 환경변수: `SESSION_SECRET`(40자 이상 무작위), `SITE_URL`(https://이름.netlify.app)
   - Deploy
2. **카카오 설정** (developers.kakao.com)
   - 앱 만들기 → REST API 키, JavaScript 키 확인
   - 플랫폼 Web 도메인에 사이트 주소 등록
   - 카카오 로그인 활성화 + Redirect URI:
     `https://이름.netlify.app/.netlify/functions/member-auth/callback/kakao`
   - 동의항목: 닉네임 필수
   - Netlify 환경변수에 `KAKAO_REST_API_KEY` 추가 후 재배포
3. **카카오 채널/공유 (선택)**: `public/js/config.js` 의 `kakaoJsKey`, `kakaoChannelPublicId` 또는 `kakaoOpenChatUrl`
4. **내용 채우기**: `public/js/data.js`, `netlify/functions/lib/materials.mjs`, `public/assets/library/`
5. **공개 전**: 카카오 비즈 앱 전환(사업자번호 필요) 해야 다른 사람도 카카오 로그인 가능

자세한 설명은 README.md 참고.
