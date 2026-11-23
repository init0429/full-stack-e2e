# 마루(marubase + maruruuu) Full-stack E2E 최종 검증 보고서

> 작성일 2026-11-22 · 실행 환경 macOS(arm64), Docker 29.4, Node 26, Playwright 1.64.1 / Chromium 156
> 증거 원본: `docs/evidence/run-2026-11-22/` (HTML 리포트, results.json, junit.xml, 스크린샷), `docs/evidence/stability/`

## 0. 요약
- 실제 서비스 전체(BE + 지원자/관리자 FE + Postgres + Redis + S3)를 Docker로 고정 커밋에서 빌드하고 Chromium으로 185개 테스트를 자동화했습니다.
- 전체 실행 결과: 예상 밖 실패 0건. 이 중 18개는 알려진 버그를 재현하는 테스트(`test.fail`)이고 지금도 버그가 그대로 재현됩니다.
- 발견한 문제는 23건입니다(Critical 2, Major 6, Minor 14, Trivial~Minor 1). 이슈 상세는 `docs/issues/`에 있습니다.
  - 가장 심각한 문제: **1차 발표 시각 전에 합격 여부를 API로 알 수 있습니다** (ISSUE-011).
  - 그다음: 주소 검색 스크립트 도메인이 8일 뒤(2026-11-30) 종료될 예정입니다(ISSUE-004). 원서를 동시에 제출하면 409로 실패합니다(ISSUE-013).
- 따라서 결론은 "전체 정상"이 아닙니다. **핵심 흐름(가입부터 원서, 승인, 1차 선발, 결과까지)은 동작하지만 위 문제들은 고쳐야 합니다.**
- 안정성: 1차 매트릭스(7회 실행)에서 예상 밖 실패 2건이 나왔습니다. 1건은 테스트 코드의 타이밍 오류라서 고쳤고 1건은 원인을 확정하지 못했습니다. 수정 후 2차 매트릭스(전체 3회 연속, workers 1/6, 반복 3회, 역순 실행)는 모두 예상 밖 실패 0, flaky 0이었습니다([stability.md](evidence/stability.md)).

## 1. 검증 대상
| 구분 | 레포 | 커밋 | 비고 |
|---|---|---|---|
| Backend | Bamdoliro/marubase | `fc2e327a2bc8e87fdc01a9aff38e2afe57824785` (develop) | Spring Boot 3.5, Java 21 |
| Frontend | Bamdoliro/maruruuu | `5f299a8b8fe80e174228dcb35029d6fbb8fde674` (main) | Next 14 모노레포 (user, admin) |

- "marubase + 공식 FE V2(maruruuu)"로 정한 근거: BE README가 가리키는 marururu(2025-02 이후 갱신 없음)는 현재 BE와 맞지 않습니다. 단수형 경로(`/user`)와 토큰 전달 방식이 다릅니다. 현재 BE의 복수형 경로·httpOnly 쿠키와 맞는 FE는 maruruuu입니다 (Step 0 분석).
- 대상 코드는 한 줄도 바꾸지 않았습니다. 바꾼 것은 외부 의존성(SMS, Daum 우편번호 스크립트)뿐이며 2장에서 다룹니다.

## 2. 환경
```
 Chromium (Playwright)
   │  http://localhost:13000 (user)   http://localhost:13001 (admin)   http://s3.localhost:14566 (presigned PUT/GET)
   ▼
 ┌────────────── docker compose (maru-e2e) ──────────────┐
 │ user(next start) ─┐                                    │
 │ admin(next start)─┴─ /api/* rewrite ─▶ backend:8080 ───┼─▶ postgres:15  redis:7  localstack:4.4(s3)
 │                                             └─────────────▶ sms-mock (가짜 nurigo)   NEIS(실제, 인터넷)
 └────────────────────────────────────────────────────────┘
```
| 항목 | 결정 | 근거 |
|---|---|---|
| BE/FE 실행 | 이미지 빌드 시 고정 커밋을 clone해 `bootJar`, `next build`로 빌드하고 `next start`로 실행 (운영과 같은 프로덕션 빌드) | decisions/0003, 0005 |
| 스키마 | 레포에 마이그레이션이 없어 Hibernate DDL을 파일로 생성해서 적용 | ISSUE-002 |
| S3 | LocalStack 4.4 (latest는 토큰 필요, ISSUE-001), 주소는 `s3.localhost`로 브라우저와 컨테이너가 함께 씀 | decisions/0006 |
| SMS | 가짜 nurigo 서버. BE의 실제 발송 코드 경로를 그대로 타고 테스트는 문자함 API로 인증번호를 읽음 | decisions/0004 |
| NEIS | 실제 서비스 (키 없는 샘플 모드) | decisions/0004 |
| Daum 우편번호 | 원서 흐름에서는 같은 인터페이스의 가짜 스크립트, 실제 스크립트 로드는 별도 테스트(R-08) | decisions/0004 |
| 브라우저 | Chromium 1개 엔진, `locale=ko-KR`, `timezoneId=Asia/Seoul` (다른 시간대 1건은 ISSUE-018) | |

