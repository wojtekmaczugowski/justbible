begin;
create schema if not exists namiot_private;
revoke all on schema namiot_private from public,anon,authenticated;
create table namiot_private.invites(
 digest text primary key, valid_until timestamptz not null default now()+interval '30 days',
 redeemed timestamptz, account uuid references auth.users on delete set null
);
alter table namiot_private.invites enable row level security;
create function public.redeem_test_access(proof text) returns boolean language plpgsql security definer set search_path='' as $$
begin
update namiot_private.invites set redeemed=now() where digest=proof and redeemed is null and valid_until>now();
return found;
end$$;
create function public.finish_test_access(proof text, person uuid) returns void language sql security definer set search_path='' as $$
update namiot_private.invites set account=person,redeemed=case when person is null then null else redeemed end where digest=proof and account is null and redeemed is not null$$;
revoke all on function public.redeem_test_access(text),public.finish_test_access(text,uuid) from public,anon,authenticated;
grant execute on function public.redeem_test_access(text),public.finish_test_access(text,uuid) to service_role;
do $$declare f regprocedure;begin
for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.prorettype='trigger'::regtype and p.prosecdef loop
execute format('revoke all on function %s from public, anon, authenticated',f);
end loop;
end$$;
commit;
