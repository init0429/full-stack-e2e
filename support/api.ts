/**
 * BE 공개 API 로 전제 조건을 빠르게 만드는 helper.
 * - "회원가입 화면", "원서 작성 화면" 자체를 검증하는 테스트는 UI 로 한다 (tests/user/*).
 * - 그 외 테스트(예: 관리자 승인, 결과 조회)는 여기서 가입·원서 제출을 API 로 끝내고 본론만 UI 로 본다.
 */
import { APIRequestContext, BrowserContext, expect, request as pwRequest } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { adminStorageState, env } from './env';
import { latestCode, sql, uniquePhone } from './infra';

export type Account = { phoneNumber: string; password: string; name: string };

export const newAccount = (name = '테스트지원자'): Account => ({
  phoneNumber: uniquePhone(),
  password: 'Test1234!',
  name,
});

/** BE 에 직접 붙는 API 컨텍스트 (쿠키 jar 포함) */
export async function beContext(storageState?: string): Promise<APIRequestContext> {
  return pwRequest.newContext({ baseURL: env.beUrl, storageState });
}

export async function signupApi(account: Account = newAccount()): Promise<Account> {
  const ctx = await beContext();
  try {
    const send = await ctx.post('/users/verification', {
      data: { phoneNumber: account.phoneNumber, type: 'SIGNUP' },
    });
    expect(send.status(), await send.text()).toBe(201);
    const code = await latestCode(account.phoneNumber);
    const verify = await ctx.patch('/users/verification', {
      data: { phoneNumber: account.phoneNumber, code, type: 'SIGNUP' },
    });
    expect(verify.ok(), await verify.text()).toBeTruthy();
    const join = await ctx.post('/users', { data: account });
    expect(join.status(), await join.text()).toBe(201);
    return account;
  } finally {
    await ctx.dispose();
  }
}

