-- Тестові дані: чати завскладів Люда/Ліда/Оксана, учасники, графік на 7 днів (05.12–11.12).
-- Час — за Києвом. Запускати після створення тестових людей.

-- Чати змін для тестових завскладів
insert into public.chats (name, name_en, kind, supervisor_id, sort)
select 'Завсклад ' || p.display_name, 'Supervisor ' || initcap(p.login), 'shift', p.id, 40
from public.profiles p
where p.login in ('lyuda','lida','oksana')
  and not exists (select 1 from public.chats c where c.supervisor_id = p.id);

-- Учасники: усі працівники в усіх чатах; завсклад — лише у своєму
insert into public.chat_members (chat_id, user_id)
select c.id, p.id from public.chats c cross join public.profiles p
where p.role = 'worker'
on conflict do nothing;
insert into public.chat_members (chat_id, user_id)
select c.id, c.supervisor_id from public.chats c where c.kind = 'shift' and c.supervisor_id is not null
on conflict do nothing;

-- Прибрати стару тестову присутність у чаті Марини
delete from public.shift_presence sp using public.chats c
where sp.chat_id = c.id and c.name = 'Завсклад Марина';

-- Графік
insert into public.shift_presence (chat_id, user_id, starts_at, ends_at, kind)
select c.id, u.id, (v.s || ' Europe/Kyiv')::timestamptz, (v.e || ' Europe/Kyiv')::timestamptz, v.k
from (values
  ('lyuda','lyuda','2026-12-05 09:00','2026-12-06 09:00','full'),
  ('lyuda','murugan','2026-12-05 09:00','2026-12-05 21:00','day'),
  ('lyuda','selvi','2026-12-05 09:00','2026-12-05 21:00','day'),
  ('lyuda','arun','2026-12-05 21:00','2026-12-06 09:00','night'),
  ('lyuda','rahul','2026-12-05 21:00','2026-12-06 09:00','night'),
  ('lyuda','karthik','2026-12-05 09:00','2026-12-06 09:00','full'),
  ('lida','lida','2026-12-06 09:00','2026-12-07 09:00','full'),
  ('lida','arun','2026-12-06 09:00','2026-12-06 21:00','day'),
  ('lida','rahul','2026-12-06 09:00','2026-12-06 21:00','day'),
  ('lida','ravi','2026-12-06 21:00','2026-12-07 09:00','night'),
  ('lida','murugan','2026-12-06 21:00','2026-12-07 09:00','night'),
  ('lida','priya','2026-12-06 09:00','2026-12-07 09:00','full'),
  ('oksana','oksana','2026-12-07 09:00','2026-12-08 09:00','full'),
  ('oksana','ravi','2026-12-07 09:00','2026-12-07 21:00','day'),
  ('oksana','murugan','2026-12-07 09:00','2026-12-07 21:00','day'),
  ('oksana','selvi','2026-12-07 21:00','2026-12-08 09:00','night'),
  ('oksana','arun','2026-12-07 21:00','2026-12-08 09:00','night'),
  ('oksana','lakshmi','2026-12-07 09:00','2026-12-08 09:00','full'),
  ('lyuda','lyuda','2026-12-08 09:00','2026-12-09 09:00','full'),
  ('lyuda','selvi','2026-12-08 09:00','2026-12-08 21:00','day'),
  ('lyuda','arun','2026-12-08 09:00','2026-12-08 21:00','day'),
  ('lyuda','rahul','2026-12-08 21:00','2026-12-09 09:00','night'),
  ('lyuda','ravi','2026-12-08 21:00','2026-12-09 09:00','night'),
  ('lyuda','vishnu','2026-12-08 09:00','2026-12-09 09:00','full'),
  ('lida','lida','2026-12-09 09:00','2026-12-10 09:00','full'),
  ('lida','rahul','2026-12-09 09:00','2026-12-09 21:00','day'),
  ('lida','ravi','2026-12-09 09:00','2026-12-09 21:00','day'),
  ('lida','murugan','2026-12-09 21:00','2026-12-10 09:00','night'),
  ('lida','selvi','2026-12-09 21:00','2026-12-10 09:00','night'),
  ('lida','pooja','2026-12-09 09:00','2026-12-10 09:00','full'),
  ('oksana','oksana','2026-12-10 09:00','2026-12-11 09:00','full'),
  ('oksana','murugan','2026-12-10 09:00','2026-12-10 21:00','day'),
  ('oksana','selvi','2026-12-10 09:00','2026-12-10 21:00','day'),
  ('oksana','arun','2026-12-10 21:00','2026-12-11 09:00','night'),
  ('oksana','rahul','2026-12-10 21:00','2026-12-11 09:00','night'),
  ('oksana','karthik','2026-12-10 09:00','2026-12-11 09:00','full'),
  ('lyuda','lyuda','2026-12-11 09:00','2026-12-12 09:00','full'),
  ('lyuda','arun','2026-12-11 09:00','2026-12-11 21:00','day'),
  ('lyuda','rahul','2026-12-11 09:00','2026-12-11 21:00','day'),
  ('lyuda','ravi','2026-12-11 21:00','2026-12-12 09:00','night'),
  ('lyuda','murugan','2026-12-11 21:00','2026-12-12 09:00','night'),
  ('lyuda','priya','2026-12-11 09:00','2026-12-12 09:00','full'),
  ('lyuda','muthu','2026-12-06 00:00','2026-12-06 02:00','call')
) as v(chat_login, user_login, s, e, k)
join public.profiles sup on sup.login = v.chat_login
join public.chats c on c.supervisor_id = sup.id and c.kind = 'shift'
join public.profiles u on u.login = v.user_login;

select c.name, count(*) as rows from public.shift_presence sp join public.chats c on c.id = sp.chat_id group by c.name;
