begin;
alter table bible_bookmarks add column events bigint[];
create table widget_preferences(id uuid primary key default gen_random_uuid(),owner uuid unique not null references auth.users on delete cascade,size int default 1 check(size in(0,1,2)),peer uuid references auth.users on delete set null);
create table home_layout_preferences(id uuid primary key default gen_random_uuid(),owner uuid unique not null references auth.users on delete cascade,positions int[] not null,hidden int[] default '{}');
alter table widget_preferences enable row level security;
alter table home_layout_preferences enable row level security;
grant select,insert,update,delete on widget_preferences,home_layout_preferences to authenticated;
create policy mine on widget_preferences for all to authenticated using(auth.uid()=owner) with check(auth.uid()=owner);
create policy mine on home_layout_preferences for all to authenticated using(auth.uid()=owner) with check(auth.uid()=owner);
create view monthly_recaps with(security_invoker=true) as select owner,to_char(day,'YYYY-MM') period,count(distinct day) days,count(*) sessions,sum(seconds) measured_seconds,count(nullif(trim(note),'')) notes from prayer_sessions group by 1,2;
create view yearly_recaps with(security_invoker=true) as select owner,to_char(day,'YYYY') period,count(distinct day) days,count(*) sessions,sum(seconds) measured_seconds,count(nullif(trim(note),'')) notes from prayer_sessions group by 1,2;
grant select on monthly_recaps,yearly_recaps to authenticated;
create function widget_data(kind text) returns jsonb language plpgsql stable security invoker set search_path=public,pg_temp as $$
declare today date:=(now() at time zone 'Europe/Warsaw')::date;person uuid;pair uuid;result jsonb;
begin
if auth.uid() is null then raise exception 'login required';end if;
case kind
when 'word' then select jsonb_build_object('text',word->>'text','ref',word->>'ref','url','/?screen=word') into result from daily_readings where day=today and (word->>'share')::boolean;
when 'regularity' then select jsonb_build_object('series',coalesce((select days from personal_streaks where owner=auth.uid() and last_day between today-1 and today order by last_day desc limit 1),0),'week',(select jsonb_agg(exists(select from prayer_sessions where owner=auth.uid() and day=today-i) order by i desc) from generate_series(0,6) i),'url','/?screen=calendar') into result;
when 'prayer' then result:=jsonb_build_object('url','/?screen=prayer','readings','/?screen=readings');
when 'pair' then
select peer into person from widget_preferences where owner=auth.uid();
select id into pair from shared_streaks where status='ok' and person in(owner,peer) and auth.uid() in(owner,peer);
if pair is not null then
with dates as (select day,day-(row_number() over(order by day))::int grp from shared_streak_days where id=pair)
select jsonb_build_object('name',p.name,'avatar',p.avatar,'series',coalesce((select count(*) from dates group by grp having max(day)>=today-1 limit 1),0),'done',pair_days(pair)->'other','url','/?screen=friends') into result from profiles p where p.owner=person;end if;
else raise exception 'invalid kind';end case;return result;end$$;
revoke all on function widget_data(text) from public,anon;
grant execute on function widget_data(text) to authenticated;
commit;
