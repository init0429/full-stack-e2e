# API × 권한 표

> 기준: Backend `fc2e327a` `presentation/**/*Controller.java` 17개, Frontend `5f299a8b` `apps/*/src/services/**/api.ts`
> 엔드포인트 **77개**. ID 는 커버리지 표·테스트 이름과 연결하기 위한 것 (`[A-NOTICE-03] ...`).

## 읽는 법

**권한** — 메서드 파라미터의 `@AuthenticationPrincipal(authority = ...)` 로 결정 (`shared/auth/AuthenticationArgumentResolver`)

| 표기 | 의미 | 실패 시 |
|---|---|---|
| 공개 | 애노테이션 없음. 로그인 불필요 | - |
| ALL | 로그인만 되어 있으면 역할 무관 | 토큰 없음 401 `EMPTY_TOKEN` |
| USER | 권한이 **정확히** USER (ADMIN 도 거부) | 403 |
| ADMIN | 권한이 정확히 ADMIN | 403 |

- `SecurityConfig` 는 `anyRequest().permitAll()` → **이 애노테이션이 유일한 관문**. 빠뜨리면 그 API 는 공개가 된다.
- 토큰은 쿠키 `accessToken` 에서 읽는다. 만료 시 FE 인터셉터가 `PATCH /auth`(refreshToken 쿠키)로 재발급 후 재시도.

**FE 경로 변환** — `maru` 인스턴스는 `/api`, admin 의 `maruAdmin` 은 `/api/admin` → Next rewrites 가 `/api` 를 떼고 BE 로 프록시.
예) admin `maruAdmin.post('/notices')` → 브라우저 `POST /api/admin/notices` → BE `POST /admin/notices`

**테스트 방법**
- `UI`: 화면 흐름으로 검증
- `API`: Playwright `request` 로 직접 호출 (권한 거부, FE 검증 우회, 경계값)
- `UI + API`: 둘 다. 권한이 USER/ADMIN 인 쓰기 API 는 기본적으로 "다른 역할로 호출 → 거부" 를 API 로 확인

**비고 약어** — `RL` rate limit(정책, 횟수/기간), `기간` 원서 접수 기간 검증(`@ValidateApplicationFormPeriod`), `외부` 외부 서비스 호출

---

## auth / user

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-AUTH-01 | POST | /auth | 공개 | 로그인 (쿠키 발급) | user /login, 모바일 LOGIN, admin / | UI + API | RL `LOGIN_ACCOUNT` 10/10분. 쿠키 `HttpOnly; Secure; SameSite=Strict; Domain=${MARU_DOMAIN}` |
| A-AUTH-02 | PATCH | /auth | 공개 | access 재발급 (refreshToken 쿠키) | user·admin axios 인터셉터 | API | 만료 토큰 / 위조 토큰 / 쿠키 없음 |
| A-AUTH-03 | DELETE | /auth | ALL | 로그아웃 (쿠키 삭제) | user 헤더 메뉴, admin 사이드바 | UI | 로그아웃 후 뒤로 가기 |
| A-USER-01 | POST | /users | 공개 | 회원가입 (항상 USER) | user /signup | UI + API | 인증 완료 상태가 Redis 에 있어야 함. 비밀번호 정규식·20자, 이름 50자, 전화 11자 |
| A-USER-02 | POST | /users/verification | 공개 | 인증번호 발송 (SIGNUP/UPDATE_PASSWORD) | user /signup, /password | UI + API | 외부 SMS. RL `VERIFICATION_SEND_PHONE` 3/10분 (발송 전에 카운트 → DRAFT-009) |
| A-USER-03 | PATCH | /users/verification | 공개 | 인증번호 확인 | user /signup, /password | UI + API | RL `VERIFICATION_CHECK_PHONE` 30/10분, 실패 5회 시 인증 삭제. 코드 TTL 5분 |
| A-USER-04 | GET | /users | ALL | 내 정보 | user 헤더, admin 로그인 직후 역할 확인 | UI | 응답에 `authority` 포함 |
| A-USER-05 | PATCH | /users/password | 공개 | 비밀번호 변경 (인증 후) | user /password | UI + API | RL `PASSWORD_UPDATE_PHONE` 5/10분 |
| A-USER-06 | DELETE | /users | ALL | 회원 탈퇴 (비밀번호 확인) | user /withdrawal | UI | 원서가 있는 사용자 탈퇴 시 동작 확인 |

