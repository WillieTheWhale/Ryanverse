import sys, os
from PIL import Image, ImageDraw, ImageFont
args=sys.argv[1:]
def opt(n,d):
    if n in args:
        i=args.index(n); v=args[i+1]; del args[i:i+2]; return int(v)
    return d
cols=opt('--cols',10); cell=opt('--cell',130); bg=opt('--bg',30); scale=opt('--scale',0)
out,files=args[0],args[1:]
font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',11)
rows=(len(files)+cols-1)//cols
im=Image.new('RGB',(cols*cell,rows*(cell+16)),(bg,bg,bg)); d=ImageDraw.Draw(im)
for i,f in enumerate(files):
    try:
        a=Image.open(f); 
        if getattr(a,'is_animated',False): a.seek(0)
        a=a.convert('RGBA')
        s=scale or max(1,min((cell-8)//a.width,(cell-8)//a.height))
        if s>1: a=a.resize((a.width*s,a.height*s),Image.NEAREST)
        a.thumbnail((cell-8,cell-8),Image.LANCZOS)
        x=(i%cols)*cell; y=(i//cols)*(cell+16)
        chk=Image.new('RGBA',a.size,(128,128,128,255)); chk.alpha_composite(a)
        im.paste(chk.convert('RGB'),(x+(cell-a.width)//2,y+16+(cell-a.height)//2))
        d.text((x+3,y+2),os.path.basename(f)[:int(cell/6)],fill=(255,230,60),font=font)
    except Exception as e: print('skip',f,e,file=sys.stderr)
im.save(out,quality=85); print(out,len(files))
