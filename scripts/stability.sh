#!/usr/bin/env bash
# 안정성 검증 (docs/evidence/stability.md 의 표를 만드는 원본 데이터)
#  1) 전체 스위트 3회 연속 (매번 globalSetup 이 리셋)      -> 반복 실행 안정성
#  2) workers=1 / workers=6                                  -> 병렬도와 무관한지
#  3) P1 프로젝트 --repeat-each=3                            -> 같은 테스트 반복
#  4) 파일 순서 역순(--shard 대신 파일 목록을 뒤집어 실행)    -> 순서 의존성
# 결과 JSON 은 docs/evidence/stability/*.json 에 남긴다.
set -uo pipefail
cd "$(dirname "$0")/.."
OUT=${STABILITY_OUT:-docs/evidence/stability}
mkdir -p "$OUT"
run() {
  local name="$1"; shift
  echo "[stability] $name: npx playwright test $*"
  PLAYWRIGHT_JSON_OUTPUT_NAME="$OUT/$name.json" npx playwright test --reporter=json "$@" > /dev/null 2>&1
  node -e "const r=require('./$OUT/$name.json').stats;console.log('  ', JSON.stringify({expected:r.expected,unexpected:r.unexpected,flaky:r.flaky,skipped:r.skipped,sec:Math.round(r.duration/1000)}))"
}
run full-1
run full-2
run full-3
run workers-1 --workers=1
run workers-6 --workers=6
run repeat-3 --project=user-desktop --project=admin-desktop --project=api --project=resilience --repeat-each=3
FILES=$(ls tests/user/*.spec.ts tests/admin/*.spec.ts tests/api/*.spec.ts | sort -r | tr '\n' ' ')
run reverse-order --workers=1 $FILES
