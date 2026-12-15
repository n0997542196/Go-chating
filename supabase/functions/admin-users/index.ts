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
const ROLES = ["admin", "supervisor", "worker", "guest"];

// Які розділи потрібні кожній ролі (адміністратори бачать усе й так)
const AUDIENCES: Record<string, string[]> = {
  worker: ["all", "worker", "common", "guest"], // працівники — і в окремих чатах з водієм / рекрутером
  supervisor: ["all", "supervisor"],
  guest: [], // гість (водій, рекрутер) не бачить спільного чату — у нього свій окремий чат з працівниками
  admin: [],
};

const latin = (s: string) => s.replace(/[а-яіїєґ']/gi, (ch) => {
  const m: Record<string, string> = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ь: "", ю: "yu", я: "ya", "'": "" };
  const r = m[ch.toLowerCase()] ?? ch;
  return ch === ch.toUpperCase() && r ? r[0].toUpperCase() + r.slice(1) : r;
});

/** Додати нову людину в потрібні розділи; завскладу — створити її чат зміни */
async function placeInChats(db: SupabaseClient, id: string, role: string, name: string) {
  const auds = AUDIENCES[role] ?? [];
  if (auds.length) {
    const { data: chats } = await db.from("chats").select("id, audience, kind").in("audience", auds);
    const rows = (chats ?? []).filter((c) => c.kind !== "shift").map((c) => ({ chat_id: c.id, user_id: id }));
    if (role === "guest") {
      // гостям — ще й «Як користуватися» (загальна інструкція)
      const { data: howto } = await db.from("chats").select("id").eq("kind", "info").eq("sort", 1);
      for (const c of howto ?? []) rows.push({ chat_id: c.id, user_id: id });
    }
    if (rows.length) await db.from("chat_members").upsert(rows, { onConflict: "chat_id,user_id", ignoreDuplicates: true });
  }
  if (role === "guest") {
    // окремий чат гостя з усіма працівниками; адміністрація бачить його й так
    const { data: chat } = await db.from("chats").insert({
      name: `Чат з ${name}`, name_en: `Chat with ${latin(name)}`, kind: "topic", sort: 30, audience: "guest", guest_id: id,
    }).select().single();
    if (chat) {
      const { data: workers } = await db.from("profiles").select("id").eq("role", "worker");
      const rows = [id, ...(workers ?? []).map((w) => w.id)].map((u) => ({ chat_id: chat.id, user_id: u }));
      await db.from("chat_members").upsert(rows, { onConflict: "chat_id,user_id", ignoreDuplicates: true });
    }
  }
  if (role === "worker") {
    // працівник — учасник усіх чатів змін
    const { data: shifts } = await db.from("chats").select("id").eq("kind", "shift");
    const rows = (shifts ?? []).map((c) => ({ chat_id: c.id, user_id: id }));
    if (rows.length) await db.from("chat_members").upsert(rows, { onConflict: "chat_id,user_id", ignoreDuplicates: true });
  }
  if (role === "supervisor") {
    const { data: chat } = await db.from("chats").insert({
      name: `Завсклад ${name}`, name_en: `Supervisor ${latin(name)}`, kind: "shift", supervisor_id: id, sort: 50, audience: "all",
    }).select().single();
    if (chat) {
      const { data: workers } = await db.from("profiles").select("id").eq("role", "worker");
      const rows = [id, ...(workers ?? []).map((w) => w.id)].map((u) => ({ chat_id: chat.id, user_id: u }));
      await db.from("chat_members").upsert(rows, { onConflict: "chat_id,user_id", ignoreDuplicates: true });
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const me = await callerProfile(req);
  if (!me || me.role !== "admin") return json({ error: "admins only" }, 403);

  const body = await req.json().catch(() => ({}));
  // пробіли на початку й у кінці пароля прибираємо (клавіатура телефона часто їх додає)
  if (typeof body.password === "string") body.password = body.password.trim().toLowerCase(); // регістр не важливий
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
    await placeInChats(db, data.user.id, ROLES.includes(body.role) ? body.role : "worker", String(body.display_name ?? login).trim());
    return json({ id: data.user.id });
  }

  // Нова людина БЕЗ пароля: пароль адміністратор задасть сам (одним разом для всіх нових)
  if (body.action === "create_nopass") {
    const login = String(body.login ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,30}$/.test(login)) return json({ error: "login: латиниця, цифри, 2–30 символів" }, 400);
    if (!LANGS.includes(body.lang)) return json({ error: "bad lang" }, 400);
    const role = ROLES.includes(body.role) ? body.role : "worker";
    const name = String(body.display_name ?? login).trim();
    const { data, error } = await db.auth.admin.createUser({ email: `${login}@${LOGIN_DOMAIN}`, email_confirm: true });
    if (error) return json({ error: error.message }, 400);
    const { error: pErr } = await db.from("profiles").insert({
      id: data.user.id, login, display_name: name, lang: body.lang, role, needs_password: true,
      name_uk: body.name_uk ?? null, name_en: body.name_en ?? null,
    });
    if (pErr) {
      await db.auth.admin.deleteUser(data.user.id);
      return json({ error: pErr.message }, 400);
    }
    await placeInChats(db, data.user.id, role, name);
    return json({ id: data.user.id });
  }

  // Однаковий пароль усім новим людям без пароля (крім адміністраторів; вводить адміністратор)
  if (body.action === "password_new") {
    if (String(body.password ?? "").length < 6) return json({ error: "пароль: мінімум 6 символів" }, 400);
    let q = db.from("profiles").select("id").eq("needs_password", true).neq("role", "admin");
    if (Array.isArray(body.ids) && body.ids.length) q = q.in("id", body.ids);
    const { data: list } = await q;
    for (const p of list ?? []) {
      await db.auth.admin.updateUserById(p.id, { password: body.password });
      await db.from("profiles").update({ needs_password: false }).eq("id", p.id);
    }
    return json({ ok: true, count: (list ?? []).length });
  }

  // Хто вже заходив і в кого увімкнені сповіщення (для Керування)
  if (body.action === "status") {
    const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
    const { data: subs } = await db.from("push_subscriptions").select("user_id");
    const withPush = new Set((subs ?? []).map((x) => x.user_id));
    return json((users?.users ?? []).map((u) => ({ id: u.id, last_sign_in_at: u.last_sign_in_at ?? null, push: withPush.has(u.id) })));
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
    // тестовий працівник чи завсклад — у ті самі розділи, що й справжній
    const role = ROLES.includes(body.role) ? body.role : "worker";
    if (role !== "guest") await placeInChats(db, data.user.id, role, String(body.display_name ?? login).trim());
    return json({ id: data.user.id });
  }

  // Змінити логін для входу (пароль той самий)
  if (body.action === "set_login") {
    const login = String(body.login ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,30}$/.test(login)) return json({ error: "login: латиниця, цифри, 2–30 символів" }, 400);
    const { data: taken } = await db.from("profiles").select("id").eq("login", login).maybeSingle();
    if (taken && taken.id !== body.id) return json({ error: "такий логін уже є" }, 400);
    const { error } = await db.auth.admin.updateUserById(body.id, { email: `${login}@${LOGIN_DOMAIN}`, email_confirm: true });
    if (error) return json({ error: error.message }, 400);
    await db.from("profiles").update({ login }).eq("id", body.id);
    return json({ ok: true });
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
    if (!error) await db.from("profiles").update({ needs_password: false }).eq("id", body.id);
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  return json({ error: "unknown action" }, 400);
});
