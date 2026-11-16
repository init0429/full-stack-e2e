# Step 2 수동 기동 기록 (setup notes)

> 실행일: 2026-11-16 (KST) / macOS (Apple Silicon), Docker 29.4, Java 21 (mise), Node 26.12.1, pnpm 9.0.0
> 대상: Backend `fc2e327a…` / Frontend `5f299a8b…` (`commit-hash` 참고)
> 수동 기동에 쓴 파일은 모두 `infra/manual/` 에 있다. Step 3 의 compose/시드 자동화는 이 파일들을 바탕으로 만든다.

---

## 0. 한눈에 보기

```
[postgres:5432] [redis:6379] [localstack:4566] [sms-mock:9999]
        \           |            /                  /
         +---- Backend :8080 (bootRun) ------------+
                    ^
                    | Next rewrites  /api/* -> http://localhost:8080/*
        +-----------+-----------+
   user :3002 (next start)   admin :3001 (next start)
        ^                         ^
        +------ Chrome (브라우저) -+----> localstack:4566 (presigned PUT, 브라우저가 직접)
```

- user 앱 포트는 **3002**로 띄웠다. 이 맥의 3000 포트를 다른 프로젝트(`~/Desktop/STUDY/next`)가 쓰고 있었기 때문. (`apps/user` 의 `start` 스크립트는 `-p 3000` 고정)
- Step 2 결론: **아래 7가지를 손대야 스택이 끝까지 돈다.** 각각이 Step 3 자동화 항목이자 일부는 발견 후보(`docs/issues/DRAFT-*`)다.

| # | 막힌 곳 | 원인 | 해결(수동 기동) | 관련 |
|---|---|---|---|---|
| 1 | LocalStack 컨테이너 즉시 종료 | `localstack:latest`(2026.x)가 auth token 요구 (exit 55) | 4.4 로 고정 (`compose.override.yml`) | DRAFT-001 |
| 2 | BE 부팅 실패 `missing table` | `ddl-auto: validate` + 레포에 전체 스키마 없음 | Hibernate DDL 을 파일로 생성 (`seed/00-schema.generated.sql`) | DRAFT-002 |
| 3 | S3 가 LocalStack 이 아닌 실제 AWS 로 감 | `.env.example` 에 endpoint 항목 없음 (`S3Config` 는 `spring.cloud.aws.s3.endpoint` 를 읽음) | `SPRING_CLOUD_AWS_S3_ENDPOINT` 환경변수 추가 | DRAFT-002 |
| 4 | 회원가입 불가 (인증번호 발송 500) | SMS(nurigo) 실제 API 호출, 가짜 키 → `FailedToSendException`, 코드 미저장 | 가짜 nurigo 서버 (`sms-mock.py`) | DRAFT-009 |
| 5 | ADMIN 계정을 만들 방법 없음 | 가입 API 는 항상 USER, 이름·전화번호는 Jasypt 암호화라 SQL INSERT 도 어려움 | API 로 가입 → 그 행만 SQL 로 ADMIN 승격 (`create-admin.sh`) | - |
| 6 | 증명사진/서류 업로드 실패 (화면은 성공처럼 보임) | LocalStack 버킷에 CORS 없음 → 브라우저 preflight 403 | 버킷 CORS 추가 (`s3-cors.sh`) | DRAFT-003 |
| 7 | 학교 검색 결과 0건 | NEIS 가짜 키 → NEIS `ERROR-290` → BE 가 빈 목록 200 으로 숨김 | `NEIS_KEY=` (빈 값 = NEIS 샘플 모드, 최대 5건) | DRAFT-005 |

---

## 1. 인프라 (Postgres / Redis / LocalStack)

```bash
cd E2E
docker compose -f ../Backend/docker-compose.local.yml -f infra/manual/compose.override.yml up -d --wait
```

- `Backend/docker-compose.local.yml` 은 **수정하지 않는다**. 뒤에 겹친 override 파일이 문제만 고친다.
  - compose 의 상대 경로는 **첫 번째 파일(Backend/) 기준**으로 풀린다 → override 안의 볼륨 경로가 `../E2E/...` 인 이유.
- 막힘 #1: `localstack/localstack:latest` → `License activation failed ... LOCALSTACK_AUTH_TOKEN` 로 종료.
  - `docker run localstack/localstack:4.4` 로 토큰 없이 `Ready.` 확인 후 고정.
- 버킷: `Backend/init-s3.sh` 가 LocalStack ready 훅으로 `maru-s3-test-bucket` 생성. BE 의 `BUCKET_NAME` 과 같아야 한다.
- 막힘 #6 (나중에 발견): presigned URL 로 **브라우저가 직접** PUT → 버킷 CORS 필요. `infra/manual/s3-cors.sh` 를 ready 훅으로 추가 (`init-s3.sh` 다음, 알파벳 순).
- healthcheck 를 override 에 추가했기 때문에 `--wait` 가 "진짜 준비됨"까지 기다린다. (LocalStack 은 CORS 설정 조회 성공을 health 로 사용)

