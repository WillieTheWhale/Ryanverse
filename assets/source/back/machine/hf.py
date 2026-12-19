"""hf.py: a tiny 2.5D modelling kit (numpy only, plus PIL/scipy for text).

The machine is modelled as a height field z(x, y) with per-sample material channels, built from
2D signed-distance shapes. Coordinates are CSS pixels: x to the right, y DOWN (as on a web page),
z toward the viewer. `ss` is the number of samples per CSS pixel. Blender turns the arrays into a
mesh (render.py) and Cycles renders it with an orthographic camera looking straight down, so one
CSS pixel of the model is exactly `scale` pixels of the render and slices line up with the HTML.

Run with system python (`python3 -I`), not Blender's: text needs PIL and scipy.
"""
import numpy as np

# ----------------------------------------------------------------------------- helpers

def srgb(hexstr):
    """'#1818A8' -> linear RGB tuple."""
    h = hexstr.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float64) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return tuple(float(v) for v in lin)


def clamp01(x):
    return np.clip(x, 0.0, 1.0)


def smoothstep(e0, e1, x):
    t = clamp01((x - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def smoother(t):
    """C2 ease (quintic) for S-ramps: zero slope and curvature at both ends."""
    t = clamp01(t)
    return t * t * t * (t * (6.0 * t - 15.0) + 10.0)


def smin(a, b, k):
    h = clamp01(0.5 + 0.5 * (b - a) / k)
    return b + (a - b) * h - k * h * (1.0 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def rint(a, b, r):
    """Intersection of two fields with the convex corner between them rounded to radius r."""
    a2 = a + r
    b2 = b + r
    return np.minimum(np.maximum(a2, b2), 0.0) + np.hypot(np.maximum(a2, 0.0), np.maximum(b2, 0.0)) - r


def runion(a, b, r):
    """Union with the concave corner filleted to radius r."""
    return -rint(-a, -b, r)


# ----------------------------------------------------------------------------- shapes
# A shape is an object with .d(X, Y) -> signed distance (negative inside) and .bbox() -> x0,y0,x1,y1

class Shape:
    def d(self, X, Y):
        raise NotImplementedError

    def bbox(self):
        raise NotImplementedError

    def __or__(self, o):
        return Op(self, o, 'or')

    def __and__(self, o):
        return Op(self, o, 'and')

    def __sub__(self, o):
        return Op(self, o, 'sub')

    def grow(self, r):
        return Grow(self, r)


class Op(Shape):
    def __init__(self, a, b, kind, r=0.0):
        self.a, self.b, self.kind, self.r = a, b, kind, r

    def d(self, X, Y):
        da, db = self.a.d(X, Y), self.b.d(X, Y)
        if self.kind == 'or':
            return runion(da, db, self.r) if self.r else np.minimum(da, db)
        if self.kind == 'and':
            return rint(da, db, self.r) if self.r else np.maximum(da, db)
        return rint(da, -db, self.r) if self.r else np.maximum(da, -db)

    def bbox(self):
        a, b = self.a.bbox(), self.b.bbox()
        if self.kind == 'or':
            return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))
        if self.kind == 'and':
            return (max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3]))
        return a


class Grow(Shape):
    def __init__(self, s, r):
        self.s, self.r = s, r

    def d(self, X, Y):
        return self.s.d(X, Y) - self.r

    def bbox(self):
        b = self.s.bbox()
        return (b[0] - self.r, b[1] - self.r, b[2] + self.r, b[3] + self.r)


class Box(Shape):
    """Rounded rectangle. r is one radius or (top-left, top-right, bottom-right, bottom-left)."""

    def __init__(self, x0, y0, x1, y1, r=0.0):
        self.x0, self.y0, self.x1, self.y1 = float(x0), float(y0), float(x1), float(y1)
        self.r = r

    def d(self, X, Y):
        cx, cy = (self.x0 + self.x1) / 2, (self.y0 + self.y1) / 2
        hx, hy = (self.x1 - self.x0) / 2, (self.y1 - self.y0) / 2
        px, py = X - cx, Y - cy
        if isinstance(self.r, (tuple, list)):
            rtl, rtr, rbr, rbl = self.r
            r = np.where(px > 0, np.where(py > 0, rbr, rtr), np.where(py > 0, rbl, rtl))
        else:
            r = self.r
        qx = np.abs(px) - hx + r
        qy = np.abs(py) - hy + r
        return np.minimum(np.maximum(qx, qy), 0.0) + np.hypot(np.maximum(qx, 0.0), np.maximum(qy, 0.0)) - r

    def bbox(self):
        return (self.x0, self.y0, self.x1, self.y1)


