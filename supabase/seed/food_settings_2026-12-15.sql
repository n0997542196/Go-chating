-- «Їжа»: продукти тільки купують самі (без замовлення з доставкою)
update public.messages set body = 'Їжу ви купуєте самі, за свої гроші.',
  translations = '[{"lang":"ta","text":"சாப்பாட்டு பொருட்களை நீங்களே, உங்க பணத்துல வாங்குவீங்க.","back":"Їжу ви купуєте самі, за свої гроші."}]'::jsonb
where id = '66ca1358-1204-4534-9175-ac9153550caa';

update public.messages set
  body = replace(body, 'Варіант 2. Самі ходите в магазин. ', ''),
  translations = replace(translations::text, 'வழி 2. நீங்களே கடைக்கு போறது. ', '')::jsonb
where id = '43b5251a-84d6-4908-bcf4-b5dd8c7cdaff';
update public.messages set translations = replace(translations::text, 'Варіант 2. Самі ходите в магазин. ', '')::jsonb
where id = '43b5251a-84d6-4908-bcf4-b5dd8c7cdaff';

delete from public.messages where id in ('bc85ff1c-8d1c-4a8d-852f-f5706e0d92f0', '4445a999-0000-0000-0000-000000000000');
delete from public.messages m using public.chats c
where c.id = m.chat_id and c.name = 'Їжа' and m.body = 'Напишіть у «Спільний чат», який варіант вам зручніший.';

-- «Як користуватися програмою Гочат»: налаштування ⚙️
insert into public.messages (chat_id, sender_id, kind, lang, body, translations)
select c.id, p.id, 'info', 'uk',
'⚙️ Налаштування — кнопка вгорі на головній сторінці.
🔔 Сповіщення: «Усі», «Тільки важливі» (згадки на ім''я й тривоги) або «Вимкнено». Можна поставити тихі години щодня або паузу на 1 год, 8 год чи до ранку.
Aa — розмір тексту: одразу видно, як буде на вашому екрані.
Щоб вимкнути сповіщення тільки одного чату, натисніть 🔔 угорі в цьому чаті.',
jsonb_build_array(
  jsonb_build_object('lang', 'ta', 'text',
'⚙️ Settings — முதல் பக்கத்துல மேல இருக்கற button.
🔔 Notification: «எல்லாம்», «முக்கியமானது மட்டும்» (உங்க பேர் சொன்னா, alarm) இல்ல «Off». தினமும் அமைதி நேரம் வைக்கலாம், இல்ல 1 மணி நேரம், 8 மணி நேரம், காலை வரை நிறுத்தலாம்.
Aa — எழுத்து அளவு: உங்க screen-ல எப்படி தெரியும்னு உடனே பாக்கலாம்.
ஒரு chat-ஓட notification மட்டும் off பண்ண, அந்த chat-ல மேல 🔔 அழுத்துங்க.'),
  jsonb_build_object('lang', 'en', 'text',
'⚙️ Settings — the button at the top of the main page.
🔔 Notifications: «All», «Only important» (your name and alarms) or «Off». You can set quiet hours every day, or pause for 1 hour, 8 hours or until morning.
Aa — text size: you see at once how it looks on your screen.
To turn off notifications of only one chat, press 🔔 at the top of that chat.')
)
from public.chats c, public.profiles p
where c.name = 'Як користуватися програмою Гочат' and p.login = 'natasha'
  and not exists (select 1 from public.messages x where x.chat_id = c.id and x.body like '⚙️ Налаштування%');

select c.name, left(m.body, 70) as текст from public.messages m join public.chats c on c.id = m.chat_id
where c.name in ('Їжа') order by m.created_at limit 6;
