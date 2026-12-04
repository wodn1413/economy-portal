// 사이트 공개 설정 (브라우저에 노출되어도 되는 값만!)
window.SITE_CONFIG = {
  siteName: '주식인사이트',
  tagline: '공개 시세와 지표를 쉽게 정리한 주식 정보·공부 사이트.',
  // Kakao Developers > 앱 키 > JavaScript 키 (공유하기·채널 상담 버튼용. REST API 키는 서버 환경변수에만!)
  kakaoJsKey: '',
  // 카카오톡 채널 관리자센터 > 채널 정보 > 채널 공개 ID (예: _AbCdE). 비우면 채널 상담 버튼이 숨겨집니다.
  kakaoChannelPublicId: '',
  // 오픈채팅방 주소(선택). 채널 대신 오픈채팅으로 연결하고 싶을 때.
  kakaoOpenChatUrl: '',
  // 허용할 추천(ref) 코드 목록. 서버 REFERRALS 환경변수와 맞춰주세요.
  referralCodes: ['db-3tc93', 'db-2r6zb'],
  // ── 약관·개인정보처리방침에 들어갈 운영자 정보 (공개 전에 꼭 채워 주세요) ──
  operator: {
    name: '주식인사이트 운영자', // 운영자 이름 또는 상호
    bizNo: '',       // 사업자등록번호 (있으면)
    contact: 'oneuluikoseupi@gmail.com', // 문의 이메일 또는 전화 (사이트에 공개됩니다)
    privacyOfficer: '주식인사이트 운영자', // 개인정보 보호책임자 (없으면 운영자 이름과 동일하게)
    effectiveDate: '2026-12-04' // 방침 시행일
  }
};
