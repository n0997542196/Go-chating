import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY, LOGIN_DOMAIN } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Режим «очима іншої людини»: будь-який запис у базу блокується (тільки перегляд)
const PREVIEW_ERR = { data: null, error: { message: "👁 Лише перегляд" } };
const blocked = () => { const p = new Proxy(function () {}, { get: (_, k) => (k === "then" ? (ok) => ok(PREVIEW_ERR) : () => p), apply: () => p }); return p; };
{
  const from = sb.from.bind(sb), rpc = sb.rpc.bind(sb);
  sb.from = (table) => {
    const q = from(table);
    if (!S.preview) return q;
    return new Proxy(q, { get: (t, k) => (["insert", "update", "upsert", "delete"].includes(k) ? () => blocked() : (typeof t[k] === "function" ? t[k].bind(t) : t[k])) });
  };
  sb.rpc = (...a) => (S.preview ? blocked() : rpc(...a));
}

// Android/Chrome: телефон пропонує «встановити» програму — показуємо свою кнопку на головній
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  document.querySelector(".installbtn")?.removeAttribute("hidden");
});
window.addEventListener("appinstalled", () => { installPrompt = null; document.querySelector(".installbtn")?.remove(); });

const TZ = "Europe/Kyiv"; // увесь час показуємо за Києвом, навіть якщо телефон налаштований на Індію
const LANG_NAMES = {
  uk: "Українська", ta: "தமிழ் · Tamil", ml: "മലയാളം · Malayalam", en: "English", hi: "हिन्दी · Hindi",
};
const LANG_SHORT = { uk: "UA", ta: "TA", ml: "ML", en: "EN", hi: "HI" };
const SPEECH = { uk: "uk-UA", ta: "ta-IN", ml: "ml-IN", en: "en-IN", hi: "hi-IN" };
const EMOJIS = ["👍", "👎", "🙂", "🙁", "❗", "❓", "✅", "❌"];
const ROLE_NAMES = { admin: "Адміністратор", supervisor: "Завсклад", worker: "Працівник", guest: "Окремий чат з працівниками (водій, рекрутер)" };
// ТИМЧАСОВО для тесту 06.12: зміни з 10:00 (день 10–22, ніч 22–10, доба 10–10). Потім повернути 9.
const SHIFT_START = 9; // денна зміна 9–21, нічна 21–9, доба 9–9
const GOSHCHA = { lat: 50.6, lon: 26.67 }; // погода для Гощі

// Тексти інтерфейсу: українською для українців, простою англійською для інших
const TXT = {
  uk: {
    installApp: "📲 Додати Гочат на головний екран",
    editMsg: "Редагувати", saveEdit: "Зберегти й перекласти", cancel: "Скасувати", edited: "Змінено в усіх", editHint: "Виправте текст. Переклад оновиться сам, зміна буде видна всім.",
    deleteMsg: "Видалити", deleteAsk: "Видалити це повідомлення в усіх?", editedMark: "змінено",
    guideBtn: "🖼 Інструкція з картинками", guideTitle: "Інструкція", guideWorker: "Працівник", guideSup: "Завсклад", guideAdmin: "Адміністрація",
    setTitle: "Налаштування",
    schAbsent: "не вийшов", schNotComing: "не приїде", schOffBoth: "ВИХІДНИЙ · відпочивають обидва", schNoDayOff: "Вихідного немає (скасовано)", schChanged: "змінено",
    schFactTitle: "🧾 Фактично відпрацьовано станом на сьогодні", schInProgress: "триває", schSlotD: "день", schSlotN: "ніч", schSlot24: "24 год",
    schFactNote: "Рахуються зміни, які вже закінчилися. Пропуски й неповні зміни відмічає адміністрація. Остаточна сума — за зчитувачем на прохідній.",
    markOk: "✅ Вийшов, як у графіку", markAbsent: "❌ Не вийшов", markPart: "⏱ Відпрацював менше годин…", markCancel: "Скасувати", markPrompt: "Скільки годин відпрацював?",
    newsBanner: "⚠️ Нова важлива інформація — обов'язково прочитайте",
    whereTitle: "✍️ Куди писати", lookTitle: "📖 Подивитися", whereWork: "коли ти на роботі", whereOff: "коли ти не на роботі: гуртожиток, їжа, побут",
    dutyNow: "зміна зараз", myShiftChat: "твій чат зміни", issuesTitle: "Ще: поломки, здоров'я", infoHub: "📚 Правила й інформація",
    otherChats: "🗂 Інші чати", toolsTitle: "🛠 Інструменти", audAll: "бачать усі", audWorker: "тільки працівники", audSup: "тільки завсклади",
    refresh: "Оновити чат", refreshed: "🔄 Оновлено", photoBtn: "Надіслати фото", photoSending: "⏳ Надсилаю фото…", photoFail: "⚠️ Фото не надіслалося. Спробуйте ще раз.",
    photoGone: "📷 Фото видалено (минуло 60 днів)", photoPin: "📌 Зберегти назавжди", photoPinned: "📌 Збережено назавжди", photoUnpin: "Зняти 📌",
    schTitle: "Графік змін", schDate: "Дата", schDay: "ДЕНЬ", schNight: "НІЧ", schRest: "ВІДПО­ЧИНОК", schAfter24: "після 24h", schToday: "сьогодні",
    schOffCommon: "СПІЛЬНИЙ ВИХІДНИЙ · відпочивають усі", schOffFirst: "ВИХІДНИЙ · відпочинок після першої нічної зміни", schOff: "ВИХІДНИЙ",
    sch24: "24h — зміна з 9:00 до 9:00 наступного ранку, показана і в ДЕНЬ, і в НІЧ. Після 24h — 24 години відпочинку. Дні, що минули, — бліді.",
    schPayTitle: "Години й оплата за місяць (план)", schName: "Ім'я", schShifts: "Зміни", schHours: "Години", schPay: "Оплата", schH: "год", schUah: "грн",
    schPayNote: "12 год = 1 250 грн · 24 год = 2 500 грн. Це план: остаточна зарплата рахується за реальними годинами (зчитувач на прохідній).",
    foldHide: "Сховати", foldShow: "Показати", forAdmins: "🔒 Бачить тільки адміністрація", forShifts: "🧑‍💼 Чати змін (завсклад + працівники)",
    dutyChat: "🟢 Завсклад на зміні — пишіть сюди",
    micWait: "⏳ Зачекайте, вмикаю мікрофон…", micListen: "🔴 Слухаю, говоріть ·", micFinish: "⏳ Дописую…", micStopped: "🎤 Мікрофон вимкнувся. Перевірте текст і натисніть 🎤, щоб говорити далі.",
    ntTitle: "Сповіщення", ntAll: "Усі", ntImportant: "Тільки важливі: згадки на ім'я й тривоги", ntOff: "Вимкнено",
    ntQuiet: "🌙 Тихі години щодня (сповіщення не приходять)", ntPause: "⏸ Пауза", ntH1: "1 год", ntH8: "8 год", ntMorning: "До ранку (7:00)",
    ntPausedUntil: "Пауза до", ntResume: "Увімкнути знову", ntSilent: "🔇 Без звуку (на Android — лише вібрація)", ntSaved: "Збережено",
    ntIphone: "На iPhone звук і вібрацію можна змінити тільки в Налаштуваннях телефона → Сповіщення.",
    ntMute: "Вимкнути сповіщення цього чату", ntUnmute: "Увімкнути сповіщення цього чату", ntMutedT: "🔕 Сповіщення цього чату вимкнено", ntUnmutedT: "🔔 Сповіщення цього чату увімкнено",
    ntRole_admin: "Ви отримуєте: спільний чат, питання працівників, «Здоров'я», «Поломки», «Скарги», тривоги змін і згадки на ім'я. Повідомлення працівників у спільному чаті, «Здоров'я», «Поломки» і «Скарги» приходять навіть у режимі «Тільки важливі» і в чатах із 🔕. Чати змін і розділів — без сповіщень, ви бачите їх, коли відкриваєте. Якщо Гочат відкритий на будь-якому пристрої, телефон мовчить. Нові повідомлення одного чату збираються в одне сповіщення.",
    ntRole_supervisor: "Ви отримуєте сповіщення тільки в день своєї зміни: зі свого чату зміни, тривоги і згадки на ім'я. В інші дні сповіщень немає.",
    ntRole_worker: "Ви отримуєте: свій чат зміни, поки ви на зміні; повідомлення від адміністрації; згадки на ім'я.",
    ntRole_guest: "Сповіщення не надходять. Відкривайте Гочат, коли потрібно.",
    fontBtn: "Aa", fontTitle: "Розмір тексту", fontHint: "Посуньте повзунок. Нижче видно, скільки повідомлень поміститься на вашому екрані.", fontDone: "Готово",
    signOut: "Вийти", chats: "Чати", admin: "Керування", back: "Назад", typeHere: "Пишіть або говоріть…",
    send: "Надіслати", edit: "Змінити", check: "Як зрозуміють", otherLangs: "Інші мови",
    unclearWarn: "⚠️ Частину повідомлення не зрозуміло — у перекладі є «[…?]». Натисніть на своє повідомлення → «Як зрозуміють». Якщо неправильно — скажіть ще раз чітко й повільно.",
    noVoice: "На цьому телефоні немає голосу для цієї мови", noChats: "Вас ще не додали до жодного чату.",
    noProfile: "Акаунт ще не налаштований. Зверніться до адміністратора.", trError: "Не вдалося перекласти. Спробуйте ще раз.",
    micNo: "Голосовий ввід тут не працює — скористайтеся мікрофоном на клавіатурі",
    micAllow: "Дозвольте доступ до мікрофона в налаштуваннях браузера",
    translating: "Перекладаю…", translate: "Перекласти", onShift: "на зміні", offShift: "не на зміні", to: "Кому",
    noPhrases: "Фраз ще немає", adminsOnly: "Тут пишуть тільки адміністратори",
    pushAsk: "Увімкнути сповіщення на цьому телефоні", pushOn: "Сповіщення увімкнено",
    pushNo: "Сповіщення тут не працюють. На iPhone спочатку додайте сайт на початковий екран.",
    pushBlocked: "Сповіщення заблоковано. У Chrome: ⋮ → Налаштування → Налаштування сайтів → Сповіщення → дозволити цей сайт.",
    gStart: "👋 Почніть тут", gInfo: "📌 Правила й інформація (читати)", gAsk: "💬 Питання", gTopic: "💬 Теми (тут можна писати)", gShift: "Завсклади (🟢 на зміні · 🔴 не на зміні)",
    work: "Робота", break: "Перерва", sending: "надсилається", sent: "надіслано", failed: "не надіслано",
    retry: "Повторити", queued: "Немає інтернету — надішлеться, коли з'явиться зв'язок", read: "переглянули", noReadsYet: "Ще ніхто не переглянув",
    myShift: "Моя зміна", now: "зараз", until: "до", inTime: "через", noShift: "Змін найближчим часом немає",
    h: "год", m: "хв", original: "оригінал",
    backBtn: "✅ Я на робочому місці", onBreak: "☕ Перерва", left: "залишилось", late: "⏰ Запізнення",
    leaveEarly: "🏠 Мені треба піти раніше", leaveTitle: "Чому треба піти раніше?", sick: "Мені погано", pain: "Болить",
    family: "Сімейні причини", other: "Інше", comment: "Коментар (можна голосом через клавіатуру)",
    sendReq: "Надіслати завскладу", reqSent: "Завсклад отримав ваше прохання", backOk: "Добре! Ви на робочому місці",
    words: "📖 Словник заводу", wordsHint: "Українські слова, які працівники вчать: натисніть 🔊, щоб почути.",
    c_people: "👤 Люди", c_products: "🥛 Продукти", c_actions: "🧹 Що робити", c_places: "🚪 Місця", c_numbers: "🔢 Числа", c_words: "💬 Щодня",
    forWorkers: "👷 Бачать тільки працівники", forSupervisors: "🧑‍💼 Бачать тільки завсклади", forGuests: "🚚 Окремі чати: водій, рекрутер (бачать вони й працівники)", forAll: "👥 Бачать усі", unreadTitle: "🔔 Нові повідомлення", supToday: "Сьогодні завсклад", supTomorrow: "завтра", insteadOf: "замість", rosterBtn: "🗓 Хто з завскладів на зміні (графік і заміни)", shiftLegend: "Завсклади (🟢 на зміні · 🔴 не на зміні)", lookAs: "👁 Переглянути програму очима", previewOnly: "лише перегляд, писати не можна",
  },
  en: {
    installApp: "📲 Add GoChat to the home screen",
    editMsg: "Edit", saveEdit: "Save and translate", cancel: "Cancel", edited: "Changed for everyone", editHint: "Fix the text. The translation updates by itself.",
    deleteMsg: "Delete", deleteAsk: "Delete this message for everyone?", editedMark: "edited",
    guideBtn: "🖼 Guide with pictures", guideTitle: "Guide", guideWorker: "Worker", guideSup: "Supervisor", guideAdmin: "Managers",
    setTitle: "Settings",
    schAbsent: "absent", schNotComing: "not coming", schOffBoth: "DAY OFF · both workers rest", schNoDayOff: "No day off (cancelled)", schChanged: "changed",
    schFactTitle: "🧾 Actually worked as of today", schInProgress: "in progress", schSlotD: "day", schSlotN: "night", schSlot24: "24h",
    schFactNote: "Only finished shifts count. Absences and short shifts are marked by the managers. Final pay is counted from the face scan.",
    markOk: "✅ Worked as planned", markAbsent: "❌ Absent", markPart: "⏱ Worked fewer hours…", markCancel: "Cancel", markPrompt: "How many hours did he work?",
    newsBanner: "⚠️ New important information — please read",
    whereTitle: "✍️ Where to write", lookTitle: "📖 Read", whereWork: "when you are at work", whereOff: "when you are not at work: hostel, food, daily life",
    dutyNow: "on shift now", myShiftChat: "your shift chat", issuesTitle: "More: breakdowns, health", infoHub: "📚 Rules and information",
    otherChats: "🗂 Other chats", toolsTitle: "🛠 Tools", audAll: "everyone", audWorker: "workers only", audSup: "supervisors only",
    refresh: "Refresh chat", refreshed: "🔄 Updated", photoBtn: "Send a photo", photoSending: "⏳ Sending the photo…", photoFail: "⚠️ The photo was not sent. Please try again.",
    photoGone: "📷 Photo deleted (after 60 days)", photoPin: "📌 Keep forever", photoPinned: "📌 Kept forever", photoUnpin: "Remove 📌",
    schTitle: "Work schedule", schDate: "Date", schDay: "DAY", schNight: "NIGHT", schRest: "REST", schAfter24: "after 24h", schToday: "today",
    schOffCommon: "COMMON DAY OFF · all workers rest", schOffFirst: "DAY OFF · rest after the first night shift", schOff: "DAY OFF",
    sch24: "24h = shift from 9:00 to 9:00 next morning. It is shown in DAY and NIGHT. After a 24h shift you rest 24 hours. Past days are pale.",
    schPayTitle: "Hours and pay for the month (plan)", schName: "Name", schShifts: "Shifts", schHours: "Hours", schPay: "Pay", schH: "h", schUah: "UAH",
    schPayNote: "12h shift = 1,250 UAH · 24h shift = 2,500 UAH. This is the plan. Final pay is counted from your real hours (face scan).",
    foldHide: "Hide", foldShow: "Show", forAdmins: "🔒 Managers only", forShifts: "🧑‍💼 Shift chats (supervisor + workers)",
    dutyChat: "🟢 Supervisor on shift — write here",
    micWait: "⏳ Wait, turning the mic on…", micListen: "🔴 Listening, speak ·", micFinish: "⏳ Finishing…", micStopped: "🎤 The mic turned off. Check the text and press 🎤 to speak more.",
    ntTitle: "Notifications", ntAll: "All", ntImportant: "Only important: mentions and alarms", ntOff: "Off",
    ntQuiet: "🌙 Quiet hours every day (no notifications)", ntPause: "⏸ Pause", ntH1: "1 hour", ntH8: "8 hours", ntMorning: "Until morning (7:00)",
    ntPausedUntil: "Paused until", ntResume: "Turn back on", ntSilent: "🔇 No sound (Android: vibration only)", ntSaved: "Saved",
    ntIphone: "On iPhone, sound and vibration can be changed only in phone Settings → Notifications.",
    ntMute: "Turn off notifications for this chat", ntUnmute: "Turn on notifications for this chat", ntMutedT: "🔕 Notifications for this chat are off", ntUnmutedT: "🔔 Notifications for this chat are on",
    ntRole_admin: "You get: common chat, workers' questions, shift alarms and mentions.",
    ntRole_supervisor: "You get notifications only on your shift day: your shift chat, alarms and mentions.",
    ntRole_worker: "You get: your shift chat while you are on shift, messages from the managers, and mentions of your name.",
    ntRole_guest: "No notifications. Open GoChat when you need it.",
    fontBtn: "Aa", fontTitle: "Text size", fontHint: "Move the slider. Below you see how many messages fit on your screen.", fontDone: "Done",
    signOut: "Exit", chats: "Chats", admin: "Admin", back: "Back", typeHere: "Type or speak…",
    send: "Send", edit: "Change", check: "They will read", otherLangs: "Other languages",
    unclearWarn: "⚠️ Part of your message was not clear — the translation has «[…?]». Tap your message → «They will read». If it is wrong, say it again clearly and slowly.",
    noVoice: "No voice for this language on this phone", noChats: "You are not in any chat yet.",
    noProfile: "Account not ready. Ask the manager.", trError: "Translation failed. Try again.",
    micNo: "Voice input does not work here — use the keyboard microphone",
    micAllow: "Please allow the microphone in the browser settings",
    translating: "Translating…", translate: "Translate", onShift: "on shift", offShift: "not on shift", to: "To",
    noPhrases: "No quick messages yet", adminsOnly: "Only managers write here",
    pushAsk: "Turn on notifications on this phone", pushOn: "Notifications are on",
    pushNo: "Notifications do not work here. On iPhone first add the site to the Home Screen.",
    pushBlocked: "Notifications are blocked. In Chrome: ⋮ → Settings → Site settings → Notifications → Allow this site.",
    gStart: "👋 Start here", gInfo: "📌 Rules & information (read)", gAsk: "💬 Ask & Answer", gTopic: "💬 Topics (you can write here)", gShift: "Supervisors (🟢 on shift · 🔴 off shift)",
    work: "Work", break: "Break", sending: "sending", sent: "sent", failed: "not sent",
    retry: "Retry", queued: "No internet — it will be sent when the connection is back", read: "seen", noReadsYet: "No one has seen it yet",
    myShift: "My shift", now: "now", until: "until", inTime: "in", noShift: "No shift soon",
    h: "h", m: "min", original: "original",
    backBtn: "✅ I am at my workplace", onBreak: "☕ Break", left: "left", late: "⏰ Late",
    leaveEarly: "🏠 I need to leave early", leaveTitle: "Why do you need to leave early?", sick: "I feel sick", pain: "I have pain",
    family: "Family problem", other: "Other", comment: "Comment (you can use the keyboard microphone)",
    sendReq: "Send to supervisor", reqSent: "Your supervisor got your request", backOk: "Good! You are at your workplace",
    words: "📖 Ukrainian words", wordsHint: "Learn these Ukrainian words. Press 🔊 to listen.",
    c_people: "👤 People", c_products: "🥛 Products", c_actions: "🧹 Work", c_places: "🚪 Places", c_numbers: "🔢 Numbers", c_words: "💬 Every day",
    forWorkers: "👷 Workers only", forSupervisors: "🧑‍💼 Supervisors only", forGuests: "🚚 Separate chats: driver, recruiter", forAll: "👥 Everyone", unreadTitle: "🔔 New messages", supToday: "Supervisor today", supTomorrow: "tomorrow", insteadOf: "instead of", rosterBtn: "🗓 Supervisor roster", shiftLegend: "Supervisors (🟢 on shift · 🔴 off shift)", lookAs: "👁 See the app as", previewOnly: "preview only, you cannot write",
  },
  // Тамільська — для працівників з тамільською мовою (простою розмовною; звичні англійські слова залишені)
  ta: {
    installApp: "📲 GoChat-ஐ Home Screen-ல சேருங்க",
    editMsg: "மாற்று", saveEdit: "சேமி", cancel: "வேண்டாம்", edited: "மாற்றியாச்சு", editHint: "Text-ஐ சரி பண்ணுங்க.",
    deleteMsg: "நீக்கு", deleteAsk: "இந்த message-ஐ எல்லாருக்கும் நீக்கணுமா?", editedMark: "மாற்றப்பட்டது",
    guideBtn: "🖼 படங்களோட வழிகாட்டி", guideTitle: "வழிகாட்டி", guideWorker: "Worker", guideSup: "Supervisor", guideAdmin: "Managers",
    setTitle: "Settings",
    schAbsent: "வரல", schNotComing: "வரமாட்டார்", schOffBoth: "லீவு · ரெண்டு பேருக்கும் ஓய்வு", schNoDayOff: "லீவு இல்ல (ரத்து)", schChanged: "மாற்றம்",
    schFactTitle: "🧾 இன்னைக்கு வரை உண்மையா வேலை செஞ்சது", schInProgress: "நடந்துட்டு இருக்கு", schSlotD: "பகல்", schSlotN: "இரவு", schSlot24: "24 மணி",
    schFactNote: "முடிஞ்ச shift மட்டும் கணக்குல வரும். வராத நாள், குறைஞ்ச மணி நேரத்தை manager குறிப்பாங்க. இறுதி தொகை checkpost reader (face scan) வச்சு கணக்கு.",
    markOk: "✅ Schedule படி வந்தாரு", markAbsent: "❌ வரல", markPart: "⏱ குறைஞ்ச மணி நேரம்…", markCancel: "Cancel", markPrompt: "எத்தனை மணி நேரம் வேலை செஞ்சாரு?",
    newsBanner: "⚠️ புது முக்கிய தகவல் — கண்டிப்பா படிங்க",
    whereTitle: "✍️ எங்க எழுதணும்", lookTitle: "📖 பாக்க", whereWork: "வேலையில இருக்கும்போது", whereOff: "வேலையில இல்லாதப்போ: hostel, சாப்பாடு, மத்த விஷயம்",
    dutyNow: "இப்போ shift", myShiftChat: "உங்க shift chat", issuesTitle: "இன்னும்: பழுது, உடல்நலம்", infoHub: "📚 விதிகள் & தகவல்",
    otherChats: "🗂 மத்த chats", toolsTitle: "🛠 Tools", audAll: "எல்லாரும்", audWorker: "workers மட்டும்", audSup: "supervisors மட்டும்",
    refresh: "Chat refresh பண்ணு", refreshed: "🔄 Update ஆச்சு", photoBtn: "Photo அனுப்பு", photoSending: "⏳ Photo அனுப்புது…", photoFail: "⚠️ Photo போகல. மறுபடியும் try பண்ணுங்க.",
    photoGone: "📷 Photo delete ஆச்சு (60 நாள் ஆச்சு)", photoPin: "📌 எப்பவும் வச்சிரு", photoPinned: "📌 எப்பவும் இருக்கும்", photoUnpin: "📌 எடு",
    schTitle: "Shift schedule", schDate: "தேதி", schDay: "பகல்", schNight: "இரவு", schRest: "ஓய்வு", schAfter24: "24h-க்கு அப்புறம்", schToday: "இன்னைக்கு",
    schOffCommon: "எல்லாருக்கும் லீவு · எல்லா workers-உம் ஓய்வு", schOffFirst: "லீவு · முதல் night shift-க்கு அப்புறம் ஓய்வு", schOff: "லீவு",
    sch24: "24h = காலை 9:00 முதல் அடுத்த நாள் காலை 9:00 வரை shift. பகல், இரவு ரெண்டுலயும் காட்டியிருக்கு. 24h-க்கு அப்புறம் 24 மணி நேரம் ஓய்வு. முடிஞ்ச நாட்கள் மங்கலா தெரியும்.",
    schPayTitle: "இந்த மாசம் மணி நேரம், சம்பளம் (திட்டம்)", schName: "பேர்", schShifts: "Shift", schHours: "மணி நேரம்", schPay: "சம்பளம்", schH: "மணி", schUah: "hryvnia",
    schPayNote: "12 மணி shift = 1 250 hryvnia · 24 மணி shift = 2 500 hryvnia. இது திட்டம் தான்: உண்மையான சம்பளம் checkpost reader-ல (face scan) பதிவான நேரத்தை வச்சு கணக்கு பண்ணுவாங்க.",
    foldHide: "மறை", foldShow: "காட்டு", forAdmins: "🔒 Managers மட்டும்", forShifts: "🧑‍💼 Shift chats",
    dutyChat: "🟢 இப்போ shift-ல இருக்கற supervisor — இங்க எழுதுங்க",
    micWait: "⏳ கொஞ்சம் wait பண்ணுங்க, mic on ஆகுது…", micListen: "🔴 கேக்குது, பேசுங்க ·", micFinish: "⏳ எழுதி முடிக்குது…", micStopped: "🎤 Mic off ஆயிடுச்சு. Text-ஐ பாருங்க, மறுபடியும் பேச 🎤 அழுத்துங்க.",
    ntTitle: "Notification", ntAll: "எல்லாம்", ntImportant: "முக்கியமானது மட்டும்: உங்க பேர் சொன்னா, alarm", ntOff: "Off",
    ntQuiet: "🌙 தினமும் அமைதி நேரம் (notification வராது)", ntPause: "⏸ கொஞ்ச நேரம் நிறுத்து", ntH1: "1 மணி நேரம்", ntH8: "8 மணி நேரம்", ntMorning: "காலை 7 மணி வரை",
    ntPausedUntil: "நிறுத்தி வச்சிருக்கு, இந்த நேரம் வரை:", ntResume: "மறுபடியும் on பண்ணு", ntSilent: "🔇 Sound இல்லாம (Android-ல vibration மட்டும்)", ntSaved: "Save ஆச்சு",
    ntIphone: "iPhone-ல sound, vibration-ஐ phone Settings → Notifications-ல மட்டும் மாத்தலாம்.",
    ntMute: "இந்த chat notification off பண்ணு", ntUnmute: "இந்த chat notification on பண்ணு", ntMutedT: "🔕 இந்த chat notification off", ntUnmutedT: "🔔 இந்த chat notification on",
    ntRole_admin: "Common chat, workers கேள்வி, shift alarm, உங்க பேர் — இதுக்கு notification வரும்.",
    ntRole_supervisor: "உங்க shift நாள்ல மட்டும் notification வரும்: உங்க shift chat, alarm, உங்க பேர்.",
    ntRole_worker: "Shift-ல இருக்கும்போது உங்க shift chat, manager அனுப்புற message, உங்க பேர் சொன்னா — இதுக்கு notification வரும்.",
    ntRole_guest: "Notification வராது. தேவைப்படும்போது GoChat-ஐ திறங்க.",
    fontBtn: "Aa", fontTitle: "எழுத்து அளவு", fontHint: "Slider-ஐ நகர்த்துங்க. உங்க screen-ல எத்தனை message தெரியும்னு கீழ பாக்கலாம்.", fontDone: "சரி",
    signOut: "வெளியேறு", chats: "Chat", back: "பின்னால்", typeHere: "எழுதுங்க / பேசுங்க…",
    send: "அனுப்பு", edit: "மாற்று", check: "அவங்களுக்கு இப்படி புரியும்", otherLangs: "மற்ற மொழிகள்",
    unclearWarn: "⚠️ உங்க மெசேஜ்ல ஒரு பகுதி புரியல — மொழிபெயர்ப்புல «[…?]» இருக்கு. உங்க மெசேஜை அழுத்துங்க → «அவங்களுக்கு இப்படி புரியும்». தப்பா இருந்தா, தெளிவா மெதுவா மறுபடியும் சொல்லுங்க.",
    noVoice: "இந்த phone-ல இந்த மொழிக்கு குரல் இல்ல", noChats: "இன்னும் எந்த chat-லயும் உங்களை சேர்க்கல.",
    noProfile: "Account இன்னும் ready ஆகல. Manager-கிட்ட கேளுங்க.", trError: "மொழிபெயர்ப்பு ஆகல. மறுபடியும் முயற்சி பண்ணுங்க.",
    micNo: "இங்க voice வேலை செய்யல — keyboard-ல இருக்கிற mic-ஐ use பண்ணுங்க",
    micAllow: "Browser settings-ல mic-க்கு அனுமதி கொடுங்க",
    translating: "மொழிபெயர்க்குது…", translate: "மொழிபெயர்", onShift: "shift-ல", offShift: "shift-ல இல்ல", to: "யாருக்கு",
    noPhrases: "இன்னும் ready messages இல்ல", adminsOnly: "இங்க manager மட்டும் தான் எழுதுவாங்க",
    pushAsk: "இந்த phone-ல notifications on பண்ணுங்க", pushOn: "Notifications on ஆயிடுச்சு",
    pushNo: "இங்க notifications வேலை செய்யாது. iPhone-ல முதல்ல site-ஐ Home Screen-ல சேருங்க.",
    pushBlocked: "Notifications block ஆகியிருக்கு. Chrome-ல ⋮ → Settings → Site settings → Notifications → இந்த site-க்கு Allow பண்ணுங்க.",
    unreadTitle: "🔔 புது messages", supToday: "இன்னைக்கு supervisor", supTomorrow: "நாளைக்கு", insteadOf: "பதிலா", rosterBtn: "🗓 Supervisor roster", shiftLegend: "Supervisors (🟢 shift-ல · 🔴 shift-ல இல்ல)", previewOnly: "பார்வை மட்டும்",
    gStart: "👋 இங்க ஆரம்பிங்க", gInfo: "📌 விதிகள் & தகவல் (படிக்க)", gAsk: "💬 கேள்வி & பதில்", gTopic: "💬 தலைப்புகள் (இங்க எழுதலாம்)", gShift: "Supervisors (🟢 shift-ல · 🔴 இல்ல)",
    work: "வேலை", break: "Break", sending: "அனுப்புது", sent: "அனுப்பியாச்சு", failed: "அனுப்பல",
    retry: "மறுபடி அனுப்பு", queued: "Internet இல்ல — connection வந்ததும் அனுப்பும்", read: "பாத்தாங்க", noReadsYet: "இன்னும் யாரும் பாக்கல",
    myShift: "என் shift", now: "இப்போ", until: "வரை", inTime: "இன்னும்", noShift: "சீக்கிரம் shift இல்ல",
    h: "மணி", m: "நிமி", original: "மூலம்",
    backBtn: "✅ வேலை இடத்துக்கு வந்துட்டேன்", onBreak: "☕ Break", left: "மீதி", late: "⏰ லேட்",
    leaveEarly: "🏠 சீக்கிரம் வீட்டுக்கு போகணும்", leaveTitle: "ஏன் சீக்கிரம் போகணும்?", sick: "உடம்பு சரியில்ல", pain: "வலிக்குது",
    family: "குடும்ப பிரச்சனை", other: "வேற காரணம்", comment: "கருத்து (keyboard mic-லயும் சொல்லலாம்)",
    sendReq: "Supervisor-க்கு அனுப்பு", reqSent: "உங்க கோரிக்கை supervisor-க்கு போயிடுச்சு", backOk: "சரி! நீங்க வேலை இடத்துல இருக்கீங்க",
    words: "📖 உக்ரைனிய வார்த்தைகள்", wordsHint: "இந்த உக்ரைனிய வார்த்தைகளை கத்துக்கோங்க. கேட்க 🔊 அழுத்துங்க.",
    c_people: "👤 ஆட்கள்", c_products: "🥛 பொருட்கள்", c_actions: "🧹 வேலை", c_places: "🚪 இடங்கள்", c_numbers: "🔢 எண்கள்", c_words: "💬 தினமும்",
  },
  hi: {"unclearWarn": "⚠️ आपके मैसेज का एक हिस्सा साफ़ नहीं था — अनुवाद में «[…?]» है। अपने मैसेज पर दबाएँ → «वे ऐसे पढ़ेंगे»। अगर गलत है, तो साफ़ और धीरे फिर से बोलें।", "installApp": "📲 GoChat को होम स्क्रीन पर जोड़ें", "editMsg": "बदलें", "saveEdit": "सेव करें और अनुवाद करें", "cancel": "रद्द करें", "edited": "सबके लिए बदल दिया", "editHint": "टेक्स्ट ठीक करें। अनुवाद अपने आप बदल जाएगा।", "deleteMsg": "मिटाएँ", "deleteAsk": "यह मैसेज सबके लिए मिटाएँ?", "editedMark": "बदला गया", "guideBtn": "🖼 तस्वीरों के साथ गाइड", "guideTitle": "गाइड", "guideWorker": "वर्कर", "guideSup": "सुपरवाइज़र", "guideAdmin": "मैनेजर", "setTitle": "सेटिंग्स", "schAbsent": "नहीं आया", "schNotComing": "नहीं आएगा", "schOffBoth": "छुट्टी · दोनों वर्कर आराम करेंगे", "schNoDayOff": "छुट्टी नहीं (रद्द)", "schChanged": "बदला गया", "schFactTitle": "🧾 आज तक असल में कितना काम किया", "schInProgress": "चल रही है", "schSlotD": "दिन", "schSlotN": "रात", "schSlot24": "24 घंटे", "schFactNote": "सिर्फ़ पूरी हुई शिफ्ट गिनी जाती है। गैरहाज़िरी और छोटी शिफ्ट मैनेजर लिखते हैं। आख़िरी सैलरी फेस स्कैन से गिनी जाती है।", "markOk": "✅ प्लान के हिसाब से काम किया", "markAbsent": "❌ नहीं आया", "markPart": "⏱ कम घंटे काम किया…", "markCancel": "रद्द करें", "markPrompt": "उसने कितने घंटे काम किया?", "newsBanner": "⚠️ नई ज़रूरी जानकारी — ज़रूर पढ़ें", "whereTitle": "✍️ कहाँ लिखें", "lookTitle": "📖 पढ़ें", "whereWork": "जब आप काम पर हों", "whereOff": "जब आप काम पर नहीं हों: हॉस्टल, खाना, रोज़ की बातें", "dutyNow": "अभी शिफ्ट पर", "myShiftChat": "आपकी शिफ्ट का चैट", "issuesTitle": "और: खराबी, सेहत", "infoHub": "📚 नियम और जानकारी", "otherChats": "🗂 दूसरे चैट", "toolsTitle": "🛠 टूल्स", "audAll": "सबके लिए", "audWorker": "सिर्फ़ वर्कर", "audSup": "सिर्फ़ सुपरवाइज़र", "refresh": "चैट रिफ्रेश करें", "refreshed": "🔄 अपडेट हो गया", "photoBtn": "फोटो भेजें", "photoSending": "⏳ फोटो भेज रहे हैं…", "photoFail": "⚠️ फोटो नहीं गई। फिर से कोशिश करें।", "photoGone": "📷 फोटो मिटा दी गई (60 दिन बाद)", "photoPin": "📌 हमेशा रखें", "photoPinned": "📌 हमेशा के लिए रखी", "photoUnpin": "📌 हटाएँ", "schTitle": "काम का शेड्यूल", "schDate": "तारीख़", "schDay": "दिन", "schNight": "रात", "schRest": "आराम", "schAfter24": "24 घंटे के बाद", "schToday": "आज", "schOffCommon": "सबकी छुट्टी · सभी वर्कर आराम करेंगे", "schOffFirst": "छुट्टी · पहली रात की शिफ्ट के बाद आराम", "schOff": "छुट्टी", "sch24": "24 घंटे = सुबह 9:00 से अगली सुबह 9:00 तक की शिफ्ट। यह दिन और रात दोनों में दिखती है। 24 घंटे की शिफ्ट के बाद 24 घंटे आराम। बीते दिन हल्के रंग में हैं।", "schPayTitle": "महीने के घंटे और सैलरी (प्लान)", "schName": "नाम", "schShifts": "शिफ्ट", "schHours": "घंटे", "schPay": "सैलरी", "schH": "घं", "schUah": "UAH", "schPayNote": "12 घंटे की शिफ्ट = 1,250 UAH · 24 घंटे की शिफ्ट = 2,500 UAH। यह प्लान है। आख़िरी सैलरी आपके असली घंटों (फेस स्कैन) से गिनी जाती है।", "foldHide": "छिपाएँ", "foldShow": "दिखाएँ", "forAdmins": "🔒 सिर्फ़ मैनेजर", "forShifts": "🧑‍💼 शिफ्ट चैट (सुपरवाइज़र + वर्कर)", "dutyChat": "🟢 शिफ्ट पर सुपरवाइज़र — यहाँ लिखें", "micWait": "⏳ रुकिए, माइक चालू हो रहा है…", "micListen": "🔴 सुन रहे हैं, बोलिए ·", "micFinish": "⏳ ख़त्म कर रहे हैं…", "micStopped": "🎤 माइक बंद हो गया। टेक्स्ट देखें और और बोलने के लिए 🎤 दबाएँ।", "ntTitle": "नोटिफ़िकेशन", "ntAll": "सब", "ntImportant": "सिर्फ़ ज़रूरी: नाम से बुलाना और अलार्म", "ntOff": "बंद", "ntQuiet": "🌙 रोज़ शांत समय (कोई नोटिफ़िकेशन नहीं)", "ntPause": "⏸ रोकें", "ntH1": "1 घंटा", "ntH8": "8 घंटे", "ntMorning": "सुबह तक (7:00)", "ntPausedUntil": "रुका हुआ है, कब तक:", "ntResume": "फिर से चालू करें", "ntSilent": "🔇 बिना आवाज़ (Android: सिर्फ़ वाइब्रेशन)", "ntSaved": "सेव हो गया", "ntIphone": "iPhone पर आवाज़ और वाइब्रेशन सिर्फ़ फ़ोन की Settings → Notifications में बदलते हैं।", "ntMute": "इस चैट के नोटिफ़िकेशन बंद करें", "ntUnmute": "इस चैट के नोटिफ़िकेशन चालू करें", "ntMutedT": "🔕 इस चैट के नोटिफ़िकेशन बंद हैं", "ntUnmutedT": "🔔 इस चैट के नोटिफ़िकेशन चालू हैं", "ntRole_admin": "आपको मिलेगा: सबका चैट, वर्करों के सवाल, शिफ्ट अलार्म और नाम से बुलाना।", "ntRole_supervisor": "आपको सिर्फ़ अपनी शिफ्ट वाले दिन नोटिफ़िकेशन मिलेंगे: आपकी शिफ्ट का चैट, अलार्म और नाम से बुलाना।", "ntRole_worker": "आपको मिलेगा: शिफ्ट पर रहते हुए आपकी शिफ्ट का चैट, मैनेजर के मैसेज, और आपके नाम से बुलाना।", "ntRole_guest": "कोई नोटिफ़िकेशन नहीं। ज़रूरत हो तो GoChat खोलें।", "fontBtn": "Aa", "fontTitle": "अक्षरों का साइज़", "fontHint": "स्लाइडर खिसकाएँ। नीचे दिखेगा कि आपकी स्क्रीन पर कितने मैसेज आते हैं।", "fontDone": "हो गया", "signOut": "बाहर निकलें", "chats": "चैट", "back": "वापस", "typeHere": "लिखें या बोलें…", "send": "भेजें", "edit": "बदलें", "check": "वे ऐसे पढ़ेंगे", "otherLangs": "दूसरी भाषाएँ", "noVoice": "इस फ़ोन में इस भाषा की आवाज़ नहीं है", "noChats": "आप अभी किसी चैट में नहीं हैं।", "noProfile": "अकाउंट तैयार नहीं है। मैनेजर से पूछें।", "trError": "अनुवाद नहीं हुआ। फिर से कोशिश करें।", "micNo": "यहाँ आवाज़ से लिखना काम नहीं करता — कीबोर्ड का माइक इस्तेमाल करें", "micAllow": "ब्राउज़र की सेटिंग्स में माइक की इजाज़त दें", "translating": "अनुवाद हो रहा है…", "translate": "अनुवाद करें", "onShift": "शिफ्ट पर", "offShift": "शिफ्ट पर नहीं", "to": "किसको", "noPhrases": "अभी कोई तैयार मैसेज नहीं", "adminsOnly": "यहाँ सिर्फ़ मैनेजर लिखते हैं", "pushAsk": "इस फ़ोन पर नोटिफ़िकेशन चालू करें", "pushOn": "नोटिफ़िकेशन चालू हैं", "pushNo": "यहाँ नोटिफ़िकेशन काम नहीं करते। iPhone पर पहले साइट को होम स्क्रीन पर जोड़ें।", "pushBlocked": "नोटिफ़िकेशन बंद हैं। Chrome में: ⋮ → Settings → Site settings → Notifications → इस साइट को Allow करें।", "unreadTitle": "🔔 नए मैसेज", "supToday": "आज सुपरवाइज़र", "supTomorrow": "कल", "insteadOf": "की जगह", "rosterBtn": "🗓 सुपरवाइज़र का शेड्यूल", "shiftLegend": "सुपरवाइज़र (🟢 शिफ्ट पर · 🔴 शिफ्ट पर नहीं)", "previewOnly": "सिर्फ़ देखना, लिख नहीं सकते", "gStart": "👋 यहाँ से शुरू करें", "gInfo": "📌 नियम और जानकारी (पढ़ें)", "gAsk": "💬 सवाल और जवाब", "gTopic": "💬 विषय (यहाँ लिख सकते हैं)", "gShift": "सुपरवाइज़र (🟢 शिफ्ट पर · 🔴 शिफ्ट पर नहीं)", "work": "काम", "break": "ब्रेक", "sending": "भेज रहे हैं", "sent": "भेज दिया", "failed": "नहीं गया", "retry": "फिर से", "queued": "इंटरनेट नहीं है — कनेक्शन आते ही भेज देंगे", "read": "देखा", "noReadsYet": "अभी किसी ने नहीं देखा", "myShift": "मेरी शिफ्ट", "now": "अभी", "until": "तक", "inTime": "बाक़ी", "noShift": "जल्दी कोई शिफ्ट नहीं", "h": "घं", "m": "मि", "original": "असली", "backBtn": "✅ मैं अपनी जगह पर हूँ", "onBreak": "☕ ब्रेक", "left": "बचे", "late": "⏰ देर", "leaveEarly": "🏠 मुझे जल्दी जाना है", "leaveTitle": "आपको जल्दी क्यों जाना है?", "sick": "तबीयत ठीक नहीं", "pain": "दर्द हो रहा है", "family": "घर की परेशानी", "other": "और कुछ", "comment": "कमेंट (कीबोर्ड का माइक इस्तेमाल कर सकते हैं)", "sendReq": "सुपरवाइज़र को भेजें", "reqSent": "आपके सुपरवाइज़र को आपकी रिक्वेस्ट मिल गई", "backOk": "बढ़िया! आप अपनी जगह पर हैं", "words": "📖 यूक्रेनी शब्द", "wordsHint": "ये यूक्रेनी शब्द सीखें। सुनने के लिए 🔊 दबाएँ।", "c_people": "👤 लोग", "c_products": "🥛 प्रोडक्ट", "c_actions": "🧹 काम", "c_places": "🚪 जगहें", "c_numbers": "🔢 नंबर", "c_words": "💬 रोज़ के शब्द"},
};

