# 0005. 재현 가능한 스택: Docker 이미지 빌드 방식

- 상황: "빈 환경 + 문서" 만으로 같은 결과가 나와야 한다. 호스트의 Java/Node 버전 차이를 없애야 함.
- 결정: `infra/docker-compose.yml` 하나로 postgres / redis / localstack / sms-mock / backend / user / admin 7개 서비스를 띄운다.
  - BE·FE 이미지는 **빌드할 때 GitHub 에서 `commit-hash` 의 커밋을 fetch** 해서 만든다 (0003 결정 유지).
  - 커밋을 바꾸려면 `commit-hash` 한 곳만 고치면 된다. 이미지 태그도 커밋 해시라서 섞이지 않는다.

## Backend (`infra/backend.Dockerfile`)
| 선택지 | 결정 | 이유 |
|---|---|---|
| 레포의 `Dockerfile.dev` 사용 | ✗ | `openjdk:17` 기반인데 toolchain 은 Java 21 이고 `settings.gradle` 에 toolchain 자동 다운로드(foojay) 설정이 없음 → 컨테이너에 JDK 21 이 없어 빌드 실패 예상 (**코드로 판단, 직접 빌드해 보지는 않음**). `bootJar` 가 `asciidoctor → test` 에 의존해 이미지 빌드 중 BE 단위 테스트가 전부 돔. `-Dspring.profiles.active=dev` 고정 |
| 직접 작성 (temurin 21, `bootJar -x test -x asciidoctor`) | ✓ | E2E 대상은 "실행되는 서버". BE 단위 테스트는 BE 레포의 책임 |

- 스키마: `ddl-auto: validate` 인데 레포에 마이그레이션이 없다 → Hibernate 로 뽑은 DDL(`infra/seed/00-schema.generated.sql`)을 postgres 최초 기동 때 적용.
- 로그: `application.yml` 의 debug 설정은 `spring.logging` 아래에 있어 실제로 적용되지 않는다. 그래도 명시적으로 `LOGGING_LEVEL_ROOT=info`.

## Frontend (`infra/frontend.Dockerfile`)
- pnpm 모노레포 → 한 이미지에서 `turbo run build --filter=user --filter=admin` 후, compose 에서 `next start` 명령만 다르게 2개 서비스로 실행.
- `NEXT_PUBLIC_*` 는 **빌드 시점에 고정**된다 (rewrites 포함) → build arg. `NEXT_PUBLIC_BASE_URL=http://backend:8080` 은 브라우저가 아니라 **Next 서버가** BE 로 프록시하는 주소.
- Node 22 (FE CI 와 동일), pnpm 9.0.0 (`packageManager`).

## 포트
- 기본값을 1xxxx 로 둔다 (user 13000, admin 13001, BE 18080, DB 15432 ...). 개발 PC 에서 흔히 쓰는 3000/5432/8080 과 겹치지 않게.
- 데이터는 tmpfs/익명 저장소 → `npm run e2e:down` 하면 아무것도 남지 않는다.

## 결과
- 첫 빌드(캐시 없음) 3분 20초 — 이 PC·네트워크 기준, 로그: `docs/evidence/step3/first-build.log`. 이후 `up` 은 약 25초.
- 한계: 빌드할 때 GitHub·Maven·npm 레지스트리 접속이 필요하다.
