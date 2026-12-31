// Переклад повідомлення на кілька мов + зворотний переклад для перевірки.
// Вхід:  { text: string, source: "uk"|"ta"|..., targets: string[] }
// Вихід: { source: string, text: string, translations: [{ lang, text, back }] }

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

// Словник заводу. Додавайте сюди слова, які мають перекладатися завжди однаково.
// Після змін — заново розгорнути функцію translate.

const NAMES = [
  "Suma (Ukrainian: Сума)",
  "Divya",
  "Aswin (Ukrainian: Ашвін)",
  "Rejaneesh (Ukrainian: Реджаніш)",
  "Akshay",
  "Manoj",
  "Chethan",
  "Natasha (Ukrainian: Наташа)",
  "Olya (Ukrainian: Оля) — accountant, \"Madam Olya\"",
  "Inna (Ukrainian: Інна) — director",
  "Lyuda (Ukrainian: Люда) — supervisor",
  "Lida (Ukrainian: Ліда) — supervisor",
  "Oksana (Ukrainian: Оксана) — supervisor",
  "Myroslava (Ukrainian: Мирослава) — supervisor",
  "Oleksandr (Ukrainian: Олександр) — recruiter",
  "Naveenkumar — always in Latin letters, in every language",
  "Elavarasan — always in Latin letters, in every language (his surname is Narayanan — he is called Elavarasan)",
  "Jawed — always in Latin letters, in every language (from Bihar, speaks Hindi; full name Md Jawed Alam)",
];

// Імена працівників завжди латиницею в усіх мовах: перед перекладом замінюємо їх мітками ⟦1⟧…,
// після — повертаємо латиницю (щоб «Elavarasan» не став «இளவரசன்», а «Naveenkumar» — «Навінкумаром»).
const LATIN_NAMES: [string, RegExp][] = [
  ["Naveenkumar", /Naveen\s?kumar|Навінкумар\p{L}*|நவீன்\s?குமார்|नवीन\s?कुमार/giu],
  ["Elavarasan", /Elavarasan|Елаварасан\p{L}*|இளவரசன்|इलावरसन/giu],
  ["Jawed", /\bJawed\b|Джавед\p{L}*|जावेद|ஜாவேத்/giu],
  ["Narayanan", /Narayanan|Нараянан\p{L}*|நாராயணன்/giu],
];
function protectNames(text: string) {
  const used: string[] = [];
  let out = text;
  LATIN_NAMES.forEach(([name, re]) => {
    out = out.replace(re, () => { if (!used.includes(name)) used.push(name); return `⟦${used.indexOf(name) + 1}⟧`; });
  });
  const restore = (s: string) => used.reduce((acc, name, i) => acc.replaceAll(`⟦${i + 1}⟧`, name), s ?? "");
  return { text: out, restore, used: used.length > 0 };
}

const GLOSSARY = [
  "завсклад / майстер / супервайзер → always the English loanword \"supervisor\" (never \"warehouse\")",
  "In Tamil text write staff names in Latin letters exactly as listed (e.g. \"supervisor Lyuda\", \"Madam Olya\"), never translated",
  "розрахунковий лист / розрахунковий листок → \"pay slip (salary)\"; in Tamil \"Pay slip (சம்பளம்)\"",
  "склад (storage room at the factory) → storage room / godown, NEVER \"warehouse\"",
  "зміна → shift",
  "завод → factory",
  "гуртожиток → hostel",
  "світло / електрика → \"current\" (Indian English)",
  "сметана → \"sour cream\" (in Tamil write it as \"sour cream\" in English letters)",
  "сир (on the factory) → \"cheese\"",
];




const LANGS: Record<string, string> = {
  uk: "Ukrainian (plain, everyday)",
  ta: "SPOKEN colloquial Tamil as used in everyday conversation in Tamil Nadu, written in Tamil script. " +
    "Use the forms people actually say (e.g. போறேன், வரேன், சாப்பிட), not literary/bookish Tamil. " +
    "Keep common English loanwords Tamil speakers use (machine, shift, supervisor, current, room).",
  ml: "spoken everyday Malayalam as used in Kerala, written in Malayalam script, " +
    "keeping common English loanwords people use (machine, shift, supervisor, current).",
  en: "very simple English, A1–A2 level, Indian English words (e.g. \"current\" not \"electricity\")",
  hi: "simple spoken Hindi in Devanagari script",
};

