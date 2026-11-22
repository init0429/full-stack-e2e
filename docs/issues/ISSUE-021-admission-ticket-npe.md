# ISSUE-021 증명사진이 없는 1차 합격자가 1명이라도 있으면 수험표 생성이 500 (NPE)

- **상태: 확정** · 심각도: **Major** · 분류: 제품 버그(예외 처리)
- 영향 범위: `GET /forms/admission-ticket`(개별), `GET /admin/forms/admission-tickets`(**전체 — 관리자 원서 목록 진입 시 호출**)
- 재현 테스트: `[E-06]` tests/phase/edge.spec.ts (test.fail)
- 발견 경위: API 로 만든(사진 없는) 합격자로 수험표 테스트를 돌리다가 500 → BE 로그 확인

## 원인 (BE 로그)
```
java.lang.NullPointerException: null
  at java.util.Map.entry(...)
  at ...GenerateAdmissionTicketUseCase.execute(GenerateAdmissionTicketUseCase.java:68)
  at ...GenerateAllAdmissionTicketUseCase.generateAdmissionTicket(GenerateAllAdmissionTicketUseCase.java:90)
```
`Map.entry("identificationPictureUri", fileService.getDownloadPresignedUrl(...))` — 사진 객체가 없으면 null → `Map.entry` 가 NPE

## 사전 조건 (실제로 만들 수 있는가?)
- FE 는 사진이 없으면 1단계를 막지만, **BE `POST /forms` 는 사진 존재를 검사하지 않는다** → API 로 사진 없는 원서 제출 가능
- 또는 업로드 실패를 화면이 숨기는 ISSUE-003 경로

## 재현 단계
1. 접수 기간에 사진 업로드 없이 `POST /forms` → 승인 → (선발로) FIRST_PASSED
2. 그 지원자로 `GET /forms/admission-ticket` → 500
3. 관리자로 `GET /admin/forms/admission-tickets` → 500 (**다른 합격자 전원의 수험표 일괄 출력도 막힘**)

## 기대 결과
사진이 없으면 사진 칸만 비우거나 명확한 4xx. 한 명 때문에 전체 출력이 실패하지 않아야 함
