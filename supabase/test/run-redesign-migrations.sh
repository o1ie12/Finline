#!/usr/bin/env bash
# Test harness for the redesign migrations (21..30). Builds a throwaway
# Postgres cluster in a temp dir on its own port and socket, so it never
# touches a running server, the qidian_dev database or Supabase:
#
#   1. schema-legacy.sql + fixtures + the migrations setup-local-db.sh applies
#   2. baseline snapshot of the rows that already exist
#   3. 21..25 up; new tables, columns, indexes and RLS present; old rows intact
#   4. behaviour: unique indexes, defaults, checks, foreign keys, cascades
#   5. every down file in reverse; all of it gone; old rows still intact
#   6. up again, then up a second time (idempotent), then down twice
#   7. stop the cluster and delete the temp dir (also on failure)
#
# Usage: supabase/test/run-redesign-migrations.sh
# Env:   PGBIN (default /opt/homebrew/bin), PORT (default 55432)
set -euo pipefail

PGBIN="${PGBIN:-/opt/homebrew/bin}"
PORT="${PORT:-55432}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SUPA="$(dirname "$HERE")"

# /tmp, not $TMPDIR: the Unix socket lives in this dir, and macOS caps a
# socket path near 104 bytes, which a long $TMPDIR can exceed.
TMP="$(mktemp -d /tmp/finline-mig.XXXXXX)"
DB=redesign_test
PSQL="$PGBIN/psql -X -q -v ON_ERROR_STOP=1 -h $TMP -p $PORT -U postgres -d $DB"
FAILS=0
export PGCLIENTENCODING=UTF8
# The re-runs below exist to prove "already exists, skipping"; no need to
# print each one.
export PGOPTIONS="-c client_min_messages=warning"

cleanup() {
  if [ -f "$TMP/data/postmaster.pid" ]; then
    "$PGBIN/pg_ctl" -D "$TMP/data" -m fast -w stop >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP"
}
trap cleanup EXIT

banner() { printf '\n\033[1m── %s\033[0m\n' "$1"; }
q() { $PSQL -At -c "$1"; }
pass() { printf '  PASS  %s\n' "$1"; }
fail() { printf '  FAIL  %s\n' "$1"; FAILS=$((FAILS + 1)); }
expect() { # expect <label> <expected> <sql>
  local got
  got="$(q "$3")"
  if [ "$got" = "$2" ]; then pass "$1"; else fail "$1 (expected '$2', got '$got')"; fi
}
expect_error() { # expect_error <label> <sqlstate> <sql>
  local out
  if out="$($PSQL -v VERBOSITY=verbose -c "$3" 2>&1)"; then
    fail "$1 (statement succeeded)"
  elif printf '%s' "$out" | grep -q "$2"; then
    pass "$1 ($2)"
  else
    fail "$1 (wrong error: $(printf '%s' "$out" | head -1))"
  fi
}
apply() { $PSQL -f "$SUPA/$1" >/dev/null; echo "  applied $1"; }

UPS=(
  migration-21-life-game-saves.sql
  migration-22-student-avatar.sql
  migration-23-daily-activity.sql
  migration-24-task-results.sql
  migration-25-class-life-rooms.sql
  migration-26-line-completions-rls.sql
  migration-27-class-room-limits.sql
  migration-28-life-context.sql
  migration-29-rate-limits.sql
  migration-30-score-ledger.sql
)
DOWNS=(
  migration-30-score-ledger-down.sql
  migration-29-rate-limits-down.sql
  migration-28-life-context-down.sql
  migration-27-class-room-limits-down.sql
  migration-26-line-completions-rls-down.sql
  migration-25-class-life-rooms-down.sql
  migration-24-task-results-down.sql
  migration-23-daily-activity-down.sql
  migration-22-student-avatar-down.sql
  migration-21-life-game-saves-down.sql
)

