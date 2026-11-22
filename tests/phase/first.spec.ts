/**
 * P3 1차 발표 기간 (phase-first-setup 이 만든 지원자 3명 사용)
 *  pass    : APPROVED -> 스케줄러 선발 -> FIRST_PASSED
 *  fail    : FIRST_FAILED (전제 조건으로 지정)
 *  pending : FINAL_SUBMITTED (승인 안 됨 -> 선발 대상 아님)
 */
import fs from 'fs';
import { Browser } from '@playwright/test';
import { test, expect } from '../../support/fixtures';
import path from 'path';
import { formStatus } from '../../support/api';
import { env, phaseFile } from '../../support/env';

type Who = 'pass' | 'fail' | 'pending';
const data = () => JSON.parse(fs.readFileSync(phaseFile, 'utf8')) as Record<Who, { phoneNumber: string; password: string; name: string; formId: number }>;

/** phase-first-setup 이 저장한 세션으로 접속 (로그인 API 를 다시 부르지 않음) */
async function as(browser: Browser, who: Who, timezoneId = 'Asia/Seoul') {
  const ctx = await browser.newContext({
    baseURL: env.userUrl, timezoneId, locale: 'ko-KR', viewport: { width: 1440, height: 900 },
    storageState: path.join(env.authDir, `p3-${who}.json`),
  });
  return { ctx, page: await ctx.newPage() };
}

test('[P3-01] 1차 합격자: 메인 "1차 합격자 발표" -> 결과 확인 -> 합격 문구 -> 수험표 PDF 출력', async ({ browser, guard }) => {
  const { ctx, page } = await as(browser, 'pass');
  guard.watch(ctx);
  await page.goto('/');
  await expect(page.getByText('1차 합격자 발표').first()).toBeVisible();
  await page.getByRole('button', { name: '결과 확인하기' }).first().click();
  await expect(page).toHaveURL(/\/result\/first$/);
  await page.getByRole('button', { name: '결과 확인하기' }).click();
  await expect(page.getByText('합격을 축하합니다!')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '수험표 출력하기' }).click();
  const file = test.info().outputPath('admission-ticket.pdf');
  await (await download).saveAs(file);
  expect(fs.readFileSync(file).subarray(0, 4).toString()).toBe('%PDF');
  await page.screenshot({ path: test.info().outputPath('first-pass.png') });
  await ctx.close();
});

test('[P3-02] 1차 불합격자: "합격자 명단에 없습니다", 수험표 출력 버튼 없음', async ({ browser, guard }) => {
  const { ctx, page } = await as(browser, 'fail');
  guard.watch(ctx);
  await page.goto('/result/first');
  await page.getByRole('button', { name: '결과 확인하기' }).click();
  await expect(page.getByText('합격자 명단에 없습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '수험표 출력하기' })).toHaveCount(0);
  await page.goto('/management');
  await expect(page.getByText('1차 불합격').first()).toBeVisible();
  await ctx.close();
});

test('[P3-03] 원서 관리 화면 상태 표시: 합격자 "1차 합격"', async ({ browser, guard }) => {
  const { ctx, page } = await as(browser, 'pass');
  guard.watch(ctx);
  await page.goto('/management');
  await expect(page.getByText('1차 합격하셨습니다.')).toBeVisible();
  await ctx.close();
});

test('[P3-04] 승인되지 않은 원서: 결과 화면과 원서 관리 화면의 안내가 일치해야 함', async ({ browser, guard }) => {
  test.fail(true, 'ISSUE-020: 선발 대상에서 빠진 원서(FINAL_SUBMITTED) 가 결과 화면에서는 "합격자 명단에 없습니다", 원서 관리에서는 "승인을 기다려주세요" 로 표시됨');
  const { ctx, page } = await as(browser, 'pending');
  guard.watch(ctx);
  expect(await formStatus(data().pending.formId)).toBe('FINAL_SUBMITTED'); // 선발 후에도 상태 그대로
  const seen = (text: string) => page.getByText(text).waitFor({ timeout: 8000 }).then(() => true, () => false);
  await page.goto('/management');
  const managementSaysWaiting = await seen('담당 선생님의 원서 승인을 기다려주세요.');
  await page.goto('/result/first');
  await page.getByRole('button', { name: '결과 확인하기' }).click();
  const resultSaysFailed = await seen('합격자 명단에 없습니다.');
  test.info().annotations.push({ type: '관찰', description: `원서관리=승인대기:${managementSaysWaiting}, 결과=불합격:${resultSaysFailed}` });
  await ctx.close();
  expect(managementSaysWaiting && resultSaysFailed).toBeFalsy();
});

test('[P3-05] 1차 결과가 나온 지원자가 /form 진입 -> 작성 화면이 아니라 제출 완료/결과 안내', async ({ browser, guard }) => {
  test.fail(true, 'ISSUE-019: FormStatusManager 가 FIRST_* 이후 상태를 매핑하지 않아 빈 원서 작성 1단계가 다시 열림');
  const { ctx, page } = await as(browser, 'pass');
  guard.watch(ctx);
  guard.allow({ kind: 'response', pattern: /GET .*\/api\/form\/draft$/, status: 404, reason: '초안 없음' });
  await page.goto('/form');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('form-after-result.png') });
  await expect(page.getByText('지원자 정보')).toHaveCount(0);
  await ctx.close();
});

test('[P3-06] 관리자 원서 상세에 1차 결과(합격/불합격) 반영', async ({ browser }) => {
  const { adminStorageState } = await import('../../support/env');
  const ctx = await browser.newContext({ baseURL: env.adminUrl, storageState: adminStorageState });
  const page = await ctx.newPage();
  const d = data();
  for (const [who, label] of [['pass', '합격'], ['fail', '불합격']] as const) {
    await page.goto(`/form/${d[who].formId}`);
    await expect(page.getByText(d[who].name).first()).toBeVisible();
    await expect(page.locator('body')).toContainText(new RegExp(`1차 결과\\s*${label}`));
  }
  await ctx.close();
});

test('[P3-07] 브라우저 시간대가 KST 가 아니면(LA) 1차 결과 화면이 "기간이 아닙니다" 로 막힘', async ({ browser, guard }) => {
  test.fail(true, 'ISSUE-018: 일정 시각에 오프셋이 없고 FE 가 브라우저 시간대의 현재 시각과 비교 -> KST 가 아닌 PC 에서 기간 판정이 어긋남');
  const kst = await as(browser, 'pass', 'Asia/Seoul');
  const la = await as(browser, 'pass', 'America/Los_Angeles');
  guard.watch(kst.ctx);
  guard.watch(la.ctx);
  await kst.page.goto('/result/first');
  await expect(kst.page.getByRole('button', { name: '결과 확인하기' })).toBeVisible();
  await expect(kst.page.getByText('1차 합격 발표 기간이 아닙니다')).toHaveCount(0);
  await la.page.goto('/result/first');
  const blocked = await la.page.getByText('1차 합격 발표 기간이 아닙니다').waitFor({ timeout: 5000 }).then(() => true, () => false);
  await la.page.screenshot({ path: test.info().outputPath('la-timezone.png') });
  test.info().annotations.push({ type: 'LA(UTC-8) 에서 기간 모달', description: String(blocked) });
  await kst.ctx.close();
  await la.ctx.close();
  expect(blocked).toBeFalsy();
});
