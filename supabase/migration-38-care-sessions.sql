-- Care pilot sessions (docs/care-pilot.md section 4). NOT APPLIED: Oliver
-- applies it by hand after reviewing it (the spec's second hard stop).
--
--   care_sessions    one row per session a 社工 opens: its code, who opened
--                    it, the audience (default or care), the playlist, open
--                    or ended, and times. No label and no name of the home.
--   care_players     one row per player: a nickname (1 to 8 characters), the
--                    answer indexes of the first and second round (-1 = not
--                    answered), the step reached and times. Nothing else:
--                    no account, no age, no school, no free text.
--   care_help_taps   one row per tap on 這是什麼意思？: the session and the
--                    step. No player.
--
--   delete_old_care_sessions()  deletes sessions created more than 120 days
--                    ago (KEEP_DAYS in lib/classRooms.ts) with their players
--                    and taps; run it monthly with delete_old_product_events
--                    (supabase/README.md). Returns the sessions deleted.
--
-- Additive. Idempotent. RLS on with no policies: only the service role
-- reaches these tables, like the other tables. Down: migration-38-care-sessions-down.sql.

begin;

create table if not exists public.care_sessions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  host_student_id uuid not null references public.students(id) on delete cascade,
  audience text not null check (audience in ('default', 'care')),
  playlist text not null check (playlist in ('first')),
  status text not null default 'open' check (status in ('open', 'ended')),
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists care_sessions_host on public.care_sessions (host_student_id, created_at);

create table if not exists public.care_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.care_sessions(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 8),
  pre smallint[] check (pre is null or array_length(pre, 1) = 5),
  post smallint[] check (post is null or array_length(post, 1) = 5),
  step text not null default 'pre' check (step in ('pre', 'fraud', 'payslip', 'lease', 'month', 'post', 'end')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists care_players_session on public.care_players (session_id);

create table if not exists public.care_help_taps (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.care_sessions(id) on delete cascade,
  step text not null check (step in ('pre', 'fraud', 'payslip', 'lease', 'month', 'post', 'end')),
  at timestamptz not null default now()
);
create index if not exists care_help_taps_session on public.care_help_taps (session_id);

alter table public.care_sessions enable row level security;
alter table public.care_players enable row level security;
alter table public.care_help_taps enable row level security;

create or replace function public.delete_old_care_sessions()
returns bigint
language sql
security invoker
set search_path = public
as $$
  with gone as (
    delete from public.care_sessions where created_at < now() - interval '120 days' returning 1
  )
  select count(*) from gone;
$$;
revoke all on function public.delete_old_care_sessions() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.delete_old_care_sessions() to service_role;
  end if;
end $$;

commit;
