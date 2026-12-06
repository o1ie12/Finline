-- Hashed access codes and 換一組代碼 (master fix spec, Phase G1/G2).
--
--   students.access_code_hash  HMAC-SHA256 of the code under the server's
--                              ACCESS_CODE_SECRET (lib/accessCodeHash.ts).
--                              The app looks a code up by it. Unique where
--                              present.
--   students.session_epoch     moves on by one at each 換一組代碼. A signed
--                              fs_uid cookie carries the epoch it was issued
--                              for, so a change signs every other device out.
--   students_has_auth_method   now also accepts a row with only a hash: after
--                              step 5 of the rollout a code lives only as its
--                              hash.
--
-- Step 2 of the rollout (docs/archive/redesign/master-fix-phase-g-report.md):
-- apply after ACCESS_CODE_SECRET is set and deployed. Plain codes stay;
-- nothing stops working. Additive. Idempotent. students already has RLS on
-- with no policies; nothing about that changes.

begin;

alter table public.students add column if not exists access_code_hash text;
alter table public.students add column if not exists session_epoch integer not null default 0;
create unique index if not exists students_access_code_hash_key
  on public.students (access_code_hash) where access_code_hash is not null;

alter table public.students drop constraint if exists students_has_auth_method;
alter table public.students add constraint students_has_auth_method
  check (access_code is not null or access_code_hash is not null or google_uid is not null);

commit;
