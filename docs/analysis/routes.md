# 화면(라우트) 표

> 기준: Frontend `5f299a8b` — user `apps/user/src/app/**/page.tsx` 21개, admin `apps/admin/src/app/**/page.tsx` 18개
> API ID 는 `api-matrix.md` 참고.

## 접근 제어가 걸리는 위치

### user (middleware 없음, 전부 클라이언트)
요청 → **ScheduleGate** → **MobileProvider** → 페이지 → (일부) **usePageAccessGuard** 순서로 판단한다.

| 단계 | 파일 | 동작 |
|---|---|---|
| 1. ScheduleGate | `components/Provider.tsx` | `/schedules/current` 를 받을 때까지 Loader. 지금이 점검 기간(`maintenanceStart~End`)이면 모든 경로를 `/inspection` 으로, 아니면 `/inspection` 을 `/` 로 보냄 |
| 2. MobileProvider | `components/common/MobileProvider` | `isMobileDevice()` (UA-CH `mobile` 우선, 없으면 UA 정규식)가 참이고 일정이 있으면 **URL 과 무관하게** LOGIN / MAIN / RESULT 3화면만 표시 |
| 3. usePageAccessGuard | `hooks/usePageAccessGuard.tsx` | 비로그인 → "로그인 필요" 모달. 로그인 상태에서 기간 밖이면 안내 모달 → 확인 시 `/` 로. 기간 비교는 **시(hour) 단위, 양끝 포함** `isBetween(start, end, 'hour', '[]')` |

- 가드는 **화면만 가린다**. API 는 BE 가 따로 막아야 한다 (예: 결과 API 는 시각 검증 없음 → DRAFT-011).
- 로그인 여부(`isLoggedIn`)는 서버에서 쿠키 존재로 초기화(`initialLoggedIn`) → 쿠키가 있지만 만료된 경우의 첫 화면 동작 확인 필요.

### admin
| 단계 | 파일 | 동작 |
|---|---|---|
| middleware | `apps/admin/src/middleware.ts` | matcher 경로(`/form, /notice, /faq, /message, /fair, /registration, /analysis, /schedule`)에서 **refreshToken 쿠키 존재 + exp** 만 확인. 없거나 만료 → `/` |
| 로그인 시 역할 확인 | `services/auth/mutations.ts` | 로그인 후 `GET /users` 의 `authority !== 'ADMIN'` 이면 거부 |
| (없음) | - | **이미 다른 경로로 얻은 USER 쿠키로는 화면 틀이 열림** (DRAFT-006). 데이터는 BE 403 |

---

## user (21)

| ID | 경로 | 로그인 | 기간 조건 (가드) | 주요 UI / 동작 | 호출 API | 빈/로딩/실패 상태 | 모바일 |
|---|---|---|---|---|---|---|---|
| R-U-01 | `/` | 선택 | - | 타임라인 박스(접수 중/D-day/종료/테스트), 일정 목록, 공지·FAQ·설명회 미리보기, 원서 작성 버튼 | SCHED-01, NOTICE-01, FAQ-01(TOP), FAIR-01, USER-04, FORM-04 | 일정 없음(`OffSeasonBox`), 공지 0건 | MAIN 으로 대체 |
| R-U-02 | `/login` | 비로그인 | - | 전화번호·비밀번호 로그인. 로그인 상태면 "이미 로그인" 모달 → `/` | AUTH-01 | 틀린 비밀번호, rate limit | LOGIN 으로 대체 |
| R-U-03 | `/signup` | 비로그인 | - | 이름·전화 인증(타이머 5분)·비밀번호 규칙 표시·약관 동의 | USER-02, USER-03, USER-01 | 인증 실패·만료, 중복 가입 | 대체됨 |
| R-U-04 | `/password` | 비로그인 | - | 인증 후 비밀번호 변경 | USER-02(UPDATE_PASSWORD), USER-03, USER-05 | 미가입 번호 | 대체됨 |
| R-U-05 | `/withdrawal` | 필요(가드 없음) | - | 비밀번호 확인 후 탈퇴 | USER-06 | **비로그인 접근 시 동작 확인 필요** | 대체됨 |
| R-U-06 | `/form` | 필요 | 원서 접수 기간 — **`bypassPeriod: true` 로 현재 무력화 (TODO)** | 10단계: 지원자정보 → 보호자정보 → 출신학교및학력 → 전형선택 → 성적입력(교과/출결/봉사/가산점) → 자기소개서 → 초안작성완료 → 초안제출완료 → 최종제출 → 최종제출완료 | DRAFT-01/02, SCHOOL-01, FORM-01/02/03/05/06/07/08, S3 PUT, Daum 우편번호 | 사진 업로드 실패(DRAFT-003), 학교 0건, 기간 외 제출(BE 403 계열) | 대체됨 (원서 작성 불가) |
| R-U-07 | `/management` | 필요 | 원서 접수 시작 ~ 입학 등록 마감 | 내 원서 상태 표시 | FORM-04 | 원서 없음(404) | 대체됨 |
| R-U-08 | `/result/first` | 필요 | 1차 발표 ~ 마이스터 입실 시각 | "결과 확인하기" → 합/불, 수험표 출력, 모집요강 링크 | FORM-09, FORM-11 | 원서 없음, 불합격 | RESULT 로 대체 |
| R-U-09 | `/result/final` | 필요 | 최종 발표 ~ 입학 등록 시작 | 최종 합/불 | FORM-10 | 〃 | RESULT 로 대체 |
| R-U-10 | `/enrollment` | 필요 | 입학 등록 시작 ~ 마감 | 입학·서약서 업로드, 입학 등록 | FORM-13, FORM-14, S3 PUT | 합격자 아님 | 대체됨 |
| R-U-11 | `/notice` | 선택 | - | 공지 목록 | NOTICE-01 | 0건 | 대체됨 |
| R-U-12 | `/notice/[id]` | 선택 | - | 공지 상세, 첨부 | NOTICE-02 | 없는 id | 대체됨 |
| R-U-13 | `/faq` | 선택 | - | 카테고리 탭, 아코디언 | FAQ-01 | 카테고리 0건 | 대체됨 |
| R-U-14 | `/fair` | 선택 | - | 설명회 목록(학생·학부모 / 교사) | FAIR-01 | 0건, 마감 | 대체됨 |
| R-U-15 | `/fair/student/[id]` | 선택 | - | 학생·학부모 설명회 신청 폼 | FAIR-02 | 정원 초과, rate limit | 대체됨 |
| R-U-16 | `/fair/teacher/[id]` | 선택 | - | 교사 설명회 신청 폼 | FAIR-02 | 〃 | 대체됨 |
| R-U-17 | `/simulation` | 선택 | - | 성적 모의 계산 (BE 호출 없음) | - | - | 대체됨 |
| R-U-18 | `/inspection` | - | 점검 기간에만 (ScheduleGate) | 점검 안내 | SCHED-01 | 점검 아닐 때 접근 → `/` | 〃 |
| R-U-19 | `/tos` | - | - | 이용약관 (정적) | - | - | 대체됨 |
| R-U-20 | `/privacy` | - | - | 개인정보 처리방침 (정적) | - | - | 대체됨 |
| R-U-21 | `/collection` | - | - | 개인정보 수집·이용 동의 (정적) | - | - | 대체됨 |

