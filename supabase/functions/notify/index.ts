// Сповіщення на телефон (web push).
// { action: "key" }                         → { publicKey }  (ключ для підписки)
// { action: "subscribe", subscription }     → зберегти підписку цього телефона
// { action: "send", message_id }            → розіслати сповіщення про повідомлення
//
// Хто отримує сповіщення:
//  - чат зміни: ті, хто зараз «зелений» (на зміні), і всі згадані в повідомленні;
//  - чат теми: усі учасники та адміністратори.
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

type Payload = { title: string; body: string; chat_id?: string; tag?: string; urgent?: boolean };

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

async function tick(db: SupabaseClient) {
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
    const ids = [...new Set([...(admins ?? []).map((a) => a.id), ...(chat?.supervisor_id ? [chat.supervisor_id] : [])])];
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
    const ids = [...new Set([...(admins ?? []).map((a) => a.id), ...(chat?.supervisor_id ? [chat.supervisor_id] : [])])]
      .filter((id) => id !== me.id);
    const sent = await pushTo(db, ids, () => ({
      title: TITLES[ev.kind] ?? "Go Chating",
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

  const recipients = new Set<string>(msg.mentions ?? []);
  if (chat?.kind === "shift") {
    const now = new Date().toISOString();
    const { data: green } = await db.from("shift_presence").select("user_id")
      .eq("chat_id", msg.chat_id).lte("starts_at", now).gt("ends_at", now);
    (green ?? []).forEach((g) => recipients.add(g.user_id));
  } else {
    memberIds.forEach((id) => recipients.add(id));
    const { data: admins } = await db.from("profiles").select("id").eq("role", "admin");
    (admins ?? []).forEach((a) => recipients.add(a.id));
  }
  recipients.delete(sender.id);
  if (recipients.size === 0) return json({ sent: 0 });

  const ids = [...recipients];
  const [{ data: subs }, { data: people }] = await Promise.all([
    db.from("push_subscriptions").select("*").in("user_id", ids),
    db.from("profiles").select("id, lang, display_name").in("id", ids),
  ]);
  const langOf = Object.fromEntries((people ?? []).map((p) => [p.id, p.lang]));
  const nameOf = Object.fromEntries((people ?? []).map((p) => [p.id, p.display_name]));

  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    const lang = langOf[s.user_id];
    const tr = (msg.translations ?? []).find((t: { lang: string }) => t.lang === lang);
    const text = msg.lang === lang ? msg.body : (tr?.text ?? msg.body);
    const mentioned = (msg.mentions ?? []).includes(s.user_id);
    const payload = JSON.stringify({
      title: `${mentioned ? "🔔 " : ""}${(langOf[s.user_id] === "uk" ? chat?.name : (chat?.name_en || chat?.name)) ?? "Go Chating"} · ${sender.display_name}`,
      body: mentioned ? `${nameOf[s.user_id] ?? ""}: ${text}` : text,
      chat_id: msg.chat_id,
      tag: msg.id,
    });
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 60 * 60 * 12, urgency: mentioned ? "high" : "normal" },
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
