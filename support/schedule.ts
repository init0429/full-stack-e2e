/**
 * 전형 일정 "단계 프리셋" (docs/analysis/schedule-gates.md 3장).
 * 모든 시각은 실행 시점(now) 기준 상대값이라 언제 실행해도 같은 단계가 된다.
 * BE 는 Asia/Seoul 기준 LocalDateTime 으로 비교하므로 KST 문자열('YYYY-MM-DDTHH:mm:ss')로 만든다.
 */
import { expect } from '@playwright/test';
import { adminApi } from './api';
import { sql } from './infra';

const S = 1000;
const MIN = 60 * S;
const H = 60 * MIN;
const D = 24 * H;

/** epoch ms를 KST LocalDateTime 문자열로 변환 */
export const kst = (ms: number) => new Date(ms + 9 * H).toISOString().slice(0, 19);

export type Schedule = {
  admissionYear: number;
  applicationFormStart: string;
  applicationFormEnd: string;
  selectFirstPassAt: string;
  announcementOfFirstPass: string;
  meisterTalentEntranceTime: string;
  meisterTalentExclusionEntranceTime: string;
  codingTest: string;
  ncs: string;
  depthInterview: string;
  physicalExamination: string;
  announcementOfSecondPass: string;
  entranceRegistrationPeriodStart: string;
  entranceRegistrationPeriodEnd: string;
  admissionAndPledgeStart: string;
  admissionAndPledgeEnd: string;
  maintenanceStart: string | null;
  maintenanceEnd: string | null;
};

/**
 * 1차 발표(announcementOfFirstPass) = 0 으로 잡은 상대 시간표.
 * 순서 규칙 16개(AdmissionSchedule.validate)를 만족한다.
 */
function timeline(firstAnnounce: number, opts: { formStart: number; formEnd: number; select: number }): Schedule {
  const a = firstAnnounce;
  return {
    admissionYear: 2027,
    applicationFormStart: kst(opts.formStart),
    applicationFormEnd: kst(opts.formEnd),
    selectFirstPassAt: kst(opts.select),
    announcementOfFirstPass: kst(a),
    meisterTalentEntranceTime: kst(a + 1 * D),
    meisterTalentExclusionEntranceTime: kst(a + 1 * D),
    codingTest: kst(a + 1 * D),
    ncs: kst(a + 1 * D + 1 * H),
    depthInterview: kst(a + 1 * D + 2 * H),
    physicalExamination: kst(a + 2 * D),
    announcementOfSecondPass: kst(a + 5 * D),
    entranceRegistrationPeriodStart: kst(a + 6 * D),
    entranceRegistrationPeriodEnd: kst(a + 8 * D),
    admissionAndPledgeStart: kst(a + 6 * D),
    admissionAndPledgeEnd: kst(a + 7 * D),
    maintenanceStart: null,
    maintenanceEnd: null,
  };
}

export const presets = {
  /** P0 접수 전 */
  beforeApplying: (now = Date.now()) =>
    timeline(now + 12 * D, { formStart: now + 2 * D, formEnd: now + 9 * D, select: now + 10 * D }),
  /** P1 접수 중 (기본 시드) */
  applying: (now = Date.now()) =>
    timeline(now + 9 * D, { formStart: now - 1 * D, formEnd: now + 7 * D, select: now + 8 * D }),
  /** P2 심사 중 (접수 마감 후, 1차 발표 전) */
  reviewing: (now = Date.now()) =>
    timeline(now + 3 * D, { formStart: now - 8 * D, formEnd: now - 1 * D, select: now + 2 * D }),
};

const columns: Record<keyof Omit<Schedule, 'admissionYear'>, string> = {
  applicationFormStart: 'application_form_start',
  applicationFormEnd: 'application_form_end',
  selectFirstPassAt: 'select_first_pass_at',
  announcementOfFirstPass: 'announcement_of_first_pass',
  meisterTalentEntranceTime: 'meister_talent_entrance_time',
  meisterTalentExclusionEntranceTime: 'meister_talent_exclusion_entrance_time',
  codingTest: 'coding_test',
  ncs: 'ncs',
  depthInterview: 'depth_interview',
  physicalExamination: 'physical_examination',
  announcementOfSecondPass: 'announcement_of_second_pass',
  entranceRegistrationPeriodStart: 'entrance_registration_period_start',
  entranceRegistrationPeriodEnd: 'entrance_registration_period_end',
  admissionAndPledgeStart: 'admission_and_pledge_start',
  admissionAndPledgeEnd: 'admission_and_pledge_end',
  maintenanceStart: 'maintenance_start',
  maintenanceEnd: 'maintenance_end',
};

/**
 * SQL 로 active 일정을 통째로 교체 (시드·리셋용).
 * 주의: BE 의 1차 선발 스케줄러는 재예약되지 않는다 (기동 시 / admin API 변경 시에만 예약).
 *       스케줄러까지 태워야 하는 전환은 putScheduleApi 를 쓴다.
 */
export async function setScheduleSql(s: Schedule) {
  const keys = Object.keys(columns) as (keyof typeof columns)[];
  await sql('DELETE FROM tbl_admission_schedule_change_log');
  await sql('DELETE FROM tbl_first_pass_selection_execution');
  await sql('DELETE FROM tbl_admission_schedule');
  await sql(
    `INSERT INTO tbl_admission_schedule (admission_year, active, ${keys.map((k) => columns[k]).join(', ')}, version, created_at, updated_at)
     VALUES ($1, TRUE, ${keys.map((_, i) => `$${i + 2}`).join(', ')}, 0, now(), now())`,
    [s.admissionYear, ...keys.map((k) => s[k])],
  );
}

/** 점검 기간만 바꾼다 (PM 프리셋) */
export async function setMaintenanceSql(start: string | null, end: string | null) {
  await sql('UPDATE tbl_admission_schedule SET maintenance_start = $1, maintenance_end = $2 WHERE active', [start, end]);
}

/** active 일정을 없앤다 (PX 프리셋). 되돌릴 때는 setScheduleSql */
export async function deactivateScheduleSql() {
  await sql('UPDATE tbl_admission_schedule SET active = FALSE WHERE active');
}

/** 실제 관리자 API(PUT /admin/schedules/current) 로 변경. 순서 검증과 스케줄러 재예약까지 실제 경로를 탄다 */
export async function putScheduleApi(s: Schedule) {
  const admin = await adminApi();
  try {
    const cur = await admin.get('/admin/schedules/current');
    expect(cur.ok(), await cur.text()).toBeTruthy();
    const { version } = (await cur.json()).data;
    const res = await admin.put('/admin/schedules/current', { data: { ...s, version } });
    expect(res.ok(), await res.text()).toBeTruthy();
  } finally {
    await admin.dispose();
  }
}

export const time = { S, MIN, H, D };
export { timeline };
