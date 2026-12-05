-- Go Chating, етап A: назви англійською, групи чатів, одна реакція на людину,
-- хто прочитав, категорії фраз, нові інформаційні чати.

-- Групи чатів: info (тільки читання), ask (питання всім), topic, shift
alter table public.chats drop constraint if exists chats_kind_check;
alter table public.chats add constraint chats_kind_check check (kind in ('info', 'ask', 'topic', 'shift'));
alter table public.chats add column if not exists name_en text;

-- Одна реакція на людину на повідомлення; додано ❌
delete from public.reactions r using public.reactions r2
  where r.message_id = r2.message_id and r.user_id = r2.user_id and r.created_at < r2.created_at;
delete from public.reactions r using public.reactions r2
  where r.message_id = r2.message_id and r.user_id = r2.user_id and r.created_at = r2.created_at and r.emoji < r2.emoji;
alter table public.reactions drop constraint if exists reactions_pkey;
alter table public.reactions add primary key (message_id, user_id);
alter table public.reactions drop constraint if exists reactions_emoji_check;
alter table public.reactions add constraint reactions_emoji_check
  check (emoji in ('👍', '👎', '🙂', '🙁', '❗', '❓', '✅', '❌'));
drop policy if exists reactions_change on public.reactions;
create policy reactions_change on public.reactions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table public.reactions replica identity full;

-- Хто прочитав (бачать лише адміністратори)
create table if not exists public.message_reads (
  message_id uuid not null references public.messages on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.message_reads enable row level security;
drop policy if exists reads_admin on public.message_reads;
create policy reads_admin on public.message_reads for select to authenticated
  using (public.is_admin() or user_id = auth.uid());
drop policy if exists reads_mark on public.message_reads;
create policy reads_mark on public.message_reads for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.messages m
                where m.id = message_id and (public.is_admin() or public.is_member(m.chat_id)))
  );
grant select, insert on public.message_reads to authenticated;

-- Категорії готових фраз
alter table public.phrases add column if not exists category text not null default 'work';
alter table public.phrases drop constraint if exists phrases_category_check;
alter table public.phrases add constraint phrases_category_check check (category in ('work', 'break'));
update public.phrases set category = 'break'
  where uk ilike '%перерв%' or uk ilike '%обід%' or uk ilike '%повернувся%';

-- Чати: прибрати тестові Zmina DAY/NIGHT, розкласти теми по групах, назви англійською
delete from public.chats where name in ('Zmina DAY', 'Zmina NIGHT');

update public.chats set kind = 'info', admins_only_post = true, name_en = 'Information', sort = 10 where name = 'Інформація';
update public.chats set kind = 'info', admins_only_post = true, name_en = 'Documents', sort = 14 where name = 'Документи';
update public.chats set kind = 'topic', admins_only_post = false, name_en = 'Breakdowns', sort = 30 where name = 'Поломки';
update public.chats set kind = 'topic', admins_only_post = false, name_en = 'Health', sort = 31 where name = 'Здоров''я';
update public.chats set name = 'Завсклад Марина', name_en = 'Supervisor Marina' where name = 'Зміна Марини (тест)';

insert into public.chats (name, name_en, kind, admins_only_post, sort)
select v.name, v.name_en, v.kind, v.ro, v.sort
from (values
  ('Як користуватися', 'How to use the app', 'info', true, 9),
  ('Безпека та правила', 'Safety & Rules', 'info', true, 11),
  ('Гуртожиток', 'Hostel', 'info', true, 12),
  ('Питання і відповіді', 'Ask & Answer', 'ask', false, 20)
) as v(name, name_en, kind, ro, sort)
where not exists (select 1 from public.chats c where c.name = v.name);

-- Усі працівники — учасники всіх чатів, крім чатів змін (туди додаються окремо)
insert into public.chat_members (chat_id, user_id)
select c.id, p.id from public.chats c cross join public.profiles p
where c.kind <> 'shift' and p.role = 'worker'
on conflict do nothing;
