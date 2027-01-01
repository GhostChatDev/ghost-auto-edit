-- Run once: in Supabase, open SQL Editor, paste all of this and press Run. Running it again is safe.
-- Two tables: "saves" (what people keep in your app) and "letters" (what visitors send from your website's forms).

-- What each person keeps. One row per person and app.
create table if not exists public.saves (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  app text not null check (length(app) between 1 and 100),
  data jsonb not null check (length(data::text) < 2000000),
  rev bigint not null default 1,
  primary key (owner, app)
);
alter table public.saves enable row level security;
-- Start from nothing, then give only what the app needs.
revoke all on public.saves from anon, authenticated;
grant select, insert (app, data), update (data, rev) on public.saves to authenticated;
drop policy if exists "people see their own" on public.saves;
create policy "people see their own" on public.saves for select to authenticated using (owner = (select auth.uid()));
drop policy if exists "people add their own" on public.saves;
create policy "people add their own" on public.saves for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "people change their own" on public.saves;
create policy "people change their own" on public.saves for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- What visitors send. Anyone can send one; nobody can read them through the website. You read them in Table Editor.
create table if not exists public.letters (
  id bigint generated always as identity primary key,
  sent_at timestamptz not null default now(),
  about text not null check (length(about) <= 200),
  name text not null check (length(name) between 1 and 200),
  email text not null check (length(email) between 3 and 320),
  message text not null check (length(message) between 1 and 5000)
);
alter table public.letters enable row level security;
revoke all on public.letters from anon, authenticated;
grant insert (about, name, email, message) on public.letters to anon, authenticated;
drop policy if exists "anyone can send" on public.letters;
create policy "anyone can send" on public.letters for insert to anon, authenticated with check (true);
-- If admin.sql was run before, keep its rights. Its policies still let only admins see or change a message.
do $$ begin
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'letters' and policyname = 'admins read') then
    grant select, delete, update (done) on public.letters to authenticated;
  end if;
end $$;

-- "Delete my account": removes the person who asks, and with them everything they kept.
create or replace function public.delete_me() returns void language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()) $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

notify pgrst, 'reload schema';
