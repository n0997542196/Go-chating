import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY, LOGIN_DOMAIN } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const LANG_NAMES = {
  uk: "Українська", ta: "தமிழ் · Tamil", ml: "മലയാളം · Malayalam", en: "English", hi: "हिन्दी · Hindi",
};
const SPEECH = { uk: "uk-UA", ta: "ta-IN", ml: "ml-IN", en: "en-IN", hi: "hi-IN" };

// Тексти інтерфейсу: українською для адміністратора, простою англійською для інших
const TXT = {
  uk: {
    login: "Логін", password: "Пароль", signIn: "Увійти", signOut: "Вийти", chats: "Чати",
    admin: "Керування", back: "Назад", everyone: "Всім", to: "для", typeHere: "Пишіть або говоріть…",
    translate: "Перекласти", send: "Надіслати", edit: "Змінити", check: "Як зрозуміють",
    otherLangs: "Інші мови", noTr: "немає перекладу", noVoice: "На цьому телефоні немає голосу для цієї мови",
    noChats: "Вас ще не додали до жодного чату.", noProfile: "Акаунт ще не налаштований. Зверніться до адміністратора.",
    wrongLogin: "Неправильний логін або пароль", trError: "Не вдалося перекласти. Спробуйте ще раз.",
    sendError: "Не вдалося надіслати", micNo: "Голосовий ввід тут не працює — скористайтеся мікрофоном на клавіатурі",
    original: "оригінал", translation: "переклад", translating: "Перекладаю…",
  },
  en: {
    login: "Login", password: "Password", signIn: "Sign in", signOut: "Exit", chats: "Chats",
    admin: "Admin", back: "Back", everyone: "Everyone", to: "to", typeHere: "Type or speak…",
    translate: "Translate", send: "Send", edit: "Change", check: "They will read",
    otherLangs: "Other languages", noTr: "no translation", noVoice: "No voice for this language on this phone",
    noChats: "You are not in any chat yet.", noProfile: "Account not ready. Ask the manager.",
    wrongLogin: "Wrong login or password", trError: "Translation failed. Try again.",
    sendError: "Could not send", micNo: "Voice input does not work here — use the keyboard microphone",
    original: "original", translation: "translation", translating: "Translating…",
  },
};

const S = { me: null, profiles: {}, chat: null, members: [], messages: [], channel: null, speakingId: null };

const t = (k) => (S.me?.lang === "uk" ? TXT.uk : TXT.en)[k] ?? k;
const app = document.getElementById("app");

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
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function icon(name) {
  const paths = {
    speaker: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
  };
  const span = document.createElement("span");
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  return span;
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3000);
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

const nameOf = (id) => S.profiles[id]?.display_name ?? "?";
const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// ---------- озвучка ----------

function speak(id, text, lang, btn) {
  const synth = window.speechSynthesis;
  if (!synth) return toast(t("noVoice"));
  if (S.speakingId === id) { synth.cancel(); S.speakingId = null; btn.classList.remove("on"); return; }
  const code = SPEECH[lang] ?? lang;
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang.replace("_", "-") === code)
    ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang));
  if (voices.length && !voice) return toast(t("noVoice"));
  synth.cancel();
  document.querySelectorAll(".speak.on").forEach((b) => b.classList.remove("on"));
  const u = new SpeechSynthesisUtterance(text);
  u.lang = code;
  if (voice) u.voice = voice;
  const done = () => { if (S.speakingId === id) S.speakingId = null; btn.classList.remove("on"); };
  u.onend = done; u.onerror = done;
  S.speakingId = id;
  btn.classList.add("on");
  synth.speak(u);
}

function speakBtn(id, text, lang) {
  const btn = h("button", { class: "speak", type: "button", "aria-label": `🔊 ${LANG_NAMES[lang] ?? lang}` }, icon("speaker"));
  btn.addEventListener("click", () => speak(id, text, lang, btn));
  return btn;
}

function part(id, label, text, lang) {
  return h("div", { class: "part" },
    h("div", { class: "txt", lang: SPEECH[lang] },
      h("span", { class: "lbl" }, label),
      h("span", {}, text)),
    speakBtn(id, text, lang));
}

// ---------- вхід ----------

