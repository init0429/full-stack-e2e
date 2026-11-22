/**
 * 예외 상황: 느린 응답 / 서버 오류 / 네트워크 끊김 / 중복 클릭 / 외부 의존성 장애 / 세션 만료 / 타임존
 * page.route 로 "브라우저가 받는 응답" 만 바꾼다 (BE 자체는 그대로).
 */
import path from 'path';
import { Route } from '@playwright/test';
import { test, expect } from '../../support/fixtures';
import { adminApi, loginBrowser } from '../../support/api';
import { adminStorageState, env } from '../../support/env';
import { fakePostcode } from '../../support/postcode';

const delayed = (ms: number) => async (route: Route) => {
  await new Promise((r) => setTimeout(r, ms));
  await route.continue().catch(() => {});
};

test.describe('로딩 / 실패 상태', () => {
  test('[R-01] 공지 목록 3초 지연: 로딩 중 표시 후 목록이 나타난다', async ({ page }) => {
    const admin = await adminApi();
    const title = `지연 테스트 ${Date.now()}`;
    await admin.post('/admin/notices', { data: { title, content: '본문', fileNameList: [] } });
    await admin.dispose();
    await page.route('**/api/notices', delayed(3000));
    await page.goto('/notice');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: test.info().outputPath('loading.png') });
    const duringLoading = await page.getByText(title).count();
    expect(duringLoading).toBe(0);
    await expect(page.getByText(title)).toBeVisible({ timeout: 10_000 });
    test.info().annotations.push({ type: '관찰', description: '지연 중에는 빈 목록만 보이고 로딩 표시가 없음 (ISSUE-016, loading.png)' });
  });

  test('[R-02] 공지 목록 API 500: 사용자에게 오류가 안내되어야 함 (빈 목록과 구분)', async ({ page, guard }) => {
    test.fail(true, 'ISSUE-016: 조회 실패가 "공지 0건" 과 똑같이 보임 (오류 문구·재시도 없음)');
    guard.allow({ kind: 'response', pattern: /GET .*\/api\/notices$/, status: 500, reason: 'page.route 로 일부러 500' });
    guard.allow({ kind: 'console', pattern: /status of 500/, reason: '위와 같은 500 의 Chromium 로그' });
    await page.route('**/api/notices', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"code":"INTERNAL_SERVER_ERROR","message":"서버 오류"}' }));
    await page.goto('/notice');
    await expect(page.getByText(/오류|실패|다시 시도/)).toBeVisible({ timeout: 5000 });
  });

  test('[R-03] 로그인 중 네트워크 끊김 -> 오류 토스트, 화면 유지', async ({ page, context, applicant, guard }) => {
    guard.allow({ kind: 'requestfailed', pattern: /POST .*\/api\/auth net::ERR_INTERNET_DISCONNECTED/, reason: 'setOffline 으로 일부러 끊음' });
    await page.goto('/login');
    await page.getByPlaceholder('전화번호를 입력해주세요.').fill(applicant.phoneNumber);
    await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(applicant.password);
    await context.setOffline(true);
    let posted = 0;
    page.on('requestfailed', (r) => r.url().endsWith('/api/auth') && posted++);
    await page.getByRole('button', { name: '로그인' }).click();
    const toast = await page.getByText(/다시 확인|네트워크|오류|실패/).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
    test.info().annotations.push({ type: '오프라인 로그인', description: `실패한 요청 ${posted}건, 안내 문구 ${toast ? '있음' : '없음(20초)'}` });
    await page.screenshot({ path: test.info().outputPath('offline-login.png') });
    await context.setOffline(false);
    test.fail(!toast, 'ISSUE-016: 네트워크가 끊긴 상태로 로그인하면 아무 안내가 없음');
    expect(toast).toBeTruthy();
    await expect(page).toHaveURL(/\/login$/);
    test.info().annotations.push({ type: '관찰', description: '네트워크 오류도 "전화번호나 비밀번호를 다시 확인" 으로 안내됨 (원인 구분 없음, ISSUE-016)' });
  });
});

