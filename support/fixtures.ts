/**
 * 모든 테스트가 쓰는 공통 fixture.
 *
 * 1) guard: 브라우저 Console 오류·처리되지 않은 예외·실패한 요청·4xx/5xx 응답을 자동 수집한다.
 *    - 수집 결과는 항상 테스트에 첨부(observed.json)
 *    - allowlist(사유가 적힌 예외 목록) 밖의 항목이 하나라도 있으면 테스트 실패
 *    - 테스트가 일부러 일으키는 오류는 guard.allow(...) 로 그 테스트에서만 허용
 * 2) dialog: alert/confirm 은 기록 후 수락 (기록은 observed.json 에 포함)
 * 3) applicant: 테스트마다 새로 가입한 지원자 (전화번호가 고유해서 테스트끼리 독립, rate limit 간섭 없음)
 */
import { BrowserContext, test as base, expect } from '@playwright/test';
import { Account, loginBrowser, newAccount, signupApi } from './api';
import { globalAllowlist, Rule } from './allowlist';

type Observed = {
  console: { type: string; text: string; url: string }[];
  pageErrors: { message: string; url: string }[];
  requestFailed: { method: string; url: string; failure: string }[];
  badResponses: { method: string; url: string; status: number }[];
  dialogs: { type: string; message: string }[];
};

export type Guard = {
  /** 이 테스트에서만 허용할 항목 (반드시 reason 기록) */
  allow: (rule: Rule) => void;
  /** 직접 만든 컨텍스트도 감시 대상에 추가 */
  watch: (context: BrowserContext) => void;
  observed: Observed;
};

const matches = (rule: Rule, kind: Rule['kind'], text: string, status?: number) =>
  rule.kind === kind && rule.pattern.test(text) && (rule.status === undefined || rule.status === status);

export const test = base.extend<{ guard: Guard; applicant: Account; loggedIn: Account }>({
  guard: [
    async ({ context }, use, testInfo) => {
      const observed: Observed = { console: [], pageErrors: [], requestFailed: [], badResponses: [], dialogs: [] };
      const localRules: Rule[] = [];
      const watched = new Set<BrowserContext>();

      const watch = (ctx: BrowserContext) => {
        if (watched.has(ctx)) return;
        watched.add(ctx);
        ctx.on('console', (msg) => {
          if (msg.type() === 'error' || msg.type() === 'warning')
            observed.console.push({ type: msg.type(), text: msg.text(), url: msg.page()?.url() ?? '' });
        });
        ctx.on('weberror', (err) =>
          observed.pageErrors.push({ message: String(err.error()), url: err.page()?.url() ?? '' }),
        );
        ctx.on('requestfailed', (req) => {
          const failure = req.failure()?.errorText ?? 'unknown';
          // 페이지 이동으로 취소된 요청은 실패가 아니다
          if (failure === 'net::ERR_ABORTED' && req.resourceType() !== 'fetch' && req.resourceType() !== 'xhr') return;
          observed.requestFailed.push({ method: req.method(), url: req.url(), failure });
        });
        ctx.on('response', (res) => {
          if (res.status() >= 400)
            observed.badResponses.push({ method: res.request().method(), url: res.url(), status: res.status() });
        });
        ctx.on('dialog', async (dialog) => {
          observed.dialogs.push({ type: dialog.type(), message: dialog.message() });
          await dialog.accept().catch(() => {});
        });
      };
      watch(context);

      await use({ allow: (r) => localRules.push(r), watch, observed });

      const rules = [...globalAllowlist, ...localRules];
      const unexpected = {
        console: observed.console.filter(
          (c) => c.type === 'error' && !rules.some((r) => matches(r, 'console', c.text)),
        ),
        pageErrors: observed.pageErrors.filter((e) => !rules.some((r) => matches(r, 'pageerror', e.message))),
        requestFailed: observed.requestFailed.filter(
          (f) => !rules.some((r) => matches(r, 'requestfailed', `${f.method} ${f.url} ${f.failure}`)),
        ),
        badResponses: observed.badResponses.filter(
          (b) => !rules.some((r) => matches(r, 'response', `${b.method} ${b.url}`, b.status)),
        ),
      };
      await testInfo.attach('observed.json', {
        body: JSON.stringify({ observed, unexpected, localRules: localRules.map((r) => ({ ...r, pattern: String(r.pattern) })) }, null, 2),
        contentType: 'application/json',
      });
      const count = Object.values(unexpected).reduce((n, list) => n + list.length, 0);
      expect(
        count,
        `allowlist 밖의 Console 오류 / 실패 요청이 있습니다:\n${JSON.stringify(unexpected, null, 2)}`,
      ).toBe(0);
    },
    { auto: true },
  ],

  /** 가입만 된 지원자 (브라우저는 비로그인) */
  applicant: async ({}, use) => {
    await use(await signupApi(newAccount()));
  },

  /** 가입 + 브라우저 컨텍스트에 로그인 쿠키까지 */
  loggedIn: async ({ context, applicant }, use) => {
    await loginBrowser(context, applicant);
    await use(applicant);
  },
});

export { expect };
