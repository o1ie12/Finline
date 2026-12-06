-- Down for migration-35. Kept rooms become ordinary rooms again: each
-- closes 48 hours after it was last used, and "整學期保留這個代碼" answers
-- 現在還不能保留代碼.
begin;
drop index if exists public.class_rooms_host_kept_idx;
alter table public.class_rooms drop column if exists keep_until;
commit;
