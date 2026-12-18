import sys,os
from PIL import Image
d=sys.argv[1];out=sys.argv[2];ids=sys.argv[3:]
rows=[]
for sid in ids:
  ims=[]
  for k in range(4):
    im=Image.open(os.path.join(d,f'{sid}-{k}.webp')).convert('RGBA')
    bg=Image.new('RGBA',im.size,(255,0,255,255));bg.alpha_composite(im);bg.thumbnail((480,400));ims.append(bg.convert('RGB'))
  rows.append(ims)
W=480;H=max(r[0].size[1] for r in rows)
S=Image.new('RGB',(W*4,H*len(rows)),'white')
for j,r in enumerate(rows):
  for k,im in enumerate(r): S.paste(im,(k*W,j*H))
S.save(out)
