# 0006. S3 presigned URL 의 호스트 문제

## 문제
- 사진·서류 업로드는 BE 가 만든 presigned URL 로 **브라우저가 S3 에 직접 PUT** 한다.
- presigned URL 의 호스트 = BE 가 설정한 S3 endpoint.
  - BE 컨테이너 기준 주소(`http://localstack:4566`)로 서명하면 → 브라우저는 `localstack` 이라는 이름을 모른다.
  - 브라우저 기준 주소(`http://localhost:4566`)로 서명하면 → BE 컨테이너 안에서 `localhost` 는 자기 자신이라 S3 에 못 닿는다.
- 서명에 Host 가 포함되므로 URL 을 중간에 바꿔치기할 수도 없다.

## 선택지
| 선택지 | 장점 | 단점 |
|---|---|---|
| Chromium `--host-resolver-rules` 로 `localstack` → 127.0.0.1 | 간단 | Playwright 로만 재현됨. 사람이 일반 브라우저로 확인 불가 |
| `localhost.localstack.cloud` (공개 DNS 가 127.0.0.1) | LocalStack 공식 방식 | 인터넷 DNS 필요 |
| **`s3.localhost` + Docker 네트워크 alias** | 브라우저·컨테이너 모두 같은 주소, 인터넷 불필요, 일반 브라우저에서도 동작 | `*.localhost` 를 루프백으로 해석하는 브라우저(Chromium)가 필요 |

## 결정: `SPRING_CLOUD_AWS_S3_ENDPOINT=http://s3.localhost:14566`
- 컨테이너 안: `s3.localhost` 는 localstack 컨테이너의 네트워크 alias → Docker DNS 가 localstack 으로 연결.
- 브라우저: Chromium 은 `*.localhost` 를 항상 127.0.0.1 로 해석 → 포트 매핑 14566 → localstack.
- LocalStack 은 `GATEWAY_LISTEN=0.0.0.0:4566,0.0.0.0:14566` 로 두 포트에서 듣는다 (4566 은 컨테이너 안 `awslocal` 용). **안팎 포트가 같아야** 서명이 맞는다.
- `s3.` 접두어를 쓰는 이유: LocalStack 은 `<버킷>.localhost` 형태를 virtual-host 버킷으로 해석한다. `s3.` 는 예외라 path-style 로 처리된다.
- 버킷 CORS: user/admin 출처만 허용 (`infra/localstack/init-s3.sh`).

## 검증
- `U-FORM-01`: 사진 PUT 200, 서류 PDF PUT 200 → BE 가 그 사진으로 원서 PDF/수험표 PDF 생성 (P3-01).
