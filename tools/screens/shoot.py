"""Знімки екрана Go Chating на «телефоні» з вигаданими даними (без справжньої бази).
Запуск: python3 shoot.py  → /tmp/shots/raw/*.png + boxes.json (де що лежить на екрані)
"""
import base64, json, re, time, urllib.parse
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

DOCS = Path("/home/claude/go-chating/docs")
OUT = Path("/tmp/shots/raw"); OUT.mkdir(parents=True, exist_ok=True)
NM = Path("/tmp/shots/node_modules/@fontsource")
APP = "https://app.local/"
SB = "https://xfpqpwtozqrcixxcgaeh.supabase.co"
NOW = datetime.now(timezone.utc)
KYIV = timezone(timedelta(hours=2))

def iso(dt): return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
def kyiv(h, m=0, days=0):
    d = NOW.astimezone(KYIV).replace(hour=h, minute=m, second=0, microsecond=0) + timedelta(days=days)
    return iso(d)
def ago(minutes): return iso(NOW - timedelta(minutes=minutes))

# ---------- люди ----------
P = lambda id, name, role, lang, uk=None, en=None: dict(id=id, display_name=name, login=name.lower(), role=role, lang=lang,
    name_uk=uk, name_en=en, avatar_url=None, is_test=False, onboarded_at=ago(60*24*30))
NATASHA = "00000000-0000-0000-0000-000000000001"
LYUDA = "00000000-0000-0000-0000-000000000002"
MURUGAN = "00000000-0000-0000-0000-000000000011"
SELVI = "00000000-0000-0000-0000-000000000012"
ARUN = "00000000-0000-0000-0000-000000000013"
profiles = [
    P(NATASHA, "Наташа", "admin", "uk", "Ната́ша", "Natasha"),
    P(LYUDA, "Люда", "supervisor", "uk", "Лю́да", "Lyuda"),
    P(MURUGAN, "Murugan", "worker", "ta", "Муруга́н", "Murugan"),
    P(SELVI, "Selvi", "worker", "ta", "Се́льві", "Selvi"),
    P(ARUN, "Arun", "worker", "ta", "Ару́н", "Arun"),
]
WORKERS = [MURUGAN, SELVI, ARUN]

# ---------- розділи ----------
def C(id, name, en, kind, sort, aud="all", ro=True, sup=None):
    return dict(id=id, name=name, name_en=en, kind=kind, sort=sort, audience=aud, admins_only_post=ro, supervisor_id=sup, created_at=ago(9999))
SHIFT = "c0000000-0000-0000-0000-000000000050"
chats = [
    C("c1", "Як користуватися", "How to use the app", "info", 1),
    C("c2", "Розклад", "Schedule", "info", 2),
    C("c3", "Для завскладів", "For supervisors", "info", 3, "supervisor"),
    C("c10", "Інформація", "Information", "info", 10, "worker"),
    C("c11", "Безпека та правила", "Safety & Rules", "info", 11, "worker"),
    C("c12", "Гуртожиток", "Hostel", "info", 12, "worker"),
    C("c13", "Документи", "Documents", "info", 13, "worker"),
    C("c20", "Питання і відповіді", "Ask & Answer", "ask", 20, "worker", False),
    C("c30", "Поломки", "Breakdowns", "topic", 30, "worker", False),
    C("c31", "Здоров'я", "Health", "topic", 31, "worker", False),
    C(SHIFT, "Завсклад Люда", "Supervisor Lyuda", "shift", 50, "all", False, LYUDA),
]
members = []
for c in chats:
    for p in profiles:
        if p["role"] == "admin": continue
        if p["role"] == "worker" and c["audience"] != "supervisor": members.append(dict(chat_id=c["id"], user_id=p["id"]))
        if p["role"] == "supervisor" and (c["audience"] in ("all", "supervisor")): members.append(dict(chat_id=c["id"], user_id=p["id"]))

def presence(who):
    return [dict(id=f"pr-{u[-2:]}", chat_id=SHIFT, user_id=u, starts_at=kyiv(9), ends_at=kyiv(21), kind="day") for u in who]

def M(id, who, lang, body, tr_lang, tr, back, minutes, mentions=None):
    return dict(id=id, chat_id=SHIFT, sender_id=who, recipient_id=None, lang=lang, body=body, kind="text",
                mentions=mentions or [], created_at=ago(minutes),
                translations=[dict(lang=tr_lang, text=tr, back=back)])
