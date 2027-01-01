-- Safer chat: blocking, reporting, kicking/banning, rotating invites and room owners.
-- Run setup.sql, admin.sql and chat.sql first, then paste this in SQL Editor and press Run. Safe to run twice.

alter table public.rooms add column if not exists owner uuid references auth.users (id) on delete set null;
alter table public.members add column if not exists joined_at timestamptz not null default clock_timestamp();
-- Existing rooms created before this file keep owner = null (old join order isn't stored), so nobody is promoted by surprise.
-- To assign one: update public.rooms set owner = '<user-id>' where id = '<room-id>';

create table if not exists public.blocks (
  blocker uuid not null references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  made_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create table if not exists public.room_bans (
  room uuid not null references public.rooms (id) on delete cascade,
  person uuid not null references auth.users (id) on delete cascade,
  banned_by uuid references auth.users (id) on delete set null,
  banned_at timestamptz not null default now(),
  primary key (room, person)
);
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  room uuid references public.rooms (id) on delete set null,
  room_name text not null,
  message_id bigint,
  author uuid references auth.users (id) on delete set null,
  author_name text not null,
  text text not null,
  reporter uuid references auth.users (id) on delete set null,
  reason text not null check (length(trim(reason)) between 1 and 500),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists reports_once on public.reports (message_id, reporter) where message_id is not null and reporter is not null;

alter table public.blocks enable row level security;
alter table public.room_bans enable row level security;
alter table public.reports enable row level security;
revoke all on public.blocks, public.room_bans, public.reports from anon, authenticated;
grant select on public.blocks to authenticated;
grant select on public.room_bans to authenticated;
grant select, delete, update (done) on public.reports to authenticated;

drop policy if exists "see your blocks" on public.blocks;
create policy "see your blocks" on public.blocks for select to authenticated using (blocker = (select auth.uid()));
drop policy if exists "owners see bans" on public.room_bans;
create policy "owners see bans" on public.room_bans for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room and r.owner = (select auth.uid())));
drop policy if exists "admins read reports" on public.reports;
create policy "admins read reports" on public.reports for select to authenticated using ((select public.is_admin()));
drop policy if exists "admins mark reports" on public.reports;
create policy "admins mark reports" on public.reports for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admins delete reports" on public.reports;
create policy "admins delete reports" on public.reports for delete to authenticated using ((select public.is_admin()));

-- Private helper (not in public, so the API never exposes it): true if the caller is in the room and blocked with that author.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
create or replace function private.blocked_with(r uuid, author uuid) returns boolean language sql stable security definer set search_path = ''
  as $$ select public.in_room(r)
    and exists (select 1 from public.messages m where m.room = r and m.person = author)
    and exists (
      select 1 from public.blocks b
      where (b.blocker = auth.uid() and b.blocked = author)
         or (b.blocker = author and b.blocked = auth.uid())
    ) $$;
drop policy if exists "read your rooms" on public.messages;
drop function if exists public.hidden_people();
create policy "read your rooms" on public.messages for select to authenticated
  using (public.in_room(room) and not private.blocked_with(room, person));

create or replace function public.new_invite_code() returns text language plpgsql volatile set search_path = '' as $$
declare letters text := 'abcdefghjkmnpqrstuvwxyz23456789'; bytes bytea := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'); c text := '';
begin
  -- Skip bytes 7 and 9 of a UUID: those bits are partly fixed.
  for i in 0..11 loop c := c || substr(letters, get_byte(bytes, (array[0,1,2,3,4,5,10,11,12,13,14,15])[i + 1]) % 31 + 1, 1); end loop;
  return c;
end $$;

