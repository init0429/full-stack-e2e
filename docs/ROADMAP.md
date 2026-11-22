# ROADMAP — marubase Full-stack E2E

> 검증 대상: Backend `Bamdoliro/marubase` @ `fc2e327a2bc8e87fdc01a9aff38e2afe57824785` (develop) + Frontend `Bamdoliro/maruruuu` @ `5f299a8b8fe80e174228dcb35029d6fbb8fde674` (main)
>
> 제출 레포: `E2E/` -> `init0429/full-stack-e2e`
>
> 과제 원문: `TASK.md`

## 진행 현황

| Step | 내용 | 상태 |
|---|---|---|
| 0 | 준비 (레포 구조, 툴체인, 버전 고정) | 완료 |
| 1 | 분석 문서 | 완료 (`docs/analysis/`) |
| 2 | 수동 기동 | 완료 (일부 시나리오 Step 5로 이월, `docs/setup-notes.md`) |
| 3 | 재현 가능한 인프라 | 완료 (`infra/docker-compose.yml`, `scripts/`, decisions/0004~0007) |
| 4 | Playwright 골격 | 완료 (`playwright.config.ts`, `support/fixtures.ts`, decisions/0008) |
| 5 | 테스트 작성 | 완료 (185개, `docs/coverage.md`) — 2차 전형·최종 발표·입학 등록 단계는 미자동화 |
| 6 | 안정성 검증 | 완료 (`docs/evidence/stability.md`) |
| 7 | CI (선택) | 워크플로 작성만 (`.github/workflows/e2e.yml`, 미실행) |
| 8 | 보고서 | 완료 (`docs/REPORT.md`, `docs/issues/` 23건, `docs/PRESENTATION.md`) |

---

## E2E 레포 구조

```
E2E/
├── README.md               # 최종: 설치/기동/실행/리셋 방법 (과제 안내문은 docs/로 이동)
├── package.json            # scripts: e2e, e2e:up, e2e:down, e2e:reset, e2e:report, e2e:logs, e2e:all, e2e:stability
├── playwright.config.ts
├── .env.example            # E2E 실행에 필요한 모든 환경변수
├── infra/
│   ├── manual/             # Step 2 수동 기동용 (override, env 템플릿, sms-mock, 시드)
│   ├── docker-compose.yml  # DB, Redis, S3, SMS mock, BE, user, admin
│   ├── *.Dockerfile        # BE/FE 이미지
│   ├── sms-mock/  localstack/
│   └── seed/               # 스키마, 제약 조건 (일정·ADMIN·단계별 데이터는 globalSetup과 support/에서 넣음)
├── scripts/                # up / down / collect-logs / stability / summarize (health 대기·시드·리셋은 globalSetup)
├── support/                # (계획의 fixtures/) console·network 감시, allowlist, API·DB·Redis 헬퍼, 일정 프리셋
├── tests/
│   ├── setup/              # 로그인 → storageState 저장
│   ├── user/  admin/       # 화면 흐름
│   ├── api/                # 권한 매트릭스 (request fixture)
│   ├── mobile/  a11y/  resilience/
└── docs/
    ├── analysis/           # Step 1 산출물
    ├── decisions/          # 설계 결정 기록 (왜 이렇게 했는지)
    ├── issues/             # 발견 문제 1건 = 파일 1개
    ├── evidence/           # 실행 결과, 스크린샷, trace 링크
    ├── ROADMAP.md          # 해야 할 일 정리
    ├── TASK.md             # 과제 안내문
    ├── coverage.md
    └── REPORT.md           # 최종 검증 보고서
```

---

## Step 0. 준비

**목표**: 누가 언제 실행해도 같은 버전, 같은 도구로 돌아가는 출발점을 만듭니다.

