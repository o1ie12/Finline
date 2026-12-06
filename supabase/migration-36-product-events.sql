-- Product events (user-flow spec, Phase A). An anonymous log of a few steps
-- (landing view, hero click, the guest game, first choice, sign-up, chapter
-- done, 練習 plays, minutes per area) so the "games first or life first"
-- question is settled by numbers.
--
--   product_events  one row per event. anon_id is the fs_anon cookie (a
--                   random uuid, no person behind it). student_id is set
--                   only when the visitor is signed in. props holds a few
--                   allowed fields per event (lib/events.ts): never a name,
--                   a code, a school or free text. variant is the landing
--                   test's button version.
--
--   delete_old_product_events()  deletes rows older than 120 days; run it
--                   monthly (supabase/README.md). Returns the rows deleted.
--
-- Additive. Idempotent. RLS on with no policies: only the service role
-- reaches it, like the other tables.

begin;

create table if not exists public.product_events (
  id bigint generated always as identity primary key,
  anon_id uuid not null,
  student_id uuid references public.students(id) on delete set null,
  name text not null check (char_length(name) <= 40),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 1024),
  variant text check (variant in ('game', 'life')),
  created_at timestamptz not null default now()
);
create index if not exists product_events_name_time on public.product_events (name, created_at);
create index if not exists product_events_anon on public.product_events (anon_id, created_at);
alter table public.product_events enable row level security;
-- no policies: only the service-role client reads or writes

create or replace function public.delete_old_product_events()
returns bigint
language sql
security invoker
set search_path = public
as $$
  with gone as (
    delete from public.product_events where created_at < now() - interval '120 days' returning 1
  )
  select count(*) from gone;
$$;
revoke all on function public.delete_old_product_events() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.delete_old_product_events() to service_role;
  end if;
end $$;

commit;
