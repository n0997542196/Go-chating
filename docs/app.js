import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY, LOGIN_DOMAIN } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const LANG_NAMES = {
  uk: "Українська", ta: "தமிழ் · Tamil", ml: "മലയാളം · Malayalam", en: "English", hi: "हिन्दी · Hindi",
};
const SPEECH = { uk: "uk-UA", ta: "ta-IN", ml: "ml-IN", en: "en-IN", hi: "hi-IN" };
const EMOJIS = ["🙂", "🙁", "👍", "👎", "❗", "✅", "❓"];
const ROLE_NAMES = { admin: "Адміністратор", supervisor: "Завсклад", worker: "Працівник" };
const SHIFT_START = 9; // денна зміна 9–21, нічна 21–9, доба 9–9

// Тексти інтерфейсу: українською для українців, простою англійською для інших
const TXT = {
  uk: {
    signOut: "Вийти", chats: "Чати", admin: "Керування", back: "Назад", typeHere: "Пишіть або говоріть…",
    send: "Надіслати", edit: "Змінити", check: "Як зрозуміють", otherLangs: "Інші мови", noTr: "немає перекладу",
    noVoice: "На цьому телефоні немає голосу для цієї мови", noChats: "Вас ще не додали до жодного чату.",
    noProfile: "Акаунт ще не налаштований. Зверніться до адміністратора.", trError: "Не вдалося перекласти. Спробуйте ще раз.",
    sendError: "Не вдалося надіслати", micNo: "Голосовий ввід тут не працює — скористайтеся мікрофоном на клавіатурі",
    original: "оригінал", translation: "переклад", translating: "Перекладаю…", shifts: "Зміни", topics: "Теми",
    onShift: "на зміні", to: "Кому", phrases: "Готові фрази", noPhrases: "Фраз ще немає",
    adminsOnly: "Тут пишуть тільки адміністратори", pushAsk: "Увімкнути сповіщення на цьому телефоні",
    pushOn: "Сповіщення увімкнено", pushNo: "Сповіщення тут не працюють. На iPhone спочатку додайте сайт на початковий екран.",
    shiftBtn: "Хто на зміні",
  },
  en: {
    signOut: "Exit", chats: "Chats", admin: "Admin", back: "Back", typeHere: "Type or speak…",
    send: "Send", edit: "Change", check: "They will read", otherLangs: "Other languages", noTr: "no translation",
    noVoice: "No voice for this language on this phone", noChats: "You are not in any chat yet.",
    noProfile: "Account not ready. Ask the manager.", trError: "Translation failed. Try again.",
    sendError: "Could not send", micNo: "Voice input does not work here — use the keyboard microphone",
    original: "original", translation: "translation", translating: "Translating…", shifts: "Shifts", topics: "Topics",
    onShift: "on shift", to: "To", phrases: "Quick messages", noPhrases: "No quick messages yet",
    adminsOnly: "Only managers write here", pushAsk: "Turn on notifications on this phone",
    pushOn: "Notifications are on", pushNo: "Notifications do not work here. On iPhone first add the site to the Home Screen.",
    shiftBtn: "Who is on shift",
  },
};

const S = {
  me: null, profiles: {}, chat: null, members: [], messages: [], reactions: new Map(),
  presence: [], phrases: [], mentions: [], channel: null, timer: null, speakingId: null, firstOpen: true,
};

const t = (k) => (S.me?.lang === "uk" ? TXT.uk : TXT.en)[k] ?? k;
const isAdmin = () => S.me?.role === "admin";
const appEl = document.getElementById("app");
// replaceChildren без порожніх місць (null/false не мають з'являтися як текст)
const app = { replaceChildren: (...kids) => appEl.replaceChildren(...kids.flat().filter((k) => k != null && k !== false)) };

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
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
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
const day = (iso) => new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });

function isGreenIn(rows, uid, now = Date.now()) {
  return rows.some((p) => p.user_id === uid && Date.parse(p.starts_at) <= now && Date.parse(p.ends_at) > now);
}
const isGreen = (uid) => isGreenIn(S.presence, uid);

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

async function loadPhrases() {
  const { data } = await sb.from("phrases").select("*").order("sort").order("created_at");
  S.phrases = data ?? [];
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
  loadPhrases();
  renderChats();
}

