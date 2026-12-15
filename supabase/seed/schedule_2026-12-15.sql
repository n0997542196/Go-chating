-- 15.12.2026 (вечір): графік змін, «Правила розкладу», перебудова «Розкладу», зміни хлопців за графіком

begin;

insert into public.app_settings (key, value)
select 'work_schedule', (jsonb_build_object('people', jsonb_build_object(
    'N', (select id from public.profiles where login = 'naveenkumar'),
    'E', (select id from public.profiles where login in ('narayanan','elavarasan') limit 1))) || $q${"from": "2026-12-15", "to": "2026-12-31", "rate12": 1250, "names": {"X": "Name"}, "days": {"2026-12-15": {"n": ["N", "E"]}, "2026-12-16": {"off": "first"}, "2026-12-17": {"d": ["N"], "n": ["E"]}, "2026-12-18": {"d": ["N"], "n": ["E"]}, "2026-12-19": {"d": ["N"], "n": ["E"]}, "2026-12-20": {"d": ["N"], "n": ["E"]}, "2026-12-21": {"d": ["X"], "n": ["E"], "f": ["N"]}, "2026-12-22": {"d": ["X"], "n": ["E"], "r": ["N"]}, "2026-12-23": {"d": ["N"], "n": ["E"], "f": ["X"]}, "2026-12-24": {"d": ["N"], "n": ["E"], "r": ["X"]}, "2026-12-25": {"off": "common"}, "2026-12-26": {"d": ["X"], "n": ["N"], "f": ["E"]}, "2026-12-27": {"d": ["X"], "n": ["N"], "r": ["E"]}, "2026-12-28": {"d": ["E"], "n": ["N"], "f": ["X"]}, "2026-12-29": {"d": ["E"], "n": ["N"], "r": ["X"]}, "2026-12-30": {"d": ["X"], "n": ["N"], "f": ["E"]}, "2026-12-31": {"d": ["X"], "n": ["N"], "r": ["E"]}}, "notes": {"uk": ["Name — новий працівник, починає з 21 грудня."], "en": ["Name = new worker, starts on 21 December."], "ta": ["Name = புது worker, டிசம்பர் 21-ல இருந்து வேலை ஆரம்பிப்பாரு."]}}$q$::jsonb)::text
on conflict (key) do update set value = excluded.value;

insert into public.chats (name, name_en, kind, admins_only_post, sort, audience)
select 'Правила розкладу', 'Schedule rules', 'info', true, 3, 'all'
where not exists (select 1 from public.chats where name = 'Правила розкладу');

