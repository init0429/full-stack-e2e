# ISSUE-015 접근성: 입력칸과 label이 연결되지 않고 명도 대비가 부족함

- 상태: 확정, 심각도: Minor, 분류: 접근성
- 영향 범위: user/admin 전 화면의 `@maru/ui` Input 계열, 전 화면 텍스트 색
- 재현 테스트: `[ACC-04]` (test.fail), `[ACC-01]` axe 결과 첨부 (tests/a11y/a11y.spec.ts)

## 1. label 미연결
- `packages/ui/src/Input/Input.tsx`의 label이 `styled.p`라서 `<label for>`나 `aria-labelledby` 연결이 없다.
- 그래서 `getByLabel('전화번호')`로 찾을 수 없다. 스크린리더는 label 대신 placeholder를 이름으로 읽고, 입력을 시작하면 placeholder가 사라져 맥락을 잃는다.
- axe는 placeholder를 이름으로 인정하므로 위반으로 잡지 않는다. 자동 검사만으로는 놓치는 항목이다.

## 2. 명도 대비 (axe `color-contrast`, serious)
| 화면 | 위반 요소 수 |
|---|---|
| `/` | 18 |
| `/login` | 3 |
| `/signup` | 13 |
| `/notice` | 13 |
| `/faq` | 14 |
| `/fair` | 38 |
| `/simulation` | 28 |
| `/password` | 5 |
| admin `/` | 1 |
- critical 위반은 0건이다. 상세 노드는 각 테스트에 첨부한 `axe.json`에 있다.

## 기대 결과
label을 `<label htmlFor>`로 연결하고, 회색 보조 텍스트의 대비를 4.5:1 이상으로 맞춘다.
