# ISSUE-021 증명사진이 없는 1차 합격자가 1명이라도 있으면 수험표 생성이 500 (NPE)

- 상태: 확정, 심각도: Major, 분류: 제품 버그(예외 처리)
- 영향 범위: `GET /forms/admission-ticket`(개별), `GET /admin/forms/admission-tickets`(전체. 관리자 원서 목록에 들어갈 때 호출됨)
- 재현 테스트: `[E-06]` tests/phase/edge.spec.ts (test.fail)
- 발견 경위: API로 만든 합격자(사진 없음)로 수험표 테스트를 돌리다가 500이 나서 BE 로그를 확인했다.

## 원인 (BE 로그)
```
java.lang.NullPointerException: null
  at java.util.Map.entry(...)
  at ...GenerateAdmissionTicketUseCase.execute(GenerateAdmissionTicketUseCase.java:68)
  at ...GenerateAllAdmissionTicketUseCase.generateAdmissionTicket(GenerateAllAdmissionTicketUseCase.java:90)
```
`Map.entry("identificationPictureUri", fileService.getDownloadPresignedUrl(...))`에서 사진 객체가 없으면 값이 null이 되고, `Map.entry`가 NPE를 던진다.

## 사전 조건 (실제로 만들 수 있는가?)
- FE는 사진이 없으면 1단계에서 막지만, BE `POST /forms`는 사진이 있는지 검사하지 않는다. 그래서 API로는 사진 없는 원서를 낼 수 있다.
- 업로드 실패를 화면이 숨기는 ISSUE-003 경로로도 생길 수 있다.

## 재현 단계
1. 접수 기간에 사진을 올리지 않고 `POST /forms`, 승인, 선발을 거쳐 FIRST_PASSED로 만든다.
2. 그 지원자로 `GET /forms/admission-ticket`을 부르면 500
3. 관리자로 `GET /admin/forms/admission-tickets`를 불러도 500. 다른 합격자 전원의 수험표 일괄 출력까지 막힌다.

## 기대 결과
사진이 없으면 사진 칸만 비우거나 분명한 4xx를 준다. 한 명 때문에 전체 출력이 실패하면 안 된다.
