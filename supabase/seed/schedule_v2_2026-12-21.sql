-- 21.12.2026: новий графік (третій працівник не приїхав), відмітка 20.12, зміни в програмі, правила голосу й чату завсклада

begin;

update public.app_settings set value = (jsonb_build_object('people', jsonb_build_object('N', (select id from public.profiles where login = 'naveenkumar'), 'E', (select id from public.profiles where login = 'elavarasan'))) || $q${"from": "2026-12-15", "to": "2026-12-31", "rate12": 1250, "names": {"X": "Name"}, "days": {"2026-12-15": {"n": ["N", "E"]}, "2026-12-16": {"off": "first"}, "2026-12-17": {"d": ["N"], "n": ["E"]}, "2026-12-18": {"d": ["N"], "n": ["E"]}, "2026-12-19": {"d": ["N"], "n": ["E"]}, "2026-12-20": {"d": ["N"], "n": ["E"]}, "2026-12-21": {"gone": ["X"], "f": ["N"], "n": ["E"]}, "2026-12-22": {"off": "both", "chg": true}, "2026-12-23": {"d": ["E"], "n": ["N"], "chg": true}, "2026-12-24": {"d": ["E"], "n": ["N"], "chg": true}, "2026-12-25": {"d": ["E"], "n": ["N"], "chg": true, "rnote": "cancelled"}, "2026-12-26": {"d": ["E"], "n": ["N"], "chg": true}, "2026-12-27": {"d": ["E"], "n": ["N"], "chg": true}, "2026-12-28": {"d": ["E"], "n": ["N"], "chg": true}, "2026-12-29": {"d": ["E"], "n": ["N"], "chg": true}, "2026-12-30": {"d": ["E"], "n": ["N"], "chg": true}, "2026-12-31": {"d": ["E"], "n": ["N"], "chg": true}}, "notes": {"uk": ["Третій працівник не приїхав, тому графік змінено. Змінені дні — у червоній рамці.", "З 23 грудня — тільки 12-годинні зміни, без 24h. 25 грудня — робочий день (вихідний скасовано)."], "en": ["The third worker did not come, so the schedule was changed. Changed days have a red frame.", "From 23 December: only 12-hour shifts, no 24h shifts. 25 December is a working day (day off cancelled)."], "ta": ["மூணாவது worker வரல, அதனால schedule மாத்தியிருக்கோம். மாறின நாட்கள் சிவப்பு கட்டத்துல இருக்கு.", "டிசம்பர் 23-ல இருந்து 12 மணி shift மட்டும், 24h இல்ல. டிசம்பர் 25 — வேலை நாள் (லீவு ரத்து)."]}}$q$::jsonb)::text where key = 'work_schedule';

insert into public.app_settings (key, value) values ('work_attendance', $q${"2026-12-20": {"N:d": {"st": "absent"}}}$q$)
on conflict (key) do update set value = excluded.value;

delete from public.shift_presence x
where x.user_id in ((select id from public.profiles where login = 'naveenkumar'), (select id from public.profiles where login = 'elavarasan')) and x.starts_at >= timestamptz '2026-12-22 09:00 Europe/Kyiv';
with plan(d, k, kind) as (values
  ('2026-12-23'::date, 'E', 'day'),
  ('2026-12-23'::date, 'N', 'night'),
  ('2026-12-24'::date, 'E', 'day'),
  ('2026-12-24'::date, 'N', 'night'),
  ('2026-12-25'::date, 'E', 'day'),
  ('2026-12-25'::date, 'N', 'night'),
  ('2026-12-26'::date, 'E', 'day'),
  ('2026-12-26'::date, 'N', 'night'),
  ('2026-12-27'::date, 'E', 'day'),
  ('2026-12-27'::date, 'N', 'night'),
  ('2026-12-28'::date, 'E', 'day'),
  ('2026-12-28'::date, 'N', 'night'),
  ('2026-12-29'::date, 'E', 'day'),
  ('2026-12-29'::date, 'N', 'night'),
  ('2026-12-30'::date, 'E', 'day'),
  ('2026-12-30'::date, 'N', 'night'),
  ('2026-12-31'::date, 'E', 'day'),
  ('2026-12-31'::date, 'N', 'night')
),
r as (select d, k, kind, (array['oksana','lida','lyuda'])[((d - '2026-12-14'::date) % 3) + 1] as sup_login from plan),
s as (select coalesce((select value::jsonb from public.app_settings where key = 'sup_subs'), '{}'::jsonb) as subs),
x as (select r.*, coalesce((s.subs -> (r.d::text) ->> 'sub')::uuid, sp.id) as sup,
        case r.k when 'N' then (select id from public.profiles where login = 'naveenkumar') else (select id from public.profiles where login = 'elavarasan') end as uid
      from r cross join s join public.profiles sp on sp.login = r.sup_login)
