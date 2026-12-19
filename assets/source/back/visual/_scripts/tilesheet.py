import sys,os
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]; files=sys.argv[2:]
font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',11)
cell=260; cols=5; rows=(len(files)+cols-1)//cols
im=Image.new('RGB',(cols*cell,rows*(cell+14)),(30,30,30)); d=ImageDraw.Draw(im)
for i,f in enumerate(files):
    t=Image.open(f).convert('RGBA'); w,h=t.size
    # 3x3 preview, tile scaled to fit
    p=Image.new('RGBA',(w*3,h*3))
    for a in range(3):
        for b in range(3): p.paste(t,(a*w,b*h))
    p.thumbnail((cell-6,cell-6),Image.NEAREST) if p.width>cell-6 or p.height>cell-6 else None
    x=(i%cols)*cell; y=(i//cols)*(cell+14)
    bg=Image.new('RGBA',p.size,(255,0,255,255)); bg.alpha_composite(p)
    im.paste(bg.convert('RGB'),(x+3,y+14))
    d.text((x+3,y+1),os.path.basename(f)[:30]+' %dx%d'%(w,h),fill=(255,230,60),font=font)
im.save(out,quality=85); print(out,len(files))