## schedule / school

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-SCHED-01 | GET | /schedules/current | 공개 | 현재(active) 일정 | user 전 화면 (ScheduleGate, 메인, 기간 가드, 모바일) | UI | 없으면 FE `ScheduleUnavailableError`. 시각은 오프셋 없는 KST 문자열 → 브라우저 타임존으로 해석됨 (schedule-gates.md) |
| A-SCHED-02 | GET | /admin/schedules/current | ADMIN | 현재 일정 (수정용) | admin /schedule | UI | |
| A-SCHED-03 | PUT | /admin/schedules/current | ADMIN | 현재 일정 수정 | admin /schedule | UI + API | 순서 검증 16개 규칙 (FE·BE 동일), `version` 낙관적 락. 1차 선발 스케줄러 재예약 |
| A-SCHED-04 | GET | /admin/schedules | ADMIN | 연도별 일정 조회 (`admission-year`) | **FE 미사용** | API | |
| A-SCHED-05 | POST | /admin/schedules | ADMIN | 새 연도 일정 생성 (기존 active 해제) | **FE 미사용** | API | 새 학년도 일정을 만들 화면이 없음 → 운영 절차 확인 필요 |
| A-SCHOOL-01 | GET | /schools?q= | 공개 | 중학교 검색 (NEIS) | user /form 3단계 | UI + API | 외부 NEIS. 오류를 빈 목록으로 숨김 (DRAFT-005) |

## form — 지원자 (USER)

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-DRAFT-01 | POST | /form/draft | USER | 초안 임시 저장 | user /form 6단계 "작성 완료", 자동 저장 | UI | **단수형 경로** |
| A-DRAFT-02 | GET | /form/draft | USER | 초안 불러오기 | user /form 진입 | UI | 초안 없으면 404 |
| A-FORM-01 | POST | /forms | USER | 원서(초안) 제출 → `SUBMITTED` | user /form 초안작성완료 → 제출 | UI + API | 기간. 1인 1원서 (`FormAlreadySubmitted`). 성적 검증·점수 계산·수험번호 부여 |
| A-FORM-02 | PUT | /forms | USER | 원서 수정 | user /form (반려 후) | UI + API | 기간. **`REJECTED` 상태만** 가능 |
| A-FORM-03 | PATCH | /forms | USER | 최종 제출 → `FINAL_SUBMITTED` | user /form 최종제출 | UI + API | 기간. `SUBMITTED` 또는 `REJECTED` 에서만 |
| A-FORM-04 | GET | /forms/status | USER | 내 원서 요약·상태 | user 거의 모든 화면, /management | UI | 원서 없으면 404 (매 화면 → 감시 allowlist). **발표 전에도 `FIRST_PASSED` 등 노출** (DRAFT-011) |
| A-FORM-05 | POST | /forms/identification-picture | USER | 증명사진 presigned URL 발급 | user /form 1단계 | UI | 기간. 이후 브라우저가 S3 에 직접 PUT (실패 무시 DRAFT-003) |
| A-FORM-06 | POST | /forms/form-document | USER | 제출 서류 PDF presigned URL 발급 | user /form 최종제출 | UI | 기간. 이후 S3 PUT → `PATCH /forms` |
| A-FORM-07 | GET | /forms/export | USER | 원서 PDF 생성 | user /form 최종제출 "원서 초안 pdf 다운로드" | UI | 다운로드 이벤트로 검증 |
| A-FORM-08 | GET | /forms/proof-of-application | USER | 접수증 PDF | user /form 최종제출완료 | UI | 상태 검증 있음 |
| A-FORM-09 | GET | /forms/result/first | USER | 1차 결과 | user /result/first, 모바일 RESULT | UI + API | **발표 시각 검증 없음** → 발표 전 조회 가능 (DRAFT-011) |
| A-FORM-10 | GET | /forms/result/final | USER | 최종 결과 | user /result/final, 모바일 RESULT | UI + API | 같은 문제 가능성 (DRAFT-011) |
| A-FORM-11 | GET | /forms/admission-ticket | USER | 수험표 PDF | user /result/first, 모바일 | UI | |
| A-FORM-12 | GET | /forms/admission-and-pledge | USER | 입학·서약서 양식 다운로드 | **FE 미사용** | API | |
| A-FORM-13 | POST | /forms/admission-and-pledge | USER | 입학·서약서 업로드 URL | user /enrollment | UI + API | 서약서 제출 기간 검증 (BE 자체) |
| A-FORM-14 | PATCH | /forms/enter | USER | 입학 등록 → `ENTERED` | user /enrollment | UI + API | `PASSED`(또는 이미 `ENTERED`)만 |
| A-FORM-15 | GET | /forms/{form-id} | ALL | 원서 상세 | admin /form/[id] (`maru` 인스턴스 사용) | UI + API | 본인 또는 ADMIN 만 (`isApplicantOrAdmin`) → **다른 USER 의 id 로 호출 시 거부** 확인 |

