"""post_lib.py: shared image helpers for the machine renders (system python: numpy, scipy, PIL)."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


def load_pass(prefix, name):
    return np.load(f'{prefix}_{name}.npy').astype(np.float32)


def load_light(prefix, ring=1.0, sigma=0.6):
    """The `light` pass plus the zenith-ring pass on the metal parts only (see render.py).
    ring = how bright the ring is. Without ring files this is just the light pass."""
    import os
    Lp = load_pass(prefix, 'light')
    if ring and os.path.exists(f'{prefix}_ring.npy'):
        Rp = load_pass(prefix, 'ring')
        m = np.load(f'{prefix}_metal.npy').astype(np.float32)
        m = gaussian_filter(m, sigma, mode='nearest')        # the render's own pixel filter is about this soft
        Lp = Lp.copy()
        Lp[..., :3] += Rp[..., :3] * (ring * m)[..., None]
    return Lp


def lin_to_srgb(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def srgb_to_lin(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def bloom(E, radii=(3.0, 9.0, 26.0), weights=(0.16, 0.14, 0.10)):
    """Glow of the lamps: sum of blurred copies of the emission pass (premultiplied rgb)."""
    out = np.zeros_like(E[..., :3])
    for r, w in zip(radii, weights):
        out += w * gaussian_filter(E[..., :3], sigma=(r, r, 0), mode='nearest')
    return out


def compose(Lp, Ep, emit=1.0, glow=1.0, exposure=1.0, emit_mask=None, glow_img=None):
    """Lights pass + lamps. Returns premultiplied linear RGBA.
    emit / glow may be scalars or per-pixel maps (H, W) so lamp states can differ by region."""
    e = Ep[..., :3]
    if np.ndim(emit):
        emit = emit[..., None]
    rgb = Lp[..., :3] + e * emit
    if glow_img is None:
        glow_img = bloom(Ep * (emit if np.ndim(emit) else emit))
    rgb = rgb + glow_img * (glow[..., None] if np.ndim(glow) else glow) * Lp[..., 3:4]
    return np.concatenate([rgb * exposure, Lp[..., 3:4]], -1)


def tone(rgb, contrast=1.0, pivot=0.18, shoulder=0.0, sat=1.0):
    """Display transform on linear rgb: optional contrast around a pivot, soft shoulder, saturation."""
    x = np.maximum(rgb, 0.0)
    if contrast != 1.0:
        x = pivot * np.power(x / pivot, contrast)
    if shoulder > 0:
        # soft clip: linear below (1 - shoulder), smooth roll-off to 1 above
        t = 1.0 - shoulder
        over = np.maximum(x - t, 0.0)
        x = np.where(x > t, t + shoulder * (1.0 - np.exp(-over / shoulder)), x)
    if sat != 1.0:
        l = (x * np.array([0.2126, 0.7152, 0.0722])).sum(-1, keepdims=True)
        x = np.maximum(l + (x - l) * sat, 0.0)
    return x


def to_image(premul, **tone_kw):
    """Premultiplied linear RGBA -> PIL RGBA (straight alpha, sRGB)."""
    a = np.clip(premul[..., 3:4], 0.0, 1.0)
    rgb = np.where(a > 1e-4, premul[..., :3] / np.maximum(a, 1e-4), 0.0)
    rgb = lin_to_srgb(tone(rgb, **tone_kw))
    out = np.concatenate([rgb, a], -1)
    return Image.fromarray((out * 255.0 + 0.5).astype(np.uint8), 'RGBA')


def on_black(img):
    bg = Image.new('RGBA', img.size, (0, 0, 0, 255))
    bg.alpha_composite(img)
    return bg.convert('RGB')