async function signOut() {
  leaveChat();
  await sb.auth.signOut();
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
    document.querySelector(".pushbar")?.remove();
  } catch (e) {
    console.error(e);
    toast(t("pushNo"));
  }
}

async function pushBar() {
  if (!pushSupported()) return null;
  if (Notification.permission === "granted") {
    // телефон уже дозволив — тихо оновлюємо підписку для цього акаунта
    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      if (sub) callFn("notify", { action: "subscribe", subscription: sub.toJSON() }).catch(() => {});
      else enablePush();
    });
    return null;
  }
  if (Notification.permission === "denied") return null;
  return h("button", { class: "pushbar", type: "button", onclick: enablePush }, "🔔 ", t("pushAsk"));
}

// ---------- список чатів ----------

async function renderChats() {
  leaveChat();
  const [{ data: chats }, { data: pres }] = await Promise.all([
    sb.from("chats").select("*").order("sort").order("name"),
    sb.from("shift_presence").select("chat_id,user_id,starts_at,ends_at").gt("ends_at", new Date().toISOString()),
  ]);
  const list = chats ?? [];

  // Завсклад одразу потрапляє у свій чат
  const wanted = new URLSearchParams(location.search).get("chat");
  if (S.firstOpen) {
    S.firstOpen = false;
    const target = list.find((c) => c.id === wanted)
      ?? (S.me.role === "supervisor" && list.length === 1 ? list[0] : null);
    if (target) return openChat(target);
  }

  const greenCount = (c) => new Set((pres ?? []).filter((p) => p.chat_id === c.id && isGreenIn([p], p.user_id)).map((p) => p.user_id)).size;
  const chatBtn = (c) => h("button", { onclick: () => openChat(c) },
    h("span", {}, c.name),
    c.kind === "shift" ? h("span", { class: "count" }, `🟢 ${greenCount(c)} ${t("onShift")}`) : null);

  const shifts = list.filter((c) => c.kind === "shift");
  const topics = list.filter((c) => c.kind !== "shift");
  const bar = await pushBar();

  app.replaceChildren(
    h("div", { class: "top" },
      h("div", { class: "grow" }, h("h1", {}, t("chats")), h("div", { class: "sub" }, `${S.me.display_name} · ${LANG_NAMES[S.me.lang]}`)),
      isAdmin() ? h("button", { onclick: renderAdmin }, t("admin")) : null,
      h("button", { onclick: signOut }, t("signOut"))),
    h("div", { class: "page chatlist" },
      bar,
      !list.length ? h("div", { class: "card" }, t("noChats")) : null,
      shifts.length ? h("h2", {}, t("shifts")) : null,
      shifts.map(chatBtn),
      topics.length ? h("h2", {}, t("topics")) : null,
      topics.map(chatBtn)));
}

// ---------- чат ----------

function leaveChat() {
  if (S.channel) sb.removeChannel(S.channel);
  clearInterval(S.timer);
  S.channel = null;
  S.chat = null;
  S.mentions = [];
  window.speechSynthesis?.cancel();
}

async function loadPresence() {
  const since = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  const { data } = await sb.from("shift_presence").select("*").eq("chat_id", S.chat.id).gt("ends_at", since);
  S.presence = data ?? [];
}

async function loadReactions(ids) {
  if (!ids.length) return;
  const { data } = await sb.from("reactions").select("*").in("message_id", ids);
  for (const r of data ?? []) addReaction(r, false);
}

function addReaction(r, redraw = true) {
  const arr = S.reactions.get(r.message_id) ?? [];
  if (!arr.some((x) => x.user_id === r.user_id && x.emoji === r.emoji)) arr.push(r);
  S.reactions.set(r.message_id, arr);
  if (redraw) redrawReactions(r.message_id);
}

function removeReaction(r) {
  const arr = (S.reactions.get(r.message_id) ?? []).filter((x) => !(x.user_id === r.user_id && x.emoji === r.emoji));
  S.reactions.set(r.message_id, arr);
  redrawReactions(r.message_id);
}

