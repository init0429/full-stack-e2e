# ISSUE-018 브라우저 시간대가 KST 가 아니면 화면 기간 판정이 어긋남

- **상태: 확정** · 심각도: **Minor** · 분류: 제품 버그(시각 처리)
- 영향 범위: user 의 모든 기간 가드(`usePageAccessGuard`), 메인 타임라인, 모바일 로그인 허용 기간, 점검 판정
- 재현 테스트: `[P3-07]` tests/phase/first.spec.ts (test.fail) — 같은 계정, 같은 시각에 KST 컨텍스트와 LA 컨텍스트 비교
- 분석: docs/analysis/schedule-gates.md 2장

## 원인
- API 가 일정 시각을 `"2026-11-22T20:45:00"` 처럼 **오프셋 없이** 준다 (BE 는 Asia/Seoul 기준)
- FE 는 `dayjs(문자열)` 로 **브라우저 시간대**로 해석하고, `dayjs()`(브라우저 현재 시각)와 비교
- 표시 문자열은 그대로라 눈으로는 차이가 안 보이고, **판정만** 어긋난다

## 재현 단계
1. 1차 발표 직후(P3) 합격자 계정으로 `/result/first` 접속
2. 브라우저 시간대 Asia/Seoul → 결과 확인 가능
3. 같은 계정, 시간대 America/Los_Angeles → "1차 합격 발표 기간이 아닙니다" 모달 → 메인으로 튕김

## 기대 결과
어느 시간대에서 접속해도 학교 일정(KST) 기준으로 같은 판정 (API 에 `+09:00` 포함 또는 FE 에서 `dayjs.tz(..., 'Asia/Seoul')`)

## 증거
screenshots/la-timezone.png
