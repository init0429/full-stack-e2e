/**
 * 데스크톱 UA + 좁은 화면(390px). 모바일 전환은 UA 로만 판단하므로 이 경우 데스크톱 화면이 그대로 좁게 보인다.
 * 가로 넘침(px)을 화면별로 측정하고 스크린샷을 남긴다.
 * 측정 결과는 0px 이지만 화면은 가로 스크롤 없이 잘린다 (넘친 부분을 숨김) -> 수치로는 잡히지 않아 스크린샷으로 판단 (ISSUE-010).
 */
import { test, expect } from '../../support/fixtures';

const pages = ['/', '/notice', '/faq', '/fair', '/login', '/signup'];

test('[N-01] 좁은 화면(390px) 데스크톱 UA: 화면별 가로 넘침 측정', async ({ page }) => {
  const result: Record<string, number> = {};
  for (const path of pages) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    result[path] = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: test.info().outputPath(`narrow${path.replace(/\//g, '_') || '_root'}.png`), fullPage: false });
  }
  await test.info().attach('overflow.json', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
  for (const [path, px] of Object.entries(result)) test.info().annotations.push({ type: `overflow ${path}`, description: `${px}px` });
  // 반응형을 지원하지 않는다는 사실 자체를 기록하는 테스트: 측정이 끝까지 됐는지만 확인
  expect(Object.keys(result)).toHaveLength(pages.length);
});