**할 일**
- [x] E2E 레포 생성 (`init0429/full-stack-e2e`), Playwright 1.64.1 설치
- [x] `npm init playwright` 기본 스캐폴드 정리
  - [x] projects에 firefox/webkit이 있음 -> 과제는 **Chromium** 기준
  - [x] `example.spec.ts`는 외부 사이트(playwright.dev)에 접속 -> 대상 서비스 테스트가 아님
  - [x] `testDir: './.'` -> 테스트 폴더를 따로 둘지 결정
  - [x] `package.json`의 `scripts`가 비어 있음 -> Step 3에서 채움 (`e2e:up/down/reset/logs/all/stability`)
- [x] BE/FE를 E2E 레포에 어떻게 연결할지 결정
  - 선택지: git submodule / 고정 커밋을 clone하는 스크립트 / **Docker 이미지 빌드 시 clone**
  - 무엇을 고르든 **커밋 해시가 문서와 코드에 고정**되어야 함
- [x] 툴체인 확인과 결정 (현재 이 맥 기준)

  | 도구 | 요구 | 이 맥 | 메모 |
  |---|---|---|---|
  | Java | **21** (`build.gradle` toolchain) | 21 | Backend 내에서는 21버전 |
  | Gradle | wrapper 8.14 | - | 변경 없음 |
  | Node | 22 (FE CI 기준) | 26 | 호환 가능성 확인 필요 |
  | pnpm | 9.0.0 (`packageManager`) | - | 설치됨 |
  | Docker / Compose | - | 29.4 / v5.1 | OK |

  -> 호스트 도구 차이를 없애려면 BE/FE를 **컨테이너 안에서 빌드·실행**하는 방향을 고려 ("빈 환경" 체크 항목과 직결)
- [x] `docs/decisions/`에 위 결정들을 짧게 기록 (선택지 / 선택 / 이유)

**산출물**: 정리된 스캐폴드, 버전 고정 방식, `docs/decisions/0001-*.md`

**완료 기준**
- `npx playwright test --list`에 Chromium 프로젝트만 나온다
- BE/FE 버전을 바꾸려면 어디 한 곳만 고치면 된다

---

## Step 1. 분석 문서 만들기 (반나절 ~ 1일)

**목표**: "무엇을 테스트해야 하는가"의 전체 목록을 만듭니다. 이 문서들이 그대로 커버리지 표의 뼈대가 됩니다.

### 1-1. API × 권한 표 → `docs/analysis/api-matrix.md`
- [x] `Backend/src/main/java/**/presentation/**/*Controller.java`를 전부 훑기
  - `@RequestMapping` + `@Get/Post/Put/Patch/DeleteMapping` → 경로
  - 파라미터의 `@AuthenticationPrincipal(authority = ...)` → 권한 (USER / ADMIN / ALL / 없음)
- [x] 컬럼 예시: `Method | Path | 권한 | 사용하는 FE 화면 | 테스트 방법(UI/API) | 비고`
- [x] FE 사용처: `Frontend/apps/*/src/services/**/api.ts`
  - ⚠️ admin의 `maruAdmin`은 baseURL이 `/api/admin` → 실제 경로는 `/admin/...`
  - ⚠️ `/form/draft`만 단수형 (BE의 `DraftFormController`도 단수)
- [x] **BE에는 있는데 FE가 안 쓰는 API**, **FE가 부르는데 BE에 없는 API**를 표시 → 발견 후보
  - 결과: BE 전용 6개 (새 학년도 일정 생성, 설명회 수정·삭제 등), FE 전용 0개

### 1-2. 화면(라우트) 표 → `docs/analysis/routes.md`
- [x] user 21개 (`apps/user/src/app/**/page.tsx`), admin 18개 (`apps/admin/src/app/**/page.tsx`)
- [x] 컬럼 예시: `경로 | 로그인 필요 | 역할 | 기간 조건 | 주요 UI/동작 | 호출 API | 빈/로딩/실패 상태 | 모바일 표시`
- [x] 접근 제어 위치 확인
  - user: middleware 없음 → 페이지 안의 `usePageAccessGuard` (period, bypassPeriod 옵션)
  - admin: `middleware.ts` (refreshToken 쿠키 + exp만 확인) + 로그인 시 `authority` 확인 (`services/auth/mutations.ts`)