// Назви розділів тамільською (за українською назвою)
const CHAT_TA = {
  "Як користуватися": "GoChat app எப்படி use பண்றது", "Як користуватися програмою Гочат": "GoChat app எப்படி use பண்றது", "Розклад": "Shift அட்டவணை", "Інформація": "தகவல்",
  "Безпека та правила": "பாதுகாப்பு & விதிகள்", "Гуртожиток": "Hostel", "Документи": "ஆவணங்கள்",
  "Питання і відповіді": "கேள்வி & பதில்", "Спільний чат": "எல்லாருக்கும் Chat", "Для вашого відома": "உங்க கவனத்துக்கு", "Зарплата": "சம்பளம்", "Чат з водієм": "Driver-ஓட chat", "Правила розкладу": "Schedule விதிகள்", "Важливо: що нового": "முக்கியம்: புதுசா என்ன", "Скарги": "புகார்கள்", "Чат з Олександром (рекрутер)": "Oleksandr-ஓட chat (recruiter)", "Знайомство": "அறிமுகம்", "Твоя робота: вантажник": "உங்க வேலை: Loader", "Їжа": "சாப்பாடு", "Поломки": "பழுது / Breakdowns", "Здоров'я": "உடல்நலம் / Health",
};

const CHAT_HI = {
  "Як користуватися": "GoChat कैसे इस्तेमाल करें", "Як користуватися програмою Гочат": "GoChat कैसे इस्तेमाल करें", "Розклад": "शिफ्ट का शेड्यूल",
  "Інформація": "जानकारी", "Безпека та правила": "सुरक्षा और नियम", "Гуртожиток": "हॉस्टल", "Документи": "डॉक्यूमेंट",
  "Питання і відповіді": "सवाल और जवाब", "Спільний чат": "सबका चैट", "Для вашого відома": "आपकी जानकारी के लिए", "Зарплата": "सैलरी",
  "Чат з водієм": "ड्राइवर के साथ चैट", "Правила розкладу": "शेड्यूल के नियम", "Важливо: що нового": "ज़रूरी: क्या नया है", "Скарги": "शिकायतें",
  "Чат з Олександром (рекрутер)": "Oleksandr के साथ चैट (रिक्रूटर)", "Знайомство": "परिचय", "Твоя робота: вантажник": "आपका काम: लोडर",
  "Їжа": "खाना", "Поломки": "खराबी / Breakdowns", "Здоров'я": "सेहत / Health",
};

const S = {
  me: null, profiles: {}, chat: null, members: [], messages: [], reactions: new Map(), reads: new Map(),
  presence: [], phrases: [], mentions: [], channel: null, timer: null, speakingId: null, firstOpen: true,
  myPresence: [], real: null, myBreaks: [], breaks: [], events: [], meChannel: null,
};
const REASONS = { sick: "I feel sick", pain: "I have pain", family: "Family problem", other: "Other reason" };

const t = (k) => (TXT[S.me?.lang] ?? TXT.en)[k] ?? TXT.en[k] ?? k;
const isAdmin = () => S.me?.role === "admin";
const isUk = () => S.me?.lang === "uk";
const appEl = document.getElementById("app");
// replaceChildren без порожніх місць (null/false не мають з'являтися як текст)
const app = {
  replaceChildren: (...kids) => {
    appEl.replaceChildren(...[viewAsBar(), ...kids].flat(Infinity).filter((k) => k != null && k !== false));
    // у чаті: екран фіксованої висоти, гортається тільки список повідомлень, поле вводу завжди внизу
    appEl.classList.toggle("chatmode", !!appEl.querySelector(".msgs"));
    fitHeight();
  },
};

// Висота екрана з урахуванням клавіатури телефона
function fitHeight() {
  if (!appEl.classList.contains("chatmode")) { appEl.style.height = ""; return; }
  const vv = window.visualViewport;
  appEl.style.height = `${Math.round(vv ? vv.height : window.innerHeight)}px`;
  if (vv) window.scrollTo(0, 0);
}
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    const list = document.querySelector(".msgs");
    const atEnd = list && list.scrollHeight - list.scrollTop - list.clientHeight < 120;
    fitHeight();
    if (atEnd) toBottom(true);
  });
}

/** Прокрутити чат донизу: завжди (force) або якщо людина й так була внизу */
function toBottom(force = false) {
  const list = document.querySelector(".msgs");
  if (!list) return;
  const near = list.scrollHeight - list.scrollTop - list.clientHeight < 200;
  if (!force && !near) return;
  const go = () => { list.scrollTop = list.scrollHeight; };
  go();
  requestAnimationFrame(go);
  setTimeout(go, 150);
}

// Режим «перегляд як» (тільки адміністратор і тільки тестові люди): кожна вкладка — своя людина
function viewAsBar() {
  if (!S.real || !S.me || S.real.id === S.me.id) return null;
  return h("div", { class: "viewas" }, `👁 Очима: ${S.me.display_name} (${ROLE_NAMES[S.me.role]}, ${LANG_SHORT[S.me.lang]})${S.preview ? " · лише перегляд" : ""}`,
    h("button", { type: "button", onclick: () => { sessionStorage.removeItem("actAs"); location.href = location.pathname; } }, "✕ вийти"));
}

// ---------- маленькі помічники ----------

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") el.className = v;
    else if (k === "value") el.value = v;
    else if (k === "checked") el.checked = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function icon(name, size = 20) {
  const paths = {
    speaker: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  };
  const span = document.createElement("span");
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  return span;
}

let toastTimer;
function toast(msg, ms = 3000) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

async function callFn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).error ?? msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return data;
}

const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};

// Подвійні імена: українці бачать українське, індійці — англійське (або латиницю з кирилиці)
const nameOf = (id) => {
  const p = S.profiles[id];
  if (!p) return "?";
  if (isUk()) return p.name_uk || p.display_name;
  const n = p.name_en || p.display_name;
  return /[а-яіїєґ]/i.test(n) ? latin(n) : n;
};

function initials(id) {
  return nameOf(id).replace(/[^\p{L}\s]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
}

/** Кружечок з фото (або ініціалами); натиснути — фото на весь екран */
function avatar(id, size = 32) {
  const url = S.profiles[id]?.avatar_url;
  const el = h("span", { class: "ava", style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px`,
    role: url ? "button" : null, tabindex: url ? "0" : null, "aria-label": url ? `Фото ${nameOf(id)}` : null },
  url ? h("img", { src: url, alt: "" }) : initials(id));
  if (url) {
    const open = (e) => { e.stopPropagation(); showPhoto(id); };
    el.addEventListener("click", open);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") open(e); });
  }
  return el;
}

function showPhoto(id) {
  const box = h("div", { class: "lightbox", role: "dialog", "aria-label": nameOf(id) },
    h("img", { src: S.profiles[id].avatar_url, alt: nameOf(id) }),
    h("div", { class: "lbname" }, nameOf(id)));
  box.addEventListener("click", () => box.remove());
  document.body.append(box);
}
const fmt = (iso, opts) => new Intl.DateTimeFormat(isUk() ? "uk-UA" : S.me?.lang === "ta" ? "ta-IN" : "en-GB", { timeZone: TZ, hourCycle: "h23", ...opts }).format(new Date(iso));
const time = (iso) => fmt(iso, { hour: "2-digit", minute: "2-digit" });
const day = (iso) => fmt(iso, { day: "2-digit", month: "2-digit" });
const sameDay = (a, b) => day(a) === day(b);
const chatName = (c) => (isUk() ? c.name : (S.me?.lang === "ta" && CHAT_TA[c.name]) || (S.me?.lang === "hi" && CHAT_HI[c.name]) || c.name_en || c.name);

function dur(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  const hh = Math.floor(mins / 60);
  return hh ? `${hh} ${t("h")} ${mins % 60} ${t("m")}` : `${mins} ${t("m")}`;
}

function isGreenIn(rows, uid, now = Date.now()) {
  return rows.some((p) => p.user_id === uid && Date.parse(p.starts_at) <= now && Date.parse(p.ends_at) > now);
}
const isGreen = (uid) => isGreenIn(S.presence, uid);

const TRANSLIT = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch",
  ш: "sh", щ: "shch", ь: "", ю: "yu", я: "ya", "'": "", "’": "",
};
function latin(s) {
  return [...s].map((ch) => {
    const low = ch.toLowerCase();
    if (!(low in TRANSLIT)) return ch;
    const r = TRANSLIT[low];
    return ch === low ? r : r.charAt(0).toUpperCase() + r.slice(1);
  }).join("");
}

// ---------- озвучка ----------

// ---------- озвучка ----------
// Спершу голос Soniox (однаковий на всіх телефонах, є тамільська й українська),
// якщо не вийшло — вбудований голос телефона.
const TTS_CACHE = new Map();
let ttsKey = null; // { key, until }
const SILENT_MP3 = "data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAABgAAAykAWlpaWlpaWlpaWlpaWlpaWnt7e3t7e3t7e3t7e3t7e3t7nJycnJycnJycnJycnJycnL29vb29vb29vb29vb29vb293t7e3t7e3t7e3t7e3t7e3t7/////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQCowAAAAAAAAMpso+sIAAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=";
let ttsAudio = null;

function stopSpeaking() {
  try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  if (ttsAudio) { try { ttsAudio.pause(); } catch { /* ignore */ } }
  document.querySelectorAll(".speak.on").forEach((b) => b.classList.remove("on"));
  S.speakingId = null;
}

async function sonioxSpeech(text, lang) {
  const k = `${lang}|${text}`;
  if (TTS_CACHE.has(k)) return TTS_CACHE.get(k);
  if (!ttsKey || ttsKey.until < Date.now()) {
    const r = await callFn("stt-key", {});
    ttsKey = { key: r.api_key, until: Date.now() + 45000 };
  }
  const res = await fetch("https://tts-rt.soniox.com/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ttsKey.key}` },
    body: JSON.stringify({ model: "tts-rt-v2", language: lang, voice: "Adrian", text, audio_format: "mp3" }),
  });
  if (!res.ok) throw new Error(`tts ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  TTS_CACHE.set(k, url);
  return url;
}

function speak(id, text, lang, btn, rate = 1) {
  text = text.replace(/́/g, "");
  if (S.speakingId === id) { stopSpeaking(); return; }
  stopSpeaking();
  S.speakingId = id;
  btn.classList.add("on");
  const done = () => { if (S.speakingId === id) S.speakingId = null; btn.classList.remove("on"); };

  // iPhone дозволяє звук тільки після дотику: «розблоковуємо» плеєр одразу
  if (!ttsAudio) ttsAudio = new Audio();
  if (S.ttsMode !== "browser") {
    ttsAudio.src = SILENT_MP3;
    ttsAudio.play().catch(() => {});
    sonioxSpeech(text, lang).then((url) => {
      if (S.speakingId !== id) return;
      ttsAudio.src = url;
      ttsAudio.playbackRate = rate;
      ttsAudio.onended = done;
      ttsAudio.onerror = done;
      return ttsAudio.play();
    }).catch((e) => {
      console.warn("tts", e);
      S.ttsMode = "browser"; // Soniox недоступний — далі тільки голос телефона
      if (S.speakingId === id) browserSpeak(text, lang, rate, done);
    });
    return;
  }
  browserSpeak(text, lang, rate, done);
}

function browserSpeak(text, lang, rate, done) {
  const synth = window.speechSynthesis;
  if (!synth) { done(); return toast(t("noVoice")); }
  const code = SPEECH[lang] ?? lang;
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang.replace("_", "-") === code)
    ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang));
  if (voices.length && !voice) { done(); return toast(t("noVoice")); }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = code;
  u.rate = rate;
  if (voice) u.voice = voice;
  u.onend = done; u.onerror = done;
  synth.speak(u);
}

function speakBtn(id, text, lang, small = false, rate = 1) {
  const btn = h("button", { class: `speak${small ? " small" : ""}`, type: "button", "aria-label": `🔊 ${LANG_NAMES[lang] ?? lang}` },
    icon("speaker", small ? 16 : 18));
  btn.addEventListener("click", () => speak(id, text, lang, btn, rate));
  return btn;
}

/** Голосовий ввід у поле: спершу Soniox, якщо його не підключено — вбудований у браузер */
function attachMic(btn, field, lang) {
  let session = null;
  let active = false;   // мікрофон зараз слухає
  let userStop = false; // людина сама натиснула «стоп» або надіслала
  let bar = null, tick = null, t0 = 0, heard = false;
  const hideBar = () => { clearInterval(tick); tick = null; bar?.remove(); bar = null; };
  // Смужка над полем: «Зачекайте…» → «🔴 Слухаю 0:12» — видно, що мікрофон справді пише
  const showBar = (state) => {
    const compose = field.closest(".compose");
    if (!compose) return;
    if (!bar) { bar = h("div", { class: "micbar" }); compose.prepend(bar); }
    bar.className = `micbar ${state}`;
    if (state === "wait") bar.textContent = t("micWait");
    else if (state === "finish") { clearInterval(tick); bar.textContent = t("micFinish"); }
    else {
      t0 = Date.now();
      const draw = () => { const sec = Math.floor((Date.now() - t0) / 1000); if (bar) bar.textContent = `${t("micListen")} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
      draw(); clearInterval(tick); tick = setInterval(draw, 1000);
    }
  };
  const done = (why) => {
    if (why === "hand") userStop = true; // людина сама почала виправляти — це не збій
    const unexpected = active && !userStop && heard;
    const neverStarted = active && !userStop && !heard;
    active = false; session = null;
    btn.classList.remove("on");
    hideBar();
    if (unexpected) { // вимкнувся сам (мережа, ліміт часу) — сказати про це, щоб людина не говорила в порожнечу
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* ignore */ }
      toast(t("micStopped"), 7000);
    } else if (neverStarted && !document.getElementById("toast")?.classList.contains("show")) toast(t("micNo"));
  };
  // Зупинити й від'єднати від поля (після надсилання мікрофон нічого не дописує)
  btn.stopMic = () => { userStop = true; if (session) { session.stop(true); session = null; } active = false; btn.classList.remove("on"); hideBar(); };
  btn.addEventListener("click", async () => {
    if (session) { userStop = true; showBar("finish"); session.stop(); return; }
    if (active) return; // ще під'єднується
    userStop = false; active = true;
    btn.classList.add("on");
    showBar("wait");
    heard = false;
    const ready = () => { heard = true; showBar("rec"); };
    if (S.sttMode !== "browser") {
      try {
        session = await sonioxStart(field, lang, done, ready);
        return;
      } catch (e) {
        if (e.message === "no_key") S.sttMode = "browser";
        else if (e.name === "NotAllowedError") { userStop = true; done(); return toast(t("micAllow")); }
        else console.warn("soniox", e);
      }
    }
    session = browserMic(field, lang, done, ready);
  });
  return btn;
}

/** Під час диктування поле росте й показує останні слова */
function followDictation(field) {
  field.scrollTop = field.scrollHeight;
}

/** Прибрати «е-е», «м-м» — звуки-паузи, які розпізнавання записує як слова */
const cleanFillers = (x) => x
  .replace(/(^|[\s,(])(?:е+-е+|е+-м+|м+-м+|е{3,}|м{3,}|а+-а+|uh+|um+|hmm+)(?=[\s,.!?)]|$),?/gi, "$1")
  .replace(/\s+([,.!?])/g, "$1").replace(/,\s*,/g, ",").replace(/\s{2,}/g, " ");

/** Людина сама почала виправляти текст — мікрофон зупиняється і більше нічого не переписує */
function stopOnHandEdit(field, detach) {
  const h2 = (e) => { if (e.isTrusted) detach(); };
  field.addEventListener("beforeinput", h2);
  field.addEventListener("keydown", h2);
  return () => { field.removeEventListener("beforeinput", h2); field.removeEventListener("keydown", h2); };
}

function browserMic(field, lang, onEnd, onReady) {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) { onEnd(); toast(t("micNo")); return null; }
  const rec = new Rec();
  rec.lang = SPEECH[lang] ?? "uk-UA";
  rec.interimResults = false;
  const base = field.value ? `${field.value} ` : "";
  let detached = false;
  rec.onresult = (e) => {
    if (detached) return;
    // замінюємо, а не дописуємо: деякі телефони присилають той самий результат кілька разів
    const said = Array.from(e.results).map((r) => r[0].transcript).join(" ");
    field.value = cleanFillers(base + said);
    field.dispatchEvent(new Event("input"));
    followDictation(field);
  };
  let why;
  const unhook = stopOnHandEdit(field, () => { if (!detached) { detached = true; why = "hand"; try { rec.stop(); } catch { /* ignore */ } } });
  rec.onstart = () => onReady?.();
  rec.onerror = () => { if (!detached) toast(t("micNo")); };
  rec.onend = () => { unhook(); onEnd(why); };
  rec.start();
  return { stop: (detach) => { if (detach) detached = true; try { rec.stop(); } catch { /* ignore */ } } };
}

