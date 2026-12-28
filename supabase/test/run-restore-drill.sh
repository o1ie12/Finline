#!/usr/bin/env bash
# Restore drill for docs/runbooks/restore.md. Runs the runbook's backup and
# restore steps on two throwaway Postgres clusters in a temp dir, on their own
# ports and sockets. It never connects to Supabase or to any running server.
#
#   1. "old": schema.sql + seed-lines.sql + sample rows, plus a stand-in auth
#      schema (auth.users, auth.identities) the way a Supabase project has one
#   2. the runbook's backup: public schema and data (custom format), auth
#      users and identities (data only), row counts
#   3. "new": an empty cluster with the Supabase roles and an empty auth
#      schema, as a fresh project has; restore both files into it
#   4. compare: row counts per table, the public schema, RLS on every table
#   5. migration-38 up on the restored copy, old rows unchanged; then down
#   6. stop both clusters and delete the temp dir (also on failure)
#
# Usage: supabase/test/run-restore-drill.sh
# Env:   PGBIN (default /opt/homebrew/bin), PORT_OLD (55441), PORT_NEW (55442)
set -euo pipefail

PGBIN="${PGBIN:-/opt/homebrew/bin}"
PORT_OLD="${PORT_OLD:-55441}"
PORT_NEW="${PORT_NEW:-55442}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SUPA="$(dirname "$HERE")"
TMP="$(mktemp -d /tmp/finline-restore.XXXXXX)"
export PGCLIENTENCODING=UTF8
# The server refuses to start without a valid locale on macOS.
export LC_ALL="${LC_ALL:-en_US.UTF-8}"
export PGOPTIONS="-c client_min_messages=warning"
FAILS=0

cleanup() {
  for c in old new; do
    if [ -f "$TMP/$c/postmaster.pid" ]; then "$PGBIN/pg_ctl" -D "$TMP/$c" -m fast -w stop >/dev/null 2>&1 || true; fi
  done
  [ -n "${KEEP_TMP:-}" ] && { echo "kept $TMP"; return; }; rm -rf "$TMP"
}
trap cleanup EXIT

banner() { printf '\n\033[1m── %s\033[0m\n' "$1"; }
pass() { printf '  PASS  %s\n' "$1"; }
fail() { printf '  FAIL  %s\n' "$1"; FAILS=$((FAILS + 1)); }
psql_on() { "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$TMP" -p "$1" -U postgres -d postgres "${@:2}"; }
q() { psql_on "$1" -At -c "$2"; }

start() { # start <name> <port>
  "$PGBIN/initdb" -D "$TMP/$1" -U postgres -A trust -E UTF8 --no-locale >/dev/null
  "$PGBIN/pg_ctl" -D "$TMP/$1" -o "-p $2 -k $TMP -c listen_addresses=''" -l "$TMP/$1.log" -w start >/dev/null
}

# What every Supabase project has before any of our files: the API roles and
# an auth schema with its own tables (much reduced here: the columns the
# app's Google sign-in depends on).
supabase_shell() {
  psql_on "$1" <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, created_at timestamptz default now());
create table auth.identities (id uuid primary key, user_id uuid references auth.users(id) on delete cascade, provider text not null, provider_id text not null);
SQL
}

counts() { # every public table with its row count, one per line
  local port="$1" t
  for t in $(q "$port" "select tablename from pg_tables where schemaname='public' order by 1"); do
    printf '%s %s\n' "$t" "$(q "$port" "select count(*) from public.\"$t\"")"
  done
  printf 'auth.users %s\nauth.identities %s\n' "$(q "$port" "select count(*) from auth.users")" "$(q "$port" "select count(*) from auth.identities")"
}

