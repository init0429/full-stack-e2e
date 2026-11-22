import { defineConfig, devices } from '@playwright/test';
import { adminStorageState, env } from './support/env';

/**
 * 실행 순서 (프로젝트 의존성)
 *
 *   setup ──> [P1 접수 중] user-desktop / admin-desktop / api / a11y / resilience / user-mobile / user-narrow
 *                  └──> phase-first-setup (관리자 API 로 일정 변경 -> BE 스케줄러가 실제로 1차 선발 실행)
 *                         └──> phase-first (P3: 1차 발표 화면, 모바일 결과)
 *                                └──> phase-edge (점검 중 / 일정 없음 / 접수 마감) — 끝나면 P1 로 복구
 *
 * 전형 일정은 전역 상태라서 "같은 일정에서 도는 테스트" 끼리만 병렬로 돌리고, 단계 전환은 의존성으로 직렬화한다.
 */
const evidence = env.evidence;

const desktop = {
  ...devices['Desktop Chrome'],
  viewport: { width: 1440, height: 900 },
};

const P1 = ['user-desktop', 'admin-desktop', 'api', 'a11y', 'resilience', 'user-mobile', 'user-narrow'];

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results/artifacts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // 재시도 0: flaky 를 숨기지 않는다 (안정성은 docs/evidence/stability.md 에서 반복 실행으로 증명)
  retries: 0,
  workers: process.env.E2E_WORKERS ? Number(process.env.E2E_WORKERS) : 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    locale: 'ko-KR',
    // 일정 시각이 오프셋 없는 KST 문자열이라 브라우저 타임존에 따라 화면 게이트가 달라진다 -> 고정
    timezoneId: 'Asia/Seoul',
    trace: evidence === 'on' ? 'on' : 'retain-on-failure',
    screenshot: evidence === 'on' ? 'on' : 'only-on-failure',
    video: evidence === 'on' ? 'on' : 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: 'setup', testMatch: /setup\/global\.setup\.ts/ },

    // ---------------- P1 접수 중 ----------------
    { name: 'user-desktop', testMatch: /user\/.*\.spec\.ts/, dependencies: ['setup'], use: { ...desktop, baseURL: env.userUrl } },
    {
      name: 'admin-desktop',
      testMatch: /admin\/.*\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...desktop, baseURL: env.adminUrl, storageState: adminStorageState },
    },
    { name: 'api', testMatch: /api\/.*\.spec\.ts/, dependencies: ['setup'], use: { baseURL: env.beUrl } },
    { name: 'a11y', testMatch: /a11y\/.*\.spec\.ts/, dependencies: ['setup'], use: { ...desktop, baseURL: env.userUrl } },
    { name: 'resilience', testMatch: /resilience\/.*\.spec\.ts/, dependencies: ['setup'], use: { ...desktop, baseURL: env.userUrl } },
    // 모바일 기기 에뮬레이션 (UA 에 Mobile 포함 -> FE 가 모바일 3화면으로 전환)
    { name: 'user-mobile', testMatch: /mobile\/.*\.mobile\.ts/, dependencies: ['setup'], use: { ...devices['Pixel 7'], baseURL: env.userUrl } },
    // 데스크톱 UA + 좁은 화면 (모바일 전환 없이 레이아웃만 좁아지는 경우)
    {
      name: 'user-narrow',
      testMatch: /mobile\/.*\.narrow\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, baseURL: env.userUrl },
    },

    // ---------------- 단계 전환 ----------------
    { name: 'phase-first-setup', testMatch: /phase\/first\.setup\.ts/, dependencies: P1, use: { ...desktop, baseURL: env.userUrl } },
    {
      name: 'phase-first',
      testMatch: /phase\/first\.spec\.ts/,
      dependencies: ['phase-first-setup'],
      use: { ...desktop, baseURL: env.userUrl },
    },
    {
      name: 'phase-first-mobile',
      testMatch: /phase\/first\.mobile\.ts/,
      dependencies: ['phase-first-setup'],
      use: { ...devices['Pixel 7'], baseURL: env.userUrl },
    },
    {
      name: 'phase-edge',
      testMatch: /phase\/edge\.spec\.ts/,
      dependencies: ['phase-first', 'phase-first-mobile'],
      fullyParallel: false,
      use: { ...desktop, baseURL: env.userUrl },
    },
  ],
});
