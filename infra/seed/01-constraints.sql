-- Backend/scripts/admission-schedule.sql 에만 있고 Hibernate DDL 에는 없는 제약.
-- active = TRUE 인 일정은 1행만 허용 (BE 가 "현재 일정" 을 active 로 찾는다).
CREATE UNIQUE INDEX IF NOT EXISTS uk_admission_schedule_active
    ON tbl_admission_schedule (active)
    WHERE active = TRUE;

-- Hibernate DDL 은 version 을 nullable 로 만들지만 BE 스크립트는 NOT NULL DEFAULT 0 (낙관적 락).
ALTER TABLE tbl_admission_schedule ALTER COLUMN version SET DEFAULT 0;