test.describe('중복 클릭 / 느린 응답 중 재클릭', () => {
  test('[R-04] 느린 로그인 응답 중 버튼 3번 클릭 -> POST /auth 요청 수 기록 (rate limit 소모)', async ({ page, applicant }) => {
    await page.goto('/login');
    await page.getByPlaceholder('전화번호를 입력해주세요.').fill(applicant.phoneNumber);
    await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(applicant.password);
    let posts = 0;
    page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/auth') && posts++);
    await page.route('**/api/auth', delayed(1500));
    const btn = page.getByRole('button', { name: '로그인' });
    await btn.click();
    await btn.click({ timeout: 2000 }).catch(() => {});
    await btn.click({ timeout: 2000 }).catch(() => {});
    await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
    test.info().annotations.push({ type: 'POST /auth 횟수', description: String(posts) });
    // 로그인 버튼에 처리 중 비활성화가 없어 클릭 수만큼 요청이 나간다 -> 정상 사용자도 rate limit(10회) 을 빨리 소모
    test.fail(posts > 1, 'ISSUE-017: 로그인 처리 중 버튼이 비활성화되지 않아 중복 요청 발생');
    expect(posts).toBe(1);
  });

  test('[R-05] 엑셀 내보내기: 데이터를 받기 전에 "내보내기" 를 누르면 아무 반응 없음', async ({ browser }) => {
    test.fail(true, 'ISSUE-014: 미리 받아 둔 데이터가 없으면 클릭을 조용히 무시 (로딩 표시·대기 없음)');
    const context = await browser.newContext({ baseURL: env.adminUrl, storageState: adminStorageState });
    try {
      const page = await context.newPage();
      await page.route('**/api/admin/forms/xlsx/result', delayed(4000));
      await page.goto('/form');
      await page.getByText('추가 기능').click();
      await page.getByText(/엑셀/).first().click();
      await page.getByText('전체 내보내기').click();
      const download = page.waitForEvent('download', { timeout: 12_000 });
      await page.getByRole('button', { name: '내보내기', exact: true }).click(); // 사용자는 바로 누른다
      await download; // 기대: 데이터가 준비되면 내려받기 (또는 로딩 표시)
    } finally {
      await context.close(); // 실패해도 컨텍스트를 남기지 않는다 (직렬 실행에서 다음 테스트에 영향 방지)
    }
  });
});

