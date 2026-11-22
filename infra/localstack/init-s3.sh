#!/bin/bash
# LocalStack ready.d 훅: 버킷 생성 + CORS.
# - 버킷 이름은 BE 의 BUCKET_NAME 과 같아야 한다 (Backend/init-s3.sh 와 동일한 이름).
# - 원서 사진·서류·공지 첨부는 BE 가 준 presigned URL 로 "브라우저가 직접" PUT 한다.
#   CORS 가 없으면 preflight 가 실패해 업로드가 막힌다 (docs/issues/ISSUE-003 참고).
set -euo pipefail
BUCKET="${BUCKET_NAME:-maru-s3-test-bucket}"
ORIGINS_JSON=$(echo "${CORS_ORIGINS:-http://localhost:13000,http://localhost:13001}" | awk -F, '{for(i=1;i<=NF;i++){printf "%s\"%s\"", (i>1?",":""), $i}}')

awslocal s3 mb "s3://${BUCKET}" || true
awslocal s3api put-bucket-cors --bucket "${BUCKET}" --cors-configuration "{
  \"CORSRules\": [{
    \"AllowedOrigins\": [${ORIGINS_JSON}],
    \"AllowedMethods\": [\"GET\", \"PUT\", \"HEAD\"],
    \"AllowedHeaders\": [\"*\"],
    \"ExposeHeaders\": [\"ETag\"],
    \"MaxAgeSeconds\": 3000
  }]
}"
echo "[init-s3] bucket=${BUCKET} origins=${ORIGINS_JSON}"
