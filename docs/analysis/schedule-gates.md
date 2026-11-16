# 전형 일정 → 화면/API 매핑

> 기준: `Backend/scripts/admission-schedule.sql`, `domain/schedule/domain/AdmissionSchedule.java`,
> FE `apps/user/src/services/schedule/{api,queries}.ts`, `hooks/usePageAccessGuard.tsx`, `components/Provider.tsx`, `components/main/AdmissionTimelineBox`, `components/mobile/Mobile.hook.ts`

## 1. 컬럼 ↔ FE 필드 ↔ 쓰는 곳

| DB 컬럼 (`tbl_admission_schedule`) | API 필드 | FE `useSchedule()` 이름 | FE 에서 여는/닫는 것 | BE 에서 검사하는 것 |
|---|---|---|---|---|
| `application_form_start` | applicationFormStart | 원서_접수 | `/form` 가드 시작(현재 bypass), `/management` 가드 시작, 메인 "접수 중" 박스 | 원서 제출·수정·최종제출·사진/서류 업로드 (`@ValidateApplicationFormPeriod`) |
| `application_form_end` | applicationFormEnd | 원서_접수_마감 | `/form` 가드 끝(bypass), 메인 박스 | 〃 |
| `select_first_pass_at` | selectFirstPassAt | **(FE 미수신)** | - | **스케줄러가 1차 선발 실행** |
| `announcement_of_first_pass` | announcementOfFirstPass | 일차_합격_발표 | `/result/first` 가드 시작, 모바일 로그인 허용 시작 | **없음** (결과 API 가 시각을 보지 않음 → DRAFT-011) |
| `meister_talent_entrance_time` | meisterTalentEntranceTime | 이차_면접 | `/result/first` 가드 끝 | 수험표 내용 |
| `meister_talent_exclusion_entrance_time` | meisterTalentExclusionEntranceTime | 이차_면접_마이스터_외 | 1차 결과 화면 입실 안내 | 수험표 내용 |
| `coding_test`, `ncs`, `depth_interview` | codingTest, ncs, depthInterview | (FE 미수신) | - | 수험표 내용 |
| `physical_examination` | physicalExamination | 이차_면접_종료 | (타임라인 표시) | 수험표 내용 |
| `announcement_of_second_pass` | announcementOfSecondPass | 최종_합격_발표 | `/result/final` 가드 시작 | **없음** |
| `entrance_registration_period_start` | entranceRegistrationPeriodStart | 입학_등록 | `/result/final` 가드 끝, `/enrollment` 가드 시작, 모바일 로그인 허용 끝 | - |
| `entrance_registration_period_end` | entranceRegistrationPeriodEnd | 입학_등록_마감 | `/enrollment` 가드 끝, `/management` 가드 끝, 메인 "전형 종료" 박스 | - |
| `admission_and_pledge_start/end` | (FE 미수신) | - | - | 입학·서약서 업로드 (`UploadAdmissionAndPledgeUseCase`) |
| `maintenance_start/end` | maintenanceStart/End | 점검_시작 / 점검_끝 | **ScheduleGate**: 기간 중 모든 경로 → `/inspection` | - |
| `active` | (조회 조건) | - | active 행이 없으면 FE 전체 `ScheduleUnavailableError` | 부분 유니크 인덱스로 1행만 |

## 2. 시각 처리에서 주의할 점

1. **타임존**: DB `TIMESTAMP`(타임존 없음) → API 는 `"2026-11-16T22:01:00"` 처럼 **오프셋 없는 문자열** → FE `dayjs()` 가 **브라우저 로컬 시각**으로 해석. BE 는 `Asia/Seoul` 기준.
   - 브라우저가 KST 가 아니면 화면 게이트가 어긋난다 → Playwright 는 `timezoneId: 'Asia/Seoul'` 고정 + 다른 타임존 1케이스로 확인
2. **비교 단위가 곳마다 다르다**
   | 위치 | 비교 | 경계 |
   |---|---|---|
   | `usePageAccessGuard` | `isBetween(start, end, 'hour', '[]')` | **시 단위**, 양끝 포함 → 발표 22:30 이면 22:00 부터 열림 |
   | 메인 타임라인 박스 | `isBetween(start, end)` | 밀리초, 양끝 제외 |
   | 모바일 로그인 | `isBetween(일차_합격_발표, 입학_등록)` | 밀리초, 양끝 제외 |
   | ScheduleGate (점검) | `isBetween(점검_시작, 점검_끝)` | 밀리초, 양끝 제외 |
   | BE 원서 기간 | `now < start` 또는 `now > end` 면 거부 | 양끝 포함 |