// Мікрофон → 16-бітний звук шматками по ~0,1 с (однаково в Chrome, Safari й китайських браузерах)
const PCM_WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.b=[];this.n=0}
process(i){const c=i[0]&&i[0][0];if(c){const o=new Int16Array(c.length);for(let k=0;k<c.length;k++){const v=Math.max(-1,Math.min(1,c[k]));o[k]=v<0?v*32768:v*32767}
this.b.push(o);this.n+=o.length;if(this.n>=sampleRate/10){const r=new Int16Array(this.n);let p=0;for(const x of this.b){r.set(x,p);p+=x.length}this.b=[];this.n=0;this.port.postMessage(r.buffer,[r.buffer])}}return true}}
registerProcessor('pcm',P);`;

async function sonioxStart(field, lang, onEnd, onReady) {
  // звук створюємо одразу під час натискання — інакше iPhone його не вмикає
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume().catch(() => {});
  let api_key;
  try { ({ api_key } = await callFn("stt-key", {})); }
  catch { ctx.close().catch(() => {}); throw new Error("no_key"); }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); }
  catch (e) { ctx.close().catch(() => {}); throw e; }
  const src = ctx.createMediaStreamSource(stream);
  const ws = new WebSocket("wss://stt-rt.soniox.com/transcribe-websocket", ["soniox-api-key", api_key]);
  ws.binaryType = "arraybuffer";

  const base = field.value ? `${field.value} ` : "";
  let finalText = "";
  let ended = false;
  let detached = false; // після надсилання — більше нічого не пишемо в поле
  const queue = [];
  const sendAudio = (buf) => {
    if (ws.readyState === 1 && !queue.length) ws.send(buf);
    else if (ws.readyState <= 1) queue.push(buf);
  };

  let node;
  if (ctx.audioWorklet) {
    const url = URL.createObjectURL(new Blob([PCM_WORKLET], { type: "application/javascript" }));
    await ctx.audioWorklet.addModule(url);
    node = new AudioWorkletNode(ctx, "pcm");
    node.port.onmessage = (e) => sendAudio(e.data);
  } else {
    node = ctx.createScriptProcessor(4096, 1, 1); // старі браузери
    node.onaudioprocess = (e) => {
      const c = e.inputBuffer.getChannelData(0);
      const o = new Int16Array(c.length);
      for (let k = 0; k < c.length; k++) { const v = Math.max(-1, Math.min(1, c[k])); o[k] = v < 0 ? v * 32768 : v * 32767; }
      sendAudio(o.buffer);
    };
  }
  src.connect(node);
  node.connect(ctx.destination);

  const stopAudio = () => {
    try { src.disconnect(); node.disconnect(); } catch { /* ignore */ }
    stream.getTracks().forEach((tr) => tr.stop());
    ctx.close().catch(() => {});
  };
  let unhook = () => {};
  let why;
  const cleanup = () => {
    if (ended) return;
    ended = true;
    unhook();
    clearTimeout(limit);
    stopAudio();
    try { ws.close(); } catch { /* ignore */ }
    onEnd(why);
  };

  // Слова заводу й імена — щоб краще розпізнавались
  const terms = [...new Set([
    ...Object.values(S.profiles).flatMap((p) => [p.name_uk, p.name_en, p.display_name]),
    "склад", "завсклад", "капте́рка", "фасувати", "сметана", "творог", "supervisor",
    "மேம்", "Madam", "night shift", "day shift", "நைட் ஷிப்ட்", "காய்கறி", "Olya மேம்",
    "charge", "சார்ஜ்", "empty", "hot water", "face scan", "hostel", "cold room", "galoshes", "second-hand",
    "Hoshcha", "Гоща", "Rivne", "Рівне", "Moldova", "Молдова", "மால்டோவா", "Chisinau", "Bihar",
    "палети", "піддон", "холодильна камера", "кришки", "ящики", "коробки", "Мадам",
  ].filter(Boolean).map((x) => x.replace(/́/g, "")))].slice(0, 200);

  ws.onopen = () => {
    ws.send(JSON.stringify({
      model: "stt-rt-v6",
      audio_format: "pcm_s16le",
      sample_rate: ctx.sampleRate,
      num_channels: 1,
      // Тільки своя мова: в українця — лише українська, у працівника — тамільська (+англійські слова).
      // Так чужа мова поруч (хтось говорить збоку) не потрапляє в текст.
      language_hints: lang === "uk" ? ["uk"] : [lang, "en"],
      ...(store.get("sxNoStrict") ? {} : { language_hints_strict: true }),
      context: { general: [{ key: "domain", value: "dairy factory work chat" }], terms },
    }));
    for (const b of queue.splice(0)) ws.send(b);
    onReady?.();
  };
  ws.onmessage = (e) => {
    let r;
    try { r = JSON.parse(e.data); } catch { return; }
    if (r.error_code) {
      console.warn("soniox", r.error_code, r.error_message);
      if (/strict/i.test(r.error_message ?? "")) store.set("sxNoStrict", 1); // модель не вміє — наступного разу без цього
      toast(t("micNo")); cleanup(); return;
    }
    let partial = "";
    for (const tk of r.tokens ?? []) {
      if (!tk.text || tk.text.startsWith("<")) continue; // службові позначки
      if (tk.is_final) finalText += tk.text; else partial += tk.text;
    }
    if (!detached) {
      field.value = cleanFillers((base + finalText + partial).replace(/\s+/g, " ").trimStart());
      field.dispatchEvent(new Event("input"));
      followDictation(field);
    }
    if (r.finished) cleanup();
  };
  ws.onerror = () => cleanup();
  ws.onclose = () => cleanup();

  const stop = (detach) => {
    if (detach) { detached = true; stopAudio(); cleanup(); return; }
    stopAudio();
    if (ws.readyState === 1) { ws.send(""); setTimeout(cleanup, 4000); } // порожнє повідомлення = кінець
    else cleanup();
  };
  unhook = stopOnHandEdit(field, () => { why = "hand"; stop(true); });
  const limit = setTimeout(stop, 180000); // не більше 3 хвилин за раз (потім — повідомлення, що мікрофон вимкнувся)
  return { stop };
}

// ---------- вхід ----------

function renderLogin(errorText = "") {
  S.me = null;
  const login = h("input", { id: "login", autocomplete: "username", autocapitalize: "none", required: true });
  const pass = h("input", { id: "pass", type: "password", autocomplete: "current-password", required: true, style: "flex:1;min-width:0" });
  const err = h("div", { class: "err" }, errorText);
  const form = h("form", { class: "card form" },
    h("label", { for: "login" }, "Login / Логін", login),
    h("label", { for: "pass" }, "Password / Пароль",
      h("div", { style: "display:flex;gap:8px" }, pass,
        h("button", { type: "button", class: "btn light", "aria-label": "Show password / Показати пароль",
          onclick: () => { pass.type = pass.type === "password" ? "text" : "password"; } }, "👁"))),
    err,
    h("button", { class: "btn", type: "submit" }, "Sign in / Увійти"));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    const l = login.value.trim().toLowerCase();
    const email = l.includes("@") ? l : `${l}@${LOGIN_DOMAIN}`;
    // Великі й малі літери в паролі не важливі (паролі зберігаються малими); старі паролі — як введено
    const typed = pass.value.trim();
    let { error } = await sb.auth.signInWithPassword({ email, password: typed.toLowerCase() });
    if (error && typed !== typed.toLowerCase()) ({ error } = await sb.auth.signInWithPassword({ email, password: typed }));
    if (error) err.textContent = "Wrong login or password / Неправильний логін або пароль";
    else start();
  });
  app.replaceChildren(
    h("div", { class: "top" }, h("div", { class: "grow" }, h("h1", {}, "GoChat"), h("div", { class: "sub" }, "Гощаночка"))),
    h("div", { class: "page" }, h("img", { src: "gochat-icon-192.png", alt: "GoChat", class: "loginlogo" }), form));
}

async function loadProfiles() {
  const { data } = await sb.from("profiles").select("*").order("display_name");
  S.profiles = Object.fromEntries((data ?? []).map((p) => [p.id, p]));
}

const ALL_LANGS = ["uk", "ta", "ml", "hi", "en"];
async function loadSettings() {
  const { data } = await sb.from("app_settings").select("*");
  const v = (data ?? []).find((x) => x.key === "active_langs")?.value;
  S.activeLangs = v ? v.split(",").map((x) => x.trim()) : ALL_LANGS;
  if (!S.activeLangs.includes("uk")) S.activeLangs.push("uk");
  const js = (k, d) => { try { return JSON.parse((data ?? []).find((x) => x.key === k)?.value ?? "") ?? d; } catch { return d; } };
  S.roster = js("sup_roster", ROSTER_DEFAULT);
  S.subs = js("sup_subs", {});
  S.workSchedule = js("work_schedule", null);
  S.attendance = js("work_attendance", {});
  S.workSchedulePrev = js("work_schedule_prev", null);
  S.histFrom = js("history_from", {});
  S.jobsDone = js("jobs_done", []); // { user_id: ISO } — нові люди не бачать старих переписок
}

// ---------- 🗓 Графік завскладів: по черзі на добу (з 9:00 до 9:00), заміни ставить адміністрація ----------
const ROSTER_DEFAULT = { start: "2026-12-14", order: ["oksana", "lida", "lyuda"] }; // логіни, по черзі
const kyivDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
// «Робоча доба»: до 9:00 ранку ще триває вчорашня зміна
const shiftDay = (d = new Date()) => kyivDay(new Date(d.getTime() - SHIFT_START * 3600e3));
const addDays = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const byLogin = (login) => Object.values(S.profiles).find((p) => p.login === login);
function plannedSup(day) {
  const r = S.roster ?? ROSTER_DEFAULT;
  const n = r.order.length;
  const i = ((daysBetween(r.start, day) % n) + n) % n;
  return byLogin(r.order[i]) ?? null;
}
function dutySup(day = shiftDay()) {
  const planned = plannedSup(day);
  const sub = S.subs?.[day];
  const subP = sub?.sub ? S.profiles[sub.sub] : null;
  return { day, person: subP ?? planned, planned, isSub: !!subP };
}
function rosterLine() {
  const today = dutySup(), tomorrow = dutySup(addDays(today.day, 1));
  const fmtSup = (d) => d.person ? `${nameOf(d.person.id)}${d.isSub && d.planned ? ` (${t("insteadOf")} ${nameOf(d.planned.id)})` : ""}` : "—";
  return `🧑‍💼 ${t("supToday")}: ${fmtSup(today)} · ${t("supTomorrow")}: ${fmtSup(tomorrow)}`;
}

async function loadPhrases() {
  const { data } = await sb.from("phrases").select("*").order("sort").order("created_at");
  S.phrases = data ?? [];
}

async function loadMyPresence() {
  const { data } = await sb.from("shift_presence").select("*")
    .eq("user_id", S.me.id).gt("ends_at", new Date().toISOString()).order("starts_at");
  S.myPresence = data ?? [];
}

async function loadMyBreaks() {
  const { data } = await sb.from("breaks").select("*").eq("user_id", S.me.id).eq("status", "on_break").order("starts_at");
  S.myBreaks = data ?? [];
}

// ---------- моя перерва й ранній уход (працівник) ----------

const mmss = (ms) => {
  const sec = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
};

function breakSlot() {
  const slot = h("div", { class: "brkslot" });
  fillBreakSlot(slot);
  return slot;
}

function refreshBreakSlots() { document.querySelectorAll(".brkslot").forEach(fillBreakSlot); }

function fillBreakSlot(slot) {
  clearInterval(slot._timer);
  const b = S.myBreaks[S.myBreaks.length - 1];
  const now = Date.now();
  const cur = S.myPresence.find((p) => Date.parse(p.starts_at) <= now && Date.parse(p.ends_at) > now);
  const kids = [];
  if (b) {
    const label = h("div", { class: "brklabel" });
    const tick = () => {
      if (!label.isConnected && slot._started) return clearInterval(slot._timer);
      const left = Date.parse(b.planned_end) - Date.now();
      label.textContent = left > 0 ? `${t("onBreak")} · ${mmss(left)} ${t("left")}` : `${t("late")} · +${dur(-left)}`;
      slot.classList.toggle("lateb", left <= 0);
    };
    slot._started = false;
    tick();
    slot._started = true;
    slot._timer = setInterval(tick, 1000);
    kids.push(h("div", { class: "brk" }, label,
      h("button", { type: "button", class: "btn backbtn", onclick: () => imBack(b) }, t("backBtn"))));
  } else {
    slot.classList.remove("lateb");
  }
  if (S.me.role === "worker" && cur && !b) {
    kids.push(h("button", { type: "button", class: "leavebtn", onclick: () => renderLeave(cur) }, t("leaveEarly")));
  }
  slot.hidden = !kids.length;
  slot.replaceChildren(...kids);
}

async function imBack(b) {
  const { error } = await sb.from("breaks").update({ status: "back", back_at: new Date().toISOString() }).eq("id", b.id);
  if (error) return toast(error.message);
  S.myBreaks = S.myBreaks.filter((x) => x.id !== b.id);
  refreshBreakSlots();
  toast(t("backOk"));
}

function renderLeave(presence) {
  let reason = null;
  const comment = h("textarea", { id: "lvComment", rows: 3 });
  const send = h("button", { class: "btn", type: "button", disabled: true }, t("sendReq"));
  const pick = (k) => {
    reason = k;
    document.querySelectorAll(".reason").forEach((b) => b.classList.toggle("on", b.dataset.k === k));
    send.disabled = false;
  };
  send.addEventListener("click", async () => {
    send.disabled = true;
    await sendLeaveRequest(presence.chat_id, reason, comment.value.trim());
  });
  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, t("leaveEarly")))),
    h("div", { class: "page" },
      h("h2", {}, t("leaveTitle")),
      h("div", { class: "card form" },
        ["sick", "pain", "family", "other"].map((k) => h("button", { type: "button", class: "reason", "data-k": k, onclick: () => pick(k) }, t(k))),
        h("label", { for: "lvComment" }, t("comment"), comment),
        send)));
}

async function sendLeaveRequest(chatId, reasonKey, comment) {
  const reasonText = `${REASONS[reasonKey]}${comment ? ` — ${comment}` : ""}`;
  const { data: ev, error } = await sb.from("shift_events")
    .insert({ chat_id: chatId, user_id: S.me.id, kind: "leave_request", reason: reasonText, created_by: S.real?.id ?? S.me.id })
    .select().single();
  if (error) return toast(error.message);
  callFn("notify", { action: "event", event_id: ev.id }).catch(() => {});
  const { data: chat } = await sb.from("chats").select("*").eq("id", chatId).single();
  await openChat(chat);
  const body = `🏠 I need to leave the shift early. Reason: ${REASONS[reasonKey]}.${comment ? ` ${comment}` : ""}`;
  await queueMessage({ chat_id: chatId, sender_id: S.me.id, mentions: chat.supervisor_id ? [chat.supervisor_id] : [],
    kind: "text", lang: "en", body, translations: [] }, { needsTranslate: true, targets: targetLangs("en") });
  toast(t("reqSent"));
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  await loadProfiles();
  S.me = S.profiles[session.user.id] ?? null;
  S.real = S.me;
  const asParam = new URLSearchParams(location.search).get("as");
  if (asParam) { sessionStorage.setItem("actAs", asParam); history.replaceState(null, "", location.pathname); }
  const actAs = sessionStorage.getItem("actAs");
  if (S.me?.role === "admin" && actAs && S.profiles[actAs] && actAs !== S.me.id) {
    S.preview = !S.profiles[actAs].is_test; // справжні люди — лише перегляд
    S.me = S.profiles[actAs];
  }
  if (!S.me) {
    app.replaceChildren(h("div", { class: "page" },
      h("div", { class: "card" }, TXT.uk.noProfile, h("br"), TXT.en.noProfile),
      h("button", { class: "btn light", onclick: signOut }, "Exit / Вийти")));
    return;
  }
  document.documentElement.lang = SPEECH[S.me.lang] ?? "en";
  await Promise.all([loadPhrases(), loadMyPresence(), loadMyBreaks(), loadSettings(), loadNotifyPrefs()]);
  beat(true);
  if (S.meChannel) sb.removeChannel(S.meChannel);
  S.meChannel = sb.channel(`me-${S.me.id}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "breaks", filter: `user_id=eq.${S.me.id}` },
      async () => { await loadMyBreaks(); refreshBreakSlots(); })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => {
      if (S.chat || !document.querySelector(".chatlist") || p.new?.sender_id === S.me.id) return;
      clearTimeout(S.listTimer);
      S.listTimer = setTimeout(() => { if (!S.chat && document.querySelector(".chatlist")) renderChats(); }, 800);
    })
    .subscribe();
  flushOutbox();
  checkOnboard();
  markInstalled();
  if (needsLangPick()) return renderLangPick(true);
  renderChats();
}

// ---------- 🛠 Підготовлені зміни (Claude готує в коді, Наташа застосовує однією кнопкою з телефона) ----------
async function chatIdBy(field, value) {
  const { data } = await sb.from("chats").select("id").eq(field, value).maybeSingle();
  if (!data) throw new Error(`Немає розділу «${value}»`);
  return data.id;
}
async function postInfo(chatId, bodies, langs = ["ta", "hi", "en"]) {
  const ids = [];
  for (const body of bodies) {
    const res = await callFn("translate", { text: body, source: "uk", targets: langs });
    const id = crypto.randomUUID();
    const { error } = await sb.from("messages").insert({ id, chat_id: chatId, sender_id: S.real.id, kind: "info", lang: "uk", body, translations: res.translations });
    if (error) throw error;
    ids.push(id);
  }
  return ids;
}
const JOBS = [
  { id: "ann-2027-01", title: "📢 Оголошення: Jawed, зміни 24/12 год, утримання, зарплата (зі сповіщенням)", run: async () => {
    const chat = await chatIdBy("name_en", "Important: what's new");
    const ids = await postInfo(chat, [
      "⚠️ Зверніть увагу! Нова інформація.",
      "1. З 2 січня до вас приєднується новий працівник — Jawed. Він приїжджає 1 січня, а з 2 січня працює разом з вами.",
      "2. З 2 січня знову є 24-годинні зміни. Зміни по 24 години й по 12 годин поділені порівну між усіма трьома працівниками. Ми так зробили, щоб у кожного було якнайбільше годин — а отже, і грошей. Інакше стільки годин не виходить. Графік на січень — у розділі «Розклад».",
      "3. Спільні вихідні в січні: 1, 11 і 21 січня. 11 січня Naveenkumar і Elavarasan їдуть у податкову в Рівне (документи).",
      "4. Які є утримання із зарплати, написано в розділі «Зарплата», пункти 4–7: витрати на ваші документи і ваша частка за світло й воду. Точну суму утримань остаточно порахуємо, коли буде перша зарплата.",
      "5. Нагадуємо: зарплата рахується за місяць, з 1 по останнє число. Зарплату за попередній місяць видають з 6 по 8 число наступного місяця. За грудень (з 15 по 31 грудня) — з 6 по 8 січня.",
    ]);
    await callFn("notify", { action: "send", message_id: ids[0] });
  } },
  { id: "rule-unclear", title: "📌 Правило в «Як користуватися»: що означає «[…?]» у перекладі", run: async () => {
    await postInfo(await chatIdBy("name", "Як користуватися програмою Гочат"), [
      "Якщо в перекладі вашого повідомлення є «[…?]», значить якесь слово ви сказали нечітко, і переклад може бути неправильний. Програма одразу покаже вам попередження. Натисніть на своє повідомлення → «Як зрозуміють» і подивіться, чи вас правильно зрозуміли. Якщо ні — скажіть ще раз, чітко й повільно.",
      "⚡ Готові фрази: у чаті завсклада і в спільному чаті натисніть ⚡ — там є готові фрази з точним перекладом: «Я на місці», «Я закінчив», «Йду на перерву», «Можна випити чаю?», «Мені треба випити ліки» та інші. Вони перекладаються без помилок.",
    ]);
  } },
  { id: "salary-period", title: "💰 «Зарплата»: за який період рахується і коли видається", run: async () => {
    await postInfo(await chatIdBy("name", "Зарплата"), [
      "Зарплата рахується за місяць, з 1 по останнє число місяця. Зарплату за попередній місяць видають з 6 по 8 число наступного місяця.",
    ]);
  } },
  { id: "note-0111", title: "🗓 Розклад: 11 січня податкова — Naveenkumar і Elavarasan", run: async () => {
    const { data } = await sb.from("app_settings").select("value").eq("key", "work_schedule").single();
    const ws = JSON.parse(data.value);
    if (!ws.days?.["2027-01-11"]) throw new Error("У розкладі немає 11 січня");
    ws.days["2027-01-11"].onote = { uk: "Податкова в Рівному (документи): Naveenkumar і Elavarasan", en: "Tax office in Rivne (documents): Naveenkumar and Elavarasan",
      ta: "Rivne-ல Tax office (ஆவணங்கள்): Naveenkumar, Elavarasan", hi: "Rivne में टैक्स ऑफ़िस (डॉक्यूमेंट): Naveenkumar और Elavarasan" };
    const { error } = await sb.from("app_settings").upsert({ key: "work_schedule", value: JSON.stringify(ws) });
    if (error) throw error;
    S.workSchedule = ws;
  } },
  { id: "phrases-workers", title: "⚡ Готові фрази для працівників (чай, ліки, туалет, «я закінчив»…)", run: async () => {
    await loadPhrases();
    const have = new Set(S.phrases.map((p) => p.uk));
    const todo = DEFAULT_PHRASES.filter(([, , uk]) => !have.has(uk));
    for (const [i, [audience, category, uk]] of todo.entries()) {
      const translations = await translatePhrase(uk);
      const { error } = await sb.from("phrases").insert({ uk, audience, category, translations, sort: S.phrases.length + i });
      if (error) throw error;
    }
    await loadPhrases();
  } },
  { id: "ratings-visible", title: "⭐ Працівники бачать свої оцінки в «Розклад» (кожен — тільки свої)", run: async () => {
    const { error } = await sb.from("app_settings").upsert({ key: "ratings_visible", value: "true" });
    if (error) throw error;
  } },
  { id: "rule-ratings", title: "📌 «Як користуватися»: де працівник бачить свою оцінку", run: async () => {
    await postInfo(await chatIdBy("name", "Як користуватися програмою Гочат"), [
      "⭐ Після кожної зміни завсклад ставить вам оцінку від 1 до 5. Її видно в «Розклад» біля вашого імені в той день: 5 — зелений квадратик, 3 — помаранчевий, 1 — червоний. Натисніть на цифру, щоб побачити коментар завсклада.",
    ]);
  } },
];

function jobsCard() {
  if (S.preview || S.real?.login !== "natasha") return null;
  const todo = JOBS.filter((j) => !S.jobsDone.includes(j.id));
  if (!todo.length) return null;
  const status = h("div", { class: "lbl" });
  const btn = h("button", { class: "applybtn", type: "button", onclick: async () => {
    btn.disabled = true;
    for (const j of todo) {
      status.textContent = `⏳ ${j.title}…`;
      try {
        await j.run();
        S.jobsDone = [...S.jobsDone, j.id];
        await sb.from("app_settings").upsert({ key: "jobs_done", value: JSON.stringify(S.jobsDone) });
      } catch (e) {
        status.textContent = `⚠️ ${j.title}: ${e.message ?? e}. Напишіть Claude.`;
        btn.disabled = false;
        return;
      }
    }
    toast("✅ Усе застосовано", 3000);
    renderChats();
  } }, `✅ Застосувати (${todo.length})`);
  return h("div", { class: "card jobs" },
    h("strong", {}, "🛠 Підготовлені зміни від Claude"),
    h("ul", {}, todo.map((j) => h("li", {}, j.title))),
    btn, status);
}

// ---------- 🌐 вибір мови: новий працівник при першому вході (і потім у ⚙️) ----------
const PICK_LANGS = ["hi", "en", "ta", "uk"];
function needsLangPick() {
  return !S.preview && S.real?.id === S.me.id && S.me.role === "worker" && !S.np?.lang_ok
    && Date.parse(S.me.created_at) > Date.parse("2026-12-30T00:00:00Z");
}

function welcomeLines(l) {
  const n = S.me.name_en ?? S.me.display_name;
  const W = {
    en: [`👋 Welcome to GoChat, ${n}!`, "GoChat is our work app. Here you talk with your supervisor and the managers, see your work schedule, the rules and your pay.",
      "Every message is translated into your language. You can speak or type. Check your language below and press OK."],
    hi: [`👋 GoChat में आपका स्वागत है, ${n}!`, "GoChat हमारा काम का ऐप है। यहाँ आप अपने सुपरवाइज़र और मैनेजर से बात करते हैं, अपना काम का शेड्यूल, नियम और सैलरी देखते हैं।",
      "हर मैसेज आपकी भाषा में अनुवाद होता है। आप बोल सकते हैं या लिख सकते हैं। नीचे अपनी भाषा देखें और OK दबाएँ।"],
    ta: [`👋 GoChat-க்கு வரவேற்கிறோம், ${n}!`, "GoChat நம்ம வேலை app. இங்க உங்க supervisor, manager கூட பேசலாம், உங்க shift அட்டவணை, விதிகள், சம்பளம் பார்க்கலாம்.",
      "ஒவ்வொரு மெசேஜும் உங்க மொழியில மொழிபெயர்க்கப்படும். பேசலாம், எழுதலாம். கீழ உங்க மொழியை பார்த்து OK அழுத்துங்க."],
    uk: [`👋 Вітаємо в GoChat, ${n}!`, "GoChat — наша робоча програма: спілкування із завскладом і керівниками, розклад змін, правила й зарплата.",
      "Кожне повідомлення перекладається вашою мовою. Можна говорити або писати. Перевірте мову нижче й натисніть OK."],
  };
  return W[l] ?? W.en;
}

function renderLangPick(first = false) {
  leaveChat();
  let pick = S.me.lang;
  const opts = PICK_LANGS.map((l) => {
    const b = h("button", { type: "button", class: `langopt${l === pick ? " on" : ""}`, onclick: () => {
      pick = l; document.querySelectorAll(".langopt").forEach((x) => x.classList.toggle("on", x === b));
    } }, h("span", { class: "tick" }, "✓"), LANG_NAMES[l]);
    return b;
  });
  const ok = h("button", { class: "btn", type: "button", onclick: async () => {
    ok.disabled = true;
    const { error } = await sb.rpc("set_my_lang", { l: pick });
    if (error) { ok.disabled = false; return toast(`⚠️ ${error.message}`); }
    await saveNotifyPrefs({ lang_ok: true }, true);
    app.replaceChildren(h("div", { class: "page langpick" },
      h("div", { class: "card" }, h("h2", {}, "✅ OK"), h("p", {}, "GoChat will restart now in your language."))));
    setTimeout(() => location.reload(), 1500);
  } }, "OK");
  app.replaceChildren(
    first ? null : h("div", { class: "top" },
      h("button", { onclick: renderSettings, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, "🌐 Language"))),
    h("div", { class: "page langpick" },
      first ? h("div", { class: "card" }, ...welcomeLines(S.me.lang).map((x, i) => h(i ? "p" : "h2", {}, x)),
        S.me.lang !== "en" ? h("details", { class: "sub" }, h("summary", {}, "English"),
          ...welcomeLines("en").map((x) => h("p", {}, x))) : null) : null,
      h("h2", {}, "Choose your language"),
      h("p", { class: "sub" }, "अपनी भाषा चुनें · உங்க மொழியை தேர்ந்தெடுங்க · Оберіть мову"),
      h("div", { class: "langlist" }, opts),
      ok));
}

// Програму відкрили з іконки на головному екрані — запам'ятати (для Реєстру)
async function markInstalled() {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (!standalone || S.me.installed_at || (S.real && S.real.id !== S.me.id)) return;
  const { error } = await sb.rpc("mark_installed");
  if (!error) S.me.installed_at = new Date().toISOString();
}

async function signOut() {
  leaveChat();
  await sb.auth.signOut({ scope: "local" }); // вийти тільки на цьому пристрої
  renderLogin();
}

// ---------- сповіщення на телефон ----------

function pushSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function b64ToBytes(b64) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function enablePush() {
  if (!pushSupported()) return toast(t("pushNo"));
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return toast(t("pushNo"));
    const reg = await navigator.serviceWorker.ready;
    const { publicKey } = await callFn("notify", { action: "key" });
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
    await callFn("notify", { action: "subscribe", subscription: sub.toJSON() });
    toast(t("pushOn"));
    checkOnboard();
    document.querySelector(".pushbar")?.remove();
  } catch (e) {
    console.error(e);
    toast(t("pushNo"));
  }
}

function pushBar() {
  if (!pushSupported()) return h("div", { class: "pushbar off" }, "🔕 ", t("pushNo"));
  if (Notification.permission === "granted") {
    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      if (sub) callFn("notify", { action: "subscribe", subscription: sub.toJSON() }).catch(() => {});
      else enablePush();
    });
    return null;
  }
  if (Notification.permission === "denied") return h("div", { class: "pushbar off" }, "🔕 ", t("pushBlocked"));
  return h("button", { class: "pushbar", type: "button", onclick: enablePush }, "🔔 ", t("pushAsk"));
}

// ---------- «Почніть тут»: інструкція й розклад угорі, доки людина не ознайомилась (+7 днів) ----------

const isStartChat = (c) => c.kind === "info" && (c.sort ?? 99) <= 2;
const isHowto = (c) => c.kind === "info" && c.sort === 1;     // «Як користуватися»
const isSchedule = (c) => c.kind === "info" && c.sort === 2;  // «Розклад» (графік змін) — завжди першим
const isCommon = (c) => c.audience === "common";               // «Спільний чат» — одразу після «Розкладу»
const startPinned = () => !S.me.onboarded_at || Date.now() - Date.parse(S.me.onboarded_at) < 7 * 24 * 3600 * 1000;

async function checkOnboard() {
  if (S.me.onboarded_at || (S.real && S.real.id !== S.me.id)) return;
  const readHowto = store.get(`howto:${S.me.id}`);
  const pushOn = "Notification" in window && Notification.permission === "granted";
  if (!readHowto || !pushOn) return;
  const { error } = await sb.rpc("mark_onboarded");
  if (!error) S.me.onboarded_at = new Date().toISOString();
}

// ---------- табло: годинник, погода, моя зміна ----------

const WEATHER_ICONS = [
  [[0], "☀️"], [[1, 2], "🌤️"], [[3], "☁️"], [[45, 48], "🌫️"], [[51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82], "🌧️"],
  [[71, 73, 75, 77, 85, 86], "❄️"], [[95, 96, 99], "⛈️"],
];