class Circle(Shape):
    def __init__(self, cx, cy, r):
        self.cx, self.cy, self.r = float(cx), float(cy), float(r)

    def d(self, X, Y):
        return np.hypot(X - self.cx, Y - self.cy) - self.r

    def bbox(self):
        return (self.cx - self.r, self.cy - self.r, self.cx + self.r, self.cy + self.r)


class Ellipse(Shape):
    """First-order distance; exact enough near the outline. .k(X, Y) is the normalised radius."""

    def __init__(self, cx, cy, a, b):
        self.cx, self.cy, self.a, self.b = float(cx), float(cy), float(a), float(b)

    def k(self, X, Y):
        return np.hypot((X - self.cx) / self.a, (Y - self.cy) / self.b)

    def d(self, X, Y):
        px, py = (X - self.cx) / self.a, (Y - self.cy) / self.b
        k = np.hypot(px, py)
        g = np.hypot(px / self.a, py / self.b)
        return np.where(k > 1e-5, k * (k - 1.0) / np.maximum(g, 1e-9), -min(self.a, self.b))

    def bbox(self):
        return (self.cx - self.a, self.cy - self.b, self.cx + self.a, self.cy + self.b)


class Capsule(Shape):
    def __init__(self, x0, y0, x1, y1, r):
        self.p = (float(x0), float(y0), float(x1), float(y1))
        self.r = float(r)

    def d(self, X, Y):
        x0, y0, x1, y1 = self.p
        vx, vy = x1 - x0, y1 - y0
        L2 = vx * vx + vy * vy
        if L2 == 0:
            return np.hypot(X - x0, Y - y0) - self.r
        t = clamp01(((X - x0) * vx + (Y - y0) * vy) / L2)
        return np.hypot(X - (x0 + t * vx), Y - (y0 + t * vy)) - self.r

    def bbox(self):
        x0, y0, x1, y1 = self.p
        r = self.r
        return (min(x0, x1) - r, min(y0, y1) - r, max(x0, x1) + r, max(y0, y1) + r)


class Poly(Shape):
    """Simple polygon (list of (x, y)), optional corner rounding r (grown outward)."""

    def __init__(self, pts, r=0.0):
        self.pts = [(float(x), float(y)) for x, y in pts]
        self.r = float(r)

    def d(self, X, Y):
        n = len(self.pts)
        dmin = np.full(X.shape, 1e18, np.float64)
        inside = np.zeros(X.shape, bool)
        for i in range(n):
            ax, ay = self.pts[i]
            bx, by = self.pts[(i + 1) % n]
            ex, ey = bx - ax, by - ay
            wx, wy = X - ax, Y - ay
            t = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey))
            dx, dy = wx - ex * t, wy - ey * t
            dmin = np.minimum(dmin, dx * dx + dy * dy)
            c1 = Y >= ay
            c2 = Y < by
            c3 = ex * wy > ey * wx
            flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
            inside ^= flip
        dd = np.sqrt(dmin)
        return np.where(inside, -dd, dd) - self.r

    def bbox(self):
        xs = [p[0] for p in self.pts]
        ys = [p[1] for p in self.pts]
        return (min(xs) - self.r, min(ys) - self.r, max(xs) + self.r, max(ys) + self.r)


def star_points(cx, cy, ro, ri, n=5, rot=-90.0):
    pts = []
    for i in range(n * 2):
        a = np.radians(rot + i * 180.0 / n)
        r = ro if i % 2 == 0 else ri
        pts.append((cx + r * np.cos(a), cy + r * np.sin(a)))
    return pts


class Fn(Shape):
    """Arbitrary field from a function f(X, Y) with an explicit bbox."""

    def __init__(self, f, bbox):
        self.f, self._b = f, bbox

    def d(self, X, Y):
        return self.f(X, Y)

    def bbox(self):
        return self._b


class Grid(Shape):
    """A sampled signed-distance grid (e.g. text) placed at (x0, y0), `res` samples per px."""

    def __init__(self, sdf, x0, y0, res):
        self.sdf, self.x0, self.y0, self.res = sdf, float(x0), float(y0), float(res)

    def d(self, X, Y):
        from scipy.ndimage import map_coordinates
        u = (X - self.x0) * self.res
        v = (Y - self.y0) * self.res
        return map_coordinates(self.sdf, [v, u], order=1, mode='nearest')

    def bbox(self):
        h, w = self.sdf.shape
        return (self.x0, self.y0, self.x0 + w / self.res, self.y0 + h / self.res)


