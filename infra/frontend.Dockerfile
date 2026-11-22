# syntax=docker/dockerfile:1
# maruruuu(Frontend, pnpm 모노레포) 를 고정 커밋에서 빌드한다. user/admin 두 앱을 한 이미지에 빌드하고
# compose 에서 command 만 바꿔 각각 next start 한다.
#
# NEXT_PUBLIC_* 는 next build 시점에 번들/rewrites 에 고정된다 -> build arg 로 넘긴다.
# NEXT_PUBLIC_BASE_URL 은 "브라우저" 가 아니라 "Next 서버" 가 BE 로 프록시할 주소 (컨테이너 네트워크 기준 http://backend:8080).
FROM node:22-alpine
ARG FRONTEND_REPO=https://github.com/Bamdoliro/maruruuu.git
ARG FRONTEND_HASH
RUN apk add --no-cache git >/dev/null && npm install -g pnpm@9.0.0 --silent
WORKDIR /src
RUN test -n "$FRONTEND_HASH" \
 && git init -q . \
 && git remote add origin "$FRONTEND_REPO" \
 && git fetch -q --depth 1 origin "$FRONTEND_HASH" \
 && git checkout -q FETCH_HEAD \
 && git rev-parse HEAD > /FRONTEND_COMMIT
ENV HUSKY=0 NEXT_TELEMETRY_DISABLED=1 CI=1
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --reporter=silent

ARG NEXT_PUBLIC_BASE_URL=http://backend:8080
ARG NEXT_PUBLIC_TEST_ENABLED=false
ARG NEXT_PUBLIC_ADMISSION_GUIDELINES=
ARG NEXT_PUBLIC_ADMISSION_PHONE_NUMBERS=
ARG NEXT_PUBLIC_GOOGLE_ANALYTICS=
ENV NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_TEST_ENABLED=$NEXT_PUBLIC_TEST_ENABLED \
    NEXT_PUBLIC_ADMISSION_GUIDELINES=$NEXT_PUBLIC_ADMISSION_GUIDELINES \
    NEXT_PUBLIC_ADMISSION_PHONE_NUMBERS=$NEXT_PUBLIC_ADMISSION_PHONE_NUMBERS \
    NEXT_PUBLIC_GOOGLE_ANALYTICS=$NEXT_PUBLIC_GOOGLE_ANALYTICS
RUN pnpm turbo run build --filter=user --filter=admin --output-logs=errors-only
ENV NODE_ENV=production
