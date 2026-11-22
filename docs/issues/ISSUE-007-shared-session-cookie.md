# ISSUE-007 user/admin 세션이 같은 쿠키를 공유

- **상태: 확정** · 최종 심각도: **Minor**
- 재현 테스트: `[A-AUTH-UI-05]` tests/admin/admin.spec.ts (test.fail) + 개발 중 감시 fixture 가 403 을 잡음
- 증거: docs/decisions/0007 "알려진 함정"
- 심각도(초안 당시): Minor (로컬 확정) / 운영 영향 미확인
- 영향 범위: 같은 브라우저에서 user 와 admin 을 함께 쓰는 경우
- 분류: 환경·설정

## 재현 단계
1. user(:3002) 에 학생으로 로그인
2. admin(:3001) 에 관리자로 로그인
3. user 사이트 새로고침

## 실제 결과
user 사이트 헤더가 "관리자 님" 으로 바뀜. 쿠키 이름(`accessToken`/`refreshToken`)과 `Domain` 이 같아서 마지막 로그인이 덮어씀.

## 분석
- 로컬: 쿠키는 포트를 구분하지 않음 → 예상된 동작. **테스트에서는 user/admin 을 별도 browser context 로 분리**해야 함.
- 운영: `MARU_DOMAIN` 이 두 사이트의 공통 상위 도메인이면 같은 현상이 생긴다. 실제 값은 레포에 없어 **확인 불가** → 보고서에는 가설로만 적을 것.
