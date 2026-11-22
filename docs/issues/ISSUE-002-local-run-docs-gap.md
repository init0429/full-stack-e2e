# ISSUE-002 로컬 실행에 필요한 설정·문서 누락

- 상태: 확정, 최종 심각도: Major
- 재현 테스트: 환경 기동. 자동화 환경은 Hibernate DDL로 스키마를 넣고 `SPRING_CLOUD_AWS_S3_ENDPOINT`를 compose에 적었다.
- 증거: docs/setup-notes.md 표 #2~3
- 심각도(초안 당시): Major. "빈 환경 + 문서"만으로는 BE를 띄울 수 없다.
- 영향 범위: Backend 로컬 실행
- 분류: 문서·버전 불일치

## 항목
| # | 누락 | 결과 | 근거 |
|---|---|---|---|
| 1 | 전체 DB 스키마/마이그레이션 없음 | `ddl-auto: validate`라서 빈 DB에서는 `Schema-validation: missing table [tbl_admin_form_status_change_log]`로 부팅 실패 | `application.yml`, `scripts/`에는 일정 테이블 SQL만 있음 |
| 2 | `.env.example`에 S3 endpoint 없음 | LocalStack이 아니라 실제 AWS로 요청 | `S3Config`의 `@Value("${spring.cloud.aws.s3.endpoint:}")` |
| 3 | `.env.example`에 값 형식 안내 없음 | 예: `JWT_SECRET`은 32바이트 이상이어야 함 | `TokenService.getSigningKey()` |
| 4 | FE `apps/user/.env.example`에 `NEXT_PUBLIC_GOOGLE_ANALYTICS` 없음 | 코드는 읽는데 문서에는 없음 | `apps/user/src/app/layout.tsx` |
| 5 | BE README가 구버전 FE(marururu)로 링크 | 지금 BE와 호환되지 않는 FE로 안내 | Step 0 분석 |
| 6 | ADMIN 계정 생성 방법 없음 | 가입 API는 USER 고정이고, 개인정보가 암호화되어 SQL INSERT도 어려움 | `SignUpUserUseCase`, `User`(`StringEncryptedConverter`) |

## 재현 단계 (#1)
1. 빈 Postgres와 `.env`로 `./gradlew bootRun`

## 우회
`infra/manual/`에 스키마 생성 SQL, env 템플릿, `create-admin.sh`를 두었다. 자세한 내용은 `docs/setup-notes.md` 2장.
