/**
 * 원서 작성 (R-U-06 /form) — 핵심 흐름과 단계별 입력 검증, 초안 유지, 중복 제출
 * API: A-DRAFT-01/02, A-SCHOOL-01, A-FORM-01/03/05/06/07, S3 presigned PUT
 *
 * 외부 의존성 처리
 * - 학교 검색: BE -> 실제 NEIS (키 없는 샘플 모드). 검색어 "부산중" 은 샘플 결과에 항상 포함됨
 * - 주소 검색: Daum 우편번호 스크립트를 가짜로 대체 (support/postcode.ts, docs/decisions/0004)
 * - 사진·PDF: 브라우저가 LocalStack S3 로 직접 PUT (s3.localhost, docs/decisions/0006)
 */
import path from 'path';
import { Page } from '@playwright/test';
import { test, expect } from '../../support/fixtures';
import { Account, applicantWithForm, formsOfUser, loginBrowser, userUuid } from '../../support/api';
import { fakePostcode, FAKE_ADDRESS } from '../../support/postcode';

const PHOTO = path.resolve(__dirname, '../../support/files/photo.png');
const PDF = path.resolve(__dirname, '../../support/files/document.pdf');
const next = (page: Page) => page.getByRole('button', { name: '다음', exact: true }).click();

async function step1(page: Page, acc: Account) {
  await expect(page.getByText('지원자 정보').first()).toBeVisible();
  const upload = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('/identification-picture/'));
  await page.locator('input[type=file]').setInputFiles(PHOTO);
  expect((await upload).status()).toBe(200);
  await page.getByPlaceholder('예) 홍길동').fill(acc.name);
  await page.getByPlaceholder('예) 20061103').fill('20110315');
  await page.getByText('남자', { exact: true }).click();
  await page.getByPlaceholder('- 없이 입력해주세요.').fill(acc.phoneNumber);
  await next(page);
}

async function step2(page: Page) {
  await expect(page.getByText('보호자 정보').first()).toBeVisible();
  await page.getByPlaceholder('예) 홍길동').fill('김보호');
  await page.getByPlaceholder('- 없이 입력해주세요.').fill('01012345678');
  await page.getByPlaceholder('예) 부, 모').fill('부');
  await page.getByRole('button', { name: '검색' }).click();
  await page.getByRole('button', { name: 'E2E 주소 선택' }).click();
  await expect(page.getByPlaceholder('주소를 선택하면 자동으로 입력됩니다.')).toHaveValue(FAKE_ADDRESS.zonecode);
  await page.getByPlaceholder('상세 주소를 입력해주세요.').fill('101호');
  await next(page);
}

async function step3(page: Page) {
  await expect(page.getByText('출신학교 및 학력').first()).toBeVisible();
  await page.getByRole('button', { name: '검색' }).click();
  const search = page.waitForResponse((r) => r.url().includes('/api/schools'));
  await page.getByPlaceholder('학교 이름을 입력해주세요.').fill('부산중');
  expect((await search).status()).toBe(200);
  await page.getByText('부산중학교', { exact: true }).click();
  await page.getByRole('button', { name: '완료' }).click();
  await expect(page.getByPlaceholder('검색 버튼을 눌러 학교를 검색하세요.')).toHaveValue('부산중학교');
  await expect(page.locator('input[name=schoolCode]')).toHaveValue(/^\d{7}$/);
  await page.getByPlaceholder('예) 2024').fill('2027');
  await page.getByPlaceholder('학교의 교무실 연락처를 입력해주세요.').fill('0511234567');
  await page.getByPlaceholder('예) 홍길동').fill('이교사');
  await page.getByPlaceholder('- 없이 입력해 주세요').fill('01077778888');
  await next(page);
}

async function step4to6(page: Page) {
  await expect(page.getByText('전형 선택').first()).toBeVisible();
  await page.locator('input[name=type][value=REGULAR]').check();
  await next(page);
  // 성적 입력: 교과 -> 출결 -> 봉사 -> 가산점 (기본값 그대로 진행)
  await expect(page.getByText('성적 입력').first()).toBeVisible();
  for (const tab of ['출결 상황', '봉사', '가산점']) {
    await next(page);
    await expect(page.getByText(tab).first()).toBeVisible();
  }
  await next(page);
  await expect(page.getByText('자기소개서').first()).toBeVisible();
  await page.locator('textarea[name=coverLetter]').fill('E2E 자기소개서입니다. 성실하게 작성했습니다.');
  await page.locator('textarea[name=statementOfPurpose]').fill('E2E 학업계획서입니다.');
  await page.getByRole('button', { name: '작성 완료' }).click();
  await expect(page.getByText('원서 초안 작성이 완료되었습니다.')).toBeVisible();
}

