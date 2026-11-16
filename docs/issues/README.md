# issues

Step 1 코드 분석·Step 2 수동 기동 중 발견한 **후보**. 아직 확정 이슈가 아니다.
Step 5 에서 자동화 테스트로 재현되면 `ISSUE-NNN-*.md` 로 승격하고, 아니면 사유와 함께 닫는다.

| ID | 제목 | 분류 | 심각도(초안) |
|---|---|---|---|
| DRAFT-001 | `localstack:latest` 가 auth token 없이 기동 실패 | 환경·설정 | Major |
| DRAFT-002 | 로컬 실행 문서/설정 누락 (스키마, S3 endpoint, env 항목) | 문서·버전 불일치 | Major |
| DRAFT-003 | 증명사진 S3 업로드 실패를 사용자에게 알리지 않음 | 제품 버그 | Major |
| DRAFT-004 | 주소 검색 스크립트 도메인 `t1.daumcdn.net` 종료 예정 (2026-11-30) | 제품 버그(외부 의존) | Critical 후보 |
| DRAFT-005 | NEIS 오류를 빈 검색 결과로 숨김 | 제품 버그 | Minor |
| DRAFT-006 | USER 세션으로 admin 화면 틀이 열림 | 제품 버그(권한 UI) | Minor |
| DRAFT-007 | user/admin 세션이 같은 쿠키를 공유 | 환경·설정 (운영 영향 미확인) | Minor |
| DRAFT-008 | 라디오/체크박스 접근성 이름이 enum 코드 | 접근성 | Minor |
| DRAFT-009 | SMS 발송 실패도 rate limit 횟수를 소모 | 제품 버그 | Minor |
| DRAFT-010 | 화면 표시 문제 모음 | 제품 버그(UI) | Trivial~Minor |
| DRAFT-011 | 발표 시각 전에 합격 여부를 API 로 조회 가능 | 제품 버그(시각 검증) | Critical 후보 |
