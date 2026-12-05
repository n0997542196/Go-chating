-- Go Chating: база даних чату Гощаночка
-- Запускається один раз у Supabase: SQL Editor → вставити весь файл → Run.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  login text unique,
  lang text not null default 'ta' check (lang in ('uk','ta','ml','en','hi')),
  role text not null default 'worker' check (role in ('admin','worker')),
  created_at timestamptz not null default now()
);

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.chat_members (
  chat_id uuid not null references public.chats on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (chat_id, user_id)
);

-- recipient_id = null → повідомлення для всіх у чаті
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats on delete cascade,
  sender_id uuid not null references public.profiles,
  recipient_id uuid references public.profiles,
  lang text not null,
  body text not null,
  -- [{ "lang": "ta", "text": "...", "back": "..." }, ...]
  translations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index messages_chat_time on public.messages (chat_id, created_at);

create function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create function public.is_member(c uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from chat_members where chat_id = c and user_id = auth.uid());
$$;

alter table public.profiles enable row level security;
alter table public.chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.messages enable row level security;

-- Імена й мови бачать усі, хто увійшов; змінює тільки адміністратор
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_admin on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy chats_read on public.chats for select to authenticated
  using (public.is_admin() or public.is_member(id));
create policy chats_admin on public.chats for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy members_read on public.chat_members for select to authenticated
  using (public.is_admin() or public.is_member(chat_id));
create policy members_admin on public.chat_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Особисте повідомлення бачать лише відправник, одержувач і адміністратор
create policy messages_read on public.messages for select to authenticated
  using (
    public.is_admin()
    or (public.is_member(chat_id)
        and (recipient_id is null or recipient_id = auth.uid() or sender_id = auth.uid()))
  );
create policy messages_send on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and (public.is_admin() or public.is_member(chat_id)));

-- Нові повідомлення приходять у чат миттєво
alter publication supabase_realtime add table public.messages;

-- Доступ для тих, хто увійшов (що саме можна — вирішують правила вище)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.chats, public.chat_members, public.messages to authenticated;
