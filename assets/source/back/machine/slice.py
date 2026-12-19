"""slice.py: compose the render passes and cut the machine into the slices and sprites the page uses.

    python3 -I slice.py [--prefix heavy/m] [--layout layout.json] [--out ../../../../prototypes/machine]
                        [--q 86] [--qs 82] [--keep-png] [--hh-prefix heavy/hh] [--hh-layout hh-layout.json]

Reads   <prefix>_light.npy, _ring.npy, _metal.npy, _emit.npy (from render.py) and layout.json (from machine.py).
        <prefix>p_*.npy, if there, is the same machine with every key held down (machine.py --pressed).
Writes  render/machine@2x.png            the whole frame, lamps idle (full size, for the record)
        render/machine-lit@2x.png        the same with every key lamp on
        render/machine-pressed@1x-on-black.jpg   every key held down and lit
        <out>/img/*.webp                 the slices and sprites, 2 image px per layout px
        <out>/frame.css                  GENERATED: slice backgrounds, grid tracks, the position of every live
                                         element and the lit / pressed sprites, all taken from layout.json
        <out>/layout.json                copy of the coordinates file
If heavy/hh_*.npy and hh-layout.json exist (handheld.py), it also writes render/handheld@2x.png, the three
bands of the phone device (img/hh-top, hh-mid, hh-bot), its key sprites and their rules at the end of frame.css.
It ends with a table of label contrast: every label colour against the pixels it is drawn on.

How the frame is cut (layout px, origin top left):

    x:   0 ......... LW | XC0 .............................. XC1 | ........ W
         left wing      |  hood    ramp | crest (fixed) | ramp   |  right wing
         A   fixed      |  screen  silver bezel, 9-slice         |  A   fixed
         R1  stretch y  |                                        |  R1  stretch y
         M   fixed      |  console A  CL | status (stretch) | CR |  M   fixed
         R2  stretch y  |  console B  ramp | trays (fixed) | ramp|  R2  stretch y
         B   fixed      |                                        |  B   fixed

Every slice carries BLEED extra layout px of the neighbouring picture on its right and bottom side; the
page draws it that much larger, under the next slice, so a rounding gap at a fractional zoom shows the
right pixels instead of the background.

Lamps. The base picture has every control lamp idle: dark glass. A lit sprite is the same control with
only its own lamp on, and a pressed sprite ("_down") is the control held down with its lamp on. Both fade
to transparent at the edge of their box, so the glow never ends in a hard line.
"""
import os, sys, json, subprocess, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from post_lib import load_pass, load_light, compose, bloom, to_image, on_black, srgb_to_lin


