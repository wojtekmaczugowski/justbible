begin;
-- Explicit grants for new projects with restricted Data API defaults.
grant usage on schema public to service_role, authenticated;
grant select on public.user_settings to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select, update(sent) on public.notifications to service_role;
grant select, insert, update on public.daily_readings to service_role;
do $$
declare fn regprocedure;
begin
for fn in select p.oid::regprocedure from pg_proc p
where p.pronamespace='public'::regnamespace and p.proname in
('is_admin','friends','blocked','visible_post','pair_days','social','totals','moderate','suspend_user','delete_me','respond_prayer','member_of','secure_member','join_circle')
loop
execute format('revoke all on function %s from public, anon',fn);
execute format('grant execute on function %s to authenticated',fn);
end loop;
end$$;
create index if not exists push_subscriptions_owner_idx on public.push_subscriptions(owner);
create index if not exists notifications_test_device_idx on public.notifications(test_device) where test_device is not null;
commit;
