-- The admin page. Run setup.sql first, then this: SQL Editor, paste all of it, press Run. Running it again is safe.
-- If you ever run setup.sql again, run this file again too (setup.sql takes the admin's rights on letters away).

-- Who may change things. Only you add people here, in Supabase (ADMIN.md). No page can.
create table if not exists public.admins (
  person uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.admins where person = (select auth.uid())) $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- What visitors see. Everyone reads it, so never put anything private in it.
create table if not exists public.content (
  key text primary key check (key ~ '^[a-z0-9-]{1,40}$'),
  data jsonb not null check (length(data::text) < 2000000),
  version bigint not null,
  saved_at timestamptz not null default now()
);
alter table public.content enable row level security;
revoke all on public.content from anon, authenticated;
grant select on public.content to anon, authenticated;
drop policy if exists "everyone reads" on public.content;
create policy "everyone reads" on public.content for select to anon, authenticated using (true);

-- The last 20 saves, to go back to.
create table if not exists public.versions (
  key text not null,
  version bigint not null,
  data jsonb not null,
  saved_at timestamptz not null default now(),
  primary key (key, version)
);
alter table public.versions enable row level security;
revoke all on public.versions from anon, authenticated;
grant select on public.versions to authenticated;
drop policy if exists "admins read" on public.versions;
create policy "admins read" on public.versions for select to authenticated using ((select public.is_admin()));

-- Save. "seen" is the version you started from (0 for none): a save from somewhere else is never written over.
create or replace function public.publish(k text, d jsonb, seen bigint) returns bigint language plpgsql security definer set search_path = '' as $$
declare now_at bigint; next_at bigint;
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  perform pg_advisory_xact_lock(hashtext(k));
  select c.version into now_at from public.content c where c.key = k;
  if coalesce(now_at, 0) <> seen then raise exception 'changed elsewhere'; end if;
  select coalesce(max(v.version), 0) + 1 into next_at from public.versions v where v.key = k;
  insert into public.content (key, data, version) values (k, d, next_at)
    on conflict (key) do update set data = excluded.data, version = excluded.version, saved_at = now();
  insert into public.versions (key, version, data) values (k, next_at, d);
  delete from public.versions v where v.key = k and v.version <= next_at - 20;
  return next_at;
end $$;
revoke all on function public.publish(text, jsonb, bigint) from public, anon;
grant execute on function public.publish(text, jsonb, bigint) to authenticated;

-- Back to what was built into the website. The earlier versions stay.
create or replace function public.unpublish(k text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  delete from public.content c where c.key = k;
end $$;
revoke all on function public.unpublish(text) from public, anon;
grant execute on function public.unpublish(text) to authenticated;

-- Messages from the website's forms: admins read them, mark them done and delete them.
alter table public.letters add column if not exists done boolean not null default false;
grant select, delete, update (done) on public.letters to authenticated;
drop policy if exists "admins read" on public.letters;
create policy "admins read" on public.letters for select to authenticated using ((select public.is_admin()));
drop policy if exists "admins mark" on public.letters;
create policy "admins mark" on public.letters for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admins delete" on public.letters;
create policy "admins delete" on public.letters for delete to authenticated using ((select public.is_admin()));

notify pgrst, 'reload schema';
