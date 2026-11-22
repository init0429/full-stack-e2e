# 실행 요약

- 시작: 2026-11-22T13:12:44.233Z
- 소요: 90초
- Playwright: 1.64.1, workers: 4

| 프로젝트 | 전체 | 통과 | 알려진 버그 재현(test.fail) | 예상 밖 실패 | flaky | skip |
|---|---|---|---|---|---|---|
| setup | 3 | 3 | 0 | 0 | 0 | 0 |
| user-desktop | 38 | 37 | 1 | 0 | 0 | 0 |
| admin-desktop | 18 | 16 | 2 | 0 | 0 | 0 |
| api | 76 | 74 | 2 | 0 | 0 | 0 |
| a11y | 12 | 11 | 1 | 0 | 0 | 0 |
| resilience | 11 | 6 | 5 | 0 | 0 | 0 |
| user-mobile | 7 | 7 | 0 | 0 | 0 | 0 |
| user-narrow | 1 | 1 | 0 | 0 | 0 | 0 |
| phase-first-setup | 4 | 3 | 1 | 0 | 0 | 0 |
| phase-first | 7 | 4 | 3 | 0 | 0 | 0 |
| phase-first-mobile | 2 | 2 | 0 | 0 | 0 | 0 |
| phase-edge | 6 | 3 | 3 | 0 | 0 | 0 |
| **합계** | **185** | **167** | **18** | **0** | **0** | **0** |

## 알려진 버그를 재현한 테스트 (test.fail = 버그가 아직 있음)

- `user-desktop` [U-NAV-08] 존재하지 않는 공지 id 직접 접근 -> "없는 공지" 안내가 나와야 함 — ISSUE-012: 없는 공지 id 에서 빈 제목과 "NaN년 NaN월 NaN일" 이 표시됨 
- `admin-desktop` [A-AUTH-UI-05] ADMIN 으로 로그인한 브라우저에서 지원자 사이트를 열어도 오류가 나지 않아야 함 — ISSUE-007: user/admin 이 같은 쿠키(Domain=localhost, 이름 동일)를 써서 ADMIN 세션이 지원자 사이트로 넘어감 -> USER 전용 API 403 
- `admin-desktop` [A-AUTH-UI-03] USER 세션 쿠키로 관리자 /form 접근 -> 화면에 들어가면 안 됨 — ISSUE-006: middleware 가 쿠키 존재·만료만 보고 역할을 확인하지 않아 관리자 화면 틀이 열림 (데이터는 BE 403) 
- `api` [A-FORM-01] 동시 원서 제출 5건 -> 모두 성공하고 수험번호가 겹치지 않아야 함 — ISSUE-013: 수험번호를 "최댓값+1" 로 잠금 없이 부여 -> 동시 제출 시 unique 위반으로 409 
- `api` [A-USER-02] SMS 발송 실패 시에도 rate limit 이 소모되면 안 됨 — ISSUE-009: RateLimitAspect 가 @Before 라 발송 실패(500)도 횟수에 포함됨 
- `a11y` [ACC-04] 입력칸이 label 과 연결되어 getByLabel 로 찾을 수 있어야 함 (로그인·회원가입) — ISSUE-015: @maru/ui Input 의 label 이 <p> 라서 입력칸과 연결되지 않음 (스크린리더가 이름을 읽지 못함) 
- `resilience` [R-02] 공지 목록 API 500: 사용자에게 오류가 안내되어야 함 (빈 목록과 구분) — ISSUE-016: 조회 실패가 "공지 0건" 과 똑같이 보임 (오류 문구·재시도 없음) 
- `resilience` [R-03] 로그인 중 네트워크 끊김 -> 오류 토스트, 화면 유지 — ISSUE-016: 네트워크가 끊긴 상태로 로그인하면 아무 안내가 없음 
- `resilience` [R-04] 느린 로그인 응답 중 버튼 3번 클릭 -> POST /auth 요청 수 기록 (rate limit 소모) — ISSUE-017: 로그인 처리 중 버튼이 비활성화되지 않아 중복 요청 발생 
- `resilience` [R-05] 엑셀 내보내기: 데이터를 받기 전에 "내보내기" 를 누르면 아무 반응 없음 — ISSUE-014: 미리 받아 둔 데이터가 없으면 클릭을 조용히 무시 (로딩 표시·대기 없음) 
- `resilience` [R-06] 증명사진 S3 업로드 실패 -> 사용자에게 실패가 안내되어야 함 — ISSUE-003: presigned PUT 실패를 무시하고 업로드된 것처럼 미리보기를 보여줌 
- `phase-first-setup` [ISSUE-011] 1차 발표 "전" 에는 결과 API 가 합격 여부를 알려주면 안 됨 — ISSUE-011: /forms/result/first 와 /forms/status 가 발표 시각을 확인하지 않음 -> 발표 전에 합격 여부 노출 
- `phase-first` [P3-04] 승인되지 않은 원서: 결과 화면과 원서 관리 화면의 안내가 일치해야 함 — ISSUE-020: 선발 대상에서 빠진 원서(FINAL_SUBMITTED) 가 결과 화면에서는 "합격자 명단에 없습니다", 원서 관리에서는 "승인을 기다려주세요" 로 표시됨 
- `phase-first` [P3-05] 1차 결과가 나온 지원자가 /form 진입 -> 작성 화면이 아니라 제출 완료/결과 안내 — ISSUE-019: FormStatusManager 가 FIRST_* 이후 상태를 매핑하지 않아 빈 원서 작성 1단계가 다시 열림 
- `phase-first` [P3-07] 브라우저 시간대가 KST 가 아니면(LA) 1차 결과 화면이 "기간이 아닙니다" 로 막힘 — ISSUE-018: 일정 시각에 오프셋이 없고 FE 가 브라우저 시간대의 현재 시각과 비교 -> KST 가 아닌 PC 에서 기간 판정이 어긋남 
- `phase-edge` [E-02] 접수 마감 후 /form 진입 -> 기간 안내가 나와야 함 (끝까지 작성한 뒤 거부되지 않게) — ISSUE-022: /form 의 기간 가드가 bypassPeriod: true(TODO) 로 꺼져 있어 기간 밖에도 작성 화면이 열림 
- `phase-edge` [E-05] 점검 안내 화면의 일시가 실제 점검 시각(월 포함)과 같아야 함 — ISSUE-023: formatScheduleDate 의 'SCHEDULE' 분기에서 dayjs.month()(0부터 시작)에 +1 이 빠져 한 달 전 날짜로 표시 
- `phase-edge` [E-06] 증명사진 없이 제출된 1차 합격자가 있어도 수험표(개별·전체)는 생성되어야 함 — ISSUE-021: 사진 presigned URL 이 null 이면 Map.entry 에서 NPE -> 개별 수험표와 관리자 전체 수험표가 500 

