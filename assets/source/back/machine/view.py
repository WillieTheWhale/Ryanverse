"""view.py: quick look at a render:  python3 -I view.py <prefix> <out.png> [emit] [glow] [exposure] [ring]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from post_lib import *
prefix, out = sys.argv[1], sys.argv[2]
emit = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
glow = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
expo = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
ring = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
L, E = load_light(prefix, ring), load_pass(prefix, 'emit')
img = to_image(compose(L, E, emit=emit, glow=glow, exposure=expo))
on_black(img).save(out)
print(out, img.size)
