-- 014: особисті налаштування сповіщень і «зараз у програмі»
-- prefs: { mode: "all" | "important" | "off",
--          quiet: { on: bool, from: "22:00", to: "07:00" },
--          pause_until: ISO-час,
--          muted: [chat_id, ...],
--          silent: bool }
-- active_at: коли людина востаннє дивилась у програму (щохвилини, поки вона відкрита).
-- Якщо програма відкрита на будь-якому пристрої — на телефон сповіщення не йде.

create table if not exists public.user_state (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  active_at timestamptz
);

alter table public.user_state enable row level security;

drop policy if exists "user_state own read" on public.user_state;
create policy "user_state own read" on public.user_state
  for select using (auth.uid() = user_id);

drop policy if exists "user_state own insert" on public.user_state;
create policy "user_state own insert" on public.user_state
  for insert with check (auth.uid() = user_id);

drop policy if exists "user_state own update" on public.user_state;
create policy "user_state own update" on public.user_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
