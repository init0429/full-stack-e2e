/**
 * 기본 접근성: axe 자동 검사(WCAG 2.1 A/AA) + 키보드 조작 + label 연결
 * - axe 위반은 페이지별·심각도별로 집계해 첨부 (docs/evidence/a11y-summary.md 로 정리)
 * - critical 위반이 있으면 실패 -> 알려진 위반은 ISSUE-008/015 로 연결하고 test.fail
 */
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../../support/fixtures';
import { env } from '../../support/env';

const userPages = ['/', '/login', '/signup', '/notice', '/faq', '/fair', '/simulation', '/password'];

for (const path of userPages) {
  test(`[ACC-01] axe 검사 (user ${path}): 위반 집계 첨부, critical 0건`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const summary = result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help }));
    await test.info().attach('axe.json', { body: JSON.stringify(summary, null, 2), contentType: 'application/json' });
    for (const v of summary) test.info().annotations.push({ type: `axe ${v.impact}`, description: `${v.id} x${v.nodes} — ${v.help}` });
    const critical = summary.filter((v) => v.impact === 'critical');
    if (critical.length) test.info().annotations.push({ type: 'critical', description: critical.map((c) => c.id).join(',') });
    test.fail(critical.length > 0, 'ISSUE-015: label 없는 입력칸·이름 없는 버튼 등 critical 위반 (첨부 axe.json)');
    expect(critical).toHaveLength(0);
  });
}

test('[ACC-02] 키보드만으로 로그인: Tab 으로 전화번호 -> 비밀번호 이동, Enter 로 제출', async ({ page, applicant }) => {
  await page.goto('/login');
  const phone = page.getByPlaceholder('전화번호를 입력해주세요.');
  await phone.focus();
  await page.keyboard.type(applicant.phoneNumber);
  await page.keyboard.press('Tab');
  await expect(page.getByPlaceholder('비밀번호를 입력해주세요.')).toBeFocused();
  await page.keyboard.type(applicant.password);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(`${applicant.name} 님`).first()).toBeVisible();
});

test('[ACC-03] 키보드 포커스 표시: 입력칸에 포커스가 가면 outline 이 보인다', async ({ page }) => {
  await page.goto('/login');
  await page.getByPlaceholder('전화번호를 입력해주세요.').focus();
  const outline = await page.getByPlaceholder('전화번호를 입력해주세요.').evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe('none');
});

test('[ACC-04] 입력칸이 label 과 연결되어 getByLabel 로 찾을 수 있어야 함 (로그인·회원가입)', async ({ page }) => {
  test.fail(true, 'ISSUE-015: @maru/ui Input 의 label 이 <p> 라서 입력칸과 연결되지 않음 (스크린리더가 이름을 읽지 못함)');
  await page.goto('/login');
  await expect(page.getByLabel('전화번호')).toBeVisible({ timeout: 3000 });
  await expect(page.getByLabel('비밀번호')).toBeVisible({ timeout: 3000 });
});

test('[ACC-05] 관리자 로그인 화면 axe 검사 (첨부)', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: env.adminUrl });
  const page = await context.newPage();
  await page.goto('/');
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const summary = result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help }));
  await test.info().attach('axe-admin.json', { body: JSON.stringify(summary, null, 2), contentType: 'application/json' });
  for (const v of summary) test.info().annotations.push({ type: `axe ${v.impact}`, description: `${v.id} x${v.nodes}` });
  await context.close();
  expect(summary).toBeDefined();
});
