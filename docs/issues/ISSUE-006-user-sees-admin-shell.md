# ISSUE-006 USER 세션으로 admin 화면 틀이 열림

- 상태: 확정, 최종 심각도: Minor
- 재현 테스트: `[A-AUTH-UI-03]` tests/admin/admin.spec.ts (test.fail)
- 증거: A-AUTH-UI-03 trace
- 심각도(초안 당시): Minor. 데이터는 BE가 403으로 막는다. 화면 구조와 메뉴가 그대로 보여서 혼란을 준다.
- 영향 범위: admin 전체 보호 라우트 (`/form`, `/notice`, ...)
- 분류: 제품 버그(권한 UI)

## 사전 조건
- 같은 브라우저에서 user 사이트에 USER로 로그인 (localhost는 포트와 상관없이 쿠키를 공유)

## 재현 단계
1. `http://localhost:3001/form` 직접 접속

## 기대 결과
로그인 화면으로 보내거나 "권한 없음"을 표시한다.

## 실제 결과
- 사이드바와 "원서 관리" 화면이 열린다.
- `GET /api/admin/forms`, `/admission-tickets`, `/xlsx/subject-grade-detail`이 모두 403인데, 화면은 빈 목록이고 안내가 없다.

## 원인 (코드)
`apps/admin/src/middleware.ts`는 `refreshToken` 쿠키가 있는지와 만료됐는지만 본다. 역할은 로그인할 때(`services/auth/mutations.ts`)만 확인한다.

## 메모
운영에서 user와 admin이 같은 쿠키를 공유하는지에 따라 재현 가능성이 달라진다 (ISSUE-007).
