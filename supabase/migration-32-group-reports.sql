-- 組隊 reports (master fix spec, Phase F3). A member of a friend group can
-- tap 「檢舉這個組隊」 on /groups/<id>: the group's name is then hidden for
-- that member, and the report is kept here for an adult to review.
--
--   group_reports  one row per group per reporter. name is the group's name
--                  when it was reported (what was reported, even if the
--                  group is later archived). The owner never sees who
--                  reported: no route reads this table for anyone but the
--                  reporter themself (lib/groups/server.ts).
--
-- Additive. Idempotent. RLS on with no policies: only the service role
-- reaches it. Needs migration-31 (groups).

begin;

create table if not exists public.group_reports (
  group_id            uuid not null references public.groups (id) on delete cascade,
  reporter_student_id uuid not null references public.students (id) on delete cascade,
  name                text not null check (char_length(name) between 1 and 20),
  created_at          timestamptz not null default now(),
  primary key (group_id, reporter_student_id)
);
create index if not exists group_reports_reporter_idx
  on public.group_reports (reporter_student_id);
alter table public.group_reports enable row level security;

commit;
