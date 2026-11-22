# 0008. 증거 정책과 Console·Network 감시

## 감시 fixture (`support/fixtures.ts`, 모든 테스트에 자동 적용)
- 수집: `console.error`, 처리되지 않은 예외(`weberror`), 실패한 요청(`requestfailed`), 4xx/5xx 응답, alert/confirm
- 결과는 항상 `observed.json` 으로 첨부
- `support/allowlist.ts` 의 **사유가 적힌 예외** 밖의 항목이 하나라도 있으면 테스트 실패
  - 예: `GET /api/forms/status 404` (원서 없는 지원자 — BE 설계), Next.js prefetch 취소
- 테스트가 일부러 만드는 오류(틀린 비밀번호, page.route 로 만든 500)는 그 테스트 안에서 `guard.allow(...)` 로만 허용

이 감시 덕분에 발견한 것: ADMIN 쿠키로 지원자 사이트를 열면 `/api/forms/status` 가 403 (ISSUE-007), 사진 없는 합격자의 수험표 500 (ISSUE-021).

## 알려진 버그는 `test.fail()`
- 버그를 재현하는 테스트는 **기대 동작**을 단언하고 `test.fail(true, 'ISSUE-NNN: ...')` 로 표시한다.
- 의미: "지금은 실패하는 게 정상(버그가 있음)". 버그가 고쳐지면 Playwright 가 *unexpectedly passed* 로 실패시켜 알려준다.
- 그래서 스위트 전체는 초록색이면서, 보고서에는 "알려진 버그 N건 재현" 이 숫자로 남는다.

## 증거
| 항목 | 정책 | 이유 |
|---|---|---|
| trace / video / 실패 스크린샷 | 실패 시 보존 (`E2E_EVIDENCE=on` 이면 전부) | 용량. 실패 원인 조사에 충분 |
| 핵심 화면 스크린샷 | 테스트 안에서 명시적으로 저장 (`outputPath`) | 보고서의 "흐름별 증거" |
| 결과 | html(사람) + json(기계) + junit(CI) | `scripts/summarize.js` 가 json → 요약 표 |
| 컨테이너 로그 | `npm run e2e:logs` → `test-results/logs/` | BE 예외 스택 (ISSUE-013, 021 원인 확인에 사용) |

## 재시도 0
- `retries: 0`. flaky 를 재시도로 숨기지 않는다. 안정성은 반복 실행으로 따로 증명 (`docs/evidence/stability.md`).
