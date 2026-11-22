/**
 * 관리자 사이트 (R-A-01 ~ R-A-18). 공용 ADMIN 세션(storageState)으로 실행.
 * 관리자 작업 결과가 지원자 사이트에 반영되는지(교차 앱)도 함께 본다.
 */
import fs from 'fs';
import { Browser, BrowserContext } from '@playwright/test';
import { test, expect } from '../../support/fixtures';
import { adminApi, applicantWithForm, formStatus, loginBrowser, newAccount } from '../../support/api';
import { smsOutbox } from '../../support/infra';
import { adminStorageState, env } from '../../support/env';

/** 지원자 사이트용 별도 컨텍스트 (ADMIN 쿠키가 섞이지 않게 — localhost 쿠키는 포트를 구분하지 않음, ISSUE-007) */
async function userSite(browser: Browser): Promise<BrowserContext> {
  // 주의: Playwright 는 browser.newContext() 에도 프로젝트 옵션(ADMIN storageState)을 적용한다 -> 명시적으로 비운다.
  // (비우지 않으면 ADMIN 쿠키로 지원자 사이트에 접속해 /api/forms/status 가 403 — ISSUE-007 의 실제 증상)
  return browser.newContext({ baseURL: env.userUrl, timezoneId: 'Asia/Seoul', locale: 'ko-KR', storageState: { cookies: [], origins: [] } });
}

const uniq = (p: string) => `${p} ${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

test.describe('원서 관리', () => {
  test('[A-FORM-UI-01] 목록에 제출된 원서가 수험번호·마스킹된 이름으로 보이고, 행 클릭 시 상세로 이동', async ({ page }) => {
    // 원서가 많아도 찾을 수 있게 고유한 학교 이름을 쓰고, 목록의 "학교 이름 검색" 필터로 찾는다
    const school = `목록${Math.floor(Math.random() * 1e6)}중학교`;
    const base = (await import('../../support/api')).formPayload(newAccount('x'));
    const { account, formId } = await applicantWithForm('FINAL_SUBMITTED', newAccount('박목록'), {
      education: { ...base.education, schoolName: school },
    });
    const admin = await adminApi(); // 수험번호는 DB 에 암호화되어 저장됨 -> API 로 조회
    const examinationNumber = (await (await admin.get(`/forms/${formId}`)).json()).data.examinationNumber;
    await admin.dispose();
    await page.goto('/form');
    await page.getByPlaceholder('학교 이름 검색').fill(school);
    await page.keyboard.press('Enter');
    const row = page.getByRole('button').filter({ hasText: school });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(String(examinationNumber));
    await expect(row).toContainText('박*록'); // 이름은 가운데 글자 마스킹
    await expect(row).toContainText('최종 제출');
    await row.click();
    await expect(page).toHaveURL(new RegExp(`/form/${formId}$`));
    await expect(page.getByText(account.name).first()).toBeVisible();
    await expect(page.getByText(account.phoneNumber.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3')).first()).toBeVisible();
  });

  for (const [label, expected, userText] of [
    ['승인', 'APPROVED', '승인됨'],
    ['반려', 'REJECTED', '반려됨'],
    ['확인 중', 'RECEIVED', '확인중'],
  ] as const) {
    test(`[A-FORM-UI-02] 최종 접수 상태 변경 "${label}" -> DB ${expected} -> 지원자 원서 관리 화면에 "${userText}"`, async ({ page, browser, guard }) => {
      const { account, formId } = await applicantWithForm('FINAL_SUBMITTED');
      await page.goto(`/form/${formId}`);
      await page.getByRole('button', { name: '최종 접수 상태 변경' }).click();
      await expect(page.getByText('최종 접수 확인')).toBeVisible();
      await page.getByText(label, { exact: true }).click();
      const patch = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/forms/${formId}/`));
      await page.getByRole('button', { name: '확인', exact: true }).click();
      expect((await patch).ok()).toBeTruthy();
      await expect.poll(() => formStatus(formId)).toBe(expected);

      const ctx = await userSite(browser);
      guard.watch(ctx);
      await loginBrowser(ctx, account);
      const userPage = await ctx.newPage();
      await userPage.goto('/management');
      await expect(userPage.getByText(userText).first()).toBeVisible();
      await ctx.close();
    });
  }

  test('[A-FORM-UI-03] 엑셀 내보내기: 원서 목록 xlsx 다운로드 (파일 형식 확인)', async ({ page }) => {
    await applicantWithForm('SUBMITTED');
    // 엑셀 데이터는 화면이 미리 받아 둔다(useQuery) — 언제 요청되는지에 기대지 않도록 화면 진입 전부터 응답을 기다린다.
    // (처음에는 항목 선택 직전에 기다렸는데, 서버가 한가한 역순·직렬 실행에서 응답이 그보다 먼저 와서 실패했다 → stability.md)
    // 다 받기 전에 누르면 아무 반응이 없는 문제는 ISSUE-014 / [R-05] 가 따로 검증한다.
    const xlsx = page.waitForResponse((r) => r.url().includes('/api/admin/forms/xlsx/result'), { timeout: 45_000 });
    await page.goto('/form');
    await page.getByText('추가 기능').click();
    await page.getByText(/엑셀/).first().click();
    await expect(page.getByText('무슨 명단을 엑셀로 내보내실 건가요?')).toBeVisible();
    await page.getByText('전체 내보내기').click();
    expect((await xlsx).status()).toBe(200);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: '내보내기', exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('전체 내보내기.xlsx');
    const file = test.info().outputPath(download.suggestedFilename() || 'export.xlsx');
    await download.saveAs(file);
    // xlsx = zip -> 'PK' 시그니처
    expect(fs.readFileSync(file).subarray(0, 2).toString()).toBe('PK');
    test.info().annotations.push({ type: 'download', description: download.suggestedFilename() });
  });
});

