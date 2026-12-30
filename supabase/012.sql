-- Only public scripture references, distinct from administrator overrides.
create table public.reading_calendar (
  day date primary key, refs jsonb not null check(jsonb_typeof(refs)='object'),
  updated_at timestamptz not null default now()
);
alter table public.reading_calendar enable row level security;
revoke all on public.reading_calendar from public,anon,authenticated;
grant select on public.reading_calendar to anon,authenticated;
grant select,insert,update on public.reading_calendar to service_role;
create policy read_calendar on public.reading_calendar for select to anon,authenticated using(true);
select vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'namiot_readings');
create function public.check_readings_token(candidate text) returns boolean language sql security definer
set search_path=pg_catalog,pg_temp as $$
 select exists(select from vault.decrypted_secrets where name='namiot_readings' and decrypted_secret=candidate)
$$;
revoke all on function public.check_readings_token(text) from public,anon,authenticated;
grant execute on function public.check_readings_token(text) to service_role;
create function public.refresh_reading_calendar() returns bigint language sql security invoker
set search_path=pg_catalog,pg_temp as $$
 select net.http_post(url:='https://PROJECT_REF.supabase.co/functions/v1/reading-refs',
 headers:=jsonb_build_object('Content-Type','application/json','x-calendar-token',
 (select decrypted_secret from vault.decrypted_secrets where name='namiot_readings')),
 body:='{}'::jsonb,timeout_milliseconds:=60000);
$$;
revoke all on function public.refresh_reading_calendar() from public,anon,authenticated;
-- Both possible UTC midnight offsets in Warsaw, plus retries.
select cron.schedule('namiot-reading-calendar','5 5,11,17,22,23 * * *','select public.refresh_reading_calendar()');
