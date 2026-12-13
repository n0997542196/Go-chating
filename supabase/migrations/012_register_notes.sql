-- Go Chating, крок 12: «Реєстр» для розробника.
-- 1) Особисті нотатки (паролі, примітки): кожен бачить ТІЛЬКИ свої — навіть інші адміністратори не бачать.
-- 2) Позначка «програма на головному екрані»: телефон сам ставить її, коли програму відкрили з іконки.

create table if not exists public.private_notes (
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  key text not null,
  body text not null default '',
  updated_at timestamptz not null default now(),
  primary key (owner, key)
);
alter table public.private_notes enable row level security;
drop policy if exists notes_own on public.private_notes;
create policy notes_own on public.private_notes for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

alter table public.profiles add column if not exists installed_at timestamptz;

create or replace function public.mark_installed() returns void
language sql security definer set search_path = public as $$
  update profiles set installed_at = coalesce(installed_at, now()) where id = auth.uid();
$$;
grant execute on function public.mark_installed() to authenticated;
