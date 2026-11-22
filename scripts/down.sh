#!/usr/bin/env bash
# 스택 종료 + 데이터 삭제 (볼륨까지). 이미지 캐시는 남는다.
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/compose.sh down -v --remove-orphans
