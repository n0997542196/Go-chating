-- Go Chating, крок 10: активні мови, меню за ролями, «Словник заводу» для вивчення українських слів

-- 1. Мови перекладу, які зараз увімкнені (поки тільки тамільська)
insert into public.app_settings (key, value) values ('active_langs', 'uk,ta')
on conflict (key) do update set value = excluded.value;

-- Тестові працівники — усі тамільською (уявні люди)
update public.profiles set lang = 'ta' where is_test and role = 'worker';

-- 2. Хто бачить розділ: усі / тільки працівники / тільки завскладі
alter table public.chats add column if not exists audience text not null default 'all';
alter table public.chats drop constraint if exists chats_audience_check;
alter table public.chats add constraint chats_audience_check check (audience in ('all', 'worker', 'supervisor'));

-- Розклад і «Як користуватися» — усім; інші інформаційні розділи й теми — працівникам
update public.chats set audience = 'worker' where kind in ('info', 'ask', 'topic') and sort not in (1, 2);

-- Новий розділ тільки для завскладів
insert into public.chats (name, name_en, kind, admins_only_post, sort, audience)
select 'Для завскладів', 'For supervisors', 'info', true, 3, 'supervisor'
where not exists (select 1 from public.chats where audience = 'supervisor');

insert into public.chat_members (chat_id, user_id)
select c.id, p.id from public.chats c cross join public.profiles p
where c.audience = 'supervisor' and p.role = 'supervisor'
on conflict do nothing;

-- 3. Словник заводу: українське слово з наголосом, вимова латиницею, значення й вимова мовою працівника
alter table public.glossary alter column word drop not null;
alter table public.glossary add column if not exists category text not null default 'words';
alter table public.glossary add column if not exists latin text;
alter table public.glossary add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.glossary add column if not exists sort int not null default 0;

delete from public.glossary;  -- старі англійські слова (godown, milk…) більше не потрібні

insert into public.glossary (category, uk, note, sort)
select v.category, v.uk, v.note, v.sort from (values
  ('people', 'Лю́да', 'завскла́д', 1), ('people', 'Лі́да', 'завскла́д', 2), ('people', 'Окса́на', 'завскла́д', 3),
  ('people', 'Миросла́ва', 'завскла́д', 4), ('people', 'О́ля', 'бухга́лтер', 5), ('people', 'Ната́ша', 'ме́неджер', 6),
  ('people', 'завскла́д', null, 7), ('people', 'дире́ктор', null, 8), ('people', 'бухга́лтер', null, 9),
  ('products', 'молоко́', null, 1), ('products', 'сир', null, 2), ('products', 'тво́рог', null, 3),
  ('products', 'смета́на', null, 4), ('products', 'ве́ршки', null, 5), ('products', 'ма́сло', null, 6),
  ('products', 'кефі́р', null, 7), ('products', 'жир', null, 8),
  ('actions', 'по́мити', null, 1), ('actions', 'фасува́ти', null, 2), ('actions', 'нести́', null, 3),
  ('actions', 'склада́ти', null, 4), ('actions', 'завантажи́ти маши́ну', null, 5), ('actions', 'прибра́ти', null, 6),
  ('actions', 'принести́', null, 7), ('actions', 'допомогти́', null, 8), ('actions', 'почека́ти', null, 9),
  ('actions', 'шви́дко', null, 10), ('actions', 'обере́жно', null, 11),
  ('places', 'склад', null, 1), ('places', 'капте́рка', null, 2), ('places', 'цех', null, 3),
  ('places', 'холоди́льна ка́мера', null, 4), ('places', 'роздяга́льня', null, 5), ('places', 'гурто́житок', null, 6),
  ('places', 'туале́т', null, 7),
  ('numbers', 'оди́н', '1', 1), ('numbers', 'два', '2', 2), ('numbers', 'три', '3', 3), ('numbers', 'чоти́ри', '4', 4),
  ('numbers', 'п''ять', '5', 5), ('numbers', 'шість', '6', 6), ('numbers', 'сім', '7', 7), ('numbers', 'ві́сім', '8', 8),
  ('numbers', 'де́в''ять', '9', 9), ('numbers', 'де́сять', '10', 10), ('numbers', 'два́дцять', '20', 11), ('numbers', 'сто', '100', 12),
  ('words', 'так', null, 1), ('words', 'ні', null, 2), ('words', 'до́брий день', null, 3), ('words', 'дя́кую', null, 4),
  ('words', 'перепрошу́ю', null, 5), ('words', 'зрозумі́в', null, 6), ('words', 'не зрозумі́в', null, 7),
  ('words', 'пере́рва', null, 8), ('words', 'обі́д', null, 9), ('words', 'годи́на', null, 10), ('words', 'хвили́на', null, 11),
  ('words', 'допоможі́ть', null, 12)
) as v(category, uk, note, sort);