async function openChat(chat) {
  leaveChat();
  S.chat = chat;
  S.reactions = new Map();
  const [{ data: mem }, { data: msgs }] = await Promise.all([
    sb.from("chat_members").select("user_id").eq("chat_id", chat.id),
    sb.from("messages").select("*").eq("chat_id", chat.id).order("created_at", { ascending: false }).limit(200),
    loadPresence(),
  ]);
  S.members = (mem ?? []).map((m) => m.user_id);
  S.messages = (msgs ?? []).reverse();
  await loadReactions(S.messages.map((m) => m.id));

  S.channel = sb.channel(`chat-${chat.id}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chat.id}` },
      (p) => addMessage(p.new))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "reactions" },
      (p) => { if (S.messages.some((m) => m.id === p.new.message_id)) addReaction(p.new); })
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "reactions" },
      (p) => { if (p.old?.message_id) removeReaction(p.old); })
    .on("postgres_changes", { event: "*", schema: "public", table: "shift_presence", filter: `chat_id=eq.${chat.id}` },
      async () => { await loadPresence(); redrawPeople(); })
    .subscribe();

  S.timer = setInterval(redrawPeople, 60 * 1000); // хтось закінчив зміну — стає червоним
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

function reactionsRow(m) {
  const row = h("div", { class: "reacts", "data-mid": m.id });
  fillReactions(row, m.id);
  return row;
}

function fillReactions(row, mid) {
  const arr = S.reactions.get(mid) ?? [];
  const counts = new Map();
  for (const r of arr) counts.set(r.emoji, [...(counts.get(r.emoji) ?? []), r.user_id]);
  const chips = [...counts.entries()].map(([emoji, users]) => {
    const mine = users.includes(S.me.id);
    return h("button", {
      type: "button", class: `react${mine ? " mine" : ""}`, title: users.map(nameOf).join(", "),
      onclick: () => toggleReaction(mid, emoji),
    }, `${emoji} ${users.length}`);
  });
  const picker = h("div", { class: "picker", hidden: true },
    EMOJIS.map((e) => h("button", { type: "button", class: "react", onclick: () => { picker.hidden = true; toggleReaction(mid, e); } }, e)));
  const add = h("button", { type: "button", class: "react add", "aria-label": "Reaction",
    onclick: () => { picker.hidden = !picker.hidden; } }, icon("smile"));
  row.replaceChildren(...chips, add, picker);
}

function redrawReactions(mid) {
  const row = document.querySelector(`.reacts[data-mid="${mid}"]`);
  if (row) fillReactions(row, mid);
}

async function toggleReaction(mid, emoji) {
  const mine = (S.reactions.get(mid) ?? []).some((r) => r.user_id === S.me.id && r.emoji === emoji);
  const r = { message_id: mid, user_id: S.me.id, emoji };
  if (mine) {
    removeReaction(r);
    await sb.from("reactions").delete().match(r);
  } else {
    addReaction(r);
    const { error } = await sb.from("reactions").insert(r);
    if (error) { removeReaction(r); toast(error.message); }
  }
}

function messageNode(m) {
  const mine = m.sender_id === S.me.id;
  const myLang = S.me.lang;
  const trs = m.translations ?? [];
  const mineTr = trs.find((x) => x.lang === myLang);
  const forMe = (m.mentions ?? []).includes(S.me.id);
  const node = h("div", { class: `msg${mine ? " mine" : ""}${forMe ? " forme" : ""}` },
    h("div", { class: "meta" },
      h("span", { class: "who" }, nameOf(m.sender_id)),
      h("span", {}, `${day(m.created_at)} ${time(m.created_at)}`)),
    (m.mentions ?? []).length
      ? h("div", { class: "mention" }, `→ ${m.mentions.map(nameOf).join(", ")}`) : null,
    part(`${m.id}-o`, `${LANG_NAMES[m.lang] ?? m.lang} · ${t("original")}`, m.body, m.lang));

  if (m.lang !== myLang) {
    node.append(h("div", { class: "sep" }));
    node.append(mineTr
      ? part(`${m.id}-${myLang}`, `${LANG_NAMES[myLang]} · ${t("translation")}`, mineTr.text, myLang)
      : h("div", { class: "part" }, h("span", { class: "lbl" }, t("noTr"))));
  }

  const others = trs.filter((x) => x.lang !== myLang);
  if (others.length && (isAdmin() || mine)) {
    node.append(h("details", {},
      h("summary", {}, `${t("otherLangs")} (${others.length})`),
      others.map((x) => h("div", {},
        part(`${m.id}-${x.lang}`, LANG_NAMES[x.lang] ?? x.lang, x.text, x.lang),
        x.back ? h("div", { class: "check" }, `${t("check")}: «${x.back}»`) : null))));
  }
  node.append(reactionsRow(m));
  return node;
}