# Rows that exist before the redesign, projected onto their pre-redesign
# columns so an added column does not change the checksum.
SNAPSHOT_SQL="
select 'students', count(*), md5(coalesce(string_agg(concat_ws('|', id, name, school, grade, access_code, google_uid, points_total, mode, profile::text), ',' order by id), '')) from students
union all select 'class_rooms', count(*), md5(coalesce(string_agg(concat_ws('|', id, code, host_token, line_slug, line_id, status, started_at), ',' order by id), '')) from class_rooms
union all select 'class_participants', count(*), md5(coalesce(string_agg(concat_ws('|', id, room_id, display_name, score, total_ms, submitted_at), ',' order by id), '')) from class_participants
union all select 'simulation_runs', count(*), md5(coalesce(string_agg(concat_ws('|', id, student_id, line_slug, kind, outcome_summary::text), ',' order by id), '')) from simulation_runs
union all select 'line_tests', count(*), md5(coalesce(string_agg(concat_ws('|', id, student_id, line_slug, phase, score, total), ',' order by id), '')) from line_tests
union all select 'module_progress', count(*), md5(coalesce(string_agg(concat_ws('|', id, student_id, module_number, quiz_score), ',' order by id), '')) from module_progress
union all select 'coach_messages', count(*), md5(coalesce(string_agg(concat_ws('|', id, message), ',' order by id), '')) from coach_messages
union all select 'line_completions', count(*), md5(coalesce(string_agg(concat_ws('|', id, student_id, line_slug), ',' order by id), '')) from line_completions
union all select 'lines', count(*), md5(coalesce(string_agg(concat_ws('|', id, slug, title_zh), ',' order by id), '')) from lines
order by 1;"

compare_snapshot() { # compare_snapshot <label>
  q "$SNAPSHOT_SQL" > "$TMP/snap-now.txt"
  if diff -q "$TMP/snap-before.txt" "$TMP/snap-now.txt" >/dev/null; then
    pass "$1: pre-existing rows identical ($(wc -l < "$TMP/snap-now.txt" | tr -d ' ') tables checked)"
  else
    fail "$1: pre-existing rows changed"
    diff "$TMP/snap-before.txt" "$TMP/snap-now.txt" || true
  fi
}