def opt(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


PREFIX = opt('--prefix', os.path.join(HERE, 'heavy', 'm'))
LAYOUT = opt('--layout', os.path.join(HERE, 'layout.json'))
OUT = os.path.abspath(opt('--out', os.path.join(HERE, '..', '..', '..', '..', 'prototypes', 'machine')))
Q = int(opt('--q', 86))
QS = int(opt('--qs', 82))          # sprites (seen for a moment, on hover or while a key is held)
KEEP_PNG = '--keep-png' in sys.argv
BLEED = 1          # layout px
S = 2              # image px per layout px

lay = json.load(open(LAYOUT))
W, H = lay['size']
c, r = lay['cols'], lay['rows']
LW, RW, XC0, XC1 = c['LW'], c['RW'], c['XC0'], c['XC1']
HT, HB, YS = r['HT'], r['HB'], r['Y_STRIP']
YA, YR1, YM, YR2 = r['Y_A'], r['Y_R1'], r['Y_M'], r['Y_R2']
HX0 = XC0 + c['RAMP_X']                 # hood: ramp | crest | ramp
HX1 = HX0 + c['CREST']
CA0, CA1 = lay['cuts_console_a']        # console strip A: CL | status middle | CR
slots = lay['slots']
TR0 = int(slots[0][0]) - 12             # console strip B: ramp | tray block | ramp
TR1 = int(slots[-1][2]) + 12
YC = H - HB                             # top of the console
sc = lay['screen']
GLASS_INSET = int(sc['glass'][0] - sc['cell'][0])      # 23: where the live screen starts inside the bezel cell
BZ_Y, BZ_X = 30, 44                     # 9-slice border of the bezel: corners hold the mitres, screws, round glass corners

# ---------------------------------------------------------------------------------------------- compose
RING = 0.95          # brightness of the zenith ring on the metal parts (render.py, post_lib.load_light)
GLOW_LIT = 1.5       # bloom of a lamp that is on
# Lamps that belong to a control: dark glass while idle, full when the pointer or the keyboard is on it.
IDLE = dict(nav=0.06, enter=0.14, lr=0.14, exit=0.30, pills=0.06, hk=0.06, hkexit=0.30, hkmenu=0.14)
LIT = dict(nav=1.45, enter=1.40, lr=0.90, exit=1.35, pills=1.25, hk=1.45, hkexit=1.35, hkmenu=1.50)
PP = PREFIX + 'p'    # the pressed machine


def grow(box, dx, dy=None):
    dy = dx if dy is None else dy
    return (box[0] - dx, box[1] - dy, box[2] + dx, box[3] + dy)


def soft_rect(shape, box, sigma, origin=(0, 0)):
    """Mask (image px) that is 1 inside `box` (layout px) and falls off over about `sigma` layout px."""
    m = np.zeros(shape, np.float32)
    x0, y0, x1, y1 = [int(round((v - o) * S)) for v, o in zip(box, origin * 2)]
    m[max(y0, 0):max(y1, 0), max(x0, 0):max(x1, 0)] = 1.0
    return gaussian_filter(m, sigma * S) if sigma else m


class Stage:
    """One render (idle or pressed geometry) and the controls on it."""

    def __init__(self, prefix, w, h, controls, rest=1.0):
        self.w, self.h, self.controls = w, h, controls
        self.L, self.E = load_light(prefix, RING), load_pass(prefix, 'emit')
        assert self.L.shape[0] == h * S and self.L.shape[1] == w * S, (self.L.shape, w, h)
        shape = self.L.shape[:2]
        self.emit_idle = np.full(shape, rest, np.float32)
        self.emit_lit = np.full(shape, rest, np.float32)
        for c_ in controls:
            m = soft_rect(shape, c_['lamp'], c_['soft'])
            self.emit_idle += m * (IDLE[c_['group']] - rest)
            self.emit_lit += m * (LIT[c_['group']] - rest)
        self.idle_lin = compose(self.L, self.E, emit=self.emit_idle, glow=1.0)
        self.idle = to_image(self.idle_lin)

    def all_lit(self):
        return to_image(compose(self.L, self.E, emit=self.emit_lit, glow=GLOW_LIT))

    def lit(self, c_, pad=64, trim=False):
        """The box of one control with only its own lamp on: idle picture plus what that lamp adds.
        trim=True fades the sprite out to the right of c_['keep'] (opaque up to the first x, gone at the
        second, layout px from the left of the box): a lamp does not change the far end of its key cap, and
        the sprite is drawn over the idle picture, so those pixels are already there. It saves a quarter."""
        bx = [int(round(v * S)) for v in c_['win']]
        x0, y0 = max(bx[0] - pad * S, 0), max(bx[1] - pad * S, 0)
        x1, y1 = min(bx[2] + pad * S, self.w * S), min(bx[3] + pad * S, self.h * S)
        sl = np.s_[y0:y1, x0:x1]
        m = soft_rect((y1 - y0, x1 - x0), c_['lamp'], c_['soft'], origin=(x0 / S, y0 / S))
        add = self.E[sl][..., :3] * (m * (LIT[c_['group']] - IDLE[c_['group']]))[..., None]
        out = self.idle_lin[sl].copy()
        out[..., :3] += add + bloom(add) * GLOW_LIT * self.L[sl][..., 3:4]
        im = feather(to_image(out).crop((bx[0] - x0, bx[1] - y0, bx[2] - x0, bx[3] - y0)), *c_['feather'])
        if trim and c_.get('keep'):
            arr = np.asarray(im).copy()
            k0, k1 = c_['keep']
            xs = (np.arange(arr.shape[1]) + 0.5) / S
            arr[..., 3] = (arr[..., 3] * np.clip((k1 - xs) / (k1 - k0), 0.0, 1.0)[None, :] + 0.5).astype(np.uint8)
            im = Image.fromarray(arr, 'RGBA')
        return im


def feather(im, fx, fy):
    """Fade the alpha of a sprite to 0 over fx / fy layout px at its edges."""
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]

    def ramp(n, f):
        d = np.minimum(np.arange(n) + 0.5, n - (np.arange(n) + 0.5))
        t = np.clip(d / max(f * S, 1e-6), 0.0, 1.0)
        return t * t * (3 - 2 * t)
    a[..., 3] *= ramp(h, fy)[:, None] * ramp(w, fx)[None, :]
    return Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8), 'RGBA')


