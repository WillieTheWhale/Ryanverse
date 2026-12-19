import os, json, shutil, glob
from PIL import Image
bg='1-56.jpg 1-58.jpg 1-balls3.gif 1-bars.gif 1-blufiber.gif 1-bluparchment.gif 1-bluterrazzo.gif 1-bluthing.gif 1-ch_link.gif 1-circuit.gif 1-firering.gif 1-flock.gif 1-g_brick.gif 1-gray_fab.gif 1-grey_dot.gif 1-greydiag.gif 1-greyterrazzo.gif 1-coolwhip.gif 1-gparquet.gif 1-back.jpg 2-jeweled.gif 2-marble1.gif 2-marble6.gif 2-network.gif 2-opblends.gif 2-overlap.gif 2-pat.gif 2-plastic.gif 2-raindrp2.gif 2-rivet6.gif 2-litedisplay.gif 3-stone9.jpg 3-waves.gif 3-tex18.gif 3-tex14.gif 3-tex4.gif 3-weave.gif 4-wolken.jpg 4-a23.gif 4-a34.gif 4-a14.gif 4-a3.gif 4-a60.gif 3-xtile.gif 3-thing.gif'.split()
gc='0b130557 2a13bf4a 53b9492a 6d9d5f2c 058991c8 36be8fe5 9aff3869 87b3c69a f8f4fd0b 9bde6fc0 7cefaed8'.split()
meta={}
for p in glob.glob('_raw/tile_index*.jsonl'):
    for l in open(p):
        d=json.loads(l); meta[d['file']]=d
os.makedirs('tiles',exist_ok=True); man=[]
def add(src,name,url,note):
    ext=src.rsplit('.',1)[1]; out=f'tiles/{name}.{ext}'; shutil.copy(src,out)
    im=Image.open(out); man.append({'file':out,'source':url,'license':'not stated','w':im.size[0],'h':im.size[1],'bytes':os.path.getsize(out),'note':note})
cnt={}
def kind(f):
    return 'tile'
for i,f in enumerate(bg,1):
    d,n=f.split('-',1)
    add('_raw/bg/'+f,f'tile-tex-{i:03d}',f'https://cyber.dabamos.de/mirrors/pics/backgrounds/{d}/{n}','1990s web texture background ('+n+'), checked as 3x3 tile')
for i,h in enumerate(gc,1):
    fn=f'tile-{h}.gif'; src='_raw/tiles2/'+fn if os.path.exists('_raw/tiles2/'+fn) else '_raw/tiles/'+fn
    add(src,f'tile-gc-{i:03d}',meta.get(fn,{}).get('source','GifCities'),'GeoCities background found via GifCities ('+meta.get(fn,{}).get('term','')+')')
json.dump(man,open('_raw/tile_man.json','w')); print(len(man))