messages = [
    M("m1", LYUDA, "uk", "Доброго ранку! Сьогодні фасуємо сир. Муругане, принеси, будь ласка, коробки зі складу.", "ta",
      "காலை வணக்கம்! இன்னைக்கு cheese pack பண்றோம். முருகன், godown-ல இருந்து box எடுத்துட்டு வாங்க.",
      "Доброго ранку! Сьогодні пакуємо сир. Муругане, принеси коробки зі складу.", 42, [MURUGAN]),
    M("m2", MURUGAN, "ta", "சரி, இப்போ எடுத்துட்டு வரேன்.", "uk", "Добре, зараз принесу.", "சரி, இப்போ கொண்டு வரேன்.", 40),
    M("m3", LYUDA, "uk", "Дякую! Обід о 13:00.", "ta", "நன்றி! 1 மணிக்கு சாப்பாடு.", "Дякую! Обід о першій.", 25),
    M("m4", SELVI, "ta", "மேடம், கையுறை கிழிஞ்சிடுச்சு. புது கையுறை எங்கே இருக்கு?", "uk",
      "Мадам, рукавиця порвалася. Де нові рукавиці?", "மேடம், கையுறை கிழிஞ்சு போச்சு. புது கையுறை எங்கே?", 12),
    M("m5", LYUDA, "uk", "У каптерці, на верхній полиці.", "ta", "கப்டேர்கா ரூம்ல, மேல் shelf-ல இருக்கு.", "У каптерці, на верхній полиці.", 10),
]
reactions = [dict(message_id="m1", user_id=MURUGAN, emoji="👍", created_at=ago(41)),
             dict(message_id="m5", user_id=SELVI, emoji="✅", created_at=ago(9))]

phrases = [dict(id=f"ph{i}", uk=uk, audience="supervisor", category=cat, sort=i, created_at=ago(999), break_minutes=bm, ends_break=eb,
                translations=[dict(lang="ta", text=ta, back=uk)])
           for i, (uk, ta, cat, bm, eb) in enumerate([
               ("Ходіть за мною.", "என் பின்னாடி வாங்க.", "work", None, False),
               ("Принесіть коробки.", "box எடுத்துட்டு வாங்க.", "work", None, False),
               ("Помийте підлогу.", "தரையை கழுவுங்க.", "work", None, False),
               ("Фасуємо сир.", "cheese pack பண்ணுங்க.", "work", None, False),
               ("Завантажте машину.", "lorry-ல load பண்ணுங்க.", "work", None, False),
               ("Перерва 10 хвилин.", "10 நிமிஷம் break.", "break", 10, False),
               ("Перерва 20 хвилин.", "20 நிமிஷம் break.", "break", 20, False),
               ("Обід 30 хвилин.", "30 நிமிஷம் சாப்பாடு.", "break", 30, False),
               ("Перерва закінчилась, на робоче місце.", "break முடிஞ்சுது, வேலைக்கு வாங்க.", "break", None, True),
           ])]

glossary = [dict(id=f"g{i}", category=c, uk=uk, note=n, latin=lat, sort=i, created_at=ago(999),
                 translations={"ta": dict(meaning=mean, sound=snd)})
            for i, (c, uk, n, lat, snd, mean) in enumerate([
                ("people", "Лю́да", "завскла́д", "LYU-da (zav-SKLAD)", "லியூடா (ஸவ்ஸ்க்லாட்)", "லியூடா – supervisor"),
                ("people", "завскла́д", None, "zav-SKLAD", "ஸவ்ஸ்க்லாட்", "supervisor"),
                ("products", "молоко́", None, "mo-lo-KO", "மொலொகோ", "பால்"),
                ("products", "сир", None, "SYR", "சிர்", "cheese"),
                ("products", "смета́на", None, "sme-TA-na", "ஸ்மெடானா", "புளிப்பு க்ரீம்"),
                ("actions", "фасува́ти", None, "fa-su-VA-ty", "ஃபசுவாட்டி", "pack பண்றது"),
                ("actions", "по́мити", None, "PO-my-ty", "போமிட்டி", "கழுவுறது"),
                ("places", "склад", None, "SKLAD", "ஸ்க்லாட்", "godown"),
                ("places", "капте́рка", None, "kap-TER-ka", "கப்டேர்கா", "சாமான் வைக்கிற சின்ன ரூம்"),
                ("words", "дя́кую", None, "DYA-ku-yu", "டியாகுயு", "நன்றி"),
            ])]

