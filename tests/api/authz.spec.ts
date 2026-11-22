/**
 * 권한 매트릭스 (docs/analysis/api-matrix.md "권한 테스트 우선순위")
 * SecurityConfig 가 anyRequest().permitAll() 이라 @AuthenticationPrincipal(authority=...) 가 유일한 관문.
 * -> 엔드포인트마다 비로그인 / 다른 역할로 호출했을 때 거부되는지 직접 확인한다.
 */
import { test, expect, APIRequestContext } from '@playwright/test';
import { adminApi, applicantWithForm, beContext, loginApi, newAccount, signupApi } from '../../support/api';

type Ep = { id: string; method: 'get' | 'post' | 'put' | 'patch' | 'delete'; path: string; data?: unknown };

/** 권한 ADMIN 인 API (대표로 쓰기/개인정보 조회 위주 + 전체 목록) */
const ADMIN_ONLY: Ep[] = [
  { id: 'A-AFORM-01', method: 'get', path: '/admin/forms' },
  { id: 'A-AFORM-02', method: 'get', path: '/admin/forms/review' },
  { id: 'A-AFORM-03', method: 'patch', path: '/admin/forms/1/approve' },
  { id: 'A-AFORM-04', method: 'patch', path: '/admin/forms/1/reject' },
  { id: 'A-AFORM-05', method: 'patch', path: '/admin/forms/1/receive' },
  { id: 'A-AFORM-06', method: 'get', path: '/admin/forms/admission-tickets' },
  { id: 'A-AFORM-10', method: 'patch', path: '/admin/forms/second-round/select' },
  { id: 'A-AFORM-11', method: 'get', path: '/admin/forms/xlsx/result' },
  { id: 'A-AFORM-15', method: 'get', path: '/admin/forms/xlsx/first-score' },
  { id: 'A-AFORM-18', method: 'get', path: '/admin/forms/form-url?id-list=1' },
  { id: 'A-SCHED-02', method: 'get', path: '/admin/schedules/current' },
  { id: 'A-SCHED-03', method: 'put', path: '/admin/schedules/current', data: {} },
  { id: 'A-SCHED-04', method: 'get', path: '/admin/schedules?admission-year=2027' },
  { id: 'A-NOTICE-03', method: 'post', path: '/admin/notices', data: { title: 't', content: 'c', fileNameList: [] } },
  { id: 'A-NOTICE-06', method: 'delete', path: '/admin/notices/1' },
  { id: 'A-FAQ-03', method: 'post', path: '/admin/questions', data: { title: 't', content: 'c', category: 'SCHOOL_LIFE' } },
  { id: 'A-FAIR-03', method: 'post', path: '/admin/fairs', data: {} },
  { id: 'A-FAIR-07', method: 'delete', path: '/admin/fairs/1' },
  { id: 'A-MSG-03', method: 'post', path: '/admin/messages/all', data: { title: 't', text: 'x' } },
  { id: 'A-ANAL-01', method: 'get', path: '/admin/analysis/number-of-applicants' },
];

/** 권한 USER 인 API */
const USER_ONLY: Ep[] = [
  { id: 'A-FORM-01', method: 'post', path: '/forms', data: {} },
  { id: 'A-FORM-03', method: 'patch', path: '/forms' },
  { id: 'A-FORM-04', method: 'get', path: '/forms/status' },
  { id: 'A-FORM-09', method: 'get', path: '/forms/result/first' },
  { id: 'A-FORM-10', method: 'get', path: '/forms/result/final' },
  { id: 'A-FORM-14', method: 'patch', path: '/forms/enter' },
  { id: 'A-DRAFT-02', method: 'get', path: '/form/draft' },
];

const call = (ctx: APIRequestContext, ep: Ep) => ctx[ep.method](ep.path, ep.data ? { data: ep.data } : undefined);

test.describe('비로그인', () => {
  for (const ep of [...ADMIN_ONLY, ...USER_ONLY]) {
    test(`[${ep.id}] 비로그인 ${ep.method.toUpperCase()} ${ep.path} -> 401`, async () => {
      const anon = await beContext();
      const res = await call(anon, ep);
      expect(res.status(), await res.text()).toBe(401);
      await anon.dispose();
    });
  }
});

test.describe('USER 로 ADMIN API', () => {
  let user: APIRequestContext;
  test.beforeAll(async () => {
    user = await loginApi(await signupApi(newAccount()));
  });
  test.afterAll(async () => user.dispose());
  for (const ep of ADMIN_ONLY) {
    test(`[${ep.id}] USER ${ep.method.toUpperCase()} ${ep.path} -> 403`, async () => {
      const res = await call(user, ep);
      expect(res.status(), await res.text()).toBe(403);
    });
  }
});

test.describe('ADMIN 으로 USER API', () => {
  for (const ep of USER_ONLY) {
    test(`[${ep.id}] ADMIN ${ep.method.toUpperCase()} ${ep.path} -> 403 (USER 전용)`, async () => {
      const admin = await adminApi();
      const res = await call(admin, ep);
      expect(res.status(), await res.text()).toBe(403);
      await admin.dispose();
    });
  }
});

test('[A-FORM-15] 다른 지원자의 원서 상세 GET /forms/{id} -> 거부 (본인·ADMIN 만)', async () => {
  const victim = await applicantWithForm('SUBMITTED');
  const attacker = await loginApi(await signupApi(newAccount()));
  const res = await attacker.get(`/forms/${victim.formId}`);
  expect([401, 403, 404]).toContain(res.status());
  expect(await res.text()).not.toContain(victim.account.phoneNumber);
  await attacker.dispose();
  // 본인은 조회 가능
  const owner = await loginApi(victim.account);
  expect((await owner.get(`/forms/${victim.formId}`)).status()).toBe(200);
  await owner.dispose();
});

test('[A-AUTH-02] 위조/만료 토큰 쿠키 -> 401, refreshToken 없이 PATCH /auth -> 거부', async () => {
  const ctx = await beContext();
  const forged = await ctx.get('/users', { headers: { Cookie: 'accessToken=eyJhbGciOiJIUzM4NCJ9.eyJ1dWlkIjoieCJ9.bad' } });
  expect([401, 403]).toContain(forged.status());
  const refresh = await ctx.patch('/auth');
  expect(refresh.status()).toBeGreaterThanOrEqual(400);
  expect(refresh.status()).toBeLessThan(500);
  await ctx.dispose();
});

test('[A-AUTH-03] 로그아웃 후 같은 refreshToken 으로 재발급 불가', async () => {
  const acc = await signupApi(newAccount());
  const ctx = await loginApi(acc);
  const { cookies } = await ctx.storageState();
  const refreshToken = cookies.find((c) => c.name === 'refreshToken')!.value;
  expect((await ctx.delete('/auth')).ok()).toBeTruthy();
  const replay = await beContext();
  const res = await replay.patch('/auth', { headers: { Cookie: `refreshToken=${refreshToken}` } });
  test.info().annotations.push({ type: 'replay status', description: String(res.status()) });
  expect(res.ok(), '로그아웃한 refreshToken 이 재사용되면 안 됨').toBeFalsy();
  await replay.dispose();
  await ctx.dispose();
});
