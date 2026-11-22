# ISSUE-010 화면 표시 문제 모음

- 상태: 확정, 최종 심각도: Trivial~Minor
- 재현 테스트: 수동, 그리고 `[N-01]` 좁은 화면 스크린샷
- 추가 증거 (2026-11-22): 데스크톱 UA + 390px에서 `/`, `/login` 등 6개 화면 모두 `scrollWidth - clientWidth = 0`인데 내용이 잘린다. 로그인 입력칸 왼쪽, 메인 배너 글자가 잘리고 메뉴 글자는 세로로 쌓인다 (`docs/evidence/run-2026-11-22/screenshots/narrow_*.png`). 1번 항목(admin 상세 잘림)과 같은 유형이다.
- 증거: screenshots/narrow_*.png
- 심각도(초안 당시): Trivial~Minor
- 분류: 제품 버그(UI)
- 환경: Chrome, viewport 1470×835

| # | 화면 | 관찰 |
|---|---|---|
| 1 | admin `/form/[id]` 상세 | 오른쪽 열(생년월일, 전화번호 카드)이 화면 밖으로 잘림. `scrollWidth == clientWidth`라서 가로 스크롤도 없음 |
| 2 | user `/form` 초안 제출 직후 `/form`에 다시 들어갈 때 | "원서 최종 제출" 화면 뒤에 "원서 초안 제출 완료" 화면이 흐리게 겹쳐 보임 |
| 3 | user `/form` 5단계 봉사시간 | "2학년", "3학년" 라벨이 "2학 / 년"으로 줄바꿈 |
| 4 | user `/signup` | 인증에 성공한 뒤에도 타이머가 `00:00`으로 남음 |
| 5 | user `/form` 6단계 | 빈 학업계획서의 글자 수 표시가 `1000/1000`이라 남은 글자인지 쓴 글자인지 모호함 |

## 확인할 것 (Step 5)
여러 viewport 스크린샷 비교, 가로 넘침 검사 (`document.documentElement.scrollWidth > clientWidth`와 요소별 `getBoundingClientRect`)