settings = [dict(key="active_langs", value="uk,ta"), dict(key="ratings_visible", value="false")]

def build(scene):
    """Дані для однієї сцени."""
    on_shift = [LYUDA, MURUGAN, SELVI, ARUN]
    breaks = []
    if scene.get("break"):
        breaks.append(dict(id="b1", chat_id=SHIFT, user_id=MURUGAN, starts_at=ago(12), planned_end=iso(NOW + timedelta(minutes=8)),
                           back_at=None, status="on_break", reminded=False, alerted=False, note=None, created_by=LYUDA, created_at=ago(12)))
    if scene.get("off_shift"): on_shift = [LYUDA, SELVI, ARUN]
    return dict(profiles=profiles, chats=chats, chat_members=members, shift_presence=presence(on_shift), messages=messages,
                reactions=reactions, message_reads=[], phrases=phrases, glossary=glossary, app_settings=settings, breaks=breaks,
                shift_events=[], ratings=[])

# ---------- імітація PostgREST ----------
def matches(row, key, cond):
    op, _, val = cond.partition(".")
    v = row.get(key)
    if op == "eq": return str(v).lower() == val.lower() if isinstance(v, bool) else str(v) == val
    if op == "in": return str(v) in [x.strip('"') for x in val.strip("()").split(",")]
    if op in ("gt", "gte", "lt", "lte"):
        if v is None: return False
        a, b = str(v), val
        return {"gt": a > b, "gte": a >= b, "lt": a < b, "lte": a <= b}[op]
    if op == "is": return v is None if val == "null" else True
    return True

def handle_rest(route, data):
    req = route.request
    u = urllib.parse.urlparse(req.url)
    table = u.path.split("/rest/v1/")[1]
    if table.startswith("rpc/"): return route.fulfill(status=200, content_type="application/json", body="null")
    if req.method in ("POST", "PATCH"):
        body = req.post_data or "[]"
        try: obj = json.loads(body)
        except Exception: obj = []
        single = "vnd.pgrst.object" in (req.headers.get("accept") or "")
        if single and isinstance(obj, list): obj = obj[0] if obj else {}
        if isinstance(obj, dict): obj.setdefault("created_at", iso(datetime.now(timezone.utc)))
        return route.fulfill(status=201, content_type="application/json", body=json.dumps(obj))
    if req.method == "DELETE": return route.fulfill(status=204, body="")
    rows = list(data.get(table, []))
    q = urllib.parse.parse_qsl(u.query)
    limit = None
    for k, v in q:
        if k in ("select", "on_conflict", "columns"): continue
        if k == "order":
            for part in reversed(v.split(",")):
                col, *mods = part.split(".")
                rows.sort(key=lambda r: (r.get(col) is None, str(r.get(col) if r.get(col) is not None else "")), reverse="desc" in mods)
            continue
        if k == "limit": limit = int(v); continue
        rows = [r for r in rows if matches(r, k, v)]
    if limit is not None: rows = rows[:limit]
    if "vnd.pgrst.object" in (req.headers.get("accept") or ""):
        return route.fulfill(status=200, content_type="application/json", body=json.dumps(rows[0] if rows else None))
    route.fulfill(status=200, content_type="application/json", body=json.dumps(rows))

def jwt(sub):
    enc = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
    return f"{enc({'alg':'HS256','typ':'JWT'})}.{enc({'sub':sub,'role':'authenticated','exp':int(time.time())+86400*30,'aud':'authenticated'})}.c2ln"

