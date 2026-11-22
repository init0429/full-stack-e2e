# 커버리지 표

> 행의 ID 는 `docs/analysis/routes.md`(R-*), `api-matrix.md`(A-*) 와 같다. 칸의 값은 테스트 ID (`[U-AUTH-01]` 처럼 테스트 이름 앞에 붙어 있음).
> 표기: ✅ 자동화(통과) · 🐞 자동화(알려진 버그 재현, test.fail) · 👀 수동 확인(Step 2) · — 미검증(사유)
> 빈 칸: 그 역할·기기 조합은 따로 검증하지 않았다는 뜻입니다. 대부분 로그인과 상관없는 공개 화면이라 비로그인 열의 결과로 갈음했습니다. 모바일 열의 빈 칸은 모바일에서 확인하지 않은 화면입니다.

## 1. 화면 × 역할 × 기기

### user (21 화면 + 모바일 3 화면)
| ID | 경로 | 비로그인 | USER(데스크톱) | 모바일 | 비고 |
|---|---|---|---|---|---|
| R-U-01 | `/` | ✅ U-NAV-01 | ✅ U-AUTH-04, P3-01(1차 발표 박스) | ✅ M-01 | 일정 없음 ✅ E-04, 시간대 🐞 P3-07 |
| R-U-02 | `/login` | ✅ U-AUTH-04/05/06, ACC-02 | ✅ U-AUTH-07(이미 로그인) | ✅ M-02 | 오프라인 🐞 R-03, 연타 🐞 R-04 |
| R-U-03 | `/signup` | ✅ U-AUTH-01/02/03 | — | ✅ M-01 | |
| R-U-04 | `/password` | ✅ U-AUTH-09 | — | — | |
| R-U-05 | `/withdrawal` | ✅ U-NAV-02 | 👀 | — | 탈퇴 실행은 미자동화(시간) |
| R-U-06 | `/form` | ✅ U-NAV-02 | ✅ U-FORM-01~07, 🐞 P3-05, 🐞 E-02 | ✅ M-01(차단) | 사진 실패 🐞 R-06, 우편번호 장애 ✅ R-07 |
| R-U-07 | `/management` | ✅ U-NAV-02 | ✅ U-NAV-04, A-FORM-UI-02, P3-02/03, 🐞 P3-04 | ✅ M-01 | |
| R-U-08 | `/result/first` | ✅ U-NAV-02 | ✅ U-NAV-03(기간 밖), P3-01/02, 🐞 P3-07 | ✅ PM-01/02 | |
| R-U-09 | `/result/final` | ✅ U-NAV-02 | ✅ U-NAV-03(기간 밖) | — | 최종 발표 단계(P5)는 미자동화 → 보고서 11장 |
| R-U-10 | `/enrollment` | ✅ U-NAV-02 | ✅ U-NAV-03(기간 밖) | — | 입학 등록(P6)은 미자동화 → 보고서 11장 |
| R-U-11 | `/notice` | ✅ U-NAV-01/05 | ✅ A-NOTICE-UI-01(작성·수정·삭제 반영) | ✅ M-01 | 지연 ✅ R-01, 500 🐞 R-02 |
| R-U-12 | `/notice/[id]` | ✅ A-NOTICE-UI-01 | | | 없는 id 🐞 U-NAV-08 |
| R-U-13 | `/faq` | ✅ U-NAV-01, A-FAQ-UI-01 | | | |
| R-U-14 | `/fair` | ✅ U-NAV-01, A-FAIR-UI-01 | | | |
| R-U-15 | `/fair/student/[id]` | ✅ A-FAIR-UI-01(신청 → 문자) | | | |
| R-U-16 | `/fair/teacher/[id]` | — | | | 학생용과 같은 컴포넌트 구조, 시간상 생략 |
| R-U-17 | `/simulation` | ✅ U-NAV-01, ACC-01 | | | 계산식 검증은 미자동화 |
| R-U-18 | `/inspection` | ✅ U-NAV-07, E-03, 🐞 E-05 | | | |
| R-U-19~21 | `/tos` `/privacy` `/collection` | ✅ U-NAV-01 | | | |
| R-M-01~03 | 모바일 LOGIN/MAIN/RESULT | ✅ M-01, M-02 | | ✅ PM-01/02 | |
| (404) | 없는 경로 | ✅ U-NAV-06 | | | |