nav = lay['nav']
CTL = []             # every control with a lamp: its sprite box (win), the area its lamp lights (lamp)
for i, k in enumerate(nav):
    w_ = k['well']
    CTL.append(dict(name='k%d' % (i + 1), group='nav', win=(w_[0] - 8, w_[1] - 3, w_[2] + 8, w_[3] + 3), lamp=tuple(w_),
                    soft=1.5, feather=(6, 3), sheet='nav', keep=(64, 80)))
CTL.append(dict(name='enter', group='enter', win=grow(lay['enter'], 8), lamp=grow(lay['enter'], 3), soft=2.0,
                feather=(6, 6), sheet='enter'))
CTL.append(dict(name='lr', group='lr', win=grow(lay['lr'], 8), lamp=grow(lay['lr'], 3), soft=2.0, feather=(6, 6), sheet='lr'))
CTL.append(dict(name='exit', group='exit', win=grow(lay['exit'], 6), lamp=grow(lay['exit'], 2), soft=1.5,
                feather=(5, 5), sheet='exit'))
for i, (pxc, pyc) in enumerate(lay['pills']):
    CTL.append(dict(name='pill%d' % (i + 1), group='pills', win=(pxc - 11.5, pyc - 10, pxc + 11.5, pyc + 10),
                    lamp=(pxc - 9.5, pyc - 6.5, pxc + 9.5, pyc + 6.5), soft=1.0, feather=(3, 3), sheet='pills'))

st = Stage(PREFIX, W, H, CTL)
base, lit = st.idle, st.all_lit()
stp = Stage(PP, W, H, CTL) if os.path.exists(PP + '_light.npy') else None
os.makedirs(os.path.join(HERE, 'render'), exist_ok=True)
base.save(os.path.join(HERE, 'render', 'machine@2x.png'), optimize=True)
lit.save(os.path.join(HERE, 'render', 'machine-lit@2x.png'), optimize=True)
on_black(base).resize((W, H), Image.LANCZOS).save(os.path.join(HERE, 'render', 'machine@1x-on-black.jpg'), quality=90)
if stp:
    pressed = stp.all_lit()
    on_black(pressed).resize((W, H), Image.LANCZOS).save(os.path.join(HERE, 'render', 'machine-pressed@1x-on-black.jpg'),
                                                         quality=90)

gx0, gy0, gx1, gy1 = sc['glass']
garr = np.asarray(base)[int(gy0 + 40) * S:int(gy1 - 40) * S, int(gx0 + 40) * S:int(gx1 - 40) * S, :3].reshape(-1, 3)
GLASS = '#%02x%02x%02x' % tuple(int(round(v)) for v in garr.mean(0))

# ---------------------------------------------------------------------------------------------- slices
# name: (x0, y0, x1, y1) in layout px
SL = dict(
    la=(0, 0, LW, YA), lr1=(0, YA, LW, YR1), lm=(0, YR1, LW, YM), lr2=(0, YM, LW, YR2), lb=(0, YR2, LW, H),
    ra=(XC1, 0, W, YA), rr1=(XC1, YA, W, YR1), rm=(XC1, YR1, W, YM), rr2=(XC1, YM, W, YR2), rb=(XC1, YR2, W, H),
    hl=(XC0, 0, HX0, HT), hc=(HX0, 0, HX1, HT), hr=(HX1, 0, XC1, HT),
    bezel=(XC0, HT, XC1, YC),
    cl=(XC0, YC, CA0, YS), cm=(CA0, YC, CA1, YS), cr=(CA1, YC, XC1, YS),
    bl=(XC0, YS, TR0, H), bc=(TR0, YS, TR1, H), br=(TR1, YS, XC1, H),
)
# sprite sheets: the box each one covers (the boxes of its controls, side by side)
kw = nav[0]['well']
SPR = dict(
    nav=(kw[0] - 8, nav[0]['well'][1] - 3, kw[2] + 8, nav[-1]['well'][3] + 3),
    enter=grow(lay['enter'], 8),
    lr=grow(lay['lr'], 8),
    exit=grow(lay['exit'], 6),
    pills=(lay['pills'][0][0] - 14, lay['pills'][0][1] - 10, lay['pills'][-1][0] + 14, lay['pills'][0][1] + 10),
)
SPR = {k: tuple(int(round(v)) for v in b) for k, b in SPR.items()}


