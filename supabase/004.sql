begin;
alter table prayer_sessions add column intentions uuid[] default '{}';
create table groups(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,name text not null,description text,verse text,avatar text,cover text,access text check(access in ('invite','code')),code text unique not null,rule int default 75 check(rule in(0,50,75,100)),minimum int check(minimum>0));
create table group_members(id uuid primary key default gen_random_uuid(),circle uuid not null references groups on delete cascade,owner uuid not null references auth.users on delete cascade,role text default 'member' check(role in('owner','admin','member')),participates boolean default false,muted boolean default false,unique(circle,owner));
create index on group_members(owner,circle);
create table group_invites(id uuid primary key default gen_random_uuid(),circle uuid not null references groups on delete cascade,owner uuid not null references auth.users on delete cascade,peer uuid not null references auth.users on delete cascade,name text,unique(circle,peer));
create table group_posts(id uuid primary key default gen_random_uuid(),circle uuid not null references groups on delete cascade,owner uuid not null references auth.users on delete cascade,photo text,body text,created timestamptz default now(),announcement boolean default false,pinned boolean default false,check(photo is null or photo like owner::text||'/%'));
create index on group_posts(circle,created);
create table group_reactions(id uuid primary key default gen_random_uuid(),post uuid not null references group_posts on delete cascade,owner uuid not null references auth.users on delete cascade,reaction text,unique(post,owner));
create table group_streaks(id uuid primary key default gen_random_uuid(),circle uuid not null references groups on delete cascade,day date not null,total integer,completed integer,needed integer,unique(circle,day));
create table prayer_intentions(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,name text not null,description text,photo text,starts date not null,ends date check(ends>=starts),frequency int default 0 check(frequency in(0,1,7,30)),category text,state int default 0 check(state between 0 and 2),peers uuid[] default '{}',circles uuid[] default '{}',check(photo is null or photo like owner::text||'/%'));
create index on prayer_intentions(owner,state);
create table intention_prayers(id uuid primary key default gen_random_uuid(),intent uuid not null references prayer_intentions on delete cascade,owner uuid not null references auth.users on delete cascade,day date not null,unique(intent,owner,day));
create table intention_testimonies(id uuid primary key default gen_random_uuid(),intent uuid unique not null references prayer_intentions on delete cascade,owner uuid not null references auth.users on delete cascade,body text);
do $$declare t text;begin foreach t in array array['groups','group_members','group_invites','group_posts','group_reactions','group_streaks','prayer_intentions','intention_prayers','intention_testimonies'] loop
execute format('alter table %I enable row level security',t);
execute format('grant select,insert,update,delete on %I to authenticated',t);end loop;end$$;
create function member_of(g uuid,manager bool default false) returns boolean language sql stable security definer set search_path=public,pg_temp as $$select exists(select from group_members m where m.circle=g and m.owner=auth.uid() and (not manager or role in('owner','admin')))$$;
create policy read_groups on groups for select to authenticated using(owner=auth.uid() or member_of(id));
create policy create_groups on groups for insert to authenticated with check(owner=auth.uid());
create policy manage_groups on groups for update to authenticated using(member_of(id,true)) with check(member_of(id,true));
create policy see_members on group_members for select to authenticated using(member_of(circle));
create policy change_members on group_members for update to authenticated using(owner=auth.uid() or exists(select from groups g where g.id=circle and g.owner=auth.uid()));
create policy leave_group on group_members for delete to authenticated using(owner=auth.uid() and role<>'owner');
create function secure_member() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
if old.owner<>new.owner or new.id<>old.id or (tg_table_name='groups' and (new.avatar is distinct from old.avatar and new.avatar not like auth.uid()::text||'/%' or new.cover is distinct from old.cover and new.cover not like auth.uid()::text||'/%')) then raise exception 'immutable';end if;return new;end$$;
create trigger immutable_owner before update on groups for each row execute function secure_member();
create function check_member() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin if old.owner<>new.owner or old.circle<>new.circle or (new.role<>old.role and (old.owner=auth.uid() or new.role='owner')) or (old.owner<>auth.uid() and (new.muted<>old.muted or new.participates<>old.participates)) then raise exception 'denied';end if;return new;end$$;
create trigger secure_roles before update on group_members for each row execute function check_member();
create policy invite_access on group_invites for select to authenticated using(peer=auth.uid() or member_of(circle,true));
create policy send_invite on group_invites for all to authenticated using(owner=auth.uid() and member_of(circle,true)) with check(owner=auth.uid() and member_of(circle,true) and friends(owner,peer) and not blocked(owner,peer));
create policy see_posts on group_posts for select to authenticated using(member_of(circle) and not blocked(auth.uid(),owner));
create policy own_posts on group_posts for all to authenticated using(member_of(circle) and owner=auth.uid()) with check(member_of(circle) and owner=auth.uid() and (not (announcement or pinned) or member_of(circle,true)));
create policy read_reactions on group_reactions for select to authenticated using(exists(select from group_posts where id=post));
create policy write_reactions on group_reactions for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid() and exists(select from group_posts where id=post));
create policy see_totals on group_streaks for select to authenticated using(member_of(circle));
create policy own_intentions on prayer_intentions for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy shared_intentions on prayer_intentions for select to authenticated using(state=0 and not blocked(auth.uid(),owner) and (ends is null or ends>=(now() at time zone 'Europe/Warsaw')::date) and ((auth.uid()=any(peers) and friends(auth.uid(),owner)) or exists(select from group_members m where m.circle=any(circles) and m.owner=prayer_intentions.owner and member_of(m.circle))));
create policy declarations on intention_prayers for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid() and exists(select from prayer_intentions where id=intent));
create policy see_declarations on intention_prayers for select to authenticated using(exists(select from prayer_intentions where id=intent and owner=auth.uid()));
create policy private_testimony on intention_testimonies for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid() and exists(select from prayer_intentions where id=intent and owner=auth.uid()));
create view intention_recipients with(security_invoker=true) as select id intent,unnest(peers) recipient,'person' kind from prayer_intentions where owner=auth.uid() union all select id,unnest(circles),'group' from prayer_intentions where owner=auth.uid();
create view group_announcements with(security_invoker=true) as select * from group_posts where announcement;
grant select on intention_recipients,group_announcements to authenticated;
create policy community_images on storage.objects for select to authenticated using(bucket_id='images' and (exists(select from groups where objects.name in(avatar,cover)) or exists(select from group_posts where photo=objects.name) or exists(select from prayer_intentions where photo=objects.name)));
create function join_circle(token text) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare g uuid;begin
select id into g from groups where (code=token and access='code' or id in(select circle from group_invites where id::text=token and peer=auth.uid())) and not blocked(auth.uid(),owner);
if g is null or auth.uid() is null then raise exception 'invalid';end if;
insert into group_members(owner,circle) values(auth.uid(),g) on conflict do nothing;
delete from group_invites where circle=g and peer=auth.uid();return g;end$$;
create function today_group(g uuid) returns void language sql security definer set search_path=public,pg_temp as $$
insert into group_streaks(circle,day,total,completed,needed)
select a.id,(now() at time zone 'Europe/Warsaw')::date,count(m.id),count(m.id) filter(where exists(select from prayer_sessions s where s.owner=m.owner and s.day=(now() at time zone 'Europe/Warsaw')::date)),
case when a.rule=0 then a.minimum else ceil(count(m.id)*a.rule/100.0)::int end
from groups a left join group_members m on m.circle=a.id and m.participates where a.id=g group by a.id
on conflict(circle,day) do update set total=excluded.total,completed=excluded.completed,needed=excluded.needed$$;
revoke all on function today_group(uuid) from public,anon,authenticated;
create function refresh_circle() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
if tg_table_name='groups' then
if tg_op='INSERT' then insert into group_members(owner,circle,role) values(new.owner,new.id,'owner');end if;perform today_group(new.id);
elsif tg_table_name='group_members' then perform today_group(coalesce(new.circle,old.circle));
elsif tg_table_name='prayer_sessions' then perform today_group(circle) from group_members where owner=coalesce(new.owner,old.owner) and participates;
elsif tg_table_name='group_posts' then insert into notifications(owner,kind,body) select owner,9,'Nowa aktywność w Twojej grupie.' from group_members where circle=new.circle and not muted and owner<>new.owner and not blocked(owner,new.owner);
elsif tg_table_name='group_invites' then insert into notifications(owner,kind,body) values(new.peer,9,'Zaproszenie do grupy modlitewnej.');
end if;return null;end$$;
create trigger on_group after insert or update on groups for each row execute function refresh_circle();
create trigger on_member after insert or update or delete on group_members for each row execute function refresh_circle();
create trigger on_session after insert or update or delete on prayer_sessions for each row execute function refresh_circle();
create trigger on_group_post after insert on group_posts for each row execute function refresh_circle();
create trigger on_invite after insert on group_invites for each row execute function refresh_circle();
commit;
