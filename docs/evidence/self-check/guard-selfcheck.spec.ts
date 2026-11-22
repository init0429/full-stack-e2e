// 감시 fixture 자체 검증용 테스트 (docs/evidence/self-check/README.md 1장). 평소 스위트에는 들어가지 않는다.
// 다시 돌려 보려면 E2E 레포 루트에서:
//   cp docs/evidence/self-check/guard-selfcheck.spec.ts tests/user/zz-guard-selfcheck.spec.ts
//   npx playwright test tests/user/zz-guard-selfcheck.spec.ts --project=user-desktop
//   rm tests/user/zz-guard-selfcheck.spec.ts
// 기대 결과: SELF-01, SELF-02 실패 / SELF-03, SELF-04 통과 (import 경로는 tests/user/ 에 복사한 기준)
import { test } from '../../support/fixtures';
import { env } from '../../support/env';

test('[SELF-01] 일부러 console.error를 남기면 실패해야 함', async ({ page, guard }) => {
  await page.goto('/');
  await page.evaluate(() => console.error('E2E self-check: intentional console error'));
});

test('[SELF-02] 일부러 404 요청을 보내면 실패해야 함', async ({ page, guard }) => {
  await page.goto('/');
  await page.evaluate((u) => fetch(`${u}/api/e2e-selfcheck-not-found`).catch(() => {}), env.userUrl);
  await page.waitForTimeout(500);
});

test('[SELF-03] 같은 404를 guard.allow로 허용하면 통과해야 함', async ({ page, guard }) => {
  guard.allow({ kind: 'response', pattern: /e2e-selfcheck-not-found/, status: 404, reason: 'self-check' });
  guard.allow({ kind: 'console', pattern: /Failed to load resource/, reason: 'self-check' });
  await page.goto('/');
  await page.evaluate((u) => fetch(`${u}/api/e2e-selfcheck-not-found`).catch(() => {}), env.userUrl);
  await page.waitForTimeout(500);
});

test('[SELF-04] 오류 없이 메인에 들어가면 통과해야 함', async ({ page, guard }) => {
  await page.goto('/');
});
