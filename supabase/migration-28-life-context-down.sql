-- Reverses migration-28-life-context.sql. Drops the context columns; rows
-- from 練習 and the life's quick questions then read as course rows.
-- `if exists` on task_results: run after migration-24-down (a second down
-- pass) the table is already gone.

begin;

alter table if exists public.task_results drop constraint if exists task_results_context_check;
alter table public.simulation_runs drop constraint if exists simulation_runs_context_check;
alter table public.line_tests drop constraint if exists line_tests_context_check;
alter table if exists public.task_results drop column if exists context;
alter table public.simulation_runs drop column if exists context;
alter table public.line_tests drop column if exists context;

commit;