async function weather() {
  const cached = store.get("weather");
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${GOSHCHA.lat}&longitude=${GOSHCHA.lon}&current=temperature_2m,weather_code&timezone=Europe%2FKyiv`;
    const d = await fetch(url).then((r) => r.json());
    const code = d.current.weather_code;
    const w = { at: Date.now(), temp: Math.round(d.current.temperature_2m), icon: WEATHER_ICONS.find(([c]) => c.includes(code))?.[1] ?? "🌡️" };
    store.set("weather", w);
    return w;
  } catch {
    return cached;
  }
}

function shiftLine() {
  const now = Date.now();
  const cur = S.myPresence.find((p) => Date.parse(p.starts_at) <= now && Date.parse(p.ends_at) > now);
  if (cur) return `🟢 ${t("myShift")}: ${t("now")}, ${t("until")} ${day(cur.ends_at)} ${time(cur.ends_at)} (${dur(Date.parse(cur.ends_at) - now)})`;
  const next = S.myPresence.find((p) => Date.parse(p.starts_at) > now);
  if (next) return `⏰ ${t("myShift")}: ${day(next.starts_at)} ${time(next.starts_at)} — ${t("inTime")} ${dur(Date.parse(next.starts_at) - now)}`;
  return S.me.role === "worker" ? t("noShift") : "";
}

/** Тривоги для адміністратора й завсклада: хто не повернувся з перерви, хто йде раніше. */
async function alertLines(chats) {
  if (S.me.role === "worker") return [];
  const since = new Date(Date.now() - 18 * 3600 * 1000).toISOString();
  const lateIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const [{ data: late }, { data: evs }] = await Promise.all([
    sb.from("breaks").select("*").eq("status", "on_break").lte("planned_end", lateIso),
    sb.from("shift_events").select("*").gte("created_at", since).order("created_at", { ascending: false }),
  ]);
  const cn = (id) => { const c = chats.find((x) => x.id === id); return c ? chatName(c) : ""; };
  const lines = (late ?? []).map((b) => `⚠️ ${nameOf(b.user_id)}: не повернувся з перерви (+${dur(Date.now() - Date.parse(b.planned_end))}) · ${cn(b.chat_id)}`);
  const L = { leave_request: "🏠 просить піти", early_leave: "🏠 відпущено додому", not_returned: "⚠️ не повернувся", complaint: "⚠️ скарга" };
  for (const e of evs ?? []) {
    if (e.kind === "leave_request" && e.handled) continue;
    lines.push(`${L[e.kind]}: ${nameOf(e.user_id)} ${time(e.created_at)}${e.reason ? ` — ${e.reason}` : ""} · ${cn(e.chat_id)}`);
  }
  return lines.map((x) => ({ alert: true, text: x }));
}

/** Для адміністратора й завскладу: чия зараз зміна і хто на зміні. */
function todayLines(chats, pres) {
  if (S.me.role === "worker") return [];
  return chats.filter((c) => c.kind === "shift").map((c) => {
    const green = [...new Set(pres.filter((p) => p.chat_id === c.id && isGreenIn([p], p.user_id)).map((p) => p.user_id))];
    if (!green.length) return null;
    const sup = c.supervisor_id && green.includes(c.supervisor_id);
    const others = green.filter((id) => id !== c.supervisor_id).map(nameOf);
    return `${sup ? "🟢" : "⚪"} ${chatName(c)} · ${t("onShift")}: ${others.join(", ") || "—"}`;
  }).filter(Boolean);
}

function board(extraLines = []) {
  const clock = h("div", { class: "clock" });
  const wx = h("span", { class: "wx" });
  const line = h("div", { class: "shiftline" });
  const tick = () => {
    if (!clock.isConnected && started) return clearInterval(timer);
    const now = new Date().toISOString();
    clock.textContent = `${fmt(now, { weekday: "short", day: "2-digit", month: "2-digit" })} · ${fmt(now, { hour: "2-digit", minute: "2-digit" })}`;
    line.textContent = shiftLine();
    line.hidden = !line.textContent;
  };
  let started = false;
  const timer = setInterval(tick, 30 * 1000);
  tick();
  started = true;
  weather().then((w) => { if (w) wx.textContent = `${w.icon} ${w.temp > 0 ? "+" : ""}${w.temp}°C · ${isUk() ? "Гоща" : "Hoshcha"}`; });
  return h("div", { class: "board" },
    h("div", { class: "boardrow" }, clock, wx),
    line,
    extraLines.map((x) => (typeof x === "string"
      ? h("div", { class: "shiftline" }, x)
      : h("div", { class: "shiftline alert" }, x.text))));
}

// ---------- список чатів ----------

async function renderChats() {
  leaveChat();
  S.backTo = null;
  const seq = S.seq; // якщо поки вантажиться людина вже відкрила іншу сторінку — старий список її не перемальовує
  const [{ data: chats }, { data: pres }, { data: mem }] = await Promise.all([
    sb.from("chats").select("*").order("sort").order("name"),
    sb.from("shift_presence").select("chat_id,user_id,starts_at,ends_at").gt("ends_at", new Date().toISOString()),
    sb.from("chat_members").select("chat_id").eq("user_id", S.me.id),
    loadMyPresence(),
  ]);
  const myChats = new Set((mem ?? []).map((m) => m.chat_id));
  const list = (chats ?? []).filter((c) => isAdmin() || myChats.has(c.id));
  const amGreen = (c) => (pres ?? []).some((p) => p.chat_id === c.id && isGreenIn([p], S.me.id));

  if (seq !== S.seq) return;
  // Хто зараз на зміні — одразу в чат своєї зміни; завсклад — у свій чат
  if (S.firstOpen) {
    S.firstOpen = false;
    const wanted = new URLSearchParams(location.search).get("chat");
    const target = list.find((c) => c.id === wanted)
      ?? (S.me.role === "supervisor" ? list.find((c) => c.kind === "shift" && c.supervisor_id === S.me.id) : null)
      ?? (S.me.role === "worker" ? list.find((c) => c.kind === "shift" && amGreen(c)) : null);
    if (target) return openChat(target);
  }

  const greenCount = (c) => new Set((pres ?? []).filter((p) => p.chat_id === c.id && isGreenIn([p], p.user_id)).map((p) => p.user_id)).size;
  // Скільки непрочитаних у кожному розділі (не свої повідомлення, які людина ще не бачила)
  const unread = await unreadCounts(list);
  const duty = dutySup();
  if (seq !== S.seq) return;
  const chatBtn = (c) => {
    const n = unread.get(c.id) ?? 0;
    const g = c.kind === "shift" ? greenCount(c) : 0;
    const onDuty = c.kind === "shift" && c.supervisor_id && c.supervisor_id === duty.person?.id;
    return h("button", { class: [amGreen(c) ? "mine" : null, `k-${c.kind}`, c.kind === "shift" ? (onDuty ? "onduty" : "offduty") : null, n ? "has-unread" : null].filter(Boolean).join(" "), onclick: () => openChat(c) },
      h("span", { class: "cname" }, chatName(c)),
      h("span", { class: "cright" },
        c.kind === "shift" ? h("span", { class: "count" }, onDuty ? `🟢 ${g}` : "🔴") : null,
        n ? h("span", { class: "badge", "aria-label": `${n} нових` }, n > 99 ? "99+" : String(n)) : null));
  };
  const unreadBlock = () => {
    const xs = list.filter((c) => unread.get(c.id));
    return xs.length ? h("div", { class: "unreadbox" }, h("h2", {}, t("unreadTitle")), xs.map(chatBtn)) : null;
  };
  // Дужка «хто бачить»; адміністрація може її згорнути — тоді біля назви лише кількість нових повідомлень
  const bracket = (key, label, kids, cls = "", chatsIn = [], defFold = false) => {
    const folded = isAdmin() && !!(store.get(`fold:${key}`) ?? defFold);
    const n = chatsIn.reduce((a, c) => a + (unread.get(c.id) ?? 0), 0);
    const head = h("div", { class: "blabel" }, label,
      isAdmin() ? h("button", { type: "button", class: "fold", onclick: () => { store.set(`fold:${key}`, folded ? 0 : 1); renderChats(); } },
        folded ? [n ? h("span", { class: "badge" }, String(n)) : null, ` ${t("foldShow")} ▾`] : `${t("foldHide")} ▴`) : null);
    return h("div", { class: `bracket ${cls}${folded ? " folded" : ""}` }, head, folded ? null : h("div", { class: "bbody" }, kids));
  };

  const wordsBtn = h("button", { class: "words", onclick: renderWords }, h("span", {}, t("words")));
  const isDutyChat = (c) => c.kind === "shift" && c.supervisor_id && c.supervisor_id === duty.person?.id;
  // Велика кнопка «куди писати»: назва + підказка, коли сюди писати
  const big = (c, cls, sub) => {
    if (!c) return null;
    const b = chatBtn(c);
    b.classList.add("big", cls);
    if (sub) b.querySelector(".cname").append(h("small", {}, sub));
    return b;
  };
  const sumUnread = (xs) => xs.reduce((n, c) => n + (unread.get(c.id) ?? 0), 0);
  const scheduleC = list.find(isSchedule);
  const commonC = list.find(isCommon);
  const newsC = list.find((c) => c.name_en === "Important: what's new");   // 📢 Важливо: обов'язково прочитати
  const complC = list.find((c) => c.name_en === "Complaints");             // ⚠️ Скарги
  const shiftChats = list.filter((c) => c.kind === "shift");
  const dutyC = shiftChats.find(isDutyChat);
  const myShiftC = S.me.role === "supervisor" ? shiftChats.find((c) => c.supervisor_id === S.me.id) : null;
  const guestChats = list.filter((c) => c.audience === "guest");
  const special = (c) => c === newsC || c === complC;
  const issueChats = list.filter((c) => c.kind === "topic" && !isCommon(c) && c.audience !== "guest" && !special(c));
  const infoChats = list.filter((c) => c.kind === "info" && !isSchedule(c) && !special(c));
  const onShift = !!(dutyC && amGreen(dutyC)) || (pres ?? []).some((p) => isGreenIn([p], S.me.id));
  const issues = issueChats.length
    ? h("details", { class: "issues" }, h("summary", {}, t("issuesTitle"),
        sumUnread(issueChats) ? h("span", { class: "badge" }, String(sumUnread(issueChats))) : null), issueChats.map(chatBtn))
    : null;
  const infoBtn = infoChats.length
    ? h("button", { class: "k-info hub", onclick: renderInfoHub },
        h("span", { class: "cname" }, t("infoHub")),
        h("span", { class: "cright" }, sumUnread(infoChats) ? h("span", { class: "badge" }, String(sumUnread(infoChats))) : null))
    : null;
  const schedBtn = scheduleC ? (() => { const b = chatBtn(scheduleC); b.classList.add("sched"); return b; })() : null;

  // ✍️ Куди писати — залежить від ролі
  let write = [];
  if (S.me.role === "worker") {
    const sup = big(dutyC, "duty", t("whereWork"));
    const com = big(commonC, "common", t("whereOff"));
    write = onShift ? [sup, com] : [com, sup]; // на зміні — першим завсклад, не на зміні — спільний чат
  } else if (S.me.role === "supervisor") {
    write = [big(myShiftC, myShiftC && isDutyChat(myShiftC) ? "duty" : "mine", t("myShiftChat")), big(commonC, "common")];
  } else if (isAdmin()) {
    write = [big(commonC, "common"), big(dutyC, "duty", t("dutyNow"))];
  } else {
    write = [big(commonC, "common")];
  }
  write.push(...guestChats.map((c) => big(c, "guest")), issues);

  // Усе, що не потрапило вище, — для адміністрації в «Інші чати» (нічого не губиться)
  const shown = new Set([scheduleC, commonC, newsC, complC, dutyC, myShiftC, ...guestChats, ...issueChats, ...infoChats].filter(Boolean).map((c) => c.id));
  const newsUnread = newsC ? unread.get(newsC.id) ?? 0 : 0;
  const tagged = (c, cls) => { if (!c) return null; const b = chatBtn(c); b.classList.add(cls); return b; };
  const others = list.filter((c) => !shown.has(c.id))
    .sort((a, b) => (a.kind === "shift" ? 0 : 1) - (b.kind === "shift" ? 0 : 1) || (a.sort ?? 99) - (b.sort ?? 99));

  if (seq !== S.seq) return;
  app.replaceChildren(
    h("div", { class: "top" },
      h("div", { class: "grow who" }, h("h1", {}, S.me.display_name), h("div", { class: "sub" }, LANG_NAMES[S.me.lang])),
      h("button", { onclick: renderSettings, "aria-label": t("setTitle"), class: "gear" }, "⚙️"),
      isAdmin() ? h("button", { onclick: renderAdmin }, t("admin")) : null,
      h("button", { onclick: signOut }, t("signOut"))),
    board([rosterLine(), ...todayLines(list, pres ?? []), ...(await alertLines(list))]),
    breakSlot(),
    h("div", { class: "page chatlist start2" },
      h("button", { type: "button", class: "installbtn", hidden: !installPrompt, onclick: async () => {
        if (!installPrompt) return;
        installPrompt.prompt();
        await installPrompt.userChoice.catch(() => null);
        installPrompt = null;
        document.querySelector(".installbtn")?.remove();
      } }, t("installApp")),
      pushBar(),
      !list.length ? h("div", { class: "card" }, t("noChats")) : null,
      jobsCard(),
      newsUnread ? h("button", { type: "button", class: "newsbanner", onclick: () => openChat(newsC) },
        h("span", {}, t("newsBanner")), h("span", { class: "badge" }, String(newsUnread))) : null,
      h("h2", {}, t("whereTitle")),
      write,
      h("h2", {}, t("lookTitle")),
      tagged(newsC, "news"),
      tagged(complC, "complaints"),
      schedBtn,
      isAdmin() ? h("button", { type: "button", class: "rosterbtn", onclick: renderRoster }, t("rosterBtn")) : null,
      infoBtn,
      S.me.role === "worker" ? wordsBtn : null,
      isAdmin()
        ? [others.length ? bracket("others", t("otherChats"), others.map(chatBtn), "b-shift", others, true) : null,
          bracket("tools", t("toolsTitle"), [
            isDev() ? h("button", { type: "button", class: "regbtn", onclick: renderRegister }, "📋 Реєстр: хто зайшов, сповіщення, паролі (бачить тільки Наташа)") : null,
            S.preview ? null : lookAsCard(),
            wordsBtn], "b-adm", [], true)]
        : null));
}

/** 📚 Правила й інформація: усі розділи «для читання» на одній сторінці */
async function renderInfoHub() {
  leaveChat();
  const seq = S.seq;
  const [{ data: chats }, { data: mem }] = await Promise.all([
    sb.from("chats").select("*").eq("kind", "info").order("sort").order("name"),
    sb.from("chat_members").select("chat_id").eq("user_id", S.me.id),
  ]);
  const myChats = new Set((mem ?? []).map((m) => m.chat_id));
  const list = (chats ?? []).filter((c) => !isSchedule(c) && (isAdmin() || myChats.has(c.id)));
  const unread = await unreadCounts(list);
  if (seq !== S.seq) return;
  const aud = (c) => (c.audience === "worker" ? t("audWorker") : c.audience === "supervisor" ? t("audSup") : t("audAll"));
  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, t("infoHub")))),
    h("div", { class: "page chatlist start2" },
      list.map((c) => {
        const n = unread.get(c.id) ?? 0;
        return h("button", { class: `k-info${n ? " has-unread" : ""}`, onclick: () => { S.backTo = renderInfoHub; openChat(c); } },
          h("span", { class: "cname" }, chatName(c), isAdmin() ? h("small", {}, aud(c)) : null),
          h("span", { class: "cright" }, n ? h("span", { class: "badge" }, n > 99 ? "99+" : String(n)) : null));
      })));
}

/** Заміна завсклада: працівники цієї доби (9:00–9:00) переходять у чат того, хто вийде замість */
async function movePresence(day, fromSup, toSup) {
  const { data: chats } = await sb.from("chats").select("id, supervisor_id").eq("kind", "shift").in("supervisor_id", [fromSup, toSup]);
  const from = chats?.find((c) => c.supervisor_id === fromSup)?.id, to = chats?.find((c) => c.supervisor_id === toSup)?.id;
  if (!from || !to) return;
  const off = (d) => { const z = new Intl.DateTimeFormat("en", { timeZone: "Europe/Kyiv", timeZoneName: "shortOffset" }).formatToParts(d).find((x) => x.type === "timeZoneName")?.value ?? "GMT+2";
    const m = z.match(/([+-])(\d+)/); return m ? `${m[1]}${m[2].padStart(2, "0")}:00` : "+02:00"; };
  const at = (dd, hh) => { const g = new Date(`${dd}T12:00:00Z`); return new Date(`${dd}T${String(hh).padStart(2, "0")}:00:00${off(g)}`); };
  const a = at(day, SHIFT_START), b = at(addDays(day, 1), SHIFT_START);
  const { error } = await sb.from("shift_presence").update({ chat_id: to }).eq("chat_id", from)
    .gte("starts_at", a.toISOString()).lt("starts_at", b.toISOString());
  if (error) toast(error.message);
}

// 🗓 Сторінка графіка завскладів: 14 днів наперед, у кожен день можна поставити заміну
function renderRoster() {
  leaveChat();
  const sups = Object.values(S.profiles).filter((p) => p.role === "supervisor").sort((a, b) => a.display_name.localeCompare(b.display_name));
  const today = shiftDay();
  const wd = (day) => new Intl.DateTimeFormat("uk-UA", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
  const save = async () => {
    const keep = Object.fromEntries(Object.entries(S.subs ?? {}).filter(([d, v]) => d >= addDays(today, -7) && v?.sub));
    S.subs = keep;
    const { error } = await sb.from("app_settings").upsert({ key: "sup_subs", value: JSON.stringify(keep) });
    toast(error ? error.message : "Збережено");
  };
  const row = (day) => {
    const planned = plannedSup(day);
    const cur = S.subs?.[day]?.sub ?? "";
    const sel = h("select", { "aria-label": `Заміна ${day}` },
      h("option", { value: "" }, "— без заміни —"),
      sups.filter((p) => p.id !== planned?.id).map((p) => h("option", { value: p.id }, `замість — ${p.display_name}`)));
    sel.value = cur;
    sel.addEventListener("change", async () => {
      const before = dutySup(day).person?.id;
      S.subs = { ...(S.subs ?? {}) };
      if (sel.value) S.subs[day] = { sub: sel.value, for: planned?.id ?? null }; else delete S.subs[day];
      const after = dutySup(day).person?.id;
      if (before && after && before !== after) await movePresence(day, before, after);
      await save();
      renderRoster();
    });
    const d = dutySup(day);
    return h("div", { class: `rosterrow${day === today ? " today" : ""}` },
      h("div", { class: "rday" }, day === today ? `Сьогодні · ${wd(day)}` : wd(day)),
      h("div", { class: "rwho" }, d.isSub
        ? [h("b", {}, d.person.display_name), ` (замість ${planned?.display_name ?? "—"})`]
        : h("b", {}, planned?.display_name ?? "—")),
      sel);
  };
  const r = S.roster ?? ROSTER_DEFAULT;
  app.replaceChildren(
    h("div", { class: "top" }, h("button", { onclick: renderChats, "aria-label": "Назад" }, "←"), h("div", { class: "grow" }, h("h1", {}, "🗓 Завсклади: хто на зміні"))),
    h("div", { class: "page" },
      h("div", { class: "card lbl" }, `Зміна завсклада — доба з 9:00 до 9:00. Черга: ${r.order.map((l) => byLogin(l)?.display_name ?? l).join(" → ")}, і знову по колу. Якщо хтось не виходить, виберіть у його день, хто вийде замість нього. Черга від цього не зсувається.`),
      Array.from({ length: 14 }, (_, i) => row(addDays(today, i)))));
}

/** З якого часу людині показувати повідомлення чату (нові працівники не бачать старих переписок).
 *  Правила й інформацію (info) бачать повністю, крім «Важливо: що нового». */
function histCutoff(chat) {
  const from = S.histFrom?.[S.me?.id];
  if (!from || !chat) return null;
  if (chat.kind === "info" && chat.name_en !== "Important: what's new") return null;
  return from;
}

async function unreadCounts(list) {
  const out = new Map();
  const ids = list.map((c) => c.id);
  if (!ids.length) return out;
  const since = new Date(Date.now() - 60 * 864e5).toISOString();
  const [{ data: msgs }, { data: reads }] = await Promise.all([
    sb.from("messages").select("id,chat_id,sender_id,recipient_id,created_at").in("chat_id", ids).gt("created_at", since).limit(4000),
    sb.from("message_reads").select("message_id").eq("user_id", S.me.id).gt("read_at", since).limit(10000),
  ]);
  const seen = new Set((reads ?? []).map((r) => r.message_id));
  for (const m of msgs ?? []) {
    if (m.sender_id === S.me.id || seen.has(m.id)) continue;
    const cut = histCutoff(list.find((c) => c.id === m.chat_id));
    if (cut && Date.parse(m.created_at) < Date.parse(cut)) continue;
    if (m.recipient_id && m.recipient_id !== S.me.id && !isAdmin()) continue;
    out.set(m.chat_id, (out.get(m.chat_id) ?? 0) + 1);
  }
  return out;
}

// 👁 Адміністратор дивиться на програму очима працівника, завсклада, адміністрації чи «інших людей».
//    Тільки перегляд: нічого не надсилається й не позначається прочитаним від чужого імені.
function lookAsCard() {
  const roles = [["worker", "👷 Працівник"], ["supervisor", "🧑‍💼 Завсклад"], ["admin", "🏢 Адміністрація (ви)"], ["guest", "👤 Інші люди"]];
  const people = (role) => Object.values(S.profiles).filter((p) => p.role === role && p.id !== S.real?.id)
    .sort((a, b) => a.display_name.localeCompare(b.display_name));
  return h("div", { class: "card lookas" },
    h("h2", {}, t("lookAs")),
    h("div", { class: "lbl" }, "Відкриється програма так, як її бачить ця людина. Писати й ставити «прочитано» в цьому режимі не можна."),
    roles.map(([role, label]) => {
      const ps = people(role);
      if (!ps.length) return null;
      const sel = h("select", { "aria-label": label }, ps.map((p) => h("option", { value: p.id }, p.display_name)));
      return h("div", { class: "lookrow" },
        h("span", { class: "lookrole" }, label), sel,
        h("button", { type: "button", class: "btn light small", onclick: () => {
          sessionStorage.setItem("actAs", sel.value); location.href = location.pathname;
        } }, "👁 Відкрити"));
    }));
}

// ---------- черга надсилання (без інтернету повідомлення не губляться) ----------

const OUTBOX = () => `outbox:${S.me?.id}`;
const outbox = {
  all: () => store.get(OUTBOX(), []),
  put(item) { store.set(OUTBOX(), [...outbox.all().filter((x) => x.row.id !== item.row.id), item]); },
  drop(id) { store.set(OUTBOX(), outbox.all().filter((x) => x.row.id !== id)); },
};
let flushing = false;

async function deliver(item) {
  const { row } = item;
  if (item.needsTranslate && item.targets?.length) {
    const res = await callFn("translate", { text: row.body, source: row.lang, targets: item.targets });
    row.lang = res.source;
    row.translations = res.translations;
    item.needsTranslate = false;
    outbox.put(item);
  }
  const { created_at: _c, ...toSave } = row;
  const { data, error } = await sb.from("messages").insert(toSave).select().single();
  if (error && error.code !== "23505") throw error; // 23505 — вже збережено раніше
  outbox.drop(row.id);
  callFn("notify", { action: "send", message_id: row.id }).catch((e) => console.warn("notify", e));
  if (row.sender_id === S.me?.id && (row.translations ?? []).some((x) => /\?\]/.test(x.text ?? ""))) toast(t("unclearWarn"), 9000);
  return data ?? row;
}

async function flushOutbox() {
  if (flushing || !S.me || !navigator.onLine) return;
  flushing = true;
  try {
    for (const item of outbox.all()) {
      try {
        const saved = await deliver(item);
        updateMessage(item.row.id, { ...saved, _status: null });
      } catch {
        updateMessage(item.row.id, { _status: "failed" });
        break;
      }
    }
  } finally { flushing = false; }
}
window.addEventListener("online", flushOutbox);

async function queueMessage(row, extra = {}) {
  row.id = crypto.randomUUID();
  row.created_at = new Date().toISOString();
  const item = { row, ...extra };
  outbox.put(item);
  addMessage({ ...row, _status: "sending" });
  S.mentions = [];
  redrawPeople();
  if (!navigator.onLine) { toast(t("queued")); updateMessage(row.id, { _status: "failed" }); return; }
  try {
    const saved = await deliver(item);
    updateMessage(row.id, { ...saved, _status: null });
  } catch {
    updateMessage(row.id, { _status: "failed" });
  }
}

// ---------- чат ----------

function leaveChat() {
  S.seq = (S.seq ?? 0) + 1; // кожна нова сторінка скасовує недомальований список чатів
  if (S.channel) sb.removeChannel(S.channel);
  clearInterval(S.timer);
  S.channel = null;
  S.chat = null;
  S.mentions = [];
  window.speechSynthesis?.cancel();
}

async function loadBreaks() {
  const since = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
  const [{ data: br }, { data: ev }] = await Promise.all([
    sb.from("breaks").select("*").eq("chat_id", S.chat.id).gte("starts_at", since),
    canManagePresence()
      ? sb.from("shift_events").select("*").eq("chat_id", S.chat.id).eq("kind", "leave_request").eq("handled", false)
      : Promise.resolve({ data: [] }),
  ]);
  S.breaks = br ?? [];
  S.events = ev ?? [];
}

const openBreak = (uid) => S.breaks.filter((b) => b.user_id === uid && b.status === "on_break")
  .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))[0];

function breakTag(uid) {
  const b = openBreak(uid);
  if (!b) return "";
  const left = Date.parse(b.planned_end) - Date.now();
  return left > 0 ? ` ☕${Math.ceil(left / 60000)}′` : ` ⏰+${Math.floor(-left / 60000)}′`;
}

async function loadPresence() {
  const since = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  const { data } = await sb.from("shift_presence").select("*").eq("chat_id", S.chat.id).gt("ends_at", since);
  S.presence = data ?? [];
}

async function loadReactions(ids) {
  S.reactions = new Map();
  if (!ids.length) return;
  const { data } = await sb.from("reactions").select("*").in("message_id", ids);
  for (const r of data ?? []) setReaction(r, false);
}

async function loadReads(ids) {
  S.reads = new Map();
  S.readAt = new Map();
  if (!ids.length) return;
  const { data } = await sb.from("message_reads").select("message_id,user_id,read_at").in("message_id", ids);
  for (const r of data ?? []) addRead(r);
}

function addRead(r) {
  const arr = S.reads.get(r.message_id) ?? [];
  if (!arr.includes(r.user_id)) S.reads.set(r.message_id, [...arr, r.user_id]);
  S.readAt?.set(`${r.message_id}:${r.user_id}`, r.read_at);
}

async function markRead(msgs) {
  const rows = msgs.filter((m) => m.sender_id !== S.me.id && !m._status).map((m) => ({ message_id: m.id, user_id: S.me.id }));
  if (rows.length) await sb.from("message_reads").upsert(rows, { onConflict: "message_id,user_id", ignoreDuplicates: true });
}

function setReaction(r, redraw = true) {
  const arr = (S.reactions.get(r.message_id) ?? []).filter((x) => x.user_id !== r.user_id);
  if (r.emoji) arr.push(r);
  S.reactions.set(r.message_id, arr);
  if (redraw) redrawFooter(r.message_id);
}

/** Живий зв'язок із сервером для відкритого чату (після сну телефона — під'єднуємось заново). */
function subscribeChat(chat) {
  if (S.channel) sb.removeChannel(S.channel);
  S.channel = sb.channel(`chat-${chat.id}-${Date.now()}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chat.id}` },
      (p) => { addMessage(p.new); markRead([p.new]); })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `chat_id=eq.${chat.id}` },
      (p) => updateMessage(p.new.id, p.new))
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" },
      (p) => removeMessage(p.old?.id))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "message_reads" }, (p) => {
      if (!p.new || !S.messages.some((m) => m.id === p.new.message_id)) return;
      addRead(p.new); redrawFooter(p.new.message_id);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "reactions" }, (p) => {
      const r = p.eventType === "DELETE" ? { ...p.old, emoji: null } : p.new;
      if (S.messages.some((m) => m.id === r.message_id)) setReaction(r);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "shift_presence", filter: `chat_id=eq.${chat.id}` },
      async () => { await loadPresence(); redrawPeople(); })
    .on("postgres_changes", { event: "*", schema: "public", table: "breaks", filter: `chat_id=eq.${chat.id}` },
      async () => { await loadBreaks(); redrawPeople(); })
    .on("postgres_changes", { event: "*", schema: "public", table: "shift_events", filter: `chat_id=eq.${chat.id}` },
      async () => { await loadBreaks(); redrawPeople(); })
    .subscribe();

}

/** Довантажити те, що могло прийти, поки зв'язок спав: нові, змінені й видалені повідомлення. */
async function syncChat(reconnect = false) {
  const chat = S.chat;
  if (!chat || S.syncing) return;
  S.syncing = true;
  try {
    let q = sb.from("messages").select("*").eq("chat_id", chat.id);
    if (histCutoff(chat)) q = q.gte("created_at", histCutoff(chat));
    const { data } = await q.order("created_at", { ascending: false }).limit(200);
    if (S.chat !== chat || !data) return;
    const fresh = data.reverse();
    const ids = new Set(fresh.map((m) => m.id));
    const oldest = fresh[0]?.created_at;
    // видалені (тільки в межах завантаженого вікна)
    for (const m of [...S.messages]) {
      if (!m._status && oldest && Date.parse(m.created_at) >= Date.parse(oldest) && !ids.has(m.id)) removeMessage(m.id);
    }
    const added = [];
    for (const m of fresh) {
      const had = S.messages.find((x) => x.id === m.id);
      if (!had) { addMessage(m); added.push(m); }
      else if (had.edited_at !== m.edited_at || JSON.stringify(had.translations ?? []) !== JSON.stringify(m.translations ?? [])) updateMessage(m.id, m);
    }
    if (added.length) markRead(added.filter((m) => !(chat.kind === "info" || m.kind === "info")));
    if (reconnect || !S.channel || S.channel.state !== "joined") subscribeChat(chat);
  } catch (e) {
    console.warn("sync", e);
  } finally {
    S.syncing = false;
  }
}

/** Прибрати з телефона сповіщення цього чату, коли людина його відкрила. */
function closeChatNotes(chatId) {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then(async (reg) => {
    for (const n of await reg.getNotifications()) {
      if (n.data?.chat_id === chatId || n.tag === `chat-${chatId}`) n.close();
    }
  }).catch(() => {});
}

async function openChat(chat) {
  leaveChat();
  S.chat = chat;
  if (isStartChat(chat) && (chat.sort ?? 99) === 1) { store.set(`howto:${S.me.id}`, 1); checkOnboard(); }
  const [{ data: mem }, { data: msgs }] = await Promise.all([
    sb.from("chat_members").select("user_id").eq("chat_id", chat.id),
    (histCutoff(chat) ? sb.from("messages").select("*").eq("chat_id", chat.id).gte("created_at", histCutoff(chat))
      : sb.from("messages").select("*").eq("chat_id", chat.id)).order("created_at", { ascending: false }).limit(200),
    loadPresence(),
  ]);
  await loadBreaks();
  S.members = (mem ?? []).map((m) => m.user_id);
  const saved = (msgs ?? []).reverse();
  const pending = outbox.all().filter((x) => x.row.chat_id === chat.id && !saved.some((m) => m.id === x.row.id))
    .map((x) => ({ ...x.row, _status: "failed" }));
  S.messages = [...saved, ...pending];
  const ids = saved.map((m) => m.id);
  await Promise.all([loadReactions(ids), loadReads(ids)]);
  const isRule = (m) => chat.kind === "info" || m.kind === "info";
  markRead(saved.filter((m) => !isRule(m)));

  subscribeChat(chat);
  closeChatNotes(chat.id);

  S.timer = setInterval(redrawPeople, 60 * 1000); // хтось закінчив зміну — стає червоним
  renderChat();
}

function addMessage(m) {
  if (S.messages.some((x) => x.id === m.id)) return updateMessage(m.id, { ...m, _status: null });
  S.messages.push(m);
  const list = document.querySelector(".msgs");
  if (!list) return;
  const near = list.scrollHeight - list.scrollTop - list.clientHeight < 200;
  list.append(messageNode(m));
  toBottom(near || m.sender_id === S.me.id);
}

function updateMessage(id, patch) {
  const i = S.messages.findIndex((x) => x.id === id);
  if (i < 0) return;
  S.messages[i] = { ...S.messages[i], ...patch };
  const old = document.querySelector(`.msg[data-id="${id}"]`);
  if (!old) return;
  const list = document.querySelector(".msgs");
  const near = list && list.scrollHeight - list.scrollTop - list.clientHeight < 200;
  old.replaceWith(messageNode(S.messages[i]));
  if (near) toBottom(true); // з'явився переклад — повідомлення стало вищим, лишаємось унизу
}

function removeMessage(id) {
  if (!id || !S.messages.some((x) => x.id === id)) return;
  S.messages = S.messages.filter((x) => x.id !== id);
  document.querySelector(`.msg[data-id="${id}"]`)?.remove();
  S.messages.filter((x) => S.chat?.kind === "info" || x.kind === "info").forEach((x) => updateMessage(x.id, {})); // перенумерувати правила
}

function statusNode(m) {
  if (m.sender_id !== S.me.id) return null;
  if (m._status === "sending") return h("span", { class: "st", title: t("sending") }, "⏳");
  if (m._status === "failed") {
    return h("button", { type: "button", class: "st fail", onclick: () => { updateMessage(m.id, { _status: "sending" }); flushOutbox(); } },
      `⚠️ ${t("failed")} · ${t("retry")}`);
  }
  return h("span", { class: "st ok", title: t("sent") }, "✓");
}

function cachedTr(m, lang) {
  return (m.translations ?? []).find((x) => x.lang === lang) ?? store.get(`tr:${m.id}:${lang}`);
}

/** Якщо в повідомленні лише одна мова, крім української, — показуємо обидві повністю:
 *  оригінал зверху, переклад знизу (завсклад може просто повернути телефон до працівника) */
function pairOf(m) {
  const trs = (m.translations ?? []).filter((x) => x.text);
  const foreign = new Set([m.lang, ...trs.map((x) => x.lang)].filter((l) => l && l !== "uk"));
  if (foreign.size !== 1) return null;
  const other = m.lang === "uk" ? [...foreign][0] : "uk";
  const tr = cachedTr(m, other);
  return tr?.text ? { lang: other, text: tr.text } : null;
}

/** Колір повідомлення за роллю того, хто написав: мої — жовті, працівники — сині,
 *  завскладі — помаранчеві, адміністрація (Наташа, Оля, директор) — зелені, водій/рекрутер — сірі. */
const fromClass = (m) => `from-${S.profiles[m.sender_id]?.role ?? "worker"}`;

/** Довідкові розділи (Як користуватися, Правила, Гуртожиток…): кожен бачить тільки свою мову,
 *  у вигляді пронумерованих карток «Правило 3» / «Крок 2». Адміністратор інші мови відкриває кнопкою 🌐. */
function infoLabel(chat, n) {
  if (isSchedule(chat)) return null;
  const L = { uk: ["Правило", "Крок"], ta: ["விதி", "படி"] }[S.me.lang] ?? ["Rule", "Step"];
  if (isHowto(chat)) return `${L[1]} ${n}`;
  if (/правил|гуртож/i.test(chat.name ?? "")) return `${L[0]} ${n}`;
  return `${n}.`;
}

// Пункт довідки вважається прочитаним, коли його побачили на екрані (не менше половини картки ~1,2 с)
let seenObserver = null;
const seenTimers = new Map();
function watchSeen(node, m) {
  if (m.sender_id === S.me.id || !("IntersectionObserver" in window)) return;
  if (S.reads?.get?.(m.id)?.includes?.(S.me.id)) return;
  seenObserver ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = e.target.dataset.id;
      if (e.isIntersecting) {
        if (!seenTimers.has(id)) seenTimers.set(id, setTimeout(() => {
          seenObserver.unobserve(e.target); seenTimers.delete(id);
          const msg = S.messages.find((x) => x.id === id);
          if (msg) markRead([msg]);
        }, 1200));
      } else { clearTimeout(seenTimers.get(id)); seenTimers.delete(id); }
    }
  }, { threshold: 0.5 });
  seenObserver.observe(node);
}

// ---------- 📷 фото в чаті ----------
const PHOTO_BUCKET = "chat-photos";
const photoUrls = new Map(); // шлях → тимчасове посилання
let photoQueue = null;
/** Тимчасові посилання на фото беремо пачкою (одна дія на весь чат) */
function photoUrl(path) {
  if (photoUrls.has(path)) return Promise.resolve(photoUrls.get(path));
  if (!photoQueue) {
    photoQueue = { paths: new Set(), waiters: [] };
    setTimeout(async () => {
      const q = photoQueue; photoQueue = null;
      try {
        const { data } = await sb.storage.from(PHOTO_BUCKET).createSignedUrls([...q.paths], 6 * 3600);
        for (const x of data ?? []) if (x.signedUrl) photoUrls.set(x.path, x.signedUrl);
      } catch (e) { console.warn("photo urls", e); }
      q.waiters.forEach((w) => w());
    }, 30);
  }
  photoQueue.paths.add(path);
  return new Promise((res) => photoQueue.waiters.push(() => res(photoUrls.get(path) ?? "")));
}

function openPhoto(src) {
  const box = h("div", { class: "lightbox shotbox", role: "dialog" }, h("img", { src, alt: "" }));
  box.addEventListener("click", () => box.remove());
  document.body.append(box);
}

function photoNode(m) {
  const p = m.photo;
  if (!p) return null;
  if (p.expired) return h("div", { class: "photo gone" }, t("photoGone"));
  const img = h("img", { class: "photo", alt: "📷", loading: "lazy",
    style: p.w && p.h ? `aspect-ratio:${p.w}/${p.h}` : "", onclick: (e) => e.currentTarget.src && openPhoto(e.currentTarget.src) });
  if (p.url) img.src = p.url;                 // картинка з самої програми (наприклад, правила розкладу)
  else if (p.local) img.src = p.local;        // щойно вибране, ще вантажиться
  else if (p.path) photoUrl(p.path).then((u) => { if (u) img.src = u; });
  const canPin = isAdmin() && !S.preview && p.path && !m._status;
  return h("div", { class: "photowrap" }, img,
    p.pinned && !canPin ? h("div", { class: "lbl" }, t("photoPinned")) : null,
    canPin ? h("button", { type: "button", class: "pinbtn", onclick: async () => {
      const photo = { ...p, pinned: !p.pinned };
      const { error } = await sb.from("messages").update({ photo }).eq("id", m.id);
      if (error) return toast(error.message);
      updateMessage(m.id, { photo });
    } }, p.pinned ? `${t("photoPinned")} · ${t("photoUnpin")}` : t("photoPin")) : null);
}

/** Стиснути фото на телефоні (до 1600 px, JPEG) і завантажити; повертає опис для повідомлення */
async function uploadPhoto(chatId, file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch {
    bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); });
  }
  const w0 = bmp.width, h0 = bmp.height, k = Math.min(1, 1600 / Math.max(w0, h0));
  const w = Math.round(w0 * k), hh = Math.round(h0 * k);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = hh;
  cv.getContext("2d").drawImage(bmp, 0, 0, w, hh);
  const blob = await new Promise((res) => cv.toBlob(res, "image/jpeg", 0.82));
  if (!blob) throw new Error("compress");
  const path = `${chatId}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  photoUrls.set(path, URL.createObjectURL(blob)); // своє фото показуємо одразу, без завантаження назад
  return { path, w, h: hh };
}

