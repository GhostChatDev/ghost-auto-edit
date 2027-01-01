-- Messages while an app is closed. Run supabase/setup.sql first, then this file, then chat.sql for chat notices.
-- Devices hold a person's own registration tokens, never someone else's. The push Edge Function alone reads the list.
create table if not exists public.push_devices (
  id bigint generated always as identity primary key,
  person uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('web', 'fcm', 'apns')),
  endpoint text not null unique check (length(endpoint) between 1 and 4096),
  p256dh text,
  auth text,
  chat boolean not null default true,
  bookings boolean not null default true,
  changed_at timestamptz not null default now(),
  unique (person, platform, endpoint),
  check (platform <> 'web' or (length(p256dh) > 0 and length(auth) > 0))
);
-- One physical registration belongs to one account, including on a shared browser.
-- Existing installations keep the newest row before adding the endpoint rule.
delete from public.push_devices older using public.push_devices newer
where older.endpoint = newer.endpoint and (older.changed_at, older.id) < (newer.changed_at, newer.id);
create unique index if not exists push_devices_endpoint_key on public.push_devices (endpoint);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant select, insert, update, delete on public.push_devices to authenticated;
grant usage, select on sequence public.push_devices_id_seq to authenticated;
drop policy if exists "own push devices" on public.push_devices;
create policy "own push devices" on public.push_devices for all to authenticated
  using (person = (select auth.uid())) with check (person = (select auth.uid()));

-- Moving a shared registration to another signed-in person must pass row security:
-- remove its old owner's row before the upsert's conflict check runs.
create or replace function public.claim_push_device() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_devices where endpoint = new.endpoint and person <> new.person;
  return new;
end $$;
revoke all on function public.claim_push_device() from public, anon, authenticated;
drop trigger if exists claim_push_device on public.push_devices;
create trigger claim_push_device before insert on public.push_devices for each row execute function public.claim_push_device();

create table if not exists public.push_notices (
  id uuid primary key default gen_random_uuid(),
  person uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('chat', 'booking')),
  title text not null check (length(trim(title)) between 1 and 200),
  text text not null check (length(trim(text)) between 1 and 4000),
  url text not null check (length(url) between 1 and 2000 and left(url, 1) = '/' and left(url, 2) <> '//'),
  made_at timestamptz not null default now()
);
alter table public.push_notices enable row level security;
revoke all on public.push_notices from anon, authenticated;
create index if not exists push_notices_person on public.push_notices (person, made_at desc);
create index if not exists push_notices_made on public.push_notices (made_at);

-- A notice holds someone's words only until it is sent: none is kept for more than a day.
create or replace function public.clean_push_notices() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_notices where made_at < now() - interval '1 day';
  return null;
end $$;
revoke all on function public.clean_push_notices() from public, anon, authenticated;
drop trigger if exists clean_push_notices on public.push_notices;
create trigger clean_push_notices after insert on public.push_notices for each statement execute function public.clean_push_notices();
-- An hourly job removes old ones even when nobody is writing. Supabase has pg_cron: it is switched on here.
-- It deletes from 23 hours, so that with up to an hour's wait none is kept for more than a day.
do $$ begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise warning 'pg_cron could not be switched on: %', sqlerrm;
  end;
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform cron.schedule('push-notices-clean', '17 * * * *', 'delete from public.push_notices where made_at < now() - interval ''23 hours''');
  elsif to_regclass('vault.decrypted_secrets') is not null then
    -- A real project: without the job, a quiet one would keep old notices, so nothing is set up.
    raise exception 'pg_cron is needed: switch it on under Database, Extensions, then run push.sql again';
  else
    raise warning 'no hourly clean-up: old notices are removed only when a new one is made';
  end if;
end $$;

-- How much one person can send in a minute. Only the functions in these files call it.
create table if not exists public.push_sends (
  person uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  at timestamptz not null default now()
);
alter table public.push_sends enable row level security;
revoke all on public.push_sends from anon, authenticated;
create index if not exists push_sends_person on public.push_sends (person, kind, at);
create or replace function public.push_limit(who uuid, what text, most int) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(who::text || what, 0));
  delete from public.push_sends where person = who and kind = what and at <= now() - interval '1 minute';
  if (select count(*) from public.push_sends where person = who and kind = what) >= most then
    raise exception 'too many in one minute' using errcode = 'PT429';
  end if;
  insert into public.push_sends (person, kind) values (who, what);
