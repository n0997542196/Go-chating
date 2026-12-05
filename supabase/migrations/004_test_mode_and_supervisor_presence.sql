-- Go Chating, крок 4: тестові люди («перегляд як») і керування присутністю для завскладу.

alter table public.profiles add column if not exists is_test boolean not null default false;

create or replace function public.is_test_user(u uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select is_test from profiles where id = u), false);
$$;

-- Адміністратор може діяти від імені ТЕСТОВИХ людей (для перевірки програми).
-- Від імені справжніх працівників — ні.
drop policy if exists messages_send on public.messages;
create policy messages_send on public.messages for insert to authenticated
  with check (
    (
      sender_id = auth.uid()
      and (
        public.is_admin()
        or (public.is_member(chat_id)
            and not exists (select 1 from public.chats c where c.id = chat_id and c.admins_only_post))
      )
    )
    or (public.is_admin() and public.is_test_user(sender_id))
  );

drop policy if exists reactions_add on public.reactions;
create policy reactions_add on public.reactions for insert to authenticated
  with check (
    (user_id = auth.uid() or (public.is_admin() and public.is_test_user(user_id)))
    and exists (select 1 from public.messages m
                where m.id = message_id and (public.is_admin() or public.is_member(m.chat_id)))
  );
drop policy if exists reactions_change on public.reactions;
create policy reactions_change on public.reactions for update to authenticated
  using (user_id = auth.uid() or (public.is_admin() and public.is_test_user(user_id)))
  with check (user_id = auth.uid() or (public.is_admin() and public.is_test_user(user_id)));
drop policy if exists reactions_remove on public.reactions;
create policy reactions_remove on public.reactions for delete to authenticated
  using (user_id = auth.uid() or (public.is_admin() and public.is_test_user(user_id)));

drop policy if exists reads_mark on public.message_reads;
create policy reads_mark on public.message_reads for insert to authenticated
  with check (
    (user_id = auth.uid() or (public.is_admin() and public.is_test_user(user_id)))
    and exists (select 1 from public.messages m
                where m.id = message_id and (public.is_admin() or public.is_member(m.chat_id)))
  );

-- Завсклад може сам викликати людей у СВОЮ зміну (+N годин, на певний час)
create or replace function public.is_chat_supervisor(c uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from chats where id = c and supervisor_id = auth.uid());
$$;

drop policy if exists presence_supervisor on public.shift_presence;
create policy presence_supervisor on public.shift_presence for all to authenticated
  using (public.is_chat_supervisor(chat_id)) with check (public.is_chat_supervisor(chat_id));
