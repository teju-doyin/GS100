#!/usr/bin/env bash
# Two sessions add files to the same category at the same moment.
# 6 MB + 6 MB would exceed 10 MB; exactly one must succeed.
# Usage: PSQL="psql -h /tmp -p 5499 -U postgres -d t" ./test/concurrency_test.sh
set -u
PSQL=${PSQL:-psql}
APP=cccccccc-0000-0000-0000-000000000003
USER_ID=33333333-3333-3333-3333-333333333333

$PSQL -q <<SQL
insert into auth.users values ('$USER_ID','carol@example.com') on conflict do nothing;
delete from public.applications where id = '$APP';
insert into public.applications (id, owner_id) values ('$APP', '$USER_ID');
delete from storage.objects where name like '$APP/%';
insert into storage.objects (bucket_id, name, metadata) values
  ('evidence', '$APP/C4/a.pdf', '{"size": 6291456, "mimetype": "application/pdf"}'),
  ('evidence', '$APP/C4/b.pdf', '{"size": 6291456, "mimetype": "application/pdf"}');
SQL

run() {  # $1 = file name, $2 = seconds to hold the transaction open
  $PSQL -q -v ON_ERROR_STOP=1 <<SQL 2>&1 | grep -E "ERROR|^ok" | sed "s/^/[$1] /"
begin;
select set_config('request.jwt.claim.sub', '$USER_ID', true);
set local role authenticated;
insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
  values ('$APP', 'C4', 'file', '$1', '$APP/C4/$1');
select pg_sleep($2);
commit;
select 'ok';
SQL
}

run a.pdf 2 &
sleep 0.3
run b.pdf 0 &
wait

n=$($PSQL -tA -c "select count(*) from public.evidence_items where application_id = '$APP'")
if [ "$n" = "1" ]; then echo "PASS  concurrent uploads: exactly 1 of 2 accepted"; else echo "FAIL  concurrent uploads: $n accepted"; fi
