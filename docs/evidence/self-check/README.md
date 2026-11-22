# 완료 기준 자체 확인 (2026-11-23)

ROADMAP의 Step 3·4 완료 기준 가운데 증거가 따로 남아 있지 않던 두 가지를 확인한 기록입니다.

## 1. 감시 fixture가 일부러 만든 오류로 테스트를 실패시키는가 (Step 4)
임시 테스트 4개를 `tests/user/`에 복사해 `user-desktop` 프로젝트로 실행했고, 확인한 뒤 지웠습니다. 전체 스위트 185개에는 들어 있지 않습니다. 테스트 원본은 [guard-selfcheck.spec.ts](guard-selfcheck.spec.ts)에 보관했고, 다시 돌리는 명령은 파일 첫머리에 있습니다.

| 테스트 | 한 일 | 기대 | 결과 |
|---|---|---|---|
| SELF-01 | 메인 진입 후 `console.error` 호출 | 실패 | 실패 (`allowlist 밖의 Console 오류`) |
| SELF-02 | 메인 진입 후 없는 API로 `fetch` (404) | 실패 | 실패 (404 응답, 함께 생긴 console 오류) |
| SELF-03 | SELF-02와 같은 404를 `guard.allow`로 허용 | 통과 | 통과 |
| SELF-04 | 오류 없이 메인 진입 | 통과 | 통과 |

실패한 두 테스트에는 수집 로그(`observed.json`), 스크린샷, 영상, trace가 첨부되었습니다. 원본 출력: [guard-selfcheck.log](guard-selfcheck.log)

## 2. 리셋을 두 번 연속 실행해도 같은 상태가 되는가 (Step 3)
`npm run e2e:reset`을 연속으로 두 번 실행하고, 각각 직후의 상태를 [snapshot.sh](snapshot.sh)로 기록했습니다 (`bash docs/evidence/self-check/snapshot.sh > 파일`로 다시 뽑을 수 있습니다. 기본 포트 기준). 시각이나 uuid처럼 실행할 때마다 달라지는 값은 비교에서 뺐습니다. 일정은 "현재 시각과의 차이(분)"로 비교했습니다.

- 비교 항목: 테이블별 행 수, 권한별 사용자 수, 일정(활성 여부, 학년도, 접수 시작·마감, 1차 발표까지 남은 시간, 점검 여부), 다음 user_id, Redis 키 종류, 문자함 건수
- 결과: `diff`로 비교했을 때 차이가 없었습니다 ([1회차](reset-snapshot-1.txt) / [2회차](reset-snapshot-2.txt))
- 리셋 직후 상태: 관리자 1명, 일정 1건(접수는 24시간 전에 시작했고 7일 뒤 마감, 1차 발표는 9일 뒤), 나머지 테이블 0건, Redis에는 관리자 로그인 키만 남음
