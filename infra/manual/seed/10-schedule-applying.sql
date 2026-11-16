-- 일정 프리셋: "원서 접수 중"
-- 실행 시점(KST) 기준 상대 시간으로 넣어서, 언제 실행해도 같은 단계가 된다.
--
-- 주의
-- * 컬럼 타입이 TIMESTAMP(타임존 없음)이고 BE는 Asia/Seoul(TimeConfig) 기준으로 비교한다.
--   postgres 컨테이너는 UTC이므로 now()를 그대로 쓰면 9시간 어긋난다 -> KST로 변환해서 사용.
-- * Hibernate DDL은 version 을 nullable 로 만들지만 BE 스크립트는 NOT NULL DEFAULT 0. 낙관적 락용이므로 0을 넣는다.
-- * active = TRUE 는 부분 유니크 인덱스(uk_admission_schedule_active)로 1행만 허용된다.
-- * select_first_pass_at 시각이 되면 BE 스케줄러가 1차 합격자 선발을 실행한다.
--   -> 접수 중 프리셋에서는 충분히 뒤(+8일)로 둔다.
--   -> 스케줄러는 BE 기동 시 / admin API 로 일정 변경 시에만 예약을 다시 잡는다.
--      SQL 로만 바꾸면 BE 재시작 전까지 예전 시각으로 예약이 남아 있다. 이미 지난 시각이면 실행을 건너뛴다.
-- * 일정 순서 규칙(AdmissionSchedule.validate == admin FE SCHEDULE_ORDER_RULES)을 SQL 은 검사하지 않는다.
--   규칙을 어긴 값을 넣으면 BE 는 그대로 부팅되지만, admin 일정 화면에서 저장이 막힌다. 아래 값은 규칙을 만족한다.
--     접수시작 < 접수마감 < 1차선발 <= 1차발표 < (마이스터 입실 <= 코딩테스트), (그 외 입실 <= NCS)
--     코딩테스트 < NCS < 심층면접 < 신체검사 < 최종발표 < 등록시작 <= 서약서시작 < 서약서마감 <= 등록마감

BEGIN;

DELETE FROM tbl_admission_schedule_change_log;
DELETE FROM tbl_first_pass_selection_execution;
DELETE FROM tbl_admission_schedule;

WITH t AS (SELECT (now() AT TIME ZONE 'Asia/Seoul')::timestamp AS now_kst)
INSERT INTO tbl_admission_schedule (
    admission_year, active,
    application_form_start, application_form_end,
    select_first_pass_at, announcement_of_first_pass,
    coding_test, ncs, depth_interview, physical_examination,
    announcement_of_second_pass,
    entrance_registration_period_start, entrance_registration_period_end,
    admission_and_pledge_start, admission_and_pledge_end,
    meister_talent_entrance_time, meister_talent_exclusion_entrance_time,
    maintenance_start, maintenance_end,
    version, created_at, updated_at
)
SELECT
    2027, TRUE,
    now_kst - interval '1 day',  now_kst + interval '7 days',
    now_kst + interval '8 days', now_kst + interval '9 days',
    -- coding_test, ncs, depth_interview, physical_examination
    now_kst + interval '10 days', now_kst + interval '10 days 1 hour', now_kst + interval '10 days 2 hours', now_kst + interval '11 days',
    -- announcement_of_second_pass
    now_kst + interval '14 days',
    -- entrance_registration_period_start / end
    now_kst + interval '15 days', now_kst + interval '17 days',
    -- admission_and_pledge_start / end
    now_kst + interval '15 days', now_kst + interval '16 days',
    -- meister_talent_entrance_time / meister_talent_exclusion_entrance_time
    now_kst + interval '10 days', now_kst + interval '10 days',
    NULL, NULL,
    0, now_kst, now_kst
FROM t;

COMMIT;
