-- Down for migration-37. Everyone lands on 人生 again; the 設定 control
-- answers 現在還不能改 (lib/db.ts falls back without the column).
begin;
alter table public.students drop constraint if exists students_home_check;
alter table public.students drop column if exists home;
commit;
