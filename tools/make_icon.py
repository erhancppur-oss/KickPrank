"""Draws the app icon: a football flying at an open window where a grumpy neighbour is shouting.

  python tools/make_icon.py
Writes store/icon-512.png, the adaptive-icon layers and legacy mipmaps.
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'app', 'src', 'main', 'res')
INK = (27, 15, 34)


def lerp(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def background(S):
    im = Image.new('RGBA', (S, S))
    d = ImageDraw.Draw(im)
    top, mid, bot = (40, 120, 235), (120, 200, 255), (255, 214, 120)
    for y in range(S):
        t = y / S
        c = lerp(top, mid, t / 0.6) if t < 0.6 else lerp(mid, bot, (t - 0.6) / 0.4)
        d.line([(0, y), (S, y)], fill=c + (255,))
    rays = Image.new('RGBA', (S, S))
    rd = ImageDraw.Draw(rays)
    cx, cy = S * 0.5, S * 0.5
    for i in range(18):
        a0, a1 = i / 18 * 2 * math.pi, (i + 0.5) / 18 * 2 * math.pi
        rd.polygon([(cx, cy), (cx + math.cos(a0) * S, cy + math.sin(a0) * S), (cx + math.cos(a1) * S, cy + math.sin(a1) * S)], fill=(255, 255, 255, 40))
    im = Image.alpha_composite(im, rays)
    # apartment facade in the lower part
    d = ImageDraw.Draw(im)
    d.rectangle([0, S * 0.7, S, S], fill=(242, 214, 168, 255))
    d.rectangle([0, S * 0.68, S, S * 0.715], fill=(248, 240, 224, 255))
    for x in (0.12, 0.42, 0.72):
        X = x * S
        d.rectangle([X, S * 0.77, X + S * 0.16, S * 0.95], fill=(90, 120, 160, 255), outline=INK + (255,), width=max(2, S // 140))
        d.rectangle([X - S * 0.06, S * 0.77, X - S * 0.005, S * 0.95], fill=(63, 154, 106, 255))
        d.rectangle([X + S * 0.165, S * 0.77, X + S * 0.22, S * 0.95], fill=(63, 154, 106, 255))
    return im


def football(R, rot):
    """Per-pixel truncated-icosahedron football of radius R (pixels), RGBA."""
    t = (1 + 5 ** 0.5) / 2
    V = np.array([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], float)
    V /= np.linalg.norm(V, axis=1)[:, None]
    F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
    H = np.array([V[a] + V[b] + V[c] for a, b, c in F]); H /= np.linalg.norm(H, axis=1)[:, None]
    n = 2 * R
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    x = (xx + 0.5 - R) / R; y = (R - yy - 0.5) / R
    r2 = x * x + y * y
    inside = r2 <= 1
    z = np.sqrt(np.clip(1 - r2, 0, 1))
    P = np.stack([x, y, z], -1)
    a, b = rot
    Rx = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Ry = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Q = P @ (Rx @ Ry).T
    ap = np.arccos(np.clip(Q @ V.T, -1, 1)) / 0.86
    ah = np.arccos(np.clip(Q @ H.T, -1, 1))
    allang = np.concatenate([ap, ah], -1)
    srt = np.sort(allang, -1)
    isP = np.argmin(allang, -1) < 12
    seam = (srt[..., 1] - srt[..., 0]) < 0.05
    col = np.where(isP[..., None], np.array([30, 30, 38], float), np.array([250, 250, 246], float))
    col = np.where(seam[..., None], np.array([90, 90, 100], float), col)
    # toon-ish shading: light from the upper left
    L = np.array([-0.5, 0.6, 0.62]); L /= np.linalg.norm(L)
    sh = np.clip(P @ L, 0, 1)
    k = np.where(sh > 0.75, 1.08, np.where(sh > 0.35, 0.92, 0.7))
    col = np.clip(col * k[..., None], 0, 255)
    spec = (sh > 0.97)
    col[spec] = [255, 255, 255]
    rgba = np.zeros((n, n, 4), np.uint8)
    rgba[..., :3] = col.astype(np.uint8)
    rgba[..., 3] = np.where(inside, 255, 0)
    return Image.fromarray(rgba)


def foreground(S, full):
    im = Image.new('RGBA', (S, S))
    d = ImageDraw.Draw(im)
    L = lambda v: v * S
    P = lambda x, y: (x * S, y * S)
    w = max(2, int(L(0.018)))
    # open window with shutters (upper right) and a furious neighbour
    wx0, wy0, wx1, wy1 = 0.52, 0.2, 0.8, 0.5
    if full:
        wx0, wy0, wx1, wy1 = 0.56, 0.12, 0.88, 0.46
    d.rectangle([P(wx0 - 0.08, wy0), P(wx0 - 0.01, wy1)], fill=(63, 154, 106, 255), outline=INK + (255,), width=w)
    d.rectangle([P(wx1 + 0.01, wy0), P(wx1 + 0.08, wy1)], fill=(63, 154, 106, 255), outline=INK + (255,), width=w)
    d.rectangle([P(wx0, wy0), P(wx1, wy1)], fill=(255, 226, 160, 255), outline=INK + (255,), width=w)
    # neighbour: big head, angry brows, moustache, shaking fist
    hx, hy, hr = (wx0 + wx1) / 2 + 0.01, wy0 + (wy1 - wy0) * 0.56, (wx1 - wx0) * 0.3
    d.ellipse([P(hx - hr, hy - hr), P(hx + hr, hy + hr)], fill=(242, 201, 160, 255), outline=INK + (255,), width=w)
    d.chord([P(hx - hr, hy - hr * 1.02), P(hx + hr, hy + hr * 0.3)], 180, 360, fill=(90, 90, 100, 255))
    for s in (-1, 1):
        ex = hx + s * hr * 0.38
        d.ellipse([P(ex - hr * 0.16, hy - hr * 0.1), P(ex + hr * 0.16, hy + hr * 0.2)], fill=(255, 255, 255, 255), outline=INK + (255,), width=max(1, w // 2))
        d.ellipse([P(ex - hr * 0.06, hy + hr * 0.0), P(ex + hr * 0.06, hy + hr * 0.12)], fill=INK + (255,))
        d.line([P(ex - s * hr * 0.25, hy - hr * 0.1), P(ex + s * hr * 0.22, hy - hr * 0.34)], fill=INK + (255,), width=int(w * 1.3))
    d.ellipse([P(hx - hr * 0.45, hy + hr * 0.22), P(hx + hr * 0.45, hy + hr * 0.5)], fill=(42, 26, 20, 255))
    d.ellipse([P(hx - hr * 0.22, hy + hr * 0.48), P(hx + hr * 0.22, hy + hr * 0.78)], fill=(106, 16, 32, 255), outline=INK + (255,), width=max(1, w // 2))
    fx, fy = hx + hr * 1.25, hy - hr * 0.4
    d.ellipse([P(fx - hr * 0.3, fy - hr * 0.3), P(fx + hr * 0.3, fy + hr * 0.3)], fill=(242, 201, 160, 255), outline=INK + (255,), width=w)
    # shout bubble
    bx, by = (wx0 - 0.02, wy0 - 0.06) if not full else (wx0 - 0.04, wy0 - 0.02)
    d.ellipse([P(bx - 0.13, by - 0.07), P(bx + 0.1, by + 0.06)], fill=(255, 255, 255, 255), outline=INK + (255,), width=w)
    d.polygon([P(bx + 0.04, by + 0.04), P(bx + 0.1, by + 0.11), P(bx + 0.08, by + 0.03)], fill=(255, 255, 255, 255))
    for i, ch in enumerate('!!!'):
        cx = bx - 0.06 + i * 0.05
        d.rectangle([P(cx - 0.008, by - 0.045), P(cx + 0.008, by + 0.012)], fill=(255, 59, 92, 255))
        d.ellipse([P(cx - 0.01, by + 0.022), P(cx + 0.01, by + 0.042)], fill=(255, 59, 92, 255))
    # motion streaks
    bx0, by0 = (0.38, 0.6) if not full else (0.34, 0.6)
    for k in range(4):
        o = k * 0.045
        d.line([P(bx0 - 0.3 - o * 0.3, by0 + 0.2 + o), P(bx0 - 0.1, by0 + 0.03 + o * 0.6)], fill=(255, 255, 255, 220), width=int(L(0.022)))
    # the football
    R = int(L(0.19 if not full else 0.22))
    ball = football(R, (0.5, 0.7))
    shadow = Image.new('RGBA', (S, S)); sd = ImageDraw.Draw(shadow)
    sd.ellipse([P(bx0 - R / S + 0.02, by0 - R / S + 0.03), P(bx0 + R / S + 0.02, by0 + R / S + 0.03)], fill=(0, 0, 0, 90))
    im = Image.alpha_composite(im, shadow.filter(ImageFilter.GaussianBlur(S / 120)))
    ring = Image.new('RGBA', (S, S)); rd = ImageDraw.Draw(ring)
    rd.ellipse([P(bx0 - R / S - 0.012, by0 - R / S - 0.012), P(bx0 + R / S + 0.012, by0 + R / S + 0.012)], fill=INK + (255,))
    im = Image.alpha_composite(im, ring)
    im.alpha_composite(ball, (int(L(bx0) - R), int(L(by0) - R)))
    # impact burst at the kick point
    d = ImageDraw.Draw(im)
    sx, sy = (0.2, 0.84) if not full else (0.12, 0.86)
    pts = []
    for i in range(16):
        a = i / 16 * 2 * math.pi
        r = 0.09 if i % 2 == 0 else 0.05
        pts.append(P(sx + math.cos(a) * r, sy + math.sin(a) * r * 0.8))
    d.polygon(pts, fill=(255, 211, 77, 255))
    d.line(pts + [pts[0]], fill=INK + (255,), width=max(2, int(L(0.01))))
    return im


def scale_center(im, f):
    S = im.size[0]
    n = int(S * f)
    out = Image.new('RGBA', (S, S))
    out.paste(im.resize((n, n), Image.LANCZOS), ((S - n) // 2, (S - n) // 2))
    return out


def main():
    os.makedirs(os.path.join(ROOT, 'store'), exist_ok=True)
    big = 1024
    store = Image.alpha_composite(background(big), foreground(big, full=True))
    store.convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(ROOT, 'store', 'icon-512.png'))
    # adaptive layers (432px = 108dp @ xxxhdpi); keep the art inside the 66% safe zone
    nod = os.path.join(RES, 'drawable-nodpi')
    os.makedirs(nod, exist_ok=True)
    fg = scale_center(foreground(big, full=False), 0.78).resize((432, 432), Image.LANCZOS)
    fg.save(os.path.join(nod, 'ic_launcher_fg.png'))
    background(432).convert('RGB').save(os.path.join(nod, 'ic_launcher_bg.png'))
    icon = Image.alpha_composite(background(big), scale_center(foreground(big, full=False), 0.78))
    sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    for k, v in sizes.items():
        dd = os.path.join(RES, 'mipmap-' + k)
        os.makedirs(dd, exist_ok=True)
        icon.convert('RGB').resize((v, v), Image.LANCZOS).save(os.path.join(dd, 'ic_launcher.png'))
    print('icons written')


main()
