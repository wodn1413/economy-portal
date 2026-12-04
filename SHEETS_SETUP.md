# 가입 회원을 구글 스프레드시트(엑셀)로 자동으로 받기

가입이 생길 때마다 운영자의 구글 스프레드시트에 한 줄씩 자동으로 들어옵니다.
구글 시트는 엑셀처럼 쓰고, 파일 → 다운로드 → Microsoft Excel(.xlsx) 로 내려받을 수 있습니다.

## 사장님이 하실 일 (10분, 무료)

1. **구글 스프레드시트 만들기**: https://sheets.new 에서 새 시트를 하나 만듭니다. 이름 예: "주식인사이트 회원".
2. **스크립트 열기**: 그 시트에서 상단 메뉴 **확장 프로그램 → Apps Script**.
3. 안에 있는 내용을 지우고 **아래 코드를 그대로 붙여넣기** 합니다.
4. 💾 저장(디스크 아이콘).
5. **배포**: 오른쪽 위 **배포 → 새 배포 →** 톱니바퀴에서 **웹 앱** 선택 →
   - 실행 계정: **나**
   - 액세스 권한: **모든 사용자**
   - **배포** → (구글 권한 허용 창이 뜨면 본인 계정으로 허용)
6. 나오는 **웹 앱 URL**(`https://script.google.com/macros/s/..../exec`)을 복사해서 저(클로드)에게 알려 주세요.
   - 그러면 제가 사이트 서버 설정에 넣습니다. 그다음부터 가입이 자동으로 시트에 쌓입니다.

> 추가 안전장치(선택): 아래 코드의 `TOKEN` 값을 아무 문자열로 바꾸면, 그 값을 아는 요청만 받습니다. 바꿨다면 그 값도 함께 알려 주세요.

## 붙여넣을 Apps Script 코드

```javascript
// 주식인사이트 회원 수집 웹훅. 같은 전화번호면 덮어써서 한 줄로 유지.
const TOKEN = ''; // 비워 두면 토큰 검사 안 함. 쓰려면 아무 문자열로.
const HEADERS = ['가입/변경일','구분','이름','닉네임','연락처','받고 싶은 자료','남긴 말','개인정보 동의일','가입 IP','추천인'];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    if (TOKEN && d.token !== TOKEN) return ok('bad token');
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
    const row = [d.createdKST||'', d.event||'', d.name||'', d.nickname||'', d.phone||'', d.interests||'', d.note||'', d.consentKST||'', d.ip||'', d.referral||''];
    // 같은 연락처(5번째 칸)가 있으면 그 줄을 갱신, 없으면 새 줄 추가
    const phones = sh.getRange(1,5,Math.max(sh.getLastRow(),1),1).getValues().map(r=>String(r[0]));
    const idx = d.phone ? phones.indexOf(String(d.phone)) : -1;
    if (idx > 0) sh.getRange(idx+1,1,1,row.length).setValues([row]);
    else sh.appendRow(row);
    return ok('ok');
  } catch (err) { return ok('error: ' + err); }
}
function ok(msg){ return ContentService.createTextOutput(msg).setMimeType(ContentService.MimeType.TEXT); }
```

## 참고
- 자동으로 들어오는 칸: 가입/변경일, 구분(가입·재가입·자료선택), 이름, 닉네임, 연락처, 받고 싶은 자료, 남긴 말, 개인정보 동의일, 가입 IP, 추천인.
- 관리자 사이트의 "엑셀로 받기"(수동 다운로드)는 그대로 쓸 수 있습니다. 둘 다 써도 됩니다.
- 시트에도 개인정보(연락처)가 담기므로, 시트 공유 범위를 **본인만** 으로 두세요.
- 서버 쪽은 환경변수 `SHEETS_WEBHOOK_URL`(과 선택적으로 `SHEETS_WEBHOOK_TOKEN`)로 연결합니다. URL 을 주시면 제가 넣습니다.
