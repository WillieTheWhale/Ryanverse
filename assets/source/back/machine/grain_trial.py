"""grain_trial.py: the two grain overlays that were tried on the frame and NOT kept.

    python3 -I grain_trial.py <out-folder>        # writes grain.css and dither.css there

Neither file is loaded by the page. To look at one, inject it while taking a screenshot (from the repo root):

    node prototypes/machine/shots.mjs 1180x700 --css <out-folder>/grain.css  --out <somewhere>
    node prototypes/machine/shots.mjs 1180x700 --css <out-folder>/dither.css --out <somewhere>

Both lay a neutral grey tile over the frame slices and the bezel with the "overlay" blend, masked by the
slice's own alpha, so the screen glass, the live text and the page behind the frame are untouched:

    grain.css    random luminance grain, sigma 3 % of full scale, a 128 px tile (an 11 kB PNG; the file is 20 kB)
    dither.css   4 x 4 Bayer matrix, +-10 %, drawn at 4 screen px whatever the zoom (86 bytes)

The verdict, and the crops it was made from, are in prototypes/machine/README.md and
prototypes/machine/shots/compare/5-grain-*.png. Desktop frame only: the handheld was not part of the trial.
"""
import base64, io, os, sys
import numpy as np
from PIL import Image

SLICES = 'la lr1 lm lr2 lb ra rr1 rm rr2 rb hl hc hr cl cm cr bl bc br'.split()


def data_uri(a):
    """a: floats 0..1, 0.5 = no change under the overlay blend."""
    b = io.BytesIO()
    Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8), 'L').save(b, 'PNG', optimize=True)
    return 'url(data:image/png;base64,%s)' % base64.b64encode(b.getvalue()).decode(), len(b.getvalue())


def css(tile, size):
    rules = [':root{--grain:%s}' % tile]              # the tile once, not once per slice
    for n in SLICES:
        rules.append(
            '.s-%s::before{background-image:var(--grain),url(img/%s.webp);background-size:%s,100%% 100%%;'
            'background-repeat:repeat,no-repeat;background-blend-mode:overlay,normal;'
            '-webkit-mask:url(img/%s.webp) 0 0/100%% 100%% no-repeat;mask:url(img/%s.webp) 0 0/100%% 100%% no-repeat}'
            % (n, n, size, n, n))
    # the bezel is a border-image: cover its border area only, not the glass inside it
    rules.append(
        '.bezel::after{content:"";position:absolute;inset:-30px -45px -31px -44px;padding:30px 45px 31px 44px;'
        'background:var(--grain) 0 0/%s;mix-blend-mode:overlay;pointer-events:none;'
        '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);'
        '-webkit-mask-composite:xor;mask-composite:exclude}' % size)
    return '\n'.join(rules) + '\n'


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    rng = np.random.default_rng(3)
    tile, n = data_uri(0.5 + 0.03 * rng.standard_normal((128, 128)))
    open(os.path.join(out, 'grain.css'), 'w').write(css(tile, '128px 128px'))
    print('grain.css   tile %d bytes' % n)
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 15.0
    tile, n = data_uri(0.5 + 0.10 * (bayer - 0.5) * 2)
    open(os.path.join(out, 'dither.css'), 'w').write(css(tile, 'calc(4px/var(--s,1)) calc(4px/var(--s,1))'))
    print('dither.css  tile %d bytes' % n)
