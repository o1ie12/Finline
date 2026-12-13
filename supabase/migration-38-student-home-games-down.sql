-- Down for migration-38. A student whose home is 遊戲 lands on 人生 again (the
-- default before it); 'life' and 'courses' are untouched. Turn
-- NEXT_PUBLIC_TABS_V2 off first, or new accounts simply land on 人生
-- (lib/db.ts falls back when the check refuses 'games').
-- Safe to run twice, and after migration-37's down (no column: nothing to do).
begin;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'students' and column_name = 'home') then
    update public.students set home = 'life' where home = 'games';
    alter table public.students drop constraint if exists students_home_check;
    alter table public.students add constraint students_home_check check (home in ('life', 'courses'));
  end if;
end $$;
commit;
