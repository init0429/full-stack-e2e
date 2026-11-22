# ISSUE-011 발표 시각 전에 1차 합격 여부를 API 로 조회 가능

- **상태: 확정** · 최종 심각도: **Critical**
- 재현 테스트: `[ISSUE-011]` tests/phase/first.setup.ts (test.fail) — 실제 스케줄러가 선발한 직후, 발표 하루 전에 호출
- 증거: docs/evidence/run-2026-11-22/result-before-announcement.json, docs/evidence/step1/
- 심각도(초안 당시): **Critical 후보** — 공식 발표 전에 합격 여부가 지원자에게 노출 (공정성·신뢰)
- 영향 범위: `GET /forms/result/first`, `GET /forms/status` (최종 결과 `GET /forms/result/final` 도 같은 구조로 보임)
- 분류: 제품 버그 (권한/시각 검증)

## 사전 조건
- 1차 선발 시각(`selectFirstPassAt`) 이 지났고 발표 시각(`announcementOfFirstPass`) 은 아직 안 됨
  - 순서 규칙상 `선발 <= 발표` 이므로 실제 운영에서 두 시각 사이에 간격이 있으면 항상 발생
- `APPROVED` 였던 원서의 지원자 계정 (USER 로그인)

## 재현 단계
1. 일정: 선발 시각 = 과거, 발표 시각 = 미래 (재현에서는 `PUT /admin/schedules/current` 로 발표만 다음 날로 변경)
2. 학생 계정 쿠키로 `GET /forms/result/first`
3. 같은 쿠키로 `GET /forms/status`

## 기대 결과
발표 시각 전에는 결과를 주지 않는다 (예: 403/400 "발표 전"), `status` 도 합격 여부를 드러내지 않는다.

## 실제 결과
```
announcementOfFirstPass: 2026-11-17T10:00:00   (조회 시각 2026-11-16 22:51 KST)
/forms/result/first -> {"passed":true, ...}
/forms/status       -> {"status":"FIRST_PASSED","firstRoundPassed":true,"firstRoundScore":169.0, ...}
```
화면(`/result/first`)은 FE 가드가 막지만, 쿠키만 있으면 개발자 도구나 다른 클라이언트로 바로 조회됨.

## 원인 (코드)
- `QueryFirstFormResultUseCase` / `QueryFinalFormResultUseCase` 는 `form.isFirstPassedNow()` / `isPassedNow()` 만 반환. 일정 확인 없음
- 상태는 `selectFirstPassAt` 에 스케줄러가 바꿈 → 그 순간부터 `/forms/status` 의 `status` 에도 노출
- 발표 시각 검사는 FE `usePageAccessGuard`(화면) 에만 있음

## 증거
- `docs/evidence/step1/first-result-before-announcement.txt`
- 재현 후 일정은 원래 값으로 되돌림

## 테스트로 만들 것 (Step 5)
`[A-FORM-09] 1차 발표 전 결과 API 조회 거부` — 프리셋 "선발 후 발표 전" 에서 API 호출, 기대: 거부. 현재는 실패하는 테스트가 됨 (발견 증거)