## 예상 밖 실패: 0건


## 테스트가 남긴 관찰값

- **리셋 + 시드**
  - seed: {"users":"1","forms":"0","schedules":"1"}
- **[U-FORM-04] 증명사진 검증: 이미지가 아닌 파일 / 2MB 초과 파일은 거부**
  - dialog: 파일 용량이 2MB를 초과했습니다.
  - dialog: 이미지 파일을 불러올 수 없습니다.
- **[U-FORM-06] 초안 제출 "제출" 버튼 연타 -> POST /forms 는 성공 1번, 원서 1개**
  - POST /forms 응답: 201
- **[A-API-01] 관리자 API 로 만든 데이터 정리: 공지 0건 화면 (빈 상태)**
  - notice-count: 0
- **[A-AUTH-UI-05] ADMIN 으로 로그인한 브라우저에서 지원자 사이트를 열어도 오류가 나지 않아야 함**
  - 403 응답: http://localhost:13000/api/forms/status
- **[A-FORM-UI-03] 엑셀 내보내기: 원서 목록 xlsx 다운로드 (파일 형식 확인)**
  - download: 전체 내보내기.xlsx
- **[A-AUTH-03] 로그아웃 후 같은 refreshToken 으로 재발급 불가**
  - replay status: 401
- **[A-FORM-01] 동시 원서 제출 5건 -> 모두 성공하고 수험번호가 겹치지 않아야 함**
  - 동시 제출 응답: 409,201,409,409,409
- **[ACC-01] axe 검사 (user /): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x18 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-01] axe 검사 (user /login): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x3 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-01] axe 검사 (user /signup): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x13 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-01] axe 검사 (user /notice): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x13 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-01] axe 검사 (user /faq): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x14 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-01] axe 검사 (user /fair): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x17 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-01] axe 검사 (user /simulation): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x28 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-01] axe 검사 (user /password): 위반 집계 첨부, critical 0건**
  - axe serious: color-contrast x5 — Elements must meet minimum color contrast ratio thresholds