create or replace function public.make_room(room_name text, my_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  if (select count(*) from public.members where person = auth.uid()) >= 50 then raise exception 'too many rooms'; end if;
  insert into public.rooms (name, code, owner) values (trim(room_name), public.new_invite_code(), auth.uid()) returning id into r;
  insert into public.members (room, person, name) values (r, auth.uid(), trim(my_name));
  return r;
end $$;

create or replace function public.join_room(invite text, my_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  select id into r from public.rooms where code = lower(trim(invite));
  if r is null then raise exception 'no room with this code' using errcode = 'P0002'; end if;
  if exists (select 1 from public.room_bans where room = r and person = auth.uid()) then raise exception 'banned from this room' using errcode = '42501'; end if;
  if (select count(*) from public.members where room = r) >= 200 then raise exception 'too many people'; end if;
  insert into public.members (room, person, name) values (r, auth.uid(), trim(my_name)) on conflict (room, person) do update set name = excluded.name;
  return r;
end $$;

create or replace function public.reset_invite(r uuid) returns text language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not exists (select 1 from public.rooms where id = r and owner = auth.uid()) then raise exception 'only the owner'; end if;
  c := public.new_invite_code();
  update public.rooms set code = c where id = r;
  return c;
end $$;

create or replace function public.kick_from_room(r uuid, target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rooms where id = r and owner = auth.uid()) then raise exception 'only the owner'; end if;
  if target = auth.uid() then raise exception 'cannot remove yourself'; end if;
  insert into public.room_bans (room, person, banned_by) values (r, target, auth.uid()) on conflict do nothing;
  delete from public.members where room = r and person = target;
end $$;

create or replace function public.block_person(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if target is null or target = auth.uid() then raise exception 'cannot block yourself'; end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), target) on conflict do nothing;
end $$;

create or replace function public.unblock_person(target uuid) returns void language sql security definer set search_path = ''
  as $$ delete from public.blocks where blocker = auth.uid() and blocked = target $$;

create or replace function public.report_message(msg_id bigint, why text) returns void language plpgsql security definer set search_path = '' as $$
declare m record; rn text;
begin
  if length(trim(coalesce(why, ''))) = 0 or length(trim(why)) > 500 then raise exception 'write a reason'; end if;
  select * into m from public.messages
    where id = msg_id and public.in_room(room)
      and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = person) or (b.blocker = person and b.blocked = auth.uid()));
  if m is null then raise exception 'no such message' using errcode = 'P0002'; end if;
  if m.person = auth.uid() then raise exception 'cannot report yourself'; end if;
  select name into rn from public.rooms where id = m.room;
  insert into public.reports (room, room_name, message_id, author, author_name, text, reporter, reason)
    values (m.room, coalesce(rn, ''), m.id, m.person, m.name, m.text, auth.uid(), trim(why))
    on conflict (message_id, reporter) where message_id is not null and reporter is not null do nothing;
end $$;

create or replace function public.admin_remove_message(report_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare rp record;
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  select * into rp from public.reports where id = report_id;
  if rp is null then raise exception 'no such report' using errcode = 'P0002'; end if;
  if rp.message_id is not null then delete from public.messages where id = rp.message_id; end if;
  update public.reports set done = true where id = report_id;
end $$;

create or replace function public.admin_remove_person(report_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare rp record;
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  select * into rp from public.reports where id = report_id;
  if rp is null then raise exception 'no such report' using errcode = 'P0002'; end if;
  if rp.room is not null and rp.author is not null then
    insert into public.room_bans (room, person, banned_by) values (rp.room, rp.author, auth.uid()) on conflict do nothing;
    delete from public.members where room = rp.room and person = rp.author;
  end if;
  update public.reports set done = true where id = report_id;
end $$;

-- When the owner leaves or deletes their account, the earliest remaining member takes over.
create or replace function public.pass_room_owner() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.rooms r
    set owner = (select m.person from public.members m where m.room = old.room order by m.joined_at, m.person limit 1)
    where r.id = old.room and r.owner = old.person;
  return null;
end $$;
drop trigger if exists pass_room_owner on public.members;
create trigger pass_room_owner after delete on public.members for each row execute function public.pass_room_owner();

-- Also pass ownership if auth.users FK sets owner = null before the members cascade deletes the old owner.
create or replace function public.pass_owner_on_delete() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.owner is not null and new.owner is null then
    new.owner := (select m.person from public.members m where m.room = new.id and m.person <> old.owner order by m.joined_at, m.person limit 1);
  end if;
  return new;
end $$;
drop trigger if exists pass_owner_on_delete on public.rooms;
create trigger pass_owner_on_delete before update of owner on public.rooms for each row execute function public.pass_owner_on_delete();

-- One person can send 30 messages a minute. Counted apart from the messages, so removing one gives nothing back.
create table if not exists public.chat_sends (
  person uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.chat_sends enable row level security;
revoke all on public.chat_sends from anon, authenticated;
create index if not exists chat_sends_person on public.chat_sends (person, at);
create or replace function public.chat_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.person::text || 'chat', 0));
  delete from public.chat_sends where person = new.person and at <= now() - interval '1 minute';
  if (select count(*) from public.chat_sends where person = new.person) >= 30 then
    raise exception 'too many in one minute' using errcode = 'PT429';
  end if;
  insert into public.chat_sends (person) values (new.person);
  return new;
end $$;
revoke all on function public.chat_limit() from public, anon, authenticated;
drop trigger if exists chat_limit on public.messages;
create trigger chat_limit before insert on public.messages for each row execute function public.chat_limit();

revoke all on function private.blocked_with(uuid, uuid), public.new_invite_code(), public.reset_invite(uuid), public.kick_from_room(uuid, uuid),
  public.block_person(uuid), public.unblock_person(uuid), public.report_message(bigint, text),
  public.admin_remove_message(bigint), public.admin_remove_person(bigint), public.pass_room_owner(), public.pass_owner_on_delete() from public, anon, authenticated;
grant execute on function private.blocked_with(uuid, uuid), public.reset_invite(uuid), public.kick_from_room(uuid, uuid),
  public.block_person(uuid), public.unblock_person(uuid), public.report_message(bigint, text),
  public.admin_remove_message(bigint), public.admin_remove_person(bigint) to authenticated;

notify pgrst, 'reload schema';
