# ISSUE-018 브라우저 시간대가 KST가 아니면 화면 기간 판정이 어긋남

- 상태: 확정, 심각도: Minor, 분류: 제품 버그(시각 처리)
- 영향 범위: user의 모든 기간 가드(`usePageAccessGuard`), 메인 타임라인, 모바일 로그인 허용 기간, 점검 판정
- 재현 테스트: `[P3-07]` tests/phase/first.spec.ts (test.fail). 같은 계정, 같은 시각에 KST 컨텍스트와 LA 컨텍스트를 비교한다.
- 분석: docs/analysis/schedule-gates.md 2장

## 원인
- API가 일정 시각을 `"2026-11-22T20:45:00"`처럼 오프셋 없이 준다 (BE는 Asia/Seoul 기준).
- FE는 `dayjs(문자열)`로 이 값을 브라우저 시간대로 해석하고, `dayjs()`(브라우저 현재 시각)와 비교한다.
- 표시 문자열은 그대로라서 눈으로는 차이가 보이지 않고, 판정만 어긋난다.

## 재현 단계
1. 1차 발표 직후(P3) 합격자 계정으로 `/result/first` 접속
2. 브라우저 시간대가 Asia/Seoul이면 결과를 볼 수 있다.
3. 같은 계정으로 시간대를 America/Los_Angeles로 바꾸면 "1차 합격 발표 기간이 아닙니다" 모달이 뜨고 메인으로 돌아간다.

## 기대 결과
어느 시간대에서 접속해도 학교 일정(KST) 기준으로 같은 판정이 나온다 (API 값에 `+09:00`을 넣거나 FE에서 `dayjs.tz(..., 'Asia/Seoul')`).

## 증거
screenshots/la-timezone.png
