import os, shutil, io, json, sys, struct
sys.path.insert(0,'_scripts')
from PIL import Image
V=os.getcwd()
exec(open('_scripts/cur.py').read().split("out=[]")[0].replace("V=sys.argv[1]",""))  # reuse ani_frames/safe
SEL=[ # (src dir, stem, ext, out name, note, source url)
 ('xp','larrow','cur','arrow','normal select arrow, white, large'),
 ('xp','harrow','cur','link-hand','link select hand'),
 ('xp','lwait','cur','busy-hourglass','black and white hourglass'),
 ('xp','hourglas','ani','busy-hourglass-color','animated colour hourglass'),
 ('xp','appstart','ani','busy-appstarting','arrow with spinning wait ring'),
 ('xp','help-r','cur','help','arrow with question mark'),
 ('xp','libeam','cur','text-beam','I-beam text select'),
 ('xp','lmove','cur','move','four-way move'),
 ('xp','hand','ani','hand-animated','animated hand'),
 ('xp','rainbow','ani','novelty-rainbow','novelty rainbow ani'),
 ('xp','coin','ani','novelty-coin','novelty spinning coin ani'),
 ('xp','raindrop','ani','novelty-raindrop','novelty raindrop ani'),
 ('samir','pink','cur','novelty-pink-arrow','pink arrow'),
 ('samir','yellow','cur','novelty-yellow-arrow','yellow arrow'),
 ('samir','tri-yellow','cur','novelty-trail-yellow','three-arrow comet trail, yellow'),
 ('samir','tri-purple','cur','novelty-trail-purple','three-arrow comet trail, purple'),
 ('samir','tri-blue','cur','novelty-trail-blue','three-arrow comet trail, blue'),
 ('samir','skull','ani','novelty-skull','skull ani, green'),
 ('samir','bat','ani','novelty-bat','blue bat ani'),
 ('samir','multi','ani','novelty-multi','multi-colour arrow, 24 frames'),
 ('samir','big-blue-crazy','ani','novelty-bigblue-crazy','big blue arrow ani'),
 ('my','peace-sign','cur','novelty-peace','peace-sign hand'),
]
SRC={'xp':('_raw/z_xp/xp.zip','https://archive.org/details/xp-mouse','CC PDM 1.0 (archive.org item says public domain mark)'),
     'samir':('_raw/z_samir/s.zip','https://archive.org/details/tucows_15946_Samir_s_Cursor_Collection','not stated (Tucows freeware pack)'),
     'my':('_raw/z_my/m.zip','https://archive.org/details/my-cursors-2003','not stated')}
import zipfile
zips={k:zipfile.ZipFile(v[0]) for k,v in SRC.items()}
os.makedirs('cursors',exist_ok=True)
man=[]
for tag,stem,ext,name,note in SEL:
    z=zips[tag]
    mem=[i for i in z.infolist() if not i.is_dir() and safe(os.path.basename(i.filename).rsplit('.',1)[0])==stem and i.filename.lower().endswith('.'+ext)][0]
    data=z.read(mem)
    open(f'cursors/cursor-{name}.{ext}','wb').write(data)
    fr=[data] if ext=='cur' else ani_frames(data)
    ims=[]
    for f in fr[:24]:
        im=Image.open(io.BytesIO(f)); im.load(); ims.append(im.convert('RGBA'))
    ims[0].save(f'cursors/cursor-{name}.png')
    man.append((f'cursors/cursor-{name}.{ext}',SRC[tag][1],SRC[tag][2],ims[0].size,f'{note} ({len(ims)} frame{"s" if len(ims)>1 else ""})'))
    man.append((f'cursors/cursor-{name}.png',SRC[tag][1],SRC[tag][2],ims[0].size,f'PNG of first frame of {name}'))
    if len(ims)>1:
        w,h=ims[0].size; st=Image.new('RGBA',(w*len(ims),h)); [st.paste(m,(k*w,0)) for k,m in enumerate(ims)]; st.save(f'cursors/cursor-{name}-strip.png')
        man.append((f'cursors/cursor-{name}-strip.png',SRC[tag][1],SRC[tag][2],st.size,f'frame strip, {len(ims)} frames of {w}x{h}'))
json.dump(man,open('_raw/cur_man.json','w')); print(len(man))
