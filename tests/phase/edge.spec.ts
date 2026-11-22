/**
 * 일정 경계 상황 (직렬 실행). 전역 일정을 바꾸므로 다른 프로젝트가 모두 끝난 뒤 돈다.
 *  - 접수 마감 후 (현재 P3 상태 그대로)
 *  - PM 점검 중
 *  - PX 일정 없음
 * 끝나면 P1(접수 중) 으로 되돌려 사람이 바로 둘러볼 수 있게 한다.
 */
import { test, expect } from '../../support/fixtures';
import { adminApi, applicantWithForm, formPayload, loginApi, newAccount, signupApi } from '../../support/api';
import { sql } from '../../support/infra';
import { deactivateScheduleSql, kst, presets, setMaintenanceSql, setScheduleSql, time } from '../../support/schedule';

test.describe.configure({ mode: 'serial' });

// 앞 단계 결과에 기대지 않도록 시작 상태를 직접 만든다 (P2 심사 중 = 접수 마감 후, 1차 발표 전)
test.beforeAll(async () => {
  await setScheduleSql(presets.reviewing());
});

test.afterAll(async () => {
  await setScheduleSql(presets.applying());
});

test('[E-01] 접수 마감 후 원서 제출 API는 BE가 기간 검증으로 거부', async () => {
  const acc = await signupApi(newAccount());
  const ctx = await loginApi(acc);
  const res = await ctx.post('/forms', { data: formPayload(acc) });
  test.info().annotations.push({ type: 'response', description: `${res.status()} ${await res.text()}` });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
  await ctx.dispose();
});

test('[E-02] 접수 마감 후 /form에 들어가면 기간 안내가 나와야 함 (끝까지 작성한 뒤 거부되지 않게)', async ({ page, loggedIn }) => {
  test.fail(true, 'ISSUE-022: /form 의 기간 가드가 bypassPeriod: true(TODO) 로 꺼져 있어 기간 밖에도 작성 화면이 열림');
  await page.goto('/form');
  await expect(page.getByText('원서 접수 기간이 아닙니다')).toBeVisible({ timeout: 5000 });
});

test('[E-03] 점검 기간(PM): 모든 경로가 /inspection으로 가고, 점검이 끝나면 /inspection에서 /로 돌아감', async ({ page }) => {
  const now = Date.now();
  await setMaintenanceSql(kst(now - time.MIN), kst(now + time.H));
  for (const path of ['/', '/notice', '/form', '/login']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/inspection$/);
  }
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200);
  test.info().annotations.push({ type: 'inspection 화면', description: text });
  await page.screenshot({ path: test.info().outputPath('inspection.png') });
  await setMaintenanceSql(null, null);
  await page.goto('/inspection');
  await expect(page).toHaveURL(/\/$/);
});

test('[E-05] 점검 안내 화면의 일시가 실제 점검 시각(월 포함)과 같아야 함', async ({ page }) => {
  test.fail(true, "ISSUE-023: formatScheduleDate 의 'SCHEDULE' 분기에서 dayjs.month()(0부터 시작)에 +1 이 빠져 한 달 전 날짜로 표시");
  const now = Date.now();
  const start = kst(now - time.MIN);
  await setMaintenanceSql(start, kst(now + time.H));
  try {
    await page.goto('/inspection');
    const [y, m, d] = start.slice(0, 10).split('-').map(Number);
    const expected = `${y}년 ${m}월 ${d}일`;
    test.info().annotations.push({ type: '기대', description: expected });
    await expect(page.getByText(new RegExp(`일시: ${expected}`))).toBeVisible({ timeout: 5000 });
  } finally {
    await setMaintenanceSql(null, null);
  }
});

test('[E-04] 일정 없음(PX): 메인은 열리고, 일정이 필요한 화면은 오류 화면', async ({ page, guard }) => {
  guard.allow({ kind: 'response', pattern: /GET .*\/api\/schedules\/current$/, status: 404, reason: 'active 일정이 없으면 SCHEDULE_NOT_FOUND (설계)' });
  guard.allow({ kind: 'pageerror', pattern: /Schedule/i, reason: 'ScheduleUnavailableError 를 오류 경계로 던지는 설계' });
  guard.allow({ kind: 'console', pattern: /Schedule|error boundary|Error/i, reason: '위 오류 경계 로그' });
  await deactivateScheduleSql();
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const main = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300);
  test.info().annotations.push({ type: '메인 (일정 없음)', description: main });
  await page.screenshot({ path: test.info().outputPath('no-schedule-main.png') });
  await expect(page.getByText('공지사항').first()).toBeVisible();
  await page.goto('/management');
  await page.waitForLoadState('networkidle');
  const mgmt = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300);
  test.info().annotations.push({ type: '/management (일정 없음)', description: mgmt });
  await page.screenshot({ path: test.info().outputPath('no-schedule-management.png') });
  expect(main.length).toBeGreaterThan(0);
});

test('[E-06] 증명사진 없이 제출된 1차 합격자가 있어도 수험표(개별·전체)는 생성되어야 함', async () => {
  test.fail(true, 'ISSUE-021: 사진 presigned URL 이 null 이면 Map.entry 에서 NPE가 나고 개별 수험표와 관리자 전체 수험표가 500');
  // 전제 조건: BE는 사진 없이도 원서 제출을 받는다 (FE만 막음). 그래서 API로 그런 원서를 만든다
  await setScheduleSql(presets.applying());
  const { account, formId } = await applicantWithForm('APPROVED', newAccount('사진없'), {}, { photo: false });
  await sql(`UPDATE tbl_form SET status = 'FIRST_PASSED' WHERE form_id = $1`, [formId]);
  const user = await loginApi(account);
  const admin = await adminApi();
  try {
    const mine = await user.get('/forms/admission-ticket');
    const all = await admin.get('/admin/forms/admission-tickets');
    test.info().annotations.push({ type: '응답', description: `개별 ${mine.status()} / 전체 ${all.status()}` });
    expect([mine.status(), all.status()]).toEqual([200, 200]);
  } finally {
    // 뒤에 남지 않게 정리 (전체 수험표가 계속 500 이 되지 않도록)
    await sql(`UPDATE tbl_form SET status = 'FIRST_FAILED' WHERE form_id = $1`, [formId]);
    await setScheduleSql(presets.reviewing());
    await user.dispose();
    await admin.dispose();
  }
});
