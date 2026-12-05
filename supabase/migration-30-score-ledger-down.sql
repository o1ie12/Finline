-- Down for migration-30. The code keeps working without it: nothing is
-- counted, no 徽章 is recorded, and resets have no cooldown (each logs a
-- warning). The ledger, the badges and the first answers are lost. Attempt
-- numbers that were renumbered stay renumbered (they were duplicates).
begin;
drop function if exists public.ledger_station_clear(uuid, text, timestamptz, date, date, integer);
drop function if exists public.ledger_badge(uuid, text, timestamptz, date, date);
drop table if exists public.student_badges;
drop table if exists public.score_events;
drop table if exists public.task_first_answers;
drop index if exists public.task_results_attempt_key;
alter table if exists public.task_results drop constraint if exists task_results_elapsed_ms_check;
alter table if exists public.task_results drop column if exists elapsed_ms;
alter table if exists public.task_results drop column if exists clean_first_try;
alter table if exists public.task_results drop column if exists passed;
commit;
