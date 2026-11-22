# ISSUE-022 접수 기간 밖에도 원서 작성 화면이 열림 (bypassPeriod TODO)

- **상태: 확정** · 심각도: **Minor** · 분류: 제품 버그(기간 가드)
- 영향 범위: user `/form`
- 재현 테스트: `[E-02]`(test.fail), `[E-01]`(BE 는 403 으로 거부 — 정상) tests/phase/edge.spec.ts

## 원인
```ts
usePageAccessGuard({ period: {...}, // TODO: 원서접수 기간 검증 임시 우회. 재적용 시 이 줄 제거
  bypassPeriod: true, ... })
```

## 재현 단계
1. 접수 마감 후(P2) 로그인 → `/form`

## 실제 결과
6단계 작성 화면이 그대로 열림. 끝까지 작성하고 제출하면 BE 가
`403 OUT_OF_APPLICATION_FORM_PERIOD "지금은 원서 접수 기간이 아닙니다."` 로 거부 → 작성한 시간이 낭비됨

## 기대 결과
진입 시 "원서 접수 기간이 아닙니다" 안내 (가드 코드는 이미 있음)
