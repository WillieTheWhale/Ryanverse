# Minimal SOG v2 reader / cropper / writer (positions only decoded; other attrs copied as pixels)
import json, sys, os, io, zipfile, math
import numpy as np
from PIL import Image

def load_img(path):
    im = Image.open(path); im.load()
    return np.array(im.convert('RGBA'))

def read_chunk(d):
    m = json.load(open(os.path.join(d, 'meta.json')))
    n = m['count']
    imgs = {}
    for key in ['means', 'scales', 'quats', 'sh0']:
        imgs[key] = [load_img(os.path.join(d, f)) for f in m[key]['files']]
    w, h = imgs['means'][0].shape[1], imgs['means'][0].shape[0]
    lo = imgs['means'][0].reshape(-1, 4)[:n].astype(np.uint32)
    hi = imgs['means'][1].reshape(-1, 4)[:n].astype(np.uint32)
    q = (hi[:, :3] << 8) | lo[:, :3]
    mins = np.array(m['means']['mins']); maxs = np.array(m['means']['maxs'])
    v = mins + (maxs - mins) * (q / 65535.0)
    pos = np.sign(v) * (np.exp(np.abs(v)) - 1)
    sh0 = imgs['sh0'][0].reshape(-1, 4)[:n]
    cb = np.array(m['sh0']['codebook'])
    SH_C0 = 0.28209479177387814
    rgb = 0.5 + SH_C0 * cb[sh0[:, :3]]
    alpha = sh0[:, 3] / 255.0
    sc = imgs['scales'][0].reshape(-1, 4)[:n]
    scb = np.array(m['scales']['codebook'])
    scale = np.exp(scb[sc[:, :3]])
    return m, imgs, pos, rgb, alpha, scale

def write_chunk(m, imgs, keep, out_path, drop_shn=True):
    idx = np.nonzero(keep)[0]
    n = len(idx)
    w = int(math.ceil(math.sqrt(n) / 4) * 4); h = int(math.ceil(n / w / 4) * 4)
    nm = json.loads(json.dumps(m)); nm['count'] = int(n)
    if drop_shn: nm.pop('shN', None)
    z = zipfile.ZipFile(out_path, 'w', zipfile.ZIP_STORED)
    for key in ['means', 'scales', 'quats', 'sh0']:
        for f, img in zip(m[key]['files'], imgs[key]):
            flat = img.reshape(-1, 4)[idx]
            buf = np.zeros((w * h, 4), np.uint8); buf[:n] = flat
            bio = io.BytesIO()
            Image.fromarray(buf.reshape(h, w, 4), 'RGBA').save(bio, 'WEBP', lossless=True, quality=100, method=6, exact=True)
            z.writestr(f, bio.getvalue())
    z.writestr('meta.json', json.dumps(nm))
    z.close()
    return n
