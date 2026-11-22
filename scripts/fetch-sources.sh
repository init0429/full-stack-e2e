#!/usr/bin/env bash
# 대상 BE/FE 소스를 commit-hash 에 적힌 커밋으로 받아 온다.
# Docker 실행(npm run e2e:up)에는 필요 없다. 이미지가 빌드될 때 같은 커밋을 스스로 받는다.
# 소스 코드를 읽거나 Step 2 수동 기동(infra/manual/README.md)을 따라 할 때만 쓴다.
#
# 사용: bash scripts/fetch-sources.sh [대상 폴더]   (기본값: E2E 레포의 상위 폴더)
#   결과: <대상 폴더>/Backend, <대상 폴더>/Frontend
set -euo pipefail
cd "$(dirname "$0")/.."
dest="${1:-..}"
# shellcheck disable=SC1091
source commit-hash

fetch() { # <폴더 이름> <레포 URL> <커밋>
  local dir="$dest/$1"
  if [ -d "$dir/.git" ]; then
    echo "[fetch] $dir 이 이미 있습니다. 커밋만 맞춥니다"
  else
    mkdir -p "$dir" && git -C "$dir" init -q && git -C "$dir" remote add origin "$2"
  fi
  git -C "$dir" fetch -q --depth 1 origin "$3"
  git -C "$dir" checkout -q --detach FETCH_HEAD
  echo "[fetch] $dir @ $(git -C "$dir" rev-parse --short HEAD)"
}

fetch Backend https://github.com/Bamdoliro/marubase.git "$BACKEND_HASH"
fetch Frontend https://github.com/Bamdoliro/maruruuu.git "$FRONTEND_HASH"
