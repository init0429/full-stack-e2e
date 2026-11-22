# marubase Full-stack E2E

부산소프트웨어마이스터고 입학전형 서비스 마루를 실제 Chromium으로 처음부터 끝까지 검증하는 E2E 환경입니다. 대상은 BE `Bamdoliro/marubase`와 공식 FE `Bamdoliro/maruruuu`이고, 도구는 Playwright 1.64입니다.

- 대상 커밋은 `commit-hash` 한 파일에서 관리합니다. BE `fc2e327a…`(develop), FE `5f299a8b…`(main)입니다.
- 최종 보고서는 [docs/REPORT.md](docs/REPORT.md), 발표용 설명문은 [docs/PRESENTATION.md](docs/PRESENTATION.md)에 있습니다.
- 과제 안내문은 [docs/TASK.md](docs/TASK.md), 진행 기록은 [docs/ROADMAP.md](docs/ROADMAP.md)에 있습니다.

## 1. 준비물
| 도구 | 버전 | 용도 |
|---|---|---|
| Docker + Compose v2 | 24 이상 (확인한 버전: 29.4 / v5.1) | 전체 스택. BE·FE도 컨테이너 안에서 빌드합니다 |
| Node.js | 20 이상 (확인한 버전: 26) | Playwright 실행 |
| 인터넷 | - | 첫 빌드 때 GitHub, Maven, npm에 접속하고, 테스트 중에는 NEIS와 Daum 우편번호에 접속합니다 |

Java와 pnpm은 호스트에 없어도 됩니다.

## 2. 설치·기동·실행
```bash
git clone https://github.com/init0429/full-stack-e2e.git && cd full-stack-e2e
npm ci
npx playwright install chromium
cp .env.example .env          # 포트를 바꿀 때만 수정합니다 (기본값은 1xxxx)

npm run e2e:up                # 첫 실행은 BE·FE 이미지 빌드 (이 PC에서 3분 20초), 이후는 약 25초
npm run e2e                   # 전체 185개, 약 1분 30초
npm run e2e:report            # HTML 리포트 (trace, 영상, 스크린샷)
npm run e2e:down              # 종료. 데이터는 남지 않습니다
```
- 한 번에 기동, 테스트, 로그 수집까지 하려면 `npm run e2e:all`을 실행합니다.
- 실패 원인을 조사할 때는 `npm run e2e:logs`로 컨테이너 로그를 `test-results/logs/`에 모읍니다.
- 일부만 실행하려면 `npx playwright test --project=user-desktop` 또는 `-g "U-FORM"`을 씁니다.

| 서비스 | 주소 (기본값) |
|---|---|
| 지원자 사이트 | http://localhost:13000 |
| 관리자 사이트 | http://localhost:13001 (테스트 관리자: `support/env.ts`) |
| Backend | http://localhost:18080 (`/actuator/health`) |
| 가짜 SMS 문자함 | http://localhost:19999/outbox |

## 3. 테스트 데이터 준비·초기화
- 실행할 때마다 시작 시점에 자동으로 초기화합니다 (`tests/setup/global.setup.ts`). 순서는 DB TRUNCATE, Redis FLUSHALL, 문자함 비우기, 일정 시드(P1 접수 중), 관리자 계정 생성, 관리자 로그인 세션 저장입니다.
- 초기화만 하려면 `npm run e2e:reset`을 실행합니다. 몇 번을 실행해도 같은 상태가 됩니다.
- 전형 일정은 실행 시각을 기준으로 한 상대 시간이라 언제 돌려도 같은 단계가 됩니다 (`support/schedule.ts`).
- 자세한 설계는 [docs/decisions/0007-test-data.md](docs/decisions/0007-test-data.md)에 있습니다.

## 4. 구조
```
infra/        docker-compose.yml, BE/FE Dockerfile, 스키마 시드, LocalStack 초기화, 가짜 SMS 서버
              manual/ (Step 2 수동 기동 기록)
support/      env, 감시 fixture(console/network), allowlist, API·DB·Redis helper, 일정 프리셋
tests/        setup/ user/ admin/ api/ a11y/ resilience/ mobile/ phase/
scripts/      up / down / collect-logs / stability / summarize
docs/         analysis/(Step 1)  decisions/  issues/(23건)  evidence/  coverage.md  REPORT.md
```

## 5. 실행 순서 (프로젝트 의존성)
```
setup ─> P1 접수 중: user-desktop, admin-desktop, api, a11y, resilience, user-mobile, user-narrow (병렬)
      ─> phase-first-setup: 관리자 API로 일정 변경 -> BE 스케줄러가 1차 선발 실행
      ─> phase-first, phase-first-mobile: 1차 발표 화면
      ─> phase-edge (직렬): 접수 마감 후, 점검 중, 일정 없음 -> 끝나면 P1로 복구
```

## 6. 결과 읽는 법
- ✘로 표시되고 `expected to fail`이 붙은 테스트는 알려진 버그가 지금도 재현된다는 뜻입니다 (`test.fail`). 각 테스트는 `docs/issues/ISSUE-NNN`과 연결되어 있습니다.
- 버그가 고쳐지면 그 테스트가 `unexpectedly passed`로 실패해서 알려 줍니다.
- `retries: 0`이라서 flaky 테스트를 재시도로 숨기지 않습니다. 안정성 결과는 [docs/evidence/stability.md](docs/evidence/stability.md)에 있습니다.