function renderLogin(errorText = "") {
  S.me = null;
  const login = h("input", { id: "login", autocomplete: "username", autocapitalize: "none", required: true });
  const pass = h("input", { id: "pass", type: "password", autocomplete: "current-password", required: true, style: "flex:1;min-width:0" });
  const err = h("div", { class: "err" }, errorText);
  const form = h("form", { class: "card", style: "display:flex;flex-direction:column;gap:12px" },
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
    const { error } = await sb.auth.signInWithPassword({ email, password: pass.value });
    if (error) err.textContent = "Wrong login or password / Неправильний логін або пароль";
    else start();
  });
  app.replaceChildren(
    h("div", { class: "top" }, h("div", { class: "grow" }, h("h1", {}, "Go Chating"), h("div", { class: "sub" }, "Гощаночка"))),
    h("div", { class: "page" }, form));
}

async function loadProfiles() {
  const { data } = await sb.from("profiles").select("*").order("display_name");
  S.profiles = Object.fromEntries((data ?? []).map((p) => [p.id, p]));
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  await loadProfiles();
  S.me = S.profiles[session.user.id] ?? null;
  if (!S.me) {
    app.replaceChildren(h("div", { class: "page" },
      h("div", { class: "card" }, TXT.uk.noProfile, h("br"), TXT.en.noProfile),
      h("button", { class: "btn light", onclick: signOut }, "Exit / Вийти")));
    return;
  }
  document.documentElement.lang = SPEECH[S.me.lang] ?? "en";
  renderChats();
}

async function signOut() {
  leaveChat();
  await sb.auth.signOut();
  renderLogin();
}

// ---------- список чатів ----------

async function renderChats() {
  leaveChat();
  const { data: chats } = await sb.from("chats").select("*").order("name");
  const list = h("div", { class: "page chatlist" },
    (chats ?? []).length ? chats.map((c) => h("button", { onclick: () => openChat(c) }, c.name))
      : h("div", { class: "card" }, t("noChats")));
  app.replaceChildren(
    h("div", { class: "top" },
      h("div", { class: "grow" }, h("h1", {}, t("chats")), h("div", { class: "sub" }, `${S.me.display_name} · ${LANG_NAMES[S.me.lang]}`)),
      S.me.role === "admin" ? h("button", { onclick: renderAdmin }, t("admin")) : null,
      h("button", { onclick: signOut }, t("signOut"))),
    list);
}

// ---------- чат ----------

function leaveChat() {
  if (S.channel) sb.removeChannel(S.channel);
  S.channel = null;
  S.chat = null;
  window.speechSynthesis?.cancel();
}

async function openChat(chat) {
  leaveChat();
  S.chat = chat;
  const [{ data: mem }, { data: msgs }] = await Promise.all([
    sb.from("chat_members").select("user_id").eq("chat_id", chat.id),
    sb.from("messages").select("*").eq("chat_id", chat.id).order("created_at", { ascending: false }).limit(200),
  ]);
  S.members = (mem ?? []).map((m) => m.user_id);
  S.messages = (msgs ?? []).reverse();

  S.channel = sb.channel(`chat-${chat.id}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chat.id}` },
      (p) => addMessage(p.new))
    .subscribe();

  renderChat();
}

function addMessage(m) {
  if (S.messages.some((x) => x.id === m.id)) return;
  S.messages.push(m);
  const list = document.querySelector(".msgs");
  if (!list) return;
  list.append(messageNode(m));
  list.scrollTop = list.scrollHeight;
}

function messageNode(m) {
  const mine = m.sender_id === S.me.id;
  const myLang = S.me.lang;
  const trs = m.translations ?? [];
  const mineTr = trs.find((x) => x.lang === myLang);
  const node = h("div", { class: `msg${mine ? " mine" : ""}` },
    h("div", { class: "meta" },
      h("span", { class: "who" }, nameOf(m.sender_id),
        m.recipient_id ? h("span", { style: "font-weight:400" }, ` → ${nameOf(m.recipient_id)}`) : null),
      h("span", {}, time(m.created_at))),
    part(`${m.id}-o`, `${LANG_NAMES[m.lang] ?? m.lang} · ${t("original")}`, m.body, m.lang));

  if (m.lang !== myLang) {
    node.append(h("div", { class: "sep" }));
    node.append(mineTr
      ? part(`${m.id}-${myLang}`, `${LANG_NAMES[myLang]} · ${t("translation")}`, mineTr.text, myLang)
      : h("div", { class: "part" }, h("span", { class: "lbl" }, t("noTr"))));
  }

  // Адміністратор (і відправник) можуть перевірити всі переклади
  const others = trs.filter((x) => x.lang !== myLang);
  if (others.length && (S.me.role === "admin" || mine)) {
    node.append(h("details", {},
      h("summary", {}, `${t("otherLangs")} (${others.length})`),
      others.map((x) => h("div", {},
        part(`${m.id}-${x.lang}`, LANG_NAMES[x.lang] ?? x.lang, x.text, x.lang),
        x.back ? h("div", { class: "check" }, `${t("check")}: «${x.back}»`) : null))));
  }
  return node;
}

