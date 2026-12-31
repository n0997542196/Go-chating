-- 31.12.2026: графік на січень 2027 (троє: Naveenkumar, Elavarasan, Jawed), грудень — в архів «минулий місяць»

begin;

-- грудень → «минулий місяць» (з «Фактично відпрацьовано» за грудень)
insert into public.app_settings (key, value)
select 'work_schedule_prev', (value::jsonb || jsonb_build_object('title', $q${"uk": "Грудень 2026 (минулий місяць)", "en": "December 2026 (last month)", "ta": "டிசம்பர் 2026 (போன மாசம்)", "hi": "दिसंबर 2026 (पिछला महीना)"}$q$::jsonb))::text
from public.app_settings where key = 'work_schedule' and value::jsonb->>'from' = '2026-12-15'
on conflict (key) do update set value = excluded.value;

update public.app_settings set value = (jsonb_build_object('people', jsonb_build_object(
    'N', (select id from public.profiles where login = 'naveenkumar'),
    'E', (select id from public.profiles where login = 'elavarasan'),
    'J', (select id from public.profiles where login = 'jawed'))) || $q${"from": "2027-01-01", "to": "2027-01-31", "rate12": 1250, "days": {"2027-01-01": {"off": "common"}, "2027-01-11": {"off": "common", "onote": {"uk": "Податкова в Рівному (документи)", "en": "Tax office in Rivne (documents)", "ta": "Rivne-ல Tax office (ஆவணங்கள்)", "hi": "Rivne में टैक्स ऑफ़िस (डॉक्यूमेंट)"}}, "2027-01-21": {"off": "common"}, "2027-01-02": {"d": ["E"], "n": ["J"], "f": ["N"]}, "2027-01-03": {"d": ["E"], "n": ["J"], "r": ["N"]}, "2027-01-04": {"d": ["N"], "n": ["J"], "f": ["E"]}, "2027-01-05": {"d": ["N"], "n": ["J"], "r": ["E"]}, "2027-01-06": {"d": ["E"], "n": ["J"], "f": ["N"]}, "2027-01-07": {"d": ["E"], "n": ["J"], "r": ["N"]}, "2027-01-08": {"d": ["N"], "n": ["J"], "f": ["E"]}, "2027-01-09": {"d": ["N"], "n": ["J"], "r": ["E"]}, "2027-01-10": {"d": ["E"], "n": ["J"], "f": ["N"]}, "2027-01-12": {"d": ["J"], "n": ["N"], "f": ["E"]}, "2027-01-13": {"d": ["J"], "n": ["N"], "r": ["E"]}, "2027-01-14": {"d": ["E"], "n": ["N"], "f": ["J"]}, "2027-01-15": {"d": ["E"], "n": ["N"], "r": ["J"]}, "2027-01-16": {"d": ["J"], "n": ["N"], "f": ["E"]}, "2027-01-17": {"d": ["J"], "n": ["N"], "r": ["E"]}, "2027-01-18": {"d": ["E"], "n": ["N"], "f": ["J"]}, "2027-01-19": {"d": ["E"], "n": ["N"], "r": ["J"]}, "2027-01-20": {"d": ["J"], "n": ["N"], "f": ["E"]}, "2027-01-22": {"d": ["N"], "n": ["E"], "f": ["J"]}, "2027-01-23": {"d": ["N"], "n": ["E"], "r": ["J"]}, "2027-01-24": {"d": ["J"], "n": ["E"], "f": ["N"]}, "2027-01-25": {"d": ["J"], "n": ["E"], "r": ["N"]}, "2027-01-26": {"d": ["N"], "n": ["E"], "f": ["J"]}, "2027-01-27": {"d": ["N"], "n": ["E"], "r": ["J"]}, "2027-01-28": {"d": ["J"], "n": ["E"], "f": ["N"]}, "2027-01-29": {"d": ["J"], "n": ["E"], "r": ["N"]}, "2027-01-30": {"d": ["N"], "n": ["E"], "f": ["J"]}, "2027-01-31": {"d": ["N"], "n": ["E"], "r": ["J"]}}, "notes": {"uk": ["З 2 січня працюють троє: Naveenkumar, Elavarasan і Jawed. Зміни по 24 години й по 12 годин поділені порівну між усіма — так у кожного виходить найбільше годин, а значить і грошей.", "Спільні вихідні: 1, 11 і 21 січня. 11 січня — податкова в Рівному (документи). Після кожного спільного вихідного день і ніч міняються."], "en": ["From 2 January three people work: Naveenkumar, Elavarasan and Jawed. The 24-hour and 12-hour shifts are shared equally — this way everyone gets the most hours, so the most money.", "Common days off: 1, 11 and 21 January. 11 January — tax office in Rivne (documents). After each common day off, day and night change."], "ta": ["ஜனவரி 2-ல இருந்து மூணு பேர் வேலை செய்றாங்க: Naveenkumar, Elavarasan, Jawed. 24 மணி, 12 மணி shift-ஐ எல்லாருக்கும் சமமா பிரிச்சிருக்கோம் — இப்படி தான் எல்லாருக்கும் அதிக மணி நேரம், அதனால அதிக பணம் கிடைக்கும்.", "எல்லாருக்கும் லீவு: ஜனவரி 1, 11, 21. ஜனவரி 11 — Rivne-ல Tax office (ஆவணங்கள்). ஒவ்வொரு பொது லீவுக்கு அப்புறம் பகல், ராத்திரி மாறும்."], "hi": ["2 जनवरी से तीन लोग काम करेंगे: Naveenkumar, Elavarasan और Jawed। 24 घंटे और 12 घंटे की शिफ्ट सबमें बराबर बाँटी गई हैं — ऐसे हर किसी को सबसे ज़्यादा घंटे, यानी सबसे ज़्यादा पैसे मिलते हैं।", "सबकी छुट्टी: 1, 11 और 21 जनवरी। 11 जनवरी — Rivne में टैक्स ऑफ़िस (डॉक्यूमेंट)। हर साझा छुट्टी के बाद दिन और रात की शिफ्ट बदल जाती है।"]}}$q$::jsonb)::text