## 3. 방법
- 구조: Playwright 프로젝트 12개. 전형 일정이 전역 상태라서 같은 단계(P1 접수 중)의 테스트는 병렬로 돌리고 단계 전환(P1, P3, 경계 상황 순)은 프로젝트 의존성으로 직렬화했습니다 (decisions/0007).
- 단계 전환은 실제 경로로: 관리자 API로 일정을 바꾸면 BE 스케줄러가 실제로 1차 선발을 실행합니다 (SCHED-01). SQL로 바꾼 것은 화면·API로 만들 수 없는 전제 조건 2가지뿐입니다.
- 데이터: 테스트마다 전화번호가 고유한 새 지원자를 씁니다. 검증 대상이 아닌 전제 조건은 API로 준비합니다. 실행 시작 때 DB·Redis를 초기화합니다.
- 감시: 모든 테스트에서 Console 오류, 처리되지 않은 예외, 실패한 요청, 4xx/5xx를 수집합니다. 사유가 적힌 allowlist 밖의 항목이 있으면 그 테스트는 실패합니다 (decisions/0008).
- 알려진 버그: 기대 동작을 단언하고 `test.fail('ISSUE-NNN')`로 표시합니다. 버그가 고쳐지면 자동으로 알려 줍니다.
- 증거: 실패 시 trace·영상·스크린샷을 남기고 핵심 화면은 항상 스크린샷으로 남깁니다. 결과는 HTML, JSON, JUnit 세 가지이고 컨테이너 로그는 수집 스크립트로 모읍니다.

## 4. 커버리지
상세 표는 [coverage.md](coverage.md)에 있습니다. 화면 × 역할 × 기기, API 77개 그룹, TASK.md 필수 범위와 테스트를 연결했습니다.

| 영역 | 자동화한 범위 |
|---|---|
| user 화면 21개 | 20개 (교사 설명회 신청 화면은 학생용과 구조가 같아 생략) |
| admin 화면 18개 | 18개 진입 + 핵심 동작 (공지·FAQ·설명회 CRUD, 승인·반려·확인 중, 엑셀, 단체 문자, 일정 검증) |
| 모바일 3화면 | LOGIN, MAIN, RESULT 모두 (발표 전 로그인 차단, 발표 후 합격·불합격) |
| API 권한 | ADMIN 전용 20개 × 2역할, USER 전용 7개 × 2역할, 남의 원서 조회, 위조·재사용 토큰 |
| 원서 생애주기 | SUBMITTED, FINAL_SUBMITTED, APPROVED/REJECTED/RECEIVED를 거쳐 스케줄러가 FIRST_PASSED / FIRST_FAILED로 전환 |

## 5. 실행 결과
| 프로젝트 | 전체 | 통과 | 알려진 버그 재현 | 예상 밖 실패 |
|---|---|---|---|---|
| setup | 3 | 3 | 0 | 0 |
| user-desktop | 38 | 37 | 1 | 0 |
| admin-desktop | 18 | 16 | 2 | 0 |
| api | 76 | 74 | 2 | 0 |
| a11y | 12 | 11 | 1 | 0 |
| resilience | 11 | 6 | 5 | 0 |
| user-mobile / user-narrow | 7 / 1 | 7 / 1 | 0 | 0 |
| phase-first-setup / phase-first / phase-first-mobile | 4 / 7 / 2 | 3 / 4 / 2 | 1 / 3 / 0 | 0 |
| phase-edge | 6 | 3 | 3 | 0 |
| 합계 | 185 | 167 | 18 | 0 |

- 소요 시간은 약 1분 30초(workers 4)이고 첫 이미지 빌드는 별도로 3분 20초 걸렸습니다(캐시 없음, `docs/evidence/step3/first-build.log`).
- 원본: `docs/evidence/run-2026-11-22/summary.md`, `results.json`, `html-report/`.

