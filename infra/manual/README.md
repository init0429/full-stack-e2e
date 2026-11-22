# infra/manual (Step 2 수동 기동용 파일)

사람이 손으로 전체 스택을 띄울 때 쓰는 파일이다. 자세한 순서와 이유는 `docs/setup-notes.md`에 있다.
Step 3에서 docker compose와 시드 스크립트로 자동화할 때 이 파일들을 재료로 썼다.

테스트를 돌리는 데는 이 폴더가 필요 없다. README 2장(`npm run e2e:up`, `npm run e2e`)만 따르면 된다. 아래는 Step 2를 직접 재현해 보고 싶을 때의 순서다.

## 준비물 (수동 기동에만 필요)
| 도구 | 버전 | 이유 |
|---|---|---|
| Java | 21 | BE `build.gradle`의 toolchain |
| Node.js / pnpm | 22 / 9.0.0 | FE CI와 `packageManager` 값 |
| Python | 3 | `sms-mock.py` |
| Docker + Compose v2 | 24 이상 | Postgres, Redis, LocalStack |

포트 3000, 3001, 3002, 4566, 5432, 6379, 8080, 9999가 비어 있어야 한다.

## 대상 소스 받기
이 레포에는 BE/FE 소스가 없다. 아래 명령이 `commit-hash`에 적힌 커밋으로 `../Backend`, `../Frontend`를 만든다 (E2E 레포 바로 위 폴더).
```bash
bash scripts/fetch-sources.sh          # 다른 위치에 받으려면: bash scripts/fetch-sources.sh <폴더>
```

| 파일 | 용도 |
|---|---|
| `compose.override.yml` | `Backend/docker-compose.local.yml` 위에 겹쳐 씀. LocalStack 4.4 고정, 버킷 CORS, healthcheck |
| `s3-cors.sh` | LocalStack ready 훅. 브라우저 presigned PUT에 필요한 버킷 CORS 설정 |
| `backend.env` | `Backend/.env` 템플릿 (로컬 더미 값, 항목별 이유 주석) |
| `user.env.local` / `admin.env.local` | `Frontend/apps/*/.env.local` 템플릿 |
| `sms-mock.py` | 가짜 nurigo SMS 서버 (:9999). 받은 문자는 `sms-outbox.log`에 기록 |
| `create-admin.sh` | API로 가입한 뒤 SQL로 ADMIN 승격 (기본값: 전화번호 `01011112222`, 비밀번호 `Admin1234!`) |
| `seed/00-schema.generated.sql` | Hibernate가 엔티티로 생성한 전체 스키마 |
| `seed/10-schedule-applying.sql` | 일정 프리셋 "원서 접수 중" (실행 시각 기준) |

## 빠른 순서 (E2E 레포 루트에서 실행)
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