_FONTS = {}


def text_shape(text, font_path, size, x, y, anchor='lt', tracking=0.0, res=4, pad=6, italic=0.0):
    """Signed-distance shape for a line of text. `size` is the font size in CSS px.
    anchor: l/c/r + t/m/b relative to the ink box (cap height box for 'm')."""
    from PIL import Image, ImageDraw, ImageFont
    from scipy.ndimage import distance_transform_edt
    S = 8  # supersample for the mask
    key = (font_path, round(size * S))
    if key not in _FONTS:
        _FONTS[key] = ImageFont.truetype(font_path, round(size * S))
    font = _FONTS[key]
    # lay out glyph by glyph so tracking is exact
    xs, cur = [], 0.0
    for ch in text:
        xs.append(cur)
        cur += font.getlength(ch) + tracking * S
    width = cur - tracking * S
    asc, desc = font.getmetrics()
    Wm = int(width + 2 * pad * S) + 2
    Hm = int(asc + desc + 2 * pad * S) + 2
    im = Image.new('L', (Wm, Hm), 0)
    dr = ImageDraw.Draw(im)
    for ch, cx in zip(text, xs):
        dr.text((pad * S + cx, pad * S), ch, font=font, fill=255)
    if italic:
        im = im.transform(im.size, Image.AFFINE, (1, italic, -italic * Hm / 2, 0, 1, 0), resample=Image.BICUBIC)
    m = np.asarray(im, np.float32) / 255.0 > 0.5
    ys_, xs_ = np.nonzero(m)
    ink = (xs_.min(), ys_.min(), xs_.max() + 1, ys_.max() + 1)
    dist = distance_transform_edt(~m) - distance_transform_edt(m)
    # to `res` samples per px
    step = S // res
    dist = dist[::step, ::step] / S
    ink_px = [v / S for v in ink]
    ax = {'l': ink_px[0], 'c': (ink_px[0] + ink_px[2]) / 2, 'r': ink_px[2]}[anchor[0]]
    ay = {'t': ink_px[1], 'm': (ink_px[1] + ink_px[3]) / 2, 'b': ink_px[3]}[anchor[1]]
    g = Grid(dist.astype(np.float32), x - ax, y - ay, res)
    g.ink = (x - ax + ink_px[0], y - ay + ink_px[1], x - ax + ink_px[2], y - ay + ink_px[3])
    return g


# ----------------------------------------------------------------------------- materials

CH = dict(r=0, g=1, b=2, alpha=3, metal=4, rough=5, coat=6, aniso=7, er=8, eg=9, eb=10, tan=11, spec=12)
NCH = 13


def mat(color, metal=0.0, rough=0.5, coat=0.0, aniso=0.0, emit=None, emit_k=0.0, tan=0.0, alpha=1.0, spec=0.5):
    """color / emit are '#rrggbb' or linear tuples. tan: 0 = brushed along x, 1 = along y."""
    c = srgb(color) if isinstance(color, str) else color
    e = (0, 0, 0) if emit is None else (srgb(emit) if isinstance(emit, str) else emit)
    v = np.zeros(NCH, np.float32)
    v[0:3] = c
    v[3] = alpha
    v[4], v[5], v[6], v[7] = metal, rough, coat, aniso
    v[8:11] = np.array(e) * emit_k
    v[11] = tan
    v[12] = spec
    return v


# ----------------------------------------------------------------------------- canvas

