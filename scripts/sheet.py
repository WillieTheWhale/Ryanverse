#!/usr/bin/env python3
"""Contact sheet:  python3 -I scripts/sheet.py OUT.jpg IMG [IMG ...] [--cols 6] [--cell 220] [--bg 30]
Labels each cell with the file name. Animated images show their first frame."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
args = sys.argv[1:]
def opt(name, default):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return int(v)
    return default
cols = opt('--cols', 6); cell = opt('--cell', 220); bg = opt('--bg', 30)
out, files = args[0], args[1:]
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 13)
rows = (len(files) + cols - 1) // cols
im = Image.new('RGB', (cols * cell, rows * (cell + 18)), (bg, bg, bg)); d = ImageDraw.Draw(im)
for i, f in enumerate(files):
    try:
        a = Image.open(f)
        if getattr(a, 'is_animated', False): a.seek(0)
        a = a.convert('RGBA'); a.thumbnail((cell - 8, cell - 8), Image.LANCZOS)
        x = (i % cols) * cell; y = (i // cols) * (cell + 18)
        chk = Image.new('RGBA', a.size, (120, 120, 120, 255)); chk.alpha_composite(a)
        im.paste(chk.convert('RGB'), (x + (cell - a.width) // 2, y + 18 + (cell - a.height) // 2))
        d.text((x + 3, y + 2), os.path.basename(f)[:int(cell / 7)], fill=(255, 230, 60), font=font)
    except Exception as e:
        print('skip', f, e, file=sys.stderr)
im.save(out, quality=85); print(out, len(files))
