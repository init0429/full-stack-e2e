# 0001. PlayWright Scaffold

- 상황: `playwright.config.ts`:`projects` 설정
  - 선택지: Chromium 외 전부 제거 / Chromium 외 전부 주석 처리
  - 결정: Chromium 외 전부 주석 처리
  - 이유: 혹시 필요할 일이 있을지도 모르니 주석 처리로 남겨둔다.
  - 결과 및 한계: 필요 없는 내용이라면 크기를 차지할 수 있음. 몇 바이트 안 되므로 큰 문제는 되지 않음
- 상황: `spec.ts` 설정
  - 선택지: localhost로 적어두고 포트는 따로 설정 / localhost:3000으로 포트 명시
  - 결정: localhost로 적어두고 포트는 따로 설정
  - 이유: user는 3000, admin은 3001 포트를 사용한다. 포트를 변경할 때 `spec.ts`를 직접 변경시키면 번거로우니 `.env` 등을 사용하기로 했다.
  - 결과 및 한계: 아직 Playwright를 잘 모르기에 이 방법이 좋은 방법인지는 알 수 없음. 추후 진행하면서 문제를 직접 마주하고 해결하는 식으로 확인할 예정
