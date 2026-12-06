-- Down for migration-32. 「檢舉這個組隊」 then answers 暫時無法檢舉 and a
-- hidden name shows again for the member who reported it. The reports are
-- lost.
begin;
drop table if exists public.group_reports;
commit;
