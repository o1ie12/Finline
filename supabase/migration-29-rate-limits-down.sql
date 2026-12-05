-- Down for migration-29. The code keeps working without it: every limit
-- lets requests through and logs a warning, so take the limits off on
-- purpose only. The counters (and the coach's count per day) are lost.
begin;
drop function if exists public.rate_limit_hit(text, timestamptz);
drop table if exists public.rate_limit_hits;
commit;
