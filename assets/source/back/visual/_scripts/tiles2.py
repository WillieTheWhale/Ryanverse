import urllib.error, json, os, sys, time, random, hashlib, urllib.request, urllib.parse, io
import numpy as np
from PIL import Image
V=sys.argv[1]; random.seed(11)
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
TERMS=['marble background','marble bg','water background','water bg','satin background','brushed metal background','metal texture background','steel background','circuit board background','paper background','grey dots background','grid background','dots background','blue clouds bg','cloud bg','clouds wallpaper','chrome background','silver background','parchment background','blue gradient background','swirl background','carbon fiber background','texture tile','sky clouds tile','cloudy sky bg','granite background','stone background','wall background','blue marble','plaid background']
def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code in (403,404,410,400): return None
            time.sleep(2*(i+1))
        except Exception: time.sleep(1.5*(i+1))
last=0
def pace():
    global last
    d=time.time()-last
    if d<0.3: time.sleep(0.3-d)
    last=time.time()
def seam(im):
    a=np.asarray(im.convert('RGB'),dtype=float)
    h,w,_=a.shape
    # difference across wrap seam vs. typical adjacent-pixel difference
    sv=np.abs(a[:,0]-a[:,-1]).mean(); sh=np.abs(a[0]-a[-1]).mean()
    iv=np.abs(a[:,1:]-a[:,:-1]).mean(); ih=np.abs(a[1:]-a[:-1]).mean()
    return (sv+sh)/ (iv+ih+4.0)
os.makedirs(V+'/_raw/tiles2',exist_ok=True)
idx=open(V+'/_raw/tile_index2_%s.jsonl'%sys.argv[2],'a'); seen=set(); n=0
PART=int(sys.argv[2]); TERMS=[t for i,t in enumerate(TERMS) if i%4==PART]
for t in TERMS:
    pace(); b=get('https://gifcities.archive.org/api/v1/gifsearch?q='+urllib.parse.quote(t))
    if not b: continue
    res=[r for r in json.loads(b) if 24<=r['width']<=400 and 24<=r['height']<=400 and r['checksum'] not in seen]
    pool=res[:45]; random.shuffle(pool); k=0
    for r in pool:
        if k>=5: break
        ts,orig=r['gif'].split('/',1)
        pace(); data=get('https://web.archive.org/web/%sid_/%s'%(ts,orig))
        if not data or data[:3]!=b'GIF' or len(data)>120000: continue
        h=hashlib.sha1(data).hexdigest()
        if h in seen: continue
        try: im=Image.open(io.BytesIO(data)); im.load()
        except Exception: continue
        s=seam(im)
        if s>2.2: continue
        a=np.asarray(im.convert('RGBA'))
        if a[...,3].min()<255 or a[...,:3].mean()<14: continue
        seen.add(h); seen.add(r['checksum'])
        fn='tile-%s.gif'%h[:8]; open(V+'/_raw/tiles2/'+fn,'wb').write(data)
        idx.write(json.dumps({'file':fn,'source':r['page'],'w':r['width'],'h':r['height'],'bytes':len(data),'term':t,'seam':round(s,2)})+'\n'); idx.flush(); k+=1; n+=1
    print(t,k,n,flush=True)