def sheet(stage, controls, box, trim=False):
    """Sprite sheet over `box`: every control's lit box pasted where it sits."""
    x0, y0, x1, y1 = box
    out = Image.new('RGBA', (int(round((x1 - x0) * S)), int(round((y1 - y0) * S))), (0, 0, 0, 0))
    for c_ in controls:
        out.paste(stage.lit(c_, trim=trim), (int(round((c_['win'][0] - x0) * S)), int(round((c_['win'][1] - y0) * S))))
    return out


def crop(img, box, br=0, bb=0):
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    out = Image.new('RGBA', ((x1 - x0 + br) * S, (y1 - y0 + bb) * S), (0, 0, 0, 0))
    src = img.crop((x0 * S, y0 * S, min(x1 + br, W) * S, min(y1 + bb, H) * S))
    out.paste(src, (0, 0))
    return out


IMG = os.path.join(OUT, 'img')
os.makedirs(IMG, exist_ok=True)
tmp = os.path.join(HERE, 'heavy', 'slices')         # PNG and WebP are made here, then moved into img/ in one go
shutil.rmtree(tmp, ignore_errors=True)
os.makedirs(tmp)
sizes = {}


def emit_webp(name, im, q=None):
    png = os.path.join(tmp, name + '.png')
    im.save(png)
    dst = os.path.join(tmp, name + '.webp')
    subprocess.run(['cwebp', '-quiet', '-q', str(q or Q), '-m', '6', '-sharp_yuv', '-alpha_q', '100', png, '-o', dst],
                   check=True)
    sizes[name] = os.path.getsize(dst)


bleed = {}
for name, (x0, y0, x1, y1) in SL.items():
    br = BLEED if x1 < W else 0
    bb = BLEED if y1 < H else 0
    bleed[name] = (br, bb)
    im = crop(base, (x0, y0, x1, y1), br, bb)
    if name == 'bezel':                 # the glass is drawn by the page: knock the middle out
        a = np.asarray(im).copy()
        a[(BZ_Y + 2) * S:(y1 - y0 - BZ_Y - 2) * S, (BZ_X + 2) * S:(x1 - x0 - BZ_X - 2) * S] = 0
        im = Image.fromarray(a, 'RGBA')
    emit_webp(name, im)
DOWN = set()                         # sheets that have a pressed version
for name, box in SPR.items():
    cs = [c_ for c_ in CTL if c_['sheet'] == name]
    emit_webp(name + '_lit', sheet(st, cs, box, trim=True), q=QS)
    if stp and name != 'pills':
        emit_webp(name + '_down', sheet(stp, cs, box), q=QS)
        DOWN.add(name)

# ---------------------------------------------------------------------------------------------- frame.css
px = lambda v: ('%g' % round(float(v), 2)) + 'px'
css = []
A = css.append
A('/* GENERATED by assets/source/back/machine/slice.py from layout.json. Do not edit by hand. */')
A(':root{')
A('  --m-w0:%d; --m-h0:%d;' % (W, H))
A('  --lw:%s; --rw:%s; --ht:%s; --hb:%s;' % (px(LW), px(RW), px(HT), px(HB)))
A('  --wing-a:%s; --wing-m:%s; --wing-b:%s;' % (px(YA), px(YM - YR1), px(H - YR2)))
A('  --hood-ramp:%s; --crest:%s;' % (px(c['RAMP_X']), px(c['CREST'])))
A('  --con-a:%s; --con-b:%s; --con-cl:%s; --con-cr:%s; --trays:%s;'
  % (px(YS - YC), px(H - YS), px(CA0 - XC0), px(XC1 - CA1), px(TR1 - TR0)))