확인:
```bash
docker ps --format '{{.Names}} {{.Status}}'          # 3개 모두 (healthy)
docker exec maru.local.localstack awslocal s3api get-bucket-cors --bucket maru-s3-test-bucket
```

## 2. Backend

### 2-1. 환경변수
```bash
cp infra/manual/backend.env ../Backend/.env
```
- Spring Boot 는 `.env` 를 **스스로 읽지 않는다** → 실행 전에 셸로 export 해야 함 (`set -a && source .env && set +a`).
- 항목별 판단 근거는 `infra/manual/backend.env` 의 주석에 있다. 핵심만:

| 변수 | 값 | 이유 |
|---|---|---|
| `MARU_DOMAIN` | `localhost` | `CookieUtil` 이 `Set-Cookie` 의 `Domain` 으로 사용. Chrome 은 http://localhost 를 secure context 로 취급해서 `Secure` 쿠키도 저장됨 (UI 로그인으로 확인) |
| `JWT_SECRET` | 32바이트 이상 | `TokenService` 가 `Keys.hmacShaKeyFor(UTF-8 bytes)` → 256bit 미만이면 예외 |
| `SPRING_CLOUD_AWS_S3_ENDPOINT` | `http://localhost:4566` | `.env.example` 에 없음. 없으면 실제 AWS 로 요청 |
| `MESSAGE_API_DOMAIN` | `http://localhost:9999` | SMS mock |
| `NEIS_KEY` | (빈 값) | 가짜 키는 오히려 검색 0건. 빈 값이면 NEIS 샘플 모드 |
| `ENCRYPTION_*` | 아무 값 | 이름·전화번호 암호화 키. **바꾸면 기존 DB 데이터 복호화 불가 → DB 리셋 필요** |

### 2-2. 스키마 (막힘 #2)
빈 DB 로 그대로 띄우면:
```
Schema-validation: missing table [tbl_admin_form_status_change_log]
```
해결: Hibernate 에게 DDL 을 **DB 대신 파일로** 쓰게 해서 `infra/manual/seed/00-schema.generated.sql` 생성 (명령은 파일 머리 주석). 그 다음:
```bash
P="docker exec -i maru.local.db psql -U bamdoliro -d maru -v ON_ERROR_STOP=1 -q"
$P < infra/manual/seed/00-schema.generated.sql        # 18개 테이블
$P < ../Backend/scripts/admission-schedule.sql        # 부분 유니크 인덱스(active=TRUE 1행) 추가. 나머지는 IF NOT EXISTS 로 skip
```
- 왜 `ddl-auto=update` 로 한 번 띄우지 않았나: 결과가 DB 안에만 남아 재현·리뷰가 안 된다. 파일이면 Step 3 시드에서 그대로 재사용 가능.
- 차이 주의: Hibernate DDL 은 `tbl_admission_schedule.version` 을 nullable 로, BE 스크립트는 `NOT NULL DEFAULT 0` 으로 만든다.

### 2-3. 일정 데이터
```bash
$P < infra/manual/seed/10-schedule-applying.sql      # "원서 접수 중" 프리셋, 실행 시각 기준 상대 시간
```
배운 점 (파일 주석에도 기록):
- 컬럼은 `TIMESTAMP`(타임존 없음), BE 는 `Asia/Seoul` 기준(`TimeConfig`). postgres 컨테이너는 UTC → `now() AT TIME ZONE 'Asia/Seoul'` 사용.
- **SQL 은 일정 순서 검증을 건너뛴다.** 처음 넣은 값은 "코딩테스트 < 마이스터 입실" 이라 규칙 위반이었는데 BE 는 그대로 떴고, admin 일정 화면에서 저장할 때 비로소 막혔다. 규칙은 `AdmissionSchedule.validate()` 와 admin `SCHEDULE_ORDER_RULES` 가 동일. 수정한 시드는 BE 에 그대로 PUT 해서 204 로 검증함.
- **1차 합격자 선발은 스케줄러가 `selectFirstPassAt` 에 한 번 실행**한다 (`AdmissionScheduleTaskScheduler`).
  - 예약은 BE 기동 시, 그리고 admin API 로 일정 변경 시(이벤트)에만 다시 잡힌다 → SQL 로만 바꾸면 반영 안 됨.
  - 이미 지난 시각이면 실행을 **건너뛴다** (`Skip past first-pass selection`). → 테스트에서 1차 발표 단계를 만들려면 "가까운 미래로 설정 → 기다림" 또는 SQL 로 상태를 직접 세팅해야 함. Step 3/4 설계 포인트.