/** BE 직접 로그인한 API 컨텍스트 */
export async function loginApi(account: Pick<Account, 'phoneNumber' | 'password'>): Promise<APIRequestContext> {
  const ctx = await beContext();
  const res = await ctx.post('/auth', {
    data: { phoneNumber: account.phoneNumber, password: account.password },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  return ctx;
}

/**
 * 브라우저 컨텍스트에 로그인 쿠키를 넣는다.
 * user 앱의 Next 프록시(/api/auth)를 그대로 거치므로 실제 로그인과 같은 Set-Cookie 를 받는다.
 * (로그인 "화면" 검증은 tests/user/auth.spec.ts 에서 따로 한다)
 */
export async function loginBrowser(context: BrowserContext, account: Pick<Account, 'phoneNumber' | 'password'>) {
  const res = await context.request.post(`${env.userUrl}/api/auth`, {
    data: { phoneNumber: account.phoneNumber, password: account.password },
    timeout: 20_000,
  });
  expect(res.ok(), await res.text()).toBeTruthy();
}

/** 유효한 원서 (SubmitFormRequest). 필요한 부분만 덮어쓴다. */
export function formPayload(account: Account, overrides: Record<string, unknown> = {}) {
  const A = 'A';
  const subject = (subjectName: string) => ({
    subjectName,
    achievementLevel21: A,
    achievementLevel22: A,
    achievementLevel31: A,
  });
  const attendance = { absenceCount: 0, latenessCount: 0, earlyLeaveCount: 0, classAbsenceCount: 0 };
  return {
    applicant: { name: account.name, phoneNumber: account.phoneNumber, birthday: '2011-03-15', gender: 'MALE' },
    parent: {
      name: '김보호',
      phoneNumber: '01012345678',
      relation: '부',
      zoneCode: '46708',
      address: '부산광역시 강서구 가락대로 1393',
      detailAddress: '본관 101호',
    },
    education: {
      graduationType: 'EXPECTED',
      graduationYear: '2027',
      schoolName: '부산중학교',
      schoolLocation: '부산광역시',
      schoolAddress: '부산광역시 동구 초량로40번길 29',
      schoolCode: '7181088',
      teacherName: '이교사',
      schoolPhoneNumber: '0511234567',
      teacherMobilePhoneNumber: '01077778888',
    },
    grade: {
      subjectList: ['국어', '사회', '역사', '도덕', '수학', '과학', '기술가정', '영어', '정보'].map(subject),
      attendance1: attendance,
      attendance2: attendance,
      attendance3: attendance,
      volunteerTime1: 10,
      volunteerTime2: 10,
      volunteerTime3: 10,
      certificateList: [],
      mentoringProgram: false,
    },
    document: { coverLetter: 'E2E 자기소개서입니다.', statementOfPurpose: 'E2E 학업계획서입니다.' },
    type: 'REGULAR',
    ...overrides,
  };
}

export type FormStatus =
  | 'SUBMITTED' | 'FINAL_SUBMITTED' | 'APPROVED' | 'REJECTED' | 'RECEIVED'
  | 'FIRST_PASSED' | 'FIRST_FAILED' | 'PASSED' | 'FAILED' | 'NO_SHOW' | 'ENTERED';

/** 증명사진 업로드 (FE 와 같은 경로: presigned URL 발급 -> S3 에 직접 PUT) */
export async function uploadPhotoApi(ctx: APIRequestContext) {
  const photo = fs.readFileSync(path.resolve(__dirname, 'files/photo.png'));
  const res = await ctx.post('/forms/identification-picture', {
    data: { fileName: 'photo.png', mediaType: 'image/png', fileSize: photo.length },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const { uploadUrl } = (await res.json()).data;
  const put = await fetch(uploadUrl, { method: 'PUT', body: photo, headers: { 'Content-Type': 'image/png' } });
  expect(put.status, 'S3 presigned PUT').toBe(200);
}

/**
 * 가입 -> 로그인 -> (증명사진) -> 원서 제출까지. stage 에 따라 최종 제출/승인까지 진행.
 * photo=false 는 "사진 없이 API 로 제출된 원서" 를 일부러 만들 때만 (ISSUE-021)
 */
export async function applicantWithForm(
  stage: 'SUBMITTED' | 'FINAL_SUBMITTED' | 'APPROVED' = 'SUBMITTED',
  account: Account = newAccount(),
  overrides: Record<string, unknown> = {},
  { photo = true }: { photo?: boolean } = {},
) {
  await signupApi(account);
  const ctx = await loginApi(account);
  try {
    if (photo) await uploadPhotoApi(ctx);
    // 수험번호를 "최댓값+1" 로 잠금 없이 부여해서 동시 제출이 409 로 실패한다 (ISSUE-013).
    // 이 helper 는 "전제 조건 준비" 용이므로 재시도로 우회하고, 버그 자체는 tests/api/concurrency.spec.ts 가 검증한다.
    let submit = await ctx.post('/forms', { data: formPayload(account, overrides) });
    for (let i = 0; i < 5 && submit.status() === 409; i++) {
      await new Promise((r) => setTimeout(r, 100 + Math.random() * 400));
      submit = await ctx.post('/forms', { data: formPayload(account, overrides) });
    }
    expect(submit.status(), await submit.text()).toBe(201);
    if (stage !== 'SUBMITTED') {
      const final = await ctx.patch('/forms');
      expect(final.ok(), await final.text()).toBeTruthy();
    }
    const formId = await formIdOf(account.phoneNumber, ctx);
    if (stage === 'APPROVED') {
      const admin = await adminApi();
      const res = await admin.patch(`/admin/forms/${formId}/approve`);
      expect(res.ok(), await res.text()).toBeTruthy();
      await admin.dispose();
    }
    return { account, formId };
  } finally {
    await ctx.dispose();
  }
}

/** 로그인된 지원자 컨텍스트로 /forms/status 를 읽어 form id 확인 */
export async function formIdOf(_phone: string, ctx: APIRequestContext): Promise<number> {
  const res = await ctx.get('/forms/status');
  expect(res.ok(), await res.text()).toBeTruthy();
  const body = await res.json();
  return body.data?.id ?? body.id;
}

export async function formStatus(formId: number): Promise<FormStatus> {
  const rows = await sql<{ status: FormStatus }>('SELECT status FROM tbl_form WHERE form_id = $1', [formId]);
  return rows[0]?.status;
}

/**
 * globalSetup 이 저장한 ADMIN 세션(쿠키)으로 BE 직접 호출.
 * 매번 로그인하면 LOGIN_ACCOUNT rate limit(10회/10분)에 걸리므로 저장된 세션을 재사용한다.
 */
export async function adminApi(): Promise<APIRequestContext> {
  if (fs.existsSync(adminStorageState)) return beContext(adminStorageState);
  return loginApi(env.admin);
}

/** 로그인한 컨텍스트의 accessToken(JWT) 에서 사용자 uuid 를 꺼낸다 (전화번호는 DB 에 암호화되어 있어 검색 불가) */
export async function userUuid(ctx: APIRequestContext | BrowserContext): Promise<string> {
  const { cookies } = await ctx.storageState();
  const token = cookies.find((c) => c.name === 'accessToken')?.value;
  if (!token) throw new Error('accessToken 쿠키 없음');
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).uuid;
}

/** USER 로 가입시킨 뒤 그 계정만 SQL 로 ADMIN 승격 (ADMIN 을 만드는 API 가 없음 -> docs/decisions/0007) */
export async function createAdmin(account: Account = newAccount('관리자')): Promise<Account> {
  await signupApi(account);
  const ctx = await loginApi(account);
  try {
    const uuid = await userUuid(ctx);
    await sql(`UPDATE tbl_user SET authority = 'ADMIN' WHERE uuid = $1`, [uuid]);
  } finally {
    await ctx.dispose();
  }
  return account;
}

/** 특정 사용자(uuid)의 원서 상태 목록 (1인 1원서 검증용) */
export async function formsOfUser(uuid: string): Promise<{ form_id: number; status: FormStatus }[]> {
  return sql(
    `SELECT f.form_id, f.status FROM tbl_form f JOIN tbl_user u ON u.user_id = f.user_id WHERE u.uuid = $1`,
    [uuid],
  );
}
