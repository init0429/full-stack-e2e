# ISSUE-023 점검 안내 화면의 날짜가 한 달 전으로 표시됨

- **상태: 확정** · 심각도: **Minor** · 분류: 제품 버그(표시)
- 영향 범위: user `/inspection` (점검 기간에는 모든 경로가 이 화면으로 감)
- 재현 테스트: `[E-05]` tests/phase/edge.spec.ts (test.fail), 화면: screenshots/inspection.png

## 원인
`apps/user/src/utils/formatScheduleDate.ts` 의 `'SCHEDULE'` 분기
```ts
return `${start.year()}년 ${start.month()}월 ...`   // dayjs.month() 는 0부터 -> +1 누락
```
같은 파일의 다른 분기(FORM, INTERVIEW, REGISTRATION)는 `month() + 1` 을 쓴다.

## 재현 단계
1. 점검 기간을 2026-11-22 20:51 ~ 21:52 로 설정
2. 아무 화면 접속 → `/inspection`

## 실제 결과
"일시: 2026년 **10월** 22일 20:51 ~ 2026년 **10월** 22일 21:52"

## 기대 결과
"2026년 11월 22일 ..."
