-- Drop the plain access codes (master fix spec, Phase G1, step 5 of the
-- rollout). Apply only after:
--   3. scripts/hash-access-codes.ts --apply has hashed every code, and
--   4. ACCESS_CODES_HASHED_ONLY=1 is set and deployed (the app stops
--      reading and writing plain codes).
-- It refuses if any student still has a plain code and no hash, so a
-- missed backfill cannot lock anyone out.
--
-- Not reversible: the codes cannot be recovered from their hashes (see the
-- down file). Needs migration-33. Idempotent: a second run finds nothing to
-- clear.

begin;

do $$
begin
  if to_regclass('public.students') is null
     or not exists (select 1 from information_schema.columns where table_name = 'students' and column_name = 'access_code_hash') then
    raise exception 'migration-34 needs migration-33 (students.access_code_hash)';
  end if;
  if exists (select 1 from public.students where access_code is not null and access_code_hash is null) then
    raise exception 'migration-34: % student(s) have a plain code and no hash; run scripts/hash-access-codes.ts --apply first',
      (select count(*) from public.students where access_code is not null and access_code_hash is null);
  end if;
end $$;

update public.students set access_code = null where access_code is not null;

commit;
