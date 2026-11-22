# ISSUE-009 SMS 발송 실패도 rate limit 횟수를 소모

- 상태: 확정, 최종 심각도: Minor
- 재현 테스트: `[A-USER-02] SMS 발송 실패 시에도...` tests/api/validation.spec.ts (test.fail)
- 증거: 테스트 결과
- 심각도(초안 당시): Minor. SMS 장애 중에 사용자가 3번 재시도하면, 장애가 끝나도 10분 동안 발송할 수 없다.
- 영향 범위: `POST /users/verification` (회원가입·비밀번호 변경)
- 분류: 제품 버그

## 재현 단계
1. SMS API가 실패하는 상태(가짜 키)에서 `POST /users/verification`을 보내면 500
2. 그래도 Redis에 `rate-limit:v1:verification-send-phone:*` 키가 생긴다.

## 기대 결과(논의 필요)
발송에 실패한 요청은 횟수에서 빼거나 따로 센다.

## 원인 (코드)
`shared/ratelimit/RateLimitAspect`가 `@Before` advice로 메서드 실행 전에 `rateLimitService.consume()`을 부른다. 그래서 발송 성공 여부와 상관없이 횟수가 올라간다. 정책 `VERIFICATION_SEND_PHONE`은 10분에 3회다.

## 확인할 것
3회 실패한 뒤 4번째 요청이 429인지 자동화로 확인
