#!/usr/bin/env bash
# 컨테이너 로그를 test-results/logs/ 에 저장 (실패 원인 조사용 증거)
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p test-results/logs
for s in backend user admin postgres redis localstack sms-mock; do
  bash scripts/compose.sh logs --no-color --timestamps "$s" > "test-results/logs/$s.log" 2>&1 || true
done
echo "[e2e] 컨테이너 로그를 test-results/logs/ 에 모읍니다"
