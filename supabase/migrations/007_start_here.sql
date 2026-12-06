-- Go Chating, крок 7: «Почніть тут» — «Як користуватися» і «Розклад» закріплені вгорі,
-- доки людина не прочитала інструкцію й не увімкнула сповіщення (+ ще тиждень).

alter table public.profiles add column if not exists onboarded_at timestamptz;

-- Людина сама позначає себе «ознайомлений» (тільки свій рядок і тільки це поле)
create or replace function public.mark_onboarded() returns void
language sql security definer set search_path = public as $$
  update profiles set onboarded_at = coalesce(onboarded_at, now()) where id = auth.uid();
$$;
grant execute on function public.mark_onboarded() to authenticated;

update public.chats set sort = 1 where name = 'Як користуватися';
insert into public.chats (name, name_en, kind, admins_only_post, sort)
select 'Розклад', 'Schedule', 'info', true, 2
where not exists (select 1 from public.chats where name = 'Розклад');

insert into public.chat_members (chat_id, user_id)
select c.id, p.id from public.chats c cross join public.profiles p
where c.name = 'Розклад' and p.role in ('worker', 'supervisor')
on conflict do nothing;
insert into public.chat_members (chat_id, user_id)
select c.id, p.id from public.chats c cross join public.profiles p
where c.name = 'Як користуватися' and p.role = 'supervisor'
on conflict do nothing;