async function submitDraft(page: Page) {
  await page.getByRole('button', { name: '제출', exact: true }).click();
  await expect(page.getByText('원서 초안을 제출하시겠습니까?')).toBeVisible();
  const confirm = page.getByRole('button', { name: '제출', exact: true }).last();
  await expect(confirm).toBeDisabled(); // "확인했습니다" 를 입력하기 전에는 제출 불가
  await page.getByPlaceholder('입력 칸을 채워주세요').fill('확인했습니다');
  const post = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/forms'));
  await confirm.click();
  expect((await post).status()).toBe(201);
  await expect(page.getByText('원서 초안 제출 완료')).toBeVisible();
}

test('[U-FORM-01] 원서 전체 흐름: 6단계 작성 -> 초안 제출 -> PDF 출력 -> 서류 업로드 -> 최종 제출', async ({ page, loggedIn }) => {
  test.setTimeout(120_000);
  await fakePostcode(page);
  await page.goto('/form');
  await step1(page, loggedIn);
  await step2(page);
  await step3(page);
  await step4to6(page);
  await submitDraft(page);

  // 최종 제출 페이지 진입 시 원서 초안 PDF 가 자동으로 내려받아진다 (BE 가 PDF 생성)
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '최종 제출 페이지로 이동' }).click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toBe(`${loggedIn.name} 부산소프트웨어마이스터고등학교 원서접수.pdf`);
  const saved = test.info().outputPath('form.pdf');
  await pdf.saveAs(saved);
  expect((await import('fs')).readFileSync(saved).subarray(0, 4).toString()).toBe('%PDF');

  await page.locator('input[type=file]').setInputFiles(PDF);
  await page.getByRole('button', { name: '원서 최종 제출', exact: true }).click();
  // 확인 모달 1: "PDF를 모두 첨부하였는지 확인해주세요." -> 체크하기 전에는 확인 버튼 비활성
  await expect(page.getByText('PDF를 모두 첨부하였는지 확인해주세요.')).toBeVisible();
  await expect(page.getByRole('button', { name: '확인', exact: true })).toBeDisabled();
  await page.getByText('모두 첨부하였습니다.').click();
  await page.getByRole('button', { name: '확인', exact: true }).click();
  // 확인 모달 2: "최종 제출하시겠습니까?"
  await expect(page.getByText('최종 제출하시겠습니까?')).toBeVisible();
  const upload = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('s3.localhost'));
  const patch = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().endsWith('/api/forms'));
  await page.getByRole('button', { name: '원서 최종 제출하기' }).click();
  expect((await upload).status()).toBe(200);
  expect((await patch).ok()).toBeTruthy();
  await expect(page.getByText(/최종 제출/).first()).toBeVisible();

  // BE 상태 확인 + 원서 관리 화면 반영
  const forms = await formsOfUser(await userUuid(page.context()));
  expect(forms.map((f) => f.status)).toEqual(['FINAL_SUBMITTED']);
  await page.goto('/management');
  await expect(page.getByText('최종 제출됨')).toBeVisible();
});

test('[U-FORM-02] 1단계 입력 검증: 빈 값으로 다음 -> 필드별 오류, 다음 단계로 못 감', async ({ page, loggedIn }) => {
  await page.goto('/form');
  // 이름·전화번호는 계정 정보로 미리 채워진다
  await expect(page.getByPlaceholder('예) 홍길동')).toHaveValue(loggedIn.name);
  await expect(page.getByPlaceholder('- 없이 입력해주세요.')).toHaveValue(loggedIn.phoneNumber);
  await page.getByPlaceholder('예) 홍길동').fill('');
  await next(page);
  await expect(page.getByText('이름을 입력해 주세요.')).toBeVisible();
  await expect(page.getByText('생년월일을 정확히 입력해주세요.')).toBeVisible();
  await expect(page.getByText('보호자 정보')).toHaveCount(0);
  // 형식 오류: 전화번호 10자리
  await page.getByPlaceholder('- 없이 입력해주세요.').fill('0101234567');
  await next(page);
  await expect(page.getByText('전화번호는 11자리를 입력해주세요.')).toBeVisible();
});

