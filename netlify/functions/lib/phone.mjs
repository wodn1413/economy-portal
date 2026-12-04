// 누가 봐도 가짜인 휴대폰 번호 (public/js/layout.js 의 fakePhone 과 같은 규칙)
export const fakePhone = d => { d = String(d || '').replace(/\D/g, ''); if (!/^01[016789]\d{7,8}$/.test(d)) return true; const b = d.slice(3);
  if (d.startsWith('010') && (d.length !== 11 || !/[2-9]/.test(b[0]))) return true;
  if (/^(\d)\1+$/.test(b) || ['12345678', '23456789', '87654321', '98765432', '12341234', '56785678', '11112222', '12121212'].includes(b)) return true;
  return false; };
