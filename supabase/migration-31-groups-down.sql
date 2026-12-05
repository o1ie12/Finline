-- Down for migration-31. The 組隊 pages then show 組隊還沒開放 and every
-- group route answers 404; nothing else changes. Groups and memberships
-- are lost.
begin;
drop function if exists public.group_join(uuid, uuid, text, text);
drop function if exists public.group_create(uuid, text, text, text, text);
drop function if exists public.group_count_kind(uuid, text);
drop table if exists public.group_members;
drop table if exists public.groups;
drop function if exists public.groups_archive_orphan();
commit;
