// Сповіщення на телефон (web push).
// { action: "key" }                         → { publicKey }  (ключ для підписки)
// { action: "subscribe", subscription }     → зберегти підписку цього телефона
// { action: "send", message_id }            → розіслати сповіщення про повідомлення
//
// Хто отримує сповіщення про повідомлення:
//  - чат зміни: ті, хто зараз 🟢 на зміні, і завсклад цього чату — лише в день своєї зміни (за графіком);
//  - спільний чат: адміністрація; працівники — коли пише адміністрація чи завсклад;
//  - «Питання і відповіді»: адміністрація, коли питає працівник; працівники — коли відповідає адміністрація;
//  - окремий чат водія / рекрутера: працівники, коли пише водій / рекрутер чи адміністрація;
//  - інші розділи: працівники-учасники, коли пише адміністрація чи завсклад;
//  - згадка на ім'я (@) — завжди (крім гостей). Гості (водій тощо) сповіщень не отримують.
// Особисті налаштування (user_state.prefs): режим, тихі години, пауза, вимкнені чати, без звуку.
// Якщо людина зараз у програмі (будь-який пристрій) — на телефон не надсилаємо.
// Одне сповіщення на чат: нові повідомлення оновлюють його тихо («5 нових»).
// Відправник сповіщення не отримує.
//
// { action: "tick" } — щохвилини (pg_cron): нагадування про кінець перерви працівнику
// і тривога адміністраторам та завскладу, якщо через 10 хв після кінця перерви
// працівник не натиснув «Я на робочому місці». Повторно не надсилає.

import { createClient, SupabaseClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function serviceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return keys.default ?? Object.values(keys)[0] as string;
  } catch {
    return "";
  }
}

function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false } });
}

async function callerProfile(db: SupabaseClient, req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile } = await db.from("profiles").select("*").eq("id", data.user.id).single();
  return profile as { id: string; display_name: string; lang: string; role: string } | null;
}

/** Ключі VAPID створюються один раз і зберігаються в app_secrets. */
async function vapidKeys(db: SupabaseClient): Promise<{ publicKey: string; privateKey: string }> {
  const { data } = await db.from("app_secrets").select("value").eq("key", "vapid").maybeSingle();
  if (data?.value) return JSON.parse(data.value);
  const keys = webpush.generateVAPIDKeys();
  const { error } = await db.from("app_secrets").insert({ key: "vapid", value: JSON.stringify(keys) });
  if (error) {
    // хтось щойно створив ключі паралельно — беремо їхні
    const { data: again } = await db.from("app_secrets").select("value").eq("key", "vapid").single();
    return JSON.parse(again!.value);
  }
  return keys;
}

type Payload = { title: string; body: string; chat_id?: string; tag?: string; urgent?: boolean; silent?: boolean; renotify?: boolean };

/** Надіслати сповіщення людям; текст може залежати від мови отримувача. */
async function pushTo(db: SupabaseClient, ids: string[], make: (lang: string) => Payload) {
  if (!ids.length) return 0;
  const [{ data: subs }, { data: people }] = await Promise.all([
    db.from("push_subscriptions").select("*").in("user_id", ids),
    db.from("profiles").select("id, lang").in("id", ids),
  ]);
  const langOf = Object.fromEntries((people ?? []).map((p) => [p.id, p.lang]));
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    const p = make(langOf[s.user_id] ?? "en");
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(p),
        { TTL: 60 * 60 * 12, urgency: p.urgent ? "high" : "normal" },
      );
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error("push failed", code, (e as Error).message);
    }
  }));
  return sent;
}


// ---------- хто й коли може отримувати ----------
type Prefs = {
  mode?: "all" | "important" | "off";
  quiet?: { on?: boolean; from?: string; to?: string };
  pause_until?: string;
  muted?: string[];
  silent?: boolean;
};
type Person = { id: string; role: string; lang: string; display_name: string; login?: string };

const SHIFT_START = 9; // доба завсклада 9:00–9:00 (Київ)
const kyivParts = (d: Date) => {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const o = Object.fromEntries(f.formatToParts(d).map((p) => [p.type, p.value]));
  return { day: `${o.year}-${o.month}-${o.day}`, mins: Number(o.hour) * 60 + Number(o.minute) };
};
const shiftDay = (d = new Date()) => kyivParts(new Date(d.getTime() - SHIFT_START * 3600e3)).day;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

