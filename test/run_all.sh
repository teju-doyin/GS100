#!/usr/bin/env bash
# Rebuilds a throwaway database, applies every migration in order, runs all tests.
# Usage: PGHOST=/tmp PGPORT=5499 PGUSER=postgres ./test/run_all.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${TEST_DB:-gs100_test}
P="psql -v ON_ERROR_STOP=1 -q"

$P -d postgres -c "drop database if exists $DB" >/dev/null
for r in anon authenticated service_role; do $P -d postgres -c "drop role if exists $r" >/dev/null; done
$P -d postgres -c "create database $DB" >/dev/null

$P -d $DB -f test/supabase_stubs.sql
for f in supabase/migrations/*.sql; do $P -d $DB -f "$f"; done
$P -d $DB -c "grant all on all tables in schema public to service_role" >/dev/null

for t in test/evidence_limits_test.sql test/save_and_resume_test.sql; do
  echo "== $t"
  $P -d $DB -f "$t" 2>&1 | grep -E "PASS|FAIL|INFO|ERROR" | sed -E 's/^psql:[^ ]* (NOTICE|ERROR):  //; s/^ +//'
done
echo "== test/concurrency_test.sh"
PSQL="psql -d $DB" ./test/concurrency_test.sh
