"""finish.py: turn the renders in heavy/ into the files the site ships. Plain Python (PIL, numpy, scipy).
build.sh lists the exact command used for each shipped file.

    python3 -I finish.py sticker <render> [--as name] [--exposure --contrast --sat --bloom] [--photo --soft --grain --jpeg --cool]
        a cut-out: public/heaven/stickers/<name>.webp, longest side 480, lossy with alpha, under 45 KB, no border, no shadow
    python3 -I finish.py photo <render> --as <name> [--exposure --wb r,g,b --glare --star --smear --hot --vignette --noise ...]
        a flash snapshot from a cheap 2002 camera: public/heaven/photos/demo-everything-a-post-can-do/<name>.jpg, 640 x 480, quality 72
    python3 -I finish.py css <photo.jpg> --look flash|cyan|plain --out x.png
        a preview of a photograph under one of the page's looks (copied from src/heaven/blocks.css)
    python3 -I finish.py sheet             prototypes/pictures/sheet.png: every shipped picture at its real size on black
    python3 -I finish.py sheet-stickers    prototypes/pictures/sheet-stickers.png: each sticker with the page's white edge, tilted
    python3 -I finish.py look <name> [<name> ...] --out sheet.png [--cols 6] [--cell 300] [--bg 000000]
        a sheet of test renders to choose from
    python3 -I finish.py view <file> ...   pictures side by side on black, for checking
"""
import os, sys, io, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
HEAVY = os.path.join(HERE, 'heavy')


def load(name):
    """heavy/<name>.npy -> float32 RGBA, linear, premultiplied, top row first."""
    p = name if name.endswith('.npy') else os.path.join(HEAVY, name + '.npy')
    return np.load(p).astype(np.float32)


def srgb_oetf(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def srgb_eotf(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.04045, x / 12.92, np.power((x + 0.055) / 1.055, 2.4))


def shoulder(x, white=6.0, knee=0.55):
    """Linear up to `knee`, then a soft roll-off that reaches 1.0 at `white` (scene-linear)."""
    x = np.maximum(x, 0.0)
    t = np.clip((x - knee) / (white - knee), 0.0, 1.0)
    # the roll-off starts with slope 1 at the knee and lands flat on 1.0 at white
    p = (white - knee) / (1.0 - knee)
    y = knee + (1.0 - knee) * (1.0 - np.power(1.0 - t, p))
    return np.where(x <= knee, x, np.clip(y, 0.0, 1.0))


def scurve(v, k):
    """Contrast in display space around mid grey; k = 0 leaves the picture alone."""
    if k == 0:
        return v
    return np.clip(0.5 + (v - 0.5) * (1 + k) - k * 4 * (v - 0.5) ** 3 * 1.0, 0, 1) if k < 0 else \
        np.clip(v + k * (v - 0.5) * (1 - np.abs(2 * v - 1)) * 1.6, 0, 1)


def develop(arr, exposure=0.0, white=6.0, contrast=0.0, sat=1.0, gamma=1.0):
    """Linear premultiplied RGBA -> display-referred straight RGB (0..1) and alpha."""
    a = np.clip(arr[..., 3:4], 0.0, 1.0)
    rgb = arr[..., :3] / np.maximum(a, 1e-4)
    rgb = rgb * (2.0 ** exposure)
    v = srgb_oetf(shoulder(rgb, white))
    if gamma != 1.0:
        v = np.power(v, gamma)
    v = scurve(v, contrast)
    if sat != 1.0:
        g = (v * np.array([0.299, 0.587, 0.114])).sum(-1, keepdims=True)
        v = np.clip(g + (v - g) * sat, 0, 1)
    return v, a[..., 0]


def over(rgb, a, bg):
    bg = np.array(bg, np.float32).reshape(1, 1, 3)
    return rgb * a[..., None] + bg * (1 - a[..., None])


def to_img(v):
    return Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8))


