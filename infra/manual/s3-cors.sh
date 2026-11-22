#!/bin/bash
# LocalStack ready.d 훅 (Backend/init-s3.sh 다음에 알파벳 순으로 실행됨)
# 원서 사진·서류는 BE가 준 presigned URL로 "브라우저가 직접" PUT 한다.
# 버킷에 CORS가 없으면 프리플라이트(OPTIONS)가 403이 되어 업로드 실패.
# 실제 운영 버킷의 CORS 설정은 레포에 없어 알 수 없으므로, 로컬 FE 출처만 허용한다.
awslocal s3api put-bucket-cors --bucket maru-s3-test-bucket --cors-configuration '{
  "CORSRules": [{
    "AllowedOrigins": ["http://localhost:3000", "http://localhost:3001", "http://localhost:3002"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }]
}'
