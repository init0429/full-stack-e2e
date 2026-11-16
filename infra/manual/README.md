# infra/manual — Step 2 수동 기동용 파일

사람이 손으로 전체 스택을 띄울 때 쓰는 파일. 자세한 순서·이유는 `docs/setup-notes.md`.
Step 3 에서 docker compose + 시드 스크립트로 자동화할 때 이 파일들을 재료로 쓴다.

| 파일 | 용도 |
|---|---|
| `compose.override.yml` | `Backend/docker-compose.local.yml` 위에 겹침: LocalStack 4.4 고정, 버킷 CORS, healthcheck |
| `s3-cors.sh` | LocalStack ready 훅: 브라우저 presigned PUT 용 버킷 CORS |
| `backend.env` | `Backend/.env` 템플릿 (로컬 더미 값, 항목별 이유 주석) |
| `user.env.local` / `admin.env.local` | `Frontend/apps/*/.env.local` 템플릿 |
| `sms-mock.py` | 가짜 nurigo SMS 서버 (:9999). 받은 문자 → `sms-outbox.log` |
| `create-admin.sh` | API 가입 → SQL 로 ADMIN 승격 |
| `seed/00-schema.generated.sql` | Hibernate 가 엔티티로 생성한 전체 스키마 |
| `seed/10-schedule-applying.sql` | 일정 프리셋 "원서 접수 중" (실행 시각 기준) |

빠른 순서 (E2E/ 에서):
```bash
docker compose -f ../Backend/docker-compose.local.yml -f infra/manual/compose.override.yml up -d --wait
P="docker exec -i maru.local.db psql -U bamdoliro -d maru -v ON_ERROR_STOP=1 -q"
$P < infra/manual/seed/00-schema.generated.sql
$P < ../Backend/scripts/admission-schedule.sql
$P < infra/manual/seed/10-schedule-applying.sql
python3 infra/manual/sms-mock.py &                                   # 별도 터미널 권장
cp infra/manual/backend.env ../Backend/.env
(cd ../Backend && set -a && source .env && set +a && ./gradlew bootRun) # 별도 터미널
infra/manual/create-admin.sh
cp infra/manual/user.env.local ../Frontend/apps/user/.env.local
cp infra/manual/admin.env.local ../Frontend/apps/admin/.env.local
(cd ../Frontend && pnpm install --frozen-lockfile && pnpm build)
(cd ../Frontend/apps/user && pnpm exec next start -p 3002)            # 별도 터미널
(cd ../Frontend/apps/admin && pnpm exec next start -p 3001)           # 별도 터미널
```
