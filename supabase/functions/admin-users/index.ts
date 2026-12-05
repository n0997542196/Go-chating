// Керування акаунтами (тільки для адміністратора).
// { action: "create", login, password, display_name, lang, role: "admin"|"supervisor"|"worker" }
// { action: "update", id, display_name?, lang?, role? }
// { action: "password", id, password }

import { createClient, SupabaseClient } from "jsr:@supabase/supabase-js@2";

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
  // Старі проєкти: SUPABASE_SERVICE_ROLE_KEY; нові: SUPABASE_SECRET_KEYS = {"default":"sb_secret_..."}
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
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    serviceKey(),
    { auth: { persistSession: false } },
  );
}

/** Повертає профіль того, хто викликає функцію, або null. */
async function callerProfile(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const admin = adminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile } = await admin
    .from("profiles").select("*").eq("id", data.user.id).single();
  return profile as { id: string; display_name: string; lang: string; role: string } | null;
}




const LOGIN_DOMAIN = "users.gochat.app"; // те саме, що в docs/config.js
const LANGS = ["uk", "ta", "ml", "en", "hi"];
const ROLES = ["admin", "supervisor", "worker"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const me = await callerProfile(req);
  if (!me || me.role !== "admin") return json({ error: "admins only" }, 403);

  const body = await req.json().catch(() => ({}));
  const db = adminClient();

  if (body.action === "create") {
    const login = String(body.login ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,30}$/.test(login)) return json({ error: "login: латиниця, цифри, 2–30 символів" }, 400);
    if (String(body.password ?? "").length < 6) return json({ error: "пароль: мінімум 6 символів" }, 400);
    if (!LANGS.includes(body.lang)) return json({ error: "bad lang" }, 400);

    const { data, error } = await db.auth.admin.createUser({
      email: `${login}@${LOGIN_DOMAIN}`,
      password: body.password,
      email_confirm: true,
    });
    if (error) return json({ error: error.message }, 400);

    const { error: pErr } = await db.from("profiles").insert({
      id: data.user.id,
      login,
      display_name: String(body.display_name ?? login).trim(),
      lang: body.lang,
      role: ROLES.includes(body.role) ? body.role : "worker",
    });
    if (pErr) {
      await db.auth.admin.deleteUser(data.user.id);
      return json({ error: pErr.message }, 400);
    }
    return json({ id: data.user.id });
  }

  // Тестові люди: створюються БЕЗ пароля (пароль адміністратор задає сам кнопкою)
  if (body.action === "create_test") {
    const login = String(body.login ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,30}$/.test(login)) return json({ error: "bad login" }, 400);
    if (!LANGS.includes(body.lang)) return json({ error: "bad lang" }, 400);
    const { data, error } = await db.auth.admin.createUser({ email: `${login}@${LOGIN_DOMAIN}`, email_confirm: true });
    if (error) return json({ error: error.message }, 400);
    const { error: pErr } = await db.from("profiles").insert({
      id: data.user.id, login, display_name: String(body.display_name ?? login).trim(),
      lang: body.lang, role: ROLES.includes(body.role) ? body.role : "worker", is_test: true,
    });
    if (pErr) {
      await db.auth.admin.deleteUser(data.user.id);
      return json({ error: pErr.message }, 400);
    }
    return json({ id: data.user.id });
  }

  // Однаковий пароль усім тестовим людям (вводить адміністратор)
  if (body.action === "test_password") {
    if (String(body.password ?? "").length < 6) return json({ error: "пароль: мінімум 6 символів" }, 400);
    const { data: tests } = await db.from("profiles").select("id").eq("is_test", true);
    for (const t of tests ?? []) await db.auth.admin.updateUserById(t.id, { password: body.password });
    return json({ ok: true, count: (tests ?? []).length });
  }

  // Видалити всіх тестових людей разом з їхніми повідомленнями
  if (body.action === "delete_tests") {
    const { data: tests } = await db.from("profiles").select("id").eq("is_test", true);
    const ids = (tests ?? []).map((t) => t.id);
    if (ids.length) {
      await db.from("messages").delete().in("sender_id", ids);
      await db.from("chats").delete().in("supervisor_id", ids);
    }
    for (const id of ids) await db.auth.admin.deleteUser(id);
    return json({ ok: true, count: ids.length });
  }

  if (body.action === "update") {
    const patch: Record<string, string> = {};
    if (body.display_name) patch.display_name = String(body.display_name).trim();
    if (LANGS.includes(body.lang)) patch.lang = body.lang;
    if (ROLES.includes(body.role)) patch.role = body.role;
    if (typeof body.is_test === "boolean") patch.is_test = body.is_test;
    const { error } = await db.from("profiles").update(patch).eq("id", body.id);
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  if (body.action === "password") {
    if (String(body.password ?? "").length < 6) return json({ error: "пароль: мінімум 6 символів" }, 400);
    const { error } = await db.auth.admin.updateUserById(body.id, { password: body.password });
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  return json({ error: "unknown action" }, 400);
});
