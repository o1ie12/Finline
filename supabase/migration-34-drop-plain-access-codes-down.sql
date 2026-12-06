-- Down for migration-34: nothing to run. The plain codes cannot be rebuilt
-- from their hashes; that is the point of hashing them. Students keep
-- signing in by the hash. To go back to plain codes for new students, set
-- ACCESS_CODES_HASHED_ONLY=0 and redeploy: new and changed codes are then
-- stored in both forms again. A student whose plain code was cleared keeps
-- only the hash until they change their code.
select 1;