function targetLangs(recipientId, sourceLang) {
  const admins = Object.values(S.profiles).filter((p) => p.role === "admin").map((p) => p.lang);
  const readers = recipientId ? [S.profiles[recipientId]?.lang] : S.members.map((id) => S.profiles[id]?.lang);
  return [...new Set([...readers, ...admins, "uk"])].filter((l) => l && l !== sourceLang);
}

function renderChat() {
  const list = h("div", { class: "msgs" }, S.messages.map(messageNode));

  const others = S.members.filter((id) => id !== S.me.id);
  const recipient = h("select", { id: "to", "aria-label": t("to") },
    h("option", { value: "" }, t("everyone")),
    others.map((id) => h("option", { value: id }, `${nameOf(id)} · ${LANG_NAMES[S.profiles[id]?.lang] ?? ""}`)));

  const text = h("textarea", { id: "text", rows: 1, placeholder: t("typeHere"), "aria-label": t("typeHere") });
  text.addEventListener("input", () => { text.style.height = "auto"; text.style.height = `${text.scrollHeight}px`; });

  const preview = h("div", { class: "preview", hidden: true });
  const goBtn = h("button", { class: "round go", type: "button", "aria-label": t("translate") }, icon("send"));
  const micBtn = h("button", { class: "round mic", type: "button", "aria-label": "Mic" }, icon("mic"));

  let pending = null; // результат перекладу, що чекає підтвердження

  function closePreview() { pending = null; preview.hidden = true; preview.replaceChildren(); }
  text.addEventListener("input", closePreview);
  recipient.addEventListener("change", closePreview);

  async function doSend() {
    if (!pending) return;
    const row = {
      chat_id: S.chat.id, sender_id: S.me.id, recipient_id: recipient.value || null,
      lang: pending.source, body: pending.text, translations: pending.translations,
    };
    goBtn.disabled = true;
    const { data, error } = await sb.from("messages").insert(row).select().single();
    goBtn.disabled = false;
    if (error) return toast(t("sendError"));
    closePreview();
    text.value = "";
    text.style.height = "auto";
    addMessage(data);
  }

  async function doTranslate() {
    const body = text.value.trim();
    if (!body) return;
    if (pending) return doSend();
    const targets = targetLangs(recipient.value || null, S.me.lang);
    goBtn.disabled = true;
    preview.hidden = false;
    preview.replaceChildren(h("div", { class: "lbl" }, t("translating")));
    try {
      pending = targets.length
        ? await callFn("translate", { text: body, source: S.me.lang, targets })
        : { source: S.me.lang, text: body, translations: [] };
    } catch {
      closePreview();
      goBtn.disabled = false;
      return toast(t("trError"));
    }
    goBtn.disabled = false;
    if (!pending.translations.length) return doSend();
    preview.replaceChildren(
      ...pending.translations.map((x, i) => h("div", {},
        part(`pv-${i}`, LANG_NAMES[x.lang] ?? x.lang, x.text, x.lang),
        h("div", { class: "check" }, `${t("check")}: «${x.back}»`))),
      h("div", { class: "row", style: "display:flex;gap:8px" },
        h("button", { class: "btn light", type: "button", onclick: () => { closePreview(); text.focus(); } }, t("edit")),
        h("button", { class: "btn", type: "button", style: "flex:1", onclick: doSend }, t("send"))));
  }
  goBtn.addEventListener("click", doTranslate);

  // Голосовий ввід (де браузер підтримує)
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  micBtn.addEventListener("click", () => {
    if (!Rec) return toast(t("micNo"));
    if (rec) { rec.stop(); return; }
    rec = new Rec();
    rec.lang = SPEECH[S.me.lang] ?? "en-IN";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const said = Array.from(e.results).map((r) => r[0].transcript).join(" ");
      text.value = (text.value ? `${text.value} ` : "") + said;
      text.dispatchEvent(new Event("input"));
    };
    rec.onerror = () => toast(t("micNo"));
    rec.onend = () => { rec = null; micBtn.classList.remove("on"); };
    micBtn.classList.add("on");
    rec.start();
  });

  const names = S.members.map(nameOf).join(", ");
  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": t("back") }, "←"),
      h("div", { class: "grow" }, h("h1", {}, S.chat.name), h("div", { class: "sub" }, names))),
    list,
    h("div", { class: "compose" },
      preview,
      recipient,
      h("div", { class: "row" }, micBtn, text, goBtn)));
  list.scrollTop = list.scrollHeight;
}

