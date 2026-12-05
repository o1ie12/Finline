-- 人生 (2026-12): where a result came from.
--
--   context   'course'   played in 課程, as every row before this migration
--             'life'     played as a chapter of the life (the chapter's
--                        quick questions in line_tests)
--             'practice' replayed in 練習; never feeds the life
--
-- On task_results, simulation_runs and line_tests. Teacher pages and class
-- reports read every row as before; the life reads its own context and
-- ignores practice. Additive: a default of 'course' keeps existing rows and
-- the code deployed before this working. Safe to apply before the code that
-- uses it (the code falls back when the column is missing). Idempotent. RLS
-- is unchanged: on, with no policies; the server reads with the service role.

begin;

alter table public.task_results
  add column if not exists context text not null default 'course';
alter table public.simulation_runs
  add column if not exists context text not null default 'course';
alter table public.line_tests
  add column if not exists context text not null default 'course';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'task_results_context_check') then
    alter table public.task_results add constraint task_results_context_check check (context in ('course', 'life', 'practice'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'simulation_runs_context_check') then
    alter table public.simulation_runs add constraint simulation_runs_context_check check (context in ('course', 'life', 'practice'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'line_tests_context_check') then
    alter table public.line_tests add constraint line_tests_context_check check (context in ('course', 'life', 'practice'));
  end if;
end $$;

commit;