insert into public.shift_presence (chat_id, user_id, kind, starts_at, ends_at, created_by)
select c.id, x.uid, x.kind,
  case x.kind when 'night' then (x.d + time '21:00') at time zone 'Europe/Kyiv' else (x.d + time '09:00') at time zone 'Europe/Kyiv' end,
  case x.kind when 'day' then (x.d + time '21:00') at time zone 'Europe/Kyiv' else ((x.d + 1) + time '09:00') at time zone 'Europe/Kyiv' end,
  (select id from public.profiles where login = 'natasha')
from x join public.chats c on c.kind = 'shift' and c.supervisor_id = x.sup;

delete from public.messages where chat_id = (select id from public.chats where kind = 'info' and sort = 2) and (body like 'Графік складено з сьогоднішньої%' or body like 'З 21 грудня в графіку%' or body like 'Графік складено так, щоб%');

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, created_at)
values ((select id from public.chats where kind = 'info' and sort = 2), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Графік — з 15 до 31 грудня. Зарплату в таблиці пораховано до кінця місяця.$q$, jsonb_build_array(jsonb_build_object('lang','ta','text',$q$Schedule டிசம்பர் 15 முதல் 31 வரை. Table-ல சம்பளம் மாசக் கடைசி வரைக்கும் கணக்கு பண்ணியிருக்கு.$q$)), now() + interval '0 seconds');

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, created_at)
values ((select id from public.chats where kind = 'info' and sort = 2), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Третій працівник не приїхав, тому графік змінено. Змінені дні позначені червоною рамкою. Змінилася й сума до оплати — перегляньте таблицю внизу.$q$, jsonb_build_array(jsonb_build_object('lang','ta','text',$q$மூணாவது worker வரல, அதனால schedule மாத்தியிருக்கோம். மாறின நாட்கள் சிவப்பு கட்டத்துல இருக்கு. சம்பள தொகையும் மாறியிருக்கு — கீழ table-ஐ பாருங்க.$q$)), now() + interval '1 seconds');

insert into public.messages (chat_id, sender_id, kind, lang, body, translations, created_at)
values ((select id from public.chats where kind = 'info' and sort = 2), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Під таблицею — «Фактично відпрацьовано станом на сьогодні»: які зміни ви вже відпрацювали, скільки годин і скільки грошей. Якщо ви не вийшли на зміну, це теж там видно.$q$, jsonb_build_array(jsonb_build_object('lang','ta','text',$q$Table-க்கு கீழ «இன்னைக்கு வரை உண்மையா வேலை செஞ்சது» இருக்கு: நீங்க ஏற்கனவே எந்த shift வேலை செஞ்சீங்க, எத்தனை மணி நேரம், எவ்வளவு பணம். Shift-க்கு வரலன்னா அதுவும் அங்க தெரியும்.$q$)), now() + interval '2 seconds');

