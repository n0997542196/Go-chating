-- Ім'я за паспортом: Elavarasan (Narayanan — прізвище). Логін для входу не змінюється.
update public.profiles set display_name = 'Elavarasan', name_en = 'Elavarasan', name_uk = 'Елаварасан'
where display_name = 'Narayanan' and role = 'worker';
select display_name, name_uk, name_en, login from public.profiles where role = 'worker' and not coalesce(is_test, false);
