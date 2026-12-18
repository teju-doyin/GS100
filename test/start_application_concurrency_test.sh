#!/usr/bin/env bash
# Start application clicked twice at the same moment (two requests in flight).
# Both must get the same draft back, and only one draft may exist.
# Usage: PSQL="psql -h /tmp -p 5499 -U postgres -d t" ./test/start_application_concurrency_test.sh
set -u
PSQL=${PSQL:-psql}
USER_ID=a2000000-0000-0000-0000-000000000001
OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT

$PSQL -q <<SQL
delete from public.applications where owner_id = '$USER_ID';
insert into auth.users (id, is_anonymous) values ('$USER_ID', true) on conflict do nothing;
SQL

click() {  # $1 = label, $2 = seconds to hold the transaction open
  $PSQL -qtA -v ON_ERROR_STOP=1 > "$OUT/$1" 2>&1 <<SQL
begin;
select set_config('request.jwt.claim.sub', '$USER_ID', true) \g /dev/null
set local role authenticated;
select public.start_application();
select pg_sleep($2) \g /dev/null
commit;
SQL
}

click first 2 &
sleep 0.3
click second 0 &
wait

a=$(tr -d '[:space:]' < "$OUT/first"); b=$(tr -d '[:space:]' < "$OUT/second")
n=$($PSQL -tA -c "select count(*) from public.applications where owner_id = '$USER_ID' and status = 'draft'")
if [ -n "$a" ] && [ "$a" = "$b" ] && [ "$n" = "1" ]; then
  echo "PASS  double click at the same moment: both get the same draft, 1 draft"
else
  echo "FAIL  double click at the same moment: first=[$a] second=[$b] drafts=$n"
fi
