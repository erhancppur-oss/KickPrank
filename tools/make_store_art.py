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
    ('demo6.0_07', {'en': 'RUIN THE\nBIG MATCH!', 'tr': 'KOMŞUNUN\nMAÇINI KES!'}),
    ('demo3.0_06', {'en': 'BONK GRUMPY\nNEIGHBORS!', 'tr': 'HUYSUZ AMCAYI\nKAFADAN VUR!'}),
    ('demo1.0_5', {'en': 'KICK IT THROUGH\nTHE WINDOW!', 'tr': 'TOPU PENCEREDEN\nİÇERİ SOK!'}),
    ('demo4.0_5', {'en': 'STARTLE THE\nALLEY CAT', 'tr': 'DUVARDAKİ\nKEDİYİ ÜRKÜT'}),
    ('demo8.0_5', {'en': 'WAKE THE\nSLEEPING MAN', 'tr': 'UYUYAN AMCAYI\nUYANDIR'}),
    ('demo7.0_3', {'en': 'CURVES &\nBANK SHOTS', 'tr': 'FALSO VE\nBANKO ŞUTLAR'}),
    ('demo40.0_4', {'en': '60 LEVELS: WIND,\nNIGHT & SNOW', 'tr': '60 BÖLÜM: RÜZGAR,\nGECE VE KAR'}),
    ('skins_1', {'en': 'UNLOCK 10\nBALL SKINS', 'tr': '10 FARKLI\nTOP KAZAN'}),
]


def screenshots(lang):
    os.makedirs(os.path.join(OUT, 'screenshots', lang), exist_ok=True)
    W, H = 1080, 1920
    palettes = [[(46, 125, 214), (110, 200, 120)], [(255, 140, 60), (255, 70, 110)], [(40, 60, 140), (60, 160, 220)]]
    for i, (name, caps) in enumerate(SHOTS, 1):
        cap = caps[lang]
        bg = grad(W, H, palettes[i % 3])
        bg = rays(bg, W / 2, 260, alpha=28)
        d = ImageDraw.Draw(bg)
        lines = cap.split('\n')
        for k, ln in enumerate(lines):
            comic_text(d, (W / 2, 120 + k * 112), ln, font(96 if len(ln) <= 16 else 84), (255, 211, 77) if k == 0 else (255, 255, 255), stroke=9, shadow=7)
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
        bg.convert('RGB').save(os.path.join(OUT, 'screenshots', lang, f'{i:02d}-{name}.png'))
    print('screenshots done')


def feature():
    W, H = 1024, 500
    bg = grad(W, H, [(46, 125, 214), (90, 190, 120), (255, 179, 80)])
    bg = rays(bg, 790, 250, n=20, alpha=34)
    d = ImageDraw.Draw(bg)
    # gameplay in a tilted card on the right
    shot = Image.open(os.path.join(RAW, 'demo6.0_07.png')).convert('RGB')
    shot = shot.crop((0, 330, 1080, 1710)).resize((300, 383), Image.LANCZOS)
    card = Image.new('RGBA', (324, 407), INK + (255,))
    card.paste(shot, (12, 12))
    card = card.rotate(-7, expand=True, resample=Image.BICUBIC)
    bg.alpha_composite(card, (650, 40))
    comic_text(d, (300, 150), 'KICK', font(132), (255, 211, 77), stroke=10, shadow=9)
    comic_text(d, (300, 280), 'PRANK', font(132), (255, 255, 255), stroke=10, shadow=9)
    rib = Image.new('RGBA', (470, 74), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rib)
    rd.rectangle([6, 6, 469, 73], fill=INK)
    rd.rectangle([0, 0, 462, 66], fill=(255, 59, 92), outline=INK, width=5)
    rd.text((231, 34), 'STREET FOOTBALL', font=font(46), fill='white', anchor='mm')
    rib = rib.rotate(3, expand=True, resample=Image.BICUBIC)
    bg.alpha_composite(rib, (62, 362))
    d = ImageDraw.Draw(bg)
    for k in range(8):
        t = k / 8
        r = 8 + t * 20
        cx, cy = 540 + t * 70, 450 - t * 90
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 250, 230))
    cx, cy, r = 625, 345, 44
    d.ellipse([cx - r - 5, cy - r - 5, cx + r + 5, cy + r + 5], fill=INK)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(250, 250, 250))
    pent = lambda x, y, rr, rot: [(x + rr * math.cos(rot + i * 2 * math.pi / 5), y + rr * math.sin(rot + i * 2 * math.pi / 5)) for i in range(5)]
    d.polygon(pent(cx, cy, 15, -math.pi / 2), fill=INK)
    for i in range(5):
        a = -math.pi / 2 + i * 2 * math.pi / 5
        px, py = cx + math.cos(a) * 34, cy + math.sin(a) * 34
        d.line([cx + math.cos(a) * 15, cy + math.sin(a) * 15, px, py], fill=INK, width=3)
        d.polygon(pent(px, py, 10, a + math.pi), fill=INK)
    bg.convert('RGB').save(os.path.join(OUT, 'feature-1024x500.png'))
    print('feature done')


screenshots('en')
screenshots('tr')
feature()