## form — 관리자 (ADMIN)

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-AFORM-01 | GET | /admin/forms | ADMIN | 원서 목록 (status, type, sort, schoolName, 점수 범위 필터) | admin /form, /message | UI + API | `@ModelAttribute FormListRequest` |
| A-AFORM-02 | GET | /admin/forms/review | ADMIN | 검토할 원서 목록 | admin /form "검토해야 하는 원서 모아보기" | UI | |
| A-AFORM-03 | PATCH | /admin/forms/{form-id}/approve | ADMIN | 승인 → `APPROVED` | admin /form/[id] 접수 상태 변경 | UI + API | **현재 상태 검증 없음** (어느 상태에서도 승인 가능?) → form-lifecycle.md |
| A-AFORM-04 | PATCH | /admin/forms/{form-id}/reject | ADMIN | 반려 → `REJECTED` | 〃 | UI + API | 〃 |
| A-AFORM-05 | PATCH | /admin/forms/{form-id}/receive | ADMIN | 확인 중 → `RECEIVED` | 〃 | UI + API | 〃 |
| A-AFORM-06 | GET | /admin/forms/admission-tickets | ADMIN | 전체 수험표 | admin /form 진입 시 호출 | UI | 목록 진입마다 호출됨 (Step 2 관찰) |
| A-AFORM-07 | GET | /admin/forms/second-round/format | ADMIN | 2차 점수 입력 양식 xlsx | admin /form 추가 기능 | UI | 다운로드 |
| A-AFORM-08 | PATCH | /admin/forms/second-round/score | ADMIN | 2차 점수 xlsx 업로드 (불참 → `NO_SHOW`) | admin /form 추가 기능 | UI + API | multipart. 잘못된 파일 검증 |
| A-AFORM-09 | PATCH | /admin/forms/second-round/result | ADMIN | 개별 합/불 지정 → `PASSED`/`FAILED` | admin /form | UI + API | 요청 목록과 원서 수 불일치 시 404 |
| A-AFORM-10 | PATCH | /admin/forms/second-round/select | ADMIN | 2차 합격자 자동 선발 | admin /form | UI + API | `FIRST_PASSED` 중 총점 없는 원서 있으면 실패 |
| A-AFORM-11 | GET | /admin/forms/xlsx/result | ADMIN | 엑셀: 전체 | admin /form 내보내기 | UI | |
| A-AFORM-12 | GET | /admin/forms/xlsx/first-round | ADMIN | 엑셀: 1차 결과 | 〃 | UI | |
| A-AFORM-13 | GET | /admin/forms/xlsx/second-round | ADMIN | 엑셀: 2차 결과 | 〃 | UI | |
| A-AFORM-14 | GET | /admin/forms/xlsx/final-passed | ADMIN | 엑셀: 최종 합격자 | 〃 | UI | |
| A-AFORM-15 | GET | /admin/forms/xlsx/first-score | ADMIN | 엑셀: 1차 점수 | **FE 미사용** | API | |
| A-AFORM-16 | GET | /admin/forms/xlsx/subject-grade-detail | ADMIN | 엑셀: 과목별 성적 | admin /form 진입 시 호출 | UI | 목록 진입마다 호출됨 |
| A-AFORM-17 | GET | /admin/forms/xlsx/application-form | ADMIN | 엑셀: 원서 | admin /form | UI | |
| A-AFORM-18 | GET | /admin/forms/form-url?id-list= | ADMIN | 원서 파일 URL 목록 | admin /form 선택 다운로드 | UI | |
| A-AFORM-19 | GET | /admin/forms/pdf?id-list= | ADMIN | 원서 PDF 병합 | admin /form | UI | |
| A-AFORM-20 | GET | /admin/forms/admission-and-pledges?id-list= | ADMIN | 입학·서약서 목록 | admin /registration | UI | |

