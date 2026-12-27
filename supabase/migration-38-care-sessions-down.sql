-- Down for migration-38. The care session tables and their cleanup function
-- go; the session pages say sessions are not available (lib/db.ts
-- CareUnavailableError).
begin;
drop function if exists public.delete_old_care_sessions();
drop table if exists public.care_help_taps;
drop table if exists public.care_players;
drop table if exists public.care_sessions;
commit;
