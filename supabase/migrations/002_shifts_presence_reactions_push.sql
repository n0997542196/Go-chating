-- Go Chating, крок 2: ролі, чати змін і тем, хто на зміні (🟢/🔴), згадки,
-- реакції, готові фрази, push-сповіщення.
-- Запускається один раз у Supabase: SQL Editor → вставити весь файл → Run.

-- Ролі: адміністратор (Наташа, директор, Оля), завсклад, працівник
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'supervisor', 'worker'));

-- Чати: зміна завсклада або тема (Інформація, Документи, Поломки, Здоров'я)
alter table public.chats add column if not exists kind text not null default 'topic'
  check (kind in ('shift', 'topic'));
alter table public.chats add column if not exists supervisor_id uuid references public.profiles on delete set null;
alter table public.chats add column if not exists admins_only_post boolean not null default false;
alter table public.chats add column if not exists sort int not null default 0;

-- Згадки: повідомлення бачать усі в чаті, а сповіщення отримують ще й згадані
alter table public.messages add column if not exists mentions uuid[] not null default '{}';
alter table public.messages add column if not exists kind text not null default 'text'
  check (kind in ('text', 'phrase'));

-- Хто на зміні: проміжки часу, коли людина «зелена» в чаті зміни
create table if not exists public.shift_presence (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  kind text not null default 'manual' check (kind in ('day', 'night', 'full', 'call', 'manual')),
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists shift_presence_chat_end on public.shift_presence (chat_id, ends_at);

-- Реакції на повідомлення
create table if not exists public.reactions (
  message_id uuid not null references public.messages on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  emoji text not null check (emoji in ('🙂', '🙁', '👍', '👎', '❗', '✅', '❓')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

-- Готові фрази з перевіреним перекладом
create table if not exists public.phrases (
  id uuid primary key default gen_random_uuid(),
  audience text not null default 'supervisor' check (audience in ('supervisor', 'worker', 'all')),
  uk text not null,
  translations jsonb not null default '[]'::jsonb, -- [{ "lang": "ta", "text": "...", "back": "..." }]
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- Підписки телефонів на сповіщення
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Службові ключі (ключі сповіщень). Доступ лише для серверних функцій.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null
);

alter table public.shift_presence enable row level security;
alter table public.reactions enable row level security;
alter table public.phrases enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.app_secrets enable row level security;

-- Чати змін і тем: згадки видно всім учасникам чату
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated
  using (public.is_admin() or public.is_member(chat_id));

-- У «тільки для адміністраторів» (Інформація) пишуть лише адміністратори
drop policy if exists messages_send on public.messages;
create policy messages_send on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and (
      public.is_admin()
      or (public.is_member(chat_id)
          and not exists (select 1 from public.chats c where c.id = chat_id and c.admins_only_post))
    )
  );

create policy presence_read on public.shift_presence for select to authenticated
  using (public.is_admin() or public.is_member(chat_id));
create policy presence_admin on public.shift_presence for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy reactions_read on public.reactions for select to authenticated
  using (exists (
    select 1 from public.messages m
    where m.id = message_id and (public.is_admin() or public.is_member(m.chat_id))
  ));
create policy reactions_add on public.reactions for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.messages m
      where m.id = message_id and (public.is_admin() or public.is_member(m.chat_id))
    )
  );
create policy reactions_remove on public.reactions for delete to authenticated
  using (user_id = auth.uid());

create policy phrases_read on public.phrases for select to authenticated using (true);
create policy phrases_admin on public.phrases for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy push_own_read on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());
create policy push_own_add on public.push_subscriptions for insert to authenticated
  with check (user_id = auth.uid());
create policy push_own_update on public.push_subscriptions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy push_own_remove on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());
-- app_secrets: правил немає навмисно → звичайні користувачі не мають доступу

grant select, insert, update, delete on
  public.shift_presence, public.reactions, public.phrases, public.push_subscriptions
  to authenticated;
revoke all on public.app_secrets from anon, authenticated;

alter publication supabase_realtime add table public.reactions;
alter publication supabase_realtime add table public.shift_presence;
