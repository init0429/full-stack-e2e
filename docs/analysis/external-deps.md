# 외부 의존성

> TASK.md 는 "실제 대상 서비스" 를 요구하므로 **우리 코드(BE/FE)는 그대로 쓰고, 그 바깥(제3자 서비스)만** 필요한 만큼 대체한다.
> 각 선택은 Step 3 에서 `docs/decisions/` 에 "선택지 / 선택 / 이유 / 이 선택 때문에 검증하지 못하는 것" 으로 기록한다.

## 요약

| # | 의존성 | 누가 호출 | 쓰는 기능 | 로컬에서 실제 사용 가능? | 후보 (Step 2 에서 쓴 것 **굵게**) |
|---|---|---|---|---|---|
| 1 | SMS (nurigo/solapi SDK) | BE | 가입·비밀번호 인증번호, 설명회 신청 완료 문자, admin 단체 문자 | ✗ (유료 키, 실제 문자 발송) | **가짜 nurigo 서버 + 문자함 파일** / Redis 에서 코드 읽기 / 실제 키 |
| 2 | NEIS 학교 검색 | BE (`NeisClient`, URL 하드코딩) | 원서 3단계 학교 검색 | △ 키 없이 샘플 모드(최대 5건) | **실제 NEIS 샘플 모드** / 가짜 NEIS (URL 하드코딩이라 DNS·프록시 필요) |
| 3 | S3 | BE(presign, 읽기) + **브라우저(직접 PUT/GET)** | 증명사진, 제출 서류, 공지 첨부, 입학·서약서, PDF 생성 시 사진 | ✓ LocalStack | **LocalStack 4.4 + CORS** / MinIO |
| 4 | Daum(Kakao) 우편번호 | 브라우저 (`react-daum-postcode`) | 원서 2단계 보호자 주소 (필수) | ✓ 인터넷 필요 | **실제 사용** / `page.route` 로 가짜 스크립트 |
| 5 | Pretendard 폰트 CSS | 브라우저 (`cdn.jsdelivr.net`) | 전 화면 글꼴 | ✓ 인터넷 필요 | **실제 사용** / 차단(글꼴만 바뀜) |
| 6 | Google Analytics | 브라우저 (`googletagmanager.com`) | 방문 통계 | env 비우면 미사용 | **미사용 (`NEXT_PUBLIC_GOOGLE_ANALYTICS` 비움)** |
| 7 | 외부 링크 | 브라우저 (새 창) | 모집요강(`school.busanedu.net` 파일), 설문(`forms.gle`), 회사 소개 | 링크만 | 링크 주소·`target` 만 검증 |

## 1. SMS
- 코드: `infrastructure/message/SendMessageService` → `NurigoApp.initialize(key, secret, MESSAGE_API_DOMAIN)` → `POST {domain}/messages/v4/send` (단건), 다건 send
- 호출처와 실패 시 영향
  | 호출처 | 순서 | SMS 실패 시 |
  |---|---|---|
  | `SendVerificationUseCase` (가입/비밀번호) | 발송 → 성공 시 Redis 저장 | 500, **인증번호 미저장 → 가입·비밀번호 변경 불가**, rate limit 은 소모 (DRAFT-009) |
  | `AttendAdmissionFairUseCase` (설명회 신청) | `@Transactional` 안에서 신청 저장 → 발송 | 예외를 잡지 않음 → **신청 자체가 롤백될 가능성** (Step 5 확인) |
  | `SendMessageUseCase` (admin 단체 문자) | 다건 발송 | 500 |
- 대체 방식 비교
  | 방식 | 검증되는 것 | 못 하는 것 |
  |---|---|---|
  | 가짜 nurigo 서버 (`infra/manual/sms-mock.py`) | BE 의 실제 코드 경로 전체, 문자 내용(수신자·본문) 검증 가능 | 실제 통신사 발송, nurigo 인증·잔액 오류 |
  | Redis 에서 인증번호 직접 읽기 | 간단 | 발송 단계가 실패하므로 결국 mock 필요 (코드가 발송 성공 후에 저장) |
  | 실제 키 | 진짜 발송 | 비용·실번호 필요, 재현성 낮음, 비밀값 관리 |
