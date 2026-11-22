# 새 폴더 clone 실행 확인

README 의 "빈 환경에서 문서만 보고 설치·기동·실행" 을 확인하려고, 커밋된 레포를 새 폴더에 clone 해서 README 순서 그대로 실행했다.

- 일시: 2026-11-22 (KST 22:12 시작)
- 커밋: `29a685b`
- 명령 (README 2장 그대로)
  ```bash
  git clone <레포> fresh && cd fresh
  npm ci
  cp .env.example .env
  npm run e2e:up      # 28초 (Docker 이미지 캐시 있음)
  npm run e2e         # 90초
  ```
- 결과: 185개 = 통과 167 + 알려진 버그 재현 18, **예상 밖 실패 0**, flaky 0, skip 0
  - 이 실행 결과가 `run-2026-11-22/` 의 증거(results.json, html-report, summary.md, 스크린샷)다.

## 한계
- 같은 PC라서 Docker 이미지 캐시와 Playwright Chromium 이 이미 있었다.
  - 캐시 없는 첫 이미지 빌드는 이 PC 에서 3분 20초 (`step3/first-build.log`).
  - Chromium 설치는 `npx playwright install chromium` (README 2장).
- 다른 OS(Windows, Linux) 에서는 실행해 보지 않았다. CI 워크플로(ubuntu)도 아직 실행하지 않았다.
