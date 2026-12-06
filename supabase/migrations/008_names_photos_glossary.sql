-- Go Chating, крок 8: подвійні імена (українською / англійською), фото, словник заводу.

alter table public.profiles add column if not exists name_uk text;   -- як бачать українці: «Ре́джі»
alter table public.profiles add column if not exists name_en text;   -- як бачать індійці: «Rejaneesh»
alter table public.profiles add column if not exists avatar_url text;

-- Фото: публічний перегляд, завантажує лише адміністратор
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
drop policy if exists avatars_admin_write on storage.objects;
create policy avatars_admin_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and public.is_admin());
drop policy if exists avatars_admin_update on storage.objects;
create policy avatars_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and public.is_admin());
drop policy if exists avatars_admin_delete on storage.objects;
create policy avatars_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and public.is_admin());

-- Словник заводу: українське слово → слово, яке вивчили працівники
create table if not exists public.glossary (
  id uuid primary key default gen_random_uuid(),
  uk text not null,
  word text not null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.glossary enable row level security;
drop policy if exists glossary_read on public.glossary;
create policy glossary_read on public.glossary for select to authenticated using (true);
drop policy if exists glossary_admin on public.glossary;
create policy glossary_admin on public.glossary for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.glossary to authenticated;

insert into public.glossary (uk, word, note)
select v.uk, v.word, v.note from (values
  ('склад', 'godown', 'приміщення для зберігання'),
  ('завсклад', 'supervisor', null),
  ('молоко', 'milk', null),
  ('жир', 'fat', null),
  ('сир', 'cheese', null),
  ('фасувати', 'packing', 'пакувати продукцію'),
  ('завантажити машину', 'load the truck', null)
) as v(uk, word, note)
where not exists (select 1 from public.glossary g where g.uk = v.uk);
