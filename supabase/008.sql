begin;
-- Media have a dedicated bucket. Only the authenticated gateway can read the bytes.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('moments','moments',false,5242880,array['image/jpeg']);
create policy moment_upload on storage.objects for insert to authenticated with check(
 bucket_id='moments' and name ~ ('^'||auth.uid()::text||'/[a-f0-9-]{36}[.]jpg$'));
create table moments(
 id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,
 photo text not null unique,caption text check(length(caption)<=200),ref text check(length(ref)<=70),
 created timestamptz not null default now(),expires timestamptz not null default now()+interval '24 hours',
 check(expires=created+interval '24 hours'));
create index on moments(expires,owner);
create table moment_audience(
 moment uuid not null references moments on delete cascade,peer uuid not null references auth.users on delete cascade,
 friendship uuid references friendships on delete cascade,
 membership uuid references group_members on delete cascade,author_membership uuid references group_members on delete cascade,
 check((friendship is not null and membership is null and author_membership is null) or
 (friendship is null and membership is not null and author_membership is not null)));
create index on moment_audience(peer,moment);
create index on moment_audience(moment);
create table moment_views(id uuid primary key default gen_random_uuid(),moment uuid not null references moments on delete cascade,owner uuid not null references auth.users on delete cascade,unique(owner,moment));
create table moment_tags(id uuid primary key default gen_random_uuid(),moment uuid not null references moments on delete cascade,peer uuid not null references auth.users on delete cascade,status text default 'pending' check(status in ('pending','accepted','declined')),unique(moment,peer));
create table moment_reactions(id uuid primary key default gen_random_uuid(),moment uuid not null references moments on delete cascade,owner uuid not null references auth.users on delete cascade,kind text not null check(kind in('Amen','Serce','Modlę się za Ciebie','Wspieram Cię','Selfie')),photo text unique,unique(moment,owner),check((kind='Selfie')=(photo is not null)));
create table moment_pairs(id uuid primary key default gen_random_uuid(),first_id uuid not null references moments on delete cascade,second_id uuid not null references moments on delete cascade,owner uuid not null references auth.users on delete cascade,peer uuid not null references auth.users on delete cascade,status text default 'pending' check(status in ('pending','accepted','declined')),days int not null check(days>0));
create unique index on moment_pairs(least(first_id,second_id),greatest(first_id,second_id));
create table moment_reports(id uuid primary key default gen_random_uuid(),moment uuid not null,owner uuid not null references auth.users on delete cascade,peer uuid not null references auth.users on delete cascade,created timestamptz default now(),resolved bool default false,unique(moment,owner));
create table moment_archive(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,session uuid references prayer_sessions on delete set null,day date not null,created timestamptz not null,photo text not null,caption text,ref text,check(photo like owner::text||'/%'));
create index on moment_archive(owner,day);
create table moment_settings(id uuid primary key default gen_random_uuid(),owner uuid unique not null references auth.users on delete cascade,mode text not null check(mode in('off','fixed','random','friends','shared')),at_time text,until_time text,target text check(target in('camera','prayer')),check(mode<>'random' or at_time::time<until_time::time));
create table moment_alarms(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,peer uuid not null references auth.users on delete cascade,at_time text not null check(at_time::time is not null),status text not null default 'pending' check(status in('pending','accepted','declined')),check(owner<>peer));
create unique index one_alarm_per_pair on moment_alarms(owner,peer) where status<>'declined';
alter table groups add column moment_time text check(moment_time is null or moment_time::time is not null);
alter table notifications add column destination text;
do $$declare t text;begin
foreach t in array array['moments','moment_audience','moment_views','moment_tags','moment_reactions','moment_pairs','moment_reports','moment_archive','moment_settings','moment_alarms'] loop
execute format('alter table %I enable row level security',t);
execute format('revoke all on %I from public,anon,authenticated',t);
if t<>'moment_audience' then execute format('grant select on %I to authenticated',t);end if;
end loop;end$$;
grant insert,update,delete on moment_archive,moment_settings to authenticated;
grant insert on moment_alarms to authenticated;
create policy archive_private on moment_archive for all to authenticated using(auth.uid()=owner) with check(auth.uid()=owner and (session is null or exists(select from prayer_sessions s where s.id=session and s.owner=auth.uid())));
create policy settings_private on moment_settings for all to authenticated using(auth.uid()=owner) with check(auth.uid()=owner);
create policy alarm_members on moment_alarms for select to authenticated using(auth.uid() in(owner,peer) and friends(owner,peer) and not blocked(owner,peer));
create policy alarm_create on moment_alarms for insert to authenticated with check(auth.uid()=owner and friends(owner,peer) and not blocked(owner,peer) and status='pending');
create policy manage_reports on moment_reports for select to authenticated using(owner=auth.uid() or is_admin());
create function can_view_moment(target uuid) returns bool language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from moments m where m.id=target and m.expires>statement_timestamp() and
 (m.owner=auth.uid() or (exists(select from moment_audience a where a.moment=m.id and a.peer=auth.uid())
 and not blocked(m.owner,auth.uid()) and not exists(select from moment_reports r where r.moment=m.id and r.owner=auth.uid()))))$$;
