-- Down for migration-33. Refuses while any student can sign in only by a
-- hashed code (after migration-34, or with ACCESS_CODES_HASHED_ONLY=1): the
-- plain code is gone and dropping the hash would lock them out. Undo 34's
-- rollout first (ACCESS_CODES_HASHED_ONLY off; those students then need a
-- new code). Otherwise the hash and epoch go; every code still works by its
-- plain copy, and every signed fs_uid cookie stops matching (the app falls
-- back to the code cookie, or the student signs in with Google again).

begin;

do $$
declare
  locked bigint;
begin
  -- A second run finds no column to check.
  if not exists (select 1 from information_schema.columns where table_name = 'students' and column_name = 'access_code_hash') then
    return;
  end if;
  execute 'select count(*) from public.students where access_code is null and access_code_hash is not null and google_uid is null' into locked;
  if locked > 0 then
    raise exception 'migration-33 down: % student(s) have only a hashed code; dropping the hash would lock them out', locked;
  end if;
end $$;

alter table public.students drop constraint if exists students_has_auth_method;
alter table public.students add constraint students_has_auth_method
  check (access_code is not null or google_uid is not null);
drop index if exists public.students_access_code_hash_key;
alter table public.students drop column if exists session_epoch;
alter table public.students drop column if exists access_code_hash;

commit;
