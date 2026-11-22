/**
 * 모든 테스트 전에 1번 실행한다. 스택 대기, 리셋, 시드(P1 일정 + ADMIN), ADMIN 로그인 세션 저장 순서.
 * `npm run e2e:reset` 은 이 파일만 실행한다.
 */
import fs from 'fs';
import { test as setup, expect } from '@playwright/test';
import { adminStorageState, env } from '../../support/env';
import { clearSms, redis, setSmsFailure, sql, truncateAll } from '../../support/infra';
import { createAdmin } from '../../support/api';
import { presets, setScheduleSql } from '../../support/schedule';

setup.describe.configure({ mode: 'serial' });

setup('스택 준비 대기 (BE health, user/admin 200, SMS mock)', async ({ request }) => {
  setup.setTimeout(180_000);
  const targets = [
    `${env.beUrl}/actuator/health`,
    `${env.userUrl}/`,
    `${env.adminUrl}/`,
    `${env.smsUrl}/health`,
  ];
  for (const url of targets) {
    await expect
      .poll(async () => (await request.get(url).catch(() => null))?.status() ?? 0, {
        message: `${url} 가 200 을 돌려주지 않습니다. npm run e2e:up 으로 스택을 띄웠는지 확인하세요.`,
        timeout: 170_000,
        intervals: [1000],
      })
      .toBe(200);
  }
});

setup('리셋 + 시드', async () => {
  if (env.skipReset) {
    setup.info().annotations.push({ type: 'skip-reset', description: 'E2E_SKIP_RESET=1: 기존 데이터 유지' });
  } else {
    await truncateAll(); // Postgres: 스키마 유지, 데이터·시퀀스 초기화
    await redis('FLUSHALL'); // 인증번호, rate limit 카운터, 원서 초안, 토큰
    await clearSms();
    await setSmsFailure(false);
  }
  // 기본 단계: P1 원서 접수 중
  await setScheduleSql(presets.applying());

  const admins = await sql(`SELECT 1 FROM tbl_user WHERE authority = 'ADMIN'`);
  if (admins.length === 0) await createAdmin(env.admin);

  const counts = await sql<{ users: string; forms: string; schedules: string }>(
    `SELECT (SELECT count(*) FROM tbl_user) users, (SELECT count(*) FROM tbl_form) forms,
            (SELECT count(*) FROM tbl_admission_schedule WHERE active) schedules`,
  );
  setup.info().annotations.push({ type: 'seed', description: JSON.stringify(counts[0]) });
  expect(Number(counts[0].schedules)).toBe(1);
});

setup('[A-AUTH-01][R-A-01] 관리자 화면 로그인 -> 세션 저장', async ({ page }) => {
  await page.goto(env.adminUrl + '/');
  await page.getByPlaceholder('전화번호를 입력해주세요.').fill(env.admin.phoneNumber);
  await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(env.admin.password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/form$/);
  fs.mkdirSync(env.authDir, { recursive: true });
  await page.context().storageState({ path: adminStorageState });
});