// ---------- 📅 графік змін (у «Розкладі») ----------
/** Київський час для дати й години (з урахуванням зимового/літнього часу) */
function kyivTimeOf(day, hh) {
  const g = new Date(`${day}T12:00:00Z`);
  const z = new Intl.DateTimeFormat("en", { timeZone: "Europe/Kyiv", timeZoneName: "shortOffset" }).formatToParts(g).find((x) => x.type === "timeZoneName")?.value ?? "GMT+2";
  const m = z.match(/([+-])(\d+)/);
  return new Date(`${day}T${String(hh).padStart(2, "0")}:00:00${m ? `${m[1]}${m[2].padStart(2, "0")}:00` : "+02:00"}`);
}

/** Усі зміни з графіка: день, людина, вид (d — день, n — ніч, f — 24 год), початок, кінець, години */
function scheduleShifts(ws) {
  const out = [];
  for (let d = ws.from; d <= ws.to; d = addDays(d, 1)) {
    const x = ws.days?.[d] ?? {};
    if (x.off) continue;
    for (const k of x.d ?? []) out.push({ day: d, k, slot: "d", start: kyivTimeOf(d, 9), end: kyivTimeOf(d, 21), hours: 12 });
    for (const k of x.n ?? []) out.push({ day: d, k, slot: "n", start: kyivTimeOf(d, 21), end: kyivTimeOf(addDays(d, 1), 9), hours: 12 });
    for (const k of x.f ?? []) out.push({ day: d, k, slot: "f", start: kyivTimeOf(d, 9), end: kyivTimeOf(addDays(d, 1), 9), hours: 24 });
  }
  return out;
}

/** Скільки годин фактично за зміну: з урахуванням відміток адміністрації (не вийшов / менше годин) */
const workedHours = (sh) => {
  const a = S.attendance?.[sh.day]?.[`${sh.k}:${sh.slot}`];
  return a?.st === "absent" ? 0 : a?.st === "part" ? Number(a.h) || 0 : sh.hours;
};

/** Адміністрація: відмітити, чи людина вийшла на зміну */
function markSheet(day, k, slot, name, hours) {
  const save = async (val) => {
    box.remove();
    const att = structuredClone(S.attendance ?? {});
    att[day] ??= {};
    if (val) att[day][`${k}:${slot}`] = val; else delete att[day][`${k}:${slot}`];
    if (!Object.keys(att[day]).length) delete att[day];
    const { error } = await sb.from("app_settings").upsert({ key: "work_attendance", value: JSON.stringify(att) });
    if (error) return toast(error.message);
    S.attendance = att;
    document.querySelectorAll(".schedcard").forEach((el) => el.replaceWith(
      el.dataset.which === "prev" ? scheduleCard(S.workSchedulePrev, "prev") : scheduleCard(S.workSchedule)));
  };
  const box = h("div", { class: "lightbox sheet", role: "dialog" },
    h("div", { class: "sheetcard", onclick: (e) => e.stopPropagation() },
      h("h3", {}, `${name} · ${day.slice(8)}.${day.slice(5, 7)} · ${slot === "d" ? t("schSlotD") : slot === "n" ? t("schSlotN") : t("schSlot24")}`),
      h("button", { type: "button", class: "btn light", onclick: () => save(null) }, t("markOk")),
      h("button", { type: "button", class: "btn light", onclick: () => save({ st: "absent" }) }, t("markAbsent")),
      h("button", { type: "button", class: "btn light", onclick: () => {
        const v = Number(String(prompt(t("markPrompt"), String(hours / 2)) ?? "").replace(",", "."));
        if (v >= 0 && v <= hours) save({ st: "part", h: v });
      } }, t("markPart")),
      h("button", { type: "button", class: "btn", onclick: () => box.remove() }, t("markCancel"))));
  box.addEventListener("click", () => box.remove());
  document.body.append(box);
}

/** Графік: дата · ДЕНЬ · НІЧ · ВІДПОЧИНОК; минулі дні бліді, сьогодні — в рамці, змінені — червона рамка;
    внизу план годин і оплати, а далі — фактично відпрацьовано станом на сьогодні */
/** ⭐ Оцінка завсклада за зміну: кольоровий квадратик з цифрою (5 — зелений … 1 — червоний).
 *  Працівник бачить тільки свої (коли адміністрація це дозволила), адміністрація — всі. */
function scoreBadge(uid, day) {
  const r = uid && S.ratingMap?.[`${uid}|${day}`];
  if (!r) return null;
  const el = h("span", { class: `rscore s${r.score}`, title: r.comment ?? "" }, String(r.score));
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    toast(`⭐ ${r.score}/5 · ${nameOf(r.supervisor_id) ?? ""}${r.comment ? ` — ${r.comment}` : ""}`, 6000);
  });
  return el;
}

async function loadScheduleRatings() {
  const ws = [S.workSchedule, S.workSchedulePrev].filter(Boolean);
  if (!ws.length) return;
  const from = ws.map((x) => x.from).sort()[0], to = ws.map((x) => x.to).sort().pop();
  const { data } = await sb.from("ratings").select("user_id,supervisor_id,shift_date,score,comment").gte("shift_date", from).lte("shift_date", to);
  S.ratingMap = Object.fromEntries((data ?? []).map((r) => [`${r.user_id}|${r.shift_date}`, r]));
  if (!data?.length) return;
  document.querySelectorAll(".schedcard").forEach((el) => el.replaceWith(
    el.dataset.which === "prev" ? scheduleCard(S.workSchedulePrev, "prev") : scheduleCard(S.workSchedule)));
}

function scheduleCard(ws, which = "cur") {
  const lang = S.me.lang;
  const loc = lang === "uk" ? "uk-UA" : lang === "ta" ? "ta-IN" : lang === "hi" ? "hi-IN" : "en-GB";
  const who = (k) => {
    const id = ws.people?.[k];
    return id && S.profiles[id] ? nameOf(id) : (ws.names?.[k] ?? k);
  };
  const canMark = isAdmin() && !S.preview;
  const att = S.attendance ?? {};
  const today = shiftDay();
  const fmt = (d, o) => new Intl.DateTimeFormat(loc, { ...o, timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const cell = (cls, kids) => h("div", { class: `scell ${cls}` }, kids?.length ? kids : h("span", { class: "dash" }, "—"));
  const nameEl = (d, k, slot) => {
    const a = att[d]?.[`${k}:${slot}`];
    const is24 = slot === "f";
    // оцінка — квадратик у правому верхньому куті імені (не зсуває текст, не переносить рядок)
    const badge = scoreBadge(ws.people?.[k], d);
    const el = h(is24 ? "span" : "div", { class: `${is24 ? "t24" : "nm"}${a?.st === "absent" ? " absent" : ""}` },
      h("span", { class: `nmtxt${badge ? " rated" : ""}` }, is24 ? `${who(k)} 24h` : who(k), badge),
      a?.st === "absent" ? h("small", {}, ` ${t("schAbsent")}`) : a?.st === "part" ? h("small", {}, ` ${a.h} ${t("schH")}`) : null);
    if (canMark) { el.classList.add("markable"); el.addEventListener("click", () => markSheet(d, k, slot, who(k), is24 ? 24 : 12)); }
    return el;
  };
  const rows = [];
  for (let d = ws.from; d <= ws.to; d = addDays(d, 1)) {
    const x = ws.days?.[d] ?? {};
    const cls = `srow${d < today ? " past" : ""}${d === today ? " today" : ""}${x.chg ? " chg" : ""}`;
    const date = h("div", { class: "scell sdate" }, h("b", {}, fmt(d, { day: "numeric", month: "short" })),
      h("div", {}, d === today ? t("schToday") : fmt(d, { weekday: "short" })),
      x.chg ? h("div", { class: "chgl" }, t("schChanged")) : null);
    if (x.off) {
      rows.push(h("div", { class: cls }, date, h("div", { class: "scell soff" },
        x.off === "common" ? t("schOffCommon") : x.off === "first" ? t("schOffFirst") : x.off === "both" ? t("schOffBoth") : t("schOff"),
        x.onote ? h("small", { class: "onote" }, x.onote[lang] ?? x.onote.en) : null)));
      continue;
    }
    const full = x.f ?? [];
    rows.push(h("div", { class: cls }, date,
      cell("sday", [...(x.gone ?? []).map((k) => h("div", { class: "gone" }, h("s", {}, who(k)), h("small", {}, ` ${t("schNotComing")}`))),
        ...(x.d ?? []).map((k) => nameEl(d, k, "d")), ...full.map((k) => nameEl(d, k, "f"))]),
      cell("snight", [...(x.n ?? []).map((k) => nameEl(d, k, "n")), ...full.map((k) => nameEl(d, k, "f"))]),
      cell("srest", [...(x.r ?? []).map((k) => h("div", {}, who(k), h("small", {}, ` ${t("schAfter24")}`))),
        x.rnote === "cancelled" ? h("div", { class: "nodo" }, t("schNoDayOff")) : null].filter(Boolean))));
  }
  // план: години й оплата за весь графік
  const shifts = scheduleShifts(ws);
  const tally = {};
  for (const sh of shifts) { tally[sh.k] ??= { s12: 0, s24: 0 }; sh.hours === 24 ? tally[sh.k].s24++ : tally[sh.k].s12++; }
  const rate = ws.rate12 ?? 1250;
  const money = (n) => new Intl.NumberFormat(lang === "uk" ? "uk-UA" : "en-US").format(Math.round(n));
  const pay = Object.entries(tally).map(([k, v]) => h("div", { class: "pr" },
    h("div", { class: "pn" }, who(k)),
    h("div", {}, `${v.s12} × 12${t("schH")}`, v.s24 ? h("div", {}, `${v.s24} × 24${t("schH")}`) : null),
    h("div", { class: "ph" }, `${v.s12 * 12 + v.s24 * 24} ${t("schH")}`),
    h("div", { class: "pp" }, `${money((v.s12 + v.s24 * 2) * rate)} ${t("schUah")}`)));
  // факт: зміни, що вже закінчилися, з урахуванням пропусків
  const now = Date.now();
  const slotName = (sl) => (sl === "d" ? t("schSlotD") : sl === "n" ? t("schSlotN") : t("schSlot24"));
  const fact = Object.keys(tally).map((k) => {
    const mine = shifts.filter((sh) => sh.k === k && sh.start.getTime() <= now);
    if (!mine.length) return null;
    let hrs = 0;
    const lines = mine.map((sh) => {
      const running = sh.end.getTime() > now;
      const hh = workedHours(sh);
      if (!running) hrs += hh;
      const a = att[sh.day]?.[`${sh.k}:${sh.slot}`];
      return h("div", { class: `fl${a?.st === "absent" ? " absent" : ""}` },
        h("span", {}, `${fmt(sh.day, { day: "numeric", month: "short" })} · ${slotName(sh.slot)} `, scoreBadge(ws.people?.[sh.k], sh.day)),
        h("span", {}, running ? t("schInProgress") : a?.st === "absent" ? `${t("schAbsent")} · 0 ${t("schH")}` : `${hh} ${t("schH")} · ${money(hh * rate / 12)} ${t("schUah")}`));
    });
    const isMe = ws.people?.[k] === S.me.id;
    return h("details", { class: "fact", open: isMe || undefined },
      h("summary", {}, h("b", {}, who(k)), h("span", {}, `${hrs} ${t("schH")} · ${money(hrs * rate / 12)} ${t("schUah")}`)),
      lines);
  });
  const notes = ws.notes?.[lang] ?? ws.notes?.en ?? [];
  return h("div", { class: "schedcard", "data-which": which },
    h("h3", {}, `📅 ${t("schTitle")} · ${fmt(ws.from, { day: "numeric" })}–${fmt(ws.to, { day: "numeric", month: "long" })}`),
    h("div", { class: "srow shead" }, h("div", { class: "scell sdate" }, t("schDate"), lang !== "en" ? h("small", {}, "Date") : null),
      h("div", { class: "scell sday" }, h("b", {}, t("schDay")), lang !== "en" ? h("small", {}, "DAY") : null, h("small", {}, "9:00–21:00")),
      h("div", { class: "scell snight" }, h("b", {}, t("schNight")), lang !== "en" ? h("small", {}, "NIGHT") : null, h("small", {}, "21:00–9:00")),
      h("div", { class: "scell srest" }, h("b", {}, t("schRest")), lang !== "en" ? h("small", {}, "REST") : null)),
    rows,
    h("div", { class: "snote" }, [...notes, t("sch24")].map((n) => h("div", {}, n))),
    h("h3", {}, `💰 ${t("schPayTitle")}`),
    h("div", { class: "pr phead" }, h("div", {}, t("schName")), h("div", {}, t("schShifts")), h("div", {}, t("schHours")), h("div", {}, t("schPay"))),
    pay,
    h("div", { class: "snote" }, t("schPayNote")),
    fact.some(Boolean) ? [h("h3", {}, t("schFactTitle")), fact, h("div", { class: "snote" }, t("schFactNote"))] : null);
}

function infoNode(m) {
  const myLang = S.me.lang;
  const text = m.lang === myLang ? m.body : cachedTr(m, myLang)?.text;
  if (!text && !(m.photo && !m.body)) return null; // перекладу ще немає — звичайний вигляд із кнопкою «Перекласти»
  const infos = S.chat?.kind === "info" ? S.messages : S.messages.filter((x) => x.kind === "info");
  const n = infos.findIndex((x) => x.id === m.id) + 1;
  // «Крок 3. …» / «படி 3. …» уже мають свій номер у тексті — окрему мітку не показуємо
  const label = /^(Крок|படி|Step|Правило|விதி|Rule)\s*\d/.test(text) ? null : infoLabel(S.chat, n);
  const footer = h("div", { class: "foot", "data-mid": m.id });
  const extra = h("div", { class: "extra", hidden: true });
  const node = h("div", { class: "msg info", "data-id": m.id },
    label ? h("div", { class: "rule" }, label) : null,
    photoNode(m),
    text ? h("div", { class: "main" },
      h("div", { class: "txt", lang: SPEECH[myLang] }, text),
      speakBtn(`${m.id}-info`, text, myLang)) : null,
    footer, extra);
  fillFooter(footer, m, extra);
  if (!m._status) queueMicrotask(() => watchSeen(node, m));
  return node;
}

function messageNode(m) {
  if ((S.chat?.kind === "info" || m.kind === "info") && !m._status) {
    const info = infoNode(m);
    if (info) return info;
  }
  const pair = pairOf(m);
  if (pair) return pairNode(m, pair);
  const mine = m.sender_id === S.me.id;
  const myLang = S.me.lang;
  const forMe = (m.mentions ?? []).includes(S.me.id);
  const tr = m.lang === myLang ? null : cachedTr(m, myLang);
  const mainText = m.lang === myLang ? m.body : (tr?.text ?? m.body);
  const mainLang = m.lang === myLang ? myLang : (tr ? myLang : m.lang);

  const footer = h("div", { class: "foot", "data-mid": m.id });
  const extra = h("div", { class: "extra", hidden: true });
  const node = h("div", { class: `msg${mine ? " mine" : ` ${fromClass(m)}`}${forMe ? " forme" : ""}`, "data-id": m.id },
    h("div", { class: "meta" },
      mine ? null : avatar(m.sender_id, 24),
      h("span", { class: "who" }, nameOf(m.sender_id)),
      (m.mentions ?? []).length ? h("span", { class: "mention" }, `→ ${m.mentions.map(nameOf).join(", ")}`) : null,
      h("span", { class: "when" }, `${sameDay(m.created_at, new Date().toISOString()) ? "" : `${day(m.created_at)} `}${time(m.created_at)}`),
      statusNode(m)),
    photoNode(m),
    m.body ? h("div", { class: "main" },
      h("div", { class: "txt", lang: SPEECH[mainLang] }, mainText),
      speakBtn(`${m.id}-main`, mainText, mainLang)) : null,
    // оригінал дрібно, якщо читаю переклад
    m.body && m.lang !== myLang && tr
      ? h("div", { class: "orig", lang: SPEECH[m.lang] },
        h("span", { class: "tag" }, LANG_SHORT[m.lang] ?? m.lang), h("span", { class: "otext" }, m.body),
        speakBtn(`${m.id}-orig`, m.body, m.lang, true))
      : null,
    // перекладу моєю мовою немає — переклад на вимогу
    m.body && m.lang !== myLang && !tr && !m._status
      ? h("button", { type: "button", class: "trbtn", onclick: async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        b.textContent = t("translating");
        try {
          const res = await callFn("translate", { text: m.body, source: m.lang, targets: [myLang] });
          const x = res.translations?.[0];
          if (x) store.set(`tr:${m.id}:${myLang}`, x);
          updateMessage(m.id, {});
        } catch { toast(t("trError")); b.disabled = false; b.textContent = `🌐 ${t("translate")}`; }
      } }, `🌐 ${t("translate")}`)
      : null,
    footer,
    extra);
  fillFooter(footer, m, extra);
  return node;
}

function msgMeta(m) {
  const mine = m.sender_id === S.me.id;
  return h("div", { class: "meta" },
    mine ? null : avatar(m.sender_id, 24),
    h("span", { class: "who" }, nameOf(m.sender_id)),
    (m.mentions ?? []).length ? h("span", { class: "mention" }, `→ ${m.mentions.map(nameOf).join(", ")}`) : null,
    h("span", { class: "when" }, `${sameDay(m.created_at, new Date().toISOString()) ? "" : `${day(m.created_at)} `}${time(m.created_at)}`),
    statusNode(m));
}

function pairNode(m, pair) {
  const mine = m.sender_id === S.me.id;
  const forMe = (m.mentions ?? []).includes(S.me.id);
  const part = (key, text, lang, cls) => h("div", { class: `main part${cls}` },
    h("span", { class: "tag" }, LANG_SHORT[lang] ?? lang),
    h("div", { class: "txt", lang: SPEECH[lang] }, text),
    speakBtn(`${m.id}-${key}`, text, lang));
  const footer = h("div", { class: "foot", "data-mid": m.id });
  const extra = h("div", { class: "extra", hidden: true });
  const node = h("div", { class: `msg pair${mine ? " mine" : ` ${fromClass(m)}`}${forMe ? " forme" : ""}`, "data-id": m.id },
    msgMeta(m),
    photoNode(m),
    part("o", m.body, m.lang, ""),
    part("t", pair.text, pair.lang, " second"),
    footer, extra);
  fillFooter(footer, m, extra);
  return node;
}

function fillFooter(footer, m, extra) {
  extra ??= footer.parentElement?.querySelector(".extra");
  const arr = S.reactions.get(m.id) ?? [];
  const counts = new Map();
  for (const r of arr) counts.set(r.emoji, [...(counts.get(r.emoji) ?? []), r.user_id]);
  const myR = arr.find((r) => r.user_id === S.me.id)?.emoji;
  const chips = [...counts.entries()].map(([emoji, users]) => h("button", {
    type: "button", class: `react${users.includes(S.me.id) ? " mine" : ""}`, title: users.map(nameOf).join(", "),
    onclick: () => react(m.id, emoji),
  }, users.length > 1 ? `${emoji} ${users.length}` : emoji));

  const showExtra = (content) => {
    if (!extra.hidden && extra.dataset.kind === content.kind) { extra.hidden = true; return; }
    extra.dataset.kind = content.kind;
    extra.replaceChildren(...content.nodes);
    extra.hidden = false;
  };

  const tools = [];
  if (!m._status) {
    tools.push(h("button", { type: "button", class: "tool", "aria-label": "Reaction", onclick: () => showExtra({
      kind: "react",
      nodes: [h("div", { class: "picker" }, EMOJIS.map((e) => h("button", {
        type: "button", class: `react${myR === e ? " mine" : ""}`, onclick: () => { extra.hidden = true; react(m.id, e); },
      }, e)))],
    }) }, icon("smile", 18)));
  }
  const trs = m.translations ?? [];
  if ((m.sender_id === S.me.id || isAdmin()) && trs.some((x) => x.back)) {
    tools.push(h("button", { type: "button", class: "tool", "aria-label": t("check"), onclick: () => showExtra({
      kind: "check",
      nodes: [h("div", { class: "lbl" }, `${t("check")}:`), ...trs.filter((x) => x.back).map((x) => h("div", { class: "check" },
        h("b", {}, `${LANG_SHORT[x.lang] ?? x.lang}: `), x.back))],
    }) }, icon("info", 18)));
  }
  if (isAdmin() && trs.some((x) => x.lang !== S.me.lang)) {
    tools.push(h("button", { type: "button", class: "tool", "aria-label": t("otherLangs"), onclick: () => showExtra({
      kind: "langs",
      nodes: trs.filter((x) => x.lang !== S.me.lang).map((x) => h("div", { class: "orig" },
        h("span", { class: "tag" }, LANG_SHORT[x.lang] ?? x.lang), h("span", { class: "otext" }, x.text),
        speakBtn(`${m.id}-${x.lang}`, x.text, x.lang, true))),
    }) }, icon("globe", 18)));
  }
  if (!m._status && !String(m.id).startsWith("local-")) {
    // 👁 скільки людей переглянули (без відправника й тестових); натиснути — хто саме і коли
    const seen = (S.reads.get(m.id) ?? []).filter((id) => id !== m.sender_id && S.profiles[id] && !S.profiles[id].is_test);
    tools.push(h("button", { type: "button", class: "tool reads", "aria-label": t("read"), onclick: () => showExtra({
      kind: "reads",
      nodes: seen.length
        ? [...seen].sort((a, b) => String(S.readAt?.get(`${m.id}:${a}`) ?? "").localeCompare(String(S.readAt?.get(`${m.id}:${b}`) ?? "")))
          .map((id) => { const at = S.readAt?.get(`${m.id}:${id}`);
            return h("div", { class: "lbl" }, `✓✓ ${nameOf(id)}${at ? ` · ${day(at)} ${time(at)}` : ""}`); })
        : [h("div", { class: "lbl" }, t("noReadsYet"))],
    }) }, icon("eye", 16), ` ${seen.length}`));
  }
  if (isAdmin() && !m._status && !String(m.id).startsWith("local-")) {
    if (m.lang === S.me.lang) {
      tools.push(h("button", { type: "button", class: "tool", "aria-label": t("editMsg"), onclick: () => {
        const area = h("textarea", { rows: "4", style: "width:100%;font-size:16px" });
        area.value = m.body;
        const save = h("button", { class: "btn", type: "button", style: "flex:1" }, t("saveEdit"));
        save.addEventListener("click", async () => {
          const body = area.value.trim();
          if (!body || body === m.body) { extra.hidden = true; return; }
          save.disabled = true; save.textContent = t("translating");
          try {
            const targets = [...new Set([...targetLangs(m.lang), ...(m.translations ?? []).map((x) => x.lang)])].filter((l) => l !== m.lang);
            const res = targets.length ? await callFn("translate", { text: body, source: m.lang, targets }) : { translations: [] };
            const patch = { body, translations: res.translations ?? [], edited_at: new Date().toISOString() };
            const { error } = await sb.from("messages").update(patch).eq("id", m.id);
            if (error) throw error;
            updateMessage(m.id, patch);
            toast(t("edited"));
          } catch (err) { toast(err.message ?? t("trError")); save.disabled = false; save.textContent = t("saveEdit"); }
        });
        showExtra({ kind: "edit", nodes: [h("div", { class: "lbl" }, t("editHint")), area,
          h("div", { style: "display:flex;gap:8px" }, h("button", { class: "btn light", type: "button", onclick: () => { extra.hidden = true; } }, t("cancel")), save)] });
        area.focus();
      } }, "✏️"));
    }
    tools.push(h("button", { type: "button", class: "tool", "aria-label": t("deleteMsg"), onclick: async () => {
      if (!confirm(t("deleteAsk"))) return;
      const { error } = await sb.from("messages").delete().eq("id", m.id);
      if (error) return toast(error.message);
      removeMessage(m.id);
    } }, "🗑"));
  }
  footer.replaceChildren(h("div", { class: "chips" }, chips), h("div", { class: "tools" }, tools));
}

function redrawFooter(mid) {
  const footer = document.querySelector(`.foot[data-mid="${mid}"]`);
  const m = S.messages.find((x) => x.id === mid);
  if (footer && m) fillFooter(footer, m);
}

async function react(mid, emoji) {
  const mine = (S.reactions.get(mid) ?? []).find((r) => r.user_id === S.me.id);
  if (mine?.emoji === emoji) {
    setReaction({ message_id: mid, user_id: S.me.id, emoji: null });
    await sb.from("reactions").delete().match({ message_id: mid, user_id: S.me.id });
    return;
  }
  const r = { message_id: mid, user_id: S.me.id, emoji };
  setReaction(r);
  const { error } = await sb.from("reactions").upsert(r, { onConflict: "message_id,user_id" });
  if (error) { toast(error.message); setReaction(mine ?? { ...r, emoji: null }); }
}

/** Мови, на які перекладати: хто зараз на зміні, кого вибрали, адміністратори й українська. */
function targetLangs(sourceLang) {
  const admins = Object.values(S.profiles).filter((p) => p.role === "admin").map((p) => p.lang);
  let readers;
  if (S.chat.kind === "shift") {
    const green = S.members.filter(isGreen);
    readers = [...(green.length ? green : S.members), ...S.mentions];
  } else {
    readers = S.members;
  }
  const langs = readers.map((id) => S.profiles[id]?.lang);
  return [...new Set([...langs, ...admins, "uk"])]
    .filter((l) => l && l !== sourceLang && (S.activeLangs ?? ALL_LANGS).includes(l));
}

// Люди в чаті зміни: згорнутий рядок 🟢/🔴, розгорнути — вибрати, кому
function peopleStrip() {
  const wrap = h("div", { class: "people" });
  fillPeople(wrap);
  return wrap;
}

let peopleOpen = false;
function fillPeople(wrap) {
  const people = S.members
    .filter((id) => id !== S.me.id && S.profiles[id]?.role !== "admin")
    .sort((a, b) => Number(isGreen(b)) - Number(isGreen(a)) || nameOf(a).localeCompare(nameOf(b)));
  const green = people.filter(isGreen);
  const summary = h("button", { type: "button", class: "summary", "aria-expanded": peopleOpen ? "true" : "false",
    onclick: () => { peopleOpen = !peopleOpen; fillPeople(wrap); } },
    h("span", { class: "dot green", "aria-hidden": "true" }), ` ${green.length} ${t("onShift")}`,
    green.length ? `: ${green.map((id) => nameOf(id) + breakTag(id)).join(", ")}` : "",
    h("span", { class: "chev" }, peopleOpen ? " ▴" : " ▾"));
  const chips = peopleOpen ? h("div", { class: "chiprow" }, people.map((id) => {
    const picked = S.mentions.includes(id);
    return h("button", {
      type: "button", class: `person${picked ? " picked" : ""}`, "aria-pressed": picked ? "true" : "false",
      onclick: () => {
        S.mentions = picked ? S.mentions.filter((x) => x !== id) : [...S.mentions, id];
        redrawPeople();
      },
    }, h("span", { class: `dot ${isGreen(id) ? "green" : "red"}`, "aria-hidden": "true" }), avatar(id, 22), nameOf(id), breakTag(id));
  })) : null;
  wrap.replaceChildren(...[summary, chips].filter(Boolean));
}

function redrawPeople() {
  const wrap = document.querySelector(".people");
  if (wrap) fillPeople(wrap);
  const chips = document.querySelector(".mentions");
  if (chips) fillMentionChips(chips);
}

function fillMentionChips(box) {
  box.hidden = !S.mentions.length;
  box.replaceChildren(
    h("span", { class: "lbl" }, `${t("to")}:`),
    ...S.mentions.map((id) => h("button", { type: "button", class: "chip",
      onclick: () => { S.mentions = S.mentions.filter((x) => x !== id); redrawPeople(); } }, `${nameOf(id)} ✕`)));
}

function phraseLabel(p, lang = S.me.lang) {
  if (lang === "uk") return p.uk;
  return (p.translations ?? []).find((x) => x.lang === lang)?.text ?? p.uk;
}

function myPhrases() {
  const role = S.me.role;
  return S.phrases.filter((p) => role === "admin" || p.audience === "all" || p.audience === role);
}

async function startBreaks(minutes, who) {
  const ids = who.length ? who : S.members.filter((id) => isGreen(id) && S.profiles[id]?.role === "worker");
  if (!ids.length) return;
  const now = Date.now();
  const rows = ids.map((user_id) => ({
    chat_id: S.chat.id, user_id, starts_at: new Date(now).toISOString(),
    planned_end: new Date(now + minutes * 60000).toISOString(), created_by: S.real?.id ?? S.me.id,
  }));
  const { error } = await sb.from("breaks").insert(rows);
  if (error) toast(error.message);
  await loadBreaks();
  redrawPeople();
}

async function endBreaksNow() {
  await sb.from("breaks").update({ planned_end: new Date().toISOString() })
    .eq("chat_id", S.chat.id).eq("status", "on_break").gt("planned_end", new Date().toISOString());
  await loadBreaks();
  redrawPeople();
}

async function sendPhrase(p) {
  const who = [...S.mentions];
  if (canManagePresence() && p.break_minutes) startBreaks(p.break_minutes, who);
  if (canManagePresence() && p.ends_break) endBreaksNow();
  const myLang = S.me.lang;
  const own = myLang === "uk" ? null : (p.translations ?? []).find((x) => x.lang === myLang);
  const lang = myLang === "uk" || !own ? "uk" : myLang;
  const wanted = new Set(targetLangs(lang));
  const all = [{ lang: "uk", text: p.uk, back: "" }, ...(p.translations ?? [])];
  await queueMessage({
    chat_id: S.chat.id, sender_id: S.me.id, mentions: S.mentions, kind: "phrase",
    lang, body: lang === "uk" ? p.uk : own.text, translations: all.filter((x) => x.lang !== lang && wanted.has(x.lang)),
  });
}

/** «📢 Надіслати сповіщення» — для адміністрації в «Важливо» і «Скарги»:
 *  сповіщення про першу з останньої пачки ваших повідомлень (щоб у сповіщенні був заголовок) */
function pingBar(chat) {
  if (!isAdmin() || S.preview || !["Important: what's new", "Complaints"].includes(chat.name_en)) return null;
  return h("button", { type: "button", class: "guidebar ping", onclick: async (e) => {
    const mine = S.messages.filter((m) => m.sender_id === S.me.id && !m._status);
    if (!mine.length) { toast("Тут немає ваших повідомлень — сповіщення надсилається про ваше повідомлення.", 4000); return; }
    const last = new Date(mine[mine.length - 1].created_at).getTime();
    const first = mine.find((m) => new Date(m.created_at).getTime() >= last - 10 * 60 * 1000);
    if (!confirm("Надіслати працівникам сповіщення про нові повідомлення в цьому розділі?")) return;
    const b = e.currentTarget; b.disabled = true;
    try {
      const r = await callFn("notify", { action: "send", message_id: first.id });
      toast(`✅ Надіслано: ${r?.sent ?? 0}`, 2500);
    } catch (err) { console.warn("ping", err); toast("⚠️ Не вдалося. Спробуйте ще раз.", 4000); }
    finally { b.disabled = false; }
  } }, "📢 Надіслати сповіщення працівникам");
}

function renderChat() {
  const chat = S.chat;
  const isShift = chat.kind === "shift";
  const list = h("div", { class: "msgs" }, S.messages.map(messageNode));
  const canWrite = !S.preview && (isAdmin() || !chat.admins_only_post);

  const text = h("textarea", { id: "text", rows: 1, placeholder: t("typeHere"), "aria-label": t("typeHere") });
  // поле росте разом із текстом (до ~40% екрана), щоб було видно, що надиктовано
  text.addEventListener("input", () => {
    const st = text.scrollTop;
    const max = Math.max(140, Math.round(window.innerHeight * 0.4));
    text.style.height = "auto";
    text.style.height = `${Math.min(text.scrollHeight, max)}px`;
    text.scrollTop = st; // не стрибати на початок під час виправлень
  });

  const preview = h("div", { class: "preview", hidden: true });
  const goBtn = h("button", { class: "round go", type: "button", "aria-label": t("send") }, icon("send"));
  const micBtn = h("button", { class: "round mic", type: "button", "aria-label": "Mic" }, icon("mic"));
  const phraseBtn = h("button", { class: "round mic", type: "button", "aria-label": "Quick" }, icon("bolt"));
  const photoInput = h("input", { type: "file", accept: "image/*", hidden: true });
  const photoBtn = h("button", { class: "round mic photo", type: "button", "aria-label": t("photoBtn"), title: t("photoBtn"), onclick: () => photoInput.click() }, "📷");
  photoInput.addEventListener("change", async () => {
    const file = photoInput.files?.[0];
    photoInput.value = "";
    if (!file) return;
    micBtn.stopMic?.();
    photoBtn.disabled = true;
    toast(t("photoSending"), 15000);
    try {
      const photo = await uploadPhoto(chat.id, file);
      const body = text.value.trim();
      clearText();
      const targets = body ? targetLangs(S.me.lang) : [];
      await queueMessage({ chat_id: chat.id, sender_id: S.me.id, mentions: S.mentions, kind: "text",
        lang: S.me.lang, body, translations: [], photo }, { needsTranslate: targets.length > 0, targets });
      toast("✅", 800);
    } catch (e) {
      console.warn("photo", e);
      toast(t("photoFail"), 5000);
    } finally { photoBtn.disabled = false; }
  });
  const mentionBox = h("div", { class: "mentions", hidden: true });
  fillMentionChips(mentionBox);

  const phrasePanel = h("div", { class: "phrases", hidden: true });
  let phraseCat = "work";
  const drawPhrases = () => {
    const items = myPhrases().filter((p) => (p.category ?? "work") === phraseCat);
    phrasePanel.replaceChildren(
      h("div", { class: "tabs" }, ["work", "break"].map((c) => h("button", {
        type: "button", class: `tab${phraseCat === c ? " on" : ""}`, onclick: () => { phraseCat = c; drawPhrases(); },
      }, t(c)))),
      h("div", { class: "plist" }, items.length
        ? items.map((p) => h("button", { type: "button", class: "phrase",
          onclick: async () => { phrasePanel.hidden = true; await sendPhrase(p); } }, phraseLabel(p)))
        : h("span", { class: "lbl" }, t("noPhrases"))));
  };
  phraseBtn.addEventListener("click", () => { drawPhrases(); phrasePanel.hidden = !phrasePanel.hidden; });

  let pending = null; // переклад, що чекає підтвердження
  function closePreview() { pending = null; preview.hidden = true; preview.replaceChildren(); }
  text.addEventListener("input", closePreview);

  function clearText() { text.value = ""; text.style.height = "auto"; }

  async function doSend() {
    if (!pending) return;
    const p = pending;
    closePreview();
    clearText();
    await queueMessage({
      chat_id: chat.id, sender_id: S.me.id, mentions: S.mentions, kind: "text",
      lang: p.source, body: p.text, translations: p.translations,
    });
  }

  let lastSent = { body: "", at: 0 };
  async function doTranslate() {
    micBtn.stopMic?.(); // мікрофон більше нічого не допише в поле
    const body = text.value.trim();
    if (!body) return;
    // захист від подвійного натискання: той самий текст протягом 5 секунд не надсилаємо вдруге
    if (body === lastSent.body && Date.now() - lastSent.at < 5000) { clearText(); return; }
    lastSent = { body, at: Date.now() };
    if (pending) return doSend();
    const targets = targetLangs(S.me.lang);
    // Надсилаємо одразу: повідомлення з'являється з ⏳, переклад робиться в дорозі.
    // Перевірити «як зрозуміють» можна потім значком ⓘ під повідомленням.
    clearText();
    return queueMessage({ chat_id: chat.id, sender_id: S.me.id, mentions: S.mentions, kind: "text",
      lang: S.me.lang, body, translations: [] }, { needsTranslate: targets.length > 0, targets });
    goBtn.disabled = true;
    preview.hidden = false;
    preview.replaceChildren(h("div", { class: "lbl" }, t("translating")));
    try {
      pending = await callFn("translate", { text: body, source: S.me.lang, targets });
    } catch {
      closePreview();
      goBtn.disabled = false;
      return toast(t("trError"));
    }
    goBtn.disabled = false;
    if (!pending.translations.length) return doSend();
    preview.replaceChildren(
      ...pending.translations.map((x, i) => h("div", { class: "pv" },
        h("div", { class: "orig" }, h("span", { class: "tag" }, LANG_SHORT[x.lang] ?? x.lang),
          h("span", { class: "otext" }, x.text), speakBtn(`pv-${i}`, x.text, x.lang, true)),
        h("div", { class: "check" }, `${t("check")}: «${x.back}»`))),
      h("div", { style: "display:flex;gap:8px" },
        h("button", { class: "btn light", type: "button", onclick: () => { closePreview(); text.focus(); } }, t("edit")),
        h("button", { class: "btn", type: "button", style: "flex:1", onclick: doSend }, t("send"))));
  }
  goBtn.addEventListener("click", doTranslate);

  // Голосовий ввід: Soniox (однаково на всіх телефонах), інакше — вбудований у браузер
  attachMic(micBtn, text, S.me.lang);

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: () => (S.backTo ?? renderChats)(), "aria-label": t("chats") }, S.me.role === "supervisor" && !S.backTo ? "☰" : "←"),
      h("div", { class: "grow" }, h("h1", {}, chatName(chat))),
      h("button", { type: "button", "aria-label": t("refresh"), title: t("refresh"), onclick: async (e) => {
        const b = e.currentTarget; b.disabled = true; b.classList.add("spin");
        await syncChat(true); await loadReads(S.messages.filter((m) => !m._status).map((m) => m.id));
        S.messages.forEach((m) => redrawFooter(m.id));
        b.disabled = false; b.classList.remove("spin"); toast(t("refreshed"), 1200);
      } }, "🔄"),
      muteButton(chat),
      canManagePresence() ? h("button", { onclick: renderRating, "aria-label": "Оцінки за зміну" }, "⭐") : null,
      canManagePresence() ? h("button", { onclick: renderPresence, "aria-label": "Хто на зміні" }, "🕘") : null),
    isHowto(chat) && guideRole() ? h("button", { type: "button", class: "guidebar", onclick: () => renderGuide(chat) }, t("guideBtn")) : null,
    pingBar(chat),
    breakSlot(),
    ratingBar(),
    isShift ? peopleStrip() : null,
    canManagePresence() && S.events.length
      ? h("button", { type: "button", class: "reqbar", onclick: renderPresence }, `🏠 ${S.events.length}: ${S.events.map((e) => nameOf(e.user_id)).join(", ")} — просить піти раніше`)
      : null,
    list,
    canWrite
      ? h("div", { class: "compose" },
        preview, phrasePanel, mentionBox,
        h("div", { class: "row" }, (S.me.role === "supervisor" && chat.kind === "shift") || (S.me.role === "worker" && (chat.kind === "shift" || chat.audience === "common")) ? phraseBtn : null, photoBtn, photoInput, micBtn, text, goBtn))
      : h("div", { class: "compose" }, h("div", { class: "lbl", style: "text-align:center" }, S.preview ? `👁 ${t("previewOnly")}` : t("adminsOnly"))));
  if (isSchedule(chat) && S.workSchedule) {
    // попередній місяць — складений, під поточним (там же «Фактично відпрацьовано» за той місяць)
    if (S.workSchedulePrev) list.prepend(h("details", { class: "prevmonth" },
      h("summary", {}, `📁 ${S.workSchedulePrev.title?.[S.me.lang] ?? S.workSchedulePrev.title?.en ?? "Previous month"}`),
      scheduleCard(S.workSchedulePrev, "prev")));
    list.prepend(scheduleCard(S.workSchedule));
    loadScheduleRatings();
  }
  if (chat.kind === "info") list.scrollTop = 0; // правила читають згори вниз
  else toBottom(true);
}

