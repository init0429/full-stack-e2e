# ISSUE-020 승인되지 않은 원서는 1차 선발에서 빠진 채 남고, 화면마다 다르게 안내됨

- 상태: 확정, 심각도: Major, 분류: 제품 버그(업무 규칙/안내 불일치)
- 영향 범위: 1차 선발 시각에 FINAL_SUBMITTED / RECEIVED(확인 중) / SUBMITTED 상태인 원서
- 재현 테스트: `[SCHED-01]`(선발 대상 확인, tests/phase/first.setup.ts), `[P3-04]`(test.fail, tests/phase/first.spec.ts)
- 분석: docs/analysis/form-lifecycle.md 발견 3번을 확인한 결과

## 사전 조건
- 최종 제출했지만 관리자가 승인하지 않은 원서 (운영에서는 관리자 처리가 늦어지는 일이 흔함)

## 재현 단계
1. 지원자 A가 최종 제출(FINAL_SUBMITTED), 관리자는 승인하지 않음
2. 1차 선발 시각이 되어 스케줄러가 실행됨 (`SelectFirstPassUseCase`는 `findApproved...`만 조회)
3. 1차 발표 후 A로 `/management`, `/result/first` 확인

## 실제 결과
- DB 상태: 선발 후에도 FINAL_SUBMITTED 그대로다 (합격도 불합격도 아님).
- `/management`: "원서가 최종 제출되었습니다. 담당 선생님의 원서 승인을 기다려주세요."
- `/result/first`의 결과 확인: "합격자 명단에 없습니다." (불합격 안내)
- 같은 지원자가 한쪽에서는 "승인 대기", 다른 쪽에서는 "불합격"을 본다.

## 기대 결과(논의 필요)
선발 전에 미처리 원서를 막거나(관리자 경고), 선발할 때 FIRST_FAILED 등으로 분명하게 처리하고, 안내 문구를 맞춘다.
