-- Home preference (user-flow spec, Phase E). Where a student lands when they
-- open 錢途: 'life' (人生, the default) or 'courses' (課程, /map). Set in
-- 設定, by 我想先上課 on /life/start, or by signing up from a course page.
-- The tab order does not change.
--
-- Additive. Idempotent. Every existing student reads as 'life', which is
-- where they land today. students keeps its RLS (on, no policies).

begin;

alter table public.students add column if not exists home text not null default 'life';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'students_home_check') then
    alter table public.students add constraint students_home_check check (home in ('life', 'courses'));
  end if;
end $$;

commit;
