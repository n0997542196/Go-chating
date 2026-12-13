-- Go Chating, крок 11: «Спільний чат», роль «гість» (водій, рекрутер), пароль для нових людей

-- Роль guest: бачить тільки спільний чат (водій, рекрутер)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'supervisor', 'worker', 'guest'));

-- Людині ще не задали пароль (адміністратор задасть одним разом для всіх нових)
alter table public.profiles add column if not exists needs_password boolean not null default false;

-- Аудиторія common: працівники + гості (+ адміністратори бачать усе)
alter table public.chats drop constraint if exists chats_audience_check;
alter table public.chats add constraint chats_audience_check
  check (audience in ('all', 'worker', 'supervisor', 'common'));

insert into public.chats (name, name_en, kind, admins_only_post, sort, audience)
select 'Спільний чат', 'Common chat', 'topic', false, 4, 'common'
where not exists (select 1 from public.chats where audience = 'common');

insert into public.chat_members (chat_id, user_id)
select c.id, p.id from public.chats c cross join public.profiles p
where c.audience = 'common' and p.role in ('worker', 'guest')
on conflict do nothing;
