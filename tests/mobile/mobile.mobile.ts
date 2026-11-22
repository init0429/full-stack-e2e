/**
 * 모바일 기기 (Pixel 7 에뮬레이션: 모바일 UA + 터치 + 412px) — P1 접수 중
 * R-M-01~03: 모바일은 URL 과 무관하게 LOGIN / MAIN / RESULT 3화면만 보여준다.
 * 1차 발표 이후의 모바일 로그인·결과 화면은 tests/phase/first.mobile.ts
 */
import { test, expect } from '../../support/fixtures';

for (const path of ['/', '/notice', '/form', '/signup', '/management']) {
  test(`[M-01] 모바일 직접 URL ${path} -> 로그인 화면 + "결과 확인만 가능" 안내`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText('이 사이트는 결과 확인만 가능합니다.')).toBeVisible();
    await expect(page.getByPlaceholder('전화번호를 입력해주세요.')).toBeVisible();
    await expect(page.getByText('원서 작성', { exact: true })).toHaveCount(0); // 데스크톱 메뉴 없음
  });
}

test('[M-02] 모바일 로그인: 1차 발표 전에는 로그인 막힘 ("아직 합격 발표일이 아닙니다!")', async ({ page, applicant }) => {
  await page.goto('/');
  await page.getByPlaceholder('전화번호를 입력해주세요.').fill(applicant.phoneNumber);
  await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(applicant.password);
  const posts: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/auth') && posts.push(r.url()));
  await page.getByRole('button', { name: '로그인' }).tap();
  await expect(page.getByText('아직 합격 발표일이 아닙니다!')).toBeVisible();
  expect(posts, '발표 전에는 로그인 요청 자체를 보내지 않음').toHaveLength(0);
});

test('[M-03] 모바일 화면에 가로 스크롤 없음', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByPlaceholder('전화번호를 입력해주세요.')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