### 1-3. 원서 생애주기 → `docs/analysis/form-lifecycle.md`
- [x] **BE 상태** (`FormStatus`, 11개): SUBMITTED, FINAL_SUBMITTED, APPROVED, REJECTED, RECEIVED, FIRST_PASSED, FIRST_FAILED, PASSED, FAILED, NO_SHOW, ENTERED
- [x] 각 전이를 **누가(USER/ADMIN/스케줄러) 어떤 API로** 일으키는지 표시 (`infrastructure/scheduler`도 확인)
- [x] **FE 단계** (`formStepAtom`, 10개: 지원자정보 → … → 최종제출완료)와 BE 상태는 다른 개념 → 둘의 관계 정리
- [x] mermaid 상태 다이어그램 권장
  - 발견: 관리자 상태 변경에 이전 상태 검증 없음, 1차 선발은 `APPROVED`만 대상

### 1-4. 전형 일정 → 화면 매핑 → `docs/analysis/schedule-gates.md`
- [x] `tbl_admission_schedule` 컬럼 (`Backend/scripts/admission-schedule.sql`) ↔ FE `useSchedule()`가 쓰는 필드 ↔ 열리고 닫히는 화면
- [x] 테스트에 필요한 **"단계 프리셋"** 정의 (예: 접수 전 / 접수 중 / 1차 발표 / 최종 발표 / 입학 등록 / 점검 중)
- [x] 점검 기간(`maintenance_start/end`)과 `/inspection` 화면의 관계
  - 발견: 결과 API에 발표 시각 검증 없음 → DRAFT-011 (재현 완료)

### 1-5. 외부 의존성 → `docs/analysis/external-deps.md`
- [x] SMS (nurigo, `MESSAGE_*`), NEIS (`NeisClient`, URL 하드코딩), S3 (`S3Config`), Google Analytics (FE)
- [x] 각각 "실제 사용 / 대체 / 모킹" 후보와 그 영향

**완료 기준**
- 모든 엔드포인트와 라우트가 표에 있다
- 각 행에 "어떻게 테스트할지" 한 줄이 있다 (이 열이 Step 5의 할 일 목록이 됨)

---

## Step 2. 수동으로 띄워 보기 (1일)

**목표**: 자동화 전에 사람 손으로 핵심 흐름을 한 번 완주합니다. **막힌 곳 = 문서화할 곳 + 발견 후보**입니다.

### 2-1. 인프라
- [x] `Backend/docker-compose.local.yml`로 Postgres, Redis, LocalStack 기동
  - ⚠️ `localstack:latest`는 auth token 필요 → 4.4 고정 (`infra/manual/compose.override.yml`, DRAFT-001)
- [x] LocalStack 버킷 이름은 `init-s3.sh`에 있음 → BE의 `BUCKET_NAME`과 맞추기
  - ⚠️ 버킷 CORS 필요 (브라우저 presigned PUT) → `infra/manual/s3-cors.sh`
- [x] BE가 LocalStack을 보게 하는 설정 확인 → `shared/config/S3Config.java`
  - `.env.example`에 없는 `SPRING_CLOUD_AWS_S3_ENDPOINT` 필요

### 2-2. Backend
- [x] `.env` 작성 (`.env.example`의 항목마다 "무엇을 넣어야 하는지" 판단)
  - `MARU_DOMAIN` → 쿠키 `Domain`이 됨. localhost에서 실제로 저장되는지 DevTools로 확인
  - `JWT_SECRET` → 서명 알고리즘이 요구하는 최소 길이 확인
  - `ENCRYPTION_*`, `NEIS_KEY`, `MESSAGE_*` → 로컬 값과 그 영향
