# ISSUE-012 없는 공지 id 로 접근하면 "NaN년 NaN월 NaN일" 이 표시됨

- **상태: 확정** · 심각도: **Minor** · 분류: 제품 버그(UI)
- 영향 범위: user `/notice/[id]` (삭제된 공지 링크, 잘못된 URL)
- 재현 테스트: `[U-NAV-08]` tests/user/navigation.spec.ts (test.fail)

## 사전 조건
- 없음 (비로그인 가능)

## 재현 단계
1. `http://localhost:13000/notice/999999` 직접 접속

## 기대 결과
"존재하지 않는 공지입니다" 같은 안내 또는 404 화면, 목록으로 돌아가기

## 실제 결과
- `GET /api/notices/999999` → 404 (BE 는 정상)
- 화면은 제목 없이 `NaN년 NaN월 NaN일 NaN:NaN` 을 표시 (날짜 포맷이 undefined 를 그대로 처리)
