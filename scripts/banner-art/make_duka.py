"""Duka's own marketing banners (what the app does, not product ads).
Built from the brand kit in ./assets and the reference photos.
Text is NOT drawn here: the app and web draw captions over the clear left side.

  python3 make_duka.py <photos folder> <out folder> [<out folder> ...]
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter

import make as M
from make import HERO, MID, bg, card, circle, cutout, hexrgb, place

M.SRC = sys.argv[1]
OUTS = sys.argv[2:]
A = lambda n: Image.open(os.path.join(M.ASSETS, n)).convert('RGBA')
photo = lambda n: M.src(n)


def faint_pattern(base, alpha=26, frac=0.5):
    """Duka's market pattern, faded in on the right side only."""
    W, H = base.size
    pat = A('duka-pattern-market.png').resize((H * 2, H * 2), Image.LANCZOS).crop((0, 0, int(W * frac), H))
    a = pat.getchannel('A').point(lambda v: v * alpha // 255)
    # fade it out towards the caption side
    fade = Image.linear_gradient('L').rotate(90).resize(pat.size)
    a = Image.composite(a, Image.new('L', pat.size, 0), fade)
    pat.putalpha(a)
    out = base.convert('RGBA')
    out.alpha_composite(pat, (W - pat.size[0], 0))
    return out.convert('RGB')


def layer(base, art, cx, cy, h, rotate=0, shadow=True):
    """Put art centred at (cx, cy) as fractions of the banner, `h` tall (fraction of height)."""
    W, H = base.size
    if rotate:
        art = art.rotate(rotate, expand=True, resample=Image.BICUBIC)
    th = int(H * h)
    tw = int(art.size[0] * th / art.size[1])
    art = art.resize((tw, th), Image.LANCZOS)
    x, y = int(cx * W - tw / 2), int(cy * H - th / 2)
    out = base.convert('RGBA')
    if shadow:
        sh = Image.new('RGBA', out.size, (0, 0, 0, 0))
        m = art.getchannel('A').point(lambda v: 90 if v > 20 else 0)
        sh.paste((0, 0, 0, 255), (x + H // 60, y + H // 40), m)
        out = Image.alpha_composite(out, sh.filter(ImageFilter.GaussianBlur(H // 40)))
    out.alpha_composite(art, (x, y))
    return out


def pin(size, color='#F6921E'):
    """A map pin with the Duka mark inside."""
    w, h = size, int(size * 1.3)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = w // 2
    d.ellipse([0, 0, w - 1, w - 1], fill=hexrgb(color) + (255,))
    d.polygon([(w * 0.16, r * 1.45), (w * 0.84, r * 1.45), (w / 2, h - 1)], fill=hexrgb(color) + (255,))
    inner = int(w * 0.62)
    d.ellipse([r - inner // 2, r - inner // 2, r + inner // 2, r + inner // 2], fill=(255, 247, 237, 255))
    mark = A('duka-mark-orange-512.png')
    mark.thumbnail((int(inner * 0.62), int(inner * 0.62)), Image.LANCZOS)
    im.alpha_composite(mark, (r - mark.size[0] // 2, r - mark.size[1] // 2))
    return im


def heart(size, color='#F6921E'):
    """The classic heart curve, drawn big and scaled down for smooth edges."""
    import math
    big = size * 4
    im = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    pts = []
    for k in range(240):
        t = 2 * math.pi * k / 240
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((big / 2 + x * big / 36, big * 0.46 - y * big / 36))
    ImageDraw.Draw(im).polygon(pts, fill=hexrgb(color) + (255,))
    return im.resize((size, size), Image.LANCZOS)


def phone(shot, w=340):
    """A phone showing a reel: photo, play button, like heart."""
    h = int(w * 2.0)
    bz = max(8, w // 28)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], w // 7, fill=(17, 17, 17, 255))
    sw, sh = w - bz * 2, h - bz * 2
    s = shot.convert('RGB')
    scale = max(sw / s.size[0], sh / s.size[1])
    s = s.resize((int(s.size[0] * scale), int(s.size[1] * scale)), Image.LANCZOS)
    l, t = (s.size[0] - sw) // 2, (s.size[1] - sh) // 2
    s = s.crop((l, t, l + sw, t + sh)).convert('RGBA')
    m = Image.new('L', (sw, sh), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, sw - 1, sh - 1], w // 9, fill=255)
    # darken the bottom like a reel caption area
    grad = Image.linear_gradient('L').resize((sw, sh)).point(lambda v: max(0, v - 120) * 160 // 135)
    s = Image.composite(Image.new('RGBA', (sw, sh), (0, 0, 0, 255)), s, grad)
    s.putalpha(m)
    im.alpha_composite(s, (bz, bz))
    d = ImageDraw.Draw(im)
    pr = w // 7
    cx, cy = w // 2, h // 2
    d.ellipse([cx - pr, cy - pr, cx + pr, cy + pr], fill=(0, 0, 0, 110))
    d.polygon([(cx - pr * 0.35, cy - pr * 0.5), (cx - pr * 0.35, cy + pr * 0.5), (cx + pr * 0.55, cy)], fill=(255, 255, 255, 255))
    hh = heart(w // 7, '#FF2D55')
    im.alpha_composite(hh, (w - bz - hh.size[0] - w // 18, int(h * 0.62)))
    # caption lines
    for i, lw in enumerate((0.55, 0.38)):
        y = int(h * 0.84) + i * (w // 14)
        d.rounded_rectangle([bz + w // 14, y, bz + w // 14 + int(sw * lw), y + w // 28], w // 56, fill=(255, 255, 255, 200))
    d.rounded_rectangle([cx - w // 8, bz + w // 30, cx + w // 8, bz + w // 30 + w // 26], w // 52, fill=(0, 0, 0, 255))
    return im


def store_dot(n, size=150, ring='#FFFFFF'):
    return circle(photo(n), ring=ring, ring_w=max(4, size // 22))


def welcome():
    b = faint_pattern(bg(HERO, '#09090B', '#27272A', '#F6921E', '#F6921E'), alpha=40)
    b = layer(b, card(photo('31.jpg'), radius=30, border='#FFF7ED', bw=6, tilt=0), 0.61, 0.44, 0.56, rotate=12)
    b = layer(b, card(photo('3.jpg'), radius=30, border='#FFF7ED', bw=6, tilt=0), 0.92, 0.44, 0.56, rotate=-12)
    b = layer(b, card(photo('18.jpg'), radius=30, border='#F6921E', bw=7, tilt=0), 0.765, 0.40, 0.68)
    return layer(b, A('duka-sticker-shop-on-duka.png'), 0.765, 0.84, 0.2, rotate=-3).convert('RGB')


def nearby():
    b = bg(HERO, '#FFF7ED', '#FDEBD7', '#FFFFFF', '#F6921E', cx=0.76)
    b = layer(b, store_dot('17.jpg'), 0.6, 0.28, 0.2)
    b = layer(b, store_dot('5.jpg'), 0.93, 0.3, 0.22)
    b = layer(b, store_dot('15.jpg'), 0.62, 0.78, 0.2)
    b = layer(b, store_dot('2.jpg'), 0.92, 0.78, 0.18)
    return layer(b, pin(320), 0.765, 0.46, 0.66).convert('RGB')


def verified():
    b = faint_pattern(bg(HERO, '#F6921E', '#B45309', '#FBBF24', '#FFF7ED'), alpha=30)
    b = layer(b, A('duka-sticker-verified-store.png'), 0.765, 0.5, 0.82, rotate=-8)
    return b.convert('RGB')


def reels():
    b = bg(HERO, '#09090B', '#3F1D0B', '#F6921E', '#F6921E')
    b = layer(b, phone(photo('17.jpg'), 300), 0.655, 0.53, 0.84, rotate=8)
    b = layer(b, phone(photo('4.jpg'), 340), 0.835, 0.5, 0.9, rotate=-5)
    return b.convert('RGB')


def naija():
    b = faint_pattern(bg(HERO, '#18181B', '#09090B', '#F6921E', '#FBBF24'), alpha=55, frac=0.55)
    return layer(b, A('duka-sticker-made-in-naija.png'), 0.765, 0.5, 0.82, rotate=6).convert('RGB')


def follow():
    b = bg(MID, '#FBBF24', '#F6921E', '#FFF7ED', '#FFF7ED', cx=0.8)
    b = layer(b, store_dot('18.jpg', ring='#09090B'), 0.655, 0.56, 0.5)
    b = layer(b, store_dot('31.jpg', ring='#09090B'), 0.93, 0.56, 0.5)
    return layer(b, A('duka-sticker-new-drop.png'), 0.795, 0.48, 0.84, rotate=-10).convert('RGB')


def saved():
    b = bg(MID, '#FFF7ED', '#FCD6AA', '#FFFFFF', '#F6921E', cx=0.8)
    b = layer(b, card(photo('31.jpg'), radius=26, border='#FFFFFF', bw=6, tilt=0), 0.7, 0.5, 0.72, rotate=-8)
    b = layer(b, card(photo('17.jpg'), radius=26, border='#FFFFFF', bw=6, tilt=0), 0.9, 0.5, 0.72, rotate=7)
    return layer(b, heart(260), 0.8, 0.62, 0.46).convert('RGB')


BANNERS = {
    'duka-welcome': welcome,
    'duka-nearby': nearby,
    'duka-verified': verified,
    'duka-reels': reels,
    'duka-naija': naija,
    'duka-follow': follow,
    'duka-saved': saved,
}

if __name__ == '__main__':
    only = os.environ.get('ONLY')
    for name, fn in BANNERS.items():
        if only and name not in only.split(','):
            continue
        art = fn()
        for o in OUTS:
            os.makedirs(o, exist_ok=True)
            art.resize((art.size[0] * 4 // 5, art.size[1] * 4 // 5), Image.LANCZOS).save(f'{o}/{name}.webp', 'WEBP', quality=82, method=6)
        print('banner', name)
