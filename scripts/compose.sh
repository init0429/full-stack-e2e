#!/usr/bin/env bash
# docker compose 공통 호출 (대상 커밋 = commit-hash, 포트 등 = .env)
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { grep -v '^#' .env.example | sed 's/ *#.*//' | grep . > .env; echo "[e2e] .env 가 없어 .env.example 로 만들었습니다"; }
exec docker compose --env-file commit-hash --env-file .env -f infra/docker-compose.yml "$@"