def hexcol(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def font(size=11):
    for p in ('/System/Library/Fonts/Supplemental/Verdana.ttf', '/System/Library/Fonts/Supplemental/Tahoma.ttf',
              '/System/Library/Fonts/Helvetica.ttc'):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def cmd_look(args):
    names = [a for a in args if not a.startswith('--')]
    def o(k, d):
        return args[args.index(k) + 1] if k in args else d
    names = [n for n in names if n not in (o('--out', ''), o('--cols', ''), o('--cell', ''), o('--bg', ''), o('--exposure', ''), o('--white', ''), o('--contrast', ''))]
    cols = int(o('--cols', 6)); cell = int(o('--cell', 300)); bg = hexcol(o('--bg', '000000'))
    rows = math.ceil(len(names) / cols)
    sheet = Image.new('RGB', (cols * cell, rows * (cell + 14)), tuple(int(c * 255) for c in bg))
    d = ImageDraw.Draw(sheet)
    f = font(10)
    for i, n in enumerate(names):
        arr = load(n)
        v, a = develop(arr, float(o('--exposure', 0)), float(o('--white', 6)), float(o('--contrast', 0)))
        im = to_img(over(v, a, bg))
        im.thumbnail((cell, cell), Image.LANCZOS)
        x, y = (i % cols) * cell, (i // cols) * (cell + 14)
        sheet.paste(im, (x + (cell - im.width) // 2, y + 14 + (cell - im.height) // 2))
        d.text((x + 3, y + 1), os.path.basename(n), fill=(216, 248, 72), font=f)
    sheet.save(o('--out', 'look.png'))
    print('wrote', o('--out', 'look.png'), sheet.size)


def args_opt(args, k, d, cast=float):
    return cast(args[args.index(k) + 1]) if k in args else d


def resize_f(ch, size):
    """Resize one float channel with Lanczos."""
    return np.asarray(Image.fromarray(ch.astype(np.float32), 'F').resize(size, Image.LANCZOS), np.float32)


def bloom_inside(v, a, amount=0.25, sigma=7.0, thresh=0.86):
    """A little glow around the hottest highlights, kept inside the cut-out (the page draws its own outline)."""
    from scipy import ndimage
    lum = (v * np.array([0.299, 0.587, 0.114])).sum(-1)
    hot = np.clip((lum - thresh) / (1 - thresh), 0, 1)[..., None] * v * a[..., None]
    g = np.stack([ndimage.gaussian_filter(hot[..., c], sigma) + 0.5 * ndimage.gaussian_filter(hot[..., c], sigma * 3) for c in range(3)], -1)
    return 1 - (1 - v) * (1 - np.clip(g * amount, 0, 1))        # screen


def cut_out(v, a, size=480, pad=0):
    """Crop to the alpha bounding box and scale so the longest side is `size`. Returns straight RGBA uint8."""
    from scipy import ndimage
    ys, xs = np.where(a > 0.004)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    v, a = v[y0:y1, x0:x1], a[y0:y1, x0:x1]
    h, w = a.shape
    k = (size - 2 * pad) / max(h, w)
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    if max(nw, nh) != size - 2 * pad:
        if w >= h: nw = size - 2 * pad
        else: nh = size - 2 * pad
    pm = v * a[..., None]                                       # premultiplied, display space (as a browser blends)
    a2 = np.clip(resize_f(a, (nw, nh)), 0, 1)
    pm2 = np.stack([resize_f(pm[..., c], (nw, nh)) for c in range(3)], -1)
    a2[a2 < 1.5 / 255] = 0
    rgb = np.clip(pm2 / np.maximum(a2[..., None], 1e-4), 0, 1)
    # colour under faint and empty pixels comes from the nearest solid pixel: no dark or white fringe on any background
    solid = a2 > 0.35
    idx = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    fill = rgb[idx[0], idx[1]]
    wgt = np.clip(a2 / 0.35, 0, 1)[..., None] ** 2
    rgb = np.where(solid[..., None], rgb, rgb * wgt + fill * (1 - wgt))
    out = np.concatenate([rgb, a2[..., None]], -1)
    if pad:
        out = np.pad(out, ((pad, pad), (pad, pad), (0, 0)))
    return (out * 255 + 0.5).astype(np.uint8)


def save_webp(rgba8, path, max_bytes=44500, qmax=92, qmin=40):
    """Lossy WebP with alpha, the best quality that stays under max_bytes."""
    im = Image.fromarray(rgba8, 'RGBA')
    lo, hi, best = qmin, qmax, None
    while lo <= hi:
        q = (lo + hi) // 2
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=q, method=6, alpha_quality=100, exact=True)
        if buf.tell() <= max_bytes:
            best = (q, buf.getvalue()); lo = q + 1
        else:
            hi = q - 1
    if best is None:
        raise SystemExit('cannot get %s under %d bytes' % (path, max_bytes))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(best[1])
    print('wrote %s  %dx%d  q=%d  %d bytes' % (os.path.relpath(path, REPO), im.width, im.height, best[0], len(best[1])))


def photo_look(rgba8, soft=0.5, grain=0.02, jpeg=0, cool=0.0, seed=1):
    """Make a cut-out look as if it was cut from a snapshot: a little soft, grainy, shadows gone cool, and (jpeg > 0)
    the blocks of a camera's own JPEG. The alpha is left alone; colour under the edge is already bled outward."""
    from scipy import ndimage
    rng = np.random.default_rng(seed)
    v = rgba8[..., :3].astype(np.float32) / 255
    a = rgba8[..., 3]
    if soft > 0:
        v = np.stack([ndimage.gaussian_filter(v[..., c], soft) for c in range(3)], -1)
    if cool > 0:
        lum = (v * np.array([0.299, 0.587, 0.114], np.float32)).sum(-1, keepdims=True)
        shadow = np.array([1 - 0.16 * cool, 1 - 0.05 * cool, 1.0], np.float32)
        v = v * (shadow + (1 - shadow) * np.clip(lum * 1.15, 0, 1) ** 1.5)
    if grain > 0:
        h, w = a.shape
        g = rng.normal(0, grain, (h, w, 1)).astype(np.float32) + rng.normal(0, grain * 0.45, (h, w, 3)).astype(np.float32)
        g = np.stack([ndimage.gaussian_filter(g[..., c], 0.45) for c in range(3)], -1) * 1.6
        v = v + g * (0.35 + 0.65 * (1 - np.clip(v, 0, 1)))                  # more of it in the shadows
    out = (np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8)
    if jpeg > 0:
        buf = io.BytesIO()
        Image.fromarray(out, 'RGB').save(buf, 'JPEG', quality=int(jpeg), subsampling=2)
        out = np.asarray(Image.open(io.BytesIO(buf.getvalue())).convert('RGB'))
    return np.concatenate([out, a[..., None]], -1)


STICKERS = os.path.join(REPO, 'public', 'heaven', 'stickers')
# the editor keeps each post's photographs in a folder named after the post
PHOTOS = os.path.join(REPO, 'public', 'heaven', 'photos', 'demo-everything-a-post-can-do')


def cmd_sticker(args):
    """sticker <render name> [--as file name] [--exposure 0] [--white 6] [--contrast 0] [--sat 1] [--bloom 0] [--size 480]
    [--photo [--soft 0.5] [--grain 0.02] [--jpeg 0] [--cool 0]]"""
    name = args[0]
    out = args_opt(args, '--as', name, str)
    arr = load(name)
    v, a = develop(arr, args_opt(args, '--exposure', 0.0), args_opt(args, '--white', 6.0), args_opt(args, '--contrast', 0.0),
                   args_opt(args, '--sat', 1.0), args_opt(args, '--gamma', 1.0))
    b = args_opt(args, '--bloom', 0.0)
    if b > 0:
        v = bloom_inside(v, a, b, sigma=arr.shape[1] / 140)
    rgba = cut_out(v, a, int(args_opt(args, '--size', 480)))
    if '--photo' in args:
        rgba = photo_look(rgba, args_opt(args, '--soft', 0.5), args_opt(args, '--grain', 0.02), args_opt(args, '--jpeg', 0.0),
                          args_opt(args, '--cool', 0.0))
    save_webp(rgba, os.path.join(STICKERS, out + '.webp'))


def snapshot(lin, exposure=0.0, wb=(0.95, 1.0, 1.05), glare=0.22, smear=0.05, barrel=0.03, vignette=0.28, soft=0.6,
             noise=1.0, contrast=0.28, black=0.025, sat=1.12, blotch=1.0, sharpen=0.6, shadow_tint=(0.0, 0.012, 0.010),
             size=(640, 480), seed=7, hot_cap=30.0, star=0.0):
    """What a cheap 2002 digital camera does to a scene: `lin` is the linear render (h, w, 3), at any size with the
    shape of `size`. Returns the picture as uint8 (480, 640, 3), before its JPEG compression."""
    from scipy import ndimage
    rng = np.random.default_rng(seed)
    G = ndimage.gaussian_filter
    lin = np.maximum(lin.astype(np.float32), 0) * (2.0 ** exposure)
    H, W = lin.shape[:2]
    k = W / size[0]
    # bright things bleed: a glow around them, and the faint vertical streak of a CCD
    hot = np.clip(lin - 0.85, 0, hot_cap)
    if glare > 0:
        g = np.stack([0.55 * G(hot[..., c], 2.5 * k) + 0.30 * G(hot[..., c], 8 * k) + 0.15 * G(hot[..., c], 26 * k) for c in range(3)], -1)
        lin = lin + glare * g
    if star > 0:                                             # the rays a small aperture throws from a very bright point
        L = 34 * k
        x = np.arange(-int(4 * L), int(4 * L) + 1)
        kern = (np.exp(-np.abs(x) / L) / (2 * L)).astype(np.float32)
        rays = sum(ndimage.convolve1d(hot, kern, axis=ax, mode='constant') for ax in (0, 1))
        lin = lin + star * np.stack([G(rays[..., c], 0.8 * k) for c in range(3)], -1)
    if smear > 0:
        col = ndimage.gaussian_filter1d(hot.sum(0) / H, 1.2 * k, axis=0)
        lin = lin + smear * col[None] * np.array([1.0, 0.92, 1.0], np.float32)
    # the lens: a little soft, straight lines bow outward, colours part slightly toward the corners
    lin = np.stack([G(lin[..., c], soft * k) for c in range(3)], -1)
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    x = (xx + 0.5 - w / 2) / (w / 2)
    y = (yy + 0.5 - h / 2) / (w / 2)
    r2 = x * x + y * y
    r2max = 1 + (h / w) ** 2
    out = np.empty((h, w, 3), np.float32)
    for c, ca in enumerate((1.0012, 1.0, 0.9988)):
        f = (1 + barrel * r2) / (1 + barrel * r2max) * ca
        sx = (x * f) * (W / 2) + W / 2 - 0.5
        sy = (y * f) * (W / 2) + H / 2 - 0.5
        out[..., c] = ndimage.map_coordinates(lin[..., c], [sy, sx], order=1, mode='nearest')
    lin = out * (1 - vignette * (r2 / r2max) ** 1.3)[..., None]
    lin = lin * np.array(wb, np.float32)
    # the sensor: grain that grows with the light, plus a floor of it in the dark
    if noise > 0:
        sig = np.sqrt(0.0011 * lin + 0.0075 ** 2) * noise * np.array([1.0, 0.8, 1.45], np.float32)
        n = rng.normal(0, 1, lin.shape).astype(np.float32)
        n = 0.75 * n + 0.6 * np.stack([G(n[..., c], 0.7) for c in range(3)], -1)
        lin = lin + n * sig
    lin = np.clip(lin + np.array(shadow_tint, np.float32) * 0.2, 0, 1)                # highlights clip hard, channel by channel
    v = srgb_oetf(lin)
    v = np.clip((v - black) / (1 - black), 0, 1)
    v = scurve(v, contrast)
    yv = (v * np.array([0.299, 0.587, 0.114], np.float32)).sum(-1, keepdims=True)
    v = yv + (v - yv) * sat
    if blotch > 0:                                                                     # blotches of colour in the shadows
        cb = G(rng.normal(0, 1, (h, w)).astype(np.float32), 2.2) * 2.2
        cr = G(rng.normal(0, 1, (h, w)).astype(np.float32), 2.2) * 2.2
        amt = 0.035 * blotch * (1 - yv[..., 0]) ** 1.5
        v = v + np.stack([cr * amt, -0.5 * (cb + cr) * amt, cb * amt * 1.3], -1)
    if sharpen > 0:
        v = v + sharpen * (v - np.stack([G(v[..., c], 0.9) for c in range(3)], -1))
    return (np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8)


def save_jpeg(rgb8, path, quality=72, max_bytes=69000):
    """The camera's JPEG: quality around 72 with colour at half resolution; lowered a step at a time if the file is too big."""
    im = Image.fromarray(rgb8, 'RGB')
    q = quality
    while True:
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=q, subsampling=2, optimize=False)
        if buf.tell() <= max_bytes or q <= 50:
            break
        q -= 2
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(buf.getvalue())
    print('wrote %s  %dx%d  q=%d  %d bytes' % (os.path.relpath(path, REPO) if path.startswith(REPO) else path, im.width, im.height, q, buf.tell()))


def cmd_photo(args):
    """photo <render name> [--as file name | --out path] [--exposure 0] [--wb r,g,b] [--glare .22] [--noise 1] [--contrast .28] ..."""
    name = args[0]
    lin = load(name)[..., :3]
    f = lambda k, d: args_opt(args, k, d)
    wb = tuple(float(x) for x in args_opt(args, '--wb', '0.95,1.0,1.05', str).split(','))
    st = tuple(float(x) for x in args_opt(args, '--shadow', '0,0.012,0.010', str).split(','))
    img = snapshot(lin, f('--exposure', 0.0), wb, f('--glare', 0.22), f('--smear', 0.05), f('--barrel', 0.03), f('--vignette', 0.28),
                   f('--soft', 0.6), f('--noise', 1.0), f('--contrast', 0.28), f('--black', 0.025), f('--sat', 1.12), f('--blotch', 1.0),
                   f('--sharpen', 0.6), st, seed=int(f('--seed', 7)), hot_cap=f('--hot', 30.0), star=f('--star', 0.0))
    out = args_opt(args, '--out', None, str) or os.path.join(PHOTOS, args_opt(args, '--as', name, str) + '.jpg')
    save_jpeg(img, out, int(f('--q', 72)))


def css_look(rgb8, look):
    """What the page's own treatment does to a photograph (src/heaven/blocks.css, .photo.look-flash / .look-cyan),
    to check a picture as it will be shown. look: flash, cyan or plain."""
    v = rgb8.astype(np.float32) / 255
    h, w = v.shape[:2]
    def contrast(v, c): return (v - 0.5) * c + 0.5
    def saturate(v, s_):
        l = (v * np.array([0.213, 0.715, 0.072], np.float32)).sum(-1, keepdims=True)
        return l + (v - l) * s_
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if look == 'flash':
        v = np.clip(saturate(np.clip(contrast(v, 1.14), 0, 1), 1.12), 0, 1) * 1.04
        v = np.clip(v, 0, 1)
        # white glow: ellipse 58% x 52% at 50% 44%, alpha .17 at the centre, none from 62% of the radius
        r = np.hypot((xx / w - 0.50) / 0.58, (yy / h - 0.44) / 0.52)
        a = 0.17 * np.clip(1 - r / 0.62, 0, 1)
        v = v * (1 - a[..., None]) + a[..., None]
        # dark corners: ellipse 115% x 105% at 50% 46%, clear to 52% of the radius, then to black at alpha .55
        r = np.hypot((xx / w - 0.50) / 1.15, (yy / h - 0.46) / 1.05)
        a = 0.55 * np.clip((r - 0.52) / 0.48, 0, 1)
        v = v * (1 - a[..., None])
    elif look == 'cyan':
        v = np.clip(saturate(v, 0.7), 0, 1)
        v = np.clip(contrast(v, 1.1), 0, 1) * 1.03
        v = np.clip(v, 0, 1)
        s_ = np.array([0x10, 0xc4, 0xdc], np.float32) / 255                # soft-light with #10c4dc at 60%
        d = np.where(v <= 0.25, ((16 * v - 12) * v + 4) * v, np.sqrt(v))
        sl = np.where(s_ <= 0.5, v - (1 - 2 * s_) * v * (1 - v), v + (2 * s_ - 1) * (d - v))
        v = v * 0.4 + sl * 0.6
    return (np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8)


def cmd_css(args):
    """css <photo file> --look flash|cyan|plain --out x.png : the photograph as the page will show it."""
    im = np.asarray(Image.open(args[0]).convert('RGB'))
    out = css_look(im, args_opt(args, '--look', 'flash', str))
    Image.fromarray(out).save(args_opt(args, '--out', 'css.png', str))
    print('wrote', args_opt(args, '--out', 'css.png', str))


def css_sticker(rgba8, px=2, tilt=-4.0, dark=True):
    """A sticker as the page shows it (src/heaven/blocks.css, .sticker): four white drop-shadows of `px` make the
    die-cut edge, a dark one sits under it, and the whole is turned by `tilt` degrees. Returns an RGBA image."""
    m = 4 * px + 12
    a = np.pad(rgba8.astype(np.float32) / 255, ((m, m), (m, m), (0, 0)))
    cur = np.concatenate([a[..., :3] * a[..., 3:4], a[..., 3:4]], -1)                 # premultiplied

    def under(cur, dx, dy, color, alpha):
        sa = np.roll(cur[..., 3], (dy, dx), (0, 1)) * alpha
        sh = np.concatenate([np.array(color, np.float32)[None, None, :] * sa[..., None], sa[..., None]], -1)
        return cur + sh * (1 - cur[..., 3:4])

    for dx, dy in ((px, 0), (-px, 0), (0, px), (0, -px)):
        cur = under(cur, dx, dy, (1, 1, 1), 1.0)
    if dark:
        cur = under(cur, int(round(1.5 * px)), int(round(2.5 * px)), (0, 0, 0), 0.6)
    al = np.clip(cur[..., 3:4], 0, 1)
    out = np.concatenate([np.clip(cur[..., :3] / np.maximum(al, 1e-4), 0, 1), al], -1)
    im = Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')
    return im.rotate(-tilt, resample=Image.BICUBIC, expand=True)                      # CSS turns clockwise for positive angles


STICKER_NAMES = ['chrome-star', 'foil-star', 'chrome-blob', 'cd', 'wings', 'tape-player']
SHEETS = os.path.join(REPO, 'prototypes', 'pictures')
ACID = (216, 248, 72)


def _kb(path):
    return '%.1f KB' % (os.path.getsize(path) / 1024)


def cmd_sheet(args):
    """sheet: everything that ships, at its real size on black, with the file names -> prototypes/pictures/sheet.png"""
    f = font(13)
    photos = sorted(p for p in os.listdir(PHOTOS) if p.endswith('.jpg'))
    cw, ch, gap = 500, 500, 26
    W = max(3 * (cw + gap) + gap, 3 * (640 + gap) + gap)
    H = gap + 2 * (ch + 30 + gap) + (480 + 30 + gap)
    sheet = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(sheet)
    x0 = (W - 3 * (cw + gap) + gap) // 2
    for i, n in enumerate(STICKER_NAMES):
        path = os.path.join(STICKERS, n + '.webp')
        im = Image.open(path).convert('RGBA')
        x, y = x0 + (i % 3) * (cw + gap), gap + (i // 3) * (ch + 30 + gap)
        sheet.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2), im)
        d.text((x + 4, y + ch + 6), 'public/heaven/stickers/%s.webp   %dx%d   %s' % (n, im.width, im.height, _kb(path)), fill=ACID, font=f)
    y = gap + 2 * (ch + 30 + gap)
    x0 = (W - 3 * (640 + gap) + gap) // 2
    for i, n in enumerate(photos):
        path = os.path.join(PHOTOS, n)
        im = Image.open(path).convert('RGB')
        x = x0 + i * (640 + gap)
        sheet.paste(im, (x, y))
        d.text((x + 4, y + 480 + 6), '%s/%s   %dx%d   %s' % (os.path.relpath(PHOTOS, REPO), n, im.width, im.height, _kb(path)), fill=ACID, font=font(11))
    os.makedirs(SHEETS, exist_ok=True)
    out = os.path.join(SHEETS, 'sheet.png')
    sheet.save(out, optimize=True)
    print('wrote', os.path.relpath(out, REPO), sheet.size, _kb(out))


def cmd_sheet_stickers(args):
    """sheet-stickers: each sticker as the page will show it, with a 4 px white edge, tilted a few degrees, on black
    -> prototypes/pictures/sheet-stickers.png"""
    f = font(13)
    tilts = [-6, 4, -3, 7, -5, 3]
    cw, ch, gap = 580, 580, 20
    W, H = 3 * cw + gap * 2, 2 * (ch + 28) + gap
    sheet = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(sheet)
    for i, n in enumerate(STICKER_NAMES):
        im = css_sticker(np.asarray(Image.open(os.path.join(STICKERS, n + '.webp')).convert('RGBA')), px=int(args_opt(args, '--px', 4)), tilt=tilts[i])
        x, y = gap + (i % 3) * cw, gap // 2 + (i // 3) * (ch + 28)
        sheet.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2), im)
        d.text((x + 6, y + ch + 4), '%s.webp   tilt %+d deg' % (n, tilts[i]), fill=ACID, font=f)
    os.makedirs(SHEETS, exist_ok=True)
    out = os.path.join(SHEETS, 'sheet-stickers.png')
    sheet.save(out, optimize=True)
    print('wrote', os.path.relpath(out, REPO), sheet.size, _kb(out))


def cmd_view(args):
    """view <files...> --out x.png [--bg 000000] : the shipped files at their real size, side by side."""
    out = args_opt(args, '--out', 'view.png', str)
    bg = tuple(int(c * 255) for c in hexcol(args_opt(args, '--bg', '000000', str)))
    files = [f for f in args if f not in (out, '--out', '--bg', args_opt(args, '--bg', '', str))]
    ims = [Image.open(f).convert('RGBA') for f in files]
    W = sum(im.width + 16 for im in ims) + 16
    H = max(im.height for im in ims) + 32
    sheet = Image.new('RGB', (W, H), bg)
    x = 16
    for im in ims:
        sheet.paste(im, (x, 16), im)
        x += im.width + 16
    sheet.save(out)
    print('wrote', out, sheet.size)


if __name__ == '__main__':
    cmd = sys.argv[1]
    {'look': cmd_look, 'sticker': cmd_sticker, 'view': cmd_view, 'photo': cmd_photo, 'css': cmd_css, 'sheet': cmd_sheet,
     'sheet-stickers': cmd_sheet_stickers}[cmd](sys.argv[2:])
