# 0005. 재현 가능한 스택: Docker 이미지 빌드 방식

- 상황: "빈 환경 + 문서"만으로 같은 결과가 나와야 한다. 호스트마다 다른 Java/Node 버전의 영향을 없애야 한다.
- 결정: `infra/docker-compose.yml` 하나로 postgres / redis / localstack / sms-mock / backend / user / admin 7개 서비스를 띄운다.
  - BE·FE 이미지는 빌드할 때 GitHub에서 `commit-hash`에 적힌 커밋을 fetch해서 만든다 (0003 결정 유지).
  - 커밋을 바꾸려면 `commit-hash` 한 곳만 고치면 된다. 이미지 태그도 커밋 해시라서 버전이 섞이지 않는다.

## Backend (`infra/backend.Dockerfile`)
| 선택지 | 결정 | 이유 |
|---|---|---|
| 레포의 `Dockerfile.dev` 사용 | 쓰지 않음 | `openjdk:17` 기반인데 toolchain은 Java 21이고, `settings.gradle`에 toolchain 자동 다운로드(foojay) 설정이 없다. 컨테이너에 JDK 21이 없어 빌드가 실패할 것으로 본다 (코드로 판단했고 직접 빌드해 보지는 않음). 또 `bootJar`가 `asciidoctor`와 `test`에 의존해서 이미지를 빌드하는 동안 BE 단위 테스트가 전부 돈다. `-Dspring.profiles.active=dev`도 고정되어 있다 |
| 직접 작성 (temurin 21, `bootJar -x test -x asciidoctor`) | 채택 | E2E가 검증하는 것은 "실행되는 서버"다. BE 단위 테스트는 BE 레포가 책임진다 |

- 스키마: `ddl-auto: validate`인데 레포에 마이그레이션이 없다. 그래서 Hibernate로 뽑은 DDL(`infra/seed/00-schema.generated.sql`)을 postgres가 처음 뜰 때 적용한다.
- 로그: `application.yml`의 debug 설정은 `spring.logging` 아래에 있어 실제로는 적용되지 않는다. 그래도 `LOGGING_LEVEL_ROOT=info`를 명시했다.

## Frontend (`infra/frontend.Dockerfile`)
- pnpm 모노레포라서 한 이미지에서 `turbo run build --filter=user --filter=admin`으로 빌드하고, compose에서는 `next start` 명령만 다르게 해서 서비스 2개로 띄운다.
- `NEXT_PUBLIC_*`는 빌드 시점에 고정되므로(rewrites 포함) build arg로 넘긴다. `NEXT_PUBLIC_BASE_URL=http://backend:8080`은 브라우저가 쓰는 주소가 아니라 Next 서버가 BE로 프록시할 때 쓰는 주소다.
- Node 22 (FE CI와 같음), pnpm 9.0.0 (`packageManager`).

## 포트
- 기본값은 1xxxx로 둔다 (user 13000, admin 13001, BE 18080, DB 15432 ...). 개발 PC에서 흔히 쓰는 3000/5432/8080과 겹치지 않게 하려는 것이다.
- 데이터는 tmpfs와 익명 저장소에 두므로 `npm run e2e:down`을 하면 아무것도 남지 않는다.

## 결과
- 캐시 없는 첫 빌드는 3분 20초 걸렸다 (이 PC와 네트워크 기준, 로그: `docs/evidence/step3/first-build.log`). 이후 `up`은 약 25초.
- 한계: 빌드할 때 GitHub, Maven, npm 레지스트리에 접속해야 한다.