assert_up_state() { # assert_up_state <label>
  local t
  for t in life_game_saves daily_activity task_results; do
    expect "$1: table $t exists" "$t" "select to_regclass('public.$t');"
    expect "$1: RLS enabled on $t" "t" "select relrowsecurity from pg_class where oid='public.$t'::regclass;"
    expect "$1: no policies on $t" "0" "select count(*) from pg_policies where tablename='$t';"
  done
  expect "$1: RLS enabled on line_completions (migration 26)" "t" \
    "select relrowsecurity from pg_class where oid='public.line_completions'::regclass;"
  expect "$1: index life_game_saves_solo (partial, unique)" "t|t" \
    "select i.indisunique, i.indpred is not null from pg_index i where i.indexrelid='public.life_game_saves_solo'::regclass;"
  expect "$1: index life_game_saves_team (partial, unique)" "t|t" \
    "select i.indisunique, i.indpred is not null from pg_index i where i.indexrelid='public.life_game_saves_team'::regclass;"
  expect "$1: index task_results_student_task_set_idx" "task_results_student_task_set_idx" \
    "select to_regclass('public.task_results_student_task_set_idx');"
  expect "$1: daily_activity primary key (student_id, day)" "student_id,day" \
    "select string_agg(a.attname, ',' order by k.ord) from pg_constraint c cross join unnest(c.conkey) with ordinality k(attnum, ord) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum where c.conrelid='public.daily_activity'::regclass and c.contype='p';"
  expect "$1: students.avatar jsonb null" "jsonb|YES" \
    "select data_type, is_nullable from information_schema.columns where table_name='students' and column_name='avatar';"
  expect "$1: class_rooms.kind text not null default 'quiz'" "NO|'quiz'::text" \
    "select is_nullable, column_default from information_schema.columns where table_name='class_rooms' and column_name='kind';"
  expect "$1: class_rooms.seed bigint null" "bigint|YES" \
    "select data_type, is_nullable from information_schema.columns where table_name='class_rooms' and column_name='seed';"
  expect "$1: class_participants.team text null" "text|YES" \
    "select data_type, is_nullable from information_schema.columns where table_name='class_participants' and column_name='team';"
  expect "$1: existing rooms read as quiz, seed null" "0" \
    "select count(*) from class_rooms where kind <> 'quiz' or seed is not null;"
  expect "$1: existing participants have no team" "0" "select count(*) from class_participants where team is not null;"
  expect "$1: existing students have no avatar" "0" "select count(*) from students where avatar is not null;"
  # migration 27 (spec 12 TCH-5)
  expect "$1: class_rooms.host_student_id uuid null" "uuid|YES" \
    "select data_type, is_nullable from information_schema.columns where table_name='class_rooms' and column_name='host_student_id';"
  expect "$1: class_rooms.last_active_at not null, default now()" "NO|now()" \
    "select is_nullable, column_default from information_schema.columns where table_name='class_rooms' and column_name='last_active_at';"
  expect "$1: class_participants.answers jsonb null" "jsonb|YES" \
    "select data_type, is_nullable from information_schema.columns where table_name='class_participants' and column_name='answers';"
  expect "$1: table class_join_attempts exists" "class_join_attempts" "select to_regclass('public.class_join_attempts');"
  expect "$1: RLS enabled on class_join_attempts, no policies" "t|0" \
    "select relrowsecurity, (select count(*) from pg_policies where tablename='class_join_attempts') from pg_class where oid='public.class_join_attempts'::regclass;"
  expect "$1: index class_rooms_host_open_idx (partial)" "t" \
    "select i.indpred is not null from pg_index i where i.indexrelid='public.class_rooms_host_open_idx'::regclass;"
  expect "$1: existing rooms have no host, no marks on participants" "0|0" \
    "select (select count(*) from class_rooms where host_student_id is not null), (select count(*) from class_participants where answers is not null);"
  # migration 28 (人生 context)
  local tbl
  for tbl in task_results simulation_runs line_tests; do
    expect "$1: $tbl.context text not null default 'course'" "NO|'course'::text" \
      "select is_nullable, column_default from information_schema.columns where table_name='$tbl' and column_name='context';"
    expect "$1: one ${tbl}_context_check" "1" "select count(*) from pg_constraint where conname='${tbl}_context_check';"
  done
  expect "$1: existing runs and tests read as course" "0|0" \
    "select (select count(*) from simulation_runs where context <> 'course'), (select count(*) from line_tests where context <> 'course');"
  # migration 29 (rate limits)
  expect "$1: table rate_limit_hits exists" "rate_limit_hits" "select to_regclass('public.rate_limit_hits');"
  expect "$1: RLS enabled on rate_limit_hits, no policies" "t|0" \
    "select relrowsecurity, (select count(*) from pg_policies where tablename='rate_limit_hits') from pg_class where oid='public.rate_limit_hits'::regclass;"
  expect "$1: rate_limit_hits primary key (key, window_start)" "key,window_start" \
    "select string_agg(a.attname, ',' order by k.ord) from pg_constraint c cross join unnest(c.conkey) with ordinality k(attnum, ord) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum where c.conrelid='public.rate_limit_hits'::regclass and c.contype='p';"
  expect "$1: function rate_limit_hit exists" "1" "select count(*) from pg_proc where proname='rate_limit_hit';"
  # migration 30 (score ledger)
  local lt
  for lt in task_first_answers score_events student_badges; do
    expect "$1: RLS on $lt, no policies" "t|0" \
      "select relrowsecurity, (select count(*) from pg_policies where tablename='$lt') from pg_class where oid='public.$lt'::regclass;"
  done
  expect "$1: task_results gains passed, clean_first_try, elapsed_ms" "3" \
    "select count(*) from information_schema.columns where table_name='task_results' and column_name in ('passed','clean_first_try','elapsed_ms');"
  expect "$1: unique attempt index" "1" "select count(*) from pg_indexes where indexname='task_results_attempt_key' and indexdef like '%UNIQUE%';"
  expect "$1: one partial unique index on score_events" "1" "select count(*) from pg_indexes where indexname='score_events_once' and indexdef like '%WHERE%';"
  expect "$1: ledger functions exist" "2" "select count(*) from pg_proc where proname in ('ledger_station_clear','ledger_badge');"
  expect "$1: every ledger foreign key cascades" "c|c|c" \
    "select string_agg(confdeltype::text, '|' order by conrelid::regclass::text) from pg_constraint where contype='f' and conrelid in ('public.task_first_answers'::regclass, 'public.score_events'::regclass, 'public.student_badges'::regclass);"
}

