-- Тест 06.12: тимчасово зміни з 10:00 до 10:00 (замість 9–9).
-- 1) прибрати тестові тривоги в чаті Люди
delete from public.breaks b using public.chats c where b.chat_id = c.id and c.name = 'Завсклад Люда';
delete from public.shift_events e using public.chats c where e.chat_id = c.id and c.name = 'Завсклад Люда';

-- 2) зміна Люди 05.12 продовжується до 06.12 10:00
update public.shift_presence sp set ends_at = '2026-12-06 10:00 Europe/Kyiv'
from public.chats c
where sp.chat_id = c.id and c.name = 'Завсклад Люда'
  and sp.ends_at = '2026-12-06 09:00 Europe/Kyiv';

-- 3) усі зміни з 06.12 і далі — на годину пізніше (10–22, 22–10, 10–10)
update public.shift_presence
set starts_at = starts_at + interval '1 hour', ends_at = ends_at + interval '1 hour'
where starts_at >= '2026-12-06 09:00 Europe/Kyiv' and kind <> 'call';

-- 4) Karthik сьогодні на добу з 10:00 (зміна Ліди)
insert into public.shift_presence (chat_id, user_id, starts_at, ends_at, kind)
select c.id, p.id, '2026-12-06 10:00 Europe/Kyiv', '2026-12-07 10:00 Europe/Kyiv', 'full'
from public.chats c join public.profiles s on s.id = c.supervisor_id and s.login = 'lida'
cross join public.profiles p where p.login = 'karthik'
  and not exists (select 1 from public.shift_presence x where x.user_id = p.id and x.chat_id = c.id
                  and x.starts_at = '2026-12-06 10:00 Europe/Kyiv');

select c.name, p.display_name, sp.kind,
  to_char(sp.starts_at at time zone 'Europe/Kyiv', 'DD.MM HH24:MI') as від,
  to_char(sp.ends_at at time zone 'Europe/Kyiv', 'DD.MM HH24:MI') as до
from public.shift_presence sp join public.chats c on c.id = sp.chat_id join public.profiles p on p.id = sp.user_id
where sp.ends_at > now() and sp.starts_at < now() + interval '1 day'
order by sp.starts_at, c.name;
