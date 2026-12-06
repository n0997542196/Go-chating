-- Go Chating: дозволити читати список фото (потрібно для завантаження з заміною)
drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars');
