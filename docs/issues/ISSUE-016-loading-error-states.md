# ISSUE-016 로딩·실패 상태가 화면에 드러나지 않음

- **상태: 확정** · 심각도: **Minor** · 분류: 제품 버그(UX)
- 재현 테스트: `[R-01]`, `[R-02]`(test.fail), `[R-03]`(test.fail) tests/resilience/resilience.spec.ts

| # | 상황 (page.route / setOffline 으로 재현) | 기대 | 실제 | 증거 |
|---|---|---|---|---|
| 1 | 공지 목록 응답 3초 지연 | 로딩 표시 | 빈 목록만 보이다가 나중에 채워짐 | screenshots/loading.png |
| 2 | 공지 목록 API 500 | 오류 안내·재시도 | "공지 0건" 과 똑같은 빈 화면 → 사용자는 공지가 없다고 오해 | R-02 trace |
| 3 | 네트워크가 끊긴 채 로그인 | "네트워크 오류" 안내 | 20초 동안 아무 안내 없음 | screenshots/offline-login.png |

- 원인 범주: 조회 실패(onError)를 화면 상태로 바꾸는 처리가 없음. 로그인 실패 메시지는 원인을 구분하지 않음(서버 오류도 "전화번호나 비밀번호를 다시 확인")
