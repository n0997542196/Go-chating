"""Підписи й червоні позначки на знімках → /tmp/shots/final/*.png"""
import json, math
from pathlib import Path
import cairocffi as cairo

RAW = Path("/tmp/shots/raw"); OUT = Path("/tmp/shots/final"); OUT.mkdir(exist_ok=True)
boxes = json.loads(Path("/tmp/shots/boxes.json").read_text())
S = 2  # знімки зроблено з масштабом 2
RED = (0.90, 0.13, 0.16)

PLAN = [
    ("w1_login", "worker-1-sign-in", "1. Sign in",
     "Write your login (1) and password (2). Press Sign in (3)."),
    ("w2_list", "worker-2-notifications", "2. Turn on notifications",
     "Press (1) and then press Allow. (2) Ukrainian words: learn the words for work."),
    ("w3_chat", "worker-3-write-or-speak", "3. Write or speak",
     "Write in Tamil (1), or press the microphone (2) and speak. Press (3) to send. Your text is on top, Ukrainian is below. Press (4) to listen."),
    ("w4_break", "worker-4-break", "4. After the break",
     "Press (1) I am at my workplace. If you forget, the manager gets a message after 10 minutes."),
    ("w5_leave", "worker-5-go-home-early", "5. Go home early",
     "Press (1) and choose the reason. Wait for the supervisor's answer."),
    ("w6_react", "worker-6-answer-with-a-sign", "6. Answer with a sign",
     "Press (1) and choose (2): thumbs up = OK, green tick = done, question mark = I do not understand."),
    ("w7_words", "worker-7-ukrainian-words", "7. Ukrainian words",
     "Press (1) to listen. Say the word again. Learn a few words every day."),
    ("s1_chat", "zavsklad-1-pysaty", "1. Писати або говорити",
     "Пишіть (1) або натисніть мікрофон (2) і говоріть. Надіслати — (3). Під кожним повідомленням є переклад тамільською. Кнопка (4) озвучує його працівнику."),
    ("s2_phrases", "zavsklad-2-hotovi-frazy", "2. Готові фрази",
     "Натисніть (1) і виберіть фразу у вкладці «Робота» або «Перерва». Фраза «Перерва 10 хвилин» запускає працівникам таймер."),
    ("s3_people", "zavsklad-3-odnij-liudyni", "3. Написати одній людині",
     "Натисніть рядок «на зміні» (1) і виберіть ім'я. Сповіщення прийде саме цій людині."),
    ("s4_check", "zavsklad-4-yak-zrozumiiut", "4. Як зрозуміє працівник",
     "Натисніть (1) — і побачите (2), як працівник зрозуміє ваше повідомлення."),
    ("s5_presence", "zavsklad-5-khto-na-zmini", "5. Хто на зміні",
     "Кнопка з годинником угорі чату. Додати годину (1), відпустити додому (2), викликати на певний час."),
]

def wrap(ctx, text, width):
    lines, cur = [], ""
    for w in text.split():
        t = f"{cur} {w}".strip()
        if ctx.text_extents(t)[4] > width and cur: lines.append(cur); cur = w
        else: cur = t
    if cur: lines.append(cur)
    return lines

def rrect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0); ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi); ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()

for raw, out, title, text in PLAN:
    shot = cairo.ImageSurface.create_from_png(str(RAW / f"{raw}.png"))
    W, H = shot.get_width(), shot.get_height()
    # висота підпису
    tmp = cairo.Context(cairo.ImageSurface(cairo.FORMAT_ARGB32, 10, 10))
    tmp.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL); tmp.set_font_size(32)
    lines = wrap(tmp, text, W - 72)
    cap = 36 + 52 + 14 + len(lines) * 44 + 30
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, cap + H)
    ctx = cairo.Context(surf)
    ctx.set_source_rgb(1, 0.973, 0.86); ctx.paint()
    ctx.set_source_surface(shot, 0, cap); ctx.paint()
    ctx.set_source_rgb(0.85, 0.80, 0.55); ctx.rectangle(0, cap - 3, W, 3); ctx.fill()
    # заголовок і текст
    ctx.set_source_rgb(0.08, 0.20, 0.27)
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); ctx.set_font_size(42)
    ctx.move_to(36, 36 + 42); ctx.show_text(title)
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL); ctx.set_font_size(32)
    y = 36 + 52 + 14 + 32
    for ln in lines:
        ctx.move_to(36, y); ctx.show_text(ln); y += 44
    # позначки
    for b in boxes.get(raw, []):
        x, yb, w, h = b["x"] * S - 10, b["y"] * S + cap - 10, b["width"] * S + 20, b["height"] * S + 20
        x, w = max(x, 4), min(w, W - 8 - max(x, 4))
        yb, h = max(yb, cap + 4), min(h, cap + H - 8 - max(yb, cap + 4))
        ctx.set_source_rgba(*RED, 1); ctx.set_line_width(7)
        rrect(ctx, x, yb, w, h, 18); ctx.stroke()
        # кружечок з номером
        r = 26
        cx = min(max(x + 4, r + 4), W - r - 4); cy = max(yb - 4, cap + r + 4) if yb - r - 4 > cap else yb + h + 4
        cy = min(cy, cap + H - r - 4)
        ctx.arc(cx, cy, r, 0, 2 * math.pi); ctx.set_source_rgb(*RED); ctx.fill_preserve()
        ctx.set_source_rgb(1, 1, 1); ctx.set_line_width(4); ctx.stroke()
        ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); ctx.set_font_size(30)
        e = ctx.text_extents(b["label"])
        ctx.move_to(cx - e[2] / 2 - e[0], cy + e[3] / 2); ctx.show_text(b["label"])
    surf.write_to_png(str(OUT / f"{out}.png"))
    print(out)