### 핵심 흐름별 증거
| 흐름 | 테스트 | 증거 |
|---|---|---|
| 회원가입 (실제 SMS 코드 경로를 거쳐 문자함에서 인증번호 읽기) | U-AUTH-01 | trace |
| 원서 6단계를 작성하고 사진 S3 업로드, NEIS 학교 검색, 초안 제출, BE가 만든 원서 PDF, 서류 PDF 업로드를 거쳐 최종 제출 | U-FORM-01 | `form-draft.pdf` (BE 생성) |
| 관리자가 승인 / 반려 / 확인 중 처리하면 지원자 화면에 반영 | A-FORM-UI-02 ×3 | trace |
| 관리자 일정 변경 후 스케줄러가 1차 선발, 이어서 1차 발표, 결과, 수험표 PDF | SCHED-01, P3-01 | `admission-ticket.pdf`, `screenshots/first-pass.png` |
| 모바일 1차 결과 | PM-01/02 | `screenshots/mobile-main.png`, `mobile-result.png` |
| 공지·FAQ·설명회 작성 후 지원자 화면 반영, 설명회 신청 문자, 신청자 엑셀까지 | A-NOTICE/FAQ/FAIR-UI-01 | trace |

## 6. 발견한 문제 (심각도순, 상세: [issues/README.md](issues/README.md))
| ID | 문제 | 심각도 | 영향 |
|---|---|---|---|
| ISSUE-011 | 발표 시각 전에 1차 합격 여부가 API(`/forms/result/first`, `/forms/status`)로 노출 | Critical | 공정성. 선발과 발표 사이에 간격이 있으면 항상 발생 |
| ISSUE-004 | Daum 우편번호 스크립트 도메인 `t1.daumcdn.net`이 2026-11-30 종료 예정 | Critical(기한부) | 보호자 주소가 필수라 막히면 원서를 쓸 수 없음 (R-07로 확인) |
| ISSUE-013 | 동시 원서 제출 시 수험번호 경쟁 조건으로 409 | Major | 마감 직전 제출 폭주 |
| ISSUE-020 | 미승인 원서가 1차 선발에서 빠진 채 남고 화면마다 "승인 대기"와 "불합격"으로 다르게 안내 | Major | 관리자 처리 지연 시 지원자 혼란 |
| ISSUE-021 | 사진 없는 합격자 1명 때문에 개별·전체 수험표 500 (NPE) | Major | 관리자 일괄 출력이 막힘 |
| ISSUE-003 | 증명사진 업로드 실패를 숨김 | Major | 사진 없는 원서가 생겨 ISSUE-021로 이어짐 |
| ISSUE-001/002 | 로컬 환경 기동 문제 (LocalStack 토큰, 스키마·env 누락) | Major | 개발·테스트 환경 |
| 그 외 Minor 14건 | 권한 UI(006), 쿠키 공유(007), rate limit(009), NaN 날짜(012), 엑셀 클릭 무시(014), 접근성(015, 008), 로딩·실패 상태(016), 중복 요청(017), 시간대(018), 결과 후 작성 화면(019), 기간 우회(022), 점검 날짜 월 오류(023), NEIS 오류 숨김(005) | Minor | |

> 각 이슈 파일에는 사전 조건, 재현 단계, 기대·실제 결과, 증거(trace·스크린샷·BE 로그), 재현 테스트 ID가 있습니다.
> 수정은 하지 않았습니다. 원인 위치(파일·줄)를 적어 두었습니다.

## 7. Console / Network 점검 결과
- 모든 테스트에서 자동으로 수집했고 allowlist 밖의 항목이 있으면 그 테스트가 실패합니다. 최종 실행에서 allowlist 밖의 항목은 0건입니다.
- 전역 allowlist는 4건이고 모두 설계상 정상입니다:
  1. `GET /api/forms/status` 404: 원서를 아직 내지 않은 지원자 (BE 설계)
  2. `GET /api/form/draft` 404: 임시 저장이 없을 때
  3. Chromium이 4xx마다 찍는 "Failed to load resource" 메시지 (응답은 1·2번 규칙으로 따로 판정)
  4. Next.js `<Link>` prefetch 요청이 페이지 이동으로 취소된 것
- 감시가 잡아 이슈로 이어진 것: ADMIN 쿠키로 지원자 사이트를 열면 403(ISSUE-007), 사진 없는 합격자의 수험표 500(ISSUE-021), 동시 제출 409(ISSUE-013).