class Canvas:
    def __init__(self, w, h, ss=2):
        self.w, self.h, self.ss = w, h, ss
        self.W, self.H = int(round(w * ss)) + 1, int(round(h * ss)) + 1
        self.x = np.arange(self.W, dtype=np.float64) / ss
        self.y = np.arange(self.H, dtype=np.float64) / ss
        self.z = np.zeros((self.H, self.W), np.float64)
        self.A = np.zeros((self.H, self.W, NCH), np.float32)
        self.A[..., CH['rough']] = 0.5
        self.A[..., CH['spec']] = 0.5

    # -- windows
    def win(self, bbox, margin=4.0):
        x0, y0, x1, y1 = bbox
        j0 = max(int(np.floor((x0 - margin) * self.ss)), 0)
        j1 = min(int(np.ceil((x1 + margin) * self.ss)) + 1, self.W)
        i0 = max(int(np.floor((y0 - margin) * self.ss)), 0)
        i1 = min(int(np.ceil((y1 + margin) * self.ss)) + 1, self.H)
        if j1 <= j0 or i1 <= i0:
            return None
        X, Y = np.meshgrid(self.x[j0:j1], self.y[i0:i1])
        return (slice(i0, i1), slice(j0, j1)), X, Y

    def cov(self, d, soft=1.0):
        """Anti-aliased coverage of a shape from its distance field (soft = ramp width in samples)."""
        return clamp01(0.5 - d * self.ss / soft)

    def _paint(self, sl, m, material):
        if material is None:
            return
        m = m[..., None].astype(np.float32)
        self.A[sl] = self.A[sl] * (1.0 - m) + material[None, None, :] * m

    # -- operations
    def solid(self, shape, top, r=2.0, material=None, rz=None, wall=14.0, crown=None, margin=None,
              blend=0.0, bbox=None, puff=None):
        """Raise `shape` to height `top` with a rounded top edge (horizontal radius r, vertical rz).
        crown: function (X, Y, d) -> extra height added on top (for pillowed surfaces).
        puff: if set, the whole shape is a dome: height follows sqrt profile over distance `puff`.
        blend: smooth-union radius with what is already there (concave fillet at the foot)."""
        rz = r if rz is None else rz
        w = self.win(bbox or shape.bbox(), margin if margin is not None else (top / wall + 4.0))
        if w is None:
            return
        sl, X, Y = w
        d = shape.d(X, Y)
        if puff:
            t = clamp01(-d / puff)
            body = top - rz * (1.0 - np.sqrt(np.maximum(1.0 - (1.0 - t) ** 2, 0.0)))
        else:
            t = clamp01(-d / max(r, 1e-6))
            body = top - rz * (1.0 - np.sqrt(np.maximum(1.0 - (1.0 - t) ** 2, 0.0)))
        if crown is not None:
            body = body + crown(X, Y, d)
        g = np.where(d <= 0, body, (top - rz) - d * wall + (crown(X, Y, d) if crown is not None else 0.0))
        z0 = self.z[sl].copy()
        self.z[sl] = smax(z0, g, blend) if blend else np.maximum(z0, g)
        if material is not None:
            m = self.cov(d) * clamp01((g - z0) * 4.0 + 0.5)
            self._paint(sl, m, material)

    def cut(self, shape, floor, material=None, wall=14.0, lip=0.0, rb=0.0, margin=None, bbox=None, floor_fn=None):
        """Carve a pocket down to height `floor`. lip: rounding of the top edge. rb: concave fillet at the bottom.
        floor_fn: function (X, Y, d) -> extra height added to the floor."""
        w = self.win(bbox or shape.bbox(), margin if margin is not None else 6.0)
        if w is None:
            return
        sl, X, Y = w
        d = shape.d(X, Y)
        fl = floor + (floor_fn(X, Y, d) if floor_fn is not None else 0.0)
        if rb:
            t = clamp01(-d / rb)
            fl = fl + rb * (1.0 - np.sqrt(np.maximum(1.0 - (1.0 - t) ** 2, 0.0)))
            c = np.where(d <= 0, fl, fl + d * wall)
        else:
            c = np.where(d <= 0, fl, fl + d * wall)
        z0 = self.z[sl].copy()
        self.z[sl] = smin(z0, c, lip) if lip else np.minimum(z0, c)
        if material is not None:
            m = self.cov(d) * clamp01((z0 - c) * 4.0 + 0.5)
            self._paint(sl, m, material)

    def paint(self, shape, material, soft=1.0, bbox=None, weight=1.0):
        w = self.win(bbox or shape.bbox(), 3.0)
        if w is None:
            return
        sl, X, Y = w
        self._paint(sl, self.cov(shape.d(X, Y), soft) * weight, material)

    def emboss(self, shape, height, width=1.0, material=None, bbox=None):
        """Add (height > 0) or remove (height < 0) a soft-edged relief: used for engraving and print."""
        w = self.win(bbox or shape.bbox(), abs(width) + 3.0)
        if w is None:
            return
        sl, X, Y = w
        d = shape.d(X, Y)
        self.z[sl] += height * smoothstep(width / 2, -width / 2, d)
        if material is not None:
            self._paint(sl, self.cov(d), material)

    def bead(self, shape, offset, radius, height=None, material=None, bbox=None):
        """A half-round bead following the outline of `shape` at distance `offset` inside it (offset > 0 = inside)."""
        w = self.win(bbox or shape.bbox(), radius + 3.0)
        if w is None:
            return
        sl, X, Y = w
        d = np.abs(shape.d(X, Y) + offset)
        height = radius if height is None else height
        prof = height * np.sqrt(np.maximum(1.0 - (d / radius) ** 2, 0.0))
        self.z[sl] += prof
        if material is not None:
            self._paint(sl, clamp01((radius - d) * self.ss + 0.5), material)

    def groove(self, shape, offset, width, depth, material=None, bbox=None):
        """A V/U groove following the outline of `shape` at distance `offset` inside it."""
        w = self.win(bbox or shape.bbox(), width + 3.0)
        if w is None:
            return
        sl, X, Y = w
        d = np.abs(shape.d(X, Y) + offset)
        prof = depth * (1.0 - smoothstep(0.0, width / 2.0, d))
        self.z[sl] -= prof
        if material is not None:
            self._paint(sl, clamp01((width / 2.0 - d) * self.ss + 0.5), material)

    def glow(self, shape, color, k, inner=None, lo=0.25, power=1.0, bbox=None, scale_existing=True):
        """Shape the light inside a lamp: emission falls from full at depth `inner` (px inside the outline)
        to `lo` at the rim, and an extra colour (the hot core) is added with the same falloff."""
        w = self.win(bbox or shape.bbox(), 2.0)
        if w is None:
            return
        sl, X, Y = w
        d = shape.d(X, Y)
        m = self.cov(d)
        if inner is None:
            b = shape.bbox()
            inner = min(b[2] - b[0], b[3] - b[1]) / 2
        f = lo + (1.0 - lo) * smoothstep(0.0, inner, -d) ** power
        e = self.A[sl][..., CH['er']:CH['eb'] + 1]
        if scale_existing:
            e *= (1.0 - m[..., None]) + m[..., None] * f[..., None]
        c = np.array(srgb(color) if isinstance(color, str) else color, np.float32)
        core = smoothstep(inner * 0.25, inner, -d) ** (power * 2.0)
        e += (m * core * k)[..., None] * c[None, None, :]

    def brush_streaks(self, rng, amount=0.30, color_amount=0.06):
        """Brushed-metal streaks on anisotropic metal. The noise is one-dimensional (it only varies
        across the brushing direction), so a piece that is stretched along its grain stays seamless."""
        from scipy.ndimage import gaussian_filter1d
        metal, an, t = self.A[..., CH['metal']], self.A[..., CH['aniso']], self.A[..., CH['tan']]
        m = clamp01((an - 0.2) * 4.0) * clamp01((metal - 0.5) * 4.0)

        def noise1d(n):
            a = rng.standard_normal(n)
            v = 0.7 * gaussian_filter1d(a, 0.7) + 1.0 * gaussian_filter1d(a, 3.0) + 1.6 * gaussian_filter1d(a, 14.0)
            return np.clip(v / v.std(), -2.0, 2.0).astype(np.float32)
        n = noise1d(self.H)[:, None] * (1.0 - t) + noise1d(self.W)[None, :] * t
        self.A[..., CH['rough']] *= 1.0 + amount * 0.5 * n * m
        self.A[..., 0:3] *= (1.0 + color_amount * n * m)[..., None]

    # -- output
    def save(self, path):
        np.savez(path, z=self.z.astype(np.float32), A=self.A.astype(np.float16),
                 meta=np.array([self.w, self.h, self.ss], np.float32))


