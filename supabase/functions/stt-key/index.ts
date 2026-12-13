// Тимчасовий ключ Soniox для голосового вводу (діє 60 секунд, один запис).
// Справжній ключ SONIOX_API_KEY лежить тільки в Supabase → Edge Functions → Secrets.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

function serviceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? ""; } catch { return ""; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  // тільки для тих, хто увійшов у програму
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false } });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json({ error: "not signed in" }, 401);

  const key = Deno.env.get("SONIOX_API_KEY");
  if (!key) return json({ error: "no_key" }, 503);

  const res = await fetch("https://api.soniox.com/v1/auth/temporary-api-key", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ usage_type: "transcribe_websocket", expires_in_seconds: 60 }),
  });
  if (!res.ok) {
    console.error("soniox", res.status, await res.text());
    return json({ error: "soniox error" }, 502);
  }
  const out = await res.json();
  return json({ api_key: out.api_key, expires_at: out.expires_at });
});