### admin (18 화면)
| ID | 경로 | ADMIN | 비로그인 | USER 세션 | 비고 |
|---|---|---|---|---|---|
| R-A-01 | `/` 로그인 | ✅ setup, A-AUTH-UI-04 | ✅ A-AUTH-UI-01 | ✅ A-AUTH-UI-02 (거부) | |
| R-A-02 | `/form` | ✅ A-FORM-UI-01(검색 필터), A-FORM-UI-03(엑셀) | ✅ A-AUTH-UI-01 | 🐞 A-AUTH-UI-03 | 엑셀 준비 전 클릭 🐞 R-05 |
| R-A-03 | `/form/[id]` | ✅ A-FORM-UI-01/02(승인·반려·확인 중), P3-06 | | | |
| R-A-04~07 | 공지 목록/상세/작성/수정 | ✅ A-NOTICE-UI-01 | ✅ A-AUTH-UI-01 | | 첨부 파일 업로드는 미자동화 |
| R-A-08~11 | FAQ 목록/상세/작성/수정 | ✅ A-FAQ-UI-01 | | | 수정 화면은 미자동화 |
| R-A-12~14 | 설명회 목록/상세/생성 | ✅ A-FAIR-UI-01(생성·신청자·엑셀) | | | |
| R-A-15 | `/message` | ✅ A-MSG-UI-01(대상 필터 검증) | ✅ A-AUTH-UI-01 | | |
| R-A-16 | `/registration` | ✅ A-REG-UI-01(빈 상태) | | | 합격자 데이터 상태는 미자동화 |
| R-A-17 | `/analysis` | ✅ A-ANAL-UI-01 | | | 수치 정확성은 미검증 |
| R-A-18 | `/schedule` | ✅ A-SCHED-UI-01(순서 위반 차단), 일정 변경은 API(SCHED-01) | ✅ A-AUTH-UI-01 | | |

## 2. API (77개)
| 그룹 | 자동화 | 테스트 |
|---|---|---|
| 권한: ADMIN 전용 20개 × {비로그인 401, USER 403} | ✅ 40건 | `tests/api/authz.spec.ts` |
| 권한: USER 전용 7개 × {비로그인 401, ADMIN 403} | ✅ 14건 | 〃 |
| 다른 지원자 원서 조회 거부 / 위조 토큰 / 로그아웃 토큰 재사용 | ✅ | A-FORM-15, A-AUTH-02, A-AUTH-03 |
| 회원가입 검증 (인증 없이 가입, 비밀번호 규칙 3종, 중복 가입), 발송 rate limit | ✅ | `tests/api/validation.spec.ts` |
| 원서 BE 검증 (FE 우회 8종), 중복 제출, 최종 제출 2번, REJECTED 아닌 수정 | ✅ | 〃 |
| 동시 제출 / SMS 실패 rate limit | 🐞 | ISSUE-013, ISSUE-009 |
| 기간 밖 제출 403 | ✅ | E-01 |
| 발표 전 결과 조회 | 🐞 | ISSUE-011 |
| 일정 변경 → 스케줄러 1차 선발 | ✅ | SCHED-01 |
| UI 흐름으로 간접 검증된 API | ✅ | 회원가입·로그인·원서·관리자 CRUD·엑셀·PDF·문자 (위 화면 표) |
| BE 에만 있는 API 6개 (A-SCHED-04/05, A-FAIR-06/07, A-AFORM-15, A-FORM-12) | 일부 ✅(권한만) | 기능 동작은 미검증 → 보고서 11장 |
| 2차 전형 (A-AFORM-07~10, 13, 14), 입학 등록 (A-FORM-13/14) | — | 미자동화 → 보고서 11장 |

## 3. TASK.md 필수 검증 범위 → 테스트
| 범위 | 테스트 |
|---|---|
| 로그인과 권한별 사용자 흐름 | U-AUTH-*, A-AUTH-UI-*, tests/api/authz.spec.ts, U-NAV-02/03 |
| 입력 검증과 오류 처리 | U-AUTH-02/03, U-FORM-02/03/04, A-SCHED-UI-01, tests/api/validation.spec.ts |
| 빈 화면, 로딩과 실패 상태 | A-REG-UI-01, E-04(일정 없음), R-01(지연), R-02(500), R-03(오프라인), R-06(S3 실패), R-07(외부 스크립트 차단) |
| 새로고침, 뒤로 가기, 직접 URL | U-NAV-01(새로고침), U-NAV-05(뒤로/앞으로), U-NAV-02/06/07/08(직접 URL), U-AUTH-08(로그아웃 후 뒤로), U-FORM-05(작성 중 새로고침) |
| 데스크톱과 모바일 | 데스크톱 1440×900 전 프로젝트, 모바일 Pixel 7(M-*, PM-*), 좁은 화면 N-01 |
| Console 오류와 실패한 Network 요청 | 모든 테스트 (감시 fixture, allowlist 4건) |
| 키보드, label·focus 접근성 | ACC-01(axe), ACC-02(키보드 로그인), ACC-03(포커스 표시), ACC-04(label) |
| 중복 제출과 느린 응답 | U-FORM-06, R-04, R-05, A-FORM-01 동시 제출, 최종 제출 2번 |
| 반복 실행 안정성과 순서 의존성 | docs/evidence/stability.md |
