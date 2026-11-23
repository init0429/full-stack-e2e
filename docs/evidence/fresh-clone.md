# 새 폴더 clone 실행 확인

README대로 하면 "빈 환경에서 문서만 보고 설치·기동·실행"할 수 있는지 확인하려고, 커밋된 레포를 새 폴더에 clone해서 README 순서 그대로 실행했다. clone에는 커밋된 파일만 들어가므로 push한 레포를 받은 것과 같다. `.gitignore`에 든 `.env`, `node_modules/`, `playwright/.auth/`, `test-results/`는 clone 직후에 없었다.

## 2차 확인 (2026-11-23, 커밋 `7efc3de`)
1차보다 빈 환경에 가깝게 하려고 두 가지를 바꿨다.
- Playwright 브라우저: `PLAYWRIGHT_BROWSERS_PATH`를 빈 폴더로 지정해 Chromium을 새로 내려받았다.
- Docker: BE·FE·SMS 이미지를 `--no-cache`로 다시 빌드했다.

| 단계 (README 2장) | 결과 | 시간 |
|---|---|---|
| `git clone` | 커밋된 파일만 받음 | - |
| `npm ci` | 성공 (npm 캐시 있음) | 1초 |
| `npx playwright install chromium` | 빈 폴더에 Chromium 156 내려받음 | 16초 |
| `cp .env.example .env` | - | - |
| 이미지 빌드 (`--no-cache`) | 성공 ([build-no-cache.log](fresh-clone-2026-11-23/build-no-cache.log)) | 2분 11초 |
| `npm run e2e:up` | 7개 서비스 모두 healthy | 35초 |
| `npm run e2e` | 185개 중 통과 167, 알려진 버그 재현 18, 예상 밖 실패 0, flaky 0 ([e2e.log](fresh-clone-2026-11-23/e2e.log)) | 1분 42초 |

포트 변경도 확인했다. clone한 폴더의 `.env`에서 `USER_PORT=13100`, `ADMIN_PORT=13101`, `BE_PORT=18180`으로 바꾸고 `npm run e2e:down && npm run e2e:up`으로 다시 띄웠다. 그다음 회원가입, 원서 전체 흐름(사진·서류 S3 업로드 포함), 관리자 원서 목록, 관리자 권한 테스트를 돌렸고 7개 모두 통과했다 ([port-change.log](fresh-clone-2026-11-23/port-change.log), [port-change-results.json](fresh-clone-2026-11-23/port-change-results.json)). `.env` 한 곳만 바꾸면 compose(CORS 포함)와 테스트에 함께 적용된다는 README 4장의 설명이 맞다.

## 1차 확인 (2026-11-22, 커밋 `29a685b`)
- 명령 (README 2장 그대로)
  ```bash
  git clone <레포> fresh && cd fresh
  npm ci
  cp .env.example .env
  npm run e2e:up      # 28초 (Docker 이미지 캐시 있음)
  npm run e2e         # 90초
  ```
- 결과: 185개 중 통과 167, 알려진 버그 재현 18, 예상 밖 실패 0, flaky 0, skip 0
  - `run-2026-11-22/`의 증거(results.json, html-report, summary.md, 스크린샷)가 이 실행의 결과다.

## 한계
- 같은 PC에서 확인했다. `--no-cache`로 빌드해도 Dockerfile의 캐시 마운트(Gradle·pnpm 의존성 저장소)와 베이스 이미지는 남아 있었다. 그래서 2차 빌드가 아무것도 없는 상태의 첫 빌드(3분 20초, `step3/first-build.log`)보다 빨랐다.
- 다른 OS(Windows, Linux)에서는 실행해 보지 않았다. CI 워크플로(ubuntu)도 아직 실행하지 않았다.
- 2차의 전체 실행 결과 JSON은 이어서 돌린 포트 변경 실행이 같은 경로에 덮어써서 남지 않았다. 전체 실행의 증거는 목록 출력 `e2e.log`(185줄과 합계)다.