FONT_CSS = """
@font-face{font-family:"Noto Sans";font-weight:400;src:url(/__font/noto-sans/files/noto-sans-latin-400-normal.woff2)}
@font-face{font-family:"Noto Sans";font-weight:400;unicode-range:U+0400-04FF;src:url(/__font/noto-sans/files/noto-sans-cyrillic-400-normal.woff2)}
@font-face{font-family:"Noto Sans";font-weight:700;src:url(/__font/noto-sans/files/noto-sans-latin-700-normal.woff2)}
@font-face{font-family:"Noto Sans";font-weight:700;unicode-range:U+0400-04FF;src:url(/__font/noto-sans/files/noto-sans-cyrillic-700-normal.woff2)}
@font-face{font-family:"Noto Sans Tamil";font-weight:400;src:url(/__font/noto-sans-tamil/files/noto-sans-tamil-tamil-400-normal.woff2)}
@font-face{font-family:"Noto Sans Tamil";font-weight:700;src:url(/__font/noto-sans-tamil/files/noto-sans-tamil-tamil-700-normal.woff2)}
body,button,input,textarea,select{font-family:"Noto Sans","Noto Sans Tamil","Noto Color Emoji",sans-serif!important}
"""

def open_page(browser, me, scene):
    data = build(scene)
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                              locale="en-US", timezone_id="Europe/Kyiv", service_workers="block")
    def serve(route):
        path = urllib.parse.urlparse(route.request.url).path
        if path.startswith("/__font/"):
            return route.fulfill(path=str(NM / path[len("/__font/"):]), content_type="font/woff2")
        f = DOCS / (path.lstrip("/") or "index.html")
        if not f.exists() or f.is_dir(): f = DOCS / "index.html"
        body = f.read_bytes()
        if f.name == "style.css": body += FONT_CSS.encode()
        ct = {".js": "application/javascript", ".css": "text/css", ".html": "text/html", ".png": "image/png",
              ".webmanifest": "application/manifest+json"}.get(f.suffix, "application/octet-stream")
        route.fulfill(status=200, body=body, content_type=ct)
    ctx.route("https://app.local/**", serve)
    ctx.route("https://esm.sh/**", lambda r: r.fulfill(path="/tmp/shots/supabase.mjs", content_type="application/javascript"))
    ctx.route(f"{SB}/rest/v1/**", lambda r: handle_rest(r, data))
    ctx.route(f"{SB}/auth/v1/**", lambda r: r.fulfill(status=200, content_type="application/json",
              body=json.dumps({"id": me, "aud": "authenticated", "role": "authenticated", "email": "x@users.gochat.app"})))
    ctx.route(f"{SB}/functions/v1/**", lambda r: r.fulfill(status=503 if "stt-key" in r.request.url else 200,
              content_type="application/json", headers={"Access-Control-Allow-Origin": "*"},
              body=json.dumps({"error": "no_key"} if "stt-key" in r.request.url else {})))
    ctx.route(f"{SB}/realtime/**", lambda r: r.abort())
    ctx.route("https://api.open-meteo.com/**", lambda r: r.fulfill(status=200, content_type="application/json",
              body=json.dumps({"current": {"temperature_2m": -2.4, "weather_code": 2}})))
    if me:
        session = {"access_token": jwt(me), "token_type": "bearer", "expires_in": 86400 * 30,
                   "expires_at": int(time.time()) + 86400 * 30, "refresh_token": "r",
                   "user": {"id": me, "aud": "authenticated", "role": "authenticated", "email": "x@users.gochat.app"}}
        ctx.add_init_script(f"""
          localStorage.setItem('sb-xfpqpwtozqrcixxcgaeh-auth-token', {json.dumps(json.dumps(session))});
          localStorage.setItem('howto:{me}', '1');
          try {{ Object.defineProperty(Notification, 'permission', {{ get: () => {json.dumps(scene.get('perm', 'granted'))} }}); }} catch (e) {{}}
          window.PushManager = window.PushManager || function(){{}};
        """)
    page = ctx.new_page()
    page.goto(APP + (scene.get("q") or ""))
    page.wait_for_timeout(1500)
    return ctx, page

def bottom(page):
    page.evaluate("""() => { for (const el of document.querySelectorAll('*')) { const st = getComputedStyle(el);
      if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 10) el.scrollTop = el.scrollHeight; }
      window.scrollTo(0, document.documentElement.scrollHeight); }""")
    page.wait_for_timeout(300)