const SYSTEM = `You are the translator inside a work chat at a Ukrainian dairy factory.
Workers from India talk with Ukrainian managers. Translations must be faithful and natural.

Rules:
- Translate the meaning exactly. Never add, explain, soften or drop content.
- Keep it short and simple, like a chat message.
- If the input is Tamil or Malayalam typed in Latin letters (e.g. "naan saapida poren"), understand it as that language.
- If the input has obvious voice-typing mistakes, translate what the person clearly meant.
  If a part is garbled and you cannot tell what was meant, do NOT invent: translate the rest and put the unclear part
  in square brackets with a question mark, e.g. «[90?]». Never add your own guesses like "ні, дядьку".
- Tamil polite address to the (female) manager: மேம், மேடம், மேடம், and «மா» stuck to a word (ஓகேமா = "OK, ma'am",
  சரிமா = "yes, ma'am") → Ukrainian «мадам». It is NOT a question and NOT "mother". «மாமா» or «அம்மா» said to the manager
  in a work chat is a voice-recognition slip for «மேம்» → «мадам», never «мамо» / «дядьку».
- Spoken Tamil is full of English words written in Tamil letters, and voice recognition often spells them oddly:
  சார்ஜ் / ஜார்ஜ் = "charge" (phone charging, NOT the name George), எம்டி = "empty", ஹாட் / ஃபுட் தண்ணி = "hot water",
  ஷிப்ட் = shift, ஃபேஸ் = face (face scan), டேப்லெட் = tablet (pills), பாக்ஸ் = box, ரூம் = room, பார்டர் = border.
  Read such words as the English word they sound like, and translate that.
- Places the workers talk about: Hoshcha (Гоща, the town), Rivne (Рівне), Moldova (Молдова, often heard as «மால்டோவா» /
  «மால் ரோல்»), Chisinau (Кишинів), Kerala, Tamil Nadu, Bihar, India.
- Workers say «மேம்» / «madam» in almost every sentence. Translate it as «мадам» once (where it first appears);
  do not repeat «мадам» in every sentence of the same message.
- A message can mix languages: a Ukrainian supervisor sometimes speaks into the worker's phone, so Ukrainian words may
  appear inside Tamil text (or be heard as nonsense English/Tamil). Translate every part you can understand into the
  target language; mark only truly garbled parts with «[…?]».
- Workers often speak to each other next to the phone («நீ போ», «வா», «வாங்கிட்டு வந்துரு»): keep who speaks to whom
  as in the original; do not turn it into an order to the manager.
- If the message asks the reader something and waits for an answer (a question, or a request to tell / write / answer,
  e.g. «Напишіть, хто захворів», «Зрозуміло?»), start the translation with a question marker:
  Tamil "கேள்வி: ", Ukrainian "Питання: ", Malayalam "ചോദ്യം: ", English "Question: ", Hindi "सवाल: ".
  Never add the marker to statements, greetings, thanks or short replies like "Ok", "OK ma'am". Add it only when you are
  sure the person really asks something; when unsure, leave it out. Do not add it to "back".
- Names are always spelled exactly: ${NAMES.join(", ")}.
- Glossary: ${GLOSSARY.join("; ")}.
- For each target also give "back": a literal translation of YOUR translation back into the source language,
  so the sender can check what the reader will understand. Do not copy the original into "back" — really translate back.`;

