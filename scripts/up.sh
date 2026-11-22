#!/usr/bin/env bash
# 전체 스택 빌드 + 기동 + healthcheck 통과까지 대기
#  - 첫 실행: BE/FE 를 GitHub 의 고정 커밋에서 빌드 (수 분 소요, 이후에는 캐시)
#  - DB/Redis/S3 는 tmpfs·익명 저장소 -> down 하면 데이터가 남지 않는다
set -euo pipefail
cd "$(dirname "$0")/.."
echo "[e2e] 대상 커밋: $(tr '\n' ' ' < commit-hash)"
bash scripts/compose.sh up -d --build --wait --wait-timeout 600
bash scripts/compose.sh ps --format 'table {{.Service}}\t{{.Status}}\t{{.Ports}}'
