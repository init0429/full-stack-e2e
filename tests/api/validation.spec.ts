/**
 * FE 검증을 우회했을 때 BE 도 막는지 (API 직접 호출) + 동시성 + rate limit 경계
 */
import { test, expect } from '@playwright/test';
import { applicantWithForm, beContext, formPayload, formsOfUser, loginApi, newAccount, signupApi, userUuid } from '../../support/api';
import { latestCode, setSmsFailure, smsOutbox } from '../../support/infra';

test.describe('회원가입 BE 검증', () => {
  test('[A-USER-01] 인증 없이 바로 가입 -> 거부', async () => {
    const ctx = await beContext();
    const acc = newAccount();
    const res = await ctx.post('/users', { data: acc });
    expect(res.status()).toBeGreaterThanOrEqual(400);
    expect(res.status()).toBeLessThan(500);
    await ctx.dispose();
  });

  for (const [label, password] of [
    ['너무 짧음', 'Ab1!'],
    ['21자 초과', 'Abcdefgh1!Abcdefgh1!x'],
    ['특수문자 없음', 'Abcdefgh1'],
  ] as const) {
    test(`[A-USER-01] 비밀번호 규칙 위반(${label}) -> 400`, async () => {
      const acc = { ...newAccount(), password };
      const ctx = await beContext();
      await ctx.post('/users/verification', { data: { phoneNumber: acc.phoneNumber, type: 'SIGNUP' } });
      await ctx.patch('/users/verification', {
        data: { phoneNumber: acc.phoneNumber, code: await latestCode(acc.phoneNumber), type: 'SIGNUP' },
      });
      const res = await ctx.post('/users', { data: acc });
      expect(res.status(), await res.text()).toBe(400);
      await ctx.dispose();
    });
  }

  test('[A-USER-01] 같은 번호로 두 번 가입 -> 두 번째 거부', async () => {
    const acc = await signupApi(newAccount());
    const ctx = await beContext();
    await ctx.post('/users/verification', { data: { phoneNumber: acc.phoneNumber, type: 'SIGNUP' } });
    const res = await ctx.patch('/users/verification', {
      data: { phoneNumber: acc.phoneNumber, code: await latestCode(acc.phoneNumber), type: 'SIGNUP' },
    });
    const join = await ctx.post('/users', { data: acc });
    expect(res.ok() && join.ok(), '이미 가입한 번호').toBeFalsy();
    await ctx.dispose();
  });

  test('[A-USER-02] 인증번호 발송 rate limit: 같은 번호 4번째 -> 429', async () => {
    const ctx = await beContext();
    const phone = newAccount().phoneNumber;
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      statuses.push((await ctx.post('/users/verification', { data: { phoneNumber: phone, type: 'SIGNUP' } })).status());
    }
    expect(statuses).toEqual([201, 201, 201, 429]);
    await ctx.dispose();
  });

  test('[A-USER-02] SMS 발송 실패 시에도 rate limit 이 소모되면 안 됨', async () => {
    test.fail(true, 'ISSUE-009: RateLimitAspect 가 @Before 라 발송 실패(500)도 횟수에 포함됨');
    const ctx = await beContext();
    const phone = newAccount().phoneNumber;
    await setSmsFailure(true, phone);
    try {
      for (let i = 0; i < 3; i++) await ctx.post('/users/verification', { data: { phoneNumber: phone, type: 'SIGNUP' } });
    } finally {
      await setSmsFailure(false, phone);
    }
    // 문자 서버가 복구된 뒤 첫 요청은 성공해야 한다
    const res = await ctx.post('/users/verification', { data: { phoneNumber: phone, type: 'SIGNUP' } });
    expect(res.status()).toBe(201);
    expect((await smsOutbox(phone)).length).toBe(1);
    await ctx.dispose();
  });
});

test.describe('원서 BE 검증 (FE 우회)', () => {
  const bad: [string, (p: ReturnType<typeof formPayload>) => unknown][] = [
    ['지원자 전화번호 10자리', (p) => ({ ...p, applicant: { ...p.applicant, phoneNumber: '0101234567' } })],
    ['생년월일 미래', (p) => ({ ...p, applicant: { ...p.applicant, birthday: '2999-01-01' } })],
    ['우편번호 4자리', (p) => ({ ...p, parent: { ...p.parent, zoneCode: '1234' } })],
    ['봉사시간 1000', (p) => ({ ...p, grade: { ...p.grade, volunteerTime1: 1000 } })],
    ['출결 음수', (p) => ({ ...p, grade: { ...p.grade, attendance1: { absenceCount: -1, latenessCount: 0, earlyLeaveCount: 0, classAbsenceCount: 0 } } })],
    ['자기소개서 1001자', (p) => ({ ...p, document: { ...p.document, coverLetter: 'a'.repeat(1001) } })],
    ['3학년 1학기 성적 없음', (p) => ({ ...p, grade: { ...p.grade, subjectList: [{ subjectName: '국어', achievementLevel21: 'A', achievementLevel22: 'A' }] } })],
    ['전형 누락', (p) => ({ ...p, type: undefined })],
  ];
  for (const [label, mutate] of bad) {
    test(`[A-FORM-01] ${label} -> 400, 원서 생성 안 됨`, async () => {
      const acc = await signupApi(newAccount());
      const ctx = await loginApi(acc);
      const res = await ctx.post('/forms', { data: mutate(formPayload(acc)) });
      expect(res.status(), await res.text()).toBe(400);
      expect(await formsOfUser(await userUuid(ctx))).toHaveLength(0);
      await ctx.dispose();
    });
  }

  test('[A-FORM-01] 이미 제출한 지원자가 다시 POST /forms -> 거부, 원서는 1개', async () => {
    const { account } = await applicantWithForm('SUBMITTED');
    const ctx = await loginApi(account);
    const res = await ctx.post('/forms', { data: formPayload(account) });
    expect(res.status()).toBe(409);
    expect(await formsOfUser(await userUuid(ctx))).toHaveLength(1);
    await ctx.dispose();
  });

  test('[A-FORM-03] 최종 제출을 두 번 -> 두 번째 거부', async () => {
    const { account } = await applicantWithForm('FINAL_SUBMITTED');
    const ctx = await loginApi(account);
    const res = await ctx.patch('/forms');
    expect(res.ok()).toBeFalsy();
    await ctx.dispose();
  });

  test('[A-FORM-02] REJECTED 가 아닌 원서 수정 PUT /forms -> 거부', async () => {
    const { account } = await applicantWithForm('SUBMITTED');
    const ctx = await loginApi(account);
    const res = await ctx.put('/forms', { data: formPayload(account) });
    expect(res.ok(), await res.text()).toBeFalsy();
    await ctx.dispose();
  });
});

test('[A-FORM-01] 동시 원서 제출 5건 -> 모두 성공하고 수험번호가 겹치지 않아야 함', async () => {
  test.fail(true, 'ISSUE-013: 수험번호를 "최댓값+1" 로 잠금 없이 부여 -> 동시 제출 시 unique 위반으로 409');
  const accounts = await Promise.all(Array.from({ length: 5 }, () => signupApi(newAccount())));
  const contexts = await Promise.all(accounts.map((a) => loginApi(a)));
  const results = await Promise.all(contexts.map((c, i) => c.post('/forms', { data: formPayload(accounts[i]) })));
  const statuses = results.map((r) => r.status());
  test.info().annotations.push({ type: '동시 제출 응답', description: statuses.join(',') });
  await Promise.all(contexts.map((c) => c.dispose()));
  expect(statuses).toEqual([201, 201, 201, 201, 201]);
});
