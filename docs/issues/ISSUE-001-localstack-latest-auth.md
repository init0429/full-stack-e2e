# ISSUE-001 `localstack:latest`가 auth token 없이 기동 실패

- 상태: 확정, 최종 심각도: Major
- 재현 테스트: 환경 기동. 자동화 환경은 `infra/docker-compose.yml`에서 4.4로 고정했고 `npm run e2e:up`이 성공한다.
- 증거: docs/setup-notes.md 1장 로그
- 심각도(초안 당시): Major. 로컬 개발·테스트 환경이 문서대로 뜨지 않는다.
- 영향 범위: Backend `docker-compose.local.yml`을 쓰는 모든 로컬 실행 (S3 기능 전부)
- 분류: 환경·설정

## 사전 조건
- `LOCALSTACK_AUTH_TOKEN` 없음. 2026-11-16 기준 `latest`는 LocalStack 2026.10.7

## 재현 단계
1. `cd Backend && docker compose -f docker-compose.local.yml up -d`
2. `docker logs maru.local.localstack`

## 기대 결과
LocalStack이 뜨고 `init-s3.sh`가 버킷을 만든다.

## 실제 결과
```
License activation failed! ... No credentials were found in the environment.
Please set the LOCALSTACK_AUTH_TOKEN variable ...
Localstack returning with exit code 55.
```

## 원인 / 메모
- 이미지 태그를 버전으로 고정하지 않고 `latest`를 써서 외부 정책 변경을 그대로 받는다.
- `localstack/localstack:4.4`는 토큰 없이 동작하는 것을 확인했고, `infra/manual/compose.override.yml`에서 이 버전으로 고정했다.

## 증거
- `docs/setup-notes.md` 1장
