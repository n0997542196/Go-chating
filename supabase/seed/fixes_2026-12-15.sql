-- 15.12.2026: виправлення суми в «Зарплата» і правило «як говорити в мікрофон»

-- 1) 43850 → 43 580 (як і «Разом 43 580 грн» вище)
update public.messages m
set body = replace(body, '43850 грн', '43 580 грн'),
    translations = replace(translations::text, '43850 грн', '43 580 hryvnia')::jsonb
from public.chats c
where c.id = m.chat_id and c.name = 'Зарплата' and m.body like '%43850%';

-- 2) Правило в «Як користуватися програмою Гочат»
insert into public.messages (chat_id, sender_id, kind, lang, body, translations)
select c.id, p.id, 'info', 'uk',
'Як говорити в мікрофон 🎤, щоб програма добре розпізнала мову:
1. Натисніть 🎤 і зачекайте секунду, поки мікрофон увімкнеться. Тільки потім говоріть: якщо почати одразу, програма може не почути перше слово.
2. Говоріть чітко і не дуже швидко.
3. Не повторюйте те саме слово тамільською і англійською. Достатньо сказати один раз.',
jsonb_build_array(
  jsonb_build_object('lang', 'ta', 'text',
'மைக்ல 🎤 பேசும்போது app நல்லா புரிஞ்சுக்க:
1. 🎤 அழுத்திட்டு ஒரு second wait பண்ணுங்க, mic on ஆகட்டும். அப்புறம் தான் பேசுங்க: உடனே பேச ஆரம்பிச்சா, முதல் வார்த்தை app-க்கு கேட்காம போகலாம்.
2. தெளிவா பேசுங்க, ரொம்ப வேகமா பேச வேண்டாம்.
3. ஒரே வார்த்தையை தமிழ்லயும் English-லயும் திரும்ப சொல்ல வேண்டாம். ஒரு தடவை சொன்னா போதும்.'),
  jsonb_build_object('lang', 'en', 'text',
'How to speak into the mic 🎤 so the app understands you well:
1. Press 🎤 and wait one second until the mic turns on. Then speak: if you start at once, the app can miss the first word.
2. Speak clearly and not too fast.
3. Do not repeat the same word in Tamil and in English. Say it one time.')
)
from public.chats c, public.profiles p
where c.name = 'Як користуватися програмою Гочат' and p.login = 'natasha'
  and not exists (select 1 from public.messages x where x.chat_id = c.id and x.body like 'Як говорити в мікрофон%');

select (select count(*) from public.messages where body like '%43850%') as old_sum_left,
       (select count(*) from public.messages where body like 'Як говорити в мікрофон%') as mic_rule,
       (select count(*) from public.user_state) as user_state_rows;
