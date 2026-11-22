# 0008. 증거 정책과 Console·Network 감시

## 감시 fixture (`support/fixtures.ts`, 모든 테스트에 자동 적용)
- 수집 대상: `console.error`, 처리되지 않은 예외(`weberror`), 실패한 요청(`requestfailed`), 4xx/5xx 응답, alert/confirm
- 결과는 항상 `observed.json`으로 첨부한다.
- `support/allowlist.ts`에 사유와 함께 적은 예외 밖의 항목이 하나라도 있으면 테스트가 실패한다.
  - 예외 예시: `GET /api/forms/status 404` (원서가 없는 지원자에게 BE가 설계상 404를 줌), Next.js prefetch 취소
- 테스트가 일부러 만드는 오류(틀린 비밀번호, page.route로 만든 500)는 그 테스트 안에서 `guard.allow(...)`로만 허용한다.

이 감시로 찾은 문제: ADMIN 쿠키로 지원자 사이트를 열면 `/api/forms/status`가 403이 된다 (ISSUE-007). 사진 없는 합격자의 수험표는 500이 된다 (ISSUE-021).

## 알려진 버그는 `test.fail()`
- 버그를 재현하는 테스트는 기대 동작을 단언하고 `test.fail(true, 'ISSUE-NNN: ...')`로 표시한다.
- "지금은 버그가 있어서 실패하는 게 정상"이라는 뜻이다. 버그가 고쳐지면 Playwright가 *unexpectedly passed*로 실패시켜 알려 준다.
- 그래서 스위트 전체는 통과 상태로 유지되고, 보고서에는 "알려진 버그 N건 재현"이 숫자로 남는다.

## 증거
| 항목 | 정책 | 이유 |
|---|---|---|
| trace / video / 실패 스크린샷 | 실패했을 때만 보존 (`E2E_EVIDENCE=on`이면 전부) | 용량 때문. 실패 원인을 조사하기에는 충분하다 |
| 핵심 화면 스크린샷 | 테스트 안에서 명시적으로 저장 (`outputPath`) | 보고서에 흐름별 증거로 쓴다 |
| 결과 | html(사람용) + json(기계용) + junit(CI용) | `scripts/summarize.js`가 json을 읽어 요약 표를 만든다 |
| 컨테이너 로그 | `npm run e2e:logs`로 `test-results/logs/`에 모음 | BE 예외 스택 확인용 (ISSUE-013, 021의 원인을 이걸로 찾음) |

## 재시도 0
- `retries: 0`이다. flaky 테스트를 재시도로 숨기지 않는다. 안정성은 반복 실행으로 따로 증명했다 (`docs/evidence/stability.md`).