// ---------- оцінки за зміну (завсклад, адміністратор) ----------

/** Зміна завсклада в цьому чаті: поточна або щойно завершена (до 6 год тому). */
function supervisorWindow() {
  const sup = S.chat?.supervisor_id;
  const now = Date.now();
  const rows = S.presence.filter((p) => p.user_id === sup && Date.parse(p.starts_at) <= now && Date.parse(p.ends_at) > now - 6 * 3600 * 1000)
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  if (rows.length) return { from: Date.parse(rows[0].starts_at), to: Date.parse(rows[0].ends_at), row: rows[0] };
  // Завсклад не відмічав «Моя зміна» — беремо його добу з графіка завскладів (9:00 → 9:00):
  // сьогоднішню, або вчорашню, якщо з її кінця минуло не більше 6 год.
  const today = shiftDay();
  for (const day of [today, addDays(today, -1)]) {
    if (dutySup(day).person?.id !== sup) continue;
    const from = kyivTimeOf(day, SHIFT_START).getTime(), to = from + 24 * 3600 * 1000;
    if (to > now - 6 * 3600 * 1000) return { from, to, row: { roster: true, day } };
  }
  return { from: now - 24 * 3600 * 1000, to: now, row: null };
}

/** Кнопка для завсклада: за 2 год до кінця зміни і до 6 год після */
function ratingBar() {
  if (S.chat?.kind !== "shift" || S.chat.supervisor_id !== S.me.id) return null;
  const w = supervisorWindow();
  if (!w.row || w.to - Date.now() > 2 * 3600 * 1000) return null;
  return h("button", { type: "button", class: "ratebar", onclick: renderRating }, "⭐ Закінчити зміну й оцінити працівників");
}

async function renderRating() {
  const w = supervisorWindow();
  const shiftDate = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(w.from));
  const overlap = (p) => Math.max(0, Math.min(Date.parse(p.ends_at), w.to, Date.now()) - Math.max(Date.parse(p.starts_at), w.from));
  const worked = new Map();
  for (const p of S.presence) {
    if (S.profiles[p.user_id]?.role !== "worker") continue;
    const ms = overlap(p);
    if (ms > 0) worked.set(p.user_id, (worked.get(p.user_id) ?? 0) + ms);
  }
  const { data: old } = await sb.from("ratings").select("*").eq("chat_id", S.chat.id).eq("shift_date", shiftDate);
  const state = new Map((old ?? []).map((r) => [r.user_id, { score: r.score, comment: r.comment ?? "" }]));
  const people = [...worked.keys()].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  const cards = people.map((id) => {
    const st = state.get(id) ?? { score: 0, comment: "" };
    state.set(id, st);
    const stars = h("div", { class: "stars", role: "radiogroup", "aria-label": `Оцінка ${nameOf(id)}` });
    const drawStars = () => stars.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h("button", {
      type: "button", class: `star${n <= st.score ? " on" : ""}`, role: "radio", "aria-checked": n === st.score ? "true" : "false",
      "aria-label": `${n}`, onclick: () => { st.score = n; drawStars(); },
    }, n <= st.score ? "★" : "☆")));
    drawStars();
    const ta = h("textarea", { rows: 2, placeholder: "Коментар (необов'язково) — можна голосом 🎤", "aria-label": `Коментар ${nameOf(id)}` });
    ta.value = st.comment;
    ta.addEventListener("input", () => { st.comment = ta.value; });
    const mic = attachMic(h("button", { type: "button", class: "round mic", "aria-label": "Mic" }, icon("mic")), ta, "uk");
    return h("div", { class: "card form" },
      h("div", { style: "display:flex;justify-content:space-between;gap:8px" },
        h("span", { style: "display:flex;align-items:center;gap:8px" }, avatar(id, 40), h("strong", {}, nameOf(id))),
        h("span", { class: "lbl" }, `на зміні ${dur(worked.get(id))}`)),
      stars,
      h("div", { class: "row", style: "display:flex;gap:8px;align-items:flex-end" }, mic, ta));
  });

  const save = h("button", { class: "btn", type: "button" }, S.chat.supervisor_id === S.me.id && w.row && w.to > Date.now()
    ? "Зберегти оцінки й закінчити зміну" : "Зберегти оцінки");
  save.addEventListener("click", async () => {
    const rows = [...state.entries()].filter(([, v]) => v.score > 0).map(([user_id, v]) => ({
      chat_id: S.chat.id, supervisor_id: S.chat.supervisor_id, user_id, shift_date: shiftDate,
      score: v.score, comment: v.comment.trim() || null,
    }));
    const missing = people.filter((id) => !(state.get(id)?.score > 0)).map(nameOf);
    if (missing.length && !confirm(`Без оцінки: ${missing.join(", ")}. Зберегти так?`)) return;
    save.disabled = true;
    if (rows.length) {
      const { error } = await sb.from("ratings").upsert(rows, { onConflict: "chat_id,user_id,shift_date" });
      if (error) { save.disabled = false; return toast(error.message); }
    }
    if (S.chat.supervisor_id === S.me.id && w.row && w.to > Date.now()) {
      await sb.from("shift_presence").update({ ends_at: new Date().toISOString() }).eq("id", w.row.id);
      await loadPresence();
    }
    toast("Оцінки збережено");
    renderChat();
  });

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChat, "aria-label": "Назад" }, "←"),
      h("div", { class: "grow" }, h("h1", {}, "⭐ Оцінки за зміну"),
        h("div", { class: "sub" }, `${chatName(S.chat)} · ${day(new Date(w.from).toISOString())} ${time(new Date(w.from).toISOString())} – ${day(new Date(w.to).toISOString())} ${time(new Date(w.to).toISOString())}`))),
    h("div", { class: "page" },
      h("div", { class: "card lbl" }, "1 — дуже погано, 5 — відмінно. Коментар можна надиктувати 🎤. Оцінки бачать адміністратори; працівники — лише якщо адміністратор це дозволить."),
      people.length ? cards : h("div", { class: "card" }, "За цю зміну немає працівників у графіку."),
      save));
}

// ---------- хто на зміні (адміністратор або завсклад цієї зміни) ----------

const canManagePresence = () => S.chat?.kind === "shift" && (isAdmin() || S.chat.supervisor_id === S.me.id);

/** Дата/година за Києвом → момент часу (працює правильно навіть на телефоні з іншим часовим поясом). */
function kyivToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** "2026-12-06", 0, 0 → момент 06.12 00:00 за Києвом */
function kyivDateTime(dateStr, hour, minute = 0, addDays = 0) {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const guess = new Date(Date.UTC(y, mo - 1, d + addDays, hour, minute));
  const kyivHour = +new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(guess);
  let diff = kyivHour - hour;
  if (diff > 12) diff -= 24;
  if (diff < -12) diff += 24;
  return new Date(guess.getTime() - diff * 3600 * 1000);
}

function kyivAt(daysFromToday, hour) {
  return kyivDateTime(kyivToday(), hour, 0, daysFromToday);
}

function kyivHourNow() {
  return +new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date());
}

function shiftWindow(kind) {
  const early = kyivHourNow() < SHIFT_START; // до 9 ранку — ще триває вчорашня ніч/доба
  if (kind === "day") return [kyivAt(0, SHIFT_START), kyivAt(0, SHIFT_START + 12)];
  const NIGHT = SHIFT_START + 12;
  if (kind === "night") return early ? [kyivAt(-1, NIGHT), kyivAt(0, SHIFT_START)] : [kyivAt(0, NIGHT), kyivAt(1, SHIFT_START)];
  if (kind === "full") return early ? [kyivAt(-1, SHIFT_START), kyivAt(0, SHIFT_START)] : [kyivAt(0, SHIFT_START), kyivAt(1, SHIFT_START)];
  return null;
}

async function setPresence(uid, kind, hours = 0, startAt = null) {
  const from = startAt ?? new Date();
  const win = kind === "call" ? [from, new Date(from.getTime() + hours * 3600 * 1000)] : shiftWindow(kind);
  const { error } = await sb.from("shift_presence").insert({
    chat_id: S.chat.id, user_id: uid, kind, created_by: S.me.id,
    starts_at: win[0].toISOString(), ends_at: win[1].toISOString(),
  });
  if (error) return toast(error.message);
  await loadPresence();
  renderPresence();
}

async function endPresence(uid, rerender = true) {
  const now = new Date().toISOString();
  await sb.from("shift_presence").delete().eq("chat_id", S.chat.id).eq("user_id", uid).gt("starts_at", now);
  await sb.from("shift_presence").update({ ends_at: now })
    .eq("chat_id", S.chat.id).eq("user_id", uid).lte("starts_at", now).gt("ends_at", now);
  await loadPresence();
  if (rerender) renderPresence();
}

async function addEvent(uid, kind, reason, handled = true) {
  const { data: ev, error } = await sb.from("shift_events")
    .insert({ chat_id: S.chat.id, user_id: uid, kind, reason: reason || null, handled, created_by: S.real?.id ?? S.me.id })
    .select().single();
  if (error) return toast(error.message);
  callFn("notify", { action: "event", event_id: ev.id }).catch(() => {});
}

/** Відпустити додому зараз (завсклад або адміністратор) */
async function releaseHome(uid, reason, request = null) {
  await endPresence(uid, false);
  await sb.from("breaks").update({ status: "back", back_at: new Date().toISOString() })
    .eq("chat_id", S.chat.id).eq("user_id", uid).eq("status", "on_break");
  if (request) await sb.from("shift_events").update({ handled: true }).eq("id", request.id);
  await addEvent(uid, "early_leave", reason || request?.reason);
  await loadBreaks();
  toast(`${nameOf(uid)}: відпущено додому`);
  renderPresence();
}

async function markBack(b) {
  await sb.from("breaks").update({ status: "back", back_at: b.back_at ?? new Date().toISOString() }).eq("id", b.id);
  await loadBreaks();
  renderPresence();
}

async function markNotReturned(uid, b) {
  const reason = prompt(`${nameOf(uid)}: не повернувся з перерви. Коментар (необов'язково):`, "");
  if (reason === null) return;
  if (b) await sb.from("breaks").update({ status: "not_returned", note: reason || null }).eq("id", b.id);
  await addEvent(uid, "not_returned", reason);
  await loadBreaks();
  renderPresence();
}

function breakText(uid) {
  const b = S.breaks.filter((x) => x.user_id === uid).sort((a, c) => Date.parse(c.starts_at) - Date.parse(a.starts_at))[0];
  if (!b) return null;
  const left = Date.parse(b.planned_end) - Date.now();
  if (b.status === "on_break") return left > 0 ? `☕ перерва до ${time(b.planned_end)}` : `⏰ запізнюється +${dur(-left)}`;
  if (b.status === "back") return `✅ повернувся з перерви о ${time(b.back_at)}`;
  return `⚠️ не повернувся з перерви (${time(b.planned_end)})`;
}

function presenceText(uid) {
  const now = Date.now();
  const rows = S.presence.filter((p) => p.user_id === uid && Date.parse(p.ends_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  if (!rows.length) return "не на зміні";
  return rows.map((p) => `${Date.parse(p.starts_at) <= now ? "🟢 " : ""}${day(p.starts_at)} ${time(p.starts_at)} – ${day(p.ends_at)} ${time(p.ends_at)}`).join("; ");
}

function renderPresence() {
  const people = S.members.filter((id) => S.profiles[id]?.role !== "admin")
    .sort((a, b) => Number(isGreen(b)) - Number(isGreen(a)) || nameOf(a).localeCompare(nameOf(b)));
  const btn = (label, fn) => h("button", { type: "button", class: "btn light small", onclick: fn }, label);
  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: () => { renderChat(); }, "aria-label": "Назад" }, "←"),
      h("div", { class: "grow" }, h("h1", {}, "Хто на зміні"), h("div", { class: "sub" }, chatName(S.chat)))),
    h("div", { class: "page" },
      S.events.map((e) => h("div", { class: "card form reqcard" },
        h("strong", {}, `🏠 ${nameOf(e.user_id)} просить піти раніше (${time(e.created_at)})`),
        h("div", {}, e.reason ?? ""),
        h("div", { class: "btnrow" },
          h("button", { type: "button", class: "btn small", onclick: () => releaseHome(e.user_id, null, e) }, "Відпустити"),
          h("button", { type: "button", class: "btn light small", onclick: async () => {
            await sb.from("shift_events").update({ handled: true }).eq("id", e.id);
            await loadBreaks(); renderPresence();
          } }, "Не відпускати")))),
      h("div", { class: "card lbl" }, `На сьогодні: «День» ${SHIFT_START}:00–${SHIFT_START + 12}:00 · «Ніч» ${SHIFT_START + 12}:00–${SHIFT_START}:00 · «Доба» ${SHIFT_START}:00–${SHIFT_START}:00.`+" На інший день — «Викликати на певний час…»: дата, початок (09:00 — день, 21:00 — ніч) і 12 год. «+1 / +2 год» — затримати чи викликати допомогти зараз. «Відпустити додому» — зняти зі зміни зараз."),
      people.map((id) => h("div", { class: "card" },
        h("div", { style: "display:flex;align-items:center;gap:8px;margin-bottom:8px" },
          h("span", { class: `dot ${isGreen(id) ? "green" : "red"}`, "aria-hidden": "true" }),
          avatar(id, 32),
          h("strong", {}, nameOf(id)),
          h("span", { class: "lbl", style: "margin-left:auto" }, presenceText(id))),
        h("div", { class: "btnrow" },
          isAdmin() ? btn("День", () => setPresence(id, "day")) : null,
          isAdmin() ? btn("Ніч", () => setPresence(id, "night")) : null,
          isAdmin() ? btn("Доба", () => setPresence(id, "full")) : null,
          btn("+1 год", () => setPresence(id, "call", 1)),
          btn("+2 год", () => setPresence(id, "call", 2)),
          btn("🏠 Відпустити додому", () => {
            const r = prompt(`Відпустити ${nameOf(id)} додому зараз. Причина (необов'язково):`, "");
            if (r !== null) releaseHome(id, r);
          })),
        breakText(id) ? h("div", { class: "lbl", style: "margin-top:6px" }, breakText(id)) : null,
        S.breaks.some((b) => b.user_id === id && b.status !== "not_returned" && Date.now() - Date.parse(b.starts_at) < 3 * 3600 * 1000)
          ? h("div", { class: "btnrow", style: "margin-top:6px" },
            openBreak(id) ? btn("✅ Повернувся", () => markBack(openBreak(id))) : null,
            btn("⚠️ Не повернувся", () => markNotReturned(id, openBreak(id) ?? S.breaks.filter((b) => b.user_id === id).sort((a, c) => Date.parse(c.starts_at) - Date.parse(a.starts_at))[0])))
          : null,
        callForm(id)))));
}

/** Викликати на певний час: дата, година, скільки годин */
function callForm(uid) {
  const d = h("input", { type: "date", value: kyivToday(), "aria-label": "Дата" });
  const tm = h("input", { type: "time", value: "00:00", "aria-label": "Початок" });
  const hrs = h("input", { type: "number", min: "1", max: "24", value: "2", style: "width:70px", "aria-label": "Годин" });
  return h("details", { style: "margin-top:6px" },
    h("summary", { class: "lbl" }, "Викликати на певний час…"),
    h("div", { class: "btnrow", style: "margin-top:6px;align-items:center" }, d, tm, hrs, h("span", { class: "lbl" }, "год"),
      h("button", { type: "button", class: "btn small", onclick: () => {
        const [hh, mm] = tm.value.split(":").map(Number);
        setPresence(uid, "call", Math.max(1, +hrs.value || 1), kyivDateTime(d.value, hh, mm));
      } }, "Додати")));
}

// ---------- 🖼 Інструкція з картинками (у «Як користуватися») ----------
// Працівники бачать тамільською, завскладі й адміністратори — українською. Знімки: docs/guide/*.jpg
const ICON_STEP = { uk: ["Іконка на головному екрані",
  "Додайте програму на головний екран і відкривайте її тільки з іконки Гочат (GoChat). Android: Chrome → ⋮ → «Додати на головний екран». iPhone: Safari → «Поділитися» → «На початковий екран»."],
  ta: ["Home Screen-ல icon",
  "App-ஐ phone Home Screen-ல சேருங்க. எப்பவும் GoChat icon-ல இருந்தே open பண்ணுங்க. Android: Chrome → ⋮ → «Add to Home screen». iPhone: Safari → «Share» → «Add to Home Screen»."] };
