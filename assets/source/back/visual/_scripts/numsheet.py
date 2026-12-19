# builds numbered candidate list + sheets. usage: numsheet.py THEME_ORDER...
import os, json, sys
from PIL import Image, ImageDraw, ImageFont
V=os.getcwd()
cands=[]  # (theme, relpath)
order=['star','music','angel','web','divider','smiley','tech','sky','misc','meta']
meta={}
for p in ('gif_index.jsonl','gif_index2.jsonl'):
    for l in open('_raw/'+p):
        d=json.loads(l); meta[d['file']]=d
for th in order:
    for sub in ('gifs','gifs2'):
        d=f'_raw/{sub}/{th}'
        if not os.path.isdir(d): continue
        for f in sorted(os.listdir(d)):
            im=Image.open(f'{d}/{f}')
            if im.size[0]<10 or im.size[1]<10: continue
            cands.append((th,f'{sub}/{th}/{f}'))
json.dump(cands,open('_raw/cands.json','w'))
print(len(cands))
font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',14)
cell=118; cols=11; per=88
for s in range(0,len(cands),per):
    chunk=cands[s:s+per]; rows=(len(chunk)+cols-1)//cols
    im=Image.new('RGB',(cols*cell,rows*cell),(30,30,30)); d=ImageDraw.Draw(im)
    for i,(th,rel) in enumerate(chunk):
        a=Image.open('_raw/'+rel)
        if getattr(a,'is_animated',False): a.seek(0)
        a=a.convert('RGBA'); a.thumbnail((cell-6,cell-22),Image.LANCZOS)
        x=(i%cols)*cell; y=(i//cols)*cell
        bg=Image.new('RGBA',a.size,(128,128,128,255)); bg.alpha_composite(a)
        im.paste(bg.convert('RGB'),(x+(cell-a.width)//2,y+20+(cell-22-a.height)//2))
        d.text((x+3,y+1),f'{s+i} {th[:4]}',fill=(255,230,60),font=font)
    im.save(f'_raw/ns{s//per+1}.jpg',quality=85)
