begin;
create function public.is_admin() returns boolean language sql stable set search_path='' as $$select coalesce(auth.jwt()->'app_metadata'->>'role'='admin',false)$$;
create table profiles(id uuid primary key default gen_random_uuid(),owner uuid unique not null references auth.users on delete cascade,name text not null check(length(name) between 1 and 30),handle text unique not null check(handle ~ '^[a-z0-9_]{3,24}$'),avatar text,joined date default current_date,check(avatar is null or avatar like owner::text||'/%'));
create table user_settings(id uuid primary key default gen_random_uuid(),owner uuid unique not null references auth.users on delete cascade,hour text,flags jsonb default '{}',size int,spacing numeric,pin text,salt text);
create table user_consents(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,active boolean not null,version text,accepted timestamptz not null);
create table prayer_sessions(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,day date not null,time time not null,seconds integer default 0 check(seconds>=0),ref text,text text,note text,goal text,photos text[] default '{}',zone text not null default 'Europe/Warsaw' check(zone='Europe/Warsaw'),created_at timestamptz default now());
create index on prayer_sessions(owner,day);
create table bible_bookmarks(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,ref text not null,text text,note text,color text,favorite bool,share bool,translation uuid,history bool,b int,c int,visited bigint);
create table push_subscriptions(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,endpoint text unique not null,subscription jsonb not null);
create table blocked_users(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,peer uuid not null references auth.users on delete cascade,unique(owner,peer),check(owner<>peer));
create table notifications(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,body text not null,kind int not null,created_at timestamptz default now(),sent boolean default false,tag text,unique(owner,tag));
create table friend_requests(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,peer uuid not null references auth.users on delete cascade,check(owner<>peer));
create unique index request_pair on friend_requests(least(owner,peer),greatest(owner,peer));
create table friendships(like friend_requests including all,foreign key(owner) references auth.users on delete cascade,foreign key(peer) references auth.users on delete cascade);
create table shared_streaks(like friend_requests including all,foreign key(owner) references auth.users on delete cascade,foreign key(peer) references auth.users on delete cascade,status text default 'pending',zone text default 'Europe/Warsaw',since date default (now() at time zone 'Europe/Warsaw')::date);
create table shared_posts(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,day date not null,time time,caption text check(length(caption)<=240),photo text,ref text,recipients uuid[] not null check(cardinality(recipients)>0),check(photo is null or photo like owner::text||'/%'));
create table post_reactions(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,post uuid not null references shared_posts on delete cascade,reaction text check(reaction in ('Amen','Pamiętam w modlitwie','♡')),unique(owner,post));
create table reports(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,post uuid not null references shared_posts on delete cascade,caption text,unique(owner,post));
create table daily_readings(id uuid primary key default gen_random_uuid(),day date unique not null,name text not null,feast text,word jsonb,parts jsonb not null,share boolean default false);
create table bible_translations(id uuid primary key default gen_random_uuid(),name text unique not null,share bool default false);
create table bible_books(code text primary key,name text not null,chapters int not null,testament text);
create table bible_verses(id uuid primary key default gen_random_uuid(),translation uuid not null references bible_translations on delete cascade,book text not null references bible_books,chapter int not null check(chapter>0),verse int not null check(verse>0),text text not null,unique(translation,book,chapter,verse));
create function friends(a uuid,b uuid) returns bool language sql stable security definer set search_path=public,pg_temp as $$select auth.uid() in(a,b) and exists(select from friendships where (owner=a and peer=b) or (owner=b and peer=a))$$;
create function blocked(a uuid,b uuid) returns bool language sql stable security definer set search_path=public,pg_temp as $$select auth.uid() in(a,b) and exists(select from blocked_users where (owner=a and peer=b) or (owner=b and peer=a))$$;
create function visible_post(p uuid) returns bool language sql stable security definer set search_path=public,pg_temp as $$select exists(select from shared_posts where id=p and (owner=auth.uid() or (auth.uid()=any(recipients) and friends(auth.uid(),owner) and not blocked(auth.uid(),owner))))$$;
do $$declare t text;begin
foreach t in array array['profiles','prayer_sessions','bible_bookmarks','user_settings','user_consents','push_subscriptions','blocked_users','notifications','friend_requests','friendships','shared_streaks','shared_posts','post_reactions','reports','daily_readings','bible_translations','bible_books','bible_verses'] loop
execute format('alter table %I enable row level security',t);
execute format('revoke all on %I from anon, authenticated',t);
execute format('grant select,insert,update,delete on %I to authenticated',t);
if t in ('profiles','prayer_sessions','bible_bookmarks','user_settings','user_consents','push_subscriptions') then
execute format('create policy own on %I for all to authenticated using (owner=auth.uid()) with check(owner=auth.uid())',t);
elsif t in ('daily_readings','bible_translations','bible_books','bible_verses') then
execute format('create policy reading on %I for select to authenticated using(true)',t);
execute format('create policy manage on %I for all to authenticated using(is_admin()) with check(is_admin())',t);
elsif t in ('friend_requests','friendships','shared_streaks') then
execute format('create policy participants on %I for select to authenticated using(auth.uid() in (owner,peer))',t);
end if;end loop;end$$;
create policy directory on profiles for select to authenticated using(not blocked(auth.uid(),owner) or is_admin());
create policy blocks on blocked_users for select to authenticated using(owner=auth.uid());
create policy inbox on notifications for select to authenticated using(owner=auth.uid());
create policy audience on shared_posts for select to authenticated using(visible_post(id));
create policy publish on shared_posts for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy react on post_reactions for all to authenticated using(owner=auth.uid() and visible_post(post)) with check(owner=auth.uid() and visible_post(post));
create policy reactions_received on post_reactions for select to authenticated using(exists(select from shared_posts where id=post and owner=auth.uid() and friends(auth.uid(),post_reactions.owner)));
create policy moderation on reports for select to authenticated using(is_admin());
create or replace view prayer_notes with(security_invoker=true) as select id,owner,note,goal from prayer_sessions where note is not null or goal is not null;
create or replace view prayer_photos with(security_invoker=true) as select id,owner,unnest(photos) path from prayer_sessions;
create or replace view post_recipients with(security_invoker=true) as select id post,unnest(recipients) peer from shared_posts where owner=auth.uid();
create view bible_chapters with(security_invoker=true) as select code,generate_series(1,chapters) chapter from bible_books;
create view liturgical_days with(security_invoker=true) as select day,name,feast from daily_readings;
create view personal_streaks with(security_invoker=true) as with dates as (select distinct owner,day from prayer_sessions),runs as (select *,day-(row_number() over(partition by owner order by day))::int grp from dates) select owner,min(day) first_day,max(day) last_day,count(*) days from runs group by owner,grp;
create function pair_days(pair uuid) returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
with p as (select *,case when owner=auth.uid() then peer else owner end other,(now() at time zone zone)::date today from shared_streaks where id=pair and status='ok' and auth.uid() in(owner,peer)),
common as (select distinct s.day from p join prayer_sessions s on s.owner=p.other and s.day between p.since and p.today join prayer_sessions mine on mine.owner=auth.uid() and mine.day=s.day)
select jsonb_build_object('days',coalesce((select jsonb_agg(day) from common),'[]'::jsonb),'other',exists(select from p join prayer_sessions s on s.owner=p.other and s.day=p.today)) from p$$;
create view shared_streak_days with(security_invoker=true) as select id,jsonb_array_elements_text(pair_days(id)->'days')::date as day from shared_streaks;
create function social(action text,peer uuid,target uuid default null) returns void language plpgsql security definer set search_path=public,pg_temp as $$
#variable_conflict use_variable
declare me uuid:=auth.uid(); today date:=(now() at time zone 'Europe/Warsaw')::date;
begin
if me is null or peer=me or blocked(me,peer) then raise exception 'denied';end if;
if action='invite' and not friends(me,peer) then
insert into friend_requests(owner,peer) values(me,peer);
insert into notifications(owner,kind,body) values(peer,1,'Nowe zaproszenie do znajomych.');
elsif action in ('accept','reject') then
delete from friend_requests f where f.owner=peer and f.peer=me and f.id=target;
if found and action='accept' then insert into friendships(owner,peer) values(me,peer);end if;
elsif action in ('remove','block') then
delete from friendships f where (f.owner=me and f.peer=peer) or (f.owner=peer and f.peer=me);
delete from shared_streaks f where (f.owner=me and f.peer=peer) or (f.owner=peer and f.peer=me);
delete from friend_requests f where (f.owner=me and f.peer=peer) or (f.owner=peer and f.peer=me);
delete from shared_posts f where (f.owner=me and f.recipients=array[peer]) or (f.owner=peer and f.recipients=array[me]);
update shared_posts f set recipients=array_remove(f.recipients,case when f.owner=me then peer else me end) where f.owner in(me,peer) and (me=any(f.recipients) or peer=any(f.recipients));
if action='block' then insert into blocked_users(owner,peer) values(me,peer);end if;
elsif not friends(me,peer) then raise exception 'denied';
elsif action='pair' then
insert into shared_streaks(owner,peer) values(me,peer);
insert into notifications(owner,kind,body) values(peer,2,'Zaproszenie do wspólnej serii.');
elsif action='join' then update shared_streaks f set status='ok',since=today where f.id=target and f.peer=me and f.owner=peer and status='pending';
elsif action='decline' then delete from shared_streaks f where f.id=target and f.peer=me and f.owner=peer;
elsif action='report' and visible_post(target) then insert into reports(owner,post,caption) select me,id,caption from shared_posts where id=target and owner=peer;
elsif action='remind' and exists(select from shared_streaks f where status='ok' and f.owner in(me,peer) and f.peer in(me,peer)) then
insert into notifications(owner,kind,body,tag) values(peer,3,'Ktoś pamięta o Tobie w modlitwie.',me::text||today::text);
else raise exception 'denied';end if;end$$;
create function totals() returns jsonb language sql security definer set search_path=public,pg_temp as $$select jsonb_build_object('users',(select count(*) from profiles),'sessions',(select count(*) from prayer_sessions)) where is_admin()$$;
create function moderate(report uuid) returns void language sql security definer set search_path=public,pg_temp as $$delete from shared_posts where is_admin() and id=(select post from reports where id=report)$$;
create function suspend_user(person uuid) returns void language sql security definer set search_path=public,pg_temp as $$update auth.users set banned_until=now()+interval '100 years' where is_admin() and id=person and person<>auth.uid()$$;
create function delete_me() returns void language sql security definer set search_path=public,pg_temp as $$delete from auth.users where id=auth.uid()$$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('images','images',false,5242880,array['image/jpeg']);
create policy my_images on storage.objects for all to authenticated using(bucket_id='images' and split_part(name,'/',1)=auth.uid()::text) with check(bucket_id='images' and split_part(name,'/',1)=auth.uid()::text);
create policy shared_images on storage.objects for select to authenticated using(bucket_id='images' and (exists(select from shared_posts where photo=objects.name) or exists(select from profiles where avatar=objects.name)));
insert into bible_books values('Rdz','Księga Rodzaju',50,'ST');
insert into bible_books values('Wj','Księga Wyjścia',40,'ST');
insert into bible_books values('Kpł','Księga Kapłańska',27,'ST');
insert into bible_books values('Lb','Księga Liczb',36,'ST');
insert into bible_books values('Pwt','Księga Powtórzonego Prawa',34,'ST');
insert into bible_books values('Joz','Księga Jozuego',24,'ST');
insert into bible_books values('Sdz','Księga Sędziów',21,'ST');
insert into bible_books values('Rt','Księga Rut',4,'ST');
insert into bible_books values('1 Sm','1 Księga Samuela',31,'ST');
insert into bible_books values('2 Sm','2 Księga Samuela',24,'ST');
insert into bible_books values('1 Krl','1 Księga Królewska',22,'ST');
insert into bible_books values('2 Krl','2 Księga Królewska',25,'ST');
insert into bible_books values('1 Krn','1 Księga Kronik',29,'ST');
insert into bible_books values('2 Krn','2 Księga Kronik',36,'ST');
insert into bible_books values('Ezd','Księga Ezdrasza',10,'ST');
insert into bible_books values('Ne','Księga Nehemiasza',13,'ST');
insert into bible_books values('Tb','Księga Tobiasza',14,'ST');
insert into bible_books values('Jdt','Księga Judyty',16,'ST');
insert into bible_books values('Est','Księga Estery',10,'ST');
insert into bible_books values('1 Mch','1 Księga Machabejska',16,'ST');
insert into bible_books values('2 Mch','2 Księga Machabejska',15,'ST');
insert into bible_books values('Hi','Księga Hioba',42,'ST');
insert into bible_books values('Ps','Księga Psalmów',150,'ST');
insert into bible_books values('Prz','Księga Przysłów',31,'ST');
insert into bible_books values('Koh','Księga Koheleta',12,'ST');
insert into bible_books values('Pnp','Pieśń nad Pieśniami',8,'ST');
insert into bible_books values('Mdr','Księga Mądrości',19,'ST');
insert into bible_books values('Syr','Mądrość Syracha',51,'ST');
insert into bible_books values('Iz','Księga Izajasza',66,'ST');
insert into bible_books values('Jr','Księga Jeremiasza',52,'ST');
insert into bible_books values('Lm','Lamentacje',5,'ST');
insert into bible_books values('Ba','Księga Barucha',6,'ST');
insert into bible_books values('Ez','Księga Ezechiela',48,'ST');
insert into bible_books values('Dn','Księga Daniela',14,'ST');
insert into bible_books values('Oz','Księga Ozeasza',14,'ST');
insert into bible_books values('Jl','Księga Joela',4,'ST');
insert into bible_books values('Am','Księga Amosa',9,'ST');
insert into bible_books values('Ab','Księga Abdiasza',1,'ST');
insert into bible_books values('Jon','Księga Jonasza',4,'ST');
insert into bible_books values('Mi','Księga Micheasza',7,'ST');
insert into bible_books values('Na','Księga Nahuma',3,'ST');
insert into bible_books values('Ha','Księga Habakuka',3,'ST');
insert into bible_books values('So','Księga Sofoniasza',3,'ST');
insert into bible_books values('Ag','Księga Aggeusza',2,'ST');
insert into bible_books values('Za','Księga Zachariasza',14,'ST');
insert into bible_books values('Ml','Księga Malachiasza',3,'ST');
insert into bible_books values('Mt','Ewangelia wg św. Mateusza',28,'NT');
insert into bible_books values('Mk','Ewangelia wg św. Marka',16,'NT');
insert into bible_books values('Łk','Ewangelia wg św. Łukasza',24,'NT');
insert into bible_books values('J','Ewangelia wg św. Jana',21,'NT');
insert into bible_books values('Dz','Dzieje Apostolskie',28,'NT');
insert into bible_books values('Rz','List do Rzymian',16,'NT');
insert into bible_books values('1 Kor','1 List do Koryntian',16,'NT');
insert into bible_books values('2 Kor','2 List do Koryntian',13,'NT');
insert into bible_books values('Ga','List do Galatów',6,'NT');
insert into bible_books values('Ef','List do Efezjan',6,'NT');
insert into bible_books values('Flp','List do Filipian',4,'NT');
insert into bible_books values('Kol','List do Kolosan',4,'NT');
insert into bible_books values('1 Tes','1 List do Tesaloniczan',5,'NT');
insert into bible_books values('2 Tes','2 List do Tesaloniczan',3,'NT');
insert into bible_books values('1 Tm','1 List do Tymoteusza',6,'NT');
insert into bible_books values('2 Tm','2 List do Tymoteusza',4,'NT');
insert into bible_books values('Tt','List do Tytusa',3,'NT');
insert into bible_books values('Flm','List do Filemona',1,'NT');
insert into bible_books values('Hbr','List do Hebrajczyków',13,'NT');
insert into bible_books values('Jk','List św. Jakuba',5,'NT');
insert into bible_books values('1 P','1 List św. Piotra',5,'NT');
insert into bible_books values('2 P','2 List św. Piotra',3,'NT');
insert into bible_books values('1 J','1 List św. Jana',5,'NT');
insert into bible_books values('2 J','2 List św. Jana',1,'NT');
insert into bible_books values('3 J','3 List św. Jana',1,'NT');
insert into bible_books values('Jud','List św. Judy',1,'NT');
insert into bible_books values('Ap','Apokalipsa św. Jana',22,'NT');
grant select on shared_streak_days,personal_streaks,prayer_notes,prayer_photos,bible_chapters,liturgical_days,post_recipients to authenticated;
commit;