const GUIDE = {
  worker: [
    { img: "w1_login", uk: ["Вхід", "Напишіть логін (1) і пароль (2). Натисніть «Sign in / Увійти» (3). Великі й малі букви не важливі."],
      ta: ["உள்ளே போறது", "Login (1), password (2) எழுதுங்க. «Sign in» (3) அழுத்துங்க. பெரிய / சின்ன எழுத்து முக்கியம் இல்ல."] },
    { img: "icon", ...ICON_STEP },
    { img: "w2_home", uk: ["Головна сторінка", "(1) Увімкніть сповіщення: натисніть і виберіть «Дозволити». Без цього повідомлення не приходять. (2) ⚙️ — налаштування: сповіщення й розмір тексту. (3) Українські слова для роботи."],
      ta: ["முதல் பக்கம்", "(1) Notifications on பண்ணுங்க: அழுத்தி «Allow» தேர்ந்தெடுங்க. இது இல்லன்னா message வராது. (2) ⚙️ — settings: notification, எழுத்து அளவு. (3) வேலைக்கு தேவையான உக்ரைனிய வார்த்தைகள்."] },
    { img: "w13_myshift", uk: ["Моя зміна", "Угорі (1) видно вашу зміну: коли починається і до котрої. Під час зміни ви 🟢 і отримуєте сповіщення з чату зміни."],
      ta: ["என் shift", "மேல (1) உங்க shift தெரியும்: எப்போ ஆரம்பிக்குது, எத்தனை மணி வரை. Shift நேரத்துல நீங்க 🟢, shift chat notification உங்களுக்கு வரும்."] },
    { img: "w3_chat", uk: ["Писати й говорити", "Пишіть тамільською (1) або натисніть мікрофон (2), зачекайте секунду й говоріть чітко, не дуже швидко. Надіслати — (3). Зверху ваш текст, знизу — українською. (4) — послухати."],
      ta: ["எழுதுறது, பேசுறது", "தமிழ்ல எழுதுங்க (1), இல்லன்னா mic (2) அழுத்தி, ஒரு second wait பண்ணிட்டு தெளிவா, மெதுவா பேசுங்க. அனுப்ப (3) அழுத்துங்க. மேல உங்க text, கீழ உக்ரைனிய மொழியில. கேட்க (4) அழுத்துங்க."] },
    { img: "w4_react", uk: ["Відповісти знаком", "Натисніть (1) і виберіть знак (2): 👍 — добре, ✅ — зроблено, ❓ — не зрозумів."],
      ta: ["குறியால பதில்", "(1) அழுத்தி (2)-ல ஒரு குறி தேர்ந்தெடுங்க: 👍 — சரி, ✅ — முடிஞ்சுது, ❓ — புரியல."] },
    { img: "w5_break", uk: ["Після перерви", "Коли перерва закінчилась, натисніть (1) «Я на робочому місці». Якщо забудете, через 10 хвилин повідомлення отримає керівник."],
      ta: ["Break முடிஞ்சதும்", "Break முடிஞ்சதும் (1) «வேலை இடத்துக்கு வந்துட்டேன்» அழுத்துங்க. மறந்துட்டா, 10 நிமிஷத்துல manager-க்கு message போகும்."] },
    { img: "w6_leave", uk: ["Піти раніше", "Якщо треба піти раніше, натисніть (1)."],
      ta: ["சீக்கிரம் போகணும்", "சீக்கிரம் வீட்டுக்கு போகணும்னா (1) அழுத்துங்க."] },
    { img: "w6b_reason", uk: ["Причина", "Виберіть причину (1), за потреби допишіть коментар і надішліть завскладу. Чекайте відповіді."],
      ta: ["காரணம்", "காரணத்தை (1) தேர்ந்தெடுங்க, வேணும்னா கருத்து எழுதுங்க, supervisor-க்கு அனுப்புங்க. பதிலுக்கு காத்திருங்க."] },
    { img: "w7_words", uk: ["Українські слова", "Натисніть (1), послухайте й повторіть слово. Вчіть кілька слів щодня."],
      ta: ["உக்ரைனிய வார்த்தைகள்", "(1) அழுத்தி கேளுங்க, திரும்ப சொல்லுங்க. தினமும் கொஞ்சம் வார்த்தைகள் கத்துக்கோங்க."] },
    { img: "w8_rules", uk: ["Правила й довідки", "Правила, гуртожиток, документи — тільки читати. Кожне правило має номер (1). (2) — послухати."],
      ta: ["விதிகள், தகவல்", "விதிகள், Hostel, ஆவணங்கள் — படிக்க மட்டும். ஒவ்வொரு விதிக்கும் ஒரு எண் இருக்கு (1). கேட்க (2) அழுத்துங்க."] },
    { img: "w10_settings", uk: ["Налаштування ⚙️", "Натисніть ⚙️ угорі на головній: (1) 🔔 сповіщення, (2) Aa — розмір тексту."],
      ta: ["Settings ⚙️", "முதல் பக்கத்துல மேல ⚙️ அழுத்துங்க: (1) 🔔 notification, (2) Aa — எழுத்து அளவு."] },
    { img: "w9_font", uk: ["Розмір тексту", "Посуньте повзунок (1): текст більший або менший. Нижче видно, як це виглядатиме на вашому екрані."],
      ta: ["எழுத்து அளவு", "Slider (1) நகர்த்துங்க: எழுத்து பெருசா இல்ல சின்னதா ஆகும். கீழ உங்க screen-ல எப்படி தெரியும்னு பாக்கலாம்."] },
    { img: "w11_notify", uk: ["Сповіщення", "Виберіть (1): «Усі», «Тільки важливі» або «Вимкнено». (2) — тихі години щодня, наприклад уночі. (3) — пауза на 1 год, 8 год або до ранку. Якщо Гочат відкритий, телефон не пілікає."],
      ta: ["Notification", "(1) தேர்ந்தெடுங்க: «எல்லாம்», «முக்கியமானது மட்டும்» இல்ல «Off». (2) — தினமும் அமைதி நேரம், உதாரணமா ராத்திரி. (3) — 1 மணி நேரம், 8 மணி நேரம் இல்ல காலை வரை நிறுத்தலாம். GoChat திறந்திருந்தா phone சத்தம் போடாது."] },
    { img: "w12_mute", uk: ["Вимкнути один чат", "Натисніть 🔔 угорі в чаті (1): сповіщення з цього чату не приходитимуть (стане 🔕). Ще раз — увімкнути."],
      ta: ["ஒரு chat-ஐ மட்டும் off பண்ண", "Chat-ல மேல 🔔 (1) அழுத்துங்க: இந்த chat-ல இருந்து notification வராது (🔕 ஆகும்). மறுபடியும் அழுத்தினா on ஆகும்."] },
  ],
  supervisor: [
    { img: "w1_login", uk: ["Вхід", "Напишіть логін (1) і пароль (2). Натисніть «Увійти» (3). Великі й малі букви не важливі."] },
    { img: "icon", uk: ICON_STEP.uk },
    { img: "s1_start", uk: ["Ваш чат зміни", "Після входу одразу відкривається ваш чат зміни. (1) ☰ — інші розділи. (2) Хто зараз на зміні. (3) 🕘 — зміна, перерви, відпустити додому. (4) ⭐ — оцінки."] },
    { img: "s2_write", uk: ["Писати й говорити", "Пишіть (1) або натисніть мікрофон (2) і говоріть українською. Надіслати — (3). Працівник бачить повідомлення тамільською. Можна повернути до нього телефон або натиснути (4) — програма прочитає вголос тамільською."] },
    { img: "s3_phrases", uk: ["Готові фрази", "(1) — готові фрази з перевіреним перекладом, вкладки «Робота» і «Перерва». Фраза «Перерва 10 хвилин» запускає працівникам таймер."] },
    { img: "s4_people", uk: ["Написати одній людині", "Натисніть рядок «на зміні» (1) і виберіть людину. Повідомлення й сповіщення прийде саме їй."] },
    { img: "s5_check", uk: ["Як зрозуміє працівник", "Натисніть (1) — і побачите (2), як працівник зрозуміє ваше повідомлення."] },
    { img: "s6_presence", uk: ["Хто на зміні", "Кнопка 🕘 угорі чату: додати годину (1), відпустити додому (2), викликати на певний час."] },
    { img: "s7_break", uk: ["Перерва", "Поки працівник на перерві, тут видно, до котрої. Повернувся — (1). Не повернувся — (2), керівник отримає повідомлення."] },
    { img: "s8_leave", uk: ["Просить піти раніше", "Жовтий рядок (1) — працівник просить піти раніше. Натисніть на нього."] },
    { img: "s8b_leave", uk: ["Відпустити чи ні", "Видно причину. Натисніть «Відпустити» (1) або «Не відпускати» (2)."] },
    { img: "s9_rate", uk: ["Кінець зміни", "За 2 години до кінця зміни з'являється кнопка (1) «Закінчити зміну й оцінити працівників»."] },
    { img: "s9b_rate", uk: ["Оцінки", "Поставте кожному від 1 до 5 зірок (1), за потреби коментар (можна голосом). Унизу — «Зберегти оцінки й закінчити зміну»."] },
    { img: "s10_menu", uk: ["Інші розділи", "Через ☰ видно «Розклад», «Для завскладів», «Як користуватися». (1) ⚙️ — сповіщення й розмір тексту."] },
    { img: "s12_roster", uk: ["Хто сьогодні на зміні", "Угорі (1) видно, який завсклад чергує сьогодні й завтра (доба з 9:00 до 9:00). Чат завсклада на зміні — зелений, решта — злегка червоні."] },
    { img: "s11_notify", uk: ["Сповіщення", "Сповіщення приходять тільки в день вашої зміни: з вашого чату зміни, тривоги («не повернувся з перерви») і згадки на ім'я. В інші дні — нічого. ⚙️ → «🔔 Сповіщення»: режим (1), тихі години (2), пауза (3). Окремий чат вимикається кнопкою 🔔 угорі в чаті."] },
  ],
  admin: [
    { img: "a1_roster", uk: ["Графік завскладів і заміни", "На головній кнопка «🗓 Хто з завскладів на зміні». Черга: Оксана → Ліда → Люда, доба з 9:00 до 9:00. Якщо хтось не виходить, у його день виберіть (1), хто вийде замість. Черга від цього не зсувається, а працівники цієї доби самі переходять у чат того, хто замінює."] },
    { img: "a2_presence", uk: ["Поставити працівника на зміну", "Відкрийте чат завсклада, який чергує в потрібний день, і натисніть 🕘 угорі. На сьогодні: (1) «День» 9:00–21:00, «Ніч» 21:00–9:00, «Доба». На інший день: (2) «Викликати на певний час…» — дата, початок (09:00 — день, 21:00 — ніч) і 12 год. Працівник одразу побачить у себе «⏰ Моя зміна», а під час зміни стане 🟢 і отримуватиме сповіщення з чату зміни."] },
    { img: "a3_people", uk: ["Під час зміни", "У тому ж 🕘: «+1 / +2 год» — затримати чи викликати допомогти; «🏠 Відпустити додому»; «✅ Повернувся» / «⚠️ Не повернувся» з перерви. Решта — як у вкладці «Завсклад»."] },
    { img: "a4_notify", uk: ["Сповіщення адміністрації", "Ви отримуєте: спільний чат, питання працівників, «Здоров'я», «Поломки», «Скарги», тривоги змін і згадки на ім'я. Повідомлення працівників у спільному чаті, «Здоров'я», «Поломки» і «Скарги» приходять навіть у режимі «Тільки важливі» і в чатах із 🔕. Нові повідомлення одного чату збираються в одне сповіщення, а якщо Гочат відкритий на комп'ютері, телефон мовчить. ⚙️ → «🔔 Сповіщення»: режим (1), тихі години (2), пауза (3)."] },
    { img: "a5_edit", uk: ["Виправити чи видалити повідомлення", "Біля свого повідомлення: ✏️ (1) — виправити (переклад зробиться заново), 🗑 (2) — видалити. Номери правил перерахуються самі."] },
    { img: "a6_lookas", uk: ["Подивитися очима іншого", "Унизу головної (1): виберіть роль і людину — побачите програму так, як бачить вона. Це тільки перегляд, писати від чужого імені не можна."] },
  ],
};
const guideRole = () => (S.me.role === "worker" ? "worker" : S.me.role === "admin" ? "admin" : S.me.role === "supervisor" ? "supervisor" : null);

function renderGuide(chat, role = guideRole()) {
  leaveChat();
  const lang = S.me.lang === "ta" ? "ta" : "uk";
  const steps = GUIDE[role] ?? [];
  const back = () => openChat(chat);
  const tabs = isAdmin()
    ? h("div", { class: "tabs" }, [["worker", t("guideWorker")], ["supervisor", t("guideSup")], ["admin", t("guideAdmin")]].map(([r, label]) =>
      h("button", { type: "button", class: r === role ? "on" : null, onclick: () => renderGuide(chat, r) }, label)))
    : null;
  const card = (st, i) => {
    const [title, text] = st[lang] ?? st.uk;
    const img = st.img === "icon"
      ? h("img", { src: "gochat-icon-192.png", alt: "GoChat", class: "gicon" })
      : h("img", { src: `guide/${st.img}.jpg`, alt: title, loading: "lazy", class: "gshot", onclick: (e) => {
        const box = h("div", { class: "lightbox shotbox", role: "dialog" }, h("img", { src: e.currentTarget.src, alt: title }));
        box.addEventListener("click", () => box.remove());
        document.body.append(box);
      } });
    return h("div", { class: "card gstep" },
      h("div", { class: "rule" }, `${i + 1}. ${title}`),
      h("div", { class: "gtext" }, text),
      img);
  };
  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: back, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, t("guideTitle")))),
    h("div", { class: "page" }, tabs, steps.map(card)));
}

// ---------- 📋 Реєстр (тільки розробник): хто зайшов, чи є сповіщення, свої нотатки з паролями ----------
const DEV_LOGINS = ["natasha"];
const isDev = () => DEV_LOGINS.includes(S.real?.login ?? S.me?.login);

// Нотатки зберігаються на сервері (бачить тільки власник). Поки таблиці немає — на цьому телефоні.
const notes = {
  server: null, // true — сервер, false — тільки цей телефон
  async load() {
    const { data, error } = await sb.from("private_notes").select("key,body");
    if (error) { this.server = false; return store.get("devnotes", {}); }
    this.server = true;
    const out = Object.fromEntries((data ?? []).map((r) => [r.key, r.body]));
    // Що було записано на телефоні до появи таблиці — переносимо на сервер
    const local = store.get("devnotes", {});
    const move = Object.entries(local).filter(([k, v]) => v && !out[k]);
    if (move.length) {
      const { error: e2 } = await sb.from("private_notes").upsert(move.map(([key, body]) => ({ key, body })), { onConflict: "owner,key" });
      if (!e2) { move.forEach(([k, v]) => { out[k] = v; }); store.set("devnotes", {}); }
    }
    return out;
  },
  async save(key, body) {
    if (this.server) {
      const { error } = await sb.from("private_notes").upsert({ key, body, updated_at: new Date().toISOString() }, { onConflict: "owner,key" });
      if (!error) return true;
    }
    const all = store.get("devnotes", {}); all[key] = body; store.set("devnotes", all);
    return false;
  },
};

async function renderRegister() {
  leaveChat();
  app.replaceChildren(
    h("div", { class: "top" }, h("button", { onclick: renderChats, "aria-label": "Назад" }, "←"), h("div", { class: "grow" }, h("h1", {}, "📋 Реєстр"))),
    h("div", { class: "page" }, h("div", { class: "card" }, "Завантажую…")));
  await loadProfiles();
  const [statusRes, readsRes, my] = await Promise.all([
    callFn("admin-users", { action: "status" }).catch(() => []),
    sb.from("message_reads").select("user_id,read_at").order("read_at", { ascending: false }).limit(3000),
    notes.load(),
  ]);
  // 📖 хто прочитав правила: пункти довідок, які працівник побачив на екрані
  const { data: allChats } = await sb.from("chats").select("id,name,kind,audience,sort").order("sort");
  const ruleChats = (allChats ?? []).filter((c) => c.audience !== "supervisor" && (c.kind === "info" || c.kind === "topic"));
  const { data: ruleMsgs } = ruleChats.length
    ? await sb.from("messages").select("id,chat_id,kind").in("chat_id", ruleChats.map((c) => c.id)).limit(2000)
    : { data: [] };
  const chatById = Object.fromEntries(ruleChats.map((c) => [c.id, c]));
  const rules = (ruleMsgs ?? []).filter((m) => chatById[m.chat_id]?.kind === "info" || m.kind === "info");
  const { data: ruleReads } = rules.length
    ? await sb.from("message_reads").select("message_id,user_id").in("message_id", rules.map((m) => m.id)).limit(5000)
    : { data: [] };
  const readSet = new Set((ruleReads ?? []).map((r) => `${r.user_id}:${r.message_id}`));
  const readingOf = (uid) => ruleChats.map((c) => {
    const ms = rules.filter((m) => m.chat_id === c.id);
    return ms.length ? { name: c.name, done: ms.filter((m) => readSet.has(`${uid}:${m.id}`)).length, total: ms.length } : null;
  }).filter(Boolean);
  const status = Object.fromEntries((Array.isArray(statusRes) ? statusRes : []).map((x) => [x.id, x]));
  const lastSeen = {};
  for (const r of readsRes.data ?? []) lastSeen[r.user_id] ??= r.read_at;
  const hasInstalled = Object.values(S.profiles).some((p) => "installed_at" in p);
  const when = (iso) => `${day(iso)} ${time(iso)}`;

  const order = { admin: 0, supervisor: 1, worker: 2, guest: 3 };
  const people = Object.values(S.profiles).filter((p) => !p.is_test)
    .sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9) || a.display_name.localeCompare(b.display_name));
  const entered = people.filter((p) => status[p.id]?.last_sign_in_at);
  const withPush = people.filter((p) => status[p.id]?.push);

  const saver = (key, el, mark) => {
    let tm;
    el.addEventListener("input", () => {
      mark.textContent = "…";
      clearTimeout(tm);
      tm = setTimeout(async () => { await notes.save(key, el.value); mark.textContent = "✓ збережено"; }, 700);
    });
  };

  const row = (p) => {
    const st = status[p.id] ?? {};
    const isMe = p.id === S.real?.id;
    const lines = [];
    lines.push(st.last_sign_in_at ? `✅ Зайшов у програму: ${when(st.last_sign_in_at)}` : "⏳ Ще не заходив");
    if (hasInstalled) lines.push(p.installed_at ? "📱 Програма на головному екрані" : "📵 Не відкривав з головного екрана (або ще не відомо)");
    lines.push(st.push ? "🔔 Сповіщення увімкнені" : "🔕 Сповіщень немає");
    if (lastSeen[p.id]) lines.push(`👀 Востаннє читав чат: ${when(lastSeen[p.id])}`);
    let reading = null;
    if (p.role === "worker" && rules.length) {
      const rd = readingOf(p.id);
      const done = rd.reduce((a, x) => a + x.done, 0), total = rd.reduce((a, x) => a + x.total, 0);
      lines.push(`📖 Прочитав правила: ${done} з ${total}${done === total ? " ✅" : ""}`);
      reading = h("details", { class: "reading" }, h("summary", {}, "По розділах"),
        rd.map((x) => h("div", { style: `color:${x.done === x.total ? "#0B6E06" : x.done ? "#A84B00" : "#8A1F1F"}` },
          `${x.done === x.total ? "✅" : x.done ? "🟠" : "⭕"} ${x.name}: ${x.done} з ${x.total}`)));
    }
    let hint = "";
    if (!st.last_sign_in_at) hint = "👉 Дайте людині логін і пароль, хай зайде.";
    else if (!st.push) hint = "👉 Хай відкриє програму з іконки на головному екрані й натисне «Увімкнути сповіщення». На iPhone спершу: Поділитися → «На початковий екран».";
    else if (hasInstalled && !p.installed_at) hint = "👉 Хай додасть програму на головний екран і відкриває з іконки.";
    const ok = st.last_sign_in_at && st.push && (!hasInstalled || p.installed_at);
    const note = h("textarea", { rows: "2", placeholder: "Пароль / примітка (бачите тільки ви)", "aria-label": `Нотатка про ${p.display_name}`, style: "width:100%;font-size:16px" });
    note.value = my[p.id] ?? "";
    const mark = h("span", { class: "lbl" }, "");
    saver(p.id, note, mark);
    return h("div", { class: "card", style: `display:flex;flex-direction:column;gap:6px;border-left:6px solid ${ok ? "#1E9E4A" : st.last_sign_in_at ? "#E0A100" : "#C9C3B6"}` },
      h("div", { style: "display:flex;align-items:center;gap:10px" }, avatar(p.id, 40),
        h("div", { class: "grow" },
          h("div", { style: "font-weight:700;font-size:17px" }, p.display_name, isMe ? " (ви)" : ""),
          h("div", { class: "lbl" }, `логін: ${p.login ?? "—"} · ${ROLE_NAMES[p.role] ?? p.role}`))),
      h("div", { style: "font-size:15px;line-height:1.5" }, lines.map((l) => h("div", {}, l))),
      hint ? h("div", { class: "check", style: "background:#FFF4D6;color:#6B4A00" }, hint) : null,
      reading, note, mark);
  };

  const general = h("textarea", { rows: "6", placeholder: "Будь-які записи для себе: хто, який пароль, що треба зробити…", "aria-label": "Загальні нотатки", style: "width:100%;font-size:16px" });
  general.value = my.general ?? "";
  const gMark = h("span", { class: "lbl" }, "");
  saver("general", general, gMark);

  // 📷 фото, які видаляться протягом 7 днів (старші за 53 дні, без 📌)
  const { data: oldPhotos } = await sb.from("messages").select("id,chat_id,sender_id,created_at,photo")
    .not("photo", "is", null).lt("created_at", new Date(Date.now() - 53 * 864e5).toISOString()).limit(200);
  const soon = (oldPhotos ?? []).filter((m) => m.photo?.path && !m.photo.pinned && !m.photo.expired);
  const chatNm = (id) => (allChats ?? []).find((c) => c.id === id)?.name ?? "";
  const photoCard = soon.length ? h("div", { class: "card" },
    h("h2", {}, `📷 Скоро видаляться фото: ${soon.length}`),
    h("div", { class: "lbl" }, "Фото зберігаються 60 днів. Якщо фото потрібне назавжди, натисніть 📌."),
    soon.map((m) => {
      const img = h("img", { class: "photo", style: "max-height:120px" });
      photoUrl(m.photo.path).then((u) => { if (u) img.src = u; });
      const b = h("button", { type: "button", class: "pinbtn", onclick: async () => {
        const { error } = await sb.from("messages").update({ photo: { ...m.photo, pinned: true } }).eq("id", m.id);
        b.textContent = error ? `⚠️ ${error.message}` : "📌 Збережено назавжди"; b.disabled = !error;
      } }, "📌 Зберегти назавжди");
      return h("div", { class: "photowrap" }, h("div", { class: "lbl" }, `${chatNm(m.chat_id)} · ${nameOf(m.sender_id)} · ${day(m.created_at)} · видалиться ${day(new Date(Date.parse(m.created_at) + 60 * 864e5).toISOString())}`), img, b);
    })) : null;

  app.replaceChildren(
    h("div", { class: "top" }, h("button", { onclick: renderChats, "aria-label": "Назад" }, "←"), h("div", { class: "grow" }, h("h1", {}, "📋 Реєстр"))),
    h("div", { class: "page" },
      photoCard,
      h("div", { class: "card", style: "font-size:16px;line-height:1.6" },
        h("div", {}, `👥 Всього людей: ${people.length}`),
        h("div", {}, `✅ Зайшли: ${entered.length} — ${entered.map((p) => p.display_name).join(", ") || "ніхто"}`),
        h("div", {}, `🔔 Сповіщення: ${withPush.length} — ${withPush.map((p) => p.display_name).join(", ") || "ні в кого"}`),
        h("div", { class: "lbl" }, "Паролі в системі зашифровані, тому програма їх не показує. Записуйте їх тут самі. Великі й малі букви в логіні й паролі не важливі.")),
      notes.server === false ? h("div", { class: "check", style: "background:#FDECEA;color:#8A2A1E" }, "Поки що нотатки зберігаються тільки на цьому телефоні. Коли я допишу сервер, вони самі перенесуться туди.") : null,
      people.map(row),
      h("h2", {}, "📝 Мої записи"),
      h("div", { class: "card", style: "display:flex;flex-direction:column;gap:6px" }, general, gMark)));
}

// ---------- розмір тексту (кожен налаштовує на своєму телефоні) ----------
function applyFont(v) {
  document.documentElement.style.setProperty("--fz", String(v));
}
try { const v = parseFloat(localStorage.getItem("fz")); if (v >= 0.7 && v <= 1.8) applyFont(v); } catch { /* ignore */ }

function sampleMsg(who, mine, a, aLang, b, bLang) {
  const part = (text, lang, cls) => h("div", { class: `main part${cls}` },
    h("span", { class: "tag" }, LANG_SHORT[lang] ?? lang),
    h("div", { class: "txt" }, text),
    h("span", { class: "speak" }, "🔊"));
  return h("div", { class: `msg pair${mine ? " mine" : " from-worker"}` },
    h("div", { class: "meta" }, h("span", { class: "who" }, who), h("span", { class: "when" }, "09:15")),
    part(a, aLang, ""), part(b, bLang, " second"));
}

// ⚙️ Налаштування: сповіщення і розмір тексту в одному місці
function renderSettings() {
  leaveChat();
  const off = S.np?.mode === "off" || (S.np?.pause_until && Date.parse(S.np.pause_until) > Date.now());
  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, `⚙️ ${t("setTitle")}`))),
    h("div", { class: "page" },
      h("button", { type: "button", class: "setbtn", onclick: renderNotify }, `${off ? "🔕" : "🔔"} ${t("ntTitle")}`),
      h("button", { type: "button", class: "setbtn", onclick: renderFont }, h("b", {}, "Aa"), ` ${t("fontTitle")}`),
      S.preview ? null : h("button", { type: "button", class: "setbtn", onclick: () => renderLangPick(false) }, `🌐 Language · ${LANG_NAMES[S.me.lang]}`),
      h("button", { class: "btn", type: "button", onclick: renderChats }, t("fontDone"))));
}

// ---------- особисті налаштування сповіщень ----------
async function loadNotifyPrefs() {
  S.np = {};
  if (S.preview) return;
  const { data } = await sb.from("user_state").select("prefs").eq("user_id", S.me.id).maybeSingle();
  S.np = data?.prefs ?? {};
}

async function saveNotifyPrefs(patch, quiet = false) {
  S.np = { ...(S.np ?? {}), ...patch };
  if (S.preview) return;
  const { error } = await sb.from("user_state").upsert({ user_id: S.me.id, prefs: S.np });
  if (error) toast(`⚠️ ${error.message}`);
  else if (!quiet) toast(t("ntSaved"));
}

/** «Я зараз у програмі» — щохвилини, поки Гочат відкритий. Тоді на телефон сповіщення не йдуть. */
let lastBeat = 0;
function beat(force = false) {
  if (!S.me || S.preview || (S.real && S.real.id !== S.me.id)) return;
  if (document.visibilityState !== "visible") return;
  if (!force && Date.now() - lastBeat < 50 * 1000) return;
  lastBeat = Date.now();
  sb.from("user_state").upsert({ user_id: S.me.id, active_at: new Date().toISOString() }).then(() => {}, () => {});
}
setInterval(() => beat(), 60 * 1000);
document.addEventListener("visibilitychange", () => {
  // Пішли з програми — одразу дозволити сповіщення на телефон
  if (document.visibilityState === "hidden" && S.me && !S.preview && !(S.real && S.real.id !== S.me.id)) {
    lastBeat = 0;
    sb.from("user_state").upsert({ user_id: S.me.id, active_at: null }).then(() => {}, () => {});
  }
});

const isMuted = (chatId) => (S.np?.muted ?? []).includes(chatId);
function muteButton(chat) {
  if (S.me.role === "guest" || S.preview) return null;
  const btn = h("button", { type: "button", "aria-label": isMuted(chat.id) ? t("ntUnmute") : t("ntMute"), title: isMuted(chat.id) ? t("ntUnmute") : t("ntMute") },
    isMuted(chat.id) ? "🔕" : "🔔");
  btn.addEventListener("click", async () => {
    const on = isMuted(chat.id);
    await saveNotifyPrefs({ muted: on ? (S.np.muted ?? []).filter((x) => x !== chat.id) : [...(S.np.muted ?? []), chat.id] }, true);
    toast(on ? t("ntUnmutedT") : t("ntMutedT"));
    btn.textContent = on ? "🔔" : "🔕";
    btn.setAttribute("aria-label", on ? t("ntMute") : t("ntUnmute"));
  });
  return btn;
}

function nextMorning() {
  // найближча 7:00 за Києвом
  const d = new Date();
  for (let i = 0; i < 26 * 4; i++) {
    const x = new Date(d.getTime() + i * 15 * 60 * 1000);
    const hm = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(x);
    if (hm >= "07:00" && hm < "07:15" && i > 0) return new Date(x.getTime() - (Number(hm.slice(3)) * 60 * 1000));
  }
  return new Date(d.getTime() + 8 * 3600e3);
}

function renderNotify() {
  leaveChat();
  const np = S.np ?? {};
  const mode = np.mode ?? "all";
  const radio = (val, label) => h("label", { class: "card ntopt" + (mode === val ? " on" : "") },
    h("input", { type: "radio", name: "ntmode", checked: mode === val, onchange: async () => { await saveNotifyPrefs({ mode: val }); renderNotify(); } }),
    h("span", {}, label));
  const q = np.quiet ?? {};
  const qFrom = h("input", { type: "time", value: q.from ?? "22:00", "aria-label": "from" });
  const qTo = h("input", { type: "time", value: q.to ?? "07:00", "aria-label": "to" });
  const qOn = h("input", { type: "checkbox", checked: !!q.on });
  const saveQuiet = () => saveNotifyPrefs({ quiet: { on: qOn.checked, from: qFrom.value || "22:00", to: qTo.value || "07:00" } });
  [qFrom, qTo, qOn].forEach((x) => x.addEventListener("change", saveQuiet));
  const paused = np.pause_until && Date.parse(np.pause_until) > Date.now();
  const pauseFor = async (until) => { await saveNotifyPrefs({ pause_until: until ? until.toISOString() : null }); renderNotify(); };
  const silent = h("input", { type: "checkbox", checked: !!np.silent });
  silent.addEventListener("change", () => saveNotifyPrefs({ silent: silent.checked }));
  const iphone = /iPhone|iPad/.test(navigator.userAgent);

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderSettings, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, `🔔 ${t("ntTitle")}`))),
    h("div", { class: "page" },
      h("div", { class: "card lbl" }, t(`ntRole_${S.me.role}`) ?? ""),
      S.me.role === "guest" ? null : [
        radio("all", t("ntAll")), radio("important", t("ntImportant")), radio("off", t("ntOff")),
        h("div", { class: "card" },
          h("label", { class: "ntrow" }, qOn, h("span", {}, t("ntQuiet"))),
          h("div", { class: "ntrow" }, qFrom, h("span", {}, "→"), qTo)),
        h("div", { class: "card" },
          h("div", { class: "ntrow" }, h("b", {}, t("ntPause"))),
          paused
            ? h("div", { class: "ntrow" }, h("span", {}, `${t("ntPausedUntil")} ${new Intl.DateTimeFormat("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric" }).format(new Date(np.pause_until))}`),
              h("button", { class: "btn light", type: "button", onclick: () => pauseFor(null) }, t("ntResume")))
            : h("div", { class: "ntrow" },
              h("button", { class: "btn light", type: "button", onclick: () => pauseFor(new Date(Date.now() + 3600e3)) }, t("ntH1")),
              h("button", { class: "btn light", type: "button", onclick: () => pauseFor(new Date(Date.now() + 8 * 3600e3)) }, t("ntH8")),
              h("button", { class: "btn light", type: "button", onclick: () => pauseFor(nextMorning()) }, t("ntMorning")))),
        iphone
          ? h("div", { class: "card lbl" }, t("ntIphone"))
          : h("div", { class: "card" }, h("label", { class: "ntrow" }, silent, h("span", {}, t("ntSilent")))),
      ],
      h("button", { class: "btn", type: "button", onclick: renderChats }, t("fontDone"))));
}

function renderFont() {
  leaveChat();
  let v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--fz")) || 1;
  const mineIsUk = isUk();
  const samples = [
    ["Люда", mineIsUk, "Доброго ранку! Сьогодні фасуємо сир.", "uk", "காலை வணக்கம்! இன்னைக்கு cheese pack பண்றோம்.", "ta"],
    ["Murugan", !mineIsUk, "சரி, இப்போ வரேன்.", "ta", "Добре, зараз прийду.", "uk"],
    ["Люда", mineIsUk, "Обід о 13:00.", "uk", "1 மணிக்கு சாப்பாடு.", "ta"],
    ["Selvi", !mineIsUk, "கையுறை எங்கே இருக்கு?", "ta", "Де рукавиці?", "uk"],
    ["Люда", mineIsUk, "У каптерці, на верхній полиці.", "uk", "கப்டேர்கா ரூம்ல, மேல் shelf-ல இருக்கு.", "ta"],
    ["Murugan", !mineIsUk, "சரி, நன்றி மேடம்.", "ta", "Добре, дякую, мадам.", "uk"],
  ];
  // «Телефон» у зменшеному вигляді: справжня ширина й висота екрана, ті самі повідомлення
  const W = Math.min(window.innerWidth, 720), H = window.innerHeight;
  const k = Math.min(1, 230 / W);
  const frame = h("div", { class: "fzframe", style: `width:${W}px;height:${H}px;transform:scale(${k})` },
    h("div", { class: "top" }, h("button", {}, "←"), h("div", { class: "grow" }, h("h1", {}, "Supervisor Lyuda"))),
    h("div", { class: "msgs" }, samples.map((x) => sampleMsg(...x))),
    h("div", { class: "compose" }, h("div", { class: "row" },
      h("span", { class: "round mic" }, "🎤"), h("div", { class: "fzinput" }, t("typeHere")), h("span", { class: "round go" }, "➤"))));
  const wrap = h("div", { class: "fzwrap", style: `width:${Math.round(W * k)}px;height:${Math.round(H * k)}px` }, frame);

  const pct = h("b", {}, `${Math.round(v * 100)}%`);
  const slider = h("input", { type: "range", min: "80", max: "160", step: "10", value: String(Math.round(v * 100)), "aria-label": t("fontTitle"), style: "flex:1" });
  const set = (nv) => {
    v = Math.max(0.8, Math.min(1.6, Math.round(nv * 10) / 10));
    slider.value = String(Math.round(v * 100));
    pct.textContent = `${Math.round(v * 100)}%`;
    applyFont(v);
    try { localStorage.setItem("fz", String(v)); } catch { /* ignore */ }
  };
  slider.addEventListener("input", () => set(Number(slider.value) / 100));

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderSettings, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, t("fontTitle")))),
    h("div", { class: "page" },
      h("div", { class: "lbl" }, t("fontHint")),
      h("div", { class: "card", style: "display:flex;align-items:center;gap:10px" },
        h("button", { class: "btn light", type: "button", onclick: () => set(v - 0.1), "aria-label": "−" }, h("span", { style: "font-size:14px" }, "A−")),
        slider,
        h("button", { class: "btn light", type: "button", onclick: () => set(v + 0.1), "aria-label": "+" }, h("span", { style: "font-size:20px" }, "A+")),
        pct),
      wrap,
      h("button", { class: "btn", type: "button", onclick: renderChats }, t("fontDone"))));
}

// ---------- Словник заводу: українські слова для вивчення ----------

const WORD_CATS = ["people", "products", "actions", "places", "numbers", "words"];