- [x] 스키마 만들기 (`ddl-auto: validate` 문제 해결) → Hibernate DDL 파일 생성 (`infra/manual/seed/00-schema.generated.sql`)
- [x] 일정 데이터 넣기 → `seed/10-schedule-applying.sql` (SQL은 일정 순서 검증을 건너뜀에 주의)
- [x] ADMIN 계정 넣기 → 이름·전화번호가 암호화되어 SQL INSERT 대신 "API 가입 → SQL 승격" (`infra/manual/create-admin.sh`)
- [x] `./gradlew bootRun` → `/actuator/health` 확인

### 2-3. Frontend
- [x] `pnpm install` (반드시 `Frontend/` 루트에서)
- [x] `apps/user/.env.local` (4개 변수 + 문서에 없는 `NEXT_PUBLIC_GOOGLE_ANALYTICS`), `apps/admin/.env.local` (1개)
- [x] `NEXT_PUBLIC_BASE_URL`은 **브라우저가 아니라 Next 서버가 BE로 프록시할 주소** (`next.config.js`의 rewrites)
  - ⚠️ `next build` 시점에 값이 고정되는 부분이 있음 → 나중에 Docker 안팎에서 주소가 달라질 때 중요
- [x] `build` → `start` (user 3000, admin 3001) — 이 맥은 3000 사용 중이라 user 3002

### 2-4. 수동 시나리오 체크리스트
- [x] 회원가입 (인증번호를 어디서 얻을 것인가?) → SMS mock(`infra/manual/sms-mock.py`)의 가짜 문자함
- [x] 로그인 / 로그아웃 / ~~비밀번호 변경~~ (이월)
- [x] 원서 10단계 작성, 초안 저장, 사진·서류 업로드, 최종 제출
  - ⚠️ 업로드는 BE가 준 presigned `uploadUrl`로 **브라우저가 S3에 직접** 올림 → 브라우저가 그 주소에 닿는지, S3 CORS는 어떤지
- [x] admin 로그인 → 원서 목록·상세 → 승인 (반려/접수는 이월)
- [x] admin에서 일정 변경 → user 화면 변화 (1차 선발 스케줄러 동작 확인)
- [x] 1차 결과 조회, 수험표 / ~~최종 결과, 입학 등록~~ (이월: 2차 점수 입력 필요)
- [x] 공지 작성 → user 조회 / ~~FAQ, 설명회~~ (이월)
- [ ] 모바일 UA로 user 접속 (LOGIN/MAIN/RESULT 3화면) → Step 4 기기 에뮬레이션으로 이월

### 2-5. 기록
- [x] `docs/setup-notes.md`: 실행한 명령, 막힌 점, 해결 방법
- [x] 이상 동작은 바로 `docs/issues/DRAFT-*.md`로 초안 작성 (스크린샷 포함) → DRAFT-001~010

**완료 기준**
- 핵심 흐름(가입 → 원서 제출 → 승인 → 결과)을 손으로 1회 완주했다
- 그때 실행한 모든 명령이 기록되어 있다

---

## Step 3. 재현 가능한 인프라 (1~2일)

> **완료 기록**: 7개 서비스 compose, BE/FE 고정 커밋 빌드, S3 주소는 `s3.localhost`(0006), SMS 가짜 서버(0004), 시드·리셋은 globalSetup(0007). `Dockerfile.dev` 는 JDK 17 기반이라 쓰지 않음 (코드로 판단, 직접 빌드해 보지는 않음 — 0005).

**목표**: "빈 환경 + 문서"만으로 전체 스택이 뜨게 만듭니다.

