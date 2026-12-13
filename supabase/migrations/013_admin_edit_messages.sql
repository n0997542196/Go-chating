-- Go Chating, крок 13: адміністратор сам редагує й видаляє повідомлення (у довідках і чатах) — зміна видна всім.
alter table public.messages add column if not exists edited_at timestamptz;

drop policy if exists messages_admin_edit on public.messages;
create policy messages_admin_edit on public.messages for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists messages_admin_delete on public.messages;
create policy messages_admin_delete on public.messages for delete to authenticated
  using (public.is_admin());

-- щоб видалення й зміни одразу доходили до відкритих телефонів
alter table public.messages replica identity full;
