/**
 * P3 1차 발표 기간의 모바일 (Pixel 7): LOGIN, MAIN, RESULT 화면 순서 (R-M-01~03)
 */
import fs from 'fs';
import { test, expect } from '../../support/fixtures';
import { phaseFile } from '../../support/env';

const data = () => JSON.parse(fs.readFileSync(phaseFile, 'utf8'));

test('[PM-01] 모바일 1차 합격자: 로그인하고 메인을 거쳐 결과 화면에서 합격 표시', async ({ page }) => {
  const acc = data().mobilePass;
  await page.goto('/');
  await page.getByPlaceholder('전화번호를 입력해주세요.').fill(acc.phoneNumber);
  await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(acc.password);
  await page.getByRole('button', { name: '로그인' }).tap();
  // MAIN: 1차 합격자 발표 안내 + 결과 확인하기
  await expect(page.getByText(/1차 합격자 발표/).first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('mobile-main.png') });
  await page.getByRole('button', { name: '결과 확인하기' }).tap();
  // RESULT
  await expect(page.getByText('합격을 축하합니다!')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('mobile-result.png') });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('[PM-02] 모바일 1차 불합격자: 결과 화면 불합격 표시', async ({ page }) => {
  const acc = data().mobileFail;
  await page.goto('/');
  await page.getByPlaceholder('전화번호를 입력해주세요.').fill(acc.phoneNumber);
  await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(acc.password);
  await page.getByRole('button', { name: '로그인' }).tap();
  await page.getByRole('button', { name: '결과 확인하기' }).tap();
  await expect(page.getByText('합격자 명단에 없습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '수험표 출력하기' })).toHaveCount(0);
});
