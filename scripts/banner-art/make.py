"""Builds Duka's default banner artwork and category tiles from the reference photos.
Text is NOT drawn here: the app and web draw captions over the clear left side."""
import sys, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageOps

SRC = sys.argv[1] if len(sys.argv) > 1 else ''   # folder with 1.jpg..32.jpg, a.jpg, b.jpg
OUTS = sys.argv[2:]        # folders to write banners/*.webp into

def hexrgb(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def gradient(size, c1, c2):
    """Smooth diagonal blend from c1 (top-left) to c2 (bottom-right)."""
    w, h = size
    v = Image.linear_gradient('L').resize((w, h))
    hz = Image.linear_gradient('L').rotate(90).transpose(Image.FLIP_LEFT_RIGHT).resize((w, h))
    g = Image.blend(v, hz, 0.6)
    return Image.composite(Image.new('RGB', size, hexrgb(c2)), Image.new('RGB', size, hexrgb(c1)), g)

def glow(base, center, radius, color, strength=0.55):
    w, h = base.size
    layer = Image.new('L', (w, h), 0)
    ImageDraw.Draw(layer).ellipse([center[0] - radius * 0.7, center[1] - radius * 0.7, center[0] + radius * 0.7, center[1] + radius * 0.7], fill=int(255 * strength))
    layer = layer.filter(ImageFilter.GaussianBlur(radius * 0.45))
    return Image.composite(Image.new('RGB', base.size, hexrgb(color)), base, layer)

def rings(base, center, color, alpha=40):
    over = Image.new('RGBA', base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    rgb = hexrgb(color)
    for i, r in enumerate((int(base.size[1] * 0.42), int(base.size[1] * 0.62), int(base.size[1] * 0.85))):
        d.ellipse([center[0] - r, center[1] - r, center[0] + r, center[1] + r], outline=rgb + (alpha - i * 10,), width=max(2, base.size[1] // 160))
    # dot grid, top-left of the art area
    step = base.size[1] // 18
    for y in range(step, base.size[1] // 3, step):
        for x in range(int(base.size[0] * 0.52), int(base.size[0] * 0.66), step):
            d.ellipse([x, y, x + 3, y + 3], fill=rgb + (alpha + 20,))
    return Image.alpha_composite(base.convert('RGBA'), over).convert('RGB')

def cutout(im, thresh=26):
    """Remove a near-white background connected to the photo's edges."""
    im = im.convert('RGB')
    w, h = im.size
    work = im.copy()
    key = (255, 0, 255)
    pts = [(x, 0) for x in range(0, w, 12)] + [(x, h - 1) for x in range(0, w, 12)] + [(0, y) for y in range(0, h, 12)] + [(w - 1, y) for y in range(0, h, 12)]
    for p in pts:
        px = work.getpixel(p)
        if px != key and min(px) > 205:
            ImageDraw.floodfill(work, p, key, thresh=thresh)
    r, g, b = work.split()
    keymask = ImageChops.multiply(ImageChops.multiply(r.point(lambda v: 255 if v == 255 else 0), g.point(lambda v: 255 if v == 0 else 0)), b.point(lambda v: 255 if v == 255 else 0))
    alpha = ImageOps.invert(keymask).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert('RGBA'); out.putalpha(alpha)
    return out.crop(out.getbbox())

def circle(im, inset=0.0, ring='#FFF7ED', ring_w=10):
    im = im.convert('RGB')
    s = min(im.size); l = (im.size[0] - s) // 2; t = (im.size[1] - s) // 2
    sq = im.crop((l, t, l + s, t + s))
    if inset: k = int(s * inset); sq = sq.crop((k, k, s - k, s - k)); s = sq.size[0]
    m = Image.new('L', (s, s), 0); ImageDraw.Draw(m).ellipse([0, 0, s - 1, s - 1], fill=255)
    out = Image.new('RGBA', (s + ring_w * 2, s + ring_w * 2), (0, 0, 0, 0))
    ImageDraw.Draw(out).ellipse([0, 0, s + ring_w * 2 - 1, s + ring_w * 2 - 1], fill=hexrgb(ring) + (255,))
    sq = sq.convert('RGBA'); sq.putalpha(m)
    out.alpha_composite(sq, (ring_w, ring_w))
    return out

def card(im, radius=36, border='#FBBF24', bw=6, tilt=-6):
    im = im.convert('RGBA')
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], radius, fill=255)
    im.putalpha(m)
    out = Image.new('RGBA', (im.size[0] + bw * 2, im.size[1] + bw * 2), (0, 0, 0, 0))
    ImageDraw.Draw(out).rounded_rectangle([0, 0, out.size[0] - 1, out.size[1] - 1], radius + bw, fill=hexrgb(border) + (255,))
    out.alpha_composite(im, (bw, bw))
    return out.rotate(tilt, expand=True, resample=Image.BICUBIC)

def place(base, art, cx, height_frac, shadow=True, cy_frac=0.52):
    W, H = base.size
    th = int(H * height_frac); tw = int(art.size[0] * th / art.size[1])
    if tw > W * 0.52: tw = int(W * 0.52); th = int(art.size[1] * tw / art.size[0])
    art = art.resize((tw, th), Image.LANCZOS)
    x = int(cx * W - tw / 2); y = int(H * cy_frac - th / 2)
    base = base.convert('RGBA')
    if shadow:
        sh = Image.new('RGBA', base.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse([x + tw * 0.1, y + th * 0.92, x + tw * 0.9, y + th * 1.04], fill=(0, 0, 0, 110))
        base = Image.alpha_composite(base, sh.filter(ImageFilter.GaussianBlur(H // 30)))
    base.alpha_composite(art, (max(0, x), max(0, y)))
    return base.convert('RGB')

def src(n): return Image.open(os.path.join(SRC, n))

HERO = (1200, 600); MID = (1200, 420)

def bg(size, c1, c2, glow_c, ring_c, cx=0.76):
    b = gradient(size, c1, c2)
    b = glow(b, (int(size[0] * cx), int(size[1] * 0.5)), int(size[1] * 0.62), glow_c)
    return rings(b, (int(size[0] * cx), int(size[1] * 0.5)), ring_c)

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets')
logo = Image.open(os.path.join(ASSETS, 'duka-icon-cream.png')).convert('RGBA')

BANNERS = {
    'hero-gadgets': lambda: place(bg(HERO, '#09090B', '#27272A', '#F6921E', '#F6921E'), cutout(src('b.jpg')), 0.75, 0.86),
    'hero-fashion': lambda: place(bg(HERO, '#FBBF24', '#F6921E', '#FFF7ED', '#FFF7ED'), cutout(src('18.jpg')), 0.77, 0.9),
    'hero-food': lambda: place(bg(HERO, '#5D370B', '#B45309', '#FBBF24', '#FBBF24'), circle(src('5.jpg')), 0.76, 0.84, shadow=True),
    'hero-jewelry': lambda: place(bg(HERO, '#0C0A09', '#292524', '#FBBF24', '#FBBF24'), card(src('4.jpg')), 0.76, 0.9, shadow=False),
    'mid-kitchen': lambda: place(bg(MID, '#FFF7ED', '#FCD6AA', '#FFFFFF', '#F6921E'), cutout(src('2.jpg')), 0.78, 0.92),
    'mid-sell': lambda: place(bg(MID, '#F6921E', '#B45309', '#FBBF24', '#FFF7ED'), logo, 0.8, 0.72, shadow=False),
    'mid-food': lambda: place(bg(MID, '#FBBF24', '#F6921E', '#FFF7ED', '#FFF7ED'), cutout(src('7.jpg')), 0.79, 0.95),
    'market-stores': lambda: place(bg(MID, '#18181B', '#3F3F46', '#F6921E', '#F6921E'), cutout(src('14.jpg')), 0.8, 0.95),
    'hero-bags': lambda: place(bg(HERO, '#FFF7ED', '#FDEBD7', '#FFFFFF', '#F6921E'), cutout(src('31.jpg')), 0.76, 0.86),
    'mid-tech': lambda: place(bg(MID, '#1E1B4B', '#09090B', '#F6921E', '#F6921E'), card(src('28.jpg').crop((30, 230, 736, 900)), radius=26, border='#F6921E', bw=5, tilt=-6), 0.79, 0.86, shadow=False),
    'cart-treat': lambda: place(bg(MID, '#09090B', '#5D370B', '#F6921E', '#FBBF24'), cutout(src('8.jpg')), 0.79, 0.98),
}

# Round category tiles (square photos, the app rounds them)
TILES = {
    'cat-fashion': lambda: src('17.jpg'), 'cat-shoes': lambda: src('15.jpg'), 'cat-jewelry': lambda: src('3.jpg'),
    'cat-food': lambda: src('6.jpg'), 'cat-phones': lambda: src('1.jpg').crop((0, 0, 736, 736)),
    'cat-laptops': lambda: src('9.jpg').crop((140, 0, 390, 330)), 'cat-home': lambda: src('2.jpg'),
    'cat-bags': lambda: src('31.jpg'), 'cat-watches': lambda: src('14.jpg').crop((0, 60, 679, 739)), 'cat-electronics': lambda: src('b.jpg'),
    'cat-hair': lambda: src('39.jpg').crop((90, 0, 346, 256)),
    'cat-art': lambda: src('38.jpg').crop((130, 20, 690, 580)),
    'cat-beauty': lambda: src('40.jpg').crop((30, 30, 706, 706)),
    'cat-other': lambda: src('41.jpg').crop((40, 40, 700, 700)),
}

def square(im, size=240):
    im = im.convert('RGB'); s = min(im.size)
    l = (im.size[0] - s) // 2; t = (im.size[1] - s) // 2
    return im.crop((l, t, l + s, t + s)).resize((size, size), Image.LANCZOS)

def main():
  for name, make in BANNERS.items():
      art = make()
      for o in OUTS:
          os.makedirs(o, exist_ok=True)
          art.resize((art.size[0] * 4 // 5, art.size[1] * 4 // 5), Image.LANCZOS).save(f'{o}/{name}.webp', 'WEBP', quality=82, method=6)
      print('banner', name)
  for name, make in TILES.items():
      t = square(make())
      for o in OUTS:
          t.save(f'{o}/{name}.webp', 'WEBP', quality=80, method=6)
      print('tile', name)


if __name__ == '__main__':
    main()