banner "1. the old project"
start old "$PORT_OLD"
supabase_shell "$PORT_OLD"
psql_on "$PORT_OLD" -f "$SUPA/schema.sql" >/dev/null
psql_on "$PORT_OLD" -f "$SUPA/seed-lines.sql" >/dev/null
psql_on "$PORT_OLD" <<'SQL' >/dev/null
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
-- 40 students: 30 with a hashed code, 10 signed in with Google.
insert into auth.users (id, email)
  select ('00000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid, 'student' || g || '@example.test' from generate_series(1, 10) g;
insert into auth.identities (id, user_id, provider, provider_id)
  select gen_random_uuid(), id, 'google', 'g-' || right(id::text, 4) from auth.users;
insert into public.students (name, school, grade, access_code_hash)
  select '學生' || g, '測試高中', '高二', md5(g::text) from generate_series(1, 30) g;
insert into public.students (name, school, grade, google_uid, google_email)
  select '學生G' || g, '測試高中', '高三', ('00000000-0000-0000-0000-' || lpad(g::text, 12, '0')), 'student' || g || '@example.test' from generate_series(1, 10) g;
insert into public.task_results (student_id, line_slug, station_id, task_set_id, kind, score, total, result)
  select id, 'zhapian', 1, 'zhapian-1', 'sort', 3, 4, '{"answers":[1,0,2]}' from public.students;
insert into public.life_game_saves (student_id, state, seed)
  select id, '{"month":3,"cash":4200}', 42 from public.students where name like '學生G%';
SQL
counts "$PORT_OLD" > "$TMP/counts.old"
pass "old project: $(grep -c . "$TMP/counts.old") tables, $(awk '{s+=$2} END {print s}' "$TMP/counts.old") rows"

banner "2. the backup (runbook step B)"
"$PGBIN/pg_dump" -h "$TMP" -p "$PORT_OLD" -U postgres -d postgres -Fc --no-owner -n public -f "$TMP/finline-public.dump"
"$PGBIN/pg_dump" -h "$TMP" -p "$PORT_OLD" -U postgres -d postgres -Fc --no-owner --data-only -t auth.users -t auth.identities -f "$TMP/finline-auth.dump"
pass "public dump $(du -h "$TMP/finline-public.dump" | cut -f1), auth dump $(du -h "$TMP/finline-auth.dump" | cut -f1)"
data_entries="$("$PGBIN/pg_restore" -l "$TMP/finline-public.dump" | grep -c 'TABLE DATA public')"
tables="$(q "$PORT_OLD" "select count(*) from pg_tables where schemaname='public'")"
[ "$data_entries" = "$tables" ] && pass "the dump holds data for all $tables public tables" || fail "dump has $data_entries data entries for $tables tables"

banner "3. restore into a fresh project (runbook step R)"
start new "$PORT_NEW"
supabase_shell "$PORT_NEW"
# A fresh Supabase project already has the public schema and pgcrypto; the
# dump's CREATE SCHEMA and the extension are skipped with --exit-on-error off
# for those two entries only: list them out first.
"$PGBIN/pg_restore" -l "$TMP/finline-public.dump" | grep -vE ' SCHEMA - public | EXTENSION | COMMENT - EXTENSION ' > "$TMP/restore.list"
psql_on "$PORT_NEW" -c "create extension if not exists pgcrypto with schema public;" >/dev/null
"$PGBIN/pg_restore" -h "$TMP" -p "$PORT_NEW" -U postgres -d postgres --no-owner --exit-on-error -L "$TMP/restore.list" "$TMP/finline-public.dump"
"$PGBIN/pg_restore" -h "$TMP" -p "$PORT_NEW" -U postgres -d postgres --no-owner --exit-on-error --data-only --disable-triggers "$TMP/finline-auth.dump"
pass "both files restored with no error"

banner "4. compare"
counts "$PORT_NEW" > "$TMP/counts.new"
if diff -u "$TMP/counts.old" "$TMP/counts.new" >/dev/null; then pass "row counts match on every table ($(grep -c . "$TMP/counts.new") tables)"; else fail "row counts differ"; diff -u "$TMP/counts.old" "$TMP/counts.new" || true; fi
"$PGBIN/pg_dump" -h "$TMP" -p "$PORT_OLD" -U postgres -d postgres -s --no-owner -n public | grep -vE '^(--|\\(un)?restrict |$)' > "$TMP/schema.old"
"$PGBIN/pg_dump" -h "$TMP" -p "$PORT_NEW" -U postgres -d postgres -s --no-owner -n public | grep -vE '^(--|\\(un)?restrict |$)' > "$TMP/schema.new"
if diff -q "$TMP/schema.old" "$TMP/schema.new" >/dev/null; then pass "public schema identical"; else fail "public schema differs"; diff "$TMP/schema.old" "$TMP/schema.new" | head -20 || true; fi
no_rls="$(q "$PORT_NEW" "select count(*) from pg_tables where schemaname='public' and not rowsecurity")"
[ "$no_rls" = "0" ] && pass "row level security on for every public table" || fail "$no_rls tables without RLS"
linked="$(q "$PORT_NEW" "select count(*) from public.students s join auth.users u on u.id::text = s.google_uid")"
[ "$linked" = "10" ] && pass "all 10 Google students still match their auth user" || fail "only $linked Google students match an auth user"
grants="$(q "$PORT_NEW" "select count(*) from information_schema.role_table_grants where grantee='service_role' and table_schema='public' and privilege_type='SELECT'")"
[ "$grants" = "$tables" ] && pass "service_role keeps its grants on all $tables tables" || fail "service_role has SELECT on $grants of $tables tables"

banner "5. migration-38 on the restored copy"
psql_on "$PORT_NEW" -f "$SUPA/migration-38-care-sessions.sql" >/dev/null
made="$(q "$PORT_NEW" "select count(*) from pg_tables where schemaname='public' and tablename like 'care\_%'")"
[ "$made" = "3" ] && pass "care_sessions, care_players, care_help_taps created" || fail "$made care tables"
counts "$PORT_NEW" | grep -v '^care_' > "$TMP/counts.after38"
diff -q "$TMP/counts.old" "$TMP/counts.after38" >/dev/null && pass "every old table keeps its rows" || fail "old rows changed"
psql_on "$PORT_NEW" -f "$SUPA/migration-38-care-sessions-down.sql" >/dev/null
gone="$(q "$PORT_NEW" "select count(*) from pg_tables where schemaname='public' and tablename like 'care\_%'")"
[ "$gone" = "0" ] && pass "down file removes all three" || fail "$gone care tables left after down"
counts "$PORT_NEW" > "$TMP/counts.down"
diff -q "$TMP/counts.old" "$TMP/counts.down" >/dev/null && pass "after down, the database matches the backup" || fail "after down, counts differ"

banner "result"
if [ "$FAILS" -eq 0 ]; then echo "RESTORE_DRILL_OK"; else echo "$FAILS failed"; exit 1; fi