boxes = {}
def snap(page, name, marks):
    """marks: [(label, css or locator, shape)] → прямокутники для позначок"""
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / f"{name}.png"))
    out = []
    for label, sel in marks:
        loc = page.locator(sel).first if isinstance(sel, str) else sel
        try:
            b = loc.bounding_box(timeout=2000)
        except Exception:
            b = None
        if b: out.append(dict(label=label, **b))
        else: print("  ! no box for", name, label)
    boxes[name] = out
    print("shot", name, len(out))

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--autoplay-policy=no-user-gesture-required"])

    # 1. Вхід
    ctx, pg = open_page(br, None, {})
    pg.fill("#login", "380671234567") if pg.locator("#login").count() else None
    snap(pg, "w1_login", [("1", "#login"), ("2", "#pass"), ("3", "button[type=submit]")])
    ctx.close()

    # 2. Список розділів працівника (не на зміні, сповіщення ще не увімкнені)
    ctx, pg = open_page(br, MURUGAN, {"off_shift": True, "perm": "default"})
    snap(pg, "w2_list", [("1", ".pushbar"), ("2", "button.words")])
    ctx.close()

    # 3. Чат зміни (працівник)
    ctx, pg = open_page(br, MURUGAN, {})
    bottom(pg)
    snap(pg, "w3_chat", [("1", "#text"), ("2", "button[aria-label=Mic]"), ("3", "button.round.go"),
                         ("4", pg.locator(".msg.pair").nth(4).locator(".part.second .speak"))])
    pg.evaluate("window.scrollTo(0, 0)")
    snap(pg, "w5_leave", [("1", ".leavebtn")])
    bottom(pg)
    # реакція
    pg.locator(".msg.pair").nth(4).locator("button[aria-label=Reaction]").click()
    pg.locator(".msg.pair").nth(4).locator(".picker").scroll_into_view_if_needed()
    bottom(pg)
    snap(pg, "w6_react", [("1", pg.locator(".msg.pair").nth(4).locator("button[aria-label=Reaction]")),
                          ("2", pg.locator(".msg.pair").nth(4).locator(".picker"))])
    pg.locator(".leavebtn").click()
    pg.wait_for_timeout(600)
    snap(pg, "w5b_reason", [("1", ".reason, .page form, .card")])
    ctx.close()

    # 4. Перерва
    ctx, pg = open_page(br, MURUGAN, {"break": True})
    snap(pg, "w4_break", [("1", ".backbtn")])
    ctx.close()

    # 7. Словник
    ctx, pg = open_page(br, MURUGAN, {"off_shift": True})
    pg.locator("button.words").click()
    pg.wait_for_timeout(800)
    snap(pg, "w7_words", [("1", pg.locator(".word .speak").nth(2))])
    ctx.close()

    # Завсклад
    ctx, pg = open_page(br, LYUDA, {})
    bottom(pg)
    pg.locator("#text").fill("Муругане, принеси, будь ласка, молоко на склад.")
    snap(pg, "s1_chat", [("1", "#text"), ("2", "button[aria-label=Mic]"), ("3", "button.round.go"),
                         ("4", pg.locator(".msg.pair").nth(4).locator(".part.second .speak"))])
    pg.locator("#text").fill("")
    pg.locator("button[aria-label=Quick]").click()
    pg.wait_for_timeout(600)
    snap(pg, "s2_phrases", [("1", "button[aria-label=Quick]")])
    pg.locator("button[aria-label=Quick]").click()
    pg.wait_for_timeout(300)
    pg.locator(".people").first.click()
    pg.wait_for_timeout(600)
    snap(pg, "s3_people", [("1", ".people")])
    pg.locator(".people").first.click()
    pg.locator(".msg.pair").nth(4).locator("button[aria-label='Як зрозуміють']").click()
    pg.wait_for_timeout(400)
    bottom(pg)
    snap(pg, "s4_check", [("1", pg.locator(".msg.pair").nth(4).locator("button[aria-label='Як зрозуміють']")),
                          ("2", pg.locator(".msg.pair").nth(4).locator(".extra"))])
    pg.locator("button[aria-label='Хто на зміні']").click()
    pg.wait_for_timeout(1000)
    snap(pg, "s5_presence", [("1", pg.locator("button", has_text="+1").nth(2)), ("2", pg.locator("button", has_text="Відпустити додому").nth(2))])
    ctx.close()
    br.close()

Path("/tmp/shots/boxes.json").write_text(json.dumps(boxes, ensure_ascii=False, indent=1))