### user 모바일 3화면 (URL 없음, `stepAtom` 상태)
| ID | 화면 | 조건·동작 |
|---|---|---|
| R-M-01 | LOGIN | 비로그인 시. **1차 발표 ~ 입학 등록 시작 사이에만 로그인 허용** (그 외 "아직 합격 발표일이 아닙니다!" 토스트) |
| R-M-02 | MAIN | 로그인 후 |
| R-M-03 | RESULT | 결과·수험표 다운로드 |

## admin (18)

모두 ADMIN 로그인 필요 (`/` 제외). 기간 조건 없음.

| ID | 경로 | 주요 UI / 동작 | 호출 API | 빈/로딩/실패 상태 |
|---|---|---|---|---|
| R-A-01 | `/` | 로그인. USER 계정이면 거부 | AUTH-01, USER-04 | USER 계정, 틀린 비밀번호 |
| R-A-02 | `/form` | 원서 목록, 필터(상태/전형/정렬/학교/점수), 검토 모아보기, 엑셀 내보내기, 2차 점수 업로드·선발, PDF 병합 | AFORM-01/02/06/07/08/10/11~14/16~19 | 0건, 필터 결과 0건 |
| R-A-03 | `/form/[id]` | 원서 상세 탭, 접수 상태 변경(승인/반려/확인 중), 제출 서류 조회 | FORM-15, AFORM-03/04/05 | 없는 id, 사진 없음 |
| R-A-04 | `/notice` | 공지 목록 | NOTICE-01 | 0건 |
| R-A-05 | `/notice/[id]` | 공지 상세, 삭제 | NOTICE-02, NOTICE-06 | 없는 id |
| R-A-06 | `/notice/create` | 제목·본문·첨부 | NOTICE-03, NOTICE-04, S3 PUT | 빈 제목 |
| R-A-07 | `/notice/edit/[id]` | 수정 | NOTICE-02, NOTICE-05 | |
| R-A-08 | `/faq` | FAQ 목록 | FAQ-01 | 0건 |
| R-A-09 | `/faq/[id]` | 상세, 삭제 | FAQ-02, FAQ-05 | |
| R-A-10 | `/faq/create` | 작성 | FAQ-03 | |
| R-A-11 | `/faq/edit/[id]` | 수정 | FAQ-02, FAQ-04 | |
| R-A-12 | `/fair` | 설명회 목록 | FAIR-01 | 0건 |
| R-A-13 | `/fair/[id]` | 신청자 목록, 엑셀 | FAIR-04, FAIR-05 | 신청자 0명 |
| R-A-14 | `/fair/create` | 설명회 생성 | FAIR-03 | |
| R-A-15 | `/message` | 상태/전형/전체 단체 문자 | MSG-01~03, AFORM-01 | 대상 0명 |
| R-A-16 | `/registration` | 합격자(`PASSED`) 입학·서약서 목록 | AFORM-01(status=PASSED), AFORM-20 | 0건 |
| R-A-17 | `/analysis` | 지원 현황 차트 | ANAL-01~04 | 데이터 0건 |
| R-A-18 | `/schedule` | 현재 일정 수정 (16개 순서 규칙 FE 검증) | SCHED-02, SCHED-03 | 규칙 위반, 버전 충돌 |

## Step 5 로 넘길 확인 항목
- [ ] `/form` 에 `FIRST_PASSED` 이후 상태로 들어가면? `FormStatusManager` 는 SUBMITTED / RECEIVED·APPROVED·FINAL_SUBMITTED / REJECTED 만 매핑 → **나머지 상태는 기본값 '지원자정보'(작성 화면)로 보일 가능성**
- [ ] `/withdrawal` 비로그인 직접 접근
- [ ] 가드의 시 단위 비교: 발표가 22:30 이면 22:00 부터 화면이 열리는가 (경계값)
- [ ] 브라우저 타임존이 KST 가 아니면 가드·타임라인이 어긋나는가 (`schedule-gates.md`)
- [ ] admin 원서 목록 진입마다 `admission-tickets`, `xlsx/subject-grade-detail` 을 받는 비용 (원서 수가 많을 때 로딩)