## 8. 데스크톱 / 모바일
| 구분 | 설정 | 결과 |
|---|---|---|
| 데스크톱 | Chrome 1440×900 | 전 화면 정상 동작. 문제는 6장 |
| 모바일 | Pixel 7 (모바일 UA, 터치, 412px) | URL과 관계없이 LOGIN/MAIN/RESULT 3화면만 보여 주는 설계대로 동작. 발표 전 로그인 차단, 발표 후 합격·불합격 표시, 가로 넘침 0 |
| 좁은 화면 | 데스크톱 UA + 390px | 모바일 전환은 UA로만 판단하므로 데스크톱 화면이 그대로 좁아짐. 측정한 가로 넘침은 6개 화면 모두 0px이지만 스크린샷을 보면 가로 스크롤 없이 내용이 잘림 (로그인 입력칸 왼쪽, 메인 배너, 메뉴 글자 세로 쌓임). ISSUE-010, `screenshots/narrow_*.png` 참고. 넘침 수치만으로는 잡히지 않는 문제 |

## 9. 접근성
- axe(WCAG 2.1 A/AA) 9개 화면: critical 0건, serious는 `color-contrast` 하나뿐이고 전 화면에서 나옵니다 (3~38개 요소, ISSUE-015).
- Tab으로 이동하고 Enter로 제출해 키보드만으로 로그인할 수 있습니다. 포커스 outline도 보입니다.
- 입력칸과 label이 연결되어 있지 않습니다. label이 `<p>`라 `getByLabel`로 찾을 수 없고 스크린리더는 placeholder를 읽습니다 (ISSUE-015). axe가 잡지 못하는 항목이라 따로 테스트했습니다.
- 라디오 접근성 이름이 enum 코드로 나옵니다 (ISSUE-008, 수동).

## 10. 안정성
[evidence/stability.md](evidence/stability.md)에 결과가 있습니다. 같은 매트릭스(전체 3회 연속, workers 1/6, P1 프로젝트 반복 3회, 파일 역순 실행)를 두 번 돌렸습니다.

| 회차 | 예상 밖 실패 | flaky | 비고 |
|---|---|---|---|
| 1차 (수정 전) | 2건 / 7회 실행 | 0 | 역순 실행의 엑셀 테스트(테스트 타이밍 오류), workers=1의 R-10 15분 멈춤(원인 미확정) |
| 2차 (수정 후) | 0건 / 7회 실행 | 0 | 185개 × 전체 3회, workers 1·6, 반복 3회(432개), 역순(135개) |

- R-10 멈춤은 2차와 직렬 재실행 3회에서 재현되지 않았지만 원인은 확정하지 못했습니다. 지원자 사이트(Next) 프록시를 거친 로그인 요청이 15초간 응답하지 않았습니다. 관련 가능성이 있는 테스트 쪽 문제(닫히지 않은 브라우저 컨텍스트)를 고치고 요청 타임아웃을 명시했습니다.
- 개발 중 찾아서 고친 테스트 쪽 불안정 원인 4가지:
  1. SMS 장애 모드가 전역이라 다른 테스트의 가입까지 실패시킴. 전화번호 단위로 변경
  2. 같은 계정으로 여러 번 로그인해 rate limit(10회/10분)에 걸려서 세션 저장 후 재사용으로 바꿈
  3. 엑셀 다운로드가 부하가 걸릴 때만 실패했는데 원인은 제품(ISSUE-014)이었음. 정상 경로 테스트는 응답을 기다린 뒤 클릭하도록 고치고 제품 문제는 별도 테스트로 분리
  4. 병렬 원서 제출 409의 원인은 제품(ISSUE-013). 전제 조건 helper만 재시도
- 순서 의존성: 단계 setup이 스스로 시작 상태를 만들기 때문에 `--no-deps`로 단독 실행해도 같은 결과가 나옵니다.

