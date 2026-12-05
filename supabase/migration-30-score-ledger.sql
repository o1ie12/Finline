-- The score ledger for 組隊 (docs/plan-groups.md, Phase 1).
--
--   task_results        gains passed, clean_first_try and elapsed_ms (null on
--                       rows from before this), and one row per attempt
--                       number: (student_id, task_set_id, attempt) is unique.
--                       Rows that already share an attempt number are
--                       renumbered first, in the order they were made.
--   task_first_answers  the first answer a signed-in student gave to each
--                       scored step of a station, on their first attempt, at
--                       /api/task/check. Only the first is kept.
--   score_events        what happened, once: a station cleared cleanly on the
--                       first try ('station_clear', ref 'station:<n>'), a
--                       徽章 earned ('milestone', ref the badge id), or a life
--                       started over ('reset', any number of them). week_start
--                       is the Asia/Taipei Monday, day the Asia/Taipei date.
--                       counts is false for a clear past the day's cap, and
--                       for everything that is not a clear.
--   student_badges      the 徽章 a student has, kept for good.
--
--   ledger_station_clear()  records a clear and decides whether it counts,
--                           under a per-student lock so two submits at once
--                           cannot both be the third of the day.
--   ledger_badge()          records a 徽章 and its event; a second time is a no-op.
--
-- Additive except the renumbering (which only touches rows that collide).
-- Idempotent. RLS on with no policies: only the service role reaches these,
-- and only the service role may call the functions. Every foreign key
-- cascades with the student; nothing here outlives an account.
--
-- Badges already reached in a solo life (the save's story.milestones) are
-- copied into student_badges at the end, dated with the save's last update.
-- No station clear is backfilled: the first week starts at zero for everyone.

begin;

-- 1. task_results ------------------------------------------------------------

with dup as (
  select student_id, task_set_id
  from public.task_results
  group by student_id, task_set_id, attempt
  having count(*) > 1
), ranked as (
  select t.id, row_number() over (partition by t.student_id, t.task_set_id order by t.created_at, t.id) as rn
  from public.task_results t
  where (t.student_id, t.task_set_id) in (select student_id, task_set_id from dup)
)
update public.task_results t
set attempt = r.rn
from ranked r
where t.id = r.id and t.attempt <> r.rn;

create unique index if not exists task_results_attempt_key
  on public.task_results (student_id, task_set_id, attempt);

alter table public.task_results add column if not exists passed boolean null;
alter table public.task_results add column if not exists clean_first_try boolean null;
alter table public.task_results add column if not exists elapsed_ms integer null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'task_results_elapsed_ms_check') then
    alter table public.task_results
      add constraint task_results_elapsed_ms_check check (elapsed_ms is null or elapsed_ms >= 0);
  end if;
end $$;

-- 2. task_first_answers ------------------------------------------------------

create table if not exists public.task_first_answers (
  student_id  uuid not null references public.students (id) on delete cascade,
  task_set_id text not null,
  step_id     text not null,
  correct     boolean not null,
  answered_at timestamptz not null default now(),
  primary key (student_id, task_set_id, step_id)
);
alter table public.task_first_answers enable row level security;

-- 3. score_events ------------------------------------------------------------

create table if not exists public.score_events (
  id         bigint generated always as identity primary key,
  student_id uuid not null references public.students (id) on delete cascade,
  kind       text not null check (kind in ('station_clear', 'milestone', 'reset')),
  ref        text not null,
  earned_at  timestamptz not null default now(),
  week_start date not null check (extract(isodow from week_start) = 1),
  day        date not null,
  counts     boolean not null default false
);
create unique index if not exists score_events_once
  on public.score_events (student_id, kind, ref) where kind <> 'reset';
create index if not exists score_events_week_idx
  on public.score_events (week_start, student_id);
alter table public.score_events enable row level security;

-- 4. student_badges ----------------------------------------------------------

create table if not exists public.student_badges (
  student_id uuid not null references public.students (id) on delete cascade,
  badge_id   text not null,
  earned_at  timestamptz not null default now(),
  primary key (student_id, badge_id)
);
alter table public.student_badges enable row level security;

-- 5. functions ---------------------------------------------------------------

-- True: recorded and counts. False: recorded past the day's cap. Null: this
-- station was already cleared once (nothing written).
create or replace function public.ledger_station_clear(
  p_student uuid, p_ref text, p_earned_at timestamptz, p_day date, p_week_start date, p_cap integer
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  n integer;
  c boolean;
begin
  perform pg_advisory_xact_lock(hashtext('ledger:' || p_student::text));
  if exists (select 1 from public.score_events
             where student_id = p_student and kind = 'station_clear' and ref = p_ref) then
    return null;
  end if;
  select count(*) into n from public.score_events
  where student_id = p_student and kind = 'station_clear' and day = p_day and counts;
  c := n < p_cap;
  insert into public.score_events (student_id, kind, ref, earned_at, week_start, day, counts)
  values (p_student, 'station_clear', p_ref, p_earned_at, p_week_start, p_day, c);
  return c;
end
$$;

-- True when the 徽章 is new, false when the student already had it.
create or replace function public.ledger_badge(
  p_student uuid, p_badge text, p_earned_at timestamptz, p_day date, p_week_start date
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  added integer;
begin
  insert into public.score_events (student_id, kind, ref, earned_at, week_start, day, counts)
  values (p_student, 'milestone', p_badge, p_earned_at, p_week_start, p_day, false)
  on conflict (student_id, kind, ref) where kind <> 'reset' do nothing;
  insert into public.student_badges (student_id, badge_id, earned_at)
  values (p_student, p_badge, p_earned_at)
  on conflict (student_id, badge_id) do nothing;
  get diagnostics added = row_count;
  return added > 0;
end
$$;

revoke all on function public.ledger_station_clear(uuid, text, timestamptz, date, date, integer) from public;
revoke all on function public.ledger_badge(uuid, text, timestamptz, date, date) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.ledger_station_clear(uuid, text, timestamptz, date, date, integer) to service_role;
    grant execute on function public.ledger_badge(uuid, text, timestamptz, date, date) to service_role;
  end if;
end $$;

-- 6. badges already reached in a solo life -----------------------------------

-- One statement, no temporary table: the Supabase SQL editor does not keep a
-- temporary table from one statement to the next.
with reached as (
  select s.student_id, ms.id as badge_id, s.updated_at as earned_at
  from public.life_game_saves s
  cross join lateral jsonb_array_elements_text(
    case when jsonb_typeof(s.state -> 'story' -> 'milestones') = 'array'
         then s.state -> 'story' -> 'milestones' else '[]'::jsonb end
  ) as ms(id)
  where s.class_team_id is null
    and s.student_id is not null
    and ms.id in ('scamRefused', 'dca', 'ef3', 'debtFree', 'chapterAll')
), events as (
  insert into public.score_events (student_id, kind, ref, earned_at, week_start, day, counts)
  select student_id, 'milestone', badge_id, earned_at,
         date_trunc('week', earned_at at time zone 'Asia/Taipei')::date,
         (earned_at at time zone 'Asia/Taipei')::date,
         false
  from reached
  on conflict (student_id, kind, ref) where kind <> 'reset' do nothing
)
insert into public.student_badges (student_id, badge_id, earned_at)
select student_id, badge_id, earned_at from reached
on conflict (student_id, badge_id) do nothing;

commit;
