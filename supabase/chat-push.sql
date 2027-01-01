-- Chat notices for everyone else in a room. Run after chat.sql and push.sql (again is safe).
-- A notice goes with its message, so also with its room or the sender's account.
alter table public.push_notices add column if not exists message bigint references public.messages (id) on delete cascade;
create index if not exists push_notices_message on public.push_notices (message);

-- Someone who has left the room, or blocked the sender (or been blocked), gets nothing that was still waiting.
create or replace function public.push_may_reach(notice uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.push_notices n join public.messages m on m.id = n.message
    where n.id = notice and (
      not exists (select 1 from public.members x where x.room = m.room and x.person = n.person)
      or exists (select 1 from public.blocks b where (b.blocker = n.person and b.blocked = m.person) or (b.blocker = m.person and b.blocked = n.person))
    )
  )
$$;

create or replace function public.chat_push_notice() returns trigger language plpgsql security definer set search_path = '' as $$
declare room_name text;
begin
  select name into room_name from public.rooms where id = new.room;
  insert into public.push_notices (person, message, kind, title, text, url)
  select m.person, new.id, 'chat', left(regexp_replace(room_name, '[[:cntrl:]]+', ' ', 'g'), 200), left(regexp_replace(new.name || ': ' || new.text, '[[:cntrl:]]+', ' ', 'g'), 300), '/#/rooms/' || new.room::text
  from public.members m where m.room = new.room and m.person <> new.person and not exists (
    select 1 from public.blocks b where (b.blocker = m.person and b.blocked = new.person) or (b.blocker = new.person and b.blocked = m.person)
  );
  return null;
end $$;
revoke all on function public.chat_push_notice() from public, anon, authenticated;
drop trigger if exists chat_push_notice on public.messages;
create trigger chat_push_notice after insert on public.messages for each row execute function public.chat_push_notice();
