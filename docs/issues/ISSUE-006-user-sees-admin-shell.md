# ISSUE-006 USER 세션으로 admin 화면 틀이 열림

- **상태: 확정** · 최종 심각도: **Minor**
- 재현 테스트: `[A-AUTH-UI-03]` tests/admin/admin.spec.ts (test.fail)
- 증거: A-AUTH-UI-03 trace
- 심각도(초안 당시): Minor — 데이터는 BE 가 403 으로 막음. 화면 구조·메뉴 노출과 혼란
- 영향 범위: admin 전체 보호 라우트 (`/form`, `/notice`, ...)
- 분류: 제품 버그(권한 UI)

## 사전 조건
- 같은 브라우저에서 user 사이트에 **USER** 로 로그인 (localhost 는 포트 무관 쿠키 공유)

## 재현 단계
1. `http://localhost:3001/form` 직접 접속

## 기대 결과
로그인 화면으로 보내거나 "권한 없음" 을 표시한다.

## 실제 결과
- 사이드바와 "원서 관리" 화면이 열림
- `GET /api/admin/forms`, `/admission-tickets`, `/xlsx/subject-grade-detail` 모두 **403**, 화면은 빈 목록, 안내 없음

## 원인 (코드)
`apps/admin/src/middleware.ts` 는 `refreshToken` 쿠키 존재·만료만 확인. 역할 확인은 로그인 시(`services/auth/mutations.ts`)에만 함.

## 메모
운영에서 user/admin 이 같은 쿠키를 공유하는지는 ISSUE-007 결과에 따라 재현 가능성이 달라짐.