assert_down_state() { # assert_down_state <label>
  local t
  for t in life_game_saves daily_activity task_results; do
    expect "$1: table $t gone" "" "select to_regclass('public.$t');"
  done
  expect "$1: students.avatar gone" "f" "select exists (select 1 from information_schema.columns where table_name='students' and column_name='avatar');"
  expect "$1: class_rooms.kind gone" "f" "select exists (select 1 from information_schema.columns where table_name='class_rooms' and column_name='kind');"
  expect "$1: class_rooms.seed gone" "f" "select exists (select 1 from information_schema.columns where table_name='class_rooms' and column_name='seed');"
  expect "$1: class_participants.team gone" "f" "select exists (select 1 from information_schema.columns where table_name='class_participants' and column_name='team');"
  expect "$1: class_rooms_kind_check gone" "0" "select count(*) from pg_constraint where conname='class_rooms_kind_check';"
  expect "$1: class_rooms.host_student_id gone" "f" "select exists (select 1 from information_schema.columns where table_name='class_rooms' and column_name='host_student_id');"
  expect "$1: class_rooms.last_active_at gone" "f" "select exists (select 1 from information_schema.columns where table_name='class_rooms' and column_name='last_active_at');"
  expect "$1: class_participants.answers gone" "f" "select exists (select 1 from information_schema.columns where table_name='class_participants' and column_name='answers');"
  expect "$1: table class_join_attempts gone" "" "select to_regclass('public.class_join_attempts');"
  local tbl
  for tbl in task_results simulation_runs line_tests; do
    expect "$1: $tbl.context gone" "f" "select exists (select 1 from information_schema.columns where table_name='$tbl' and column_name='context');"
  done
  expect "$1: table rate_limit_hits gone" "" "select to_regclass('public.rate_limit_hits');"
  expect "$1: function rate_limit_hit gone" "0" "select count(*) from pg_proc where proname='rate_limit_hit';"
  for tbl in task_first_answers score_events student_badges; do
    expect "$1: table $tbl gone" "" "select to_regclass('public.$tbl');"
  done
  expect "$1: ledger functions gone" "0" "select count(*) from pg_proc where proname in ('ledger_station_clear','ledger_badge');"
}

banner "throwaway cluster in $TMP (port $PORT)"
"$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust -E UTF8 --no-locale >/dev/null
# LC_ALL: on macOS the postmaster refuses to start ("became multithreaded
# during startup") when the inherited locale is not one it can load.
LC_ALL=C "$PGBIN/pg_ctl" -D "$TMP/data" -l "$TMP/server.log" \
  -o "-p $PORT -k $TMP -c listen_addresses=''" -w start >/dev/null \
  || { cat "$TMP/server.log"; exit 1; }
