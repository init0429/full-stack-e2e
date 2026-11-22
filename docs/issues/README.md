# 발견한 문제 (23건)

- 1건 = 파일 1개. 각 파일에 심각도·영향 범위·사전 조건·재현 단계·기대/실제 결과·증거·**재현 테스트 ID** 가 있다.
- 재현 테스트는 `test.fail()` 로 표시되어 있다 → 버그가 고쳐지면 해당 테스트가 "unexpectedly passed" 로 알려준다.
- 수정은 하지 않았다 (대상 서비스 코드를 바꾸지 않는 것이 이번 검증의 전제). 원인 위치는 파일마다 적었다.

## 심각도 기준
| 등급 | 기준 |
|---|---|
| Critical | 핵심 흐름 진행 불가, 권한/공정성 침해, 데이터 유실 |
| Major | 주요 기능 오동작 또는 다수 사용자에게 영향, 우회 방법은 있음 |
| Minor | 부가 기능 오류, 안내·표시 문제, 특정 조건에서만 발생 |
| Trivial | 문구, 사소한 UI |

## 목록 (심각도순)
| ID | 제목 | 심각도 | 분류 | 재현 테스트 |
|---|---|---|---|---|
| [ISSUE-011](ISSUE-011-result-before-announcement.md) | 발표 시각 전에 1차 합격 여부를 API 로 조회 가능 | **Critical** | 권한/시각 검증 | `[ISSUE-011]` |
| [ISSUE-004](ISSUE-004-daum-postcode-domain.md) | 주소 검색 스크립트 도메인 `t1.daumcdn.net` 2026-11-30 종료 예정 → 원서 2단계 진행 불가 위험 | **Critical(기한부)** | 외부 의존성 | `[R-07]` `[R-08]` |
| [ISSUE-013](ISSUE-013-examination-number-race.md) | 동시 원서 제출 시 수험번호 경쟁 조건으로 409 | **Major** | 동시성 | `[A-FORM-01] 동시` |
| [ISSUE-020](ISSUE-020-unapproved-forms-in-selection.md) | 미승인 원서가 1차 선발에서 빠진 채 남고, 화면마다 "승인 대기"/"불합격" 으로 다르게 안내 | **Major** | 업무 규칙 | `[SCHED-01]` `[P3-04]` |
| [ISSUE-021](ISSUE-021-admission-ticket-npe.md) | 사진 없는 1차 합격자 1명 때문에 개별·전체 수험표 생성 500 (NPE) | **Major** | 예외 처리 | `[E-06]` |
| [ISSUE-003](ISSUE-003-photo-upload-silent-failure.md) | 증명사진 S3 업로드 실패를 사용자에게 알리지 않음 | **Major** | 오류 처리 | `[R-06]` |
| [ISSUE-001](ISSUE-001-localstack-latest-auth.md) | `localstack:latest` 가 auth token 없이 기동 실패 | Major | 환경·설정 | 인프라 (4.4 고정) |
| [ISSUE-002](ISSUE-002-local-run-docs-gap.md) | 로컬 실행 문서/설정 누락 (스키마, S3 endpoint, env) | Major | 문서 | 인프라 |
| [ISSUE-006](ISSUE-006-user-sees-admin-shell.md) | USER 세션으로 admin 화면 틀이 열림 | Minor | 권한 UI | `[A-AUTH-UI-03]` |
| [ISSUE-007](ISSUE-007-shared-session-cookie.md) | user/admin 세션 쿠키 공유 → ADMIN 으로 지원자 사이트 접속 시 403 | Minor | 세션 | `[A-AUTH-UI-05]` |
| [ISSUE-009](ISSUE-009-sms-failure-consumes-rate-limit.md) | SMS 발송 실패도 rate limit 을 소모 | Minor | 오류 처리 | `[A-USER-02]` |
| [ISSUE-012](ISSUE-012-notice-not-found-nan.md) | 없는 공지 id → "NaN년 NaN월" | Minor | UI | `[U-NAV-08]` |
| [ISSUE-014](ISSUE-014-export-click-ignored.md) | 엑셀 데이터 준비 전 클릭은 조용히 무시 | Minor | UX | `[R-05]` |
| [ISSUE-015](ISSUE-015-a11y-labels-contrast.md) | 입력칸 label 미연결 + 명도 대비 부족(전 화면) | Minor | 접근성 | `[ACC-01]` `[ACC-04]` |
| [ISSUE-016](ISSUE-016-loading-error-states.md) | 로딩·실패·오프라인 상태가 화면에 드러나지 않음 | Minor | UX | `[R-01~03]` |
| [ISSUE-017](ISSUE-017-login-double-request.md) | 로그인 중 버튼 비활성화 없음 → 중복 요청 | Minor | 중복 제출 | `[R-04]` |
| [ISSUE-018](ISSUE-018-timezone-gating.md) | 브라우저 시간대가 KST 가 아니면 기간 판정이 어긋남 | Minor | 시각 처리 | `[P3-07]` |
| [ISSUE-019](ISSUE-019-form-editor-after-result.md) | 1차 결과 이후 /form 에 빈 작성 화면 | Minor | 상태 매핑 | `[P3-05]` |
| [ISSUE-022](ISSUE-022-form-period-bypass.md) | 접수 기간 밖에도 원서 작성 화면이 열림 | Minor | 기간 가드 | `[E-02]` |
| [ISSUE-023](ISSUE-023-inspection-month-off-by-one.md) | 점검 안내 날짜가 한 달 전으로 표시 | Minor | 표시 | `[E-05]` |
| [ISSUE-005](ISSUE-005-neis-error-hidden.md) | NEIS 오류를 빈 검색 결과로 숨김 | Minor | 오류 처리 | 수동 (BE 재기동 필요) |
| [ISSUE-008](ISSUE-008-a11y-enum-labels.md) | 라디오/체크박스 접근성 이름이 enum 코드 | Minor | 접근성 | 수동 |
| [ISSUE-010](ISSUE-010-ui-display.md) | 화면 표시 문제 모음 (잘림, 줄바꿈, 겹침) | Trivial~Minor | UI | 수동 + `[N-01]` |

## 문제 아님으로 확인한 것 (참고)
- 원서 초안 "제출" 연타 → 성공 1번, 원서 1개 (`[U-FORM-06]`)
- 로그아웃한 refreshToken 재사용 → 거부 (`[A-AUTH-03]`)
- 다른 지원자 원서 조회 → 거부 (`[A-FORM-15]`)
- ADMIN 전용 API 20개 비로그인 401 / USER 403, USER 전용 API 7개 ADMIN 403 (`tests/api/authz.spec.ts`)
- 공지·FAQ 삭제에 확인 절차가 없다 (즉시 삭제) — 이슈로 올리지는 않고 보고서 관찰 사항으로 기록
