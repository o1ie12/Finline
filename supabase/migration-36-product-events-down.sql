-- Down for migration-36. The event log and its cleanup function go; the app
-- drops events quietly without the table (lib/db.ts).
begin;
drop function if exists public.delete_old_product_events();
drop table if exists public.product_events;
commit;
