"""Cut foggy forest photographs into depth layers by brightness (in fog, darker = nearer).

python3 -I tools/build_layers.py            (run from prototypes/forest-layers)

For every scene: grade -> nearness map from luminance (+ an optional ground prior) ->
nested soft masks -> each layer's RGB is the photo with everything nearer than the
layer removed and filled by push-pull interpolation (a blurry, fog-like fill, never
copied pixels) -> WebP with alpha.  Two sizes: hi (laptop) and lo (phone).
Writes layers/scenes.json with per-layer depth for the page.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(ROOT))
FOG = np.array([0xD8, 0xD8, 0xD9], np.float32) / 255

SCENES = [
    dict(id='s1', src=os.path.join(REPO, 'assets/source/front/photos/forest/forest-spruce-fog-01.jpg'),
         crop=(0.0, 0.10, 1.0, 1.0), lift=0.36, sat=0.30, gamma=0.88,
         padtop=0.30, ground=(0.75, 0.6), cuts=[0.30, 0.55, 0.80], depths=[9.0, 6.0, 4.2, 3.0], focus=(0.5, 0.46)),
    dict(id='s2', src=os.path.join(ROOT, 'source/c23-foggy-forest.jpg'),
         crop=(0.0, 0.0, 1.0, 0.92), lift=0.22, sat=0.35, gamma=0.95,
         ground=(0.40, 1.0), cuts=[0.30, 0.52, 0.78], depths=[9.0, 6.0, 4.2, 3.0], focus=(0.5, 0.5)),
    dict(id='s3', src=os.path.join(ROOT, 'source/a47-enchanted-forest.jpg'),
         crop=(0.0, 0.0, 1.0, 1.0), lift=0.18, sat=0.35, gamma=1.0,
         ground=None, cuts=[0.30, 0.55, 0.78], depths=[9.0, 6.0, 4.2, 3.0], focus=(0.5, 0.5)),
    dict(id='s4', src=os.path.join(ROOT, 'source/a38-mist.jpg'),
         crop=(0.0, 0.0, 1.0, 1.0), lift=0.16, sat=0.45, gamma=1.0,
         ground=(0.62, 0.95), cuts=[0.30, 0.55, 0.80], depths=[9.0, 6.0, 4.2, 3.0], focus=(0.5, 0.55)),
]
RAMP = 0.11
DIL = 11
SIZES = dict(hi=dict(w=1920, q=74), lo=dict(w=1024, q=70))


def lum(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def grade(a, s):
    # desaturate, gamma, then lift everything toward the fog colour (low contrast, grey)
    L = lum(a)[..., None]
    a = L + (a - L) * s['sat']
    a = np.clip(a, 0, 1) ** s['gamma']
    a = a * (1 - s['lift']) + FOG * s['lift']
    # faint green-grey cast like the key image
    a = a * np.array([0.985, 1.0, 0.975], np.float32)
    return np.clip(a, 0, 1)


def pushpull(img, w, levels=9):
    """Fill pixels with weight 0 from weighted neighbours, coarse to fine (smooth, no copied texture)."""
    pyr = [(img * w[..., None], w)]
    for _ in range(levels):
        c, ww = pyr[-1]
        h, wd = ww.shape
        h2, w2 = (h + 1) // 2, (wd + 1) // 2
        cp = np.zeros((h2 * 2, w2 * 2, 3), np.float32); cp[:h, :wd] = c
        wp = np.zeros((h2 * 2, w2 * 2), np.float32); wp[:h, :wd] = ww
        c2 = cp.reshape(h2, 2, w2, 2, 3).sum((1, 3))
        w2_ = wp.reshape(h2, 2, w2, 2).sum((1, 3))
        pyr.append((c2, w2_))
        if min(h2, w2) < 4: break
    c, ww = pyr[-1]
    mean = c.reshape(-1, 3).sum(0) / max(ww.sum(), 1e-6)
    col = np.where((ww > 1e-4)[..., None], c / np.maximum(ww, 1e-6)[..., None], mean)
    for lvl in range(len(pyr) - 2, -1, -1):
        c, ww = pyr[lvl]
        h, wd = ww.shape
        up = np.repeat(np.repeat(col, 2, 0), 2, 1)[:h, :wd]
        up = ndi.uniform_filter(up, size=(3, 3, 1))
        here = c / np.maximum(ww, 1e-6)[..., None]
        a = np.clip(ww, 0, 1)[..., None] if lvl == 0 else np.clip(ww / (4 ** lvl) * 1.0, 0, 1)[..., None]
        col = here * a + up * (1 - a)
    return col


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def build(s, size, out):
    im = Image.open(s['src']).convert('RGB')
    W0, H0 = im.size
    x0, y0, x1, y1 = s['crop']
    im = im.crop((int(x0 * W0), int(y0 * H0), int(x1 * W0), int(y1 * H0)))
    w = size['w']; h = round(im.size[1] * w / im.size[0])
    im = im.resize((w, h), Image.LANCZOS)
    a = grade(np.asarray(im, np.float32) / 255, s)
    if s.get('padtop'):
        # more sky: extend the photo upward; whatever the top edge cut off fades up into fog
        ph = int(h * s['padtop'])
        sky = np.percentile(a[: h // 6].reshape(-1, 3), 90, axis=0)
        big = np.vstack([np.zeros((ph, w, 3), np.float32), a])
        wg = np.vstack([np.zeros((ph, w), np.float32), np.ones((h, w), np.float32)])
        ext = pushpull(big, wg)[:ph]
        r = np.linspace(1, 0, ph)[:, None, None] ** 0.6     # 1 at the very top, 0 at the photo edge
        ext = ext * (1 - r) + sky * r
        a = np.vstack([ext, a]); h = a.shape[0]
    sc = w / 1920
    L = ndi.gaussian_filter(lum(a), 1.2 * sc)
    lo, hi = np.percentile(L, 2), np.percentile(L, 99.5)
    n = np.clip((hi - L) / (hi - lo), 0, 1)
    n = 0.8 * n + 0.2 * ndi.grey_closing(n, size=(int(3 * sc) | 1, int(3 * sc) | 1))
    if s['ground']:
        gy0, gs = s['ground']
        y = np.linspace(0, 1, h)[:, None]
        n = np.maximum(n, smoothstep(gy0, gy0 + 0.3, y) * gs)
    # an object's soft fog fringe belongs to the object: take the local maximum of nearness, so a
    # trunk's pale edge goes into the trunk's layer (the matting below makes it transparent there)
    n = ndi.grey_dilation(n, size=(int(DIL * sc) | 1, int(DIL * sc) | 1))
    n = ndi.gaussian_filter(n, 2.0 * sc)
    cuts = s['cuts']; K = len(cuts) + 1
    masks = [np.ones_like(n)] + [smoothstep(c - RAMP, c + RAMP, n) for c in cuts]
    # 1) what each layer should show: the photo where nothing nearer covers it, a smooth
    #    push-pull fill (fog-like, no copied texture) under nearer layers incl. their soft rims
    targets = []
    for k in range(K):
        if k + 1 < K:
            m1 = masks[k + 1]
            wgt = np.clip(1 - ndi.maximum_filter(m1, size=int(5 * sc) | 1) * 3.0, 0, 1)
            fill = pushpull(a, wgt)
            under = smoothstep(0.0, 0.25, m1)[..., None]
            targets.append(a * (1 - under) + fill * under)
        else:
            targets.append(a)
    # 2) each layer above the back one: core colour carried out under its rim (so a moving edge
    #    carries trunk colour, not the fog that was behind it), and an alpha solved so that, at
    #    rest, layer over the composite below reproduces the target exactly (fog matting).
    comp = targets[0].copy()
    out_layers = [(targets[0], np.ones_like(n))]
    for k in range(1, K):
        T = targets[k]; m = masks[k]
        core = smoothstep(0.80, 0.98, m)
        C = pushpull(T, core)
        C = T * core[..., None] + C * (1 - core[..., None])
        d = C - comp
        num = ((T - comp) * d).sum(-1); den = (d * d).sum(-1)
        solved = np.clip(num / np.maximum(den, 1e-6), 0, 1)
        conf = smoothstep(0.0004, 0.004, den)          # colours too alike to solve: keep the mask
        alpha = m * (1 - conf) + solved * conf
        alpha = np.where(m > 0.002, alpha, 0) * smoothstep(0.0, 0.08, m)   # stay inside the band
        alpha = np.maximum(alpha, core)
        out_layers.append((C, alpha))
        comp = comp * (1 - alpha[..., None]) + C * alpha[..., None]
    err = np.abs(comp - a).mean()
    files = []
    for k, (rgb, alpha) in enumerate(out_layers):
        rgba = np.dstack([np.clip(rgb, 0, 1), alpha])
        img = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA')
        if k == 0: img = img.convert('RGB')
        fn = f"{s['id']}-{k}.webp"
        img.save(os.path.join(out, fn), 'WEBP', quality=size['q'], method=6, alpha_quality=70)
        files.append(dict(file=fn, depth=s['depths'][k]))
    print(f"  {s['id']} rest-composite error {err * 255:.2f}/255", flush=True)
    return dict(id=s['id'], w=w, h=h, focus=s['focus'], layers=files)


if __name__ == '__main__':
    only = sys.argv[1:]
    meta = {}
    for name, size in SIZES.items():
        out = os.path.join(ROOT, 'layers', name)
        os.makedirs(out, exist_ok=True)
        meta[name] = []
        for s in SCENES:
            if only and s['id'] not in only: continue
            meta[name].append(build(s, size, out))
            print(name, s['id'], flush=True)
    if not only:
        json.dump(meta, open(os.path.join(ROOT, 'layers', 'scenes.json'), 'w'), indent=1)
