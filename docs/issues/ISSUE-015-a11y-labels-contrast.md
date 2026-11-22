# ISSUE-015 접근성: 입력칸과 label 이 연결되지 않음 + 명도 대비 부족

- **상태: 확정** · 심각도: **Minor** · 분류: 접근성
- 영향 범위: user/admin 전 화면의 `@maru/ui` Input 계열, 전 화면 텍스트 색
- 재현 테스트: `[ACC-04]` (test.fail), `[ACC-01]` axe 결과 첨부 (tests/a11y/a11y.spec.ts)

## 1. label 미연결
- `packages/ui/src/Input/Input.tsx` 의 label 이 `styled.p` → `<label for>` / `aria-labelledby` 연결 없음
- 결과: `getByLabel('전화번호')` 로 찾을 수 없음. 스크린리더는 label 대신 **placeholder** 를 이름으로 읽고, 입력을 시작하면 placeholder 가 사라져 맥락을 잃음
- axe 는 placeholder 를 이름으로 인정해 위반으로 잡지 않는다 → 자동 검사만으로는 놓치는 항목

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
- critical 위반은 0건. 상세 노드는 각 테스트의 `axe.json` 첨부

## 기대 결과
label 을 `<label htmlFor>` 로 연결, 회색 보조 텍스트 대비 4.5:1 이상
