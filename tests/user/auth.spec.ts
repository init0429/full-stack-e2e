/**
 * 지원자 인증 흐름: 회원가입(SMS 인증) / 로그인 / 로그아웃 / 비밀번호 변경 / 입력 검증
 * 화면: R-U-02 /login, R-U-03 /signup, R-U-04 /password
 * API : A-AUTH-01~03, A-USER-01~05
 */
import { test, expect } from '../../support/fixtures';
import { loginApi, newAccount } from '../../support/api';
import { latestCode, smsOutbox } from '../../support/infra';

const PHONE = '- 없이 입력해주세요.';
const PW = '비밀번호를 입력해주세요.';

test('[U-AUTH-01] 회원가입: 인증번호 문자 수신 -> 인증 -> 약관 동의 -> 가입 -> 로그인 화면', async ({ page }) => {
  const acc = newAccount('김가입');
  await page.goto('/signup');
  await page.getByPlaceholder('예) 홍길동').fill(acc.name);
  await page.getByPlaceholder(PHONE).fill(acc.phoneNumber);
  await page.getByRole('button', { name: '인증번호 전송' }).click();
  await expect(page.getByText('문자 전송에 성공했습니다.')).toBeVisible();

  // 가짜 SMS 서버가 받은 실제 문자에서 인증번호를 읽는다 (BE 의 발송 코드 경로를 그대로 탄 결과)
  const sms = await smsOutbox(acc.phoneNumber);
  expect(sms.at(-1)?.text).toContain('회원가입 인증번호');
  await page.getByPlaceholder('인증번호를 입력해주세요.').fill(await latestCode(acc.phoneNumber));
  await page.getByRole('button', { name: '인증번호 확인' }).click();
  await expect(page.getByText('인증에 성공했습니다.')).toBeVisible();

  await page.getByPlaceholder(PW).fill(acc.password);
  await page.getByPlaceholder('비밀번호를 다시 입력해주세요.').fill(acc.password);
  await page.getByText('약관 전체동의').click();
  await page.getByRole('button', { name: '회원가입', exact: true }).last().click();
  await expect(page.getByText('회원가입에 성공했습니다.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  // 가입한 계정으로 실제 로그인 가능 (BE 에 저장됐는지 확인)
  const ctx = await loginApi(acc);
  await ctx.dispose();
});

test('[U-AUTH-02] 회원가입 입력 검증: 비밀번호 불일치 / 약관 미동의 / 틀린 인증번호', async ({ page, guard }) => {
  guard.allow({ kind: 'response', pattern: /PATCH .*\/api\/users\/verification$/, reason: '일부러 틀린 인증번호 입력' });
  const acc = newAccount('김검증');
  await page.goto('/signup');
  await page.getByPlaceholder('예) 홍길동').fill(acc.name);
  await page.getByPlaceholder(PHONE).fill(acc.phoneNumber);
  await page.getByRole('button', { name: '인증번호 전송' }).click();
  await expect(page.getByText('문자 전송에 성공했습니다.')).toBeVisible();

  // 틀린 인증번호
  const real = await latestCode(acc.phoneNumber);
  const wrong = real === '000000' ? '111111' : '000000';
  await page.getByPlaceholder('인증번호를 입력해주세요.').fill(wrong);
  await page.getByRole('button', { name: '인증번호 확인' }).click();
  await expect(page.getByText('인증에 성공했습니다.')).toHaveCount(0);

  // 비밀번호 불일치 -> 입력칸 오류 문구 + 제출 시 토스트
  await page.getByPlaceholder(PW).fill('Test1234!');
  await page.getByPlaceholder('비밀번호를 다시 입력해주세요.').fill('Test1234?');
  await expect(page.getByText('비밀번호가 일치하지 않습니다.')).toBeVisible();
  await page.getByRole('button', { name: '회원가입', exact: true }).last().click();
  await expect(page.getByText('비밀번호를 확인해주세요')).toBeVisible();

  // 비밀번호 일치 + 약관 미동의 -> 토스트
  await page.getByPlaceholder('비밀번호를 다시 입력해주세요.').fill('Test1234!');
  await page.getByRole('button', { name: '회원가입', exact: true }).last().click();
  await expect(page.getByText('이용약관 동의를 해주세요.')).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
});

test('[U-AUTH-03] 회원가입 입력 제한: 이름은 한글만, 전화번호는 숫자 11자리', async ({ page }) => {
  await page.goto('/signup');
  await page.getByPlaceholder('예) 홍길동').fill('abc');
  await expect(page.getByText('이름은 한글만 입력 가능합니다.')).toBeVisible();
  await page.getByPlaceholder(PHONE).fill('0101234');
  await page.getByRole('button', { name: '인증번호 전송' }).click();
  await expect(page.getByText('올바른 전화번호를 입력해주세요.')).toBeVisible();
});

test('[U-AUTH-04] 로그인 성공 -> 메인, 헤더에 이름 표시, 새로고침해도 유지', async ({ page, applicant }) => {
  await page.goto('/login');
  await page.getByPlaceholder('전화번호를 입력해주세요.').fill(applicant.phoneNumber);
  await page.getByPlaceholder(PW).fill(applicant.password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(`${applicant.name} 님`).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(`${applicant.name} 님`).first()).toBeVisible();
  const cookies = await page.context().cookies();
  expect(cookies.map((c) => c.name)).toEqual(expect.arrayContaining(['accessToken', 'refreshToken']));
  expect(cookies.find((c) => c.name === 'accessToken')).toMatchObject({ httpOnly: true, sameSite: 'Strict' });
});

test('[U-AUTH-05] 로그인 실패: 틀린 비밀번호 -> 오류 토스트, 쿠키 없음', async ({ page, applicant, guard }) => {
  guard.allow({ kind: 'response', pattern: /POST .*\/api\/auth$/, reason: '일부러 틀린 비밀번호' });
  await page.goto('/login');
  await page.getByPlaceholder('전화번호를 입력해주세요.').fill(applicant.phoneNumber);
  await page.getByPlaceholder(PW).fill('Wrong1234!');
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page.getByText('전화번호나 비밀번호를 다시 확인해주세요.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.context().cookies()).filter((c) => c.name === 'accessToken')).toHaveLength(0);
});

test('[U-AUTH-06] 로그인 rate limit: 같은 계정 11번째 시도 -> 429 안내 문구', async ({ page, applicant, guard }) => {
  guard.allow({ kind: 'response', pattern: /POST .*\/api\/auth$/, reason: '일부러 10회 실패 후 rate limit 유도' });
  await page.goto('/login');
  await page.getByPlaceholder('전화번호를 입력해주세요.').fill(applicant.phoneNumber);
  await page.getByPlaceholder(PW).fill('Wrong1234!');
  const statuses: number[] = [];
  page.on('response', (r) => r.url().endsWith('/api/auth') && statuses.push(r.status()));
  for (let i = 0; i < 11; i++) {
    const res = page.waitForResponse((r) => r.url().endsWith('/api/auth'));
    await page.getByRole('button', { name: '로그인' }).click();
    await res;
  }
  expect(statuses.slice(0, 10).every((s) => s !== 429)).toBeTruthy();
  expect(statuses[10]).toBe(429);
  await expect(page.getByText('로그인 시도 횟수가 너무 많습니다. 잠시 후 다시 시도해주세요.')).toBeVisible();
});

test('[U-AUTH-07] 이미 로그인한 상태로 /login 직접 접근 -> 안내 모달 -> 메인', async ({ page, loggedIn }) => {
  await page.goto('/login');
  await expect(page.getByText('이미 로그인되어 있습니다.')).toBeVisible();
  await page.getByRole('button', { name: '확인', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(`${loggedIn.name} 님`).first()).toBeVisible();
});

test('[U-AUTH-08] 로그아웃 -> 쿠키 삭제, 뒤로 가기 해도 로그인 상태로 돌아가지 않음', async ({ page, loggedIn }) => {
  await page.goto('/notice');
  await page.goto('/');
  await page.getByText(`${loggedIn.name} 님`).first().click();
  await page.getByText('로그아웃').click();
  await expect(page.getByRole('button', { name: '로그인' })).toBeVisible();
  expect((await page.context().cookies()).filter((c) => c.name === 'accessToken')).toHaveLength(0);
  await page.goBack();
  await page.reload();
  await expect(page.getByText(`${loggedIn.name} 님`)).toHaveCount(0);
  await expect(page.getByRole('button', { name: '로그인' })).toBeVisible();
});

test('[U-AUTH-09] 비밀번호 변경: 인증 -> 새 비밀번호 -> 새 비밀번호로만 로그인', async ({ page, applicant }) => {
  await page.goto('/password');
  await page.getByPlaceholder(PHONE).fill(applicant.phoneNumber);
  await page.getByRole('button', { name: '인증번호 전송' }).click();
  await expect(page.getByText('문자 전송에 성공했습니다.')).toBeVisible();
  await page.getByPlaceholder('인증번호를 입력해주세요.').fill(await latestCode(applicant.phoneNumber));
  await page.getByRole('button', { name: '인증번호 확인' }).click();
  await expect(page.getByText('인증에 성공했습니다.')).toBeVisible();
  const next = 'Newpass123!';
  await page.getByPlaceholder(PW).first().fill(next);
  await page.getByPlaceholder('비밀번호를 다시 입력해주세요.').fill(next);
  await page.getByRole('button', { name: '비밀번호 변경' }).click();
  await expect(page.getByText('비밀번호 변경에 성공했습니다.')).toBeVisible();

  const ok = await loginApi({ phoneNumber: applicant.phoneNumber, password: next });
  await ok.dispose();
  await expect(loginApi(applicant)).rejects.toThrow();
});
