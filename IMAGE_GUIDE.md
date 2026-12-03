# 이미지 교체 가이드 (Codex · ChatGPT 이미지 생성용)

이 작업 환경에서는 Codex나 이미지 생성 AI를 직접 실행할 수 없습니다.
아래 프롬프트를 **Codex 또는 ChatGPT(이미지 생성)** 에 그대로 붙여 넣고, 나온 그림을
**표의 파일 이름 + `.webp`(또는 `.png`)** 로 저장해 `public/assets/img/` 에 넣은 뒤
"이미지 넣었어"라고 말해 주세요. 크기를 맞추고 코드에 연결하는 것은 제가 합니다.

> 홈 첫 화면은 이제 그림 대신 **실제 시장 데이터 패널**(코스피 30거래일 흐름·코스닥·환율·외국인/기관 매매)입니다.
> 증권·데이터 서비스는 실제 숫자가 가장 전문적으로 보이기 때문에, 첫 화면에는 그림을 넣지 않는 것을 추천합니다.

## 공통 스타일 (모든 프롬프트 앞에 붙이기)

```
Premium fintech editorial 3D render, clean and minimal, Bloomberg/Toss-level polish.
Deep navy (#0E1622) and graphite tones with a single accent of emerald green (#03C75A).
Soft studio lighting, subtle glass and brushed-metal materials, shallow depth of field,
generous negative space, no text, no numbers, no letters, no logos, no real brands,
no people's faces, no money piles, no rockets, no "to the moon" arrows.
```

## 그림 목록

| 파일 이름 | 쓰이는 곳 | 크기(가로×세로) | 프롬프트 (공통 스타일 뒤에 붙이기) |
|---|---|---|---|
| `study-indicator` | 홈·공부방 "보조지표 보는 방법" 카드 | 1600×960 | A floating dark glass monitor showing an abstract candlestick chart with two smooth moving-average curves crossing, thin dashed horizontal support line, emerald glow on the crossing point |
| `study-theme` | 홈·공부방 "앞으로 있을 테마" 카드 | 1600×960 | An elegant dark desk calendar made of frosted glass, a few dates softly highlighted in emerald, small abstract industry objects around it (semiconductor chip, ship hull model, battery cell) |
| `study-us` | 홈·공부방 "미국은 현재" 카드 | 1600×960 | A minimal dark globe with the Americas subtly lit, thin emerald data lines orbiting it, a translucent chart panel floating beside it, night-time financial district mood |
| `section-market` | (선택) 시장 정리 화면 맨 위 띠 | 2400×600 | Wide panoramic abstract of layered translucent line charts receding into depth, navy background, faint grid, emerald highlight line |
| `og-image` | 카카오톡·문자 공유 썸네일 | 1200×630 | (사이트 이름 글자가 들어가야 해서 지금 이미지를 유지하는 것을 추천) |

## 넣으면 안 되는 그림 (법·신뢰 문제)

- 네이버·증권사 등 **실제 회사 로고나 앱 화면을 흉내 낸 그림**
- "매수/매도" 버튼, 목표가, 수익률 % 같은 **투자 권유로 보일 수 있는 글자**
- 실존 인물(연예인·유튜버 등) 얼굴
- 다른 사이트(참고했던 사이트 포함)의 그림을 그대로 가져온 것
