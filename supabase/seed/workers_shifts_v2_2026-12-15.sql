-- Графік хлопців (виправлено 15.12 о 8:36):
-- 15.12: обидва в ніч 21:00–9:00. 16.12 вдень — ніхто.
-- З 16.12 по черзі: Narayanan — ночі 21:00–9:00 (з 16.12), Naveenkumar — дні 9:00–21:00 (з 17.12).
-- Кожна доба (9:00–9:00) — у чаті завсклада, який чергує за графіком (з урахуванням замін). По 28.12.
delete from public.shift_presence x using public.profiles p
where p.id = x.user_id and p.display_name in ('Narayanan', 'Naveenkumar')
  and x.starts_at >= timestamptz '2026-12-15 09:00 Europe/Kyiv';

with days as (select d::date as d from generate_series('2026-12-15'::date, '2026-12-28'::date, interval '1 day') d),
r as (select d, (array['oksana','lida','lyuda'])[((d - '2026-12-14'::date) % 3) + 1] as login from days),
s as (select coalesce((select value::jsonb from public.app_settings where key = 'sup_subs'), '{}'::jsonb) as subs),
duty as (select r.d, coalesce((s.subs -> (r.d::text) ->> 'sub')::uuid, p.id) as sup
         from r cross join s join public.profiles p on p.login = r.login),
ch as (select duty.d, c.id as chat from duty join public.chats c on c.kind = 'shift' and c.supervisor_id = duty.sup),
w as (select id, display_name from public.profiles where display_name in ('Narayanan', 'Naveenkumar') and role = 'worker'),
plan as (
  -- ночі: 15.12 обидва, далі Narayanan
  select ch.chat, w.id as user_id, 'night' as kind,
         (ch.d + time '21:00') at time zone 'Europe/Kyiv' as starts_at,
         ((ch.d + 1) + time '09:00') at time zone 'Europe/Kyiv' as ends_at
  from ch cross join w
  where ch.d = '2026-12-15' or (ch.d >= '2026-12-16' and w.display_name = 'Narayanan')
  union all
  -- дні: з 17.12 Naveenkumar
  select ch.chat, w.id, 'day',
         (ch.d + time '09:00') at time zone 'Europe/Kyiv',
         (ch.d + time '21:00') at time zone 'Europe/Kyiv'
  from ch cross join w
  where ch.d >= '2026-12-17' and w.display_name = 'Naveenkumar'
)
insert into public.shift_presence (chat_id, user_id, kind, starts_at, ends_at, created_by)
select plan.chat, plan.user_id, plan.kind, plan.starts_at, plan.ends_at, (select id from public.profiles where login = 'natasha')
from plan;

select p.display_name, c.name, to_char(x.starts_at at time zone 'Europe/Kyiv', 'DD.MM HH24:MI') as від,
       to_char(x.ends_at at time zone 'Europe/Kyiv', 'DD.MM HH24:MI') as до
from public.shift_presence x join public.profiles p on p.id = x.user_id join public.chats c on c.id = x.chat_id
where p.display_name in ('Narayanan', 'Naveenkumar') and x.ends_at > now()
order by x.starts_at, p.display_name limit 8;