async function loadPeople(db: SupabaseClient) {
  const [{ data: people }, { data: states }, { data: sets }] = await Promise.all([
    db.from("profiles").select("id, role, lang, display_name, login"),
    db.from("user_state").select("user_id, prefs, active_at"),
    db.from("app_settings").select("key, value").in("key", ["sup_roster", "sup_subs"]),
  ]);
  const byId: Record<string, Person> = Object.fromEntries((people ?? []).map((p) => [p.id, p as Person]));
  const prefs: Record<string, Prefs> = {};
  const active: Record<string, number> = {};
  for (const st of states ?? []) {
    prefs[st.user_id] = (st.prefs ?? {}) as Prefs;
    if (st.active_at) active[st.user_id] = Date.parse(st.active_at);
  }
  const js = (k: string) => { try { return JSON.parse((sets ?? []).find((x) => x.key === k)?.value ?? "null"); } catch { return null; } };
  const roster = js("sup_roster") ?? { start: "2026-12-14", order: ["oksana", "lida", "lyuda"] };
  const subs = js("sup_subs") ?? {};
  const day = shiftDay();
  const n = roster.order.length || 1;
  const planned = (people ?? []).find((p) => p.login === roster.order[((daysBetween(roster.start, day) % n) + n) % n]);
  const dutyId: string | null = subs?.[day]?.sub ?? planned?.id ?? null;
  return { byId, prefs, active, dutyId };
}
type Ctx = Awaited<ReturnType<typeof loadPeople>>;

/** Тихі години або пауза зараз? */
function resting(p: Prefs) {
  if (p.pause_until && Date.parse(p.pause_until) > Date.now()) return true;
  if (!p.quiet?.on || !p.quiet.from || !p.quiet.to) return false;
  const toMin = (x: string) => { const [h, m] = x.split(":").map(Number); return h * 60 + (m || 0); };
  const now = kyivParts(new Date()).mins, a = toMin(p.quiet.from), b = toMin(p.quiet.to);
  return a <= b ? now >= a && now < b : now >= a || now < b; // через північ
}

/** Чи надсилати цій людині: kind — "msg" (звичайне), "mention" (згадка), "alarm" (тривога зміни) */
function wants(ctx: Ctx, uid: string, kind: "msg" | "mention" | "alarm", chatId?: string, onDuty = false) {
  const person = ctx.byId[uid];
  if (!person || person.role === "guest") return false;
  const p = ctx.prefs[uid] ?? {};
  if (kind === "alarm" && onDuty) return true; // завсклад на зміні отримує тривоги завжди
  if (p.mode === "off") return false;
  if (p.mode === "important" && kind === "msg") return false;
  if (kind === "msg" && chatId && (p.muted ?? []).includes(chatId)) return false;
  if (resting(p)) return false;
  if (kind !== "alarm" && (ctx.active[uid] ?? 0) > Date.now() - 90 * 1000) return false; // зараз у програмі
  return true;
}

/** Раз на добу (о 3:00): фото, старші за 60 днів і не позначені 📌, видаляємо зі сховища */
async function cleanupPhotos(db: SupabaseClient) {
  const { mins } = kyivParts(new Date());
  if (mins !== 3 * 60) return 0;
  const before = new Date(Date.now() - 60 * 864e5).toISOString();
  const { data: old } = await db.from("messages").select("id, photo").not("photo", "is", null).lt("created_at", before).limit(500);
  const rows = (old ?? []).filter((m) => m.photo?.path && !m.photo.pinned && !m.photo.expired);
  if (!rows.length) return 0;
  await db.storage.from("chat-photos").remove(rows.map((m) => m.photo.path));
  for (const m of rows) await db.from("messages").update({ photo: { expired: true } }).eq("id", m.id);
  return rows.length;
}

