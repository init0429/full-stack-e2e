/**
 * 화면 진입 / 직접 URL / 새로고침 / 뒤로·앞으로 / 존재하지 않는 경로 / 기간·로그인 가드
 * 화면: R-U-01 ~ R-U-21 (P1 접수 중 기준)
 */
import { test, expect } from '../../support/fixtures';

const publicPages: { path: string; heading: RegExp }[] = [
  { path: '/', heading: /2027학년도 신입생 모집/ },
  { path: '/notice', heading: /공지사항/ },
  { path: '/faq', heading: /자주 묻는 질문/ },
  { path: '/fair', heading: /입학전형 설명회 참가 신청/ },
  { path: '/simulation', heading: /성적 모의 계산/ },
  { path: '/tos', heading: /이용약관/ },
  { path: '/privacy', heading: /개인정보처리방침/ },
  { path: '/collection', heading: /개인정보 선택 항목 수집 및 이용에 대한 동의/ },
];

for (const { path, heading } of publicPages) {
  test(`[U-NAV-01] 비로그인 직접 URL 접근 + 새로고침: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText(heading).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(heading).first()).toBeVisible();
    // 헤더 내비게이션이 항상 보인다
    await expect(page.getByText('공지사항').first()).toBeVisible();
  });
}

const loginRequired = ['/form', '/management', '/result/first', '/result/final', '/enrollment', '/withdrawal'];
for (const path of loginRequired) {
  test(`[U-NAV-02] 비로그인 보호 화면 직접 접근 -> "로그인 필요" 모달 -> 로그인 화면: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText('로그인 필요').first()).toBeVisible();
    await page.getByRole('button', { name: '로그인 하러 가기' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
}

const outOfPeriod = [
  { path: '/result/first', title: '1차 합격 발표 기간이 아닙니다' },
  { path: '/result/final', title: '최종 합격 발표 기간이 아닙니다' },
  { path: '/enrollment', title: '입학 등록 기간이 아닙니다' },
];
for (const { path, title } of outOfPeriod) {
  test(`[U-NAV-03] 로그인 + 기간 밖 화면 -> 기간 안내 모달 -> 확인 시 메인: ${path}`, async ({ page, loggedIn }) => {
    await page.goto(path);
    await expect(page.getByText(title)).toBeVisible();
    await page.getByRole('button', { name: '확인', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
  });
}

test('[U-NAV-04] 로그인 + 접수 기간 안: /management 는 모달 없이 열리고 원서 상태 "제출전"', async ({ page, loggedIn }) => {
  await page.goto('/management');
  await expect(page.getByText('원서 관리').first()).toBeVisible();
  await expect(page.getByText('제출전')).toBeVisible();
  await expect(page.getByText(/기간이 아닙니다|로그인 필요/)).toHaveCount(0);
});

test('[U-NAV-05] 헤더 내비게이션 클릭 -> 뒤로 -> 앞으로 이동 시 화면이 URL 과 일치', async ({ page }) => {
  await page.goto('/');
  await page.getByText('공지사항').first().click();
  await expect(page).toHaveURL(/\/notice$/);
  await page.getByText('자주묻는질문').first().click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(page.getByText('자주 묻는 질문').first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/notice$/);
  await expect(page.getByText('공지사항').nth(1)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('2027학년도 신입생 모집')).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/\/notice$/);
});

test('[U-NAV-06] 존재하지 않는 경로 -> 404 화면, "이전 페이지로 돌아가기"', async ({ page, guard }) => {
  guard.allow({ kind: 'response', pattern: /GET .*\/does-not-exist$/, status: 404, reason: '일부러 없는 경로 접근' });
  await page.goto('/notice');
  const res = await page.goto('/does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.getByText('페이지를 찾을 수 없습니다')).toBeVisible();
  await page.getByText('이전 페이지로 돌아가기').click();
  await expect(page).toHaveURL(/\/notice$/);
});

test('[U-NAV-07] 점검 기간이 아닐 때 /inspection 직접 접근 -> 메인으로', async ({ page }) => {
  await page.goto('/inspection');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('2027학년도 신입생 모집')).toBeVisible();
});

test('[U-NAV-08] 존재하지 않는 공지 id 직접 접근 -> "없는 공지" 안내가 나와야 함', async ({ page, guard }) => {
  test.fail(true, 'ISSUE-012: 없는 공지 id 에서 빈 제목과 "NaN년 NaN월 NaN일" 이 표시됨');
  guard.allow({ kind: 'response', pattern: /GET .*\/api\/notices\/999999$/, status: 404, reason: '일부러 없는 공지 id' });
  await page.goto('/notice/999999');
  await expect(page.getByText('공지사항').nth(1)).toBeVisible();
  await expect(page.getByText(/NaN/)).toHaveCount(0, { timeout: 3000 });
});