### 3-1. Compose
- [x] 서비스: postgres, redis, localstack, backend, user, admin (+ sms-mock)
- [x] healthcheck: DB, Redis, LocalStack, BE(actuator), FE(HTTP 200) 각각
- [x] `depends_on: condition: service_healthy`로 기동 순서 보장
- [ ] BE 이미지: `Backend/Dockerfile.dev`는 **JDK 17 기반**인데 빌드는 Java 21 툴체인 → 그대로 쓸 수 있는지 직접 확인
  - **직접 빌드하지 않음.** 코드만 보고 쓸 수 없다고 판단해 temurin-21로 새로 작성 (0005에 명시)
- [x] FE 이미지: pnpm 모노레포 Docker 빌드, 빌드 인자로 `NEXT_PUBLIC_*` 전달
  - `turbo prune`은 쓰지 않고 `turbo run build --filter=user --filter=admin`로 빌드 (0005)
- [x] 컨테이너 내부(BE 주소 = 서비스 이름)와 브라우저(localhost)가 보는 주소 차이 정리 (S3 presigned URL → `s3.localhost`, 0006)

### 3-2. 시드 / 리셋
- [x] 무엇을 초기화하나: Postgres TRUNCATE, Redis FLUSHALL, 문자함. S3 버킷은 비우지 않음 (객체 키가 사용자별이라 겹치지 않음, 0007)
- [x] 시드 순서: 스키마(컨테이너 첫 기동) → 일정 → ADMIN → 단계별 원서는 테스트마다 API로
- [x] 여러 번 실행해도 결과가 같아야 함 (idempotent) → `docs/evidence/self-check/`
- [x] 일정 "단계 프리셋"을 바꾸는 방법: 둘 다 사용 (SQL `setScheduleSql`, API `putScheduleApi`)

### 3-3. 외부 의존성 격리 결정
- [x] SMS, NEIS 각각 `docs/decisions/`에 기록: 선택지 / 선택 / 이유 / **이 선택 때문에 검증하지 못하는 것** (0004)
- [x] 모킹은 **최소 범위**: SMS만 가짜 서버(BE의 실제 SDK 경로는 그대로), NEIS·Daum 우편번호는 실제 사용

### 3-4. 단일 명령
- [x] `up → wait → seed → test → report → (down)` 흐름을 npm scripts로 (`npm run e2e:all`)
- [x] 모든 환경변수를 `E2E/.env.example`에 모으고 각 값의 의미를 주석으로

**산출물**: `infra/`, `scripts/`, `.env.example`, README의 "설치·기동" 섹션

**완료 기준**
- [x] 다른 폴더에 레포를 새로 clone하고 README만 보고 기동에 성공한다 → `docs/evidence/fresh-clone.md` (같은 PC라 Docker 캐시 있음)
- [x] `reset → seed`를 두 번 연속 실행해도 같은 상태가 된다 → `docs/evidence/self-check/`

---

## Step 4. Playwright 골격 (1일)

> **완료 기록**: 프로젝트 12개(단계별 의존성), console/network 감시 + allowlist, dialog 기록, 알려진 버그 `test.fail`, 증거 정책(0008).

**목표**: 테스트를 쓰기 전에 "증거가 자동으로 남는 틀"을 먼저 만듭니다.

### 4-1. `playwright.config.ts`
- [x] projects 구성: setup → user-desktop, admin-desktop, api, a11y, resilience, user-mobile, user-narrow → phase-first-setup → phase-first(-mobile) → phase-edge (12개)
  - `setup`은 ADMIN storageState만 저장. USER는 테스트마다 새 계정을 만들어 API로 로그인 (고유 사용자 원칙, 4-3)
- [x] project별 `baseURL` (user 13000 / admin 13001 / BE 18080, `.env`로 변경)
- [x] `locale: 'ko-KR'`, `timezoneId: 'Asia/Seoul'`
- [x] 증거: 기본은 실패만 남김, `E2E_EVIDENCE=on`이면 전부 (0008)
- [x] reporter: list + html + json + junit
- [x] setup project에서 health 대기, reset·seed 연결

