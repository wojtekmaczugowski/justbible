begin;
create table friend_prayers(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,peer uuid not null references auth.users on delete cascade,day date not null,message text check(length(message)<=240),answer text check(answer in ('Dziękuję','Amen','Również się za Ciebie modlę')),unique(owner,peer,day));
create index on friend_prayers(peer,day);
alter table friend_prayers enable row level security;
grant select,insert on friend_prayers to authenticated;
create policy participants on friend_prayers for select to authenticated using(auth.uid() in (owner,peer) and not blocked(owner,peer));
create policy send on friend_prayers for insert to authenticated with check(owner=auth.uid() and friends(owner,peer) and not blocked(owner,peer) and answer is null and day=(now() at time zone 'Europe/Warsaw')::date);
create function friend_notice() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin insert into notifications(owner,kind,body,tag) values(new.peer,7,coalesce((select name from profiles where owner=new.owner),'Ktoś')||' pamięta dziś o Tobie w modlitwie.','remember-'||new.id);return new;end$$;
create trigger remember after insert on friend_prayers for each row execute function friend_notice();
create function respond_prayer(prayer uuid,answer text) returns void language sql security definer set search_path=public,pg_temp as $$
update friend_prayers p set answer=$2 where p.id=$1 and p.peer=auth.uid() and p.answer is null and friends(p.owner,p.peer) and not blocked(p.owner,p.peer)$$;
commit;