test.describe('외부 의존성 장애', () => {
  test('[R-06] 증명사진 S3 업로드 실패 -> 사용자에게 실패가 안내되어야 함', async ({ page, loggedIn, guard }) => {
    test.fail(true, 'ISSUE-003: presigned PUT 실패를 무시하고 업로드된 것처럼 미리보기를 보여줌');
    guard.allow({ kind: 'requestfailed', pattern: /PUT .*identification-picture/, reason: 'page.route 로 S3 업로드를 일부러 끊음' });
    await page.route('**/identification-picture/**', (r) => (r.request().method() === 'PUT' ? r.abort() : r.continue()));
    await page.goto('/form');
    await page.locator('input[type=file]').setInputFiles(path.resolve(__dirname, '../../support/files/photo.png'));
    await expect(page.getByText(/업로드.*실패|다시 시도|실패/)).toBeVisible({ timeout: 5000 });
  });

  test('[R-07] Daum 우편번호 스크립트 차단 -> 주소 검색 불가 (원서 2단계 진행 불가) 기록', async ({ page, loggedIn, guard }) => {
    guard.allow({ kind: 'requestfailed', pattern: /postcode\.v2\.js/, reason: '외부 CDN 장애 재현' });
    guard.allow({ kind: 'pageerror', pattern: /./, reason: '스크립트 로드 실패로 react-daum-postcode 가 던지는 오류 기록용' });
    guard.allow({ kind: 'console', pattern: /./, reason: '위와 같음' });
    await page.route('**/postcode.v2.js', (r) => r.abort());
    await page.goto('/form');
    // 사진 업로드(S3 PUT)가 끝나기 전에 "다음" 을 누르면 1단계에 머문다 -> 업로드 완료를 기다린다
    const uploaded = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('/identification-picture/'));
    await page.locator('input[type=file]').setInputFiles(path.resolve(__dirname, '../../support/files/photo.png'));
    expect((await uploaded).status()).toBe(200);
    await page.getByPlaceholder('예) 20061103').fill('20110315');
    await page.getByText('남자', { exact: true }).click();
    await page.getByRole('button', { name: '다음', exact: true }).click();
    await page.getByRole('button', { name: '검색' }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: test.info().outputPath('postcode-blocked.png') });
    await expect(page.getByRole('button', { name: 'E2E 주소 선택' })).toHaveCount(0);
    test.info().annotations.push({ type: '관찰', description: `pageerror ${guard.observed.pageErrors.length}건, 주소 입력칸은 직접 입력 불가(readOnly)` });
  });

  test('[R-08] 실제 Daum 우편번호 스크립트가 로드되고 window.daum.Postcode 가 생긴다 (외부 CDN 확인)', async ({ page, loggedIn }) => {
    await page.goto('/form');
    // 사진 업로드(S3 PUT)가 끝나기 전에 "다음" 을 누르면 1단계에 머문다 -> 업로드 완료를 기다린다
    const uploaded = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('/identification-picture/'));
    await page.locator('input[type=file]').setInputFiles(path.resolve(__dirname, '../../support/files/photo.png'));
    expect((await uploaded).status()).toBe(200);
    await page.getByPlaceholder('예) 20061103').fill('20110315');
    await page.getByText('남자', { exact: true }).click();
    await page.getByRole('button', { name: '다음', exact: true }).click();
    const script = page.waitForResponse((r) => r.url().includes('postcode'));
    await page.getByRole('button', { name: '검색' }).click();
    const res = await script;
    test.info().annotations.push({ type: 'postcode script', description: `${res.status()} ${res.url()}` });
    expect(res.status()).toBe(200);
    await expect.poll(() => page.evaluate(() => typeof (window as any).daum?.Postcode)).toBe('function');
  });
});

test.describe('세션', () => {
  test('[R-09] accessToken 만 사라짐(만료) -> refreshToken 으로 자동 재발급, 로그인 유지', async ({ page, context, loggedIn, guard }) => {
    guard.allow({ kind: 'response', pattern: /GET .*\/api\/(users|forms\/status)$/, status: 401, reason: '토큰 만료 -> 첫 요청 401 -> 인터셉터가 PATCH /auth 로 재발급 후 재시도 (설계된 흐름)' });
    await page.goto('/');
    await expect(page.getByText(`${loggedIn.name} 님`).first()).toBeVisible();
    const cookies = (await context.cookies()).filter((c) => c.name !== 'accessToken');
    await context.clearCookies();
    await context.addCookies(cookies);
    const refresh = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().endsWith('/api/auth'));
    await page.goto('/management');
    expect((await refresh).ok()).toBeTruthy();
    await expect(page.getByText('원서 관리').first()).toBeVisible();
    await expect(page.getByText('로그인 필요')).toHaveCount(0);
  });

  test('[R-10] 다른 탭에서 로그아웃 -> 기존 탭에서 보호 화면 이동 시 로그인 필요', async ({ page, context, loggedIn }) => {
    await page.goto('/');
    const other = await context.newPage();
    await other.goto('/');
    await other.getByText(`${loggedIn.name} 님`).first().click();
    await other.getByText('로그아웃').click();
    await expect(other.getByRole('button', { name: '로그인' })).toBeVisible();
    await page.goto('/management');
    await expect(page.getByText('로그인 필요').first()).toBeVisible();
  });
});

test('[R-12] 비로그인 원서 작성 화면에서 로그인 후 돌아오면 작성 화면이 열린다', async ({ page, applicant }) => {
  await page.goto('/form');
  await page.getByRole('button', { name: '로그인 하러 가기' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await loginBrowser(page.context(), applicant);
  await page.goto('/form');
  await expect(page.getByText('지원자 정보').first()).toBeVisible();
});