### 4-2. 공통 fixture → `support/fixtures.ts`
- [x] **console 감시**: `console`(error), `pageerror` 수집
- [x] **network 감시**: `requestfailed`, 응답 status ≥ 400 수집
- [x] 수집 결과를 `testInfo.attach`로 첨부, **allowlist 밖이면 실패** (`support/allowlist.ts` 4건, 항목마다 사유)
- [x] `dialog` 핸들러 (alert/confirm 메시지 기록)

### 4-3. 데이터 fixture
- [x] 테스트마다 **고유한 사용자** 생성 (`uniquePhone()`)
- [x] UI로 검증하지 않을 전제 조건은 API/SQL로 빠르게 준비 (`applicantWithForm(stage)`)
- [x] 공유 데이터는 ADMIN 계정뿐이고 읽기 전용. 공지·FAQ 등은 테스트가 만들고 지움

### 4-4. 세션 주의점
- [x] localhost 쿠키는 **포트를 구분하지 않음** → context 분리 (`storageState: {cookies:[],origins:[]}`), 섞였을 때의 증상은 ISSUE-007
- [x] 로그인 rate limit → storageState 재사용 (ADMIN, 1차 발표 단계 계정별)

**완료 기준**
- [x] smoke 테스트(메인 진입)가 desktop / mobile 모두 통과 (U-NAV-01, M-01)
- [x] 일부러 console error나 404를 만들었을 때 감시 fixture가 테스트를 실패시킨다 → `docs/evidence/self-check/`
- [x] 실패한 테스트에 trace / 스크린샷 / 수집 로그가 첨부된다 → 같은 기록

---

## Step 5. 테스트 작성 (3~5일, 우선순위 순)

> **완료 기록**: 185개. 커버리지는 `docs/coverage.md`, 미자동화 범위와 이유는 `docs/REPORT.md` 11장.
>
> | 계획 | 이행 | 하지 못한 것 (REPORT 11장에 기록) |
> |---|---|---|
> | 1. 핵심 흐름 | 가입 → 로그인 → 원서 → 초안 → 최종 제출 → 승인 → 일정 변경 → 1차 결과 (구간별) | 최종 결과, 입학 등록 |
> | 2. 권한 매트릭스 | API 54건 + 화면 직접 URL + USER로 admin 로그인 | - |
> | 3. 입력 검증 | 가입·비밀번호 규칙, 틀린 인증번호, 원서 1~3단계, 사진 2MB·형식, FE 우회 8종 | 인증번호 만료, 원서 4~6단계 경계값, 서류 10MB 초과 |
> | 4. 빈/로딩/실패 | 공지 0건, 입학 등록 빈 목록, 지연, 500, 오프라인, 일정 없음 | FAQ·설명회·관리자 원서 목록 0건 |
> | 5. 탐색 | 새로고침, 뒤로·앞으로, 없는 id, 잘못된 경로, 작성 중 새로고침 | - |
> | 6. 세션 | access 만료 재발급(R-09), 로그아웃 후 뒤로, 다른 탭 로그아웃(R-10) | refresh 만료 시 화면 처리 (API 거부만 확인) |
> | 7. 예외 | 연타 요청 수 세기, 로그인·인증번호 rate limit, 동시 제출 | - |
> | 8. admin CRUD | 공지 작성·수정·삭제, FAQ 작성·삭제, 설명회 생성·신청 → user 반영, 엑셀·PDF 다운로드, 문자 화면 | FAQ 수정, 공지 첨부 파일 (설명회 수정·삭제는 FE에 화면이 없음, BE 전용 API) |
> | 9. 모바일 | Pixel 7 3화면, 원서 차단 안내, 390px 좁은 화면 | - |
> | 10. 접근성 | axe, 키보드 로그인, 포커스 표시, label | 키보드만으로 원서 한 단계 완료 |