test('[U-FORM-03] 2·3단계 입력 검증: 주소/학교 미선택 시 진행 불가', async ({ page, loggedIn }) => {
  await fakePostcode(page);
  await page.goto('/form');
  await step1(page, loggedIn);
  await next(page); // 보호자 정보 비운 채로
  await expect(page.getByText('보호자 정보').first()).toBeVisible();
  await expect(page.getByText('이름을 입력해 주세요.')).toBeVisible();
  await step2(page);
  await next(page); // 학교 정보 비운 채로
  await expect(page.getByText('출신 학교를 입력해주세요.')).toBeVisible();
  await expect(page.getByText('졸업 연도를 입력해주세요.')).toBeVisible();
  await expect(page.getByText('전형 선택')).toHaveCount(0);
});

test('[U-FORM-04] 증명사진 검증: 이미지가 아닌 파일 / 2MB 초과 파일은 거부', async ({ page, loggedIn, guard }) => {
  await page.goto('/form');
  await expect(page.getByText('지원자 정보').first()).toBeVisible();
  const puts: string[] = [];
  page.on('request', (r) => r.method() === 'PUT' && puts.push(r.url()));
  await page.locator('input[type=file]').setInputFiles({
    name: 'big.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(2 * 1024 * 1024 + 10, 1),
  });
  await page.waitForTimeout(1000);
  await page.locator('input[type=file]').setInputFiles(path.resolve(__dirname, '../../support/files/not-image.txt'));
  await page.waitForTimeout(1000);
  expect(puts, 'S3 로 업로드 요청이 나가면 안 됨').toHaveLength(0);
  guard.observed.dialogs.forEach((d) => test.info().annotations.push({ type: 'dialog', description: d.message }));
});

test('[U-FORM-05] 작성 중 새로고침 -> 서버 초안(Redis)으로 입력값 복원', async ({ page, loggedIn }) => {
  await fakePostcode(page);
  await page.goto('/form');
  await step1(page, loggedIn); // "다음" 시 POST /form/draft 로 저장됨
  await expect(page.getByText('보호자 정보').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('지원자 정보').first()).toBeVisible();
  await expect(page.getByPlaceholder('예) 홍길동')).toHaveValue(loggedIn.name);
  await expect(page.getByPlaceholder('예) 20061103')).toHaveValue(/2011.?03.?15/);
});

test('[U-FORM-06] 초안 제출 "제출" 버튼 연타 -> POST /forms 는 성공 1번, 원서 1개', async ({ page, loggedIn, guard }) => {
  test.setTimeout(120_000);
  guard.allow({ kind: 'response', pattern: /POST .*\/api\/forms$/, status: 409, reason: '연타로 생긴 중복 제출 -> BE 가 FormAlreadySubmitted 로 거부 (기대 동작)' });
  await fakePostcode(page);
  await page.goto('/form');
  await step1(page, loggedIn);
  await step2(page);
  await step3(page);
  await step4to6(page);
  await page.getByRole('button', { name: '제출', exact: true }).click();
  await page.getByPlaceholder('입력 칸을 채워주세요').fill('확인했습니다');
  const posts: number[] = [];
  page.on('response', (r) => r.request().method() === 'POST' && r.url().endsWith('/api/forms') && posts.push(r.status()));
  const confirm = page.getByRole('button', { name: '제출', exact: true }).last();
  await confirm.click({ clickCount: 3, delay: 30 }).catch(() => {});
  await page.waitForTimeout(2000);
  test.info().annotations.push({ type: 'POST /forms 응답', description: posts.join(',') });
  expect(posts.filter((s) => s === 201)).toHaveLength(1);
  expect(await formsOfUser(await userUuid(page.context()))).toHaveLength(1);
});

test('[U-FORM-07] 이미 제출한 지원자가 /form 진입 -> 작성 화면이 아니라 제출 완료 단계', async ({ browser }) => {
  const { account } = await applicantWithForm('SUBMITTED');
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, timezoneId: 'Asia/Seoul' });
  await loginBrowser(context, account);
  const page = await context.newPage();
  await page.goto('/form');
  await expect(page.getByText('원서 초안 제출 완료')).toBeVisible();
  await context.close();
});
