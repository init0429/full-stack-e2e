# 0007. 테스트 데이터 준비·초기화

## 초기화 (매 실행 시작 시 `tests/setup/global.setup.ts`)
| 대상 | 방법 | 이유 |
|---|---|---|
| Postgres | 모든 테이블 `TRUNCATE ... RESTART IDENTITY CASCADE` | 스키마는 두고 데이터와 시퀀스만 0으로 (볼륨을 다시 만드는 것보다 빠름) |
| Redis | `FLUSHALL` | 인증번호, rate limit 카운터, 원서 초안, 토큰 |
| 가짜 SMS | 문자함 비우기, 장애 모드 해제 | |
| S3 | 비우지 않음 | 객체 키가 사용자 uuid 기반이라 테스트끼리 겹치지 않는다. `e2e:down`을 하면 사라진다 |

`npm run e2e:reset`은 setup 프로젝트만 실행한다. 두 번 연속 실행해도 결과 상태가 같다 (idempotent).

## 시드
1. 일정 P1(접수 중): `support/schedule.ts`의 `presets.applying()`. 실행 시각 기준 상대 시간이라 언제 돌려도 같은 단계가 된다.
2. ADMIN 계정: 가입 API는 항상 USER로 만들고, 이름과 전화번호가 암호화되어 SQL INSERT도 어렵다.
   그래서 API로 가입한 뒤 JWT의 uuid로 그 행만 `authority='ADMIN'`으로 바꾼다 (ADMIN을 만드는 API가 없음).
3. ADMIN 로그인은 화면으로 1번만 하고 세션(storageState)을 저장한다. 모든 관리자 테스트가 이 세션을 재사용한다.
   (로그인 rate limit이 10회/10분이라 테스트마다 로그인하면 안 된다.)

## 테스트 간 독립
- 테스트마다 새 지원자를 만든다 (`uniquePhone()`: 시간 + worker 번호). rate limit이 전화번호 단위라서 번호를 공유하면 서로 간섭한다.
- 검증 대상이 아닌 전제 조건은 API로 빠르게 만든다. 예: `applicantWithForm('APPROVED')`는 가입, 사진 업로드, 원서 제출, 최종 제출, 관리자 승인까지 처리한다.
- 화면 자체를 검증하는 테스트(회원가입, 원서 작성, 관리자 승인 화면)는 UI로 한다.
- SQL로 상태를 직접 바꾸는 것은 화면이나 API로 만들 수 없는 전제에만 쓴다. 1차 불합격자 지정(정원이 넉넉해서 테스트 지원자는 모두 합격함), 사진 없는 1차 합격자(ISSUE-021)가 여기에 해당한다.

## 전형 일정(전역 상태) 다루기
일정은 하나뿐인 전역 상태다. 그래서 같은 일정에서 도는 테스트끼리만 병렬로 돌리고, 단계 전환은 Playwright 프로젝트 의존성으로 직렬화했다.

```
setup → [P1 접수 중] user/admin/api/a11y/resilience/mobile/narrow (병렬)
      → phase-first-setup : 관리자 API 로 일정 변경 → BE 스케줄러가 실제로 1차 선발 실행
      → phase-first(+mobile) : P3 1차 발표
      → phase-edge (직렬) : 접수 마감 후 / 점검 중 / 일정 없음 → 끝나면 P1 복구
```
- 전환 방법은 SQL(빠르지만 검증과 스케줄러를 건너뜀)과 관리자 API(실제 경로) 두 가지다. 1차 선발은 스케줄러를 거쳐야 하므로 API를 쓰고, 나머지는 SQL을 쓴다.
- `phase-first-setup`과 `phase-edge`는 시작할 때 자기 시작 상태를 직접 만든다. 앞 단계 결과에 기대지 않으므로 순서 의존성이 없다.

## 알려진 함정
- 수험번호 부여 경쟁 조건(ISSUE-013) 때문에 병렬로 원서를 제출하면 409로 실패할 수 있다. 전제 조건 helper에서만 재시도하고, 버그 자체는 별도 테스트가 검증한다.
- localhost 쿠키는 포트를 구분하지 않는다(ISSUE-007). 그래서 지원자와 관리자 컨텍스트를 나누고, 관리자 프로젝트에서 지원자 사이트를 열 때는 storageState를 명시적으로 비운다.