### 2-4. 기동
```bash
cd ../Backend && set -a && source .env && set +a && ./gradlew bootRun   # mise 가 Java 21 적용
curl localhost:8080/actuator/health                                     # {"status":"UP"}
curl localhost:8080/schedules/current
```

### 2-5. SMS mock (막힘 #4)
```bash
python3 infra/manual/sms-mock.py      # :9999, 받은 문자는 infra/manual/sms-outbox.log (gitignore)
```
- 가짜 키로 실제 nurigo 를 부르면 `POST /users/verification` → **500**. `SendVerificationUseCase` 가 "문자 발송 → 성공하면 Redis 저장" 순서라 **인증번호가 저장되지 않음** → 가입 불가.
- 실패한 발송도 rate limit(전화번호당 10분 3회) 카운터를 올린다 (Redis `rate-limit:v1:verification-send-phone:*` 생성 확인).
- mock 은 nurigo SDK 응답 모델(`SingleMessageSentResponse`)의 필드를 흉내 내 200 을 돌려주고 문자 내용을 기록 = **가짜 문자함**.
- 검증 못 하는 것: 실제 통신사 발송, nurigo 인증/잔액 오류 처리. (Step 3 결정 문서에 기록할 것)

### 2-6. ADMIN 계정 (막힘 #5)
```bash
infra/manual/create-admin.sh                 # 기본값은 스크립트 상단 참고
```
가입 API 흐름(발송 → 문자함에서 코드 읽기 → 확인 → 가입) 후 `UPDATE tbl_user SET authority='ADMIN' WHERE user_id = max(user_id)`.
- 전화번호가 암호문으로 저장돼 `WHERE phone_number = '010…'` 로 찾을 수 없다 → "방금 생긴 행" 기준.
- 빈 DB(`maru_verify`) + 별도 BE(:18080)로 처음부터 다시 돌려 스크립트 동작 확인함 (로그인 200).

## 3. Frontend

```bash
cp infra/manual/user.env.local  ../Frontend/apps/user/.env.local
cp infra/manual/admin.env.local ../Frontend/apps/admin/.env.local
cd ../Frontend
pnpm install --frozen-lockfile        # 반드시 Frontend/ 루트에서 (워크스페이스)
pnpm build                            # turbo: user, admin 둘 다 (Next 14.2.35) — Node 26 에서도 성공
cd apps/user  && pnpm exec next start -p 3002
cd apps/admin && pnpm exec next start -p 3001
```
- `NEXT_PUBLIC_BASE_URL` 은 **Next 서버**가 `/api/*` 를 프록시할 BE 주소 (`next.config.js` rewrites). 브라우저는 항상 같은 출처(`localhost:3002/api/...`)로 호출.
  - rewrites 와 `images.remotePatterns` 는 **build 시점**에 값이 박힌다 → 주소를 바꾸면 다시 build. (Docker 안팎 주소가 다를 때 중요)
- `.env.example` 에 없는 `NEXT_PUBLIC_GOOGLE_ANALYTICS` 를 `layout.tsx` 가 읽는다. 비우면 GA 스크립트가 안 들어감.
- `pnpm install` 의 `prepare` 스크립트(husky)가 Frontend 레포의 `core.hooksPath` 를 `.husky/_` 로 설정한다 (Frontend 커밋 시 훅 실행됨).
- 빌드 경고: `React version not specified in eslint-plugin-react settings` (user/admin 둘 다, 무해).

## 4. 수동 시나리오 결과 (Chrome, 데스크톱 1470×835)