A('  --bz-y:%s; --bz-x:%s; --glass-inset:%s; --glass-radius:%s; --glass:%s;'
  % (px(BZ_Y), px(BZ_X), px(GLASS_INSET), px(sc['radius']), GLASS))
A('  --status-l:%s; --status-r:%s;' % (px(lay['status'][0] - XC0), px(XC1 - lay['status'][2])))
A('}')
A('.s{position:relative;min-width:0;min-height:0}')
A('.s::before{content:"";position:absolute;z-index:0;inset:0 -%dpx -%dpx 0;background:no-repeat 0 0/100%% 100%%;'
  'pointer-events:none}' % (BLEED, BLEED))
for name in SL:
    if name == 'bezel':
        continue
    br, bb = bleed[name]
    extra = ''
    if not br:
        extra += 'right:0;'
    if not bb:
        extra += 'bottom:0;'
    A('.s-%s::before{%sbackground-image:url(img/%s.webp)}' % (name, extra, name))
A('.bezel{position:absolute;inset:0 -%dpx -%dpx 0;border-style:solid;border-color:transparent;'
  'border-width:%s %s %s %s;border-image:url(img/bezel.webp) %d %d %d %d stretch;pointer-events:none}'
  % (BLEED, BLEED, px(BZ_Y), px(BZ_X + BLEED), px(BZ_Y + BLEED), px(BZ_X),
     BZ_Y * S, (BZ_X + BLEED) * S, (BZ_Y + BLEED) * S, BZ_X * S))


def place(sel, box, origin, extra=''):
    x0, y0, x1, y1 = box
    A('%s{position:absolute;left:%s;top:%s;width:%s;height:%s;%s}'
      % (sel, px(x0 - origin[0]), px(y0 - origin[1]), px(x1 - x0), px(y1 - y0), extra))


def layers(sel, name, size, scope='.machine'):
    """Background of a sprite box: the lit sheet, and under it (drawn at size 0, so it is already loaded
    when it is needed) the pressed sheet. While the control is held down the two swap."""
    wh = '%s %s' % (px(size[0]), px(size[1]))
    if name in DOWN:
        A('%s::before{background-image:url(img/%s_lit.webp),url(img/%s_down.webp);background-size:%s,0 0}'
          % (sel, name, name, wh))
        A('%s %s:active::before{opacity:1;background-size:0 0,%s}' % (scope, sel, wh))
    else:
        A('%s::before{background-image:url(img/%s_lit.webp);background-size:%s}' % (sel, name, wh))


def sprite(sel, name, box):
    """`sel`::before is a box that shows the sprite sheet `name` over the element at `box`."""
    sx0, sy0, sx1, sy1 = SPR[name]
    x0, y0, x1, y1 = box
    A('%s::before{left:%s;top:%s;width:%s;height:%s}' % (sel, px(sx0 - x0), px(sy0 - y0), px(sx1 - sx0), px(sy1 - sy0)))
    layers(sel, name, (sx1 - sx0, sy1 - sy0))


o_lm, o_ra, o_rm, o_rb = (0, YR1), (XC1, 0), (XC1, YR1), (XC1, YR2)
o_hc, o_cl, o_cr, o_bc = (HX0, 0), (XC0, YC), (CA1, YC), (TR0, YS)
sx0, sy0, sx1, sy1 = SPR['nav']
for i, k in enumerate(nav):
    w = k['well']
    place('.key.k%d' % (i + 1), w, o_lm)
    A('.key.k%d::before{left:%s;top:%s;width:%s;height:%s;background-position:0 %s}'
      % (i + 1, px(sx0 - w[0]), px(-3), px(sx1 - sx0), px(w[3] - w[1] + 6), px(-(w[1] - 3 - sy0))))
layers('.key', 'nav', (sx1 - sx0, sy1 - sy0))
k0 = nav[0]
A('.key .lbl{position:absolute;left:%s;top:%s;width:%s;height:%s}'
  % (px(k0['label'][0] - k0['well'][0]), px(k0['label'][1] - k0['well'][1]),
     px(k0['label'][2] - k0['label'][0]), px(k0['label'][3] - k0['label'][1])))
