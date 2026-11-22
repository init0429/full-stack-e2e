# ISSUE-007 user/admin 세션이 같은 쿠키를 공유

- 상태: 확정, 최종 심각도: Minor
- 재현 테스트: `[A-AUTH-UI-05]` tests/admin/admin.spec.ts (test.fail). 개발 중에 감시 fixture가 이 문제로 생긴 403을 잡기도 했다.
- 증거: docs/decisions/0007 "알려진 함정"
- 심각도(초안 당시): Minor (로컬 확정) / 운영 영향 미확인
- 영향 범위: 같은 브라우저에서 user와 admin을 함께 쓰는 경우
- 분류: 환경·설정

## 재현 단계
1. user(:3002)에 학생으로 로그인
2. admin(:3001)에 관리자로 로그인
3. user 사이트 새로고침

## 실제 결과
user 사이트 헤더가 "관리자 님"으로 바뀐다. 쿠키 이름(`accessToken`/`refreshToken`)과 `Domain`이 같아서 마지막에 로그인한 쪽이 덮어쓴다.

## 분석
- 로컬: 쿠키는 포트를 구분하지 않으므로 예상된 동작이다. 테스트에서는 user와 admin을 서로 다른 browser context로 나눠야 한다.
- 운영: `MARU_DOMAIN`이 두 사이트의 공통 상위 도메인이면 같은 현상이 생긴다. 실제 값이 레포에 없어 확인할 수 없으므로 보고서에는 가설로만 적는다.
