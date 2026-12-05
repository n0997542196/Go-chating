-- Go Chating, крок 5: перерви з таймером, «Я на робочому місці», ранній уход, тривоги.

-- Фрази перерви знають, скільки хвилин; «перерва закінчилась» — завершує перерви
alter table public.phrases add column if not exists break_minutes int;
alter table public.phrases add column if not exists ends_break boolean not null default false;
update public.phrases set break_minutes = 10 where uk = 'Зараз у вас перерва 10 хвилин.';
update public.phrases set break_minutes = 20 where uk = 'Зараз у вас перерва 20 хвилин.';
update public.phrases set break_minutes = 30 where uk in ('Зараз у вас перерва 30 хвилин.', 'Зараз у вас обід 30 хвилин.');
update public.phrases set ends_break = true where uk = 'Перерва закінчилась, повертайтеся до роботи.';

-- Перерви
create table if not exists public.breaks (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  starts_at timestamptz not null default now(),
  planned_end timestamptz not null,
  back_at timestamptz,                 -- працівник натиснув «Я на робочому місці»
  status text not null default 'on_break' check (status in ('on_break', 'back', 'not_returned')),
  reminded boolean not null default false, -- нагадування працівнику в кінці перерви
  alerted boolean not null default false,  -- тривога адміністраторам (+10 хв)
  note text,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists breaks_open on public.breaks (status, planned_end);

-- Події зміни: прохання піти раніше, відпустили додому, не повернувся, скарга
create table if not exists public.shift_events (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('leave_request', 'early_leave', 'not_returned', 'complaint')),
  reason text,
  handled boolean not null default false,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

alter table public.breaks enable row level security;
alter table public.shift_events enable row level security;

-- Хто може керувати: адміністратор, завсклад цієї зміни; адміністратор — і від імені тестових
create or replace function public.can_manage_chat(c uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select public.is_admin() or public.is_chat_supervisor(c);
$$;

drop policy if exists breaks_read on public.breaks;
create policy breaks_read on public.breaks for select to authenticated
  using (public.is_admin() or public.is_member(chat_id) or user_id = auth.uid());
drop policy if exists breaks_manage on public.breaks;
create policy breaks_manage on public.breaks for all to authenticated
  using (public.can_manage_chat(chat_id)) with check (public.can_manage_chat(chat_id));
-- працівник сам відмічає «Я на робочому місці»
drop policy if exists breaks_self on public.breaks;
create policy breaks_self on public.breaks for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists events_read on public.shift_events;
create policy events_read on public.shift_events for select to authenticated
  using (public.can_manage_chat(chat_id) or user_id = auth.uid());
drop policy if exists events_manage on public.shift_events;
create policy events_manage on public.shift_events for all to authenticated
  using (public.can_manage_chat(chat_id)) with check (public.can_manage_chat(chat_id));
-- працівник сам просить піти раніше
drop policy if exists events_self on public.shift_events;
create policy events_self on public.shift_events for insert to authenticated
  with check (user_id = auth.uid() and kind = 'leave_request' and public.is_member(chat_id));

grant select, insert, update, delete on public.breaks, public.shift_events to authenticated;
alter publication supabase_realtime add table public.breaks;
alter publication supabase_realtime add table public.shift_events;

-- Щохвилинна перевірка: хто не повернувся з перерви (сповіщення шле функція notify)
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule('gochat-tick') where exists (select 1 from cron.job where jobname = 'gochat-tick');
select cron.schedule('gochat-tick', '* * * * *', $$
  select net.http_post(
    url := 'https://xfpqpwtozqrcixxcgaeh.supabase.co/functions/v1/notify',
    headers := '{"Content-Type": "application/json", "apikey": "sb_publishable_fIVbqMwGQU8CTeYFDV9b6Q_VIPaomi2"}'::jsonb,
    body := '{"action": "tick"}'::jsonb
  );
$$);
