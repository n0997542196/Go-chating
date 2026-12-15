-- 016: водій і рекрутер — окремий чат з працівниками; спільного чату вони не бачать.
-- Адміністрація читає ці чати (без сповіщень).
alter table public.chats drop constraint if exists chats_audience_check;
alter table public.chats add constraint chats_audience_check
  check (audience in ('all', 'worker', 'supervisor', 'common', 'guest'));
alter table public.chats add column if not exists guest_id uuid references public.profiles(id) on delete cascade;

insert into public.chats (name, name_en, kind, admins_only_post, sort, audience, guest_id)
select 'Чат з водієм', 'Chat with the driver', 'topic', false, 30, 'guest', p.id
from public.profiles p where p.login = 'driver'
  and not exists (select 1 from public.chats c where c.guest_id = p.id);

insert into public.chats (name, name_en, kind, admins_only_post, sort, audience, guest_id)
select 'Чат з Олександром (рекрутер)', 'Chat with Oleksandr (recruiter)', 'topic', false, 31, 'guest', p.id
from public.profiles p where p.login = 'oleksandr'
  and not exists (select 1 from public.chats c where c.guest_id = p.id);

-- учасники: сам гість і всі працівники
insert into public.chat_members (chat_id, user_id)
select c.id, c.guest_id from public.chats c where c.audience = 'guest'
on conflict do nothing;
insert into public.chat_members (chat_id, user_id)
select c.id, w.id from public.chats c cross join public.profiles w
where c.audience = 'guest' and w.role = 'worker'
on conflict do nothing;

-- гостей прибрати зі спільного чату
delete from public.chat_members cm using public.chats c, public.profiles p
where c.id = cm.chat_id and p.id = cm.user_id and c.audience = 'common' and p.role = 'guest';

select c.name, (select string_agg(p.display_name, ', ' order by p.display_name) from public.chat_members m join public.profiles p on p.id = m.user_id where m.chat_id = c.id) as учасники
from public.chats c where c.audience in ('guest', 'common') order by c.sort;
