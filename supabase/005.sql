begin;
create table reading_plans(id uuid primary key default gen_random_uuid(),owner uuid references auth.users on delete set null,name text not null,description text,minutes int,level text,cover int,days jsonb not null check(jsonb_array_length(days)>0),published boolean default false);
create view reading_plan_days with(security_invoker=true) as select id plan,n day_number,item from reading_plans cross join lateral jsonb_array_elements(days) with ordinality as x(item,n);
grant select on reading_plan_days to authenticated;
create table plan_invites(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,peer uuid references auth.users on delete cascade,circle uuid references groups on delete cascade,plan text not null,starts date not null,check(num_nonnulls(peer,circle)=1));
create index on plan_invites(peer,circle);
create table reading_plan_enrollments(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,plan text not null,starts date not null,length_days int not null,paused bool default false,stopped date,hour text,invitation uuid references plan_invites on delete set null,unique(owner,plan));
create table reading_plan_progress(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,enrollment uuid not null references reading_plan_enrollments on delete cascade,idx integer not null check(idx>=0),done bool,note text,unique(enrollment,idx));
alter table reading_plans enable row level security;
alter table plan_invites enable row level security;
alter table reading_plan_enrollments enable row level security;
alter table reading_plan_progress enable row level security;
grant select,insert,update,delete on reading_plans,plan_invites,reading_plan_enrollments,reading_plan_progress to authenticated;
create policy read_published on reading_plans for select to authenticated using(published);
create policy publish_plan on reading_plans for all to authenticated using(is_admin()) with check(is_admin());
create policy invite_plan on plan_invites for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid() and (member_of(circle) or (friends(owner,peer) and not blocked(owner,peer))));
create policy read_invite on plan_invites for select to authenticated using((member_of(circle) or peer=auth.uid() and friends(owner,peer)) and not blocked(auth.uid(),owner));
create policy my_plan on reading_plan_enrollments for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy my_progress on reading_plan_progress for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid() and exists(select from reading_plan_enrollments where id=enrollment and owner=auth.uid()));
create function plan_notice() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin insert into notifications(owner,kind,body) select id,10,'Zaproszenie do wspólnego planu czytania.' from auth.users u where u.id<>new.owner and not blocked(u.id,new.owner) and (u.id=new.peer or exists(select from group_members m where m.owner=u.id and m.circle=new.circle and not m.muted));return new;end$$;
create trigger on_plan_invite after insert on plan_invites for each row execute function plan_notice();
create or replace function queue_reminders() returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare stamp timestamp:=now() at time zone 'Europe/Warsaw';today date:=stamp::date;hm text:=to_char(stamp,'HH24:MI');
begin
insert into notifications(owner,kind,body,tag) select owner,0,'Masz dziś chwilę na spotkanie z Bogiem?','daily-'||today from user_settings where hour=hm on conflict do nothing;
insert into notifications(owner,kind,body,tag) select i.owner,8,'Pamiętaj o dzisiejszych intencjach.','intent-'||today from prayer_intentions i left join user_settings s on s.owner=i.owner where i.state=0 and i.starts<=today and (i.ends is null or i.ends>=today) and (today-i.starts)%nullif(i.frequency,0)=0 and coalesce(nullif(s.hour,''),'08:00')=hm on conflict do nothing;
insert into notifications(owner,kind,body,tag) select owner,10,'Czas na chwilę ze Słowem.','plan-'||today from reading_plan_enrollments where not paused and starts<=today and hour=hm and not exists(select from reading_plan_progress p where p.enrollment=reading_plan_enrollments.id and p.idx=today-starts and p.done) and today-starts<length_days on conflict do nothing;
if hm='00:00' then perform today_group(id) from groups;end if;
end$$;
commit;
