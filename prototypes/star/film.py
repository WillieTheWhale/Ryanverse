#!/usr/bin/env python3
"""Filmstrips of the real star in the browser, through scripts/shot.mjs.

    python3 -I prototypes/star/film.py <out.png> <query> <x,y,w,h> <t0,t1,...ms> [--w 1440 --h 900 --dpr 2 --cols 8 --zoom 1 --reduced --mobile]

Each frame is one run of shot.mjs on /dev/star/?<query>&freeze=<t> (the test page stops its clock at t ms, with
every frame exactly 1/60 s, so the run repeats), cropped to the box given in CSS px, and the crops are laid in a row.
"""
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
BASE = 'http://127.0.0.1:4321/dev/star/'

def shot(query, out, w=1440, h=900, dpr=2, extra=(), sel='html[data-frozen]', wait=150):
    cmd = ['node', os.path.join(ROOT, 'scripts', 'shot.mjs'), BASE + '?' + query, out, '--w', str(w), '--h', str(h), '--dpr', str(dpr),
           '--wait', str(wait), '--quiet'] + (['--sel', sel] if sel else []) + list(extra)
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(out):
        raise SystemExit('shot failed: ' + r.stderr[-400:])

def main():
    a = sys.argv[1:]
    def opt(name, d):
        return a[a.index(name) + 1] if name in a else d
    out, query, box, times = a[0], a[1], [int(v) for v in a[2].split(',')], [int(v) for v in a[3].split(',')]
    w, h, dpr = int(opt('--w', 1440)), int(opt('--h', 900)), int(opt('--dpr', 2))
    cols, zoom = int(opt('--cols', 8)), int(opt('--zoom', 1))
    extra = [f for f in ('--reduced', '--mobile') if f in a]
    x, y, bw, bh = box
    crops = []
    with tempfile.TemporaryDirectory() as tmp:
        for t in times:
            p = os.path.join(tmp, f'f{t}.png')
            shot(f'{query}&freeze={t}', p, w, h, dpr, extra)
            im = Image.open(p).convert('RGB').crop((x * dpr, y * dpr, (x + bw) * dpr, (y + bh) * dpr))
            if zoom != 1: im = im.resize((im.width * zoom, im.height * zoom), Image.NEAREST)
            crops.append((t, im))
            print('  ', t, 'ms', flush=True)
    cw, ch = crops[0][1].size
    rows = (len(crops) + cols - 1) // cols
    sheet = Image.new('RGB', (min(cols, len(crops)) * (cw + 4) + 4, rows * (ch + 18) + 4), (30, 30, 30))
    d = ImageDraw.Draw(sheet)
    try: f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Verdana.ttf', 11)
    except Exception: f = ImageFont.load_default()
    for i, (t, im) in enumerate(crops):
        r, c = divmod(i, cols)
        sheet.paste(im, (4 + c * (cw + 4), 4 + r * (ch + 18) + 14))
        d.text((6 + c * (cw + 4), 3 + r * (ch + 18)), f'{t} ms', fill=(216, 248, 72), font=f)
    sheet.save(out); print(out, sheet.size)

if __name__ == '__main__':
    main()
