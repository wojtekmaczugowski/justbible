begin;
create function post_events() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare person uuid;
begin
if tg_table_name='shared_posts' then
foreach person in array new.recipients loop
if not friends(new.owner,person) or blocked(new.owner,person) then raise exception 'not a friend';end if;
insert into notifications(owner,kind,body,tag) values(person,3,'Znajomy ukończył Namiot Spotkania.',new.id::text) on conflict do nothing;
end loop;
elsif tg_table_name='post_reactions' then
insert into notifications(owner,kind,body,tag) select owner,5,'Nowa reakcja na Twój wpis.',new.id::text from shared_posts where id=new.post and owner<>new.owner on conflict do nothing;
end if;return new;end$$;
create trigger post_event after insert on shared_posts for each row execute function post_events();
create trigger reaction_event after insert on post_reactions for each row execute function post_events();
create function milestones() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare p record;n int;person uuid;
begin
if new.day<>(now() at time zone 'Europe/Warsaw')::date then return new;end if;
for p in select * from shared_streaks where status='ok' and new.owner in(owner,peer) loop
with days as (select distinct a.day d from prayer_sessions a join prayer_sessions b on a.day=b.day where a.owner=p.owner and b.owner=p.peer and a.day between p.since and new.day),
seq as (select d,row_number() over(order by d desc)::int rn from days)
select count(*) into n from seq where d=new.day-rn+1;
if n in(7,14,30,50,100,365) then
foreach person in array array[p.owner,p.peer] loop
insert into notifications(owner,kind,body,tag) values(person,4,'To już '||n||' dni wspólnej modlitwy.',p.id::text||new.day::text) on conflict do nothing;
end loop;
end if;end loop;return new;end$$;
create trigger milestone after insert or update of day on prayer_sessions for each row execute function milestones();
create function queue_reminders() returns void language sql security definer set search_path=public,pg_temp as $$
insert into notifications(owner,kind,body,tag) select owner,0,'Masz dziś chwilę na spotkanie z Bogiem?','daily-'||(now() at time zone 'Europe/Warsaw')::date from user_settings where hour=to_char(now() at time zone 'Europe/Warsaw','HH24:MI') on conflict do nothing$$;
revoke all on function queue_reminders() from public,authenticated,anon;
grant execute on function queue_reminders() to service_role;
commit;
