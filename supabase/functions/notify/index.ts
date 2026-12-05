// Сповіщення на телефон (web push).
// { action: "key" }                         → { publicKey }  (ключ для підписки)
// { action: "subscribe", subscription }     → зберегти підписку цього телефона
// { action: "send", message_id }            → розіслати сповіщення про повідомлення
//
// Хто отримує сповіщення:
//  - чат зміни: ті, хто зараз «зелений» (на зміні), і всі згадані в повідомленні;
//  - чат теми: усі учасники та адміністратори.
// Відправник сповіщення не отримує.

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const db = adminClient();
  const me = await callerProfile(db, req);
  if (!me) return json({ error: "not signed in" }, 401);

  const body = await req.json().catch(() => ({}));
  const keys = await vapidKeys(db);

  if (body.action === "key") return json({ publicKey: keys.publicKey });

  if (body.action === "subscribe") {
    const s = body.subscription;
    if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth) return json({ error: "bad subscription" }, 400);
    const { error } = await db.from("push_subscriptions").upsert({
      endpoint: s.endpoint, user_id: me.id, p256dh: s.keys.p256dh, auth: s.keys.auth,
    });
    return error ? json({ error: error.message }, 400) : json({ ok: true });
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

  webpush.setVapidDetails("mailto:admin@users.gochat.app", keys.publicKey, keys.privateKey);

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
