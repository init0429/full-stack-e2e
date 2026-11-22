/**
 * P1(접수 중) -> P3(1차 발표) 전환. 실제 운영과 같은 경로를 탄다:
 *   관리자 API 로 일정 변경(PUT /admin/schedules/current) -> BE 스케줄러가 "1차 선발 시각" 에 선발 실행
 * 그 사이(선발 후, 발표 전)에 ISSUE-011(발표 전 결과 조회) 을 확인한다.
 */
import fs from 'fs';
import path from 'path';

import { test as setup, expect } from '@playwright/test';
import { applicantWithForm, formStatus, loginApi, newAccount } from '../../support/api';
import { env } from '../../support/env';
import { sql } from '../../support/infra';
import { kst, presets, putScheduleApi, time, timeline } from '../../support/schedule';

import { phaseFile } from '../../support/env';

setup.describe.configure({ mode: 'serial' });

let selectAt = 0;
let data: Record<string, { phoneNumber: string; password: string; name: string; formId: number }> = {};

setup('지원자 준비: 합격 예정(APPROVED) / 불합격 예정(APPROVED) / 미승인(FINAL_SUBMITTED)', async () => {
  // 이전 반복 실행에서 남은 실행 기록이 있으면 같은 일정으로 선발이 다시 돌지 않는다 -> 지운다 (전제 조건 준비)
  await sql('DELETE FROM tbl_first_pass_selection_execution');
  // 접수 중이어야 원서를 낼 수 있으므로 먼저 P1 로 되돌린다 (반복 실행 대비)
  await putScheduleApi(presets.applying());
  const pass = await applicantWithForm('APPROVED', newAccount('김합격'));
  const fail = await applicantWithForm('APPROVED', newAccount('이불합'));
  const pending = await applicantWithForm('FINAL_SUBMITTED', newAccount('박미승'));
  // 모바일 로그인 화면 검증 전용 계정 (로그인 rate limit 10회/10분 을 다른 테스트와 나눠 쓰지 않게)
  const mobilePass = await applicantWithForm('APPROVED', newAccount('최모합'));
  const mobileFail = await applicantWithForm('APPROVED', newAccount('정모불'));
  data = {
    pass: { ...pass.account, formId: pass.formId },
    fail: { ...fail.account, formId: fail.formId },
    pending: { ...pending.account, formId: pending.formId },
    mobilePass: { ...mobilePass.account, formId: mobilePass.formId },
    mobileFail: { ...mobileFail.account, formId: mobileFail.formId },
  };
});

setup('[SCHED-01] 관리자 API 로 일정 변경 -> 스케줄러가 1차 선발 실행 (APPROVED -> FIRST_PASSED)', async () => {
  setup.setTimeout(90_000);
  const now = Date.now();
  selectAt = now + 6 * time.S;
  // 접수 마감 직후 선발, 발표는 내일 (발표 전 상태를 먼저 만든다)
  await putScheduleApi(timeline(now + 1 * time.D, { formStart: now - 3 * time.D, formEnd: selectAt - 1 * time.MIN, select: selectAt }));
  await expect.poll(() => formStatus(data.pass.formId), { timeout: 60_000, intervals: [1000] }).toBe('FIRST_PASSED');
  expect(await formStatus(data.fail.formId)).toBe('FIRST_PASSED');
  // APPROVED 가 아닌 원서는 선발 대상이 아니다 (docs/analysis/form-lifecycle.md 발견 3)
  expect(await formStatus(data.pending.formId)).toBe('FINAL_SUBMITTED');
  const runs = await sql('SELECT * FROM tbl_first_pass_selection_execution');
  expect(runs).toHaveLength(1);
});

setup('[ISSUE-011] 1차 발표 "전" 에는 결과 API 가 합격 여부를 알려주면 안 됨', async () => {
  setup.fail(true, 'ISSUE-011: /forms/result/first 와 /forms/status 가 발표 시각을 확인하지 않음 -> 발표 전에 합격 여부 노출');
  const ctx = await loginApi(data.pass);
  const result = await ctx.get('/forms/result/first');
  const status = await (await ctx.get('/forms/status')).json();
  const evidence = { at: kst(Date.now()), result: { status: result.status(), body: await result.text() }, status };
  fs.writeFileSync(setup.info().outputPath('result-before-announcement.json'), JSON.stringify(evidence, null, 2));
  await setup.info().attach('result-before-announcement.json', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' });
  await ctx.dispose();
  // 기대: 발표 전이므로 거부(4xx) 되거나 결과를 숨겨야 함
  expect(result.status()).toBeGreaterThanOrEqual(400);
});

setup('P3 진입: 1차 발표 시각을 선발 시각으로 당김 + 불합격자 1명 지정', async () => {
  const now = Date.now();
  await putScheduleApi(timeline(selectAt, { formStart: now - 3 * time.D, formEnd: selectAt - 1 * time.MIN, select: selectAt }));
  // 정원이 넉넉해 테스트 지원자는 모두 합격 -> 불합격 화면 검증을 위해 1명만 SQL 로 불합격 처리 (전제 조건)
  await sql(`UPDATE tbl_form SET status = 'FIRST_FAILED' WHERE form_id = ANY($1)`, [[data.fail.formId, data.mobileFail.formId]]);
  fs.mkdirSync(env.authDir, { recursive: true });
  fs.writeFileSync(phaseFile, JSON.stringify(data, null, 2));
  // 데스크톱 테스트용 세션: 계정마다 1번만 로그인해서 저장 (테스트마다 로그인하면 rate limit 소모)
  for (const who of ['pass', 'fail', 'pending'] as const) {
    const ctx = await loginApi(data[who]);
    await ctx.storageState({ path: path.join(env.authDir, `p3-${who}.json`) });
    await ctx.dispose();
  }
});
