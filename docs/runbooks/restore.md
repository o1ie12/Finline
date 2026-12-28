# Restoring the database from a backup

Written 28 December 2026 (Pass B, `docs/care-pilot.md` 11.4). For Oliver. Do not run any of the restore steps on the production project: restore into a new, empty project, check it, and only then point the site at it.

The steps were drilled on throwaway local databases: `supabase/test/run-restore-drill.sh` builds a stand-in for production (our schema, the courses, sample students, Google-linked accounts), backs it up as in step B, restores it into a fresh database as in step R, compares the two, then applies migration-38 and its down file. It ends `RESTORE_DRILL_OK`. It never connects to Supabase. What it could not test is listed at the end.

## What a backup has to hold

- **The `public` schema, structure and data.** Every table of ours lives there: students, results, saves, classes, groups, events. Row level security is on for every table with no policies; the server's service role key is the only reader.
- **`auth.users` and `auth.identities`, data only.** A student who signed in with Google is linked by the Supabase user id (`students.google_uid` is `auth.users.id`, `app/api/auth/google/callback/route.ts`). Without these two tables a restored database has the students but nobody can sign in with Google again under the same account.
- **Not in the database at all:** the Google provider settings in Supabase Auth, the Site URL and redirect URLs, the API keys, and the Vercel environment variables. Step R4 lists them.

The backup holds students' names, schools and answers. Keep the files out of the repository, out of chat and off shared drives; store one copy on an encrypted disk, and delete backups older than you need.

## Step B: back up (do this before migration-38)

**B0. Tools.** Install `pg_dump` with the same major version as the project's Postgres or newer. In the Supabase SQL editor, run `select version();`. If it says 17, install `postgresql@17` with Homebrew and call its `pg_dump` by its full path (`/opt/homebrew/opt/postgresql@17/bin/pg_dump`); the one on this Mac is 16 and refuses a newer server. `pg_restore` comes with it.

**B1. Connection string.** In the dashboard, open Connect and copy the direct connection string. If your network has no IPv6, use the Session pooler string instead (Supabase's own advice). Leave the password out of the string and of your shell history: put the string without it in `DB`, and let `pg_dump` ask for the password.

```bash
export DB='postgresql://postgres@db.<project-ref>.supabase.co:5432/postgres'
```

**B2. Row counts before.** In the SQL editor, run this and save the result as `counts-before.csv`:

```sql
select relname as table_name, n_live_tup as approx_rows
from pg_stat_user_tables where schemaname = 'public' order by 1;
```

For exact numbers on the tables that matter most, also run `select count(*) from students;` and the same for `task_results`, `life_game_saves`, `simulation_runs` and `line_completions`, and write them down.

**B3. The public schema and data.**

```bash
pg_dump "$DB" -W -Fc --no-owner -n public -f finline-public-$(date +%Y%m%d).dump
```

**B4. The Google sign-in links.**

```bash
pg_dump "$DB" -W -Fc --no-owner --data-only -t auth.users -t auth.identities -f finline-auth-$(date +%Y%m%d).dump
```

**B5. Check the file before trusting it.** It must list one `TABLE DATA public` entry per table:

```bash
pg_restore -l finline-public-*.dump | grep -c 'TABLE DATA public'
```

Compare with the number of rows in `counts-before.csv`. On the drill: 23 and 23.

### Before migration-38, exactly this

1. B0 to B5 above: both dump files, the counts file, the check in B5 passing.
2. Copy the two dump files to the encrypted disk.
3. Then apply `supabase/migration-38-care-sessions.sql` in the SQL editor.
4. Check: `select count(*) from care_sessions;` gives 0, and the counts from B2 have not moved.

Migration-38 only adds three new tables (`care_sessions`, `care_players`, `care_help_taps`) and a cleanup function. It changes no existing table, so the first way back is its down file, `supabase/migration-38-care-sessions-down.sql`, which drops only those. The drill checks both directions leave every existing row in place. The backup is for anything the down file cannot undo.

## Step R: restore into a new project

**R1. A new project.** Create it in the same region, on the same Postgres major version as the backup came from. Do not restore over the production project.

**R2. The public schema and data.** A new project already has the `public` schema and the `pgcrypto` extension, so leave those two entries out of the restore list:

```bash
export NEW='postgresql://postgres@db.<new-project-ref>.supabase.co:5432/postgres'
pg_restore -l finline-public-YYYYMMDD.dump | grep -vE ' SCHEMA - public | EXTENSION | COMMENT - EXTENSION ' > restore.list
pg_restore -W --no-owner --exit-on-error -L restore.list -d "$NEW" finline-public-YYYYMMDD.dump
```

**R3. The Google sign-in links.** Triggers off while the rows go in, as Supabase's own restore guide does:

```bash
PGOPTIONS='-c session_replication_role=replica' pg_restore -W --no-owner --exit-on-error --data-only -d "$NEW" finline-auth-YYYYMMDD.dump
```

**R4. What the backup does not carry.** Set these by hand in the new project and in Vercel:

- Supabase Auth: the Google provider (client id and secret from Google Cloud), the Site URL, the redirect URLs.
- Google Cloud: add the new project's callback URL to the OAuth client.
- Vercel, Production and Preview: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` from the new project's API settings. Then redeploy.
- The monthly cleanup in `supabase/README.md` (`delete_old_product_events()`, and `delete_old_care_sessions()` after migration-38) runs from the SQL editor by hand, so nothing to move; keep doing it on the new project.

**R5. Check.**

- The row counts from B2 match on the new project.
- `select count(*) from pg_tables where schemaname = 'public' and not rowsecurity;` gives 0.
- `select count(*) from students s join auth.users u on u.id::text = s.google_uid;` equals the number of students with a `google_uid`.
- Sign in with a test access code, then with a test Google account, on a Preview deploy pointed at the new project, before production.

## What the drill could not cover

- **Supabase's own roles and auth tables.** The drill makes stand-ins (`anon`, `authenticated`, `service_role`, and an `auth.users` and `auth.identities` with only the columns we use). A real project has more columns and owners; R3 is the step most likely to need a fix, for example if the new project's auth schema is a newer version than the backup's.
- **`session_replication_role` on Supabase.** The drill restores as a superuser with `--disable-triggers`; on Supabase the `postgres` role is not a superuser, so R3 uses `PGOPTIONS` as Supabase's guide does. Not tried against Supabase.
- **The connection itself:** IPv6, the pooler, the password prompt.
- **Supabase's daily backups.** Daily backups come with the Pro, Team and Enterprise plans; Supabase tells free-plan projects to keep their own dumps. Whatever the plan, step B is the backup this runbook relies on.

`docs/care-pilot.md` 21 asks Oliver to run this once on a throwaway Supabase project. That run is the one that tests the three points above. Use a copy of the backup with no real students: restore B's files into a scratch project only if that project is deleted the same day.

Sources (read 2026-12-28): Supabase, [Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore); Supabase, [Database Backups](https://supabase.com/docs/guides/platform/backups).
