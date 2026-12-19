"""mats.py: the machine's materials (see hf.mat for the channels)."""
from hf import mat, srgb

BLUE = mat('#1a48b1', metal=0.0, rough=0.24, coat=0.5, spec=0.8)          # the body: metallic machine blue
BLUE_DEEP = mat('#12309a', metal=0.0, rough=0.32, coat=0.25, spec=0.6)      # recessed blue (channels, floors)
BLUE_LIGHT = mat('#3a78e0', metal=0.5, rough=0.30, coat=0.5)      # lighter trim blue
SILVER = mat('#c4c8d0', metal=1.0, rough=0.33, aniso=0.72, tan=0.0)   # brushed along x
SILVER_V = mat('#c4c8d0', metal=1.0, rough=0.33, aniso=0.72, tan=1.0)  # brushed along y
SILVER_PLAIN = mat('#b9bdc6', metal=1.0, rough=0.42)              # bead-blasted, no direction
PEARL = mat('#cfd3da', metal=0.75, rough=0.36, coat=0.35)        # silver plastic of the handheld
CHROME = mat('#eef0f6', metal=1.0, rough=0.06)
STEEL = mat('#9aa0ac', metal=1.0, rough=0.22)                     # screws
RUBBER = mat('#0a0a0c', rough=0.72, spec=0.25)
GLASS = mat('#010203', rough=0.045, coat=1.0)
GLASS_SMOKE = mat('#010203', rough=0.045, coat=1.0, alpha=0.62)   # see-through smoked window
BLACK = mat('#050506', rough=0.5, spec=0.35)
INK_BLACK = mat('#040404', rough=0.6, spec=0.2)
INK_WHITE = mat('#e8ecf2', rough=0.55, spec=0.3)
# Lamp lenses are dark glass: unlit they only show their highlight, lit they glow by emission alone.
RED_LENS = mat('#2a0303', rough=0.08, coat=1.0, emit='#ff1a0c', emit_k=0.55)
RED_DARK = mat('#5a0404', rough=0.12, coat=1.0, emit='#ff2010', emit_k=0.15)
ACID_LENS = mat('#26320a', rough=0.12, coat=1.0, emit='#D8F848', emit_k=0.5)
ACID_PLATE = mat('#7c9c14', rough=0.14, coat=1.0, emit='#D8F848', emit_k=0.5)   # the nameplate: always lit
ACID_PAINT = mat('#D8F848', rough=0.45, spec=0.4)
BLUE_LENS = mat('#04082e', rough=0.08, coat=1.0, emit='#1c2cff', emit_k=0.45)
WHITE_LENS = mat('#d8d8d0', rough=0.2, coat=1.0, emit='#fff6e0', emit_k=0.7)
GRILLE = mat('#aab0ba', metal=1.0, rough=0.46)                    # perforated plate of the speaker grilles

# colours of the hot core of each lamp (added by Canvas.glow)
RED_CORE, ACID_CORE, BLUE_CORE = '#ff7a30', '#f4ff9c', '#5a8cff'
RED_PIPE = mat('#c01810', rough=0.32, coat=0.4)
ACID_PIPE = mat('#c4e63c', rough=0.36, coat=0.3)