update public.messages set body = $q$Як говорити в мікрофон 🎤, щоб програма добре розпізнала мову:
1. Натисніть 🎤 і зачекайте секунду, поки мікрофон увімкнеться. Тільки потім говоріть.
2. Говоріть чітко і не дуже швидко.
3. Закінчили говорити — зачекайте секунду, і тільки тоді натисніть 🎤, щоб зупинити.
4. Говорить одна людина. Поруч ніхто не має розмовляти: інакше програма запише два голоси, і переклад вийде неправильний. Українець і ви говорите по черзі, кожен у свій телефон, а не одночасно.
5. Не повторюйте те саме слово тамільською і англійською. Достатньо сказати один раз.$q$,
  translations = jsonb_build_array(jsonb_build_object('lang','ta','text',$q$மைக்ல 🎤 பேசும்போது app நல்லா புரிஞ்சுக்க:
1. 🎤 அழுத்திட்டு ஒரு second wait பண்ணுங்க, mic on ஆகட்டும். அப்புறம் தான் பேசுங்க.
2. தெளிவா பேசுங்க, ரொம்ப வேகமா பேச வேண்டாம்.
3. பேசி முடிச்சதும் ஒரு second wait பண்ணுங்க, அப்புறம் தான் 🎤 அழுத்தி நிறுத்துங்க.
4. ஒருத்தர் மட்டும் பேசணும். பக்கத்துல யாரும் பேசக்கூடாது: இல்லன்னா app ரெண்டு குரலையும் எழுதிடும், மொழிபெயர்ப்பு தப்பா வரும். உக்ரைனியரும் நீங்களும் மாறி மாறி பேசுங்க, ஒவ்வொருத்தரும் அவங்க phone-ல, ஒரே நேரத்துல இல்ல.
5. ஒரே வார்த்தையை தமிழ்லயும் English-லயும் திரும்ப சொல்ல வேண்டாம். ஒரு தடவை சொன்னா போதும்.$q$), jsonb_build_object('lang','en','text',$q$How to speak into the mic 🎤 so the app understands you well:
1. Press 🎤 and wait one second until the mic turns on. Then speak.
2. Speak clearly and not too fast.
3. When you finish speaking, wait one second, and only then press 🎤 to stop.
4. Only one person speaks. Nobody near you should talk, or the app writes two voices and the translation is wrong. The Ukrainian and you speak in turns, each into your own phone, not at the same time.
5. Do not repeat the same word in Tamil and in English. Say it one time.$q$)), edited_at = now()
where chat_id = (select id from public.chats where name = 'Як користуватися програмою Гочат') and body like 'Як говорити в мікрофон%';

insert into public.messages (chat_id, sender_id, kind, lang, body, translations)
select (select id from public.chats where name = 'Як користуватися програмою Гочат'), (select id from public.profiles where login = 'natasha'), 'info', 'uk', $q$Чат із завскладом — тільки для питань про роботу під час вашої зміни. Інші питання пишіть так: поломка — у «Поломки», здоров'я — у «Здоров'я», усе інше — у «Спільний чат».$q$, jsonb_build_array(jsonb_build_object('lang','ta','text',$q$Supervisor chat — உங்க shift நேரத்துல வேலை சம்பந்தமான கேள்விகளுக்கு மட்டும். மத்தது இப்படி எழுதுங்க: ஏதாவது பழுது — «பழுது / Breakdowns»-ல, உடல்நலம் — «உடல்நலம் / Health»-ல, மத்த எல்லாமே — «எல்லாருக்கும் Chat»-ல.$q$), jsonb_build_object('lang','en','text',$q$The supervisor chat is only for work questions during your shift. Other things: a breakdown — in «Breakdowns», health — in «Health», everything else — in the common chat.$q$))
where not exists (select 1 from public.messages where chat_id = (select id from public.chats where name = 'Як користуватися програмою Гочат') and body like 'Чат із завскладом — тільки%');

commit;

select (select count(*) from public.shift_presence x join public.profiles p on p.id = x.user_id where p.login in ('naveenkumar','elavarasan') and x.starts_at >= now()) as future_shifts,
 (select value from public.app_settings where key = 'work_attendance') as att,
 (select count(*) from public.messages where chat_id = (select id from public.chats where kind = 'info' and sort = 2)) as sched_msgs,
 (select count(*) from public.messages where chat_id = (select id from public.chats where name = 'Як користуватися програмою Гочат')) as howto;
