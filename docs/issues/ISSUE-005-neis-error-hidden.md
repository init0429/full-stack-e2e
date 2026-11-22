# ISSUE-005 NEIS 오류를 빈 검색 결과로 숨김

- **상태: 확정** · 최종 심각도: **Minor**
- 재현 테스트: 자동화 안 함 (BE 의 NEIS_KEY 를 바꿔 재기동해야 함). Step 2 수동 재현
- 증거: docs/setup-notes.md 표 #7
- 심각도(초안 당시): Minor — 운영 키 만료/장애 시 "학교가 없다" 로 보여 원인 파악이 어려움
- 영향 범위: user `/form` 3단계 학교 검색, `GET /schools`
- 분류: 제품 버그

## 재현 단계
1. BE 를 유효하지 않은 `NEIS_KEY` 로 실행
2. `GET /schools?q=부산중학교`

## 실제 결과
- NEIS 응답: `{"RESULT":{"CODE":"ERROR-290","MESSAGE":"인증키가 유효하지 않습니다..."}}`
- BE 응답: `200 {"code":"OK","dataList":[]}` → 화면은 빈 목록, 오류 표시 없음

## 기대 결과
외부 API 오류는 오류로 전달(5xx 또는 오류 메시지)되어 "검색 결과 없음" 과 구분된다.

## 원인 (코드)
`infrastructure/neis/SearchSchoolService` 가 응답의 `RESULT` 오류를 확인하지 않고 `schoolInfo` 만 읽음.

## 메모
`NEIS_KEY` 를 비우면 NEIS 샘플 모드(키 없이 최대 5건)로 동작 — 로컬 검증에 사용.