place('.counter', lay['counter'], o_ra)
place('.bay', lay['bay'], o_rm)
place('.conn', lay['connection'], o_rb)
place('.plate', lay['nameplate'], o_hc)
place('.urgent', lay['urgent'], o_hc)
p = lay['pills']
place('.pills', (p[0][0] - 14, p[0][1] - 10, p[-1][0] + 14, p[0][1] + 10), o_hc)
for i, (pxc, pyc) in enumerate(p):
    A('.pills i:nth-child(%d){left:%s;background-position:%s 0}' % (i + 1, px(pxc - 11.5 - (p[0][0] - 14)),
                                                                   px(-(pxc - 11.5 - (p[0][0] - 14)))))
A('.pills i{position:absolute;top:0;width:23px;height:20px;background-image:url(img/pills_lit.webp);'
  'background-size:%s %s}' % (px(SPR['pills'][2] - SPR['pills'][0]), px(SPR['pills'][3] - SPR['pills'][1])))
place('.enter', lay['enter'], o_cl)
sprite('.enter', 'enter', lay['enter'])
place('.lr', lay['lr'], o_cr)
sprite('.lr', 'lr', lay['lr'])
place('.exit', lay['exit'], o_cr)
sprite('.exit', 'exit', lay['exit'])
A('.status{position:absolute;left:var(--status-l);right:var(--status-r);top:%s;height:%s}'
  % (px(lay['status'][1] - YC), px(lay['status'][3] - lay['status'][1])))
for i, s_ in enumerate(slots):
    place('.slot.t%d' % (i + 1), s_, o_bc)

