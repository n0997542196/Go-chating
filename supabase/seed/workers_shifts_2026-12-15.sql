-- Графік хлопців: 15.12 обидва 9:00–21:00; з 16.12 перший (Narayanan) 9:00–21:00, другий (Naveenkumar) 21:00–9:00.
-- Кожна доба — у чаті того завсклада, хто на зміні за графіком (з урахуванням замін). На 14 днів наперед.
with days as (select d::date as d from generate_series('2026-12-15'::date, '2026-12-28'::date, interval '1 day') d),
r as (select d, (array['oksana','lida','lyuda'])[((d - '2026-12-14'::date) % 3) + 1] as login from days),
s as (select coalesce((select value::jsonb from public.app_settings where key = 'sup_subs'), '{}'::jsonb) as subs),
duty as (select r.d, coalesce((s.subs -> (r.d::text) ->> 'sub')::uuid, p.id) as sup
         from r cross join s join public.profiles p on p.login = r.login),
ch as (select duty.d, c.id as chat from duty join public.chats c on c.kind = 'shift' and c.supervisor_id = duty.sup),
w as (select id, display_name from public.profiles where display_name in ('Narayanan', 'Naveenkumar') and role = 'worker'),
plan as (
  select ch.chat, w.id as user_id,
    case when ch.d = '2026-12-15' or w.display_name = 'Narayanan' then 'day' else 'night' end as kind,
    case when ch.d = '2026-12-15' or w.display_name = 'Narayanan'
         then (ch.d + time '09:00') at time zone 'Europe/Kyiv' else (ch.d + time '21:00') at time zone 'Europe/Kyiv' end as starts_at,
    case when ch.d = '2026-12-15' or w.display_name = 'Narayanan'
         then (ch.d + time '21:00') at time zone 'Europe/Kyiv' else ((ch.d + 1) + time '09:00') at time zone 'Europe/Kyiv' end as ends_at
  from ch cross join w
)
insert into public.shift_presence (chat_id, user_id, kind, starts_at, ends_at, created_by)
select plan.chat, plan.user_id, plan.kind, plan.starts_at, plan.ends_at, (select id from public.profiles where login = 'natasha')
from plan
where not exists (select 1 from public.shift_presence x where x.user_id = plan.user_id
                  and x.starts_at < plan.ends_at and x.ends_at > plan.starts_at);

select p.display_name, c.name, to_char(x.starts_at at time zone 'Europe/Kyiv', 'DD.MM HH24:MI') as від,
       to_char(x.ends_at at time zone 'Europe/Kyiv', 'DD.MM HH24:MI') as до
from public.shift_presence x join public.profiles p on p.id = x.user_id join public.chats c on c.id = x.chat_id
where p.display_name in ('Narayanan', 'Naveenkumar') and x.ends_at > now()
order by x.starts_at, p.display_name limit 8;