"$PGBIN/createdb" -h "$TMP" -p "$PORT" -U postgres "$DB"
q "select version();"

banner "1. build to the state setup-local-db.sh produces"
apply schema-legacy.sql
$PSQL -f "$HERE/fixture-seed.sql" >/dev/null; echo "  applied test/fixture-seed.sql"
for m in \
  migration-08-lines-identity.sql \
  migration-10-simulation-kind.sql \
  migration-11-student-mode.sql \
  migration-12-student-profile.sql \
  migration-13-career-line.sql \
  migration-14-xiaofei-title.sql \
  migration-15-capstone-line.sql \
  migration-16-line-slug-fk.sql \
  migration-17-line-slug-no-default.sql \
  migration-18-split-adjust-0050.sql \
  migration-19-line-test-bank-version.sql \
  migration-20-line-completions.sql; do
  apply "$m"
done
# The fixtures have no class participant; add one so the new team column is
# exercised against a row that predates it.
q "insert into class_participants (id, room_id, display_name, score)
   select '99999999-0000-0000-0000-000000000001', id, '舊同學', 3 from class_rooms where code='ROOM01';" >/dev/null
expect "caiwujuece is a seeded line (life rooms use it as line_slug)" "1" \
  "select count(*) from lines where slug='caiwujuece';"

banner "2. baseline snapshot"
q "$SNAPSHOT_SQL" | tee "$TMP/snap-before.txt"

banner "3. up 21..30"
for m in "${UPS[@]}"; do apply "$m"; done
assert_up_state "up"
compare_snapshot "up"

banner "4. behaviour"
S1=11111111-1111-1111-1111-111111111111
S2=22222222-2222-2222-2222-222222222222
S3=33333333-3333-3333-3333-333333333333
q "insert into life_game_saves (student_id, state, seed) values ('$S1', '{\"version\":1}', 4294967295);" >/dev/null
pass "solo save inserted (seed holds a full uint32)"
expect_error "second solo save for one student rejected" 23505 \
  "insert into life_game_saves (student_id, state, seed) values ('$S1', '{}', 1);"
q "insert into life_game_saves (student_id, class_team_id, state, seed) values ('$S1', 'room-x:A', '{}', 7);" >/dev/null
pass "same student can also captain a team save"
expect_error "second save for one team rejected" 23505 \
  "insert into life_game_saves (student_id, class_team_id, state, seed) values ('$S2', 'room-x:A', '{}', 7);"
q "insert into life_game_saves (student_id, class_team_id, state, seed) values ('$S2', 'room-x:B', '{}', 7);" >/dev/null
pass "another team in the same room gets its own save"
expect "state_version defaults to 1; updated_at set" "1|t" \
  "select state_version, updated_at is not null from life_game_saves where student_id='$S2';"
expect "prefix lookup finds both teams of room-x" "2" \
  "select count(*) from life_game_saves where class_team_id like 'room-x:%';"
expect "optimistic update with a stale updated_at matches nothing" "0" \
  "with u as (update life_game_saves set state='{\"v\":2}', updated_at=now() where class_team_id='room-x:B' and updated_at='2000-01-01' returning 1) select count(*) from u;"

q "insert into daily_activity (student_id, day) values ('$S1', '2026-10-17');" >/dev/null
expect "daily_activity.actions defaults to 0" "0" "select actions from daily_activity where student_id='$S1';"
expect_error "one row per student per day" 23505 \
  "insert into daily_activity (student_id, day, actions) values ('$S1', '2026-10-17', 1);"
q "insert into daily_activity (student_id, day, actions) values ('$S1', '2026-10-17', 1)
   on conflict (student_id, day) do update set actions = daily_activity.actions + 1;" >/dev/null
expect "upsert increments" "1" "select actions from daily_activity where student_id='$S1' and day='2026-10-17';"