## 11. 자동화하지 못한 범위와 이유
| 범위 | 이유 | 대신 한 것 |
|---|---|---|
| 2차 전형(점수 xlsx 업로드, 합격자 선발), 최종 발표(P5), 입학 등록·서약서(P6) | 시간이 부족했고 2차 점수 xlsx 양식을 만드는 작업이 필요함 | 화면 진입과 기간 가드만 확인(U-NAV-03), API 권한 확인 |
| 실제 SMS 도착, 실제 주소 검색 UI | 외부 유료 서비스와 외부 UI | 가짜 서버·스크립트로 우리 코드 경로 검증, 실제 스크립트 로드 확인(R-08) |
| NEIS 장애 시 화면 | URL이 코드에 하드코딩되어 있어 가로채기 어려움 | Step 2에서 BE 설정을 바꿔 수동으로 재현 (ISSUE-005) |
| 회원 탈퇴 실행, FAQ 수정, 공지 첨부 파일, 교사 설명회, 성적 계산식 정확성, 분석 수치 | 시간 부족 (우선순위가 낮음) | 화면 진입, Console·Network 감시 |
| 인증번호 만료, 원서 4~6단계 경계값, 서류 PDF 10MB 초과, refreshToken 만료 시 화면 처리, FAQ·설명회·관리자 원서 목록 0건, 키보드만으로 원서 한 단계 완료 | 시간 부족 (ROADMAP Step 5에 계획했으나 하지 못함) | 틀린 인증번호(U-AUTH-02), 1~3단계 검증(U-FORM-02/03), 사진 2MB·형식(U-FORM-04), 위조 토큰·로그아웃 토큰 API 거부(A-AUTH-02/03), 공지 0건(A-API-01), 키보드 로그인(ACC-02) |
| 운영 환경 고유 설정 (HTTPS, 실제 도메인 쿠키, 운영 S3 CORS) | 레포에 없음 | ISSUE-007에 운영 영향 미확인으로 기록 |
| CI 실행 | 워크플로 파일만 작성하고 아직 GitHub에서 실행하지 않음 | `.github/workflows/e2e.yml` (미실행이라고 명시) |
| Firefox / WebKit | 과제 범위가 Chromium | - |

## 12. 결론 (근거 연결)
1. 핵심 흐름은 동작합니다. 가입, 원서, 승인, 스케줄러 선발, 결과, 수험표 순서의 흐름이 실제 스택에서 끝까지 통과했습니다. 증거는 5장 표에 있습니다 (U-AUTH-01, U-FORM-01, A-FORM-UI-02, SCHED-01, P3-01, PM-01).
2. 권한은 BE가 지킵니다. ADMIN·USER 전용 API 54건 거부, 남의 원서 거부, 토큰 재사용 거부를 확인했습니다 (tests/api/authz.spec.ts). 다만 시각 검증이 빠져 발표 전 결과가 노출됩니다 (ISSUE-011, Critical). FE 화면 가드에도 빈틈이 있습니다 (ISSUE-006, 018, 022).
3. 고장 났을 때의 처리가 약합니다. 업로드 실패, 조회 실패, 오프라인, 데이터 한 건 결함, 동시 제출에서 사용자는 원인을 알 수 없거나 전체 기능이 멈춥니다 (ISSUE-003, 016, 021, 013). 근거는 7장 감시와 resilience 테스트 결과입니다.
4. 8일 안에 대응해야 할 외부 위험이 있습니다 (ISSUE-004).
5. 이 결론은 반복·병렬·역순 실행에서 같은 결과로 재현됩니다 (10장).

## 13. 제출 전 체크 (TASK.md)
- [x] 빈 환경에서 문서만 보고 설치·기동·실행할 수 있다 (README 2장). Docker 안에서 빌드하므로 호스트에 Java·pnpm이 필요 없음. 커밋된 레포를 새 폴더에 clone해서 README 순서(`npm ci`, `cp .env.example .env`, `npm run e2e:up`, `npm run e2e`)대로 실행한 결과 185개 중 예상 밖 실패 0 ([fresh-clone.md](evidence/fresh-clone.md)). 2차 확인에서는 Chromium을 빈 폴더에 새로 설치하고 이미지를 `--no-cache`로 다시 빌드했고, `.env`의 포트를 바꿔도 동작하는 것까지 확인함. 단, 같은 PC라서 Gradle·pnpm 의존성 캐시와 베이스 이미지는 남아 있었음 (아무것도 없는 상태의 첫 빌드는 `step3/first-build.log`)
- [x] 실제 Chromium과 실제 대상 서비스를 사용한다 (1·2장, 대상 코드 무수정, 프로덕션 빌드)
- [x] 테스트가 서로 독립적이고 반복 실행해도 안정적이다 (10장, stability.md)
- [x] 정상 흐름과 실패·권한·직접 URL 흐름을 모두 다룬다 (coverage.md 3장)
- [x] 데스크톱·모바일·Console·Network·기본 접근성을 확인한다 (7·8·9장)
- [x] 실패 때 원인을 조사할 수 있는 trace·영상·스크린샷·로그가 남는다 (decisions/0008, `npm run e2e:logs`). 일부러 오류를 만들어 감시 fixture가 테스트를 실패시키고 증거를 첨부하는지 확인한 기록: [self-check](evidence/self-check/README.md)
- [x] 미검증 영역과 이유를 숨기지 않았다 (11장)
- [x] 보고서의 결론이 커버리지와 실행 증거로 연결된다 (12장)
