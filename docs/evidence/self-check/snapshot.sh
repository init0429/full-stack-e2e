#!/usr/bin/env bash
# 리셋 직후 상태 스냅샷: 시각·uuid 처럼 매번 달라지는 값은 빼고 비교 가능한 값만
P="docker compose -p maru-e2e exec -T postgres psql -U maru -d maru -At -c"
echo "# table row counts"
$P "select string_agg(format('%s=%s', relname, n), ' ' order by relname) from (select relname, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', relname), false, true, '')))[1]::text::int n from pg_stat_user_tables) t;" | tr ' ' '\n'
echo "# users by authority"; $P "select authority, count(*) from tbl_user group by 1 order by 1;"
echo "# schedule (active, year, 각 시각 - 현재 시각, 분 단위 반올림)"
$P "select active, admission_year, round(extract(epoch from application_form_start - (now() at time zone 'Asia/Seoul'))/60), round(extract(epoch from application_form_end - (now() at time zone 'Asia/Seoul'))/60), round(extract(epoch from announcement_of_first_pass - (now() at time zone 'Asia/Seoul'))/60), maintenance_start is null from tbl_admission_schedule;"
echo "# identity restart (다음 user_id)"; $P "select coalesce(max(user_id),0) from tbl_user;"
echo "# redis"; docker compose -p maru-e2e exec -T redis redis-cli -a maru --no-auth-warning --scan | sed -E 's/[0-9a-f-]{36}/<uuid>/; s/[0-9]{11}/<phone>/' | sort | uniq -c
echo "# sms outbox"; curl -s localhost:19999/outbox | python3 -c "import sys,json;d=json.load(sys.stdin);print(len(d.get('messages',d) if isinstance(d,dict) else d))"