# ---------------------------------------------------------------------------------------------- handheld
# The phone layout's device (handheld.py): three bands, the middle one stretched, and its six keys.
HH_PREFIX = opt('--hh-prefix', os.path.join(HERE, 'heavy', 'hh'))
HH_LAYOUT = opt('--hh-layout', os.path.join(HERE, 'hh-layout.json'))
hst = hstp = hh = None
if os.path.exists(HH_PREFIX + '_light.npy') and os.path.exists(HH_LAYOUT):
    hh = json.load(open(HH_LAYOUT))
    HW, HHh = hh['size']
    TOPB, MIDB, BOTB = hh['bands']['TOP'], hh['bands']['MID'], hh['bands']['BOT']
    HCTL = []
    for i, k in enumerate(hh['keys']):
        w_ = k['well']
        grp = 'hkexit' if 'jewel' not in k else 'hkmenu' if k['name'] == 'menu' else 'hk'
        HCTL.append(dict(name='hk%d' % (i + 1), group=grp, win=grow(w_, 4), lamp=tuple(w_), soft=1.5, feather=(3, 3),
                         sheet='hh-keys', keep=None if grp == 'hkexit' else (72, 88)))
    hst = Stage(HH_PREFIX, HW, HHh, HCTL, rest=0.8)
    him = hst.idle
    him.save(os.path.join(HERE, 'render', 'handheld@2x.png'), optimize=True)
    on_black(hst.all_lit()).save(os.path.join(HERE, 'render', 'handheld-lit@2x.jpg'), quality=90)
    ha = np.asarray(him).astype(np.float32)
    # MID is uniform from top to bottom by construction: average the rendered rows into one clean strip
    row = ha[(TOPB + 6) * S:(TOPB + MIDB - 6) * S].mean(0, keepdims=True)
    mid = Image.fromarray(np.repeat(np.clip(row + 0.5, 0, 255).astype(np.uint8), 8, 0), 'RGBA')
    top = np.asarray(him.crop((0, 0, HW * S, TOPB * S)))
    top = np.concatenate([top, np.repeat(np.asarray(mid)[:1], BLEED * S, 0)], 0)       # bleed: one px of MID
    emit_webp('hh-top', Image.fromarray(top, 'RGBA'))
    emit_webp('hh-mid', mid, q=92)
    emit_webp('hh-bot', him.crop((0, (TOPB + MIDB) * S, HW * S, HHh * S)))
    # key sprites: one sheet with every key lit, one with every key held down and lit
    wins = np.array([c_['win'] for c_ in HCTL])
    KB = (int(wins[:, 0].min()), int(wins[:, 1].min()), int(wins[:, 2].max()), int(wins[:, 3].max()))
    emit_webp('hh-keys_lit', sheet(hst, HCTL, KB, trim=True), q=QS)
    if os.path.exists(HH_PREFIX + 'p_light.npy'):
        hstp = Stage(HH_PREFIX + 'p', HW, HHh, HCTL, rest=0.8)
        emit_webp('hh-keys_down', sheet(hstp, HCTL, KB), q=QS)
        on_black(hstp.all_lit()).save(os.path.join(HERE, 'render', 'handheld-pressed@2x.jpg'), quality=90)
    g = hh['glass']
    yb = TOPB + MIDB
    A('/* ---- handheld (hh-layout.json) ---- */')
    A(':root{--hh-w:%s;--hh-top:%s;--hh-bot:%s;--hh-gx:%s;--hh-gt:%s;--hh-gb:%s;--hh-gr:%s}'
      % (px(HW), px(TOPB), px(BOTB), px(g[0]), px(TOPB - g[1]), px(g[3] - yb), px(hh['glass_radius'])))
    place('.hh-lcd', hh['lcd'], (0, 0))
    for i, (k, c_) in enumerate(zip(hh['keys'], HCTL)):
        w = k['well']
        place('.hk%d' % (i + 1), w, (0, yb))
        lb = k['label']
        A('.hk%d span{left:%s;top:%s;width:%s;height:%s}'
          % (i + 1, px(lb[0] - w[0]), px(lb[1] - w[1]), px(lb[2] - lb[0]), px(lb[3] - lb[1])))
        wn = c_['win']
        A('.hh-pad .hk%d::before{left:%s;top:%s;width:%s;height:%s;background-position:%s %s}'
          % (i + 1, px(wn[0] - w[0]), px(wn[1] - w[1]), px(wn[2] - wn[0]), px(wn[3] - wn[1]),
             px(-(wn[0] - KB[0])), px(-(wn[1] - KB[1]))))
    # the rendered lamp replaces the glow that handheld.css draws
    ksz = '%s %s' % (px(KB[2] - KB[0]), px(KB[3] - KB[1]))
    if hstp:
        A('.hh-pad .hk::before{border-radius:0;mix-blend-mode:normal;background-repeat:no-repeat;'
          'background-image:url(img/hh-keys_lit.webp),url(img/hh-keys_down.webp);background-size:%s,0 0}' % ksz)
        A('.hh-pad .hk:active::before{background-size:0 0,%s}' % ksz)
        A('.hh-pad .hk:active{filter:none}')
    else:
        A('.hh-pad .hk::before{border-radius:0;mix-blend-mode:normal;background-repeat:no-repeat;'
          'background-image:url(img/hh-keys_lit.webp);background-size:%s}' % ksz)
    shutil.copyfile(HH_LAYOUT, os.path.join(OUT, 'hh-layout.json'))

# move the new images in and take the stale ones out: the folder is never left half written
for name in sizes:
    os.replace(os.path.join(tmp, name + '.webp'), os.path.join(IMG, name + '.webp'))
for f in os.listdir(IMG):
    if f.endswith('.webp') and f[:-5] not in sizes:
        os.remove(os.path.join(IMG, f))
open(os.path.join(OUT, 'frame.css'), 'w').write('\n'.join(css) + '\n')
shutil.copyfile(LAYOUT, os.path.join(OUT, 'layout.json'))
if not KEEP_PNG:
    shutil.rmtree(tmp)

# ---------------------------------------------------------------------------------------------- label contrast
# The colours are the ones prototypes/machine/polish.css sets. Each label is checked against the pixels under
# its text (the middle of its box) in three pictures: lamps idle, lamps lit, keys held down. Worst case = the
# 5 % of pixels closest in luminance to the label.
INK, WHITE, RED_INK = '#0b0e14', '#ffffff', '#2a0200'