- **[ACC-05] 관리자 로그인 화면 axe 검사 (첨부)**
  - axe serious: color-contrast x1
- **[R-01] 공지 목록 3초 지연: 로딩 중 표시 후 목록이 나타난다**
  - 관찰: 지연 중에는 빈 목록만 보이고 로딩 표시가 없음 (ISSUE-016, loading.png)
- **[R-03] 로그인 중 네트워크 끊김 -> 오류 토스트, 화면 유지**
  - 오프라인 로그인: 실패한 요청 0건, 안내 문구 없음(20초)
- **[R-04] 느린 로그인 응답 중 버튼 3번 클릭 -> POST /auth 요청 수 기록 (rate limit 소모)**
  - POST /auth 횟수: 3
- **[R-07] Daum 우편번호 스크립트 차단 -> 주소 검색 불가 (원서 2단계 진행 불가) 기록**
  - 관찰: pageerror 0건, 주소 입력칸은 직접 입력 불가(readOnly)
- **[R-08] 실제 Daum 우편번호 스크립트가 로드되고 window.daum.Postcode 가 생긴다 (외부 CDN 확인)**
  - postcode script: 200 https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js
- **[N-01] 좁은 화면(390px) 데스크톱 UA: 화면별 가로 넘침 측정**
  - overflow /: 0px
  - overflow /notice: 0px
  - overflow /faq: 0px
  - overflow /fair: 0px
  - overflow /login: 0px
  - overflow /signup: 0px
- **[P3-04] 승인되지 않은 원서: 결과 화면과 원서 관리 화면의 안내가 일치해야 함**
  - 관찰: 원서관리=승인대기:true, 결과=불합격:true
- **[P3-07] 브라우저 시간대가 KST 가 아니면(LA) 1차 결과 화면이 "기간이 아닙니다" 로 막힘**
  - LA(UTC-8) 에서 기간 모달: true
- **[E-01] 접수 마감 후 원서 제출 API -> BE 가 기간 검증으로 거부**
  - response: 403 {"code":"OUT_OF_APPLICATION_FORM_PERIOD","message":"지금은 원서 접수 기간이 아닙니다.","error":null}
- **[E-03] 점검 기간(PM): 모든 경로 -> /inspection, 점검이 끝나면 /inspection -> /**
  - inspection 화면: 현재 마루가 점검 중입니다. 서버 점검으로 인하여 프로그램이 잠시 사용 중단됩니다. 사용에 불편을 드려 죄송합니다. 일시: 2026년 10월 22일 22:13 ~ 2026년 10월 22일 23:14
- **[E-05] 점검 안내 화면의 일시가 실제 점검 시각(월 포함)과 같아야 함**
  - 기대: 2026년 11월 22일
- **[E-04] 일정 없음(PX): 메인은 열리고, 일정이 필요한 화면은 오류 화면**
  - 메인 (일정 없음): 로그인 회원가입 홈 원서 작성 원서 관리 공지사항 자주묻는질문 현재 입학 전형 기간이 아닙니다 입학 일정은 전형 기간에 맞춰 공개됩니다. 성적 모의 계산은 지금도 이용할 수 있어요. 성적 모의 계산하기 신입생 입학 일정 입학 일정 준비 중입니다. 입학 전형 요강 클릭해서 입학 전형 요강을 확인하세요 입학전형 설명회 신청 일시: 12월 2일 장소: E2E강당
  - /management (일정 없음): 로그인 회원가입 홈 원서 작성 원서 관리 공지사항 자주묻는질문 지금은 입학 전형 기간이 아닙니다 입학 일정은 전형 기간에 맞춰 공개됩니다. 성적 모의 계산은 지금도 이용할 수 있어요. 성적 모의 계산하기 메인으로 돌아가기 주소: 부산광역시 강서구 가락대로 1393 봉림동 15 (46708) 교무실(입학처): 051-971-2153, Fax: 051-971-
- **[E-06] 증명사진 없이 제출된 1차 합격자가 있어도 수험표(개별·전체)는 생성되어야 함**
  - 응답: 개별 500 / 전체 500
