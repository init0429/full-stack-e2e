# marubase Full-stack E2E

부산소프트웨어마이스터고 입학전형 서비스 마루를 실제 Chromium으로 처음부터 끝까지 검증하는 E2E 환경입니다. 대상은 BE `Bamdoliro/marubase`와 공식 FE `Bamdoliro/maruruuu`이고, 도구는 Playwright 1.64입니다.

- 대상 커밋은 `commit-hash` 한 파일에서 관리합니다. BE `fc2e327a…`(develop), FE `5f299a8b…`(main)입니다.
- 이 레포에는 BE/FE 소스가 없습니다. `npm run e2e:up`이 Docker 이미지를 빌드할 때 GitHub에서 위 커밋을 직접 받아 옵니다.
- 최종 보고서는 [docs/REPORT.md](docs/REPORT.md), 발표용 설명문은 [docs/PRESENTATION.md](docs/PRESENTATION.md)에 있습니다.
- 과제 안내문은 [docs/TASK.md](docs/TASK.md), 진행 기록은 [docs/ROADMAP.md](docs/ROADMAP.md)에 있습니다.

## 1. 준비물
| 도구 | 버전 | 용도 |
|---|---|---|
| Docker + Compose v2 | 24 이상 (확인한 버전: 29.4 / v5.1) | 전체 스택. BE·FE도 컨테이너 안에서 빌드합니다. 실행 전에 Docker를 켜 두세요 |
| Node.js | 20 이상 (확인한 버전: 26) | Playwright 실행 |
| git, bash | - | clone, `scripts/*.sh` |
| 인터넷 | - | 첫 빌드 때 GitHub, Maven, npm에 접속하고, 테스트 중에는 NEIS와 Daum 우편번호에 접속합니다 |

- Java와 pnpm은 호스트에 없어도 됩니다.
- 확인한 환경은 macOS (Apple Silicon), Docker Desktop(메모리 8GB, CPU 10개)입니다. Linux도 같은 명령으로 동작하도록 만들었지만 직접 돌려 보지는 않았습니다. Windows에서는 WSL2 안에서 실행하세요 (역시 확인하지 않음).
- 기본 포트 13000, 13001, 18080, 15432, 16379, 14566, 19999가 비어 있어야 합니다. 이미 쓰고 있다면 4장처럼 `.env`에서 바꿉니다.

## 2. 설치·기동·실행
```bash
git clone https://github.com/init0429/full-stack-e2e.git && cd full-stack-e2e
npm ci
npx playwright install chromium   # Linux에서는 npx playwright install --with-deps chromium
cp .env.example .env              # 포트를 바꿀 때만 수정합니다 (기본값은 1xxxx)

npm run e2e:up                    # 첫 실행은 BE·FE 이미지 빌드 (이 PC에서 3분 20초), 이후는 약 25초
npm run e2e                       # 전체 185개, 약 1분 30초
npm run e2e:report                # HTML 리포트 (trace, 영상, 스크린샷)
npm run e2e:down                  # 종료. 데이터는 남지 않습니다
```
- `npm run e2e:up`은 7개 서비스가 모두 healthy가 될 때까지 기다렸다가 끝납니다. 끝난 뒤 http://localhost:18080/actuator/health 가 `{"status":"UP"}`이면 준비된 것입니다.
- `.env`를 만들지 않고 `npm run e2e:up`을 실행해도 `.env.example`로 자동으로 만듭니다.
- 한 번에 기동, 테스트, 로그 수집까지 하려면 `npm run e2e:all`을 실행합니다.
- 실패 원인을 조사할 때는 `npm run e2e:logs`로 컨테이너 로그를 `test-results/logs/`에 모읍니다.
- 일부만 실행하려면 `npx playwright test --project=user-desktop` 또는 `-g "U-FORM"`을 씁니다. 어느 쪽이든 setup이 먼저 돌아 데이터를 초기화합니다.

정상이면 `npm run e2e`의 마지막 줄이 `185 passed`입니다. 알려진 버그를 재현하는 18개는 목록에서 ✘로 보이지만 기대대로 실패한 것이라 passed로 셉니다 (6장).

| 서비스 | 주소 (기본값) |
|---|---|
| 지원자 사이트 | http://localhost:13000 |
| 관리자 사이트 | http://localhost:13001 (테스트 관리자: 전화번호 `01099990000`, 비밀번호 `Admin1234!`. 테스트를 한 번 돌리면 생깁니다) |
| Backend | http://localhost:18080 (`/actuator/health`) |
| 가짜 SMS 문자함 | http://localhost:19999/outbox |

## 3. clone 직후에는 없고 실행하면 생기는 것
아래 파일과 폴더는 `.gitignore`에 들어 있어 레포에 없습니다. 전부 명령을 실행하면 다시 생기므로 따로 준비할 것은 없습니다.

| 경로 | 만드는 명령 | 내용 |
|---|---|---|
| `node_modules/` | `npm ci` | Playwright, dotenv, axe 등 |
| `.env` | `cp .env.example .env` (없으면 `npm run e2e:up`이 자동 생성) | 포트, 증거 정책 |
| `playwright/.auth/` | `npm run e2e`의 setup 단계 | 관리자·지원자 로그인 세션 (로그인 rate limit을 피하려고 재사용) |
| `test-results/`, `playwright-report/` | `npm run e2e` | 결과 JSON·JUnit, trace, 영상, 스크린샷, HTML 리포트 |
| `infra/manual/sms-outbox.log` | Step 2 수동 기동 때만 | 가짜 SMS 서버가 받은 문자 |

