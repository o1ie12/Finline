-- Home preference: 遊戲 (rebuild Phase 2). migration-37 limits students.home
-- to 'life' and 'courses'; this allows 'games' (/games), which a new account
-- gets once NEXT_PUBLIC_TABS_V2 is on. A student who already has a home keeps
-- it: no row changes here, and the default stays 'life'.
--
-- Additive. Idempotent. Before it runs, lib/db.ts setStudentHome answers
-- "unavailable" for 'games' (the check refuses it, 23514) and the student
-- lands on 人生. Applied by hand.

begin;

alter table public.students drop constraint if exists students_home_check;
alter table public.students add constraint students_home_check check (home in ('life', 'courses', 'games'));

commit;
