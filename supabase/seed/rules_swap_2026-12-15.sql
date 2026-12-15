-- «Правила розкладу»: після спільного вихідного день ↔ ніч; побажання вихідних — обговорюємо й складаємо зручний графік
with r as (select id from public.chats where name = 'Правила розкладу'),
r5 as (select m.created_at from public.messages m, r where m.chat_id = r.id and m.body like 'Спільний вихідний:%')
insert into public.messages (chat_id, sender_id, kind, lang, body, translations, created_at)
select (select id from r), (select id from public.profiles where login = 'natasha'), 'info', 'uk',
$q$Зазвичай після спільного вихідного працівники міняються: хто працював удень, переходить на нічні зміни, а хто працював уночі — на денні. Так змінюється обстановка, і денних та нічних змін у всіх порівну.$q$,
jsonb_build_array(jsonb_build_object('lang', 'ta', 'text',
$q$பொதுவா எல்லாருக்கும் லீவு முடிஞ்சதும் workers மாறிக்குவாங்க: பகல்ல வேலை செஞ்சவங்க இரவு shift-க்கு போவாங்க, இரவுல வேலை செஞ்சவங்க பகல் shift-க்கு போவாங்க. இப்படி சூழ்நிலை மாறும், எல்லாருக்கும் பகல், இரவு shift சமமா இருக்கும்.$q$)),
(select created_at from r5) + interval '500 milliseconds'
where not exists (select 1 from public.messages m, r where m.chat_id = r.id and m.body like 'Зазвичай після спільного вихідного%');

update public.messages set
  body = $q$Заздалегідь обдумайте, скільки вихідних ви бажаєте на наступний місяць, і напишіть про це в Гочат. Ми це обговоримо і складемо зручний для вас графік. Але пам'ятайте: вихідні зменшують кількість відпрацьованих годин, а отже й зарплату. Тому враховуйте свої можливості, побажання і фінансові потреби.$q$,
  translations = jsonb_build_array(jsonb_build_object('lang', 'ta', 'text',
$q$அடுத்த மாசம் எத்தனை நாள் லீவு வேணும்னு முன்னாடியே யோசிச்சு GoChat-ல எழுதுங்க. நாம பேசி, உங்களுக்கு வசதியான schedule போடுவோம். ஆனா ஞாபகம் வச்சுக்கோங்க: லீவு எடுத்தா வேலை செஞ்ச மணி நேரம் குறையும், அதனால சம்பளமும் குறையும். அதனால உங்க நிலைமை, விருப்பம், பண தேவை எல்லாத்தையும் யோசிச்சு முடிவு பண்ணுங்க.$q$)),
  edited_at = now()
where chat_id = (select id from public.chats where name = 'Правила розкладу') and body like 'Скільки вихідних ви хочете%';

select row_number() over (order by created_at) as n, left(body, 60) as текст
from public.messages where chat_id = (select id from public.chats where name = 'Правила розкладу') order by created_at;