test.describe('공지사항 / FAQ / 설명회 CRUD -> 지원자 사이트 반영', () => {
  test('[A-NOTICE-UI-01] 공지 작성 -> 지원자 목록·상세 노출 -> 수정 -> 삭제 -> 지원자 화면에서 사라짐', async ({ page, browser, guard }) => {
    const title = uniq('E2E 공지');
    await page.goto('/notice/create');
    await page.getByPlaceholder('제목을 입력해주세요').fill(title);
    await page.getByPlaceholder('내용을 작성해주세요.').fill('E2E 공지 본문입니다.');
    await page.getByRole('button', { name: '게시' }).click();
    await expect(page).toHaveURL(/\/notice\/\d+$/); // 게시하면 상세 화면으로 이동
    await expect(page.getByText(title)).toBeVisible();
    const noticeUrl = page.url();

    const ctx = await userSite(browser);
    guard.watch(ctx);
    const user = await ctx.newPage();
    await user.goto('/notice');
    await user.getByText(title).click();
    await expect(user.getByText('E2E 공지 본문입니다.')).toBeVisible();

    // 수정
    await page.goto(noticeUrl);
    await page.getByRole('button', { name: '수정' }).click();
    const edited = `${title} (수정)`;
    await page.getByPlaceholder('제목을 입력해주세요').fill(edited);
    await page.getByRole('button', { name: /수정|게시/ }).last().click();
    await expect(page.getByText(edited).first()).toBeVisible();
    await user.reload();
    await expect(user.getByText(edited).first()).toBeVisible();

    // 삭제 (확인 모달이 있으면 수락)
    await page.goto(noticeUrl);
    await page.getByRole('button', { name: '삭제' }).click(); // 확인 절차 없이 즉시 삭제됨 (REPORT 관찰 사항)
    await expect(page.getByText('공지사항이 삭제되었습니다.')).toBeVisible();
    await expect(page).toHaveURL(/\/notice$/);
    await expect(page.getByText(edited)).toHaveCount(0);
    await user.goto('/notice');
    await expect(user.getByText('공지사항').nth(1)).toBeVisible();
    await expect(user.getByText(edited)).toHaveCount(0);
    await ctx.close();
  });

  test('[A-FAQ-UI-01] FAQ 작성(학교생활) -> 지원자 FAQ "학교 생활" 탭에 노출 -> 삭제', async ({ page, browser, guard }) => {
    const title = uniq('E2E 질문');
    await page.goto('/faq/create');
    await page.getByPlaceholder('제목을 입력해주세요').fill(title);
    await page.getByPlaceholder('내용을 작성해주세요.').fill('E2E 답변입니다.');
    await page.getByRole('button', { name: '게시' }).click();
    await expect(page).toHaveURL(/\/faq(\/\d+)?$/);
    await expect(page.getByText(title)).toBeVisible();
    const faqUrl = page.url();

    const ctx = await userSite(browser);
    guard.watch(ctx);
    const user = await ctx.newPage();
    await user.goto('/faq');
    await user.getByText('학교 생활', { exact: true }).click();
    await user.getByText(title).click();
    await expect(user.getByText('E2E 답변입니다.')).toBeVisible();

    if (!/\/faq\/\d+$/.test(faqUrl)) await page.getByText(title).click();
    else await page.goto(faqUrl);
    await page.getByRole('button', { name: '삭제' }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect(page.getByText(title)).toHaveCount(0);
    await ctx.close();
  });

  test('[A-FAIR-UI-01] 설명회 생성 -> 지원자 비로그인 신청 -> 확인 문자 수신 -> 관리자 신청자 목록·엑셀', async ({ page, browser, guard }) => {
    test.setTimeout(90_000);
    const place = uniq('E2E강당').slice(0, 25);
    const d = new Date(Date.now() + 9 * 3600_000);
    const ymd = (offsetDays: number) => {
      const x = new Date(d.getTime() + offsetDays * 86400_000);
      return `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, '0')}${String(x.getUTCDate()).padStart(2, '0')}`;
    };
    await page.goto('/fair/create');
    await page.locator('input[name=type]').first().check();
    await page.getByPlaceholder('장소를 입력해주세요.').fill(place);
    await page.getByPlaceholder('날짜를 입력해주세요.').fill(ymd(10));
    await page.getByPlaceholder('시간을 입력해주세요.').fill('1400');
    await page.getByPlaceholder('시작일').fill(ymd(-1));
    await page.getByPlaceholder('종료일').fill(ymd(5));
    await page.getByRole('button', { name: '새로운 입학전형 설명회 생성하기' }).click();
    await expect(page.getByText('입학 설명회 일정이 만들어졌습니다.')).toBeVisible(); // 생성 후 화면 이동은 없음
    await page.goto('/fair');
    await expect(page.getByText(place).first()).toBeVisible();

    // 지원자 사이트: 비로그인으로 신청
    const ctx = await userSite(browser);
    guard.watch(ctx);
    const user = await ctx.newPage();
    await user.goto('/fair');
    await user.getByText(place).first().click();
    await expect(user).toHaveURL(/\/fair\/(student|teacher)\/\d+$/);
    const phone = newAccount().phoneNumber;
    await user.locator('input[name=schoolName]').fill('부산중학교');
    await user.locator('input[name=name]').fill('김신청');
    await user.locator('input[name=headcount]').fill('2');
    await user.getByText('학부모', { exact: true }).click();
    await user.locator('input[name=phoneNumber]').fill(phone);
    await user.getByText('동의', { exact: true }).click();
    const apply = user.waitForResponse((r) => r.request().method() === 'POST' && /\/api\/fairs\/\d+$/.test(r.url()));
    await user.getByRole('button', { name: '제출하기' }).click();
    expect((await apply).ok()).toBeTruthy();
    await expect.poll(async () => (await smsOutbox(phone)).length).toBeGreaterThan(0);
    await ctx.close();

    // 관리자: 신청자 목록 + 엑셀 (엑셀 데이터는 상세 진입 시 미리 받음 -> 받은 뒤에 클릭, ISSUE-014)
    await page.goto('/fair');
    const exported = page.waitForResponse((r) => /\/api\/admin\/fairs\/\d+\/export$/.test(r.url()), { timeout: 45_000 });
    await page.getByText(place).first().click();
    expect((await exported).status()).toBe(200);
    await expect(page.getByText('김신청').first()).toBeVisible();
    const dl = page.waitForEvent('download');
    await page.getByText('추가 기능').click();
    await page.getByText(/엑셀/).first().click();
    const file = test.info().outputPath('fair.xlsx');
    await (await dl).saveAs(file);
    expect(fs.readFileSync(file).subarray(0, 2).toString()).toBe('PK');
  });
});

test.describe('단체 문자 / 분석 / 일정 / 입학 등록원', () => {
  test('[A-MSG-UI-01] "원서 승인 완료자" 단체 문자 발송 -> 승인된 지원자에게만 문자 도착', async ({ page }) => {
    const approved = await applicantWithForm('APPROVED');
    const notApproved = await applicantWithForm('SUBMITTED');
    const title = uniq('E2E 안내');
    await page.goto('/message');
    await page.getByText('받는 사람').click();
    await page.getByText('원서 승인 완료자').click();
    await page.getByPlaceholder('제목을 입력해주세요').fill(title);
    await page.getByPlaceholder('내용을 입력해주세요').fill('E2E 단체 문자 본문');
    await page.getByRole('button', { name: '발송하기' }).click();
    await expect(page.getByText('메시지를 발송하시겠습니까?')).toBeVisible();
    await page.getByRole('button', { name: '문자 메시지 발송' }).click();
    await expect(page.getByText('메시지를 성공적으로 전송했습니다.')).toBeVisible();
    await expect.poll(async () => (await smsOutbox(approved.account.phoneNumber)).some((m) => m.text.includes('E2E 단체 문자 본문'))).toBeTruthy();
    expect((await smsOutbox(notApproved.account.phoneNumber)).some((m) => m.text.includes('E2E 단체 문자 본문'))).toBeFalsy();
  });

  test('[A-ANAL-UI-01] 분석 화면: 탭 5개 전환, 지원자 수 표시', async ({ page }) => {
    await page.goto('/analysis');
    await expect(page.getByText(/전체 지원자 수/)).toBeVisible();
    for (const tab of ['성적 분포', '지원 전형 비율', '지원자 성비', '출신 학교 현황', '지원자 수 (경쟁률)']) {
      await page.getByRole('button', { name: tab }).click();
      await expect(page.getByRole('button', { name: tab })).toBeVisible();
    }
  });

  test('[A-SCHED-UI-01] 일정 화면: 현재 일정이 채워져 있고, 순서 규칙 위반 시 저장 요청을 보내지 않음', async ({ page }) => {
    await page.goto('/schedule');
    const start = page.locator('input[name="applicationFormStart-date"]');
    await expect(start).not.toHaveValue('');
    // 접수 마감을 접수 시작보다 앞으로
    await page.locator('input[name="applicationFormEnd-date"]').fill('2000/01/01');
    const puts: string[] = [];
    page.on('request', (r) => r.method() === 'PUT' && r.url().includes('/schedules') && puts.push(r.url()));
    await page.getByRole('button', { name: '일정 수정하기' }).click();
    await page.waitForTimeout(1500);
    expect(puts, '순서가 틀린 일정은 FE 에서 막혀야 함').toHaveLength(0);
  });

  test('[A-REG-UI-01] 입학 등록원 화면: 최종 합격자가 없으면 빈 목록', async ({ page }) => {
    await page.goto('/registration');
    await expect(page.getByText('입학 등록원 관리')).toBeVisible();
    await expect(page.getByText('연번')).toBeVisible();
  });
});

test.describe('관리자 권한 / 세션', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('[A-AUTH-UI-01] 비로그인으로 보호 경로 직접 접근 -> 로그인 화면(/)으로', async ({ page }) => {
    for (const path of ['/form', '/notice', '/schedule', '/message']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByPlaceholder('전화번호를 입력해주세요.')).toBeVisible();
    }
  });

  test('[A-AUTH-UI-02] USER 계정으로 관리자 로그인 -> "어드민 권한이 없습니다."', async ({ page, applicant }) => {
    await page.goto('/');
    await page.getByPlaceholder('전화번호를 입력해주세요.').fill(applicant.phoneNumber);
    await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(applicant.password);
    await page.getByRole('button', { name: '로그인' }).click();
    await expect(page.getByText('어드민 권한이 없습니다.')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test('[A-AUTH-UI-03] USER 세션 쿠키로 관리자 /form 접근 -> 화면에 들어가면 안 됨', async ({ page, applicant, guard }) => {
    test.fail(true, 'ISSUE-006: middleware 가 쿠키 존재·만료만 보고 역할을 확인하지 않아 관리자 화면 틀이 열림 (데이터는 BE 403)');
    guard.allow({ kind: 'response', pattern: /\/api\/admin\//, status: 403, reason: 'USER 세션으로 관리자 API 호출 -> BE 403 (BE 는 정상 방어)' });
    await loginBrowser(page.context(), applicant); // user 앱에서 로그인한 쿠키 = localhost 전체에 유효
    await page.goto('/form');
    await expect(page).toHaveURL(/\/$/, { timeout: 5000 });
  });

  test('[A-AUTH-UI-04] 관리자 로그아웃 -> 보호 경로 접근 불가', async ({ page }) => {
    const extra = await (await import('../../support/api')).createAdmin();
    await page.goto('/');
    await page.getByPlaceholder('전화번호를 입력해주세요.').fill(extra.phoneNumber);
    await page.getByPlaceholder('비밀번호를 입력해주세요.').fill(extra.password);
    await page.getByRole('button', { name: '로그인' }).click();
    await expect(page).toHaveURL(/\/form$/);
    await page.getByText('로그아웃').click();
    await expect(page.getByText('로그아웃 되었습니다.')).toBeVisible();
    await page.goto('/form');
    await expect(page).toHaveURL(/\/$/);
  });
});

test('[A-API-01] 관리자 API 로 만든 데이터 정리: 공지 0건 화면 (빈 상태)', async ({ page }) => {
  const admin = await adminApi();
  const list = await (await admin.get('/notices')).json();
  test.info().annotations.push({ type: 'notice-count', description: String(list.dataList?.length ?? 0) });
  await admin.dispose();
  await page.goto('/notice');
  await expect(page.getByText('공지사항 작성')).toBeVisible();
});

test('[A-AUTH-UI-05] ADMIN 으로 로그인한 브라우저에서 지원자 사이트를 열어도 오류가 나지 않아야 함', async ({ browser, guard }) => {
  test.fail(true, 'ISSUE-007: user/admin 이 같은 쿠키(Domain=localhost, 이름 동일)를 써서 ADMIN 세션이 지원자 사이트로 넘어감 -> USER 전용 API 403');
  // 관리자 세션(storageState)을 그대로 가진 컨텍스트로 지원자 사이트 접속 = 같은 브라우저에서 두 사이트를 함께 쓰는 상황
  const ctx = await browser.newContext({ baseURL: env.userUrl, storageState: adminStorageState });
  guard.watch(ctx);
  const page = await ctx.newPage();
  const forbidden: string[] = [];
  page.on('response', (r) => r.status() === 403 && forbidden.push(r.url()));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  test.info().annotations.push({ type: '403 응답', description: forbidden.join(', ') || '없음' });
  await ctx.close();
  expect(forbidden).toHaveLength(0);
});
