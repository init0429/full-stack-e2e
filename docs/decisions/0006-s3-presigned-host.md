# 0006. S3 presigned URL의 호스트 문제

## 문제
- 사진·서류 업로드는 BE가 만든 presigned URL로 브라우저가 S3에 직접 PUT한다.
- presigned URL의 호스트는 BE에 설정한 S3 endpoint가 된다.
  - BE 컨테이너 기준 주소(`http://localstack:4566`)로 서명하면 브라우저가 `localstack`이라는 이름을 모른다.
  - 브라우저 기준 주소(`http://localhost:4566`)로 서명하면 BE 컨테이너 안에서 `localhost`는 자기 자신이라 S3에 닿지 못한다.
- 서명에 Host가 들어가므로 URL을 중간에 바꿔치기할 수도 없다.

## 선택지
| 선택지 | 장점 | 단점 |
|---|---|---|
| Chromium `--host-resolver-rules`로 `localstack`을 127.0.0.1로 연결 | 간단 | Playwright에서만 재현된다. 사람이 일반 브라우저로 확인할 수 없음 |
| `localhost.localstack.cloud` (공개 DNS가 127.0.0.1을 돌려줌) | LocalStack 공식 방식 | 인터넷 DNS가 필요 |
| `s3.localhost` + Docker 네트워크 alias | 브라우저와 컨테이너가 같은 주소를 쓰고, 인터넷이 필요 없고, 일반 브라우저에서도 동작 | `*.localhost`를 루프백으로 해석하는 브라우저(Chromium)가 필요 |

## 결정: `SPRING_CLOUD_AWS_S3_ENDPOINT=http://s3.localhost:14566`
- 컨테이너 안: `s3.localhost`는 localstack 컨테이너의 네트워크 alias라서 Docker DNS가 localstack으로 연결한다.
- 브라우저: Chromium은 `*.localhost`를 항상 127.0.0.1로 해석하고, 포트 매핑 14566을 거쳐 localstack에 닿는다.
- LocalStack은 `GATEWAY_LISTEN=0.0.0.0:4566,0.0.0.0:14566`으로 두 포트에서 듣는다 (4566은 컨테이너 안 `awslocal`용). 안팎 포트가 같아야 서명이 맞는다.
- `s3.` 접두어를 쓰는 이유: LocalStack은 `<버킷>.localhost` 형태를 virtual-host 버킷으로 해석한다. `s3.`는 예외라서 path-style로 처리된다.
- 버킷 CORS는 user/admin 출처만 허용한다 (`infra/localstack/init-s3.sh`).

## 검증
- `U-FORM-01`: 사진 PUT 200, 서류 PDF PUT 200. BE가 그 사진으로 원서 PDF와 수험표 PDF를 만든다 (P3-01).