> 각 테스트 이름은 커버리지 표의 행과 연결되게 짓기 (예: `[U-FORM-03] 성적입력 단계 필수값 누락 시 다음 단계로 못 넘어감`)

1. **핵심 흐름** (`tests/user`, `tests/admin`)
   - 회원가입(인증번호) → 로그인 → 원서 10단계 → 초안 저장 → 최종 제출 → admin 승인 → 단계 변경(일정) → 1차·최종 결과 → 입학 등록
   - 거대한 테스트 하나보다 전제 조건을 API로 준비한 **구간별 테스트**가 안정적
2. **권한 매트릭스** (`tests/api` + 화면)
   - 비로그인 / USER / ADMIN × 보호 라우트 직접 URL 접근
   - USER 쿠키로 `/admin/...` API 호출, 다른 사용자의 원서 접근 시도
   - USER 계정으로 admin 사이트 로그인 시도
3. **입력 검증**
   - 회원가입·비밀번호: 형식, 길이, 불일치, 인증번호 오류·만료
   - 원서 각 단계: zod 스키마(`apps/user/src/schemas`) 기준 경계값
   - 파일: 10MB 초과, 허용하지 않는 형식
   - **FE 검증을 우회했을 때 BE도 막는지** (API 직접 호출)
4. **빈 / 로딩 / 실패 상태**
   - 데이터 0건: 공지, FAQ, 설명회, admin 원서 목록
   - 로딩: `page.route`로 응답 지연 → 로딩 표시 확인
   - 실패: 500 / 네트워크 끊김 → 에러 화면·메시지 확인
   - 일정 데이터 없음
5. **탐색**
   - 새로고침, 뒤로·앞으로 가기, 존재하지 않는 `[id]`, 잘못된 경로
   - 원서 작성 중간 새로고침 → 단계와 입력값 유지 여부
6. **세션**
   - access 만료 → 자동 재발급, refresh 만료 → 로그아웃 처리
   - 로그아웃 후 뒤로 가기, 다른 탭에서 로그아웃
7. **예외**
   - 제출 버튼 연타, 느린 응답 중 재클릭 → **요청이 몇 번 갔는지** 세기
   - 로그인·인증번호 rate limit
8. **admin CRUD**
   - 공지·FAQ·설명회 생성 / 수정 / 삭제 → user 화면 반영 확인
   - 파일 첨부, 엑셀·PDF 다운로드 (`page.waitForEvent('download')`, 파일명·크기 확인)
   - 메시지 발송 화면 (실제 SMS 발송 범위는 Step 3 결정에 따름)
9. **모바일**
   - 모바일 UA: LOGIN / MAIN / RESULT 3화면 흐름
   - 좁은 viewport + 데스크톱 UA: 레이아웃 깨짐, 가로 스크롤
   - 모바일에서 원서 작성 경로가 막혀 있는지와 그 안내 문구
10. **접근성**
    - 페이지별 axe 스캔 (`@axe-core/playwright`) → 위반 항목은 심각도별로 집계
    - 키보드만으로 로그인, 원서 한 단계 완료 (Tab 순서, 포커스 표시, Enter 제출)
    - `getByLabel`로 찾을 수 없는 입력칸 = label 누락 후보

**완료 기준**
- Step 1 표의 모든 행이 "자동화됨 / 수동 확인 / 미검증(사유)" 중 하나로 채워져 있다

---

## Step 6. 안정성 검증 (반나절)

> **완료 기록**: `scripts/stability.sh` → `docs/evidence/stability.md`.

**목표**: "반복 실행 안정성과 테스트 간 순서 의존성" 요구를 **증거로** 보여줍니다.