## 4. 포트·설정 바꾸기
- `.env` 한 곳만 고치면 됩니다. compose(포트 매핑, CORS, S3 주소)와 테스트(`support/env.ts`가 같은 `.env`를 읽음)에 함께 적용됩니다.
- 포트를 바꾼 뒤에는 `npm run e2e:down && npm run e2e:up`으로 다시 띄웁니다.
- `E2E_EVIDENCE=on`이면 성공한 테스트도 trace·영상·스크린샷을 남깁니다 (기본값은 실패했을 때만).
- 대상 BE/FE 커밋을 바꾸려면 `commit-hash`를 고치고 `npm run e2e:up`을 다시 실행합니다. 이미지가 새 커밋으로 빌드됩니다.

## 5. 테스트 데이터 준비·초기화
- 실행할 때마다 시작 시점에 자동으로 초기화합니다 (`tests/setup/global.setup.ts`). 순서는 DB TRUNCATE, Redis FLUSHALL, 문자함 비우기, 일정 시드(P1 접수 중), 관리자 계정 생성, 관리자 로그인 세션 저장입니다.
- 초기화만 하려면 `npm run e2e:reset`을 실행합니다. 몇 번을 실행해도 같은 상태가 됩니다 ([확인 기록](docs/evidence/self-check/README.md)).
- 전형 일정은 실행 시각을 기준으로 한 상대 시간이라 언제 돌려도 같은 단계가 됩니다 (`support/schedule.ts`).
- 자세한 설계는 [docs/decisions/0007-test-data.md](docs/decisions/0007-test-data.md)에 있습니다.

## 6. 결과 읽는 법
- 목록에 ✘로 나오는 테스트 18개는 알려진 버그가 지금도 재현된다는 뜻입니다 (`test.fail`). HTML 리포트에서 각 테스트의 `fail` 표시를 보면 연결된 `docs/issues/ISSUE-NNN` 번호가 나옵니다.
- 버그가 고쳐지면 그 테스트가 `unexpectedly passed`로 실패해서 알려 줍니다.
- 진짜 실패가 있으면 마지막 줄에 `N failed`가 나오고 명령이 0이 아닌 코드로 끝납니다.
- `retries: 0`이라서 flaky 테스트를 재시도로 숨기지 않습니다. 안정성 결과는 [docs/evidence/stability.md](docs/evidence/stability.md)에 있습니다.

## 7. 문제 해결
| 증상 | 원인과 해결 |
|---|---|
| `npm run e2e:up`이 `Cannot connect to the Docker daemon`으로 실패 | Docker가 꺼져 있습니다. Docker Desktop을 켠 뒤 다시 실행합니다 |
| `port is already allocated` | 다른 프로그램이 그 포트를 씁니다. `.env`에서 해당 `*_PORT`를 바꿉니다 (4장) |
| 첫 빌드 중 `git fetch`, Gradle, `pnpm install` 단계에서 실패 | GitHub, Maven Central, npm 레지스트리에 접속할 수 있는지 확인하고 다시 실행합니다. 이미 받은 단계는 캐시되어 빨라집니다 |
| 테스트가 `Executable doesn't exist ... chromium`으로 실패 | `npx playwright install chromium`을 실행하지 않았습니다 |
| setup의 "스택 준비 대기"에서 실패 | 스택이 떠 있지 않습니다. `npm run e2e:up`을 먼저 실행합니다 |
| 원서 3단계 학교 검색이나 주소 검색 테스트만 실패 | 실제 NEIS와 Daum 우편번호에 접속하지 못한 경우입니다 (인터넷 연결 확인) |
| 원인을 모르겠음 | `npm run e2e:logs`로 컨테이너 로그를 모으고, `npm run e2e:report`에서 실패한 테스트의 trace를 엽니다 |

## 8. 구조
```
infra/        docker-compose.yml, BE/FE Dockerfile, 스키마 시드, LocalStack 초기화, 가짜 SMS 서버
              manual/ (Step 2 수동 기동 기록)
support/      env, 감시 fixture(console/network), allowlist, API·DB·Redis helper, 일정 프리셋
tests/        setup/ user/ admin/ api/ a11y/ resilience/ mobile/ phase/
scripts/      up / down / collect-logs / stability / summarize / fetch-sources
docs/         analysis/(Step 1)  decisions/  issues/(23건)  evidence/  coverage.md  REPORT.md
```

## 9. 실행 순서 (프로젝트 의존성)
```
setup ─> P1 접수 중: user-desktop, admin-desktop, api, a11y, resilience, user-mobile, user-narrow (병렬)
      ─> phase-first-setup: 관리자 API로 일정을 바꾸면 BE 스케줄러가 1차 선발 실행
      ─> phase-first, phase-first-mobile: 1차 발표 화면
      ─> phase-edge (직렬): 접수 마감 후, 점검 중, 일정 없음. 끝나면 P1로 복구
```

## 10. 대상 소스를 직접 보거나 수동으로 띄우기 (선택)
테스트를 돌리는 데는 필요 없습니다. 분석 문서(`docs/analysis/`)가 인용한 BE/FE 코드를 직접 보거나 Step 2 수동 기동을 재현하고 싶을 때만 씁니다.
```bash
bash scripts/fetch-sources.sh     # ../Backend, ../Frontend 를 commit-hash 커밋으로 받음
```
수동 기동 순서와 준비물은 [infra/manual/README.md](infra/manual/README.md), 당시 기록은 [docs/setup-notes.md](docs/setup-notes.md)에 있습니다.
