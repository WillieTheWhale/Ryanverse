#!/usr/bin/env python3
"""Looking tools for the star: contact sheets, the sheet beside the pins, filmstrips and GIFs.

    python3 -I prototypes/star/sheets.py contact  [out.png] [--scale 3] [--only walk]
    python3 -I prototypes/star/sheets.py pins     [out.png]
    python3 -I prototypes/star/sheets.py strip    [out.png]      # walk at real size, with ground travel
    python3 -I prototypes/star/sheets.py gif      [outdir]
    python3 -I prototypes/star/sheets.py turns    [out.png]      # the walk at 0, 90, 180, 270 degrees
Reads prototypes/star/out/sheet.png + frames.json (written by draw_star.py).
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(HERE, 'out')
SHOTS = os.path.join(HERE, 'shots')
CELL = 144
BLACK = (0, 0, 0)
BLUE = (0x18, 0x18, 0xA8)
FRAME_BLUE = (0x20, 0x45, 0xAC)      # what the rendered frame mostly is on screen
GREY = (0x80, 0x80, 0x80)

def load():
    sheet = Image.open(os.path.join(OUT, 'sheet.png')).convert('RGBA')
    meta = json.load(open(os.path.join(OUT, 'frames.json')))
    cols = sheet.width // CELL
    frames = []
    for n, m in enumerate(meta):
        r, c = divmod(n, cols)
        frames.append((m['pose'], sheet.crop((c * CELL, r * CELL, (c + 1) * CELL, (r + 1) * CELL)), m['ms']))
    return frames

def font(size=11):
    for p in ('/System/Library/Fonts/Supplemental/Verdana.ttf', '/Library/Fonts/Verdana.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def on(bg, im, scale=1, resample=Image.NEAREST):
    """Composite a frame over a flat colour at an integer scale."""
    if scale != 1: im = im.resize((im.width * scale, im.height * scale), resample)
    base = Image.new('RGBA', im.size, bg + (255,))
    base.alpha_composite(im)
    return base.convert('RGB')

def half(im):
    """What a 1x screen shows: the 2x frame reduced by two (box filter, premultiplied)."""
    a = np.asarray(im).astype(np.float32)
    rgb = a[..., :3] * a[..., 3:4] / 255.0
    def box(x): return (x[0::2, 0::2] + x[1::2, 0::2] + x[0::2, 1::2] + x[1::2, 1::2]) / 4
    al = box(a[..., 3:4]); rgb = box(rgb)
    out = np.concatenate([np.where(al > 0, rgb * 255.0 / np.maximum(al, 1e-6), 0), al], axis=-1)
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), 'RGBA')

def contact(out, scale=3, only=None, bgs=(BLACK, FRAME_BLUE)):
    frames = [f for f in load() if not only or f[0] in only]
    per = 8
    rows = (len(frames) + per - 1) // per
    cw, ch = CELL * scale, CELL * scale + 16
    W = per * cw
    im = Image.new('RGB', (W, rows * ch * len(bgs)), (30, 30, 30))
    d = ImageDraw.Draw(im); f = font(11)
    for b, bg in enumerate(bgs):
        for n, (pose, fr, ms) in enumerate(frames):
            r, c = divmod(n, per)
            x, y = c * cw, (b * rows + r) * ch
            im.paste(on(bg, fr, scale), (x, y + 16))
            d.text((x + 4, y + 1), f'{n} {pose} {ms}ms', fill=(220, 220, 220), font=f)
    im.save(out); print(out, im.size)

def pins(out):
    """The frames beside pins 13 and 41: the pins on the left, every frame on white paper (as a print would
    be seen) on the right, and the walk at real size on black and on the blue underneath."""
    frames = load()
    p13 = Image.open(os.path.join(ROOT, 'references/pinterest/13-yellow-star-walking.jpg')).convert('RGB')
    p41 = Image.open(os.path.join(ROOT, 'references/pinterest/41-block-print-stars.jpg')).convert('RGB')
    LW = 520
    p13 = p13.resize((LW, int(p13.height * LW / p13.width)), Image.LANCZOS)
    p41c = p41.crop((330, 760, 1080, 1140)); p41c = p41c.resize((LW, int(p41c.height * LW / p41c.width)), Image.LANCZOS)
    scale, per = 2, 6
    cw = CELL * scale
    rows = (len(frames) + per - 1) // per
    gx = LW + 40
    GW = per * cw
    H = max(20 + p13.height + 36 + p41c.height + 30, 30 + rows * cw + 30 + 2 * 80 + 30)
    im = Image.new('RGB', (gx + GW + 20, H), (255, 255, 255))
    d = ImageDraw.Draw(im); f = font(12)
    d.text((20, 6), 'pin 13 (reference, not traced)', fill=(90, 90, 90), font=f)
    im.paste(p13, (20, 24))
    d.text((20, 30 + p13.height), 'pin 41 (block print, detail)', fill=(90, 90, 90), font=f)
    im.paste(p41c, (20, 48 + p13.height))
    d.text((gx, 6), 'the star: all 24 frames, sheet pixels x2, on white', fill=(90, 90, 90), font=f)
    for n, (pose, fr, ms) in enumerate(frames):
        r, c = divmod(n, per)
        im.paste(on((255, 255, 255), fr, scale), (gx + c * cw, 24 + r * cw))
    y = 24 + rows * cw + 12
    d.text((gx, y), 'the walk at real size (72 CSS px a frame, as a 1x screen shows it) on black and on the frame blue', fill=(90, 90, 90), font=f)
    walk = [fr for pose, fr, ms in frames if pose == 'walk']
    for bi, bg in enumerate((BLACK, FRAME_BLUE)):
        strip_ = Image.new('RGB', (len(walk) * 76 + 4, 76), bg)
        for i, fr in enumerate(walk): strip_.paste(on(bg, half(fr)), (2 + i * 76, 2))
        im.paste(strip_, (gx + bi * (strip_.width + 16), y + 18))
    im.save(out); print(out, im.size)

def strip(out):
    """Walk at real size. Row 1: 2x pixels on black. Row 2: as a 1x screen shows it, on black and blue.
    Row 3: successive frames advanced by the stride, 1x, so a planted foot should stay on its spot."""
    frames = load()
    walk = [f[1] for f in frames if f[0] == 'walk']
    meta = json.load(open(os.path.join(OUT, 'meta.json'))) if os.path.exists(os.path.join(OUT, 'meta.json')) else {}
    adv = meta.get('stride', 100) / 8
    n = len(walk)
    W = n * CELL
    im = Image.new('RGB', (W, CELL + 72 * 2 + 150 + 150), BLACK)
    for i, fr in enumerate(walk):
        im.paste(on(BLACK, fr), (i * CELL, 0))
    for i, fr in enumerate(walk):
        h = half(fr)
        im.paste(on(BLACK, h), (i * 72, CELL))
        im.paste(on(FRAME_BLUE, h), (i * 72, CELL + 72))
        im.paste(on(BLUE, h), (n * 72 + i * 72, CELL + 72)) if (n * 72 + i * 72 + 72) <= W else None
    # travel strip at 2x: two cycles, each frame shifted by the advance
    y0 = CELL + 72 * 2
    lane = Image.new('RGBA', (W, 150), (0, 0, 0, 255))
    for i in range(0, 14, 1):
        fr = walk[i % n]
        x = int(round(i * adv * 4.0)) - 30   # spread out 4x so frames do not overlap much
        lane.alpha_composite(fr, (x, 3)) if 0 <= x <= W - CELL else None
    im.paste(lane.convert('RGB'), (0, y0))
    lane2 = Image.new('RGBA', (W, 150), (0, 0, 0, 255))
    d = ImageDraw.Draw(lane2)
    for i in range(0, 9):
        fr = walk[i % n]
        x = int(round(i * adv)) + 20          # true travel: onion skin of the planted foot
        tmp = Image.new('RGBA', lane2.size, (0, 0, 0, 0)); tmp.alpha_composite(fr, (x, 3))
        a = np.asarray(tmp).copy(); a[..., 3] = (a[..., 3] * (0.35 if i < 8 else 1.0)).astype(np.uint8)
        lane2.alpha_composite(Image.fromarray(a, 'RGBA'))
    im.paste(lane2.convert('RGB'), (0, y0 + 150))
    im.save(out); print(out, im.size)

def turns(out):
    frames = load()
    walk = [f[1] for f in frames if f[0] == 'walk']
    pick = [walk[0], walk[2], walk[3], walk[7]] if len(walk) >= 8 else walk[:4]
    im = Image.new('RGB', (4 * 4 * 80, 2 * 80 + 2 * 152), BLACK)
    for r, ang in enumerate((0, 90, 180, 270)):
        for c, fr in enumerate(pick):
            # CSS rotate(-90deg * edge): PIL rotates anticlockwise for positive angles
            rr = fr.rotate(ang, Image.NEAREST)
            h = half(rr)
            im.paste(on(BLACK, h), (r * 4 * 80 + c * 80 + 4, 4))
            im.paste(on(FRAME_BLUE, h), (r * 4 * 80 + c * 80 + 4, 84))
    for r, ang in enumerate((0, 90, 180, 270)):
        rr = pick[0].rotate(ang, Image.NEAREST)
        im.paste(on(BLACK, rr), (r * 4 * 80 + 4, 164))
        rr = pick[2].rotate(ang, Image.NEAREST)
        im.paste(on(FRAME_BLUE, rr), (r * 4 * 80 + 4 + 152, 164))
    im.save(out); print(out, im.size)

def real(out):
    """Every frame at real size: as a 1x screen shows it (72 px) and at 2x (144 px), on black and on the blue."""
    frames = load()
    n = len(frames); per = 12
    rows = (n + per - 1) // per
    W1, W2 = per * 72, per * 144
    im = Image.new('RGB', (max(W1 * 2 + 8, W2), rows * 72 + 8 + 2 * (rows * 144 + 8)), (40, 40, 40))
    for bi, bg in enumerate((BLACK, FRAME_BLUE)):
        for i, (pose, fr, ms) in enumerate(frames):
            r, c = divmod(i, per)
            im.paste(on(bg, half(fr)), (bi * (W1 + 8) + c * 72, r * 72))
            im.paste(on(bg, fr), (c * 144, rows * 72 + 8 + bi * (rows * 144 + 8) + r * 144))
    im.save(out); print(out, im.size)

def gif(outdir):
    """One GIF per pose at 1x and 2x on black and on the blue, and the walk travelling at its real pace
    (a frame every 7.5 CSS px, 8 frames a second), which is how the page moves it."""
    frames = load()
    os.makedirs(outdir, exist_ok=True)
    poses = {}
    for pose, fr, ms in frames: poses.setdefault(pose, []).append((fr, ms))
    for pose, fl in poses.items():
        for name, bg in (('black', BLACK), ('blue', FRAME_BLUE)):
            ims = [on(bg, half(fr)) for fr, ms in fl]
            ims2 = [on(bg, fr) for fr, ms in fl]
            durs = [ms for fr, ms in fl]
            ims[0].save(os.path.join(outdir, f'{pose}-1x-{name}.gif'), save_all=True, append_images=ims[1:], duration=durs, loop=0, disposal=2)
            ims2[0].save(os.path.join(outdir, f'{pose}-2x-{name}.gif'), save_all=True, append_images=ims2[1:], duration=durs, loop=0, disposal=2)
    walk = [fr for fr, ms in poses['walk']]
    meta = json.load(open(os.path.join(OUT, 'meta.json')))
    adv = meta['stride'] / 8                                   # sheet px a frame
    for name, bg in (('black', BLACK), ('blue', FRAME_BLUE)):
        for z, tag in ((1, '1x'), (2, '2x')):
            Wd, Hd = 420 * z, 80 * z
            out = []
            for i in range(48):
                x = -40 + i * adv / 2                         # CSS px
                lane = Image.new('RGBA', (Wd, Hd), bg + (255,))
                fr = walk[i % 8] if z == 2 else half(walk[i % 8])
                lane.alpha_composite(fr, (int(round(x * z)), 4 * z)) if -72 * z < x * z < Wd else None
                out.append(lane.convert('RGB'))
            out[0].save(os.path.join(outdir, f'walk-travelling-{tag}-{name}.gif'), save_all=True, append_images=out[1:], duration=125, loop=0, disposal=2)
    print('gifs in', outdir)

if __name__ == '__main__':
    a = sys.argv[1:]
    cmd = a[0] if a else 'contact'
    def opt(name, d):
        return a[a.index(name) + 1] if name in a else d
    pos = [x for i, x in enumerate(a[1:]) if not x.startswith('--') and not (i > 0 and a[i].startswith('--'))]
    if cmd == 'contact':
        only = opt('--only', None)
        contact(pos[0] if pos else os.path.join(OUT, 'contact.png'), int(opt('--scale', 3)), only.split(',') if only else None)
    elif cmd == 'pins': pins(pos[0] if pos else os.path.join(OUT, 'pins.png'))
    elif cmd == 'strip': strip(pos[0] if pos else os.path.join(OUT, 'strip.png'))
    elif cmd == 'turns': turns(pos[0] if pos else os.path.join(OUT, 'turns.png'))
    elif cmd == 'real': real(pos[0] if pos else os.path.join(OUT, 'real.png'))
    elif cmd == 'gif': gif(pos[0] if pos else os.path.join(OUT, 'gif'))
