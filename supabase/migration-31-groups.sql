-- 組隊 (docs/plan-groups.md, Phase 3): groups of classmates or friends who
-- join with a link. No board yet: this holds who is in which group, under
-- which generated nickname, and how they joined.
--
--   groups         join_code is the 組隊碼 (KPX-482: three letters, a dash,
--                  three digits), shown in the link /join/<code>. name is
--                  one of the app's presets, never free text. kind is
--                  'class' or 'friends'. When the owner's account is
--                  deleted, owner_student_id goes null and the group is
--                  archived (a trigger). board_enabled stays false until
--                  Phase 4.
--   group_members  one row per student per group; leaving sets left_at,
--                  removal by the owner also sets role 'removed' (they
--                  cannot rejoin by the same group). nickname is generated
--                  (形容詞+動物) and unique among the group's current members.
--                  joined_via is where the link came from (line, ig, copy)
--                  or 'code' when typed.
--
--   group_create()  creates a group and its owner's membership, and
--   group_join()    joins one, each under a per-student lock (and join under
--                   a per-group lock too), so the limits hold when two
--                   requests race: 1 class group and 2 friend groups per
--                   student, at most 3 open groups owned, and the group's
--                   max_members.
--
--   student_badges.seen_at  (migration-30's table) when the student opened
--                  the 「你拿到徽章」 notice on the 人生 home. Null = not yet. When
--                  the column is first added, every badge already there
--                  (migration-30's backfill) is marked seen, so nobody gets a
--                  notice for an old achievement. Kept apart from the life
--                  save, so a reset never brings a notice back.
--
-- Additive. Idempotent. RLS on with no policies: only the service role
-- reaches these, and only the service role may call the functions. Every
-- route checks membership itself (lib/groups/server.ts requireGroupMember).

begin;

create table if not exists public.groups (
  id               uuid primary key default gen_random_uuid(),
  join_code        text not null unique check (join_code ~ '^[A-Z]{3}-[0-9]{3}$'),
  name             text not null check (char_length(name) between 1 and 20),
  kind             text not null check (kind in ('class', 'friends')),
  owner_student_id uuid null references public.students (id) on delete set null,
  max_members      integer not null default 30 check (max_members between 3 and 40),
  board_enabled    boolean not null default false,
  created_at       timestamptz not null default now(),
  archived_at      timestamptz null
);
create index if not exists groups_owner_open_idx
  on public.groups (owner_student_id) where archived_at is null;
alter table public.groups enable row level security;

create table if not exists public.group_members (
  group_id      uuid not null references public.groups (id) on delete cascade,
  student_id    uuid not null references public.students (id) on delete cascade,
  role          text not null default 'member' check (role in ('owner', 'member', 'removed')),
  nickname      text not null check (char_length(nickname) between 2 and 12),
  joined_at     timestamptz not null default now(),
  left_at       timestamptz null,
  board_opt_out boolean not null default false,
  joined_via    text null check (joined_via in ('line', 'ig', 'copy', 'code')),
  primary key (group_id, student_id)
);
create unique index if not exists group_members_nickname_key
  on public.group_members (group_id, lower(nickname)) where left_at is null;
create index if not exists group_members_student_idx
  on public.group_members (student_id) where left_at is null;
alter table public.group_members enable row level security;

-- An owner's account deleted: the group is archived with it.
create or replace function public.groups_archive_orphan()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.owner_student_id is null and old.owner_student_id is not null and new.archived_at is null then
    new.archived_at := now();
  end if;
  return new;
end
$$;
drop trigger if exists groups_archive_orphan on public.groups;
create trigger groups_archive_orphan
  before update of owner_student_id on public.groups
  for each row execute function public.groups_archive_orphan();

-- How many open groups of a kind a student is in now.
create or replace function public.group_count_kind(p_student uuid, p_kind text)
returns integer
language sql
stable
set search_path = public
as $$
  select count(*)::integer
  from public.group_members m join public.groups g on g.id = m.group_id
  where m.student_id = p_student and m.left_at is null and g.archived_at is null and g.kind = p_kind;
$$;

-- The new group's id, or why not: limit_owned | limit_class | limit_friends | code_taken.
create or replace function public.group_create(
  p_student uuid, p_code text, p_name text, p_kind text, p_nickname text
)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('groups:' || p_student::text));
  if (select count(*) from public.groups where owner_student_id = p_student and archived_at is null) >= 3 then
    return 'limit_owned';
  end if;
  if public.group_count_kind(p_student, p_kind) >= (case when p_kind = 'class' then 1 else 2 end) then
    return case when p_kind = 'class' then 'limit_class' else 'limit_friends' end;
  end if;
  begin
    insert into public.groups (join_code, name, kind, owner_student_id)
    values (p_code, p_name, p_kind, p_student)
    returning id into new_id;
  exception when unique_violation then
    return 'code_taken';
  end;
  insert into public.group_members (group_id, student_id, role, nickname, joined_via)
  values (new_id, p_student, 'owner', p_nickname, null);
  return new_id::text;
end
$$;

-- joined | already | archived | removed | full | limit_class | limit_friends | nickname_taken.
create or replace function public.group_join(
  p_group uuid, p_student uuid, p_nickname text, p_via text
)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  g public.groups;
  m public.group_members;
  had boolean;
begin
  perform pg_advisory_xact_lock(hashtext('groups:' || p_student::text));
  perform pg_advisory_xact_lock(hashtext('group:' || p_group::text));
  select * into g from public.groups where id = p_group;
  if not found or g.archived_at is not null then
    return 'archived';
  end if;
  select * into m from public.group_members where group_id = p_group and student_id = p_student;
  had := found;
  if had and m.left_at is null then
    return 'already';
  end if;
  if had and m.role = 'removed' then
    return 'removed';
  end if;
  if (select count(*) from public.group_members where group_id = p_group and left_at is null) >= g.max_members then
    return 'full';
  end if;
  if public.group_count_kind(p_student, g.kind) >= (case when g.kind = 'class' then 1 else 2 end) then
    return case when g.kind = 'class' then 'limit_class' else 'limit_friends' end;
  end if;
  if exists (select 1 from public.group_members
             where group_id = p_group and left_at is null and lower(nickname) = lower(p_nickname)) then
    return 'nickname_taken';
  end if;
  insert into public.group_members (group_id, student_id, role, nickname, joined_via)
  values (p_group, p_student, 'member', p_nickname, p_via)
  on conflict (group_id, student_id) do update
    set role = 'member', nickname = excluded.nickname, joined_at = now(), left_at = null,
        board_opt_out = false, joined_via = excluded.joined_via;
  return 'joined';
end
$$;

-- 徽章 notices: seen_at on student_badges (needs migration-30).
do $$
begin
  if to_regclass('public.student_badges') is not null
     and not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'student_badges' and column_name = 'seen_at') then
    alter table public.student_badges add column seen_at timestamptz;
    -- Only on first add: a rerun must not mark new notices seen.
    update public.student_badges set seen_at = earned_at;
  end if;
end $$;

revoke all on function public.group_count_kind(uuid, text) from public;
revoke all on function public.group_create(uuid, text, text, text, text) from public;
revoke all on function public.group_join(uuid, uuid, text, text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.group_count_kind(uuid, text) to service_role;
    grant execute on function public.group_create(uuid, text, text, text, text) to service_role;
    grant execute on function public.group_join(uuid, uuid, text, text) to service_role;
  end if;
end $$;

commit;
