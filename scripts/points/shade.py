"""Shared helpers: turn raw surface samples into shaded colour points."""
import json, os
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
_tex = {}
def tex(path, mode):
    k = (path, mode)
    if k not in _tex: _tex[k] = np.asarray(Image.open(path).convert(mode))
    return _tex[k]
def lookup(img, uv):
    h, w = img.shape[:2]
    x = np.floor((uv[:, 0] % 1.0) * w).astype(np.int64) % w
    y = np.floor((1.0 - (uv[:, 1] % 1.0)) * h).astype(np.int64) % h
    return img[y, x]

def load_raw(raw_dir, name):
    """Returns pos (N,3 float32, Z up), nrm (N,3 float32), albedo (N,3 float32 0..1 sRGB), kind (N uint8: 0 leaf, 1 wood)."""
    z = np.load(os.path.join(raw_dir, name + '.npz')); meta = json.load(open(os.path.join(raw_dir, name + '.json')))
    pos, nrm, uv, mat = z['pos'], z['nrm'].astype(np.float32) / 127.0, z['uv'], z['mat']
    alb = np.zeros((len(pos), 3), np.float32); keep = np.ones(len(pos), bool); kind = np.ones(len(pos), np.uint8)
    for i, m in enumerate(meta['materials']):
        sel = mat == i
        if not sel.any(): continue
        if m.get('diff') and os.path.exists(m['diff']):
            alb[sel] = lookup(tex(m['diff'], 'RGB'), uv[sel]).astype(np.float32) / 255.0
        else:
            alb[sel] = (0.25, 0.22, 0.2)
        if m.get('alpha') and os.path.exists(m['alpha']):
            a = lookup(tex(m['alpha'], 'L'), uv[sel]); k = keep[sel]; k &= a > 110; keep[sel] = k
            kind[sel] = 0
    load_raw.area = float(meta.get('area', 1.0)) * float(keep.mean())      # opaque surface area in m2
    return pos[keep], nrm[keep], alb[keep], kind[keep]

def _shift(a, dx, dy):
    """b[x,y] = a[x+dx, y+dy], zero outside."""
    b = np.zeros_like(a)
    xs = slice(max(0, -dx), a.shape[0] - max(0, dx)); xd = slice(max(0, dx), a.shape[0] - max(0, -dx))
    ys = slice(max(0, -dy), a.shape[1] - max(0, dy)); yd = slice(max(0, dy), a.shape[1] - max(0, -dy))
    b[xs, ys] = a[xd, yd]
    return b

def exposure(pos, voxel=0.12, strength=1.0):
    """Cheap sky visibility per point from a voxel density grid: 0 = buried, 1 = open to the sky."""
    mn = pos.min(0) - voxel * 2
    dims = np.ceil((pos.max(0) - mn) / voxel).astype(int) + 3
    ijk = np.floor((pos - mn) / voxel).astype(np.int64)
    dens = np.zeros(dims, np.float32)
    np.add.at(dens, (ijk[:, 0], ijk[:, 1], ijk[:, 2]), 1.0)
    ref = np.percentile(dens[dens > 0], 60)
    dens = np.minimum(dens / ref, 3.0) * 0.30 * strength
    out = np.zeros(dims, np.float32); wsum = 0.0
    dirs = [((0, 0), 2.0)] + [((dx, dy), 1.0) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))] + \
           [((dx, dy), 0.6) for dx, dy in ((2, 1), (-2, -1), (1, -2), (-1, 2), (2, -2), (-2, 2))]
    for (dx, dy), w in dirs:
        T = np.zeros(dims, np.float32)
        for zc in range(dims[2] - 2, -1, -1):
            T[:, :, zc] = _shift(T[:, :, zc + 1] + dens[:, :, zc + 1], dx, dy)
        out += w * np.exp(-T); wsum += w
    for axis in (0, 1):                      # sideways openness, lower weight
        for rev in (False, True):
            d = np.flip(dens, axis) if rev else dens
            T = np.cumsum(d, axis) - d
            if rev: T = np.flip(T, axis)
            out += 0.5 * np.exp(-T * 0.6); wsum += 0.5
    out /= wsum
    return out[ijk[:, 0], ijk[:, 1], ijk[:, 2]]

def shade(alb, nrm, expo, kind, rng, frost_k=1.0, desat=0.45, gain=1.0):
    """Overcast forest light baked into the colour. Returns uint8 RGB and uint8 exposure."""
    lum = alb @ np.array([0.30, 0.59, 0.11], np.float32)
    col = alb * (1 - desat) + lum[:, None] * desat               # overcast: less saturated
    col *= np.array([0.94, 1.0, 0.97], np.float32)               # slight cool green
    up = np.clip(nrm[:, 2], 0, 1)
    light = 0.20 + 0.80 * expo ** 0.9 + 0.22 * up * expo         # sky light from above
    light *= 1.0 + 0.10 * (rng.random(len(alb), dtype=np.float32) - 0.5)
    col = col * light[:, None] * 1.25 * gain
    # hoar frost / wet highlight on the most exposed upward needles, as in the reference still
    frost = np.clip((expo - 0.55) * 2.2, 0, 1) * up * (kind == 0) * frost_k
    col = col + frost[:, None] * np.array([0.16, 0.17, 0.17], np.float32)
    col = np.clip(col, 0, 1) ** (1 / 1.0)
    return np.round(col * 255).astype(np.uint8), np.round(np.clip(expo, 0, 1) * 255).astype(np.uint8)