// ---------- керування (адміністратор) ----------

async function renderAdmin() {
  leaveChat();
  await loadProfiles();
  const { data: chats } = await sb.from("chats").select("*").order("name");
  const { data: members } = await sb.from("chat_members").select("*");
  const people = Object.values(S.profiles);
  const langSelect = (value, onchange) => h("select", { onchange },
    Object.entries(LANG_NAMES).map(([k, v]) => h("option", { value: k, selected: k === value }, v)));

  // Люди
  const peopleRows = people.map((p) => h("tr", {},
    h("td", {}, h("div", { style: "font-weight:600" }, p.display_name), h("div", { class: "lbl", style: "font-size:12px;color:var(--muted)" }, p.login ?? "")),
    h("td", {}, langSelect(p.lang, async (e) => {
      try { await callFn("admin-users", { action: "update", id: p.id, lang: e.target.value }); toast("Збережено"); }
      catch (err) { toast(err.message); }
    })),
    h("td", {}, h("button", { class: "btn light", style: "min-height:40px;padding:0 10px", onclick: async () => {
      const pw = prompt(`Новий пароль для ${p.display_name} (мін. 6 символів):`);
      if (!pw) return;
      try { await callFn("admin-users", { action: "password", id: p.id, password: pw }); toast("Пароль змінено"); }
      catch (err) { toast(err.message); }
    } }, "Пароль"))));

  const f = {
    name: h("input", { id: "nName", required: true }),
    login: h("input", { id: "nLogin", required: true, autocapitalize: "none", placeholder: "rejaneesh" }),
    pass: h("input", { id: "nPass", required: true, minlength: 6 }),
    lang: langSelect("ta"),
    role: h("select", { id: "nRole" }, h("option", { value: "worker" }, "Працівник"), h("option", { value: "admin" }, "Адміністратор")),
  };
  f.lang.id = "nLang";
  const createForm = h("form", { class: "card", style: "display:flex;flex-direction:column;gap:10px" },
    h("strong", {}, "Новий акаунт"),
    h("label", { for: "nName" }, "Ім'я, як показувати в чаті", f.name),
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

  // Чати
  const chatCards = (chats ?? []).map((c) => h("div", { class: "card" },
    h("strong", {}, c.name),
    h("div", { class: "members" }, people.map((p) => {
      const cb = h("input", { type: "checkbox", id: `m-${c.id}-${p.id}`,
        checked: (members ?? []).some((m) => m.chat_id === c.id && m.user_id === p.id) });
      cb.addEventListener("change", async () => {
        const q = cb.checked
          ? sb.from("chat_members").insert({ chat_id: c.id, user_id: p.id })
          : sb.from("chat_members").delete().eq("chat_id", c.id).eq("user_id", p.id);
        const { error } = await q;
        if (error) { toast(error.message); cb.checked = !cb.checked; }
      });
      return h("label", { for: cb.id }, cb, p.display_name);
    }))));

  const chatName = h("input", { id: "cName", required: true, placeholder: "Зміна А" });
  const chatForm = h("form", { class: "card", style: "display:flex;gap:8px;align-items:flex-end" },
    h("label", { for: "cName", style: "flex:1" }, "Новий чат", chatName),
    h("button", { class: "btn", type: "submit" }, "Створити"));
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.from("chats").insert({ name: chatName.value.trim() });
    if (error) return toast(error.message);
    renderAdmin();
  });

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": "Назад" }, "←"),
      h("div", { class: "grow" }, h("h1", {}, "Керування"))),
    h("div", { class: "page" },
      h("h2", { style: "margin:4px 0;font-size:18px" }, "Люди"),
      h("div", { class: "card" }, h("table", {},
        h("thead", {}, h("tr", {}, h("th", {}, "Ім'я"), h("th", {}, "Мова"), h("th", {}, ""))),
        h("tbody", {}, peopleRows))),
      createForm,
      h("h2", { style: "margin:12px 0 4px;font-size:18px" }, "Чати й учасники"),
      chatForm,
      chatCards));
}

// ---------- запуск ----------

window.speechSynthesis?.getVoices(); // підвантажити голоси заздалегідь
sb.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") renderLogin(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

if (SUPABASE_URL.includes("YOUR-PROJECT") || SUPABASE_ANON_KEY.includes("YOUR-")) {
  app.replaceChildren(h("div", { class: "page" }, h("div", { class: "card" },
    "Додаток ще не підключено до сервера: впишіть адресу й ключ Supabase у файл config.js.")));
} else {
  start();
}