- 실패 경로 테스트: mock 이 500 을 돌려주는 모드를 만들면 "SMS 장애 시 화면" 을 재현할 수 있다.

## 2. NEIS
- 코드: `@FeignClient(url = "https://open.neis.go.kr/hub")` — **설정으로 바꿀 수 없음**. 중학교·각종학교(중) 2번 호출 후 합침.
- 키별 동작 (Step 2 실측)
  | `NEIS_KEY` | NEIS 응답 | BE 응답 |
  |---|---|---|
  | 유효하지 않은 값 | `ERROR-290 인증키가 유효하지 않습니다` | **200 + 빈 목록** (DRAFT-005) |
  | 빈 값 | 정상 (샘플 모드, 최대 5건) | 200 + 결과 |
- 영향: 인터넷이 없거나 NEIS 장애면 학교를 고를 수 없어 **원서 3단계 진행이 막힐 가능성**. 테스트가 외부 상태에 따라 깨질 수 있음 → 테스트에서는 결과가 안정적인 검색어(예: "부산중") 사용, 실패 시 원인 구분이 되게 기록.
- 가짜로 바꾸려면 컨테이너 DNS 를 가로채야 함 (`extra_hosts` + TLS) → 비용이 큼. **실제 사용(샘플 모드) 권장**, 한계는 결정 문서에 기록.

## 3. S3 (LocalStack)
- BE `S3Config`: `spring.cloud.aws.s3.endpoint` 가 있으면 그 주소로, path-style. 버킷 `BUCKET_NAME`.
- **presigned URL 의 호스트 = BE 가 설정한 endpoint**. 브라우저가 그 주소로 직접 PUT/GET 한다.
  - 로컬: endpoint `http://localhost:4566` → 브라우저도 접근 가능 ✓
  - Step 3 Docker: BE 컨테이너가 `http://localstack:4566` 으로 서명하면 **브라우저는 `localstack` 호스트를 모름** → 업로드 실패. endpoint 를 브라우저 기준 주소로 맞추는 설계 필요
- 버킷 CORS 필요 (preflight). 운영 버킷 설정은 레포에 없음.
- LocalStack `latest` 는 토큰 필요 → 버전 고정 (DRAFT-001).
- 실패 경로: `page.route('**/maru-s3-test-bucket/**', r => r.abort())` 로 업로드 실패 재현 (DRAFT-003).

## 4. Daum 우편번호
- `react-daum-postcode@3.2.0` 기본 스크립트 `https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js`
- 팝업 공지: t1.daumcdn.net 도메인 종료, **2026-11-30 까지 t1.kakaocdn.net 으로 변경** (DRAFT-004)
- 보호자 주소는 필수 → 스크립트가 막히면 원서 작성 진행 불가 가능성
- 테스트: 실제 사용 1개 + `page.route` 로 도메인 차단 시 동작 1개

## 5. 폰트 / GA / 외부 링크
- Pretendard CSS 가 실패해도 기능 영향 없음. 단 네트워크 감시 fixture 에서 외부 요청 실패로 잡힐 수 있음 → allowlist 사유: "외부 CDN, 기능 무관"
- GA: env 를 비우면 스크립트 미삽입 → 테스트 트래픽이 통계에 섞이지 않음
- 모집요강은 `NEXT_PUBLIC_ADMISSION_GUIDELINES` 값으로 새 창 열기 (비우면 `/`)

## 6. Step 3 결정 목록
- [ ] SMS: 가짜 nurigo 서버를 compose 서비스로 (문자함 조회 API 추가 → 테스트가 HTTP 로 인증번호 읽기)
- [ ] NEIS: 실제 샘플 모드 사용 + 한계 기록
- [ ] S3: LocalStack 버전 고정, CORS, **브라우저/컨테이너 양쪽에서 같은 endpoint 주소**가 되게 (예: 호스트 포트 매핑 + `localhost` 서명)
- [ ] Daum 우편번호·폰트: 실제 사용, 차단 시나리오는 `page.route` 로 별도 테스트
- [ ] 네트워크 감시 allowlist 초안: `/api/forms/status` 404(원서 없음), `/api/form/draft` 404(초안 없음), 외부 폰트