q "insert into task_results (student_id, line_slug, station_id, task_set_id, kind, score, total, result)
   values ('$S1', 'xinyong', 4, 'xinyong-4', 'xinyong_bank_v1', 2.5, 3, '{\"steps\":[]}');" >/dev/null
expect "task_results: attempt defaults to 1, fractional score kept" "1|2.5" \
  "select attempt, score from task_results where student_id='$S1';"
expect_error "task_results.line_slug must be a real line" 23503 \
  "insert into task_results (student_id, line_slug, task_set_id, kind, score, total, result)
   values ('$S1', 'no-such-line', 't', 'k', 0, 1, '{}');"

q "insert into class_rooms (code, host_token, line_slug) values ('QUIZNEW', 'tok-q', 'touzi');" >/dev/null
expect "an old-style room insert (no kind) is a quiz" "quiz" "select kind from class_rooms where code='QUIZNEW';"
q "insert into class_rooms (code, host_token, line_slug, line_id, kind, seed)
   select 'LIFE01', 'tok-l', slug, id, 'life', 123456789 from lines where slug='caiwujuece';" >/dev/null
pass "life room inserted on caiwujuece with a seed"
expect_error "kind outside quiz/life rejected" 23514 \
  "insert into class_rooms (code, host_token, line_slug, kind) values ('BAD01', 'tok-b', 'touzi', 'bogus');"
q "insert into class_participants (room_id, display_name) select id, '舊路徑' from class_rooms where code='LIFE01';
   insert into class_participants (room_id, display_name, team) select id, '新路徑', 'A' from class_rooms where code='LIFE01';" >/dev/null
expect "participants join with and without a team" "1|1" \
  "select count(*) filter (where team is null), count(*) filter (where team = 'A') from class_participants p join class_rooms r on r.id=p.room_id where r.code='LIFE01';"

q "insert into life_game_saves (student_id, state, seed) values ('$S3', '{}', 1);
   insert into daily_activity (student_id, day, actions) values ('$S3', '2026-10-16', 2);
   insert into task_results (student_id, line_slug, task_set_id, kind, score, total, result) values ('$S3', 'qixin', 't', 'k', 1, 1, '{}');" >/dev/null
expect "cascade: deleting a student removes their saves, activity and results" "0|0|0" "
  begin;
  delete from simulation_runs where student_id='$S3';
  delete from line_tests where student_id='$S3';
  delete from students where id='$S3';
  select (select count(*) from life_game_saves where student_id='$S3'),
         (select count(*) from daily_activity where student_id='$S3'),
         (select count(*) from task_results where student_id='$S3');
  rollback;"

# migration 29: the counter is atomic and per window.
W1="2026-12-05 03:00:00+00"
W2="2026-12-05 03:15:00+00"
expect "rate_limit_hit counts 1, 2, 3 in one window" "1|2|3" \
  "select string_agg(n::text, '|' order by i) from (select i, public.rate_limit_hit('login-ip:abc', '$W1') n from generate_series(1,3) i) t;"
expect "a new window starts again at 1" "1" "select public.rate_limit_hit('login-ip:abc', '$W2');"
expect "another key in the same window is its own count" "1" "select public.rate_limit_hit('signup-ip:abc', '$W1');"
# 20 parallel sessions on one key: no lost update.
for i in $(seq 1 20); do $PSQL -At -c "select public.rate_limit_hit('race:abc', '$W1');" >/dev/null & done
wait
expect "20 parallel hits on one key count 20" "20" "select hits from rate_limit_hits where key='race:abc';"
q "insert into rate_limit_hits (key, window_start, hits) values ('old:abc', now() - interval '3 days', 9);" >/dev/null
q "select public.rate_limit_hit('sweep:' || i, '$W1') from generate_series(1,400) i;" >/dev/null
expect "old windows are swept by later calls" "0" "select count(*) from rate_limit_hits where key='old:abc';"
q "create role ratelimit_probe nologin;" >/dev/null
expect "a role without a grant cannot call rate_limit_hit" "f" \
  "select has_function_privilege('ratelimit_probe', 'public.rate_limit_hit(text, timestamptz)', 'execute');"
