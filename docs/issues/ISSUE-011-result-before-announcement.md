# ISSUE-011 발표 시각 전에 1차 합격 여부를 API로 조회 가능

- 상태: 확정, 최종 심각도: Critical
- 재현 테스트: `[ISSUE-011]` tests/phase/first.setup.ts (test.fail). 실제 스케줄러가 선발한 직후, 발표 하루 전에 호출한다.
- 증거: docs/evidence/run-2026-11-22/result-before-announcement.json, docs/evidence/step1/
- 심각도(초안 당시): Critical 후보. 공식 발표 전에 합격 여부가 지원자에게 드러나므로 공정성과 신뢰 문제다.
- 영향 범위: `GET /forms/result/first`, `GET /forms/status` (최종 결과 `GET /forms/result/final`도 같은 구조로 보임)
- 분류: 제품 버그 (권한/시각 검증)

## 사전 조건
- 1차 선발 시각(`selectFirstPassAt`)은 지났고 발표 시각(`announcementOfFirstPass`)은 아직 오지 않음
  - 순서 규칙상 `선발 <= 발표`이므로, 실제 운영에서 두 시각 사이에 간격이 있으면 항상 생긴다.
- `APPROVED`였던 원서의 지원자 계정 (USER 로그인)

## 재현 단계
1. 일정: 선발 시각은 과거, 발표 시각은 미래 (재현할 때는 `PUT /admin/schedules/current`로 발표만 다음 날로 바꿈)
2. 학생 계정 쿠키로 `GET /forms/result/first`
3. 같은 쿠키로 `GET /forms/status`

## 기대 결과
발표 시각 전에는 결과를 주지 않고(예: 403/400 "발표 전"), `status`도 합격 여부를 드러내지 않는다.

## 실제 결과
```
announcementOfFirstPass: 2026-11-17T10:00:00   (조회 시각 2026-11-16 22:51 KST)
/forms/result/first -> {"passed":true, ...}
/forms/status       -> {"status":"FIRST_PASSED","firstRoundPassed":true,"firstRoundScore":169.0, ...}
```
화면(`/result/first`)은 FE 가드가 막는다. 하지만 쿠키만 있으면 개발자 도구나 다른 클라이언트로 바로 조회할 수 있다.

## 원인 (코드)
- `QueryFirstFormResultUseCase` / `QueryFinalFormResultUseCase`는 `form.isFirstPassedNow()` / `isPassedNow()`만 돌려주고 일정을 확인하지 않는다.
- 상태는 `selectFirstPassAt`에 스케줄러가 바꾼다. 그 순간부터 `/forms/status`의 `status`에도 드러난다.
- 발표 시각 검사는 FE `usePageAccessGuard`(화면)에만 있다.

## 증거
- `docs/evidence/step1/first-result-before-announcement.txt`
- 재현한 뒤 일정은 원래 값으로 되돌렸다.

## 테스트로 만들 것 (Step 5)
`[A-FORM-09] 1차 발표 전 결과 API 조회 거부`. 프리셋 "선발 후 발표 전"에서 API를 호출하고 거부를 기대한다. 지금은 실패하는 테스트가 되며, 이것이 발견 증거다.