insert into public.chat_members (chat_id, user_id)
select (select id from public.chats where name = 'Правила розкладу'), m.user_id
from public.chat_members m where m.chat_id = (select id from public.chats where kind = 'info' and sort = 2)
on conflict do nothing;

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, created_at)
select (select id from public.chats where name = 'Правила розкладу'), sender_id, kind, lang, body, translations, now()
from public.messages where id::text like '476f24d0%';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Графік складаємо по датах. Кожна зміна — це доба: починається о 9:00 ранку і закінчується наступного ранку о 9:00.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$Schedule தேதி வாரியா போடுறோம். ஒவ்வொரு shift-உம் ஒரு முழு நாள்: காலை 9:00-க்கு ஆரம்பிச்சு, அடுத்த நாள் காலை 9:00-க்கு முடியும்.$q$)), jsonb_build_object('url','guide/shift_rules.png','w',1000,'h',500,'pinned',true), now() + interval '1 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Зміни бувають двох видів. 24 години — один працівник працює всю добу сам. 12 годин — працюють двоє: денна зміна 9:00–21:00 і нічна 21:00–9:00. Якщо є денна зміна, обов'язково є й нічна: пів доби без працівника бути не може.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$Shift ரெண்டு வகை. 24 மணி நேரம் — ஒருத்தர் மட்டும் முழு நாளும் வேலை செய்வாரு. 12 மணி நேரம் — ரெண்டு பேர்: பகல் shift 9:00–21:00, இரவு shift 21:00–9:00. பகல் shift இருந்தா, கண்டிப்பா இரவு shift-உம் இருக்கும்: அரை நாள் யாருமே இல்லாம இருக்க முடியாது.$q$)), null, now() + interval '2 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Після 24-годинної зміни — 24 години відпочинку.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$24 மணி நேர shift-க்கு அப்புறம் 24 மணி நேரம் ஓய்வு.$q$)), null, now() + interval '3 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Спільний вихідний: зазвичай 2 дні на місяць, коли відпочивають усі працівники.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$எல்லாருக்கும் லீவு: பொதுவா மாசத்துக்கு 2 நாள், அன்னைக்கு எல்லா workers-உம் ஓய்வு எடுப்பாங்க.$q$)), null, now() + interval '4 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Скільки вихідних ви хочете на наступний місяць, обговорюємо і виставляємо заздалегідь, за місяць. Напишіть свої побажання в Гочат. Але пам'ятайте: вихідні зменшують кількість відпрацьованих годин, а отже й зарплату. Тому враховуйте свої можливості, побажання і фінансові потреби.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$அடுத்த மாசம் எத்தனை நாள் லீவு வேணும்னு ஒரு மாசம் முன்னாடியே பேசி schedule-ல போடுவோம். உங்க விருப்பத்தை GoChat-ல எழுதுங்க. ஆனா ஞாபகம் வச்சுக்கோங்க: லீவு எடுத்தா வேலை செஞ்ச மணி நேரம் குறையும், அதனால சம்பளமும் குறையும். அதனால உங்க நிலைமை, விருப்பம், பண தேவை எல்லாத்தையும் யோசிச்சு முடிவு பண்ணுங்க.$q$)), null, now() + interval '5 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Додаткова робота теж оплачується: якщо ви виходили понад графік, когось заміняли чи підміняли або працювали додаткову годину. Ви щоразу відмічаєтесь у зчитувачі на прохідній, тому всі години, коли ви були на роботі, будуть пораховані й оплачені.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$கூடுதல் வேலைக்கும் சம்பளம் உண்டு: schedule-க்கு மேல வேலைக்கு வந்தீங்கன்னா, யாருக்காவது பதிலா வேலை செஞ்சீங்கன்னா, இல்ல ஒரு மணி நேரம் கூடுதலா வேலை செஞ்சீங்கன்னா. ஒவ்வொரு தடவையும் checkpost-ல reader-ல பதிவு பண்றீங்க, அதனால நீங்க வேலைல இருந்த எல்லா மணி நேரமும் கணக்குல வந்து சம்பளம் கிடைக்கும்.$q$)), null, now() + interval '6 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$⚠️ Попередження. Якщо під час своєї зміни ви йдете з робочого місця більше ніж на 30 хвилин без дозволу завсклада (супервайзера) і без відмітки на прохідній, це догана. Це погана ознака: так виглядає, ніби ви ховаєтесь від роботи під час робочого графіка. Це шкодить нашим стосункам і довірі.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$⚠️ எச்சரிக்கை. உங்க shift நேரத்துல supervisor அனுமதி இல்லாம, checkpost-ல பதிவு பண்ணாம 30 நிமிஷத்துக்கு மேல வேலை இடத்தை விட்டு போனா, அதுக்கு கண்டனம் (warning) கொடுப்போம். இது நல்ல அடையாளம் இல்ல: வேலை நேரத்துல வேலையில இருந்து ஒளிஞ்சுக்கிற மாதிரி தெரியும். இது நம்ம உறவையும் நம்பிக்கையையும் கெடுக்கும்.$q$)), null, now() + interval '7 seconds';

update public.messages set chat_id = (select id from public.chats where name = 'Правила розкладу'), created_at = now() + interval '8 seconds' where id::text like '6c7cc327%';

update public.messages set chat_id = (select id from public.chats where name = 'Правила розкладу'), created_at = now() + interval '9 seconds' where id::text like '41d1fec8%';

update public.messages set chat_id = (select id from public.chats where name = 'Правила розкладу'), created_at = now() + interval '10 seconds' where id::text like '86f972cd%';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where name = 'Правила розкладу'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Як читати графік у розділі «Розклад»: зліва дата, далі ДЕНЬ (9:00–21:00), НІЧ (21:00–9:00) і ВІДПОЧИНОК. Червона позначка «24h» — зміна на всю добу, вона показана і в ДЕНЬ, і в НІЧ. Зелений рядок — вихідний. Сьогоднішній день у синій рамці, дні, що минули, бліді. Унизу — години й оплата за місяць.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$«Розклад» பகுதியில schedule-ஐ எப்படி படிக்கிறது: இடது பக்கம் தேதி, அப்புறம் பகல் (9:00–21:00), இரவு (21:00–9:00), ஓய்வு. சிவப்பு «24h» — முழு நாள் shift, பகல், இரவு ரெண்டுலயும் காட்டியிருக்கு. பச்சை வரி — லீவு. இன்னைக்கு நாள் நீல கட்டத்துல இருக்கும், முடிஞ்ச நாட்கள் மங்கலா தெரியும். கீழ — இந்த மாசம் மணி நேரமும் சம்பளமும்.$q$)), null, now() + interval '11 seconds';

