begin;
alter table notifications add column test_device uuid references push_subscriptions(id) on delete cascade;
alter table notifications add column retry_after timestamptz;
alter table notifications add column attempts integer not null default 0;
alter table push_subscriptions add constraint valid_subscription check (
 subscription->>'endpoint' is not null and subscription->>'endpoint'=endpoint and
 endpoint ~ '^https://([a-z0-9-]+[.])*(web[.]push[.]apple[.]com|fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|wns[.]windows[.]com)/' and
 jsonb_typeof(subscription->'keys')='object' and subscription->'keys' ?& array['auth','p256dh']
) not valid;
create function public.request_push_test(device uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
if not exists(select 1 from push_subscriptions where id=device and owner=auth.uid()) then raise exception 'unknown device';end if;
insert into notifications(owner,kind,body,tag,destination,test_device)
values(auth.uid(),13,'Test powiadomień działa. Otwórz Moments.','test-'||floor(extract(epoch from now())/60),'moments',device);
end$$;
revoke all on function request_push_test(uuid) from public,anon;
grant execute on function request_push_test(uuid) to authenticated;
create function public.take_push_jobs() returns setof public.notifications language sql security definer set search_path=public,pg_temp as $$
update notifications set retry_after=now()+interval '2 minutes',attempts=attempts+1
where id in (select id from notifications where not sent and attempts<5 and created_at>now()-interval '1 hour' and (retry_after is null or retry_after<=now()) order by created_at limit 40 for update skip locked)
returning *$$;
revoke all on function take_push_jobs() from public,anon,authenticated;
grant execute on function take_push_jobs() to service_role;
create index pending_push_jobs on notifications(created_at) where not sent and attempts<5;
commit;