| 시나리오 | 결과 | 관찰 |
|---|---|---|
| 메인 진입 (비로그인) | ✅ | 일정 박스가 `/schedules/current` 값으로 렌더 |
| 회원가입 (인증번호) | ✅ (mock 필요) | 인증 후 타이머가 `00:00` 으로 표시됨 |
| 로그인 | ✅ | `Set-Cookie: accessToken/refreshToken; Domain=localhost; Secure; HttpOnly; SameSite=Strict` 저장됨 |
| 로그인 직후 network | ⚠️ | 원서가 없으면 `GET /api/forms/status` **404** (매 페이지). Step 4 감시 allowlist 후보 |
| 원서 1단계 사진 업로드 | ⚠️→✅ | CORS 전: preflight 403 / PUT 실패인데 **화면은 성공처럼 미리보기** (DRAFT-003). CORS 후 PUT 200 |
| 원서 2단계 주소 검색 | ✅ (주의) | Daum 우편번호 팝업에 "t1.daumcdn.net 도메인 종료 — 2026-11-30까지 변경" 공지 (DRAFT-004) |
| 원서 3단계 학교 검색 | ⚠️→✅ | 가짜 NEIS 키 → 결과 0건(에러 표시 없음). `NEIS_KEY=` 후 검색됨 (DRAFT-005) |
| 원서 4단계 전형 선택 | ✅ | 라디오 접근성 이름이 `REGULAR` 등 enum 코드 (DRAFT-008) |
| 원서 5단계 성적 (교과/출결/봉사/가산점) | ✅ | 기본값(미이수)으로도 진행 가능, 점수 자동 계산 표시 |
| 원서 6단계 자기소개서 → 초안 저장 | ✅ | `POST /api/form/draft` 201 |
| 초안 제출 | ✅ | "확인했습니다" 입력 확인 모달 → `POST /api/forms` 201 → DB `SUBMITTED` |
| 원서 PDF (`/forms/export`) | ✅ | 200 `application/pdf` ~228KB (파일 저장 대신 fetch 로 응답만 확인) |
| 최종 제출 (서류 PDF 업로드) | ✅ | `POST /forms/form-document` → presigned PUT 200 → `PATCH /api/forms` 204 → `FINAL_SUBMITTED` |
| USER 쿠키로 admin 화면 접근 | ⚠️ | 사이드바·원서 관리 화면이 **그대로 열림**, API 는 403, 화면엔 빈 목록 (DRAFT-006) |
| admin 로그인 → 원서 목록·상세 | ✅ | 사진(S3) 표시. 상세 오른쪽 열이 1470px 에서 잘림 (DRAFT-010) |
| admin 승인 | ✅ | `PATCH /api/admin/forms/1/approve` 204 → `APPROVED` |
| user/admin 동시 로그인 | ⚠️ | admin 로그인 후 user 사이트가 "관리자 님" 으로 바뀜 = 쿠키 공유 (DRAFT-007) |
| admin 일정 변경 → user 화면 | ✅ | `PUT /api/admin/schedules/current` 204 → BE 가 1차 선발 재예약 → 22:00 `FIRST_PASSED` → user 메인이 "1차 합격자 발표 D-Day" 로 전환 |
| 1차 결과 조회 | ✅ | "일반전형 합격을 축하합니다!" (`GET /api/forms/result/first` 200) |
| 수험표 (`/forms/admission-ticket`) | ✅ | 200 PDF ~53KB |
| 공지: admin 작성 → user 조회 | ✅ | `POST /api/admin/notices` 201, user 메인 공지 목록에 노출 |
| 로그아웃 | ✅ | user 헤더 메뉴 |
| 최종 결과 / 입학 등록 | ⏭️ 미실시 | 2차 전형 점수 입력(admin xlsx 업로드) + 일정 이동이 더 필요. Step 3 의 "단계 프리셋/상태 시드"로 준비할 것 |
| FAQ / 설명회 CRUD·신청 | ⏭️ 미실시 | 공지와 같은 패턴. Step 5 에서 자동화 |
| 비밀번호 변경 | ⏭️ 미실시 | 가입과 같은 SMS 경로 (mock 으로 가능) |
| 모바일 UA | ⏭️ 미실시 | 실제 Chrome 탭의 UA 를 바꿀 수 없음 → Step 4 Playwright 기기 에뮬레이션으로 |

외부 요청: `cdn.jsdelivr.net` (Pretendard 폰트 CSS), Daum/Kakao 우편번호, `open.neis.go.kr`(BE). 오프라인 환경에서는 폰트·주소 검색이 영향받는다.

## 5. 정리·종료

```bash
# FE/BE/mock: 실행한 터미널에서 Ctrl+C
docker compose -f ../Backend/docker-compose.local.yml -f infra/manual/compose.override.yml down      # 컨테이너 삭제 (볼륨이 없어 데이터도 함께 사라짐)
```
- `docker-compose.local.yml` 에 볼륨이 없어서 `down` 하면 DB/Redis/S3 내용이 모두 사라진다 → 리셋이 쉬운 대신, 매번 스키마·시드를 다시 넣어야 함.

## 6. Step 3 로 넘길 것
- [ ] BE/FE 컨테이너화 시 주소 차이: 브라우저는 `localhost:4566` 의 presigned URL 로 PUT → BE 가 서명할 때 쓰는 endpoint 가 **브라우저에서 닿는 주소**여야 함
- [ ] 1차 선발 같은 시각 기반 동작을 테스트에서 다루는 방법 (스케줄러 대기 vs 상태 직접 시드)
- [ ] SMS / NEIS / Daum 우편번호 / 폰트 CDN 각각 "실제 사용 / mock / 차단" 결정 (`docs/decisions/`)
- [ ] user 포트 3000 고정 문제 (테스트 환경에서는 포트 충돌 없는 곳에서 실행하거나 compose 포트 매핑으로 해결)
- [ ] 단계 프리셋 SQL 추가 (1차 발표 / 최종 발표 / 입학 등록 / 점검 중)
