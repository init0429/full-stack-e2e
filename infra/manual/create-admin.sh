#!/usr/bin/env bash
# Step 2 수동 기동용: ADMIN 계정 만들기
#
# 회원가입 API 는 항상 USER 로 저장한다(SignUpUserUseCase). ADMIN 을 만드는 API 는 없다.
# 이름·전화번호는 Jasypt 로 암호화되어 저장되므로 SQL INSERT 로 직접 만들기도 어렵다(키/salt 로 같은 암호문을 만들어야 함).
# -> "API 로 USER 가입 -> 방금 생긴 행만 SQL 로 ADMIN 승격" 방식.
#
# 전제: BE(:8080), sms-mock(:9999), postgres 컨테이너(maru.local.db) 가 떠 있음
# 사용: infra/manual/create-admin.sh [전화번호] [비밀번호] [이름]
set -euo pipefail

PHONE="${1:-01011112222}"
PASSWORD="${2:-Admin1234!}"
NAME="${3:-관리자}"
BE="${BE_URL:-http://localhost:8080}"
OUTBOX="$(cd "$(dirname "$0")" && pwd)/sms-outbox.log"
DB_NAME="${DB_NAME:-maru}"
PSQL=(docker exec -i maru.local.db psql -U bamdoliro -d "$DB_NAME" -v ON_ERROR_STOP=1 -tA)

echo "1) 인증번호 발송 요청"
curl -sf -X POST "$BE/users/verification" -H 'Content-Type: application/json' \
  -d "{\"phoneNumber\":\"$PHONE\",\"type\":\"SIGNUP\"}"

echo "2) 가짜 문자함에서 인증번호 읽기"
sleep 1
CODE=$(grep "to=$PHONE " "$OUTBOX" | tail -1 | grep -o '\[[0-9]\{6\}\]' | tr -d '[]')
echo "   code=$CODE"

echo "3) 인증번호 확인"
curl -sf -X PATCH "$BE/users/verification" -H 'Content-Type: application/json' \
  -d "{\"phoneNumber\":\"$PHONE\",\"code\":\"$CODE\",\"type\":\"SIGNUP\"}"

echo "4) 회원가입 (USER 로 저장됨)"
curl -sf -X POST "$BE/users" -H 'Content-Type: application/json' \
  -d "{\"phoneNumber\":\"$PHONE\",\"name\":\"$NAME\",\"password\":\"$PASSWORD\"}"

echo "5) 방금 생성된 행을 ADMIN 으로 승격"
"${PSQL[@]}" -c "UPDATE tbl_user SET authority = 'ADMIN' WHERE user_id = (SELECT max(user_id) FROM tbl_user) RETURNING user_id, authority;"

echo "done: $PHONE / $PASSWORD"
