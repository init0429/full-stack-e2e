# ISSUE-010 화면 표시 문제 모음

- **상태: 확정** · 최종 심각도: **Trivial~Minor**
- 재현 테스트: 수동 + `[N-01]` 좁은 화면 스크린샷
- 증거: screenshots/narrow_*.png
- 심각도(초안 당시): Trivial~Minor
- 분류: 제품 버그(UI)
- 환경: Chrome, viewport 1470×835

| # | 화면 | 관찰 |
|---|---|---|
| 1 | admin `/form/[id]` 상세 | 오른쪽 열(생년월일, 전화번호 카드)이 화면 밖으로 잘림. `scrollWidth == clientWidth` 라 가로 스크롤도 없음 |
| 2 | user `/form` 초안 제출 직후 → `/form` 재진입 | "원서 최종 제출" 화면 뒤에 "원서 초안 제출 완료" 화면이 흐리게 겹쳐 보임 |
| 3 | user `/form` 5단계 봉사시간 | "2학년", "3학년" 라벨이 "2학 / 년" 으로 줄바꿈 |
| 4 | user `/signup` | 인증 성공 후 타이머가 `00:00` 으로 남음 |
| 5 | user `/form` 6단계 | 빈 학업계획서 글자 수 표시가 `1000/1000` (남은 글자인지 쓴 글자인지 모호) |

## 확인할 것 (Step 5)
여러 viewport 스크린샷 비교, 가로 넘침 검사 (`document.documentElement.scrollWidth > clientWidth` 와 요소별 `getBoundingClientRect`)
