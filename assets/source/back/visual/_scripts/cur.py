import zipfile, os, sys, io, struct, re
from PIL import Image
V=sys.argv[1]
def safe(n): return re.sub(r'[^a-z0-9]+','-',n.lower()).strip('-')
def ani_frames(b):
    # RIFF ACON; collect 'icon' chunks
    frames=[]
    def walk(p,end):
        while p+8<=end:
            cid=b[p:p+4]; sz=struct.unpack('<I',b[p+4:p+8])[0]
            if cid==b'LIST' : walk(p+12,p+8+sz)
            elif cid==b'icon': frames.append(b[p+8:p+8+sz])
            p+=8+sz+(sz&1)
    walk(12,len(b)); return frames
out=[]
for tag,zp,pre in [('xp','_raw/z_xp/xp.zip','XP mouse/'),('samir','_raw/z_samir/s.zip',''),('my','_raw/z_my/m.zip','')]:
    z=zipfile.ZipFile(zp); d=f'_raw/cur_{tag}'; os.makedirs(d,exist_ok=True)
    for i in z.infolist():
        ext=i.filename.lower().rsplit('.',1)[-1]
        if i.is_dir() or ext not in ('cur','ani'): continue
        data=z.read(i)
        name=safe(os.path.basename(i.filename).rsplit('.',1)[0])
        try:
            if ext=='cur': fr=[data]
            else:
                if data[:4]!=b'RIFF': continue
                fr=ani_frames(data)
            if not fr: continue
            ims=[]
            for f in fr[:24]:
                im=Image.open(io.BytesIO(f)); im.load(); ims.append(im.convert('RGBA'))
            open(f'{d}/{name}.{ext}','wb').write(data)
            ims[0].save(f'{d}/{name}-f0.png')
            out.append((tag,name,ext,ims[0].size,len(ims)))
            if len(ims)>1:
                w,h=ims[0].size; strip=Image.new('RGBA',(w*len(ims),h)); [strip.paste(m,(k*w,0)) for k,m in enumerate(ims)]; strip.save(f'{d}/{name}-strip.png')
        except Exception as e: print('skip',tag,name,e)
print(len(out)); 
import json; json.dump(out,open('_raw/cur_index.json','w'))