/** Мови, на які перекладати: усі учасники чату, адміністратори й українська. */
function targetLangs(sourceLang) {
  const admins = Object.values(S.profiles).filter((p) => p.role === "admin").map((p) => p.lang);
  const readers = S.members.map((id) => S.profiles[id]?.lang);
  return [...new Set([...readers, ...admins, "uk"])].filter((l) => l && l !== sourceLang);
}

// Люди в чаті зміни з 🟢/🔴; натиснути — згадати в повідомленні
function peopleStrip() {
  const wrap = h("div", { class: "people" });
  fillPeople(wrap);
  return wrap;
}

function fillPeople(wrap) {
  const people = S.members
    .filter((id) => id !== S.me.id && S.profiles[id]?.role !== "admin")
    .sort((a, b) => Number(isGreen(b)) - Number(isGreen(a)) || nameOf(a).localeCompare(nameOf(b)));
  wrap.replaceChildren(...people.map((id) => {
    const picked = S.mentions.includes(id);
    return h("button", {
      type: "button", class: `person${picked ? " picked" : ""}`,
      "aria-pressed": picked ? "true" : "false",
      onclick: () => {
        S.mentions = picked ? S.mentions.filter((x) => x !== id) : [...S.mentions, id];
        redrawPeople();
        document.getElementById("text")?.focus();
      },
    }, h("span", { class: `dot ${isGreen(id) ? "green" : "red"}`, "aria-hidden": "true" }), nameOf(id));
  }));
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

async function insertMessage(row) {
  const { data, error } = await sb.from("messages").insert(row).select().single();
  if (error) { toast(t("sendError")); return null; }
  addMessage(data);
  callFn("notify", { action: "send", message_id: data.id }).catch((e) => console.warn("notify", e));
  S.mentions = [];
  redrawPeople();
  return data;
}

function phraseLabel(p, lang = S.me.lang) {
  if (lang === "uk") return p.uk;
  return (p.translations ?? []).find((x) => x.lang === lang)?.text ?? p.uk;
}

function myPhrases() {
  const role = S.me.role;
  return S.phrases.filter((p) => role === "admin" || p.audience === "all" || p.audience === role);
}

async function sendPhrase(p) {
  const myLang = S.me.lang;
  const own = myLang === "uk" ? null : (p.translations ?? []).find((x) => x.lang === myLang);
  const lang = myLang === "uk" || !own ? "uk" : myLang;
  const all = [{ lang: "uk", text: p.uk, back: "" }, ...(p.translations ?? [])];
  await insertMessage({
    chat_id: S.chat.id, sender_id: S.me.id, mentions: S.mentions, kind: "phrase",
    lang, body: lang === "uk" ? p.uk : own.text, translations: all.filter((x) => x.lang !== lang),
  });
}

function renderChat() {
  const chat = S.chat;
  const isShift = chat.kind === "shift";
  const list = h("div", { class: "msgs" }, S.messages.map(messageNode));
  const canWrite = isAdmin() || !chat.admins_only_post;

  const text = h("textarea", { id: "text", rows: 1, placeholder: t("typeHere"), "aria-label": t("typeHere") });
  text.addEventListener("input", () => { text.style.height = "auto"; text.style.height = `${text.scrollHeight}px`; });

  const preview = h("div", { class: "preview", hidden: true });
  const goBtn = h("button", { class: "round go", type: "button", "aria-label": t("send") }, icon("send"));
  const micBtn = h("button", { class: "round mic", type: "button", "aria-label": "Mic" }, icon("mic"));
  const phraseBtn = h("button", { class: "round mic", type: "button", "aria-label": t("phrases") }, icon("bolt"));
  const mentionBox = h("div", { class: "mentions", hidden: true });
  fillMentionChips(mentionBox);

  const phrasePanel = h("div", { class: "phrases", hidden: true });
  phraseBtn.addEventListener("click", () => {
    const items = myPhrases();
    phrasePanel.replaceChildren(
      ...(items.length ? items.map((p) => h("button", { type: "button", class: "phrase",
        onclick: async () => { phrasePanel.hidden = true; await sendPhrase(p); } }, phraseLabel(p)))
        : [h("span", { class: "lbl" }, t("noPhrases"))]));
    phrasePanel.hidden = !phrasePanel.hidden;
  });

  let pending = null; // переклад, що чекає підтвердження
  function closePreview() { pending = null; preview.hidden = true; preview.replaceChildren(); }
  text.addEventListener("input", closePreview);

  async function doSend() {
    if (!pending) return;
    goBtn.disabled = true;
    const ok = await insertMessage({
      chat_id: chat.id, sender_id: S.me.id, mentions: S.mentions, kind: "text",
      lang: pending.source, body: pending.text, translations: pending.translations,
    });
    goBtn.disabled = false;
    if (!ok) return;
    closePreview();
    text.value = "";
    text.style.height = "auto";
  }

  async function doTranslate() {
    const body = text.value.trim();
    if (!body) return;
    if (pending) return doSend();
    const targets = targetLangs(S.me.lang);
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
      h("div", { style: "display:flex;gap:8px" },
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

  const back = S.me.role === "supervisor" ? null : h("button", { onclick: renderChats, "aria-label": t("back") }, "←");
  app.replaceChildren(
    h("div", { class: "top" },
      back ?? h("button", { onclick: renderChats, "aria-label": t("chats") }, "☰"),
      h("div", { class: "grow" }, h("h1", {}, chat.name),
        h("div", { class: "sub" }, isShift ? `🟢 ${S.members.filter(isGreen).length} ${t("onShift")}` : "")),
      isAdmin() && isShift ? h("button", { onclick: renderPresence }, "🕘") : null),
    isShift ? peopleStrip() : null,
    list,
    canWrite
      ? h("div", { class: "compose" },
        preview, phrasePanel, mentionBox,
        h("div", { class: "row" }, phraseBtn, micBtn, text, goBtn))
      : h("div", { class: "compose" }, h("div", { class: "lbl", style: "text-align:center" }, t("adminsOnly"))));
  list.scrollTop = list.scrollHeight;
}

// ---------- хто на зміні (адміністратор) ----------

function at(base, hour, addDays = 0) {
  const d = new Date(base);
  d.setDate(d.getDate() + addDays);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function shiftWindow(kind) {
  const now = new Date();
  const early = now.getHours() < SHIFT_START; // до 9 ранку — ще триває вчорашня ніч/доба
  if (kind === "day") return [at(now, SHIFT_START), at(now, SHIFT_START + 12)];
  if (kind === "night") return early ? [at(now, 21, -1), at(now, SHIFT_START)] : [at(now, 21), at(now, SHIFT_START, 1)];
  if (kind === "full") return early ? [at(now, SHIFT_START, -1), at(now, SHIFT_START)] : [at(now, SHIFT_START), at(now, SHIFT_START, 1)];
  return null;
}

async function setPresence(uid, kind, hours = 0) {
  const win = kind === "call" ? [new Date(), new Date(Date.now() + hours * 3600 * 1000)] : shiftWindow(kind);
  const { error } = await sb.from("shift_presence").insert({
    chat_id: S.chat.id, user_id: uid, kind, created_by: S.me.id,
    starts_at: win[0].toISOString(), ends_at: win[1].toISOString(),
  });
  if (error) return toast(error.message);
  await loadPresence();
  renderPresence();
}

async function endPresence(uid) {
  const now = new Date().toISOString();
  await sb.from("shift_presence").delete().eq("chat_id", S.chat.id).eq("user_id", uid).gt("starts_at", now);
  await sb.from("shift_presence").update({ ends_at: now })
    .eq("chat_id", S.chat.id).eq("user_id", uid).lte("starts_at", now).gt("ends_at", now);
  await loadPresence();
  renderPresence();
}

function presenceText(uid) {
  const now = Date.now();
  const rows = S.presence.filter((p) => p.user_id === uid && Date.parse(p.ends_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  if (!rows.length) return "не на зміні";
  return rows.map((p) => `${Date.parse(p.starts_at) <= now ? "зараз" : day(p.starts_at)} ${time(p.starts_at)}–${time(p.ends_at)}`).join(", ");
}

function renderPresence() {
  const people = S.members.filter((id) => S.profiles[id]?.role !== "admin")
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const btn = (label, fn) => h("button", { type: "button", class: "btn light small", onclick: fn }, label);
  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: () => { renderChat(); }, "aria-label": "Назад" }, "←"),
      h("div", { class: "grow" }, h("h1", {}, "Хто на зміні"), h("div", { class: "sub" }, S.chat.name))),
    h("div", { class: "page" },
      h("div", { class: "card lbl" }, "День 9–21 · Ніч 21–9 · Доба 9–9. «+1 год / +2 год» — викликали допомогти зараз. «Пішов» — зняти зі зміни зараз."),
      people.map((id) => h("div", { class: "card" },
        h("div", { style: "display:flex;align-items:center;gap:8px;margin-bottom:8px" },
          h("span", { class: `dot ${isGreen(id) ? "green" : "red"}`, "aria-hidden": "true" }),
          h("strong", {}, nameOf(id)),
          h("span", { class: "lbl", style: "margin-left:auto" }, presenceText(id))),
        h("div", { class: "btnrow" },
          btn("День", () => setPresence(id, "day")),
          btn("Ніч", () => setPresence(id, "night")),
          btn("Доба", () => setPresence(id, "full")),
          btn("+1 год", () => setPresence(id, "call", 1)),
          btn("+2 год", () => setPresence(id, "call", 2)),
          btn("Пішов", () => endPresence(id)))))));
}

// ---------- керування (адміністратор) ----------

const DEFAULT_PHRASES = [
  ["supervisor", "Ідіть за мною."],
  ["supervisor", "Я покажу, що куди перенести."],
  ["supervisor", "Зараз у вас перерва 10 хвилин."],
  ["supervisor", "Зараз у вас перерва 20 хвилин."],
  ["supervisor", "Зараз у вас перерва 30 хвилин."],
  ["supervisor", "Зараз у вас обід 30 хвилин."],
  ["supervisor", "Поверніться на робоче місце."],
  ["supervisor", "Приберіть робоче місце."],
  ["supervisor", "Добре, дякую."],
  ["worker", "Я йду на перерву."],
  ["worker", "Я повернувся."],
  ["worker", "Я не зрозумів, поясніть, будь ласка."],
  ["worker", "Робота зроблена."],
  ["worker", "Потрібна допомога."],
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
  const peopleRows = people.map((p) => h("tr", {},
    h("td", {}, h("div", { style: "font-weight:600" }, p.display_name), h("div", { class: "lbl" }, p.login ?? "")),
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
  const isMember = (c, p) => (members ?? []).some((m) => m.chat_id === c.id && m.user_id === p.id);
  const chatCards = (chats ?? []).map((c) => h("div", { class: "card" },
    h("div", { style: "display:flex;gap:8px;align-items:center" },
      h("strong", { style: "flex:1" }, c.name),
      h("span", { class: "lbl" }, c.kind === "shift" ? `зміна · ${nameOf(c.supervisor_id)}` : (c.admins_only_post ? "тема · пишуть адміни" : "тема"))),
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

  const cName = h("input", { id: "cName", required: true, placeholder: "Зміна Люди / Поломки" });
  const cKind = h("select", { id: "cKind" }, h("option", { value: "topic" }, "Тема"), h("option", { value: "shift" }, "Зміна завсклада"));
  const cSup = h("select", { id: "cSup" }, h("option", { value: "" }, "—"),
    supervisors.map((p) => h("option", { value: p.id }, p.display_name)));
  const cOnly = h("input", { type: "checkbox", id: "cOnly" });
  const chatForm = h("form", { class: "card form" },
    h("strong", {}, "Новий чат"),
    h("label", { for: "cName" }, "Назва", cName),
    h("label", { for: "cKind" }, "Тип", cKind),
    h("label", { for: "cSup" }, "Завсклад (для чату зміни)", cSup),
    h("label", { for: "cOnly", style: "flex-direction:row;align-items:center;gap:8px" }, cOnly, "Пишуть тільки адміністратори (Інформація)"),
    h("button", { class: "btn", type: "submit" }, "Створити"));
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const shift = cKind.value === "shift";
    if (shift && !cSup.value) return toast("Виберіть завсклада");
    const { data: chat, error } = await sb.from("chats").insert({
      name: cName.value.trim(), kind: cKind.value, supervisor_id: shift ? cSup.value : null,
      admins_only_post: cOnly.checked, sort: shift ? 0 : 10,
    }).select().single();
    if (error) return toast(error.message);
    const ids = new Set(workers.map((p) => p.id));
    if (shift) ids.add(cSup.value);
    if (ids.size) await sb.from("chat_members").insert([...ids].map((user_id) => ({ chat_id: chat.id, user_id })));
    toast("Чат створено");
    renderAdmin();
  });

  // Готові фрази
  const AUD = { supervisor: "для завскладів", worker: "для працівників", all: "для всіх" };
  const phraseCards = S.phrases.map((p) => h("div", { class: "card" },
    h("div", { style: "display:flex;gap:8px;align-items:flex-start" },
      h("div", { style: "flex:1" }, h("strong", {}, p.uk), h("div", { class: "lbl" }, AUD[p.audience])),
      h("button", { class: "btn light small", onclick: async () => {
        if (!confirm(`Видалити фразу «${p.uk}»?`)) return;
        await sb.from("phrases").delete().eq("id", p.id);
        renderAdmin();
      } }, "Видалити")),
    h("details", {}, h("summary", {}, "Переклади й перевірка"),
      (p.translations ?? []).map((x) => h("div", { style: "margin-top:6px" },
        part(`ph-${p.id}-${x.lang}`, LANG_NAMES[x.lang] ?? x.lang, x.text, x.lang),
        h("div", { class: "check" }, `Як зрозуміють: «${x.back}»`))))));

  const phText = h("textarea", { id: "phText", rows: 2, placeholder: "Наприклад: Перенесіть ящики на склад." });
  const phAud = h("select", { id: "phAud" }, Object.entries(AUD).map(([k, v]) => h("option", { value: k }, v)));
  const phPreview = h("div", { class: "preview", hidden: true });
  const phForm = h("form", { class: "card form" },
    h("strong", {}, "Нова фраза"),
    h("label", { for: "phText" }, "Текст українською", phText),
    h("label", { for: "phAud" }, "Для кого", phAud),
    phPreview,
    h("button", { class: "btn", type: "submit" }, "Перекласти й перевірити"));
  let phPending = null;
  phText.addEventListener("input", () => { phPending = null; phPreview.hidden = true; });
  phForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const uk = phText.value.trim();
    if (!uk) return;
    if (phPending) {
      const { error } = await sb.from("phrases").insert({ uk, audience: phAud.value, translations: phPending, sort: S.phrases.length });
      if (error) return toast(error.message);
      toast("Фразу збережено");
      return renderAdmin();
    }
    phPreview.hidden = false;
    phPreview.replaceChildren(h("div", { class: "lbl" }, "Перекладаю…"));
    try { phPending = await translatePhrase(uk); } catch { phPreview.hidden = true; return toast("Не вдалося перекласти"); }
    phPreview.replaceChildren(
      ...phPending.map((x) => h("div", {}, part(`np-${x.lang}`, LANG_NAMES[x.lang], x.text, x.lang),
        h("div", { class: "check" }, `Як зрозуміють: «${x.back}»`))),
      h("div", { class: "lbl" }, "Якщо все правильно — натисніть кнопку ще раз, щоб зберегти."));
    phForm.querySelector("button[type=submit]").textContent = "Зберегти фразу";
  });

  const seedBtn = h("button", { class: "btn light", type: "button", onclick: async () => {
    seedBtn.disabled = true;
    const have = new Set(S.phrases.map((p) => p.uk));
    const todo = DEFAULT_PHRASES.filter(([, uk]) => !have.has(uk));
    let i = 0;
    for (const [audience, uk] of todo) {
      seedBtn.textContent = `Перекладаю ${++i} з ${todo.length}…`;
      try {
        const translations = await translatePhrase(uk);
        await sb.from("phrases").insert({ uk, audience, translations, sort: S.phrases.length + i });
      } catch { toast(`Не вдалося: ${uk}`); }
    }
    renderAdmin();
  } }, "Додати стандартні фрази");

  app.replaceChildren(
    h("div", { class: "top" },
      h("button", { onclick: renderChats, "aria-label": "Назад" }, "←"),
      h("div", { class: "grow" }, h("h1", {}, "Керування"))),
    h("div", { class: "page" },
      h("h2", {}, "Люди"),
      h("div", { class: "card" }, h("table", {},
        h("thead", {}, h("tr", {}, h("th", {}, "Ім'я"), h("th", {}, "Мова й роль"), h("th", {}, ""))),
        h("tbody", {}, peopleRows))),
      createForm,
      h("h2", {}, "Чати й учасники"),
      chatForm,
      chatCards,
      h("h2", {}, "Готові фрази"),
      S.phrases.length < DEFAULT_PHRASES.length ? seedBtn : null,
      phForm,
      phraseCards));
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
