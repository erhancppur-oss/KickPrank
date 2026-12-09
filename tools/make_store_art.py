"""Builds Play Store art from emulator captures in store/raw:  python tools/make_store_art.py"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'store', 'raw')
OUT = os.path.join(ROOT, 'store')
INK = (27, 15, 34)
IMPACT = 'C:/Windows/Fonts/impact.ttf'


def font(sz):
    return ImageFont.truetype(IMPACT, sz)


def grad(W, H, cols):
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / (H - 1) * (len(cols) - 1)
        i = min(int(t), len(cols) - 2)
        f = t - i
        c = tuple(int(cols[i][k] + (cols[i + 1][k] - cols[i][k]) * f) for k in range(3))
        d.line([(0, y), (W, y)], fill=c)
    return im


def rays(im, cx, cy, n=18, alpha=30):
    W, H = im.size
    lay = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(lay)
    R = max(W, H) * 1.5
    for i in range(n):
        a0, a1 = i / n * 2 * math.pi, (i + 0.5) / n * 2 * math.pi
        d.polygon([(cx, cy), (cx + math.cos(a0) * R, cy + math.sin(a0) * R), (cx + math.cos(a1) * R, cy + math.sin(a1) * R)], fill=(255, 255, 255, alpha))
    return Image.alpha_composite(im.convert('RGBA'), lay)


def comic_text(d, xy, text, f, fill, stroke=10, anchor='mm', shadow=8):
    x, y = xy
    d.text((x + shadow, y + shadow), text, font=f, fill=INK, anchor=anchor, stroke_width=stroke, stroke_fill=INK)
    d.text((x, y), text, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=INK)


SHOTS = [
    ('l1', 'EVERY OPEN WINDOW\nIS A HOOP!'),
    ('l6', 'DODGE BARNABY\nTHE ALLEY CAT'),
    ('l8', 'CURVE IT AROUND\nTHE WINDOW WASHER'),
    ('l12', 'BREAK INTO MR. VANCE\'S\nPENTHOUSE VAULT'),
    ('l9', 'TWILIGHT GUSTS &\nWIND MACHINES'),
    ('intro', 'A COMIC-BOOK\nSTORY CAMPAIGN'),
    ('l3', 'SMASH POTS FOR\nMESSY BONUSES'),
    ('title', '12 LEVELS + ENDLESS\nNIGHT SHIFT MODE'),
]


def screenshots():
    os.makedirs(os.path.join(OUT, 'screenshots'), exist_ok=True)
    W, H = 1080, 1920
    palettes = [[(79, 127, 214), (255, 179, 107), (255, 94, 126)], [(93, 42, 122), (255, 122, 74)], [(21, 16, 61), (93, 42, 122), (255, 122, 74)]]
    for i, (name, cap) in enumerate(SHOTS, 1):
        bg = grad(W, H, palettes[i % 3])
        bg = rays(bg, W / 2, 260, alpha=28)
        d = ImageDraw.Draw(bg)
        lines = cap.split('\n')
        for k, ln in enumerate(lines):
            comic_text(d, (W / 2, 120 + k * 112), ln, font(96), (255, 211, 77) if k == 0 else (255, 255, 255), stroke=9, shadow=7)
        shot = Image.open(os.path.join(RAW, name + '.png')).convert('RGB')
        top = 330
        sh = H - top - 50
        sw = int(shot.size[0] * sh / shot.size[1])
        shot = shot.resize((sw, sh), Image.LANCZOS)
        x = (W - sw) // 2
        frame = Image.new('RGBA', (sw + 36, sh + 36), (0, 0, 0, 0))
        ImageDraw.Draw(frame).rounded_rectangle([0, 0, sw + 35, sh + 35], radius=44, fill=INK + (255,))
        bg.alpha_composite(frame, (x - 18 + 14, top - 18 + 14))
        bg.alpha_composite(frame, (x - 18, top - 18))
        mask = Image.new('L', (sw, sh))
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw - 1, sh - 1], radius=30, fill=255)
        bg.paste(shot, (x, top), mask)
        bg.convert('RGB').save(os.path.join(OUT, 'screenshots', f'{i:02d}-{name}.png'))
    print('screenshots done')


def feature():
    W, H = 1024, 500
    bg = grad(W, H, [(79, 127, 214), (255, 179, 107), (255, 94, 126)])
    bg = rays(bg, 760, 250, n=20, alpha=34)
    d = ImageDraw.Draw(bg)
    # gameplay in a tilted card on the right
    shot = Image.open(os.path.join(RAW, 'l1.png')).convert('RGB')
    shot = shot.crop((0, 120, 1080, 1500)).resize((300, 383), Image.LANCZOS)
    card = Image.new('RGBA', (324, 407), INK + (255,))
    card.paste(shot, (12, 12))
    card = card.rotate(-7, expand=True, resample=Image.BICUBIC)
    bg.alpha_composite(card, (640, 40))
    # the logo on the left
    comic_text(d, (300, 150), 'WINDOW', font(128), (255, 211, 77), stroke=10, shadow=9)
    comic_text(d, (300, 275), 'HOOPS', font(128), (255, 255, 255), stroke=10, shadow=9)
    rib = Image.new('RGBA', (470, 74), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rib)
    rd.rectangle([6, 6, 469, 73], fill=INK)
    rd.rectangle([0, 0, 462, 66], fill=(255, 59, 92), outline=INK, width=5)
    rd.text((231, 34), 'THE VANCE REBELLION', font=font(44), fill='white', anchor='mm')
    rib = rib.rotate(3, expand=True, resample=Image.BICUBIC)
    bg.alpha_composite(rib, (62, 360))
    # a ball with a speed trail
    for k in range(8):
        t = k / 8
        r = 10 + t * 22
        cx, cy = 560 + t * 70, 430 - t * 90
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 240, 190))
    cx, cy, r = 640, 330, 40
    d.ellipse([cx - r - 5, cy - r - 5, cx + r + 5, cy + r + 5], fill=INK)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(236, 108, 32))
    d.line([cx - r, cy, cx + r, cy], fill=INK, width=5)
    d.line([cx, cy - r, cx, cy + r], fill=INK, width=5)
    d.arc([cx - r * 1.7, cy - r, cx - r * 0.3, cy + r], -60, 60, fill=INK, width=5)
    d.arc([cx + r * 0.3, cy - r, cx + r * 1.7, cy + r], 120, 240, fill=INK, width=5)
    bg.convert('RGB').save(os.path.join(OUT, 'feature-1024x500.png'))
    print('feature done')


screenshots()
feature()
