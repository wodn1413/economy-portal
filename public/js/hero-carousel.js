// 홈 상단 회전 카드: 천천히 돌고 + 마우스/손 드래그 + 양옆 화살표 + 카드 탭→해당 페이지 이동
(function () {
  var stage = document.getElementById('hr-stage'), ring = document.getElementById('hr-ring');
  if (!stage || !ring) return;
  var angle = 0, speed = 0.07, dragging = false, visible = true, startX = 0, startAngle = 0, moved = 0, target = null, pid = null;
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function frame() {
    if (target !== null) {
      var d = target - angle;
      if (Math.abs(d) < 0.4) { angle = target; target = null; }
      else angle += d * 0.14;
    } else if (!dragging && !reduce && visible && !document.hidden) angle += speed;
    ring.style.transform = 'rotateY(' + angle + 'deg)';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // 한 칸(45도)씩 부드럽게 넘기기 — 양옆 화살표
  function step(dir) { var base = (target !== null) ? target : angle; target = Math.round(base / 45) * 45 + dir * 45; }
  var prev = document.getElementById('hr-prev'), next = document.getElementById('hr-next');
  if (prev) prev.addEventListener('click', function () { step(1); });
  if (next) next.addEventListener('click', function () { step(-1); });
  try { new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(stage); } catch (e) {}

  function go(h) { if (h) location.href = h; }
  function cardAt(x, y) { var el = document.elementFromPoint(x, y); return (el && el.closest) ? el.closest('.hr-card') : null; }

  stage.addEventListener('pointerdown', function (e) {
    dragging = true; target = null; moved = 0; startX = e.clientX; startAngle = angle; pid = e.pointerId;
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - startX; if (Math.abs(dx) > moved) moved = Math.abs(dx);
    angle = startAngle + dx * 0.35;
  });
  function end(e) {
    if (!dragging) return;
    dragging = false; stage.classList.remove('dragging');
    try { stage.releasePointerCapture(pid); } catch (_) {}
    // 거의 안 움직였으면 '탭'으로 보고, 손가락/마우스 위치의 카드로 이동(포인터 캡처와 무관하게 직접 히트테스트)
    if (moved <= 6) { var c = cardAt(e.clientX, e.clientY); if (c) go(c.getAttribute('data-href')); }
  }
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', function () { dragging = false; stage.classList.remove('dragging'); });

  // 키보드 접근성
  document.querySelectorAll('.hr-card').forEach(function (el) {
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(el.getAttribute('data-href')); } });
  });
})();