where key = 'work_schedule';

-- присутність (🟢, «Моя зміна», сповіщення): у чаті завсклада, який чергує в цю добу
delete from public.shift_presence
where user_id in (select id from public.profiles where login in ('naveenkumar','elavarasan','jawed'))
  and starts_at >= ('2027-01-01 09:00'::timestamp at time zone 'Europe/Kyiv');

with plan(d, k, kind) as (values
  ('2027-01-02'::date, 'E', 'day'),
  ('2027-01-02'::date, 'J', 'night'),
  ('2027-01-02'::date, 'N', 'full'),
  ('2027-01-03'::date, 'E', 'day'),
  ('2027-01-03'::date, 'J', 'night'),
  ('2027-01-04'::date, 'N', 'day'),
  ('2027-01-04'::date, 'J', 'night'),
  ('2027-01-04'::date, 'E', 'full'),
  ('2027-01-05'::date, 'N', 'day'),
  ('2027-01-05'::date, 'J', 'night'),
  ('2027-01-06'::date, 'E', 'day'),
  ('2027-01-06'::date, 'J', 'night'),
  ('2027-01-06'::date, 'N', 'full'),
  ('2027-01-07'::date, 'E', 'day'),
  ('2027-01-07'::date, 'J', 'night'),
  ('2027-01-08'::date, 'N', 'day'),
  ('2027-01-08'::date, 'J', 'night'),
  ('2027-01-08'::date, 'E', 'full'),
  ('2027-01-09'::date, 'N', 'day'),
  ('2027-01-09'::date, 'J', 'night'),
  ('2027-01-10'::date, 'E', 'day'),
  ('2027-01-10'::date, 'J', 'night'),
  ('2027-01-10'::date, 'N', 'full'),
  ('2027-01-12'::date, 'J', 'day'),
  ('2027-01-12'::date, 'N', 'night'),
  ('2027-01-12'::date, 'E', 'full'),
  ('2027-01-13'::date, 'J', 'day'),
  ('2027-01-13'::date, 'N', 'night'),
  ('2027-01-14'::date, 'E', 'day'),
  ('2027-01-14'::date, 'N', 'night'),
  ('2027-01-14'::date, 'J', 'full'),
  ('2027-01-15'::date, 'E', 'day'),
  ('2027-01-15'::date, 'N', 'night'),
  ('2027-01-16'::date, 'J', 'day'),
  ('2027-01-16'::date, 'N', 'night'),
  ('2027-01-16'::date, 'E', 'full'),
  ('2027-01-17'::date, 'J', 'day'),
  ('2027-01-17'::date, 'N', 'night'),
  ('2027-01-18'::date, 'E', 'day'),
  ('2027-01-18'::date, 'N', 'night'),
  ('2027-01-18'::date, 'J', 'full'),
  ('2027-01-19'::date, 'E', 'day'),
  ('2027-01-19'::date, 'N', 'night'),
  ('2027-01-20'::date, 'J', 'day'),
  ('2027-01-20'::date, 'N', 'night'),
  ('2027-01-20'::date, 'E', 'full'),
  ('2027-01-22'::date, 'N', 'day'),
  ('2027-01-22'::date, 'E', 'night'),
  ('2027-01-22'::date, 'J', 'full'),
  ('2027-01-23'::date, 'N', 'day'),
  ('2027-01-23'::date, 'E', 'night'),
  ('2027-01-24'::date, 'J', 'day'),
  ('2027-01-24'::date, 'E', 'night'),
  ('2027-01-24'::date, 'N', 'full'),
  ('2027-01-25'::date, 'J', 'day'),
  ('2027-01-25'::date, 'E', 'night'),
  ('2027-01-26'::date, 'N', 'day'),
  ('2027-01-26'::date, 'E', 'night'),
  ('2027-01-26'::date, 'J', 'full'),
  ('2027-01-27'::date, 'N', 'day'),
  ('2027-01-27'::date, 'E', 'night'),
  ('2027-01-28'::date, 'J', 'day'),
  ('2027-01-28'::date, 'E', 'night'),
  ('2027-01-28'::date, 'N', 'full'),
  ('2027-01-29'::date, 'J', 'day'),
  ('2027-01-29'::date, 'E', 'night'),
  ('2027-01-30'::date, 'N', 'day'),
  ('2027-01-30'::date, 'E', 'night'),
  ('2027-01-30'::date, 'J', 'full'),
  ('2027-01-31'::date, 'N', 'day'),
  ('2027-01-31'::date, 'E', 'night')
),
ro as (select value::jsonb as v from public.app_settings where key = 'sup_roster'),
r as (select p.d, p.k, p.kind,
        (ro.v->'order'->>(((p.d - (ro.v->>'start')::date) % jsonb_array_length(ro.v->'order'))::int)) as sup_login
      from plan p cross join ro),