end $$;
revoke all on function public.push_limit(uuid, text, int) from public, anon, authenticated;

-- Asked again at the moment of sending. chat-push.sql replaces it with the chat check, so it is only made when missing.
do $$ begin
  if to_regprocedure('public.push_may_reach(uuid)') is null then
    create function public.push_may_reach(notice uuid) returns boolean language sql stable as 'select true';
  end if;
end $$;
revoke all on function public.push_may_reach(uuid) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.push_may_reach(uuid) to service_role;
  end if;
end $$;

-- The service role uses this for delivery; ordinary signed-in people cannot list device tokens.
create or replace view public.push_deliveries with (security_invoker = false) as
select n.id as notice_id, d.id::text as id, d.platform, d.endpoint, jsonb_strip_nulls(jsonb_build_object('p256dh', d.p256dh, 'auth', d.auth)) as keys
from public.push_devices d join public.push_notices n on n.person = d.person
where case n.kind when 'chat' then d.chat else d.bookings end and n.made_at > now() - interval '1 day'
  and public.push_may_reach(n.id);
revoke all on public.push_deliveries from anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, delete on public.push_deliveries to service_role;
  end if;
end $$;

-- Expired registrations are removed through this view by the service role only.
create or replace function public.delete_push_device() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_devices where id = old.id::bigint;
  return old;
end $$;
revoke all on function public.delete_push_device() from public, anon, authenticated;
drop trigger if exists delete_push_device on public.push_deliveries;
create trigger delete_push_device instead of delete on public.push_deliveries for each row execute function public.delete_push_device();

-- Tell the Edge Function only after the notice is safely stored. Payload and secret are checked again there.
create or replace function public.send_push_notice() returns trigger language plpgsql security definer set search_path = '' as $$
declare address text; secret text;
begin
  -- The address and the secret are kept in Supabase's Vault (ONLINE.md). Not connected yet: nothing is sent.
  if to_regclass('vault.decrypted_secrets') is null
    or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then return null; end if;
  select decrypted_secret into address from vault.decrypted_secrets where name = 'push_webhook_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if coalesce(address, '') = '' or coalesce(secret, '') = '' then return null; end if;
  perform net.http_post(
    url := address,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', secret),
    body := jsonb_build_object('type', 'INSERT', 'record', row_to_json(new)::jsonb - 'person' - 'message'),
    timeout_milliseconds := 5000
  );
  return null;
exception when others then
  -- A notice that can't be sent must never stop the chat message or the booking itself.
  raise warning 'push notice % was not sent: %', new.id, sqlstate;
  return null;
end $$;
revoke all on function public.send_push_notice() from public, anon, authenticated;
drop trigger if exists send_push_notice on public.push_notices;
create trigger send_push_notice after insert on public.push_notices for each row execute function public.send_push_notice();

-- `zone` is the person's own time zone (like Europe/Paris), so the time reads right in summer and winter.
drop function if exists public.booking_push(text, timestamptz, text);
create or replace function public.booking_push(person_name text, at timestamptz, link text default '/', zone text default 'UTC') returns void language plpgsql security definer set search_path = '' as $$
declare here text := 'UTC';
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  perform public.push_limit(auth.uid(), 'booking', 10);
  select name into here from pg_catalog.pg_timezone_names where name = zone;
  here := coalesce(here, 'UTC'); -- a zone the database doesn't know: say UTC
  insert into public.push_notices (person, kind, title, text, url) values
    (auth.uid(), 'booking', 'New booking', left(trim(regexp_replace(person_name, '[[:cntrl:]]+', ' ', 'g')), 120) || ' · ' || to_char(at at time zone here, 'YYYY-MM-DD HH24:MI') || case here when 'UTC' then ' UTC' else '' end, link);
end $$;
revoke all on function public.booking_push(text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.booking_push(text, timestamptz, text, text) to authenticated;
notify pgrst, 'reload schema';
