import os, re, json
from PIL import Image
best={}
for f in sorted(os.listdir('_raw/icons')):
    m=re.match(r'(.+)-(\d+)\.png$',f); name=m.group(1)
    im=Image.open('_raw/icons/'+f).convert('RGBA')
    if im.size[0] not in (16,32,48): continue
    cols=len(set(im.getdata())) if False else len(im.getcolors(maxcolors=100000))
    k=(name,im.size[0])
    # prefer more colours; on tie keep first
    if k not in best or cols>best[k][0]: best[k]=(cols,f,im)
os.makedirs('icons',exist_ok=True); man=[]
for (name,s),(c,f,im) in sorted(best.items()):
    out=f'icons/icon-{name.replace("_","-")}-{s}.png'
    im.save(out,optimize=True)
    man.append({'file':out,'source':'https://win98icons.alexmeub.com/icons/png/'+f,'license':'not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com)','w':s,'h':s,'bytes':os.path.getsize(out),'note':f'{name.replace("_"," ")} {s}px'})
json.dump(man,open('_raw/icon_man.json','w')); print(len(man),len({n for n,s in best}))
