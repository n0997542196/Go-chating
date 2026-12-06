-- Go Chating, крок 6: оцінки працівників від завсклада в кінці зміни (1–5 + коментар)
-- і налаштування «чи бачать працівники свої оцінки».

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats on delete cascade,
  supervisor_id uuid references public.profiles on delete set null,
  user_id uuid not null references public.profiles on delete cascade,
  shift_date date not null,             -- дата початку зміни завсклада (за Києвом)
  score int not null check (score between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (chat_id, user_id, shift_date)
);

create table if not exists public.app_settings (
  key text primary key,
  value text not null
);
insert into public.app_settings (key, value) values ('ratings_visible', 'false') on conflict do nothing;

alter table public.ratings enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists ratings_manage on public.ratings;
create policy ratings_manage on public.ratings for all to authenticated
  using (public.can_manage_chat(chat_id)) with check (public.can_manage_chat(chat_id));
-- працівник бачить свої оцінки, тільки коли адміністратор це дозволив
drop policy if exists ratings_own on public.ratings;
create policy ratings_own on public.ratings for select to authenticated
  using (user_id = auth.uid()
         and exists (select 1 from public.app_settings s where s.key = 'ratings_visible' and s.value = 'true'));

drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select to authenticated using (true);
drop policy if exists settings_admin on public.app_settings;
create policy settings_admin on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.ratings, public.app_settings to authenticated;