// ---------- вимова українських слів: латиницею і тамільськими буквами (без ШІ, за правилами) ----------
const UK_VOWELS = "аеєиіїоуюя";
/** Слово → склади: [{ onset: [приголосні], v: голосна, stressed, coda: [приголосні] }] */
function ukSyllables(word) {
  const letters = [];
  for (const ch of word.toLowerCase()) {
    if (ch === "́") { if (letters.length) letters[letters.length - 1].stressed = true; continue; }
    if (ch === "'" || ch === "’" || ch === "ʼ") continue;
    if (ch === "ь") { if (letters.length) letters[letters.length - 1].soft = true; continue; }
    if (!/[а-яіїєґ]/.test(ch)) continue;
    letters.push({ ch, vowel: UK_VOWELS.includes(ch), stressed: false });
  }
  const vi = letters.map((l, i) => (l.vowel ? i : -1)).filter((i) => i >= 0);
  if (!vi.length) return [];
  const syl = vi.map((i) => ({ onset: [], v: letters[i], coda: [] }));
  letters.slice(0, vi[0]).forEach((c) => syl[0].onset.push(c));
  for (let k = 0; k < vi.length; k++) {
    const between = letters.slice(vi[k] + 1, k + 1 < vi.length ? vi[k + 1] : letters.length);
    if (k + 1 === vi.length) { syl[k].coda.push(...between); break; }
    // «пр», «бл», «сл», «ст» тощо вимовляються разом — переносимо до наступного складу
    const together = between.length >= 2 && ("рлв".includes(between[1].ch) || ("сш".includes(between[0].ch) && !between[0].soft && "ткп".includes(between[1].ch)));
    if (between.length >= 2 && !together) { syl[k].coda.push(between[0]); syl[k + 1].onset.push(...between.slice(1)); }
    else syl[k + 1].onset.push(...between);
  }
  const single = syl.length === 1;
  syl.forEach((x) => { x.stressed = x.v.stressed || single; });
  return syl;
}
const LAT = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya" };
function latinOf(uk) {
  return uk.split(/\s+/).map((w) => {
    const syl = ukSyllables(w);
    if (!syl.length) return w;
    return syl.map((x) => {
      const part = [...x.onset, x.v, ...x.coda].map((l) => LAT[l.ch] + (l.soft ? "'" : "")).join("");
      return x.stressed ? part.toUpperCase() : part;
    }).join("-");
  }).join(" ");
}
// Тамільське письмо: приголосна (+ знак голосної); наголошена голосна — довга
const TA_C = { б: ["ப"], в: ["வ"], г: ["ஹ"], ґ: ["க"], д: ["ட"], ж: ["ஜ"], з: ["ஸ"], й: ["ய"], к: ["க"], л: ["ல"], м: ["ம"], н: ["ன"], п: ["ப"], р: ["ர"], с: ["ஸ"], т: ["ட"], ф: ["ஃப"], х: ["ஹ"], ц: ["ட", "ஸ"], ч: ["ச"], ш: ["ஷ"], щ: ["ஷ", "ச"] };
const PULLI = "்";
const TA_V = { // [знак коротка, знак довга, окремо коротка, окремо довга]
  а: ["", "ா", "அ", "ஆ"], е: ["ெ", "ே", "எ", "ஏ"], и: ["ி", "ீ", "இ", "ஈ"], і: ["ி", "ீ", "இ", "ஈ"],
  о: ["ொ", "ோ", "ஒ", "ஓ"], у: ["ு", "ூ", "உ", "ஊ"],
};
const IOTA = { я: "а", ю: "у", є: "е", ї: "і" };
function tamilOf(uk) {
  return uk.split(/\s+/).map((w) => ukSyllables(w).map((x) => {
    const cons = (l, first) => (l.ch === "н" && first ? ["ந"] : TA_C[l.ch] ?? []);
    let out = "";
    const onset = x.onset.flatMap((l, i) => cons(l, i === 0 && x === ukSyllables(w)[0]));
    const base = IOTA[x.v.ch] ?? x.v.ch;
    const [sShort, sLong, iShort, iLong] = TA_V[base] ?? TA_V.а;
    const sign = x.stressed ? sLong : sShort;
    if (IOTA[x.v.ch]) {
      // я/ю/є/ї: після приголосної — «и» + «й», інакше просто «й»
      if (onset.length) out += onset.slice(0, -1).map((c) => c + PULLI).join("") + onset[onset.length - 1] + TA_V.и[0];
      out += "ய" + sign;
    } else if (onset.length) {
      out += onset.slice(0, -1).map((c) => c + PULLI).join("") + onset[onset.length - 1] + sign;
    } else out += x.stressed ? iLong : iShort;
    out += x.coda.flatMap((l) => cons(l, false)).map((c) => c + PULLI).join("");
    return out;
  }).join("")).join(" ");
}

/** Перекласти слова словника заново: вимова — за правилами, значення — перекладачем (з перевіркою назад українською) */
async function rebuildWords(words, onProgress) {
  const langs = (S.activeLangs ?? []).filter((l) => l !== "uk");
  let done = 0, failed = 0;
  let i = 0;
  const work = async () => {
    while (i < words.length) {
      const w = words[i++];
      const plain = w.uk.replace(/́/g, "");
      const note = (w.note ?? "").replace(/́/g, "");
      try {
        const r = await callFn("translate", { text: note ? `${plain} (${note})` : plain, source: "uk", targets: langs });
        const translations = {};
        for (const x of r.translations ?? []) {
          translations[x.lang] = { meaning: x.text, back: x.back, sound: x.lang === "ta" ? tamilOf(w.uk) : latinOf(w.uk) };
        }
        const latin = latinOf(w.uk) + (w.note && !/^\d+$/.test(w.note) ? ` (${latinOf(w.note)})` : "");
        const { error } = await sb.from("glossary").update({ latin, translations }).eq("id", w.id);
        if (error) throw error;
      } catch (e) { console.warn("word", w.uk, e); failed++; }
      done++;
      onProgress?.(done, words.length);
    }
  };
  await Promise.all([work(), work(), work()]);
  return { done: done - failed, failed };
}

async function renderWords() {
  leaveChat();
  const { data } = await sb.from("glossary").select("*").order("sort").order("uk");
  const words = data ?? [];
  const myLang = S.me.lang;
  const shownLangs = isAdmin() ? S.activeLangs.filter((l) => l !== "uk") : (myLang === "uk" ? [] : [myLang]);

  const card = (w) => h("div", { class: "word" },
    h("div", { class: "wtop" },
      h("span", { class: "wuk", lang: "uk" }, w.uk),
      w.note ? h("span", { class: "lbl" }, ` · ${w.note}`) : null,
      h("span", { class: "grow" }),
      speakBtn(`w-${w.id}`, w.uk, "uk", false, 0.8),
      isAdmin() ? h("button", { type: "button", class: "btn light small", "aria-label": "Видалити", onclick: async () => {
        if (!confirm(`Видалити «${w.uk}»?`)) return;
        await sb.from("glossary").delete().eq("id", w.id); renderWords();
      } }, "✕") : null),
    w.latin ? h("div", { class: "wlatin" }, w.latin) : null,
    shownLangs.map((l) => {
      const x = w.translations?.[l];
      if (!x) return h("div", { class: "lbl" }, `${LANG_SHORT[l]}: …`);
      return h("div", { class: "wtr", lang: SPEECH[l] },
        isAdmin() ? h("span", { class: "tag" }, LANG_SHORT[l]) : null,
        h("span", { class: "wsound" }, x.sound), " = ", h("b", {}, x.meaning),
        isAdmin() && x.back ? h("div", { class: "lbl" }, `↩ перевірка: ${x.back}`) : null);
    }));

  let adminBox = null;
  if (isAdmin()) {
    const uk = h("input", { id: "wUk", placeholder: "сметана (наголос: смета́на)", required: true });
    const cat = h("select", { id: "wCat" }, WORD_CATS.map((c) => h("option", { value: c }, t(`c_${c}`))));
    const note = h("input", { id: "wNote", placeholder: "необов'язково: завсклад, 5…" });
    const form = h("form", { class: "card form" },
      h("div", { class: "lbl" }, "Додайте слово українською. Наголос: після наголошеної букви вставте знак ́ (або напишіть без нього). Потім натисніть «Перекласти нові слова»."),
      h("label", { for: "wUk" }, "Слово", uk),
      h("div", { class: "btnrow" }, h("label", { for: "wCat", style: "flex:1" }, "Розділ", cat), h("label", { for: "wNote", style: "flex:1" }, "Примітка", note)),
      h("div", { class: "btnrow" },
        h("button", { class: "btn small", type: "submit" }, "Додати"),
        h("button", { class: "btn light small", type: "button", onclick: (e) => runRebuild(e.currentTarget, false) }, "🔄 Перекласти нові"),
        h("button", { class: "btn light small", type: "button", onclick: (e) => runRebuild(e.currentTarget, true) }, "♻️ Перекласти всі заново")));
    const runRebuild = async (b, all) => {
      const list = all ? words : words.filter((w) => !w.latin || (S.activeLangs ?? []).some((l) => l !== "uk" && !w.translations?.[l]));
      if (!list.length) return toast("Нових слів немає");
      b.disabled = true;
      const r = await rebuildWords(list, (d, n) => { b.textContent = `Перекладаю ${d}/${n}…`; });
      toast(r.failed ? `Готово: ${r.done}, не вийшло: ${r.failed}` : `Готово: ${r.done}`);
      renderWords();
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const { error } = await sb.from("glossary").insert({ uk: uk.value.trim(), category: cat.value, note: note.value.trim() || null, sort: 100 });
      if (error) return toast(error.message);
      renderWords();
    });
    adminBox = form;
  }

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, t("words")))),
    h("div", { class: "page" },
      h("div", { class: "lbl" }, t("wordsHint")),
      adminBox,
      WORD_CATS.map((c) => {
        const xs = words.filter((w) => w.category === c);
        return xs.length ? [h("h2", {}, t(`c_${c}`)), xs.map(card)] : null;
      })));
}

// ---------- керування (адміністратор) ----------

/** Зменшити фото перед завантаженням (щоб не займало багато місця) */
async function shrinkImage(file, max) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
}

const DEFAULT_PHRASES = [
  ["supervisor", "work", "Ідіть за мною."],
  ["supervisor", "work", "Я покажу, що куди перенести."],
  ["supervisor", "work", "Допоможіть, будь ласка, тут."],
  ["supervisor", "work", "Поверніться на робоче місце."],
  ["supervisor", "work", "Приберіть робоче місце."],
  ["supervisor", "work", "Помийте обладнання."],
  ["supervisor", "work", "Добре, дякую."],
  ["supervisor", "work", "Роботу зроблено добре."],
  ["supervisor", "break", "Зараз у вас перерва 10 хвилин."],
  ["supervisor", "break", "Зараз у вас перерва 20 хвилин."],
  ["supervisor", "break", "Зараз у вас перерва 30 хвилин."],
  ["supervisor", "break", "Зараз у вас обід 30 хвилин."],
  ["supervisor", "break", "Перерва закінчилась, повертайтеся до роботи."],
  ["worker", "work", "Робота зроблена."],
  ["worker", "work", "Я не зрозумів, поясніть, будь ласка."],
  ["worker", "work", "Потрібна допомога."],
  ["worker", "work", "Щось зламалося."],
  ["worker", "break", "Можна мені перерву?"],
  ["worker", "break", "Я йду на перерву."],
  ["worker", "break", "Я повернувся."],
  ["worker", "work", "Я на місці."],
  ["worker", "work", "Я закінчив."],
  ["worker", "work", "Що робити далі?"],
  ["worker", "work", "Зрозумів."],
  ["worker", "work", "Скажіть, будь ласка, ще раз повільніше."],
  ["worker", "work", "Закінчилися коробки."],
  ["worker", "work", "Закінчилися піддони."],
  ["worker", "break", "Можна випити чаю?"],
  ["worker", "break", "Мені треба випити ліки."],
  ["worker", "break", "Можна в туалет?"],
];
const PHRASE_LANGS = ["ta", "ml", "en", "hi"];

async function translatePhrase(uk) {
  const res = await callFn("translate", { text: uk, source: "uk", targets: PHRASE_LANGS });
  return res.translations;
}

async function renderAdmin() {
  leaveChat();
  await Promise.all([loadProfiles(), loadPhrases()]);
  const { data: chats } = await sb.from("chats").select("*").order("sort").order("name");
  const { data: members } = await sb.from("chat_members").select("*");
  const people = Object.values(S.profiles);
  const workers = people.filter((p) => p.role === "worker");
  const supervisors = people.filter((p) => p.role === "supervisor");
  const langSelect = (value, onchange) => h("select", { onchange },
    Object.entries(LANG_NAMES).map(([k, v]) => h("option", { value: k, selected: k === value }, v)));
  const roleSelect = (value, onchange) => h("select", { onchange },
    Object.entries(ROLE_NAMES).map(([k, v]) => h("option", { value: k, selected: k === value }, v)));
  const save = (patch) => async (e) => {
    try { await callFn("admin-users", { action: "update", ...patch(e.target.value) }); toast("Збережено"); }
    catch (err) { toast(err.message); }
  };

  // Люди
  const saveField = (p, field) => async (e) => {
    const v = e.target.value.trim() || null;
    const { error } = await sb.from("profiles").update({ [field]: v }).eq("id", p.id);
    if (error) return toast(error.message);
    S.profiles[p.id][field] = v;
    toast("Збережено");
  };
  const photoInput = (p) => {
    const inp = h("input", { type: "file", accept: "image/*", class: "sr", id: `ph-${p.id}` });
    inp.addEventListener("change", async () => {
      const file = inp.files?.[0];
      if (!file) return;
      try {
        const blob = await shrinkImage(file, 480);
        const path = `${p.id}-${Date.now()}.jpg`;
        const { error } = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
        if (error) throw error;
        const url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
        const { error: e2 } = await sb.from("profiles").update({ avatar_url: url }).eq("id", p.id);
        if (e2) throw e2;
        toast("Фото збережено");
        renderAdmin();
      } catch (err) { toast(err.message ?? "Не вдалося завантажити фото"); }
    });
    return h("label", { for: inp.id, class: "btn light small", style: "flex-direction:row;cursor:pointer" }, inp, "📷 Фото");
  };
  // Хто заходив і в кого сповіщення
  let status = {};
  try { status = Object.fromEntries((await callFn("admin-users", { action: "status" })).map((x) => [x.id, x])); } catch { /* не страшно */ }
  const statusLine = (p) => {
    const st = status[p.id];
    if (!st) return null;
    return h("div", { class: "lbl" },
      st.last_sign_in_at ? `✅ заходив ${day(st.last_sign_in_at)} ${time(st.last_sign_in_at)}` : "⏳ ще не заходив",
      " · ", st.push ? "🔔 сповіщення є" : "🔕 сповіщень немає");
  };
  const peopleRows = people.map((p) => h("tr", {},
    h("td", {},
      h("div", { style: "display:flex;align-items:center;gap:8px" }, avatar(p.id, 36),
        h("div", {}, h("div", { style: "font-weight:600" }, p.is_test ? "🧪 " : "", p.display_name), h("div", { class: "lbl" }, p.login ?? ""), statusLine(p))),
      p.role !== "admin" ? h("div", { class: "names" },
        h("input", { value: p.name_uk ?? "", placeholder: "Ім'я українською (Ре́джі)", "aria-label": "Ім'я українською", onchange: saveField(p, "name_uk") }),
        h("input", { value: p.name_en ?? "", placeholder: "Name in English (Rejaneesh)", "aria-label": "Ім'я англійською", onchange: saveField(p, "name_en") }),
        photoInput(p)) : null),
    h("td", {}, langSelect(p.lang, save((v) => ({ id: p.id, lang: v }))),
      roleSelect(p.role, save((v) => ({ id: p.id, role: v })))),
    h("td", {}, h("button", { class: "btn light small", onclick: async () => {
      const pw = prompt(`Новий пароль для ${p.display_name} (мін. 6 символів):`);
      if (!pw) return;
      try { await callFn("admin-users", { action: "password", id: p.id, password: pw }); toast("Пароль змінено"); }
      catch (err) { toast(err.message); }
    } }, "Пароль"))));

  const f = {
    name: h("input", { id: "nName", required: true }),
    login: h("input", { id: "nLogin", required: true, autocapitalize: "none", placeholder: "muthu" }),
    pass: h("input", { id: "nPass", required: true, minlength: 6 }),
    lang: langSelect("ta"),
    role: roleSelect("worker"),
  };
  f.lang.id = "nLang";
  f.role.id = "nRole";
  const createForm = h("form", { class: "card form" },
    h("strong", {}, "Новий акаунт"),
    h("label", { for: "nName" }, "Ім'я, як показувати в чаті (завскладам — просто ім'я: Люда)", f.name),
    h("label", { for: "nLogin" }, "Логін (латиницею, без пробілів)", f.login),
    h("label", { for: "nPass" }, "Пароль (мін. 6 символів)", f.pass),
    h("label", { for: "nLang" }, "Мова перекладу", f.lang),
    h("label", { for: "nRole" }, "Роль", f.role),
    h("button", { class: "btn", type: "submit" }, "Створити"));
  createForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await callFn("admin-users", {
        action: "create", display_name: f.name.value, login: f.login.value,
        password: f.pass.value, lang: f.lang.value, role: f.role.value,
      });
      toast("Акаунт створено");
      renderAdmin();
    } catch (err) { toast(err.message); }
  });

  // Чати змін: один на кожного завсклада
  const isMember = (c, p) => (members ?? []).some((m) => m.chat_id === c.id && m.user_id === p.id);
  const shiftChats = (chats ?? []).filter((c) => c.kind === "shift");
  const noChat = supervisors.filter((s) => !shiftChats.some((c) => c.supervisor_id === s.id));
  const makeShiftChat = async (s) => {
    const nm = s.display_name.replace(/^завсклад\s+/i, "").trim();
    const { data: chat, error } = await sb.from("chats").insert({
      name: `Завсклад ${nm}`, name_en: `Supervisor ${latin(nm)}`, kind: "shift", supervisor_id: s.id, sort: 40,
    }).select().single();
    if (error) return toast(error.message);
    const ids = [...workers.map((p) => p.id), s.id];
    await sb.from("chat_members").insert(ids.map((user_id) => ({ chat_id: chat.id, user_id })));
    toast(`Створено: ${chat.name}`);
    renderAdmin();
  };

  const chatCards = (chats ?? []).map((c) => h("details", { class: "card" },
    h("summary", {}, h("strong", {}, c.name), h("span", { class: "lbl" }, ` · ${c.name_en ?? ""}`)),
    h("div", { class: "members" }, people.filter((p) => p.role !== "admin").map((p) => {
      const cb = h("input", { type: "checkbox", id: `m-${c.id}-${p.id}`, checked: isMember(c, p) });
      cb.addEventListener("change", async () => {
        const q = cb.checked
          ? sb.from("chat_members").insert({ chat_id: c.id, user_id: p.id })
          : sb.from("chat_members").delete().eq("chat_id", c.id).eq("user_id", p.id);
        const { error } = await q;
        if (error) { toast(error.message); cb.checked = !cb.checked; }
      });
      return h("label", { for: cb.id }, cb, p.display_name);
    })),
    h("button", { class: "btn light small", style: "margin-top:8px", onclick: async () => {
      const rows = workers.filter((p) => !isMember(c, p)).map((p) => ({ chat_id: c.id, user_id: p.id }));
      if (rows.length) await sb.from("chat_members").insert(rows);
      renderAdmin();
    } }, "Додати всіх працівників")));

  // Готові фрази
  const AUD = { supervisor: "для завскладів", worker: "для працівників", all: "для всіх" };
  const CAT = { work: "Робота", break: "Перерва" };
  const phraseCards = S.phrases.map((p) => h("details", { class: "card" },
    h("summary", {}, h("strong", {}, p.uk), h("span", { class: "lbl" }, ` · ${AUD[p.audience]} · ${CAT[p.category ?? "work"]}`)),
    (p.translations ?? []).map((x) => h("div", { style: "margin-top:6px" },
      h("div", { class: "orig" }, h("span", { class: "tag" }, LANG_SHORT[x.lang] ?? x.lang), h("span", { class: "otext" }, x.text),
        speakBtn(`ph-${p.id}-${x.lang}`, x.text, x.lang, true)),
      h("div", { class: "check" }, `Як зрозуміють: «${x.back}»`))),
    h("div", { class: "btnrow", style: "margin-top:8px" },
      h("select", { onchange: async (e) => { await sb.from("phrases").update({ category: e.target.value }).eq("id", p.id); toast("Збережено"); } },
        Object.entries(CAT).map(([k, v]) => h("option", { value: k, selected: k === (p.category ?? "work") }, v))),
      h("button", { class: "btn light small", onclick: async () => {
        if (!confirm(`Видалити фразу «${p.uk}»?`)) return;
        await sb.from("phrases").delete().eq("id", p.id);
        renderAdmin();
      } }, "Видалити"))));

  const phText = h("textarea", { id: "phText", rows: 2, placeholder: "Наприклад: Перенесіть ящики на склад." });
  const phAud = h("select", { id: "phAud" }, Object.entries(AUD).map(([k, v]) => h("option", { value: k }, v)));
  const phCat = h("select", { id: "phCat" }, Object.entries(CAT).map(([k, v]) => h("option", { value: k }, v)));
  const phPreview = h("div", { class: "preview", hidden: true });
  const phSubmit = h("button", { class: "btn", type: "submit" }, "Перекласти й перевірити");
  const phForm = h("form", { class: "card form" },
    h("strong", {}, "Нова фраза"),
    h("label", { for: "phText" }, "Текст українською", phText),
    h("label", { for: "phAud" }, "Для кого", phAud),
    h("label", { for: "phCat" }, "Категорія", phCat),
    phPreview, phSubmit);
  let phPending = null;
  phText.addEventListener("input", () => { phPending = null; phPreview.hidden = true; phSubmit.textContent = "Перекласти й перевірити"; });
  phForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const uk = phText.value.trim();
    if (!uk) return;
    if (phPending) {
      const { error } = await sb.from("phrases").insert({ uk, audience: phAud.value, category: phCat.value, translations: phPending, sort: S.phrases.length });
      if (error) return toast(error.message);
      toast("Фразу збережено");
      return renderAdmin();
    }
    phPreview.hidden = false;
    phPreview.replaceChildren(h("div", { class: "lbl" }, "Перекладаю…"));
    try { phPending = await translatePhrase(uk); } catch { phPreview.hidden = true; return toast("Не вдалося перекласти"); }
    phPreview.replaceChildren(
      ...phPending.map((x) => h("div", { class: "pv" },
        h("div", { class: "orig" }, h("span", { class: "tag" }, LANG_SHORT[x.lang]), h("span", { class: "otext" }, x.text)),
        h("div", { class: "check" }, `Як зрозуміють: «${x.back}»`))),
      h("div", { class: "lbl" }, "Якщо все правильно — натисніть кнопку ще раз, щоб зберегти."));
    phSubmit.textContent = "Зберегти фразу";
  });

  const have = new Set(S.phrases.map((p) => p.uk));
  const todo = DEFAULT_PHRASES.filter(([, , uk]) => !have.has(uk));
  const seedBtn = todo.length ? h("button", { class: "btn light", type: "button", onclick: async () => {
    seedBtn.disabled = true;
    let i = 0;
    for (const [audience, category, uk] of todo) {
      seedBtn.textContent = `Перекладаю ${++i} з ${todo.length}…`;
      try {
        const translations = await translatePhrase(uk);
        await sb.from("phrases").insert({ uk, audience, category, translations, sort: S.phrases.length + i });
      } catch { toast(`Не вдалося: ${uk}`); }
    }
    renderAdmin();
  } }, `Додати рекомендовані фрази (${todo.length})`) : null;

  const [{ data: ratings }, { data: settings }] = await Promise.all([
    sb.from("ratings").select("*").order("shift_date", { ascending: false }).order("created_at", { ascending: false }).limit(60),
    sb.from("app_settings").select("*"),
  ]);
  const visible = (settings ?? []).find((x) => x.key === "ratings_visible")?.value === "true";
  const avg = new Map();
  for (const r of ratings ?? []) avg.set(r.user_id, [...(avg.get(r.user_id) ?? []), r.score]);
  const visToggle = h("input", { type: "checkbox", id: "rVis", checked: visible });
  visToggle.addEventListener("change", async () => {
    const { error } = await sb.from("app_settings").upsert({ key: "ratings_visible", value: visToggle.checked ? "true" : "false" });
    toast(error ? error.message : (visToggle.checked ? "Працівники бачать свої оцінки" : "Оцінки приховано від працівників"));
  });
  const ratingsCard = h("div", { class: "card form" },
    h("label", { for: "rVis", style: "flex-direction:row;align-items:center;gap:8px;color:var(--text);font-size:15px" }, visToggle, "Працівники бачать свої оцінки"),
    avg.size ? h("div", { class: "lbl" }, "Середня оцінка: " + [...avg.entries()]
      .map(([id, xs]) => `${S.profiles[id]?.display_name ?? "?"} ${(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1)}`).join(" · ")) : null,
    (ratings ?? []).length
      ? (ratings ?? []).map((r) => h("div", { class: "rateline" },
        h("div", {}, h("strong", {}, S.profiles[r.user_id]?.display_name ?? "?"), ` ${"★".repeat(r.score)}${"☆".repeat(5 - r.score)}`,
          h("span", { class: "lbl" }, ` · ${r.shift_date.split("-").reverse().slice(0, 2).join(".")} · ${S.profiles[r.supervisor_id]?.display_name ?? ""}`)),
        r.comment ? h("div", { class: "lbl" }, `💬 ${r.comment}`) : null))
      : h("div", { class: "lbl" }, "Оцінок ще немає."));

  // Мови перекладу: переклад робиться тільки на увімкнені мови
  const langNames = { ta: "Тамільська", ml: "Малаялам", hi: "Гінді", en: "Англійська" };
  const langCard = h("div", { class: "card form" },
    h("div", { class: "lbl" }, "Переклад робиться тільки на ці мови. Інші не показуються, щоб не заважали."),
    Object.entries(langNames).map(([k, v]) => {
      const box = h("input", { type: "checkbox", checked: S.activeLangs.includes(k) });
      box.addEventListener("change", async () => {
        const next = ALL_LANGS.filter((l) => l === "uk" || (l === k ? box.checked : S.activeLangs.includes(l)));
        const { error } = await sb.from("app_settings").upsert({ key: "active_langs", value: next.join(",") });
        if (error) return toast(error.message);
        S.activeLangs = next;
        toast("Збережено");
      });
      return h("label", { class: "check" }, box, ` ${v}`);
    }));

  // Нові люди без пароля: адміністратор задає один пароль усім одразу
  const fresh = people.filter((p) => p.needs_password && p.role !== "admin");
  const freshPass = h("input", { id: "freshPass", type: "text", autocomplete: "off", placeholder: "Пароль (мінімум 6 символів)" });
  const freshCard = fresh.length ? h("div", { class: "card form" },
    h("div", { class: "lbl" }, "Позначте, кому дати однаковий пароль:"),
    fresh.map((p) => h("label", { class: "check" },
      h("input", { type: "checkbox", class: "freshPick", value: p.id, checked: true }), ` ${p.display_name} · ${ROLE_NAMES[p.role]}`)),
    h("label", { for: "freshPass" }, "Один пароль для всіх них", freshPass),
    h("button", { class: "btn", type: "button", onclick: async () => {
      try {
        const ids = [...document.querySelectorAll(".freshPick:checked")].map((x) => x.value);
        if (!ids.length) return toast("Нікого не позначено");
        const r = await callFn("admin-users", { action: "password_new", password: freshPass.value, ids });
        toast(`Пароль задано: ${r.count}`);
        renderAdmin();
      } catch (err) { toast(err.message); }
    } }, "Задати пароль")) : null;
  const tests = people.filter((p) => p.is_test);
  const testCard = h("div", { class: "card form" },
    h("div", { class: "lbl" }, "Тестові люди — уявні. «Переглянути як» відкриває програму очима цієї людини в новій вкладці (у кожній вкладці — своя людина)."),
    h("div", { class: "btnrow" }, tests.map((p) => h("a", { class: "btn light small", href: `?as=${p.id}`, target: "_blank", rel: "noopener" },
      `👁 ${p.display_name} · ${LANG_SHORT[p.lang]}`))),
    h("div", { class: "btnrow" },
      h("button", { class: "btn light small", type: "button", onclick: async () => {
        const pw = prompt("Однаковий пароль для ВСІХ тестових людей (мін. 6 символів):");
        if (!pw) return;
        try { const r = await callFn("admin-users", { action: "test_password", password: pw }); toast(`Пароль встановлено: ${r.count}`); }
        catch (err) { toast(err.message); }
      } }, "Пароль усім тестовим"),
      h("button", { class: "btn light small", type: "button", onclick: async () => {
        if (!confirm(`Видалити всіх тестових людей (${tests.length}), їхні повідомлення й чати тестових завскладів? Відновити не можна.`)) return;
        try { const r = await callFn("admin-users", { action: "delete_tests" }); toast(`Видалено: ${r.count}`); renderAdmin(); }
        catch (err) { toast(err.message); }
      } }, "Видалити всіх тестових")));

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": "Назад" }, "←"),
      h("div", { class: "grow" }, h("h1", {}, "Керування"))),
    h("div", { class: "page" },
      freshCard ? [h("h2", {}, "🔑 Нові люди без пароля"), freshCard] : null,
      tests.length ? [h("h2", {}, "🧪 Тестування"), testCard] : null,
      h("h2", {}, "⭐ Оцінки"),
      ratingsCard,
      h("h2", {}, "🌍 Мови перекладу"),
      langCard,
      h("h2", {}, "Люди"),
      h("div", { class: "card" }, h("table", {},
        h("thead", {}, h("tr", {}, h("th", {}, "Ім'я"), h("th", {}, "Мова й роль"), h("th", {}, ""))),
        h("tbody", {}, peopleRows))),
      createForm,
      h("h2", {}, "Чати завскладів"),
      noChat.length
        ? h("div", { class: "card form" }, h("div", { class: "lbl" }, "Для цих завскладів ще немає чату зміни:"),
          noChat.map((s) => h("button", { class: "btn light", type: "button", onclick: () => makeShiftChat(s) }, `Створити чат: ${s.display_name}`)))
        : h("div", { class: "lbl" }, "У кожного завсклада є свій чат."),
      h("h2", {}, "Усі чати й учасники"),
      chatCards,
      h("h2", {}, "Готові фрази"),
      seedBtn,
      phForm,
      phraseCards));
}

// ---------- запуск ----------

window.speechSynthesis?.getVoices(); // підвантажити голоси заздалегідь
sb.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") renderLogin(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// Телефон прокинувся / повернулися в програму / з'явився інтернет — довантажити пропущене.
let hiddenAt = 0;
function wake() {
  if (!S.me) return;
  const long = hiddenAt && Date.now() - hiddenAt > 20 * 1000;
  hiddenAt = 0;
  beat(true);
  if (S.chat) syncChat(long);
  else if (document.querySelector(".chatlist")) renderChats();
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") hiddenAt = Date.now();
  else wake();
});
window.addEventListener("online", () => { hiddenAt = 1; wake(); });
window.addEventListener("pageshow", (e) => { if (e.persisted) { hiddenAt = 1; wake(); } });
// Сповіщення прийшло, коли програма відкрита — одразу оновити чат
navigator.serviceWorker?.addEventListener("message", async (e) => {
  if (e.data?.type === "open-chat") {
    // натиснули на сповіщення — відкрити цей чат
    if (!S.me) return;
    if (e.data.chat_id && S.chat?.id === e.data.chat_id) return syncChat();
    const { data: c } = e.data.chat_id ? await sb.from("chats").select("*").eq("id", e.data.chat_id).maybeSingle() : { data: null };
    return c ? openChat(c) : renderChats();
  }
  if (e.data?.type !== "push") return;
  if (S.chat && (!e.data.chat_id || e.data.chat_id === S.chat.id)) syncChat();
  else if (!S.chat && document.querySelector(".chatlist")) renderChats();
});
// Раз на хвилину тихо перевіряємо, чи нічого не пропустили
setInterval(() => { if (document.visibilityState === "visible" && S.chat) syncChat(); }, 60 * 1000);

if (SUPABASE_URL.includes("YOUR-PROJECT") || SUPABASE_ANON_KEY.includes("YOUR-")) {
  app.replaceChildren(h("div", { class: "page" }, h("div", { class: "card" },
    "Додаток ще не підключено до сервера: впишіть адресу й ключ Supabase у файл config.js.")));
} else {
  start();
}