## notice

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-NOTICE-01 | GET | /notices | 공개 | 공지 목록 조회 | user /notice, user 메인, admin /notice | UI | 0건 상태 |
| A-NOTICE-02 | GET | /notices/{notice-id} | 공개 | 공지 상세 조회 | user /notice/[id], admin /notice/[id] | UI | 없는 ID 확인 필요 |
| A-NOTICE-03 | POST | /admin/notices | ADMIN | 공지 생성 | admin /notice/create | UI + API | USER 또는 비로그인 호출 검사 |
| A-NOTICE-04 | POST | /admin/notices/files | ADMIN | 첨부 파일 업로드 준비 (presigned) | admin 공지 작성 | UI | S3 |
| A-NOTICE-05 | PUT | /admin/notices/{notice-id} | ADMIN | 공지 수정 | admin /notice/edit/[id] | UI + API | |
| A-NOTICE-06 | DELETE | /admin/notices/{notice-id} | ADMIN | 공지 삭제 | admin 공지 상세 | UI + API | |

## questions (FAQ)

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-FAQ-01 | GET | /questions?category= | 공개 | 질문 목록 조회 | user /faq, user 메인(TOP_QUESTION), admin /faq | UI | 카테고리별 0건 |
| A-FAQ-02 | GET | /questions/{question-id} | 공개 | 질문 상세 | admin /faq/[id], /faq/edit/[id] | UI | |
| A-FAQ-03 | POST | /admin/questions | ADMIN | 질문 생성 | admin /faq/create | UI + API | |
| A-FAQ-04 | PUT | /admin/questions/{question-id} | ADMIN | 질문 수정 | admin /faq/edit/[id] | UI + API | |
| A-FAQ-05 | DELETE | /admin/questions/{question-id} | ADMIN | 질문 삭제 | admin /faq/[id] | UI + API | |

