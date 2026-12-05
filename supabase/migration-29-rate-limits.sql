-- Rate limits that hold across every server instance (pre-pilot Phase 3).
--
--   rate_limit_hits   one counter per (key, window). `key` is a limit's name
--                     and an HMAC of what it counts (a network address, a
--                     code, a student id, or 'all'), never the value itself:
--                     lib/rateLimit.ts builds it. `window_start` is the start
--                     of a fixed window (15 minutes, an hour or a Taiwan day).
--   rate_limit_hit()  adds one to a counter and returns the new count, in one
--                     statement, so two servers counting at once cannot both
--                     read 9 and write 10. Rows older than two days are
--                     deleted now and then by the same call.
--
-- What uses it: failed access codes (POST /api/session, the code cookie,
-- link-by-code), signups per address, and the coach's per-student and
-- site-wide daily caps (whose rows are also the coach's count per day).
--
-- Additive: a new table and a new function. The code deployed before this
-- never reads them, and the code after it lets requests through (with a
-- logged warning) until this is applied. Idempotent. RLS on with no
-- policies, as every other table: only the service role reaches it, and only
-- the service role may call the function.

begin;

create table if not exists public.rate_limit_hits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);
create index if not exists rate_limit_hits_window_idx
  on public.rate_limit_hits (window_start);

alter table public.rate_limit_hits enable row level security;

create or replace function public.rate_limit_hit(p_key text, p_window_start timestamptz)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  n integer;
begin
  insert into public.rate_limit_hits as r (key, window_start, hits)
  values (p_key, p_window_start, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into n;
  -- About one call in fifty clears out the old windows.
  if random() < 0.02 then
    delete from public.rate_limit_hits where window_start < now() - interval '2 days';
  end if;
  return n;
end
$$;

revoke all on function public.rate_limit_hit(text, timestamptz) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.rate_limit_hit(text, timestamptz) to service_role;
  end if;
end $$;

commit;