create policy active on moments for select to authenticated using(can_view_moment(id));
create policy my_views on moment_views for select to authenticated using(owner=auth.uid() and can_view_moment(moment));
create policy approved_tags on moment_tags for select to authenticated using(can_view_moment(moment) and not blocked(peer,auth.uid()) and
 (peer=auth.uid() or status='accepted' or exists(select from moments m where m.id=moment and m.owner=auth.uid())));
create policy reaction_private on moment_reactions for select to authenticated using(can_view_moment(moment) and not blocked(auth.uid(),owner) and (owner=auth.uid() or exists(select from moments m where m.id=moment and m.owner=auth.uid())));
create policy pair_private on moment_pairs for select to authenticated using(auth.uid() in(owner,peer) and friends(owner,peer) and can_view_moment(first_id) and can_view_moment(second_id));
create function moment_asset(path text) returns boolean language sql stable security invoker set search_path=public,pg_temp as $$
select exists(select from moments m where m.photo=path) or exists(select from moment_reactions r where r.photo=path)$$;
create function valid_asset(asset text) returns bool language sql stable security definer set search_path=public,pg_temp as $$
select asset is not null and asset ~ ('^'||auth.uid()::text||'/[a-f0-9-]{36}[.]jpg$') and exists(select from storage.objects where bucket_id='moments' and name=asset)
and not exists(select from moments where photo=asset) and not exists(select from moment_reactions where photo=asset)$$;
create function publish_moment(asset text,caption text,ref text,peers uuid[],circles uuid[],tags uuid[]) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare me uuid:=auth.uid();mid uuid;begin
if me is null or not valid_asset(asset) or not exists(select from user_consents where owner=me and active) then raise exception 'invalid upload or consent';end if;
if exists(select from unnest(peers) p where not friends(me,p) or blocked(me,p)) or exists(select from unnest(circles) g where not member_of(g)) or exists(select from unnest(tags) t where not coalesce(t=any(peers),false)) then raise exception 'invalid audience';end if;
insert into moments(owner,photo,caption,ref) values(me,asset,$2,$3) returning id into mid;
insert into moment_audience(moment,peer,friendship) select mid,p,f.id from (select distinct unnest(peers) p) x join friendships f on (f.owner=me and f.peer=p or f.peer=me and f.owner=p);
insert into moment_audience(moment,peer,membership,author_membership)
select mid,b.owner,b.id,a.id from group_members a join group_members b on b.circle=a.circle and b.owner<>me
where a.owner=me and a.circle=any(circles) and not blocked(me,b.owner);
if not exists(select from moment_audience where moment=mid) then raise exception 'empty audience';end if;
insert into moment_tags(moment,peer) select distinct mid,unnest(tags);
insert into notifications(owner,kind,body,tag,destination)
select distinct a.peer,12,case when a.peer=any(tags) then 'Prośba o zgodę na oznaczenie w Moments.' else 'Nowy Moment od znajomych.' end,'moment-'||mid,'moments'
from moment_audience a left join group_members m on m.id=a.membership where a.moment=mid and not coalesce(m.muted,false);
return mid;end$$;
create function moment_seen(target uuid) returns void language sql security definer set search_path=public,pg_temp as $$
insert into moment_views(moment,owner) select target,auth.uid() where can_view_moment(target) on conflict do nothing$$;
create function moment_react(target uuid,kind text,asset text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare author uuid;begin
select owner into author from moments where id=target and can_view_moment(target);
if author is null or author=auth.uid() or (asset is not null and not valid_asset(asset)) then raise exception 'denied';end if;
insert into moment_reactions(moment,owner,kind,photo) values(target,auth.uid(),$2,asset) on conflict(moment,owner) do update set kind=excluded.kind,photo=excluded.photo;
insert into notifications(owner,kind,body,tag,destination) values(author,12,'Ktoś zareagował na Twój Moment.','reaction-'||target||auth.uid(),'moments') on conflict do nothing;end$$;
create function moment_manage(target uuid,action text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare author uuid;begin select owner into author from moments where id=target and can_view_moment(target);
if author is null then raise exception 'expired';end if;
if action='delete' and author=auth.uid() then delete from moments where id=target;
elsif action='report' and author<>auth.uid() then insert into moment_reports(moment,owner,peer) values(target,auth.uid(),author) on conflict do nothing;
elsif action='block' and author<>auth.uid() then perform social('block',author);
else raise exception 'denied';end if;end$$;
create function moderate_moment(report_id uuid,remove_photo boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin if not is_admin() then raise exception 'denied';end if;
if remove_photo then delete from moments where id=(select moment from moment_reports where id=report_id);end if;
update moment_reports set resolved=true where id=report_id;end$$;
create function request_moment_pair(first_id uuid,second_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare who uuid;today date:=(now() at time zone 'Europe/Warsaw')::date;n int;pair uuid;
begin
select b.owner into who from moments a,moments b where a.id=$1 and b.id=$2 and a.owner=auth.uid() and can_view_moment(a.id) and can_view_moment(b.id)
and (a.created at time zone 'Europe/Warsaw')::date=today and (b.created at time zone 'Europe/Warsaw')::date=today
and exists(select from moment_audience x where x.moment=a.id and x.peer=b.owner);
select id into pair from shared_streaks where auth.uid() in(owner,peer) and who in(owner,peer) and status='ok';
if who is null or who=auth.uid() or pair is null or not friends(auth.uid(),who) then raise exception 'denied';end if;
with dates as (select day,row_number() over(order by day desc)::int rn from shared_streak_days where id=pair)
select count(*) into n from dates where day=today-rn+1;
if n<1 then raise exception 'no shared day';end if;
insert into moment_pairs(owner,peer,first_id,second_id,days) values(auth.uid(),who,$1,$2,n);
insert into notifications(owner,kind,body,destination) values(who,12,'Zaproszenie do wspólnego Story.','moments');end$$;
create function moment_answer(request_id uuid,approve bool,is_pair bool) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare reply text:=case when approve then 'accepted' else 'declined' end;
begin if is_pair then update moment_pairs set status=reply where id=request_id and peer=auth.uid() and status='pending' and can_view_moment(first_id) and can_view_moment(second_id) and friends(owner,peer);
else update moment_tags set status=reply where id=request_id and peer=auth.uid() and status='pending' and can_view_moment(moment);end if;
if not found then raise exception 'denied';end if;end$$;
create function invite_moment_alarm(person uuid,at_hour text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
if auth.uid() is null or not friends(auth.uid(),person) or blocked(auth.uid(),person) then raise exception 'forbidden';end if;
if exists(select from moment_alarms where owner=auth.uid() and peer=person and status<>'declined' and at_time=at_hour) then return;end if;
delete from moment_alarms where owner=auth.uid() and peer=person;
insert into moment_alarms(owner,peer,at_time) values(auth.uid(),person,at_hour);
end$$;
create function alarm_invite() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin insert into notifications(owner,kind,body,destination) values(new.peer,12,'Zaproszenie do wspólnego przypomnienia BibleYet?','alarms');return new;end$$;
create trigger on_alarm after insert on moment_alarms for each row execute function alarm_invite();
create function answer_alarm(request_id uuid,approve bool) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin if approve then update moment_alarms set status='accepted' where id=request_id and peer=auth.uid() and status='pending' and friends(owner,peer);
else delete from moment_alarms where id=request_id and auth.uid() in(peer,owner);end if;
if not found then raise exception 'denied';end if;end$$;
-- Push worker runs at each minute. A stable offset avoids redrawing a new time on each run.
create function queue_moments(stamp timestamp default (now() at time zone 'Europe/Warsaw')) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare hm text:=to_char(stamp,'HH24:MI');today date:=stamp::date;
begin
with eligible as (
 select s.owner,s.target from moment_settings s where s.mode<>'off' and (
 (s.mode in ('fixed','friends') and s.at_time=hm) or
 (s.mode='random' and hm=to_char(s.at_time::time+make_interval(mins=>(abs(hashtext(s.owner::text||today)::bigint) % greatest(1,extract(epoch from s.until_time::time-s.at_time::time)::int/60))::int),'HH24:MI')) or
 exists(select from group_members m join groups g on g.id=m.circle where m.owner=s.owner and not m.muted and g.moment_time=hm) or
 exists(select from moment_alarms a join friendships f on f.owner in(a.owner,a.peer) and f.peer in(a.owner,a.peer) where a.status='accepted' and not blocked(a.owner,a.peer) and a.peer=s.owner and a.at_time=hm and exists(select from moment_settings z where z.owner=a.owner and z.mode='friends' and z.at_time=a.at_time))))
insert into notifications(owner,kind,body,tag,destination) select owner,11,'BibleYet? Zatrzymaj się na chwilę. Pokaż swój Moment.','bibleyet-'||today||hm,target from eligible on conflict do nothing;
delete from moments where expires<=now();
end$$;
create function stale_moment_files() returns table(path text) language sql security definer set search_path=public,pg_temp as $$
select name from storage.objects o where bucket_id='moments' and created_at<now()-interval '10 minutes' and not exists(select from moments m where m.photo=o.name) and not exists(select from moment_reactions r where r.photo=o.name) limit 500$$;
revoke all on function queue_moments(timestamp),stale_moment_files() from public,anon,authenticated;
grant execute on function queue_moments(timestamp),stale_moment_files() to service_role;
do $$declare f regprocedure;begin for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('can_view_moment','moment_asset','valid_asset','publish_moment','moment_seen','moment_react','moment_manage','moderate_moment','request_moment_pair','moment_answer','answer_alarm','invite_moment_alarm') loop
execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
commit;