## fair (입학 설명회)

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-FAIR-01 | GET | /fairs?type= | 공개 | 설명회 목록 | user /fair, user 메인, admin /fair | UI | |
| A-FAIR-02 | POST | /fairs/{fair-id} | 공개 | 설명회 신청 (**비로그인 가능**) | user /fair/student/[id], /fair/teacher/[id] | UI + API | RL `FAIR_APPLICATION_PHONE` 5/10분. 정원·마감 처리 |
| A-FAIR-03 | POST | /admin/fairs | ADMIN | 설명회 생성 | admin /fair/create | UI + API | |
| A-FAIR-04 | GET | /admin/fairs/{fair-id} | ADMIN | 설명회 상세(신청자) | admin /fair/[id] | UI | |
| A-FAIR-05 | GET | /admin/fairs/{fair-id}/export | ADMIN | 신청자 엑셀 | admin /fair/[id] | UI | |
| A-FAIR-06 | PUT | /admin/fairs/{fair-id} | ADMIN | 설명회 수정 | **FE 미사용** | API | admin 에 수정 화면 없음 |
| A-FAIR-07 | DELETE | /admin/fairs/{fair-id} | ADMIN | 설명회 삭제 | **FE 미사용** | API | admin 에 삭제 기능 없음 |

## message / analysis (ADMIN)

| ID | Method | Path | 권한 | 하는 일 | 사용하는 FE 화면 | 테스트 방법 | 비고 |
| :-- | :----- | :--- | :--- | :------ | :--------------- | :---------- | :--- |
| A-MSG-01 | POST | /admin/messages/status | ADMIN | 상태별 단체 문자 | admin /message | UI + API | 외부 SMS (다건) → mock 로 수신 확인 |
| A-MSG-02 | POST | /admin/messages/type | ADMIN | 전형별 단체 문자 | admin /message | UI + API | 〃 |
| A-MSG-03 | POST | /admin/messages/all | ADMIN | 전체 문자 | admin /message | UI + API | 〃 |
| A-ANAL-01 | GET | /admin/analysis/number-of-applicants | ADMIN | 지원자 수 | admin /analysis | UI | 0건 상태 |
| A-ANAL-02 | GET | /admin/analysis/grade-distribution | ADMIN | 성적 분포 | admin /analysis | UI | |
| A-ANAL-03 | GET | /admin/analysis/gender-ratio | ADMIN | 성비 | admin /analysis | UI | |
| A-ANAL-04 | GET | /admin/analysis/school-status | ADMIN | 출신 학교 현황 | admin /analysis | UI | |

---

## BE ↔ FE 불일치

**BE 에만 있고 FE 가 쓰지 않는 API (6)** — 화면으로는 검증 불가, API 테스트만 가능
| ID | API | 의미 |
|---|---|---|
| A-SCHED-04/05 | `GET/POST /admin/schedules` | 새 학년도 일정을 만드는 화면이 없음 → 시드(SQL) 나 API 로만 가능 |
| A-FAIR-06/07 | `PUT/DELETE /admin/fairs/{id}` | 설명회 수정·삭제 화면 없음 |
| A-AFORM-15 | `GET /admin/forms/xlsx/first-score` | 내보내기 메뉴에 없음 |
| A-FORM-12 | `GET /forms/admission-and-pledge` | 양식 다운로드를 FE 가 호출하지 않음 |

**FE 가 부르는데 BE 에 없는 API** — 없음 (77개 모두 대응 확인)

**경로 표기 주의**
- `/form/draft` 만 단수형 (BE `DraftFormController` 도 단수) — 오타 아님
- admin `registration/api.ts` 의 `'forms?status=PASSED'` 는 앞 `/` 가 없지만 axios 가 baseURL 과 합쳐 `/api/admin/forms` 로 정상 동작
- admin 원서 상세는 `maruAdmin` 이 아닌 `maru` 로 `GET /forms/{id}` (ALL) 호출

## 권한 테스트 우선순위 (Step 5 `tests/api`)
1. **ADMIN 쓰기 API 전부** × {비로그인 → 401, USER → 403} — 표에서 권한 ADMIN 인 행
2. **USER 전용 API** × {비로그인 → 401, ADMIN → 403} — ADMIN 도 거부되는 것이 설계인지 확인
3. `GET /forms/{form-id}` 로 **다른 지원자 원서** 조회 → 거부
4. 공개 쓰기 API (`POST /fairs/{id}`, `/users/*`) 의 rate limit 경계
5. 발표 시각 전 결과 조회 (DRAFT-011)