s as (select coalesce((select value::jsonb from public.app_settings where key = 'sup_subs'), '{}'::jsonb) as subs),
x as (select r.*, coalesce((s.subs -> (r.d::text) ->> 'sub')::uuid, sp.id) as sup,
        (select id from public.profiles where login = case r.k when 'N' then 'naveenkumar' when 'E' then 'elavarasan' else 'jawed' end) as uid
      from r cross join s join public.profiles sp on sp.login = r.sup_login)
insert into public.shift_presence (chat_id, user_id, kind, starts_at, ends_at, created_by)
select c.id, x.uid, x.kind,
  case x.kind when 'night' then (x.d + time '21:00') at time zone 'Europe/Kyiv' else (x.d + time '09:00') at time zone 'Europe/Kyiv' end,
  case x.kind when 'day' then (x.d + time '21:00') at time zone 'Europe/Kyiv' else ((x.d + 1) + time '09:00') at time zone 'Europe/Kyiv' end,
  (select id from public.profiles where login = 'natasha')
from x join public.chats c on c.kind = 'shift' and c.supervisor_id = x.sup;

commit;

select (select value::jsonb->>'from' from public.app_settings where key='work_schedule') as cur_from,
  (select value::jsonb->>'from' from public.app_settings where key='work_schedule_prev') as prev_from,
  (select count(*) from public.shift_presence where starts_at >= '2027-01-01') as jan_presence,
  (select string_agg(p.login || ' ' || n, ', ') from (select user_id, count(*) n from public.shift_presence where starts_at >= '2027-01-01' group by user_id) z join public.profiles p on p.id = z.user_id) as per_person;
