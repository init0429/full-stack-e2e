# 0007. 테스트 데이터 준비·초기화

## 초기화 (매 실행 시작 시 `tests/setup/global.setup.ts`)
| 대상 | 방법 | 이유 |
|---|---|---|
| Postgres | 모든 테이블 `TRUNCATE ... RESTART IDENTITY CASCADE` | 스키마는 유지, 데이터·시퀀스만 0 (볼륨 재생성보다 빠름) |
| Redis | `FLUSHALL` | 인증번호, rate limit 카운터, 원서 초안, 토큰 |
| 가짜 SMS | 문자함 비우기, 장애 모드 해제 | |
| S3 | 비우지 않음 | 객체 키가 사용자 uuid 기반이라 테스트끼리 겹치지 않음. `e2e:down` 하면 사라짐 |

`npm run e2e:reset` = setup 프로젝트만 실행. 두 번 연속 실행해도 결과 상태가 같다 (idempotent).

## 시드
1. 일정 P1(접수 중) — `support/schedule.ts` 의 `presets.applying()`, **실행 시각 기준 상대 시간** → 언제 돌려도 같은 단계
2. ADMIN 계정 — 가입 API 는 항상 USER 이고 이름·전화번호가 암호화되어 SQL INSERT 가 어렵다
   → API 로 가입 → JWT 의 uuid 로 그 행만 `authority='ADMIN'` (ADMIN 을 만드는 API 가 없음)
3. ADMIN 로그인은 **화면으로** 1번 → 세션(storageState) 저장 → 모든 관리자 테스트가 재사용
   (로그인 rate limit 10회/10분 때문에 테스트마다 로그인하면 안 됨)

## 테스트 간 독립
- **테스트마다 새 지원자** (`uniquePhone()`: 시간 + worker 번호). rate limit 이 전화번호 단위라 번호를 공유하면 서로 간섭.
- 검증 대상이 아닌 전제 조건은 **API 로 빠르게** (`applicantWithForm('APPROVED')`: 가입 → 사진 업로드 → 원서 제출 → 최종 제출 → 관리자 승인).
- 화면 자체를 검증하는 테스트(회원가입, 원서 작성, 관리자 승인 화면)는 UI 로.
- SQL 로 상태를 직접 바꾸는 것은 "화면·API 로 만들 수 없는 전제" 에만: 1차 불합격자 지정(정원이 넉넉해 테스트 지원자는 모두 합격), 사진 없는 1차 합격자(ISSUE-021).

## 전형 일정(전역 상태) 다루기
일정은 하나뿐인 전역 상태 → **같은 일정에서 도는 테스트끼리만 병렬**, 단계 전환은 Playwright 프로젝트 의존성으로 직렬화.

```
setup → [P1 접수 중] user/admin/api/a11y/resilience/mobile/narrow (병렬)
      → phase-first-setup : 관리자 API 로 일정 변경 → BE 스케줄러가 실제로 1차 선발 실행
      → phase-first(+mobile) : P3 1차 발표
      → phase-edge (직렬) : 접수 마감 후 / 점검 중 / 일정 없음 → 끝나면 P1 복구
```
- 전환 방법: SQL(빠름, 검증·스케줄러 우회) vs 관리자 API(실제 경로). 1차 선발은 스케줄러를 타야 하므로 **API**, 나머지는 SQL.
- `phase-first-setup` 과 `phase-edge` 는 시작할 때 자기 시작 상태를 직접 만든다 → 앞 단계 결과에 기대지 않음(순서 의존성 제거).

## 알려진 함정
- 수험번호 부여 경쟁 조건(ISSUE-013) 때문에 병렬 원서 제출이 409 로 실패할 수 있다 → 전제 조건 helper 에서만 재시도. 버그 자체는 별도 테스트가 검증.
- localhost 쿠키는 포트를 구분하지 않는다(ISSUE-007) → 지원자·관리자 컨텍스트를 분리하고, 관리자 프로젝트에서 지원자 사이트를 열 때는 storageState 를 명시적으로 비운다.
