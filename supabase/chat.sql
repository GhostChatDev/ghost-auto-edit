-- Only for an app with chat. Run supabase/setup.sql first, then paste this in the SQL Editor and press Run. Running it again is safe.
-- A room is private: people get in with its invite code, and only people in it can read it.
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  code text not null unique,
  made_at timestamptz not null default now()
);
create table if not exists public.members (
  room uuid not null references public.rooms (id) on delete cascade,
  person uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  primary key (room, person)
);
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  room uuid not null references public.rooms (id) on delete cascade,
  person uuid not null references auth.users (id) on delete cascade,
  name text not null,
  text text not null check (length(trim(text)) between 1 and 2000),
  sent_at timestamptz not null default now()
);
create index if not exists messages_by_room on public.messages (room, id);
alter table public.rooms enable row level security;
alter table public.members enable row level security;
alter table public.messages enable row level security;
revoke all on public.rooms, public.members, public.messages from anon, authenticated;
grant select on public.rooms, public.members, public.messages to authenticated;
grant delete on public.messages to authenticated;

-- Asked by the rules below. It looks past them on purpose, or it would ask itself for ever.
create or replace function public.in_room(r uuid) returns boolean language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.members m where m.room = r and m.person = auth.uid()) $$;
drop policy if exists "see your rooms" on public.rooms;
create policy "see your rooms" on public.rooms for select to authenticated using (public.in_room(id));
drop policy if exists "see who is in your rooms" on public.members;
create policy "see who is in your rooms" on public.members for select to authenticated using (public.in_room(room));
drop policy if exists "read your rooms" on public.messages;
create policy "read your rooms" on public.messages for select to authenticated using (public.in_room(room));
drop policy if exists "take back your own" on public.messages;
create policy "take back your own" on public.messages for delete to authenticated using (person = (select auth.uid()));

-- Everything that adds goes through these, so nobody can pretend to be someone else.
create or replace function public.make_room(room_name text, my_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid; letters text := 'abcdefghjkmnpqrstuvwxyz23456789'; bytes bytea := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'); c text := '';
begin
  if (select count(*) from public.members where person = auth.uid()) >= 50 then raise exception 'too many rooms'; end if;
  -- Not the 7th and 9th byte of an id: those are partly fixed.
  for i in 0..11 loop c := c || substr(letters, get_byte(bytes, (array[0,1,2,3,4,5,10,11,12,13,14,15])[i + 1]) % 31 + 1, 1); end loop;
  insert into public.rooms (name, code) values (trim(room_name), c) returning id into r;
  insert into public.members (room, person, name) values (r, auth.uid(), trim(my_name));
  return r;
end $$;
create or replace function public.join_room(invite text, my_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  select id into r from public.rooms where code = lower(trim(invite));
  if r is null then raise exception 'no room with this code' using errcode = 'P0002'; end if;
  if (select count(*) from public.members where room = r) >= 200 then raise exception 'too many people'; end if;
  insert into public.members (room, person, name) values (r, auth.uid(), trim(my_name)) on conflict (room, person) do update set name = excluded.name;
  return r;
end $$;
create or replace function public.say(r uuid, words text) returns void language plpgsql security definer set search_path = '' as $$
declare n text;
begin
  select name into n from public.members where room = r and person = auth.uid();
  if n is null then raise exception 'not in this room'; end if;
  insert into public.messages (room, person, name, text) values (r, auth.uid(), n, trim(words));
end $$;
create or replace function public.leave_room(r uuid) returns void language sql security definer set search_path = ''
  as $$ delete from public.members where room = r and person = auth.uid() $$;
-- The last person left, or deleted their account: the room goes, and everything said in it.
create or replace function public.close_empty_room() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rooms where id = old.room and not exists (select 1 from public.members where room = old.room);
  return null;
end $$;
drop trigger if exists close_empty_room on public.members;
create trigger close_empty_room after delete on public.members for each row execute function public.close_empty_room();

revoke all on function public.in_room(uuid), public.make_room(text, text), public.join_room(text, text), public.say(uuid, text), public.leave_room(uuid), public.close_empty_room() from public, anon, authenticated;
grant execute on function public.in_room(uuid), public.make_room(text, text), public.join_room(text, text), public.say(uuid, text), public.leave_room(uuid) to authenticated;

notify pgrst, 'reload schema';