q "drop role ratelimit_probe;" >/dev/null
q "delete from rate_limit_hits;" >/dev/null

# migration 30: one row per attempt, the ledger's cap and keys, the backfill.
q "drop index task_results_attempt_key;
   insert into task_results (student_id, line_slug, task_set_id, kind, score, total, attempt, result, created_at) values
     ('$S2', 'qixin', 'dup.v1', 'k', 1, 1, 1, '{}', '2026-12-01 01:00+00'),
     ('$S2', 'qixin', 'dup.v1', 'k', 1, 1, 1, '{}', '2026-12-01 01:00:01+00'),
     ('$S2', 'qixin', 'dup.v1', 'k', 1, 1, 2, '{}', '2026-12-01 01:05+00'),
     ('$S2', 'qixin', 'solo.v1', 'k', 1, 1, 1, '{}', '2026-12-01 02:00+00');" >/dev/null
apply migration-30-score-ledger.sql
expect "duplicate attempts renumbered 1, 2, 3 in time order" "1|2|3" \
  "select string_agg(attempt::text, '|' order by created_at) from task_results where task_set_id='dup.v1';"
expect "a task with no duplicates keeps its number" "1" "select attempt from task_results where task_set_id='solo.v1';"
expect_error "a second row with the same attempt number is rejected" 23505 \
  "insert into task_results (student_id, line_slug, task_set_id, kind, score, total, attempt, result) values ('$S2', 'qixin', 'solo.v1', 'k', 1, 1, 1, '{}');"
expect_error "elapsed_ms cannot be negative" 23514 \
  "update task_results set elapsed_ms = -1 where task_set_id='solo.v1';"

q "insert into task_first_answers (student_id, task_set_id, step_id, correct) values ('$S1', 't.v1', 's1', false)
   on conflict do nothing;
   insert into task_first_answers (student_id, task_set_id, step_id, correct) values ('$S1', 't.v1', 's1', true)
   on conflict do nothing;" >/dev/null
expect "only the first answer to a step is kept" "f" "select correct from task_first_answers where student_id='$S1' and step_id='s1';"

D1=2026-12-07; MON=2026-12-07
expect "clears 1..3 count, the 4th of the day does not" "t|t|t|f" \
  "select string_agg(c::text, '|' order by i) from (select i, case public.ledger_station_clear('$S1', 'station:' || i, now(), '$D1', '$MON', 3) when true then 't' else 'f' end c from generate_series(1,4) i) x;"
expect "the same station again writes nothing (null)" "null|4" \
  "select coalesce(public.ledger_station_clear('$S1', 'station:1', now(), '2026-12-08', '$MON', 3)::text, 'null'), (select count(*) from score_events where student_id='$S1' and kind='station_clear');"
expect "a new Taipei day counts again" "t" "select public.ledger_station_clear('$S1', 'station:9', now(), '2026-12-08', '$MON', 3);"
expect_error "week_start must be a Monday" 23514 \
  "insert into score_events (student_id, kind, ref, week_start, day) values ('$S1', 'reset', 'r', '2026-12-06', '2026-12-06');"
# 12 parallel clears for one student on one day: exactly 3 count.
for i in $(seq 1 12); do $PSQL -At -c "select public.ledger_station_clear('$S2', 'station:p$i', now(), '2026-12-09', '$MON', 3);" >/dev/null & done
wait
expect "12 clears at once: 12 recorded, exactly 3 count" "12|3" \
  "select count(*), count(*) filter (where counts) from score_events where student_id='$S2' and kind='station_clear';"

expect "a new 徽章 returns true, then false" "true|false" \
  "select public.ledger_badge('$S1', 'ef3', now(), '$D1', '$MON')::text || '|' || public.ledger_badge('$S1', 'ef3', now(), '$D1', '$MON')::text;"
expect "one badge row and one event for it" "1|1" \
  "select (select count(*) from student_badges where student_id='$S1' and badge_id='ef3'), (select count(*) from score_events where student_id='$S1' and kind='milestone' and ref='ef3');"
q "insert into score_events (student_id, kind, ref, week_start, day) values ('$S1', 'reset', 'life', '$MON', '$D1'), ('$S1', 'reset', 'life', '$MON', '$D1');" >/dev/null
expect "resets are not unique" "2" "select count(*) from score_events where student_id='$S1' and kind='reset';"

q "insert into life_game_saves (student_id, state, seed, updated_at) values ('$S2', '{\"story\":{\"milestones\":[\"firstPay\",\"scamRefused\",\"ef3\"]}}', 2, '2026-11-29 16:30+00');
   update life_game_saves set state = '{\"story\":{\"milestones\":\"bad\"}}' where student_id='$S3' and class_team_id is null;
   update life_game_saves set state = '{\"story\":{\"milestones\":[\"dca\"]}}' where class_team_id='room-x:B';" >/dev/null
apply migration-30-score-ledger.sql
apply migration-30-score-ledger.sql
expect "backfill: a solo save's milestones become 徽章 (not firstPay, not a team's), once" "ef3,scamRefused" \
  "select string_agg(badge_id, ',' order by badge_id) from student_badges where student_id='$S2';"
expect "backfilled events dated in Taipei: Sunday 16:30 UTC is Monday 00:30 there, a new week" "2026-11-30|2026-11-30" \
  "select distinct week_start || '|' || day from score_events where student_id='$S2' and kind='milestone';"

q "create role ledger_probe nologin;" >/dev/null
expect "a role without a grant cannot call the ledger functions" "f|f" \
  "select has_function_privilege('ledger_probe', 'public.ledger_station_clear(uuid, text, timestamptz, date, date, integer)', 'execute'), has_function_privilege('ledger_probe', 'public.ledger_badge(uuid, text, timestamptz, date, date)', 'execute');"
q "drop role ledger_probe;" >/dev/null
expect "cascade: deleting a student removes their ledger, badges and first answers" "0|0|0" "
  begin;
  delete from simulation_runs where student_id='$S1';
  delete from line_tests where student_id='$S1';
  delete from students where id='$S1';
  select (select count(*) from score_events where student_id='$S1'),
         (select count(*) from student_badges where student_id='$S1'),
         (select count(*) from task_first_answers where student_id='$S1');
  rollback;"
q "delete from score_events; delete from student_badges; delete from task_first_answers;" >/dev/null

# Remove what the behaviour step added to pre-existing tables, so the
# snapshot comparison after the down files is honest.
q "delete from class_rooms where code in ('QUIZNEW', 'LIFE01');" >/dev/null
compare_snapshot "after behaviour cleanup"

banner "5. down 30..21"
for m in "${DOWNS[@]}"; do apply "$m"; done
assert_down_state "down"
compare_snapshot "down"

banner "6. up again, up twice (idempotent), down twice"
for m in "${UPS[@]}"; do apply "$m"; done
assert_up_state "re-up"
for m in "${UPS[@]}"; do apply "$m"; done
pass "second up run raised no error"
assert_up_state "up x2"
expect "still exactly one kind check constraint" "1" "select count(*) from pg_constraint where conname='class_rooms_kind_check';"
compare_snapshot "up x2"
for m in "${DOWNS[@]}"; do apply "$m"; done
for m in "${DOWNS[@]}"; do apply "$m"; done
pass "second down run raised no error"
assert_down_state "down x2"
compare_snapshot "down x2"

banner "done"
if [ "$FAILS" -eq 0 ]; then
  echo "ALL PASS"
else
  echo "$FAILS FAILURE(S)"
  exit 1
fi