# ----------------------------------------------------------------------------- small parts

def screw(cv, cx, cy, r, top, material, slot_rot=None, rng=None, kind='phillips'):
    """A pan-head screw: dome of radius r rising to `top`, with a cross or single slot."""
    c = Circle(cx, cy, r)
    cv.cut(Circle(cx, cy, r + 1.2), top - r * 0.55, wall=6.0, lip=0.8)  # countersink shadow ring
    cv.solid(c, top, r=r, rz=r * 0.42, material=material, wall=10.0, margin=3)
    rot = (rng.uniform(0, 90) if rng is not None else 20.0) if slot_rot is None else slot_rot
    a = np.radians(rot)
    L = r * 0.62
    arms = [(np.cos(a), np.sin(a))] + ([(-np.sin(a), np.cos(a))] if kind == 'phillips' else [])
    for ux, uy in arms:
        cap = Capsule(cx - ux * L, cy - uy * L, cx + ux * L, cy + uy * L, max(r * 0.13, 0.55))
        w = cv.win(cap.bbox(), 2)
        if w is None:
            continue
        sl, X, Y = w
        d = cap.d(X, Y)
        cv.z[sl] -= (r * 0.34) * smoothstep(0.5, -0.4, d)
        dark = material.copy()
        dark[0:3] *= 0.25
        dark[CH['rough']] = 0.6
        cv._paint(sl, cv.cov(d), dark)
