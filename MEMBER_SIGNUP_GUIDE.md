# 회원가입 + 관리자 엑셀 받기 — 다른 사이트에 옮기는 방법

이 저장소(`wodn1413/economy-portal`)의 회원가입·관리자 기능을 **다른 Netlify 사이트**에 똑같이 넣을 때 쓰는 안내서입니다.
다른 클로드 대화에는 **아래 "그대로 붙여 넣을 요청문"** 을 주면 됩니다.

## 무엇이 어떻게 돌아가나
1. 방문자가 회원가입 창(이름·닉네임·연락처·관심 항목·남긴 말·개인정보 동의)을 채움 → `netlify/functions/account.mjs` 가 받음
2. 회원 정보는 Netlify 안의 저장소 **Netlify Blobs**(이름 `members`)에 저장 — 별도 데이터베이스 가입 필요 없음
3. 관리자는 `/admin` 페이지에서 비밀번호로 들어가 가입자 목록을 보고 **[엑셀로 받기]** 를 누르면
   `netlify/functions/admin.mjs` 가 엑셀에서 한글이 깨지지 않는 CSV 파일(`members-날짜.csv`)을 내려줌

## 옮겨야 할 파일
| 파일 | 하는 일 |
|---|---|
| `netlify/functions/account.mjs` | 회원가입·로그인·닉네임 중복 확인 |
| `netlify/functions/admin.mjs` | 관리자 로그인, 회원 목록, 엑셀(CSV) 내려받기 |
| `netlify/functions/lib/store.mjs` | 회원 정보 저장(Netlify Blobs) |
| `netlify/functions/lib/session.mjs` | 로그인 쿠키 서명 |
| `public/admin.html`, `public/js/admin.js` | 관리자 화면 |
| `public/js/account.js` | 회원가입·로그인 창 (사이트 디자인에 맞게 손볼 것) |
| `package.json` 의 `@netlify/blobs` | 저장소 라이브러리 |

## Netlify에 넣어야 할 설정값 (사이트마다 **새로** 만들 것)
Netlify 관리 화면 → 해당 사이트 → **Project configuration → Environment variables** 에서 추가:
- `ADMIN_PASSWORD` — 관리자 페이지 비밀번호 (이 사이트와 **다른** 값으로)
- `SESSION_SECRET` — 아무 긴 무작위 문자열(40자 이상)
- (선택) `REFERRALS` — 추천인 코드 목록. 안 쓰면 비워 둠

⚠️ 비밀번호·토큰은 채팅에 붙여 넣지 말고 Netlify 화면에 직접 입력하세요.

## 그대로 붙여 넣을 요청문 (다른 클로드에게)
```
내 다른 사이트(GitHub 저장소 wodn1413/economy-portal)에 있는 회원가입 + 관리자 엑셀 받기 기능을
지금 이 사이트에도 똑같이 넣어 줘. 저장소의 MEMBER_SIGNUP_GUIDE.md 를 먼저 읽고 거기 적힌 파일들을 참고해.
- 저장소는 Netlify Functions + Netlify Blobs(저장소 이름 members)를 써.
- 회원가입 항목: 이름, 닉네임, 연락처, 관심 항목, 남긴 말, 개인정보 수집·이용 동의(필수)
- /admin 페이지에서 비밀번호로 로그인하면 가입자 목록이 보이고 [엑셀로 받기]로 CSV를 받을 수 있게.
- 화면 디자인은 지금 이 사이트에 맞춰 줘.
- ADMIN_PASSWORD, SESSION_SECRET 은 내가 Netlify 설정에 직접 넣을 테니 넣는 위치만 알려 줘.
- 답변은 한국어로만.
```

## 주의
- **배포 크레딧:** 다른 사이트도 같은 Netlify 팀(요금제)에 있으면 크레딧을 **함께 씁니다.** 배포 1번 = 15 크레딧.
- **개인정보:** 연락처를 받으므로 가입 창의 "개인정보 수집·이용 동의"를 꼭 넣고, 운영자 정보가 정해지면 개인정보처리방침 페이지도 만드세요.
- 다른 클로드가 이 저장소를 읽으려면 같은 GitHub 계정이 연결돼 있어야 합니다(저장소가 비공개라면 특히).
