#!/usr/bin/env bash
# Rebuilds a throwaway database, applies every migration in order, runs all tests.
# Exits 1 if any test prints FAIL (and non-zero if a test file errors out).
# Usage: PGHOST=/tmp PGPORT=5499 PGUSER=postgres ./test/run_all.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${TEST_DB:-gs100_test}
P="psql -v ON_ERROR_STOP=1 -q"
LOG=$(mktemp)
trap 'rm -f "$LOG"' EXIT

$P -d postgres -c "drop database if exists $DB" >/dev/null
for r in anon authenticated service_role; do $P -d postgres -c "drop role if exists $r" >/dev/null; done
$P -d postgres -c "create database $DB" >/dev/null

$P -d $DB -f test/supabase_stubs.sql
for f in supabase/migrations/*.sql; do $P -d $DB -f "$f"; done
# No extra grants here: roles get exactly what the migrations grant, as on
# a hosted project. test/grants_test.sql checks those privileges.

for t in test/grants_test.sql test/evidence_limits_test.sql test/save_and_resume_test.sql test/application_answers_test.sql \
         test/one_draft_per_applicant_test.sql test/last_step_test.sql \
         test/step_progress_test.sql test/submit_application_test.sql; do
  echo "== $t"
  $P -d $DB -f "$t" 2>&1 | grep -E "PASS|FAIL|INFO|ERROR" | sed -E 's/^psql:[^ ]* (NOTICE|ERROR):  //; s/^ +//' | tee -a "$LOG"
done
for t in test/concurrency_test.sh test/start_application_concurrency_test.sh; do
  echo "== $t"
  PSQL="psql -d $DB" bash "$t" | tee -a "$LOG"
done

passed=$(grep -c '^PASS' "$LOG" || true)
failed=$(grep -c '^FAIL' "$LOG" || true)
echo "== $passed passed, $failed failed"
[ "$failed" -eq 0 ] || exit 1