const TOOL = {
  name: "deliver",
  description: "Return the translations.",
  input_schema: {
    type: "object",
    properties: {
      source: { type: "string", description: "Language code of the original text (uk, ta, ml, en, hi)." },
      translations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            lang: { type: "string" },
            text: { type: "string" },
            back: { type: "string" },
          },
          required: ["lang", "text", "back"],
        },
      },
    },
    required: ["source", "translations"],
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const me = await callerProfile(req);
  if (!me) return json({ error: "not signed in" }, 401);

  const body = await req.json().catch(() => ({}));
  if (body.action === "words") return await fillWords(me);
  const { text, source, targets } = body;
  if (typeof text !== "string" || !text.trim() || text.length > 4000) {
    return json({ error: "bad text" }, 400);
  }
  const src = LANGS[source] ? source : me.lang;
  const wanted = [...new Set((targets ?? []) as string[])].filter((l) => LANGS[l] && l !== src);
  if (wanted.length === 0) return json({ source: src, text, translations: [] });

  const prot = protectNames(text);
  const prompt =
    `Source language (expected): ${src} — ${LANGS[src]}\n` +
    (prot.used ? `Tokens like ⟦1⟧ are people's names: copy them unchanged into every translation and "back".\n` : "") +
    `Translate into:\n${wanted.map((l) => `- ${l}: ${LANGS[l]}`).join("\n")}\n` +
    `"back" must be in the source language.\nAlways answer by calling the deliver tool once.\n\nMessage:\n${prot.text}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: Deno.env.get("TRANSLATE_MODEL") ?? "claude-sonnet-5-5",
      max_tokens: 16000, // довгі повідомлення: тамільська займає багато токенів
      system: SYSTEM,
      tools: [TOOL],
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    console.error("anthropic error", res.status, await res.text());
    return json({ error: "translation service error" }, 502);
  }
  const data = await res.json();
  // Відповідь приходить через інструмент "deliver"; про всяк випадок читаємо й JSON з тексту
  let out = data.content?.find((c: { type: string }) => c.type === "tool_use")?.input;
  if (!out) {
    const txt = (data.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
    const m = txt.match(/\{[\s\S]*\}/);
    try { out = m ? JSON.parse(m[0]) : null; } catch { out = null; }
  }
  if (!out) return json({ error: "no translation" }, 502);

  const translations = (out.translations ?? [])
    .filter((t: { lang: string; text?: string }) => wanted.includes(t.lang) && t.text?.trim())
    .map((t: { lang: string; text: string; back?: string }) => ({ ...t, text: prot.restore(t.text), back: prot.restore(t.back ?? "") }));
  // Обірвана або порожня відповідь — помилка: програма спробує ще раз, а не збереже повідомлення без перекладу
  if (data.stop_reason === "max_tokens" || translations.length < wanted.filter((l) => l !== out.source).length) {
    console.error("incomplete translation", data.stop_reason, text.length, translations.length, wanted);
    return json({ error: "incomplete translation" }, 502);
  }
  return json({ source: LANGS[out.source] ? out.source : src, text, translations });
});

// ---------- Словник заводу: значення й вимова українських слів мовою працівників ----------

const WORDS_TOOL = {
  name: "deliver_words",
  description: "Return meaning and pronunciation for each Ukrainian word.",
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            latin: { type: "string", description: "How the Ukrainian word sounds, in simple Latin letters for Indian speakers; stressed syllable in CAPITALS, syllables split by '-', e.g. mo-lo-KO" },
            langs: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  lang: { type: "string" },
                  meaning: { type: "string", description: "What the word means, in that language (short, everyday)" },
                  sound: { type: "string", description: "How the UKRAINIAN word sounds, written in that language's script so a reader can say it" },
                },
                required: ["lang", "meaning", "sound"],
              },
            },
          },
          required: ["id", "latin", "langs"],
        },
      },
    },
    required: ["items"],
  },
};

async function fillWords(me: { role: string }) {
  if (me.role !== "admin") return json({ error: "admins only" }, 403);
  const db = adminClient();
  const { data: setting } = await db.from("app_settings").select("value").eq("key", "active_langs").maybeSingle();
  const langs = (setting?.value ?? "uk,ta").split(",").map((x: string) => x.trim()).filter((l: string) => l !== "uk" && LANGS[l]);
  const { data: rows } = await db.from("glossary").select("id, uk, note, latin, translations");
  const todo = (rows ?? []).filter((r) => !r.latin || langs.some((l: string) => !r.translations?.[l]));
  if (!todo.length || !langs.length) return json({ done: 0 });

  let done = 0;
  for (let i = 0; i < todo.length; i += 25) {
    const part = todo.slice(i, i + 25);
    const prompt =
      `Indian workers at a Ukrainian dairy factory are LEARNING these Ukrainian words. The acute accent marks the stressed vowel.\n` +
      `For each word give the Latin pronunciation and, for each language below, the meaning and the pronunciation of the Ukrainian word written in that language's script.\n` +
      `Languages:\n${langs.map((l: string) => `- ${l}: ${LANGS[l]}`).join("\n")}\n` +
      `Names of people stay names (meaning: the name and the role in the note). Numbers: meaning is the digit and the word in that language.\n` +
      `завсклад always means "supervisor" — use the English loanword supervisor in the meaning (the workers know it), never "warehouse" or "store in-charge".\n` +
      `In "latin" mark the stress of every word of the entry (also in the note), e.g. LYU-da (zav-SKLAD).\n` +
      `Always answer by calling the deliver_words tool once.\n\nWords:\n` +
      part.map((r) => `${r.id}: ${r.uk}${r.note ? ` (${r.note})` : ""}`).join("\n");
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: Deno.env.get("TRANSLATE_MODEL") ?? "claude-sonnet-5-5",
        max_tokens: 8000,
        tools: [WORDS_TOOL],
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) {
      console.error("anthropic error", res.status, await res.text());
      return json({ error: "translation service error", done }, 502);
    }
    const data = await res.json();
    const out = data.content?.find((c: { type: string }) => c.type === "tool_use")?.input;
    for (const it of out?.items ?? []) {
      const row = part.find((r) => r.id === it.id);
      if (!row) continue;
      const translations = { ...(row.translations ?? {}) };
      for (const x of it.langs ?? []) if (langs.includes(x.lang)) translations[x.lang] = { meaning: x.meaning, sound: x.sound };
      await db.from("glossary").update({ latin: it.latin, translations }).eq("id", row.id);
      done++;
    }
  }
  return json({ done });
}
