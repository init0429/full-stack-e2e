# syntax=docker/dockerfile:1
# marubase(Backend) 를 고정 커밋에서 빌드한다 (docs/decisions/0003: "Docker 이미지 빌드 시 clone").
#
# Backend/Dockerfile.dev 를 쓰지 않는 이유 (docs/decisions/0005):
#  - openjdk:17 기반인데 build.gradle 의 toolchain 은 Java 21 -> 컨테이너 안에 JDK 21 이 없다
#  - bootJar 가 asciidoctor -> test 에 의존 -> 이미지 빌드 중에 BE 단위 테스트 전체가 돈다
#  - -Dspring.profiles.active=dev 고정
FROM eclipse-temurin:21-jdk AS build
ARG BACKEND_REPO=https://github.com/Bamdoliro/marubase.git
ARG BACKEND_HASH
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends git >/dev/null && rm -rf /var/lib/apt/lists/*
WORKDIR /src
RUN test -n "$BACKEND_HASH" \
 && git init -q . \
 && git remote add origin "$BACKEND_REPO" \
 && git fetch -q --depth 1 origin "$BACKEND_HASH" \
 && git checkout -q FETCH_HEAD \
 && git rev-parse HEAD > /BACKEND_COMMIT
# E2E 대상은 "실행되는 서버" 이므로 BE 단위 테스트와 API 문서 생성(asciidoctor)은 건너뛴다.
RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew bootJar -x test -x asciidoctor --no-daemon -q \
 && cp "$(ls build/libs/*.jar | grep -v plain | head -1)" /app.jar

FROM eclipse-temurin:21-jre
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends curl >/dev/null && rm -rf /var/lib/apt/lists/*
COPY --from=build /app.jar /app/app.jar
COPY --from=build /BACKEND_COMMIT /app/BACKEND_COMMIT
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