3. **일정은 한 번만 받는다**: `useScheduleQuery` 는 `staleTime: Infinity` → 탭을 열어 둔 채 기간이 바뀌어도 새로고침 전까지 화면 판단이 그대로.
4. **1차 선발은 시각 기반 1회 실행**: 이미 지난 시각이면 건너뜀. SQL 로 일정을 바꾸면 BE 재시작 전까지 예약이 바뀌지 않음 (admin API 로 바꾸면 재예약).
5. **SQL 로 넣은 일정은 순서 검증(16개 규칙)을 건너뜀** → 시드 SQL 은 규칙을 지켜야 함 (`docs/setup-notes.md` 2-3).

## 3. 테스트용 단계 프리셋

`now` 기준 상대 시각으로 만든다 (실행 시각과 무관하게 같은 단계). 각 프리셋은 순서 규칙을 만족해야 한다.

| 프리셋 | 지금 위치 | 열리는 user 화면 | 닫히는 화면 (가드 모달) | BE 쓰기 가능 | 메인 박스 |
|---|---|---|---|---|---|
| **P0 접수 전** | now < 접수 시작 | `/`, 공지·FAQ·설명회, `/form`(bypass) | `/management`, 결과, `/enrollment` | 원서 제출 ✗ | D-day |
| **P1 접수 중** | 접수 시작 < now < 마감 | + `/form`, `/management` | 결과, `/enrollment` | 원서 제출·수정 ✓ | 접수 중 |
| **P2 심사 중** | 마감 < now < 1차 발표 | `/management` | 결과, `/enrollment` | 원서 제출 ✗ | D-day |
| **P3 1차 발표** | 1차 발표 < now < 마이스터 입실 | + `/result/first`, 모바일 로그인 | `/result/final`, `/enrollment` | - | D-day |
| **P4 2차 전형** | 입실 < now < 최종 발표 | `/management` | 결과 둘 다 | - | D-day |
| **P5 최종 발표** | 최종 발표 < now < 등록 시작 | + `/result/final`, 모바일 로그인 | `/enrollment` | - | D-day |
| **P6 입학 등록** | 등록 시작 < now < 등록 마감 | + `/enrollment` | 결과 둘 다 | 입학 등록, (서약서 기간이면) 서약서 업로드 | D-day |
| **P7 종료** | now > 등록 마감 | `/` | `/management` 포함 전부 | - | 전형 종료 |
| **PM 점검 중** | 위 아무 단계 + 점검 기간 | `/inspection` 만 | 나머지 전부 리다이렉트 | (BE 는 점검과 무관하게 동작) | - |
| **PX 일정 없음** | active 행 없음 (`/schedules/current` → `SCHEDULE_NOT_FOUND`) | `/` 와 일정을 안 쓰는 화면 | `useSchedule()` 을 쓰는 화면은 `ScheduleUnavailableError` 로 오류 경계. 모바일 판별 시 일정이 없으면 데스크톱 화면으로 대체 | 원서 제출 ✗ | OffSeasonBox |

- 현재 시드: P1 (`infra/manual/seed/10-schedule-applying.sql`). 나머지는 Step 3 에서 추가.
- 프리셋 전환 방법 비교 (Step 3 결정):
  | 방법 | 장점 | 단점 |
  |---|---|---|
  | SQL UPDATE | 빠름, BE 재시작 불필요(조회는 매번 DB) | 순서 검증·스케줄러 재예약·감사 로그 우회 |
  | `PUT /admin/schedules/current` | 실제 경로(검증·재예약 포함) | ADMIN 로그인 필요, `version` 맞춰야 함 |
- 가드는 FE 시계, BE 검증은 서버 시계를 본다 → **Playwright `page.clock`** 으로 FE 시각만 옮기는 방법도 가능. 단 BE 와 시각이 어긋나므로 "FE 게이트만" 보는 테스트에 한정.

## 4. 확인할 불일치
- [ ] FE `/enrollment` 은 입학 등록 기간으로 열리는데, 서약서 업로드는 BE 가 **서약서 제출 기간**으로 검사 (FE 는 그 기간을 모름) → 두 기간이 다를 때 화면은 열리고 업로드는 실패
- [ ] `/form` `bypassPeriod: true` → 접수 기간 밖에도 화면이 열리고, 제출 시점에 BE 가 거부 (사용자는 10단계를 다 쓴 뒤 실패를 알게 됨)
- [ ] 결과 API 에 발표 시각 검증 없음 (DRAFT-011)
