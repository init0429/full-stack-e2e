# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: resilience/resilience.spec.ts >> 외부 의존성 장애 >> [R-06] 증명사진 S3 업로드 실패 -> 사용자에게 실패가 안내되어야 함
- Location: tests/resilience/resilience.spec.ts:98:7

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/업로드.*실패|다시 시도|실패/)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/업로드.*실패|다시 시도|실패/) with timeout 5000ms
  - waiting for getByText(/업로드.*실패|다시 시도|실패/)

```

```yaml
- main:
  - img "logo"
  - button "테스트지원자 님":
    - text: 테스트지원자 님
    - img
  - button "홈"
  - button "원서 작성"
  - button "원서 관리"
  - button "공지사항"
  - button "자주묻는질문"
  - text: 1 지원자 정보 2 보호자 정보 3 출신학교 및 학력 4 전형 선택 5 성적 입력 6 자기소개서 지원자 정보 증명사진
  - img "preview-image"
  - button "재업로드"
  - paragraph: 2MB 이하, 3개월 이내의 3x4 cm 증명사진 (.jpg, .png)
  - paragraph: 성명
  - textbox "예) 홍길동": 테스트지원자
  - paragraph: 생년월일
  - textbox "예) 20061103"
  - paragraph: 성별
  - radio "남자" [checked]
  - text: 남자
  - radio "여자"
  - text: 여자
  - paragraph: 전화번호
  - textbox "- 없이 입력해주세요.": "01048489741"
  - button "다음"
- alert
```

```
Error: allowlist 밖의 Console 오류 / 실패 요청이 있습니다:
{
  "console": [
    {
      "type": "error",
      "text": "Failed to load resource: net::ERR_FAILED",
      "url": "http://localhost:13000/form"
    }
  ],
  "pageErrors": [],
  "requestFailed": [],
  "badResponses": []
}

expect(received).toBe(expected) // Object.is equality