async function tick(db: SupabaseClient) {
  await cleanupPhotos(db).catch((e) => console.error("cleanup", e));
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const graceIso = new Date(now - 10 * 60 * 1000).toISOString();

  // 1) кінець перерви — нагадати працівнику
  const { data: due } = await db.from("breaks").select("*")
    .eq("status", "on_break").eq("reminded", false).lte("planned_end", nowIso);
  for (const b of due ?? []) {
    await db.from("breaks").update({ reminded: true }).eq("id", b.id);
    await pushTo(db, [b.user_id], (lang) => lang === "uk"
      ? { title: "☕ Перерва закінчилась", body: "Поверніться на робоче місце й натисніть «Я на робочому місці».", chat_id: b.chat_id, tag: `brk-${b.id}`, urgent: true }
      : { title: "☕ Break is over", body: "Go back to work and press “I am at my workplace”.", chat_id: b.chat_id, tag: `brk-${b.id}`, urgent: true });
  }

  // 2) +10 хв і досі не на місці — тривога адміністраторам і завскладу
  const { data: late } = await db.from("breaks").select("*")
    .eq("status", "on_break").eq("alerted", false).lte("planned_end", graceIso);
  let alerts = 0;
  for (const b of late ?? []) {
    await db.from("breaks").update({ alerted: true }).eq("id", b.id);
    const [{ data: chat }, { data: worker }, { data: admins }] = await Promise.all([
      db.from("chats").select("name, supervisor_id").eq("id", b.chat_id).single(),
      db.from("profiles").select("display_name").eq("id", b.user_id).single(),
      db.from("profiles").select("id").eq("role", "admin"),
    ]);
    const ctx = await loadPeople(db);
    const ids = [...new Set([...(admins ?? []).map((a) => a.id), ...(chat?.supervisor_id ? [chat.supervisor_id] : [])])]
      .filter((id) => wants(ctx, id, "alarm", b.chat_id, id === ctx.dutyId));
    const mins = Math.round((now - Date.parse(b.planned_end)) / 60000);
    alerts += await pushTo(db, ids, () => ({
      title: "⚠️ Не повернувся з перерви",
      body: `${worker?.display_name ?? "?"} — +${mins} хв · ${chat?.name ?? ""}`,
      chat_id: b.chat_id, tag: `late-${b.id}`, urgent: true,
    }));
  }
  return { reminded: (due ?? []).length, late: (late ?? []).length, alerts };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const db = adminClient();
  const body = await req.json().catch(() => ({}));
  const keys = await vapidKeys(db);
  webpush.setVapidDetails("mailto:admin@users.gochat.app", keys.publicKey, keys.privateKey);

  // Перевірка за розкладом: нічого не змінює, крім позначок «нагадано/тривогу надіслано»
  if (body.action === "tick") return json(await tick(db));

  const me = await callerProfile(db, req);
  if (!me) return json({ error: "not signed in" }, 401);

  if (body.action === "key") return json({ publicKey: keys.publicKey });

  if (body.action === "subscribe") {
    const s = body.subscription;
    if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth) return json({ error: "bad subscription" }, 400);
    const { error } = await db.from("push_subscriptions").upsert({
      endpoint: s.endpoint, user_id: me.id, p256dh: s.keys.p256dh, auth: s.keys.auth,
    });
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  // Подія зміни (відпустили додому, не повернувся, просить піти) — сповістити адміністраторів і завсклада
  if (body.action === "event") {
    const { data: ev } = await db.from("shift_events").select("*").eq("id", body.event_id).single();
    if (!ev) return json({ error: "event not found" }, 404);
    const [{ data: chat }, { data: worker }, { data: admins }] = await Promise.all([
      db.from("chats").select("name, supervisor_id").eq("id", ev.chat_id).single(),
      db.from("profiles").select("display_name").eq("id", ev.user_id).single(),
      db.from("profiles").select("id").eq("role", "admin"),
    ]);
    const allowed = me.role === "admin" || chat?.supervisor_id === me.id || ev.user_id === me.id;
    if (!allowed) return json({ error: "forbidden" }, 403);
    const TITLES: Record<string, string> = {
      leave_request: "🏠 Просить піти раніше", early_leave: "🏠 Відпущено додому",
      not_returned: "⚠️ Не повернувся з перерви", complaint: "⚠️ Скарга завсклада",
    };
    const ctx = await loadPeople(db);
    const ids = [...new Set([...(admins ?? []).map((a) => a.id), ...(chat?.supervisor_id ? [chat.supervisor_id] : [])])]
      .filter((id) => id !== me.id && wants(ctx, id, "alarm", ev.chat_id, id === ctx.dutyId));
    const sent = await pushTo(db, ids, () => ({
      title: TITLES[ev.kind] ?? "GoChat",
      body: `${worker?.display_name ?? "?"}${ev.reason ? `: ${ev.reason}` : ""} · ${chat?.name ?? ""}`,
      chat_id: ev.chat_id, tag: `ev-${ev.id}`, urgent: true,
    }));
    return json({ sent });
  }

  if (body.action !== "send") return json({ error: "unknown action" }, 400);

  const { data: msg } = await db.from("messages").select("*").eq("id", body.message_id).single();
  if (!msg) return json({ error: "message not found" }, 404);
  let sender = me;
  if (msg.sender_id !== me.id) {
    // адміністратор у режимі «перегляд як» тестової людини
    const { data: s } = await db.from("profiles").select("*").eq("id", msg.sender_id).single();
    if (me.role !== "admin" || !s?.is_test) return json({ error: "message not found" }, 404);
    sender = s;
  }

  const { data: chat } = await db.from("chats").select("*").eq("id", msg.chat_id).single();
  const { data: members } = await db.from("chat_members").select("user_id").eq("chat_id", msg.chat_id);
  const memberIds = (members ?? []).map((m) => m.user_id as string);
  const ctx = await loadPeople(db);
  const roleOf = (id: string) => ctx.byId[id]?.role;
  const staffSender = sender.role === "admin" || sender.role === "supervisor";
  const admins = Object.values(ctx.byId).filter((p) => p.role === "admin").map((p) => p.id);

  const base = new Set<string>();
  // «Обов'язкові» для адміністрації: працівник пише в спільний чат, «Здоров'я», «Поломки», «Скарги» та інші теми —
  // приходять навіть у режимі «Тільки важливі» і в чатах з 🔕 (тихі години й пауза — як вибрала людина)
  const important = new Set<string>();
  const workerSender = sender.role === "worker";
  if (chat?.kind === "shift") {
    const now = new Date().toISOString();
    const { data: green } = await db.from("shift_presence").select("user_id")
      .eq("chat_id", msg.chat_id).lte("starts_at", now).gt("ends_at", now);
    (green ?? []).forEach((g) => base.add(g.user_id));
    if (chat.supervisor_id && chat.supervisor_id === ctx.dutyId) base.add(chat.supervisor_id);
  } else if (chat?.audience === "common") {
    admins.forEach((id) => base.add(id));
    if (workerSender) admins.forEach((id) => important.add(id));
    if (staffSender) memberIds.filter((id) => roleOf(id) === "worker").forEach((id) => base.add(id));
  } else if (chat?.audience === "guest") {
    // окремий чат водія / рекрутера: пише гість чи адміністрація — сповіщення працівникам; гостю й адміністрації — ні
    if (sender.role !== "worker") memberIds.filter((id) => roleOf(id) === "worker").forEach((id) => base.add(id));
  } else if (chat?.kind === "ask") {
    if (sender.role === "worker") admins.forEach((id) => base.add(id));
    if (staffSender) memberIds.filter((id) => roleOf(id) === "worker").forEach((id) => base.add(id));
  } else if (staffSender) {
    memberIds.filter((id) => roleOf(id) === "worker").forEach((id) => base.add(id));
  } else if (workerSender) {
    // тема (Здоров'я, Поломки, Скарги…): пише працівник — адміністрації
    admins.forEach((id) => { base.add(id); important.add(id); });
  }
  const mentioned = new Set<string>((msg.mentions ?? []) as string[]);

  const ids = [...new Set([...base, ...mentioned])].filter((id) => id !== sender.id)
    .filter((id) => wants(ctx, id, mentioned.has(id) || important.has(id) ? "mention" : "msg", msg.chat_id));
  if (ids.length === 0) return json({ sent: 0 });

  // Скільки непрочитаних у цьому чаті в кожного (за добу) — для «N нових»
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: recent } = await db.from("messages").select("id, sender_id")
    .eq("chat_id", msg.chat_id).gte("created_at", since);
  const recentIds = (recent ?? []).map((r) => r.id);
  const { data: reads } = recentIds.length
    ? await db.from("message_reads").select("message_id, user_id").in("message_id", recentIds).in("user_id", ids)
    : { data: [] };
  const readSet = new Set((reads ?? []).map((r) => `${r.user_id}:${r.message_id}`));
  const unread = (uid: string) => Math.max(1, (recent ?? []).filter((r) => r.sender_id !== uid && !readSet.has(`${uid}:${r.id}`)).length);

  const NEW: Record<string, (n: number) => string> = {
    uk: (n) => `${n} нових`, ta: (n) => `${n} புதுசு`, ml: (n) => `${n} പുതിയത്`, en: (n) => `${n} new`, hi: (n) => `${n} नए`,
  };
  const { data: subs } = await db.from("push_subscriptions").select("*").in("user_id", ids);
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    const person = ctx.byId[s.user_id];
    const lang = person?.lang ?? "en";
    const tr = (msg.translations ?? []).find((t: { lang: string }) => t.lang === lang);
    const text = (msg.lang === lang ? msg.body : (tr?.text ?? msg.body)) || "📷";
    const short = text.length > 160 ? `${text.slice(0, 157)}…` : text;
    const chatName = (lang === "uk" ? chat?.name : (chat?.name_en || chat?.name)) ?? "GoChat";
    const isMention = mentioned.has(s.user_id);
    const n = unread(s.user_id);
    const payload: Payload = isMention
      ? { title: `🔔 ${chatName} · ${sender.display_name}`, body: `${person?.display_name ?? ""}: ${short}`,
          chat_id: msg.chat_id, tag: `mention-${msg.id}`, urgent: true }
      : { title: n > 1 ? `${chatName} · ${(NEW[lang] ?? NEW.en)(n)}` : chatName,
          body: `${sender.display_name}: ${short}`,
          chat_id: msg.chat_id, tag: `chat-${msg.chat_id}`, renotify: important.has(s.user_id),
          urgent: important.has(s.user_id), silent: !important.has(s.user_id) && !!ctx.prefs[s.user_id]?.silent };
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 * 12, urgency: isMention || important.has(s.user_id) ? "high" : "normal" },
      );
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error("push failed", code, (e as Error).message);
    }
  }));

  return json({ sent });
});
