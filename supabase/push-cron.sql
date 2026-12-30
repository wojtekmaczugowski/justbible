-- Replace PROJECT_REF with the actual Supabase project reference before execution.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault;
do $$begin
if 'PROJECT_REF' !~ '^[a-z0-9]{20}$' then raise exception 'Missing project reference';end if;
if not exists(select from vault.secrets where name='namiot_dispatch') then
perform vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'namiot_dispatch');
end if;
end$$;
create or replace function public.dispatch_config(token text, candidate jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare keys jsonb;
begin
if token is null or not exists(select from vault.decrypted_secrets where name='namiot_dispatch' and decrypted_secret=token) then raise exception 'denied';end if;
perform pg_advisory_xact_lock(218092002);
select decrypted_secret::jsonb into keys from vault.decrypted_secrets where name='namiot_vapid';
if keys is null then
perform vault.create_secret(candidate::text,'namiot_vapid');
keys:=candidate;
end if;
return keys;
end$$;
revoke all on function dispatch_config(text,jsonb) from public,anon,authenticated;
grant execute on function dispatch_config(text,jsonb) to service_role;
create or replace function public.push_public_key() returns text language sql security definer set search_path=pg_catalog,pg_temp as $$
select decrypted_secret::jsonb->>'publicKey' from vault.decrypted_secrets where name='namiot_vapid'$$;
revoke all on function push_public_key() from public,anon;
grant execute on function push_public_key() to authenticated;
select cron.schedule('namiot-dispatch','* * * * *',$job$
select net.http_post(url:='https://PROJECT_REF.supabase.co/functions/v1/push-dispatch',
headers:=jsonb_build_object('Content-Type','application/json','x-dispatch-token',(select decrypted_secret from vault.decrypted_secrets where name='namiot_dispatch')),body:='{}'::jsonb,timeout_milliseconds:=45000);
$job$);
commit;