- [x] 같은 스위트를 여러 번 반복 실행 (전체 ×3, P1 `--repeat-each=3`)
- [x] worker 수를 바꿔 실행 (1 / 4 / 6)
- [x] 실행 순서를 바꿔 실행 (파일 목록 역순, workers=1)
- [x] flaky 테스트를 실패로 취급하는 옵션 조사 (`retries: 0`, `--fail-on-flaky-tests`)
- [x] reset 후 재실행해도 결과가 같은지 (전체 ×3 모두 globalSetup 리셋 후 실행)
- [x] 결과를 `docs/evidence/stability.md`에 표로 (1차·2차)
- [x] 원인 분류: 1차 예상 밖 실패 2건 → 테스트 코드 타이밍 1건(수정), R-10 15분 멈춤 1건(원인 미확정)

**완료 기준**: [x] 2차 7회 모두 예상 밖 실패 0, flaky 0 (1차의 2건은 그대로 기록)

---

## Step 7. CI (선택, 반나절 ~ 1일)

> **기록**: 워크플로 파일만 작성. GitHub 에서 실행하지 않았음 (보고서에 명시).

- [x] GitHub Actions: checkout → compose 기동(이미지 안에서 고정 커밋 빌드) → 테스트 → 리포트 (작성만)
- [x] artifact 업로드: `playwright-report/`, `test-results/`, 컨테이너 로그 (작성만)
- [x] 비밀값: 필요 없음 (모든 값이 로컬 테스트용)
- [ ] 실행 링크를 보고서의 "전체 실행 결과" 증거로 사용 → **미실행**이라 로컬 실행 결과(`docs/evidence/run-2026-11-22/`)로 대신함

---

## Step 8. 보고서 (1일)

> **완료 기록**: `docs/REPORT.md`, `docs/issues/ISSUE-001~023`, 발표 대본 `docs/PRESENTATION.md`.

### `docs/REPORT.md` 목차 (예시)
1. **검증 대상 정의**: BE/FE 레포와 커밋, "marubase + 공식 FE V2"로 해석한 근거
2. **환경**: 도구 버전, 실행 모드(`next start` 등), 외부 의존성 처리 방식
3. **방법**: 테스트 구조, 데이터 전략, 감시 fixture, 증거 정책
4. **커버리지 표**: 화면 × 기능 × 역할 × 데스크톱/모바일 → 각 칸에 테스트 ID
5. **실행 결과**: 전체 통과/실패/스킵 수, 실행 시간, CI 링크
6. **발견한 문제**: 심각도순 목록 → `docs/issues/*.md` 링크
7. **Console / Network 점검 결과**: 수집 건수, allowlist와 사유
8. **데스크톱 / 모바일 결과**
9. **접근성 결과**
10. **안정성 결과** (Step 6)
11. **자동화하지 못한 범위와 이유**
12. **결론**: 각 결론 문장이 위 증거 어디에 근거하는지 링크
13. **제출 전 체크** (TASK.md 8개 항목)

### 이슈 1건 양식 (`docs/issues/ISSUE-001-*.md`)
- 제목 / 심각도 / 영향 범위 (화면, 역할, 기기)
- 분류: 제품 버그 / 환경·설정 / 문서·버전 불일치 / 접근성
- 사전 조건 (일정 단계, 계정, 데이터)
- 재현 단계 (번호 매기기)
- 기대 결과 / 실제 결과
- 증거: 스크린샷, 영상, trace 파일, 로그, 이 문제를 잡는 **테스트 ID**
- (수정했다면) 수정 내용과 수정 전후 실행 결과

### 심각도 기준 (먼저 정해두고 일관되게 적용)
| 등급 | 기준 예시 |
|---|---|
| Critical | 핵심 흐름 진행 불가, 권한 우회, 데이터 유실 |
| Major | 주요 기능 오동작, 우회 방법은 있음 |
| Minor | 부가 기능 오류, 표시 문제 |
| Trivial | 문구, 사소한 UI |

**완료 기준**: [x] TASK.md "제출 전 체크" 8개 항목에 모두 체크할 수 있고 각 항목에 근거가 되는 링크가 있다 → `docs/REPORT.md` 13장
