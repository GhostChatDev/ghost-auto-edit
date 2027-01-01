-- Photos. Run admin.sql first, then this: SQL Editor, paste all of it, press Run. Running it again is safe.
-- Two places kept apart. "public-photos": on your website, only admins add them. "private-photos": in apps,
-- each person's own folder, only they see them. Supabase refuses anything over 1 MB or not a picture.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('public-photos', 'public-photos', true, 1048576, array['image/webp', 'image/jpeg', 'image/png']),
  ('private-photos', 'private-photos', false, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins see public photos" on storage.objects;
create policy "admins see public photos" on storage.objects for select to authenticated using (bucket_id = 'public-photos' and (select public.is_admin()));
drop policy if exists "admins add public photos" on storage.objects;
create policy "admins add public photos" on storage.objects for insert to authenticated with check (bucket_id = 'public-photos' and (select public.is_admin()));
drop policy if exists "admins remove public photos" on storage.objects;
create policy "admins remove public photos" on storage.objects for delete to authenticated using (bucket_id = 'public-photos' and (select public.is_admin()));

drop policy if exists "people see their photos" on storage.objects;
create policy "people see their photos" on storage.objects for select to authenticated using (bucket_id = 'private-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "people add their photos" on storage.objects;
create policy "people add their photos" on storage.objects for insert to authenticated with check (bucket_id = 'private-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "people remove their photos" on storage.objects;
create policy "people remove their photos" on storage.objects for delete to authenticated using (bucket_id = 'private-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
