-- 017: фото в чаті. Файли — у приватному сховищі chat-photos (папка = чат).
-- Бачать і надсилають лише учасники чату та адміністрація. Через 60 днів фото видаляється
-- (функція notify, щодня о 3:00), крім позначених 📌.
alter table public.messages add column if not exists photo jsonb;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-photos', 'chat-photos', false, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "chat photos read" on storage.objects;
create policy "chat photos read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-photos'
         and (public.is_admin() or public.is_member(((storage.foldername(name))[1])::uuid)));

drop policy if exists "chat photos upload" on storage.objects;
create policy "chat photos upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-photos'
              and (public.is_admin() or public.is_member(((storage.foldername(name))[1])::uuid)));

drop policy if exists "chat photos delete" on storage.objects;
create policy "chat photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-photos' and (public.is_admin() or owner = auth.uid()));

select id, public, file_size_limit from storage.buckets where id = 'chat-photos';