def lum_hex(hx):
    return float((srgb_to_lin(np.array([int(hx[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0) * [0.2126, 0.7152, 0.0722]).sum())


def under(img, box):
    x0, y0, x1, y1 = [int(round(v * S)) for v in box]
    a = np.asarray(img)[y0:y1, x0:x1].astype(np.float32) / 255.0
    rgb = a[..., :3] * a[..., 3:4]                                   # over black
    return (srgb_to_lin(rgb) * [0.2126, 0.7152, 0.0722]).sum(-1).ravel()


def ratio(a, b):
    return (max(a, b) + 0.05) / (min(a, b) + 0.05)


def text_band(box, half_h, inset):
    cy = (box[1] + box[3]) / 2
    return (box[0] + inset, cy - half_h, box[2] - inset, cy + half_h)


rows = []


def check(name, colour, img, band, state):
    if img is None:
        return
    y, lc = under(img, band), lum_hex(colour)
    worst = np.percentile(y, 5) if lc < y.mean() else np.percentile(y, 95)
    rows.append((name, state, colour, ratio(lc, y.mean()), ratio(lc, worst)))


press_all = stp.all_lit() if stp else None
for i, k in enumerate(nav):
    bnd = text_band((k['label'][0] + 5, k['label'][1], k['label'][2] - 30, k['label'][3]), 6, 0)
    for state, img in (('idle', base), ('lit', lit), ('down', press_all)):
        check('key k%d' % (i + 1), INK, img, bnd, state)
cx, cy = (lay['enter'][0] + lay['enter'][2]) / 2, (lay['enter'][1] + lay['enter'][3]) / 2
check('ENTER', WHITE, base, (cx - 22, cy - 6, cx + 22, cy + 6), 'idle')
check('ENTER', RED_INK, lit, (cx - 22, cy - 6, cx + 22, cy + 6), 'lit')
check('ENTER', RED_INK, press_all, (cx - 22, cy - 6, cx + 22, cy + 6), 'down')
cx, cy = (lay['lr'][0] + lay['lr'][2]) / 2, (lay['lr'][1] + lay['lr'][3]) / 2
check('LR', WHITE, base, (cx - 9, cy - 6, cx + 9, cy + 6), 'idle')
check('LR', WHITE, lit, (cx - 9, cy - 6, cx + 9, cy + 6), 'lit')
check('LR', WHITE, press_all, (cx - 9, cy - 6, cx + 9, cy + 6), 'down')
cx, cy = (lay['exit'][0] + lay['exit'][2]) / 2, (lay['exit'][1] + lay['exit'][3]) / 2
check('EXIT', WHITE, base, (cx - 26, cy - 7, cx + 26, cy + 7), 'idle')
check('EXIT', RED_INK, lit, (cx - 26, cy - 7, cx + 26, cy + 7), 'lit')
check('EXIT', RED_INK, press_all, (cx - 26, cy - 7, cx + 26, cy + 7), 'down')
if hst:
    hlit, hdown = hst.all_lit(), (hstp.all_lit() if hstp else None)
    for i, k in enumerate(hh['keys']):
        lb = k['label']
        if 'jewel' in k:
            bnd = text_band(lb, 10, 5)
            for state, img in (('idle', hst.idle), ('lit', hlit), ('down', hdown)):
                check('phone %s' % k['name'], INK, img, bnd, state)
        else:
            bnd = text_band(lb, 8, 16)
            check('phone exit', WHITE, hst.idle, bnd, 'idle')
            check('phone exit', RED_INK, hlit, bnd, 'lit')
            check('phone exit', RED_INK, hdown, bnd, 'down')
caps = np.concatenate([under(base, text_band((k['label'][0] + 5, k['label'][1], k['label'][2] - 30, k['label'][3]), 6, 0))
                       for k in nav])
print('key caps: mean luminance %.2f. The old white label (#f3f6ff) on them would be %.1f : 1'
      % (caps.mean(), ratio(lum_hex('#f3f6ff'), caps.mean())))
print('label contrast (colour on the pixels under the text; mean, worst 5 %)')
for name, state, colour, m_, w_ in rows:
    print('  %-16s %-5s %s  %5.1f : 1   %5.1f : 1 %s' % (name, state, colour, m_, w_, '' if w_ >= 4.5 else '  <-- below 4.5'))

tot = sum(sizes.values())
for k, v in sizes.items():
    print('%-10s %7.1f KB' % (k, v / 1024))
print('glass colour', GLASS)
print('TOTAL %d files, %.1f KiB = %.1f kB (q=%d, sprites q=%d)' % (len(sizes), tot / 1024, tot / 1000, Q, QS))