Expected: 0
Received: 1
```

# Test source

```ts
  1   | /**
  2   |  * 모든 테스트가 쓰는 공통 fixture.
  3   |  *
  4   |  * 1) guard: 브라우저 Console 오류·처리되지 않은 예외·실패한 요청·4xx/5xx 응답을 자동 수집한다.
  5   |  *    - 수집 결과는 항상 테스트에 첨부(observed.json)
  6   |  *    - allowlist(사유가 적힌 예외 목록) 밖의 항목이 하나라도 있으면 테스트 실패
  7   |  *    - 테스트가 일부러 일으키는 오류는 guard.allow(...) 로 그 테스트에서만 허용
  8   |  * 2) dialog: alert/confirm 은 기록 후 수락 (기록은 observed.json 에 포함)
  9   |  * 3) applicant: 테스트마다 새로 가입한 지원자 (전화번호 고유 -> 테스트 간 독립, rate limit 간섭 없음)
  10  |  */
  11  | import { BrowserContext, test as base, expect } from '@playwright/test';
  12  | import { Account, loginBrowser, newAccount, signupApi } from './api';
  13  | import { globalAllowlist, Rule } from './allowlist';
  14  | 
  15  | type Observed = {
  16  |   console: { type: string; text: string; url: string }[];
  17  |   pageErrors: { message: string; url: string }[];
  18  |   requestFailed: { method: string; url: string; failure: string }[];
  19  |   badResponses: { method: string; url: string; status: number }[];
  20  |   dialogs: { type: string; message: string }[];
  21  | };
  22  | 
  23  | export type Guard = {
  24  |   /** 이 테스트에서만 허용할 항목 (반드시 reason 기록) */
  25  |   allow: (rule: Rule) => void;
  26  |   /** 직접 만든 컨텍스트도 감시 대상에 추가 */
  27  |   watch: (context: BrowserContext) => void;
  28  |   observed: Observed;
  29  | };
  30  | 
  31  | const matches = (rule: Rule, kind: Rule['kind'], text: string, status?: number) =>
  32  |   rule.kind === kind && rule.pattern.test(text) && (rule.status === undefined || rule.status === status);
  33  | 
  34  | export const test = base.extend<{ guard: Guard; applicant: Account; loggedIn: Account }>({
  35  |   guard: [
  36  |     async ({ context }, use, testInfo) => {
  37  |       const observed: Observed = { console: [], pageErrors: [], requestFailed: [], badResponses: [], dialogs: [] };
  38  |       const localRules: Rule[] = [];
  39  |       const watched = new Set<BrowserContext>();
  40  | 
  41  |       const watch = (ctx: BrowserContext) => {
  42  |         if (watched.has(ctx)) return;
  43  |         watched.add(ctx);
  44  |         ctx.on('console', (msg) => {
  45  |           if (msg.type() === 'error' || msg.type() === 'warning')
  46  |             observed.console.push({ type: msg.type(), text: msg.text(), url: msg.page()?.url() ?? '' });
  47  |         });
  48  |         ctx.on('weberror', (err) =>
  49  |           observed.pageErrors.push({ message: String(err.error()), url: err.page()?.url() ?? '' }),
  50  |         );
  51  |         ctx.on('requestfailed', (req) => {
  52  |           const failure = req.failure()?.errorText ?? 'unknown';
  53  |           // 페이지 이동으로 취소된 요청은 실패가 아니다
  54  |           if (failure === 'net::ERR_ABORTED' && req.resourceType() !== 'fetch' && req.resourceType() !== 'xhr') return;
  55  |           observed.requestFailed.push({ method: req.method(), url: req.url(), failure });
  56  |         });
  57  |         ctx.on('response', (res) => {
  58  |           if (res.status() >= 400)
  59  |             observed.badResponses.push({ method: res.request().method(), url: res.url(), status: res.status() });
  60  |         });
  61  |         ctx.on('dialog', async (dialog) => {
  62  |           observed.dialogs.push({ type: dialog.type(), message: dialog.message() });
  63  |           await dialog.accept().catch(() => {});
  64  |         });
  65  |       };
  66  |       watch(context);
  67  | 
  68  |       await use({ allow: (r) => localRules.push(r), watch, observed });
  69  | 
  70  |       const rules = [...globalAllowlist, ...localRules];
  71  |       const unexpected = {
  72  |         console: observed.console.filter(
  73  |           (c) => c.type === 'error' && !rules.some((r) => matches(r, 'console', c.text)),
  74  |         ),
  75  |         pageErrors: observed.pageErrors.filter((e) => !rules.some((r) => matches(r, 'pageerror', e.message))),
  76  |         requestFailed: observed.requestFailed.filter(
  77  |           (f) => !rules.some((r) => matches(r, 'requestfailed', `${f.method} ${f.url} ${f.failure}`)),
  78  |         ),
  79  |         badResponses: observed.badResponses.filter(
  80  |           (b) => !rules.some((r) => matches(r, 'response', `${b.method} ${b.url}`, b.status)),
  81  |         ),
  82  |       };
  83  |       await testInfo.attach('observed.json', {
  84  |         body: JSON.stringify({ observed, unexpected, localRules: localRules.map((r) => ({ ...r, pattern: String(r.pattern) })) }, null, 2),
  85  |         contentType: 'application/json',
  86  |       });
  87  |       const count = Object.values(unexpected).reduce((n, list) => n + list.length, 0);
  88  |       expect(
  89  |         count,
  90  |         `allowlist 밖의 Console 오류 / 실패 요청이 있습니다:\n${JSON.stringify(unexpected, null, 2)}`,
> 91  |       ).toBe(0);
      |         ^ Error: allowlist 밖의 Console 오류 / 실패 요청이 있습니다:
  92  |     },
  93  |     { auto: true },
  94  |   ],
  95  | 
  96  |   /** 가입만 된 지원자 (브라우저는 비로그인) */
  97  |   applicant: async ({}, use) => {
  98  |     await use(await signupApi(newAccount()));
  99  |   },
  100 | 
  101 |   /** 가입 + 브라우저 컨텍스트에 로그인 쿠키까지 */
  102 |   loggedIn: async ({ context, applicant }, use) => {
  103 |     await loginBrowser(context, applicant);
  104 |     await use(applicant);
  105 |   },
  106 | });
  107 | 
  108 | export { expect };
  109 | 
```