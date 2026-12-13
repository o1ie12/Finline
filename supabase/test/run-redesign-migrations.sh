#!/usr/bin/env bash
# Test harness for the redesign migrations (21..38). Builds a throwaway
# Postgres cluster in a temp dir on its own port and socket, so it never
# touches a running server, the qidian_dev database or Supabase:
#
#   1. schema-legacy.sql + fixtures + the migrations setup-local-db.sh applies
#   2. baseline snapshot of the rows that already exist
#   3. 21..25 up; new tables, columns, indexes and RLS present; old rows intact
#   4. behaviour: unique indexes, defaults, checks, foreign keys, cascades
#   5. every down file in reverse; all of it gone; old rows still intact
#   6. up again, then up a second time (idempotent), then down twice
#   7. migration 34 (drops the plain codes, not reversible) on its own, last
#   8. stop the cluster and delete the temp dir (also on failure)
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
  migration-31-groups.sql
  migration-32-group-reports.sql
  migration-33-access-code-hash.sql
  migration-35-class-room-keep.sql
  migration-36-product-events.sql
  migration-37-student-home.sql
  migration-38-student-home-games.sql
)
DOWNS=(
  migration-38-student-home-games-down.sql
  migration-37-student-home-down.sql
  migration-36-product-events-down.sql
  migration-35-class-room-keep-down.sql
  migration-33-access-code-hash-down.sql
  migration-32-group-reports-down.sql
  migration-31-groups-down.sql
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
  # migration 31 (groups)
  for lt in groups group_members; do
    expect "$1: RLS on $lt, no policies" "t|0" \
      "select relrowsecurity, (select count(*) from pg_policies where tablename='$lt') from pg_class where oid='public.$lt'::regclass;"
  done
  expect "$1: student_badges.seen_at exists" "t" "select exists (select 1 from information_schema.columns where table_name='student_badges' and column_name='seen_at');"
  expect "$1: group functions exist" "4" "select count(*) from pg_proc where proname in ('group_create','group_join','group_count_kind','groups_archive_orphan');"
  expect "$1: members cascade with group and student; groups.owner sets null" "c|c|n" \
    "select string_agg(confdeltype::text, '|' order by conrelid::regclass::text, confrelid::regclass::text) from pg_constraint where contype='f' and conrelid in ('public.groups'::regclass, 'public.group_members'::regclass);"
  # migration 32 (group reports)
  expect "$1: RLS on group_reports, no policies" "t|0" \
    "select relrowsecurity, (select count(*) from pg_policies where tablename='group_reports') from pg_class where oid='public.group_reports'::regclass;"
  expect "$1: group_reports primary key (group_id, reporter_student_id)" "group_id,reporter_student_id" \
    "select string_agg(a.attname, ',' order by k.ord) from pg_constraint c cross join unnest(c.conkey) with ordinality k(attnum, ord) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum where c.conrelid='public.group_reports'::regclass and c.contype='p';"
  expect "$1: group_reports cascades with the group and the reporter" "c|c" \
    "select string_agg(confdeltype::text, '|' order by confrelid::regclass::text) from pg_constraint where contype='f' and conrelid='public.group_reports'::regclass;"
  # migration 33 (hashed access codes)
  expect "$1: students.access_code_hash text, session_epoch int not null default 0" "text|YES;integer|NO|0" \
    "select string_agg(concat_ws('|', data_type, is_nullable, column_default), ';' order by column_name) from information_schema.columns where table_name='students' and column_name in ('access_code_hash','session_epoch');"
  expect "$1: access_code_hash unique where present" "t|t" \
    "select i.indisunique, i.indpred is not null from pg_index i where i.indexrelid='public.students_access_code_hash_key'::regclass;"
  expect "$1: auth-method check accepts a hash" "t" \
    "select pg_get_constraintdef(oid) like '%access_code_hash%' from pg_constraint where conname='students_has_auth_method';"
  # migration 35 (kept class codes)
  expect "$1: class_rooms.keep_until timestamptz null" "timestamp with time zone|YES" \
    "select data_type, is_nullable from information_schema.columns where table_name='class_rooms' and column_name='keep_until';"
  expect "$1: kept-rooms index is partial" "t" "select indpred is not null from pg_index where indexrelid='public.class_rooms_host_kept_idx'::regclass;"
  # migration 36 (product events)
  expect "$1: RLS on product_events, no policies" "t|0" \
    "select relrowsecurity, (select count(*) from pg_policies where tablename='product_events') from pg_class where oid='public.product_events'::regclass;"
  expect "$1: product_events indexes" "2" "select count(*) from pg_indexes where indexname in ('product_events_name_time','product_events_anon');"
  expect "$1: product_events.student_id sets null" "n" "select confdeltype from pg_constraint where contype='f' and conrelid='public.product_events'::regclass;"
  expect "$1: function delete_old_product_events exists" "1" "select count(*) from pg_proc where proname='delete_old_product_events';"
  # migration 37 (home preference)
  expect "$1: students.home text not null default 'life'" "NO|'life'::text" \
    "select is_nullable, column_default from information_schema.columns where table_name='students' and column_name='home';"
  expect "$1: existing students land on life" "0" "select count(*) from students where home <> 'life';"
  # migration 38 (遊戲 as a home)
  expect "$1: the home check allows games" "t" "select pg_get_constraintdef(oid) like '%games%' from pg_constraint where conname='students_home_check';"
  expect "$1: exactly one home check" "1" "select count(*) from pg_constraint where conname='students_home_check';"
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
  for tbl in groups group_members group_reports; do
    expect "$1: table $tbl gone" "" "select to_regclass('public.$tbl');"
  done
  expect "$1: students.access_code_hash and session_epoch gone" "0" \
    "select count(*) from information_schema.columns where table_name='students' and column_name in ('access_code_hash','session_epoch');"
  expect "$1: auth-method check is the original one" "f|1" \
    "select bool_or(pg_get_constraintdef(oid) like '%access_code_hash%'), count(*) from pg_constraint where conname='students_has_auth_method';"
  expect "$1: table product_events gone, its function too" "|0" \
    "select to_regclass('public.product_events'), (select count(*) from pg_proc where proname='delete_old_product_events');"
  expect "$1: students.home gone, its check too" "f|0" \
    "select exists (select 1 from information_schema.columns where table_name='students' and column_name='home'), (select count(*) from pg_constraint where conname='students_home_check');"
  expect "$1: class_rooms.keep_until gone" "f" "select exists (select 1 from information_schema.columns where table_name='class_rooms' and column_name='keep_until');"
  expect "$1: group functions gone" "0" "select count(*) from pg_proc where proname in ('group_create','group_join','group_count_kind','groups_archive_orphan');"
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

banner "3. up 21..38 (34 runs alone, in section 7)"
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
# migration 31: groups, limits under races, the owner's deletion.
G() { q "select public.group_create('$1', '$2', '$3', '$4', '$5');"; }
R() { echo "44444444-0000-4000-8000-0000000000$(printf %02d "$1")"; }
q "insert into students (id, name, school, grade, access_code) select ('44444444-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'race' || i, 'x', '10', 'RACE' || lpad(i::text, 2, '0') from generate_series(1,12) i;" >/dev/null
expect_error "a 組隊碼 must be KPX-482" 23514 "insert into groups (join_code, name, kind) values ('kpx482', '班上', 'class');"
expect_error "max_members is 3..40" 23514 "insert into groups (join_code, name, kind, max_members) values ('AAA-111', '班上', 'class', 41);"
GA=$(G "$S1" ABC-123 全班一起 class 安靜水獺)
expect "group_create returns an id and makes the owner a member" "owner|安靜水獺|" \
  "select role || '|' || nickname || '|' || coalesce(joined_via, '') from group_members where group_id='$GA';"
expect "a taken code is refused" "code_taken" "select public.group_create('$S2', 'ABC-123', '放學後', 'friends', '勇敢石虎');"
expect "one class group per student (create)" "limit_class" "select public.group_create('$S1', 'ABD-124', '全班一起', 'class', '認真飛魚');"
GF1=$(G "$S1" FRA-101 放學後 friends 安靜水獺)
GF2=$(G "$S2" FRB-102 放學後 friends 勇敢石虎)
expect "join another's friend group" "joined" "select public.group_join('$GF2', '$S1', '安靜水獺', 'line');"
expect "two friend groups per student (create)" "limit_friends" "select public.group_create('$S1', 'FRC-103', '放學後', 'friends', '安靜水獺');"
expect "two friend groups per student (join)" "limit_friends" "select public.group_join(public.group_create('$(R 1)', 'FRD-104', '放學後', 'friends', '細心刺蝟')::uuid, '$S1', '安靜水獺', 'line');"
expect "join: a taken nickname (any case) is refused" "nickname_taken" "select public.group_join('$GA', '$S2', '安靜水獺', 'line');"
expect "join: joined, then already" "joined|already" \
  "select public.group_join('$GA', '$S2', '勇敢石虎', 'line') || '|' || public.group_join('$GA', '$S2', '勇敢石虎', 'line');"
GC2=$(G "$(R 2)" CLS-222 全班一起 class 認真飛魚)
expect "join: a second class group is refused" "limit_class" "select public.group_join('$GC2', '$S2', '勇敢石虎', 'copy');"
q "update group_members set left_at = now() where group_id='$GA' and student_id='$S2';" >/dev/null
expect "after leaving, rejoining works and records the new source" "joined" "select public.group_join('$GA', '$S2', '勇敢石虎', 'copy');"
expect "the rejoined row" "member|勇敢石虎|copy|" "select role || '|' || nickname || '|' || joined_via || '|' || coalesce(left_at::text, '') from group_members where group_id='$GA' and student_id='$S2';"
q "update group_members set left_at = now(), role = 'removed' where group_id='$GA' and student_id='$S2';" >/dev/null
expect "a removed member cannot rejoin" "removed" "select public.group_join('$GA', '$S2', '勇敢石虎', 'line');"
q "update groups set max_members = 3 where id='$GA';" >/dev/null
expect "a full group is refused" "joined|joined|full" \
  "select public.group_join('$GA', '$(R 3)', '細心刺蝟', 'line') || '|' || public.group_join('$GA', '$(R 4)', '專注翠鳥', 'line') || '|' || public.group_join('$GA', '$(R 5)', '樂觀企鵝', 'line');"
expect "an owner may own at most 3 open groups" "limit_owned" \
  "begin; delete from group_members where student_id='$S1' and role <> 'owner'; delete from group_members where student_id='$S1' and group_id='$GA'; update groups set owner_student_id='$S1' where id='$GC2'; delete from group_members where group_id='$GC2'; select public.group_create('$S1', 'OWN-404', '放學後', 'friends', '安靜水獺'); rollback;"
# 10 students racing for the last 2 seats of a 3-seat group: exactly 3 members.
GR=$(G "$(R 11)" RAC-555 放學後 friends 專注翠鳥)
q "update groups set max_members = 3 where id='$GR';" >/dev/null
for i in 1 2 3 4 5 6 7 8 9 10; do $PSQL -At -c "select public.group_join('$GR', '$(R "$i")', '暱稱$i', 'line');" >/dev/null & done
wait
expect "10 joins at once into 2 free seats: 3 members" "3" "select count(*) from group_members where group_id='$GR' and left_at is null;"
expect "the owner's account deleted: the group is archived, not lost" "t|t|1" "
  begin;
  delete from students where id='$(R 11)';
  select (select owner_student_id is null from groups where id='$GR'), (select archived_at is not null from groups where id='$GR'), (select count(*) from groups where id='$GR');
  rollback;"
expect "an archived group cannot be joined" "archived" \
  "begin; update groups set archived_at = now() where id='$GF2'; select public.group_join('$GF2', '$(R 12)', '從容雲豹', 'line'); rollback;"
expect "an archived group frees its slot" "joined" \
  "begin; update groups set archived_at = now() where id='$GF1'; select public.group_join(public.group_create('$(R 12)', 'FRE-105', '放學後', 'friends', '從容雲豹')::uuid, '$S1', '安靜水獺', 'line'); rollback;"
q "create role groups_probe nologin;" >/dev/null
expect "a role without a grant cannot call group_create or group_join" "f|f" \
  "select has_function_privilege('groups_probe', 'public.group_create(uuid, text, text, text, text)', 'execute'), has_function_privilege('groups_probe', 'public.group_join(uuid, uuid, text, text)', 'execute');"
q "drop role groups_probe;" >/dev/null
# migration 32: one report per member per group; it goes with the group.
GP=$(G "$(R 6)" REP-321 放學後 friends 安靜海豚)
q "insert into group_reports (group_id, reporter_student_id, name) values ('$GP', '$(R 7)', '放學後');" >/dev/null
expect_error "a member reports a group once" 23505 "insert into group_reports (group_id, reporter_student_id, name) values ('$GP', '$(R 7)', '放學後');"
expect_error "a report names a real group" 23503 "insert into group_reports (group_id, reporter_student_id, name) values ('00000000-0000-4000-8000-000000000000', '$(R 7)', '放學後');"
expect "a deleted group takes its reports" "0" "begin; delete from groups where id='$GP'; select count(*) from group_reports; rollback;"
q "delete from groups; delete from students where name like 'race%';" >/dev/null
expect "a deleted reporter takes their reports" "0" "select count(*) from group_reports;"
# migration 31: 徽章 notices. Badges there when seen_at is first added are
# marked seen; a rerun never marks a new one seen.
q "alter table student_badges drop column seen_at; insert into student_badges (student_id, badge_id, earned_at) values ('$S1', 'ef3', '2026-11-01T00:00:00Z');" >/dev/null
apply migration-31-groups.sql >/dev/null
expect "a badge present when seen_at is first added is marked seen" "t" "select seen_at = earned_at from student_badges where student_id='$S1' and badge_id='ef3';"
q "insert into student_badges (student_id, badge_id) values ('$S1', 'dca');" >/dev/null
expect "a new badge is unseen" "t" "select seen_at is null from student_badges where student_id='$S1' and badge_id='dca';"
apply migration-31-groups.sql >/dev/null
expect "a rerun of 31 leaves an unseen badge unseen" "t" "select seen_at is null from student_badges where student_id='$S1' and badge_id='dca';"
q "delete from student_badges;" >/dev/null

# migration 33: hashes are unique; a hash alone is a way in; nothing is not.
q "update students set access_code_hash = md5('h-' || access_code) where access_code is not null;" >/dev/null
expect "existing students start at session epoch 0" "0" "select max(session_epoch) from students;"
expect_error "two students cannot share a code hash" 23505 \
  "update students set access_code_hash = (select access_code_hash from students where id='$S1') where id='$S2';"
q "insert into students (id, name, school, grade, access_code_hash) values ('44444444-0000-0000-0000-000000000033', '只有雜湊', '測試高中', '高一', md5('only-hash'));" >/dev/null
pass "a student with only a hashed code is allowed"
expect_error "a student with no way in is refused" 23514 \
  "insert into students (name, school, grade) values ('沒有登入方式', '測試高中', '高一');"
if out="$($PSQL -f "$SUPA/migration-33-access-code-hash-down.sql" 2>&1)"; then
  fail "33 down refuses while a student has only a hash (it ran)"
elif printf '%s' "$out" | grep -q "only a hashed code"; then
  pass "33 down refuses while a student has only a hash"
else
  fail "33 down refused for the wrong reason: $(printf '%s' "$out" | head -1)"
fi
expect "the refused down changed nothing" "1" "select count(*) from information_schema.columns where table_name='students' and column_name='access_code_hash';"
q "delete from students where id='44444444-0000-0000-0000-000000000033'; update students set access_code_hash = null, session_epoch = 0;" >/dev/null

# migration 35: a room from before it is an ordinary room; a kept one carries its date.
expect "an existing room is not kept" "t" "select bool_and(keep_until is null) from class_rooms;"
expect "a kept room carries its date" "t" "begin; update class_rooms set keep_until = now() + interval '120 days' where code='ROOM01'; select keep_until > now() from class_rooms where code='ROOM01'; rollback;"

# migration 36: allowed names and sizes; a student's events outlive them (set null); the cleanup deletes only old rows.
expect_error "an event name over 40 characters is refused" 23514 "insert into product_events (anon_id, name) values (gen_random_uuid(), repeat('x', 41));"
expect_error "a variant outside game/life is refused" 23514 "insert into product_events (anon_id, name, variant) values (gen_random_uuid(), 'landing_view', 'other');"
expect_error "props over 1 KB are refused" 23514 "insert into product_events (anon_id, name, props) values (gen_random_uuid(), 'x', jsonb_build_object('a', repeat('y', 2000)));"
expect "an event keeps its row when the student goes; old rows are cleaned" $'1\nt|1' "begin;
  insert into students (id, name, school, grade, access_code) values ('44444444-0000-0000-0000-000000000036', 'ev', '', '高二', 'EV0036');
  insert into product_events (anon_id, student_id, name, created_at) values (gen_random_uuid(), '44444444-0000-0000-0000-000000000036', 'signup_done', now()), (gen_random_uuid(), null, 'landing_view', now() - interval '121 days');
  delete from students where id='44444444-0000-0000-0000-000000000036';
  select delete_old_product_events();
  select (select student_id is null from product_events where name='signup_done'), (select count(*) from product_events);
  rollback;"
# migration 37 and 38: only life, courses and games.
expect_error "a home outside life/courses/games is refused" 23514 "update students set home = 'map';"
expect "a student can land on games" "games" "begin; update students set home = 'games' where id = (select id from students limit 1); select home from students where home = 'games' limit 1; rollback;"
# migration 38 down on its own: a games student lands on life again, courses stays, games is refused; then up again.
q "update students set home = 'games' where id = (select id from students order by id limit 1); update students set home = 'courses' where id = (select id from students order by id desc limit 1);" >/dev/null
apply migration-38-student-home-games-down.sql
expect "38 down: no one is left on games, courses stays" "0|1" "select count(*) filter (where home = 'games'), count(*) filter (where home = 'courses') from students;"
expect_error "38 down: games is refused again" 23514 "update students set home = 'games';"
apply migration-38-student-home-games.sql
q "update students set home = 'life';" >/dev/null
expect "a student can land on courses" "courses" "begin; update students set home = 'courses' where id = (select id from students limit 1); select home from students where home = 'courses' limit 1; rollback;"

# Remove what the behaviour step added to pre-existing tables, so the
# snapshot comparison after the down files is honest.
q "delete from class_rooms where code in ('QUIZNEW', 'LIFE01');" >/dev/null
compare_snapshot "after behaviour cleanup"

banner "5. down 38..21"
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

banner "7. migration 34: plain codes dropped once every code is hashed"
for m in "${UPS[@]}"; do apply "$m"; done
if out="$($PSQL -f "$SUPA/migration-34-drop-plain-access-codes.sql" 2>&1)"; then
  fail "34 refuses while a code has no hash (it ran)"
elif printf '%s' "$out" | grep -q "plain code and no hash"; then
  pass "34 refuses while a code has no hash"
else
  fail "34 refused for the wrong reason: $(printf '%s' "$out" | head -1)"
fi
expect "the refused 34 changed nothing" "3" "select count(*) from students where access_code is not null;"
q "update students set access_code_hash = md5('h-' || access_code) where access_code is not null;" >/dev/null
apply migration-34-drop-plain-access-codes.sql
expect "every plain code is gone; every hash stays" "0|3" "select count(*) filter (where access_code is not null), count(*) filter (where access_code_hash is not null) from students;"
apply migration-34-drop-plain-access-codes.sql
pass "a second run of 34 raised no error"
apply migration-34-drop-plain-access-codes-down.sql
expect "34 down is a no-op (the codes cannot come back)" "0" "select count(*) from students where access_code is not null;"
if out="$($PSQL -f "$SUPA/migration-33-access-code-hash-down.sql" 2>&1)"; then
  fail "33 down refuses after 34 (it ran)"
elif printf '%s' "$out" | grep -q "only a hashed code"; then
  pass "33 down refuses after 34: it would lock every code student out"
else
  fail "33 down refused for the wrong reason: $(printf '%s' "$out" | head -1)"
fi

banner "done"
if [ "$FAILS" -eq 0 ]; then
  echo "ALL PASS"
else
  echo "$FAILS FAILURE(S)"
  exit 1
fi
