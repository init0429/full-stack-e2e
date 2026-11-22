# ISSUE-019 1차 결과가 나온 지원자가 /form에 들어가면 빈 원서 작성 화면이 열림

- 상태: 확정, 심각도: Minor, 분류: 제품 버그(상태 매핑)
- 영향 범위: user `/form`, 상태 FIRST_PASSED / FIRST_FAILED / PASSED / FAILED / NO_SHOW / ENTERED
- 재현 테스트: `[P3-05]` tests/phase/first.spec.ts (test.fail)
- 분석: docs/analysis/routes.md "Step 5로 넘길 확인 항목" 1번을 확인한 결과

## 원인
`FormStatusManager`가 SUBMITTED / FINAL_SUBMITTED·RECEIVED·APPROVED / REJECTED만 FE 단계에 매핑한다. 나머지 상태는 기본값인 `지원자정보`가 된다.

## 재현 단계
1. 1차 합격자(FIRST_PASSED)로 로그인해서 헤더의 "원서 작성"을 클릭 (또는 `/form` 직접 접근)

## 기대 결과
제출 완료나 결과 안내 화면

## 실제 결과
빈 "지원자 정보" 1단계 화면이 열린다 (screenshots/form-after-result.png). 끝까지 작성해도 BE가 기간·중복을 이유로 거부한다.
