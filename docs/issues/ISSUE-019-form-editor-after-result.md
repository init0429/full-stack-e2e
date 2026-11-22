# ISSUE-019 1차 결과가 나온 지원자가 /form 에 들어가면 빈 원서 작성 화면이 열림

- **상태: 확정** · 심각도: **Minor** · 분류: 제품 버그(상태 매핑)
- 영향 범위: user `/form`, 상태 FIRST_PASSED / FIRST_FAILED / PASSED / FAILED / NO_SHOW / ENTERED
- 재현 테스트: `[P3-05]` tests/phase/first.spec.ts (test.fail)
- 분석: docs/analysis/routes.md "Step 5 로 넘길 확인 항목" 1번 → 확인됨

## 원인
`FormStatusManager` 가 SUBMITTED / FINAL_SUBMITTED·RECEIVED·APPROVED / REJECTED 만 FE 단계에 매핑 → 나머지 상태는 기본값 `지원자정보`

## 재현 단계
1. 1차 합격자(FIRST_PASSED) 로그인 → 헤더 "원서 작성" 클릭 (또는 `/form` 직접 접근)

## 기대 결과
제출 완료/결과 안내 화면

## 실제 결과
빈 "지원자 정보" 1단계 화면 (screenshots/form-after-result.png). 끝까지 작성해도 BE 가 기간·중복으로 거부한다.