delete from public.messages where id::text like any (array['d5abe090%','580d4174%','521ee191%','52ccdbdc%']);

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where kind = 'info' and sort = 2), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Графік складено з сьогоднішньої зміни (15 грудня) до кінця місяця. Зарплату в таблиці теж пораховано до кінця місяця.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$இந்த schedule இன்னைக்கு shift-ல (டிசம்பர் 15) இருந்து மாசக் கடைசி வரைக்கும் போட்டிருக்கு. Table-ல இருக்கற சம்பளமும் மாசக் கடைசி வரைக்கும் கணக்கு பண்ணியிருக்கு.$q$)), null, now() + interval '12 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where kind = 'info' and sort = 2), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$З 21 грудня в графіку є «Name» — це третій працівник, який ще не доїхав. З понеділка, 21 грудня, він уже в графіку і в розрахунку.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$டிசம்பர் 21-ல இருந்து schedule-ல «Name» இருக்கும் — அது இன்னும் வந்து சேராத மூணாவது worker. திங்கக்கிழமை, டிசம்பர் 21-ல இருந்து அவரும் schedule-லயும் கணக்குலயும் இருக்காரு.$q$)), null, now() + interval '13 seconds';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, photo, created_at)
select (select id from public.chats where kind = 'info' and sort = 2), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Графік складено так, щоб у всіх було майже однаково годин і нічних змін і нікому не було образливо. Коли графік буде на цілий місяць, у всіх буде однаково годин і нічних змін.$q$,
  jsonb_build_array(jsonb_build_object('lang','ta','text',$q$எல்லாருக்கும் கிட்டத்தட்ட ஒரே அளவு மணி நேரமும் night shift-உம் வர மாதிரி schedule போட்டிருக்கோம், யாருக்கும் வருத்தம் இருக்கக்கூடாதுன்னு. முழு மாசத்துக்கும் schedule போடும்போது, எல்லாருக்கும் ஒரே அளவு மணி நேரமும் night shift-உம் இருக்கும்.$q$)), null, now() + interval '14 seconds';

delete from public.shift_presence x using public.profiles p
where p.id = x.user_id and p.login in ('naveenkumar','narayanan','elavarasan') and x.starts_at >= timestamptz '2026-12-16 09:00 Europe/Kyiv';
with plan(d, k, kind) as (values
  ('2026-12-17'::date, 'N', 'day'),
  ('2026-12-17'::date, 'E', 'night'),
  ('2026-12-18'::date, 'N', 'day'),
  ('2026-12-18'::date, 'E', 'night'),
  ('2026-12-19'::date, 'N', 'day'),
  ('2026-12-19'::date, 'E', 'night'),
  ('2026-12-20'::date, 'N', 'day'),
  ('2026-12-20'::date, 'E', 'night'),
  ('2026-12-21'::date, 'E', 'night'),
  ('2026-12-21'::date, 'N', 'full'),
  ('2026-12-22'::date, 'E', 'night'),
  ('2026-12-23'::date, 'N', 'day'),
  ('2026-12-23'::date, 'E', 'night'),
  ('2026-12-24'::date, 'N', 'day'),
  ('2026-12-24'::date, 'E', 'night'),
  ('2026-12-26'::date, 'N', 'night'),
  ('2026-12-26'::date, 'E', 'full'),
  ('2026-12-27'::date, 'N', 'night'),
  ('2026-12-28'::date, 'E', 'day'),
  ('2026-12-28'::date, 'N', 'night'),
  ('2026-12-29'::date, 'E', 'day'),
  ('2026-12-29'::date, 'N', 'night'),
  ('2026-12-30'::date, 'N', 'night'),
  ('2026-12-30'::date, 'E', 'full'),
  ('2026-12-31'::date, 'N', 'night')
),
r as (select d, k, kind, (array['oksana','lida','lyuda'])[((d - '2026-12-14'::date) % 3) + 1] as sup_login from plan),
s as (select coalesce((select value::jsonb from public.app_settings where key = 'sup_subs'), '{}'::jsonb) as subs),
x as (
  select r.*, coalesce((s.subs -> (r.d::text) ->> 'sub')::uuid, sp.id) as sup,
         case r.k when 'N' then (select id from public.profiles where login = 'naveenkumar')
                  else (select id from public.profiles where login in ('narayanan','elavarasan') limit 1) end as uid
  from r cross join s join public.profiles sp on sp.login = r.sup_login
)
insert into public.shift_presence (chat_id, user_id, kind, starts_at, ends_at, created_by)
select c.id, x.uid, x.kind,
  case x.kind when 'night' then (x.d + time '21:00') at time zone 'Europe/Kyiv' else (x.d + time '09:00') at time zone 'Europe/Kyiv' end,
  case x.kind when 'day' then (x.d + time '21:00') at time zone 'Europe/Kyiv' else ((x.d + 1) + time '09:00') at time zone 'Europe/Kyiv' end,
  (select id from public.profiles where login = 'natasha')
from x join public.chats c on c.kind = 'shift' and c.supervisor_id = x.sup;

commit;

select (select count(*) from public.messages where chat_id = (select id from public.chats where name = 'Правила розкладу')) as rules,
       (select count(*) from public.messages where chat_id = (select id from public.chats where kind = 'info' and sort = 2)) as schedule_msgs,
       (select count(*) from public.shift_presence x join public.profiles p on p.id = x.user_id where p.login in ('naveenkumar','narayanan','elavarasan') and x.starts_at >= now()) as future_shifts,
       (select length(value) from public.app_settings where key = 'work_schedule') as sched_len;
