-- Kept class codes (master fix spec, Phase H). A teacher can keep a quiz
-- room's code for the term ("整學期保留這個代碼"):
--
--   class_rooms.keep_until  while in the future, the room stays open
--                           however long it sits unused (the 48-hour idle
--                           close, D16, does not apply), and the host can
--                           start another round on the same code. Null = an
--                           ordinary room. Set by the app to 120 days ahead.
--
-- Additive. Idempotent. class_rooms keeps its RLS (on, no policies). Needs
-- migration-27 (host_student_id).

begin;

alter table public.class_rooms add column if not exists keep_until timestamptz;
create index if not exists class_rooms_host_kept_idx
  on public.class_rooms (host_student_id, keep_until) where keep_until is not null;

commit;
