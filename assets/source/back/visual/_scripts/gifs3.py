import urllib.error, json, os, sys, time, random, hashlib, urllib.request, urllib.parse, re
V = sys.argv[1]
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
random.seed(7)
THEMES = {
 'angel': (30, ['angel','angel wings','wings','angel gif','cherub','guardian angel','white wings','feather','angel animated','fairy','dove']),
 'star': (24, ['spinning star','twinkling star','shooting star','star animated','sparkle','sparkling star','glitter','stars','golden star','silver star','star spin']),
 'music': (16, ['spinning cd','cd animated','compact disc','headphones','boombox','cassette','walkman','music note','notes','radio','mp3 player','ipod','winamp']),
 'divider': (14, ['divider','line','bar','hr','rainbow bar','star line','sparkle bar','silver bar','blue line','glitter line']),
 'smiley': (14, ['smiley','smiley face','happy face','yellow smiley','smiley spinning','smile','smilie','emoticon']),
 'tech': (10, ['computer','floppy','floppy disk','globe','spinning globe','modem','mouse','cursor','monitor','hourglass','pc','keyboard']),
 'sky': (22, ['lightning','rain','raindrops','flames','fire','thunder','storm','clouds','moon','crescent moon','full moon','sunset','rainbow','night sky']),
 'misc': (14, ['cat','butterfly','eye','alien','ufo','skull','kitten','flower','rose','spinning skull']),
 'web': (12, ['sign my guestbook','guestbook','email me','e-mail me','new','updated','welcome','enter','links','home','back','next','under construction']),
 'meta': (14, ['counter','digits','webring','award','cool site','best viewed','netscape','internet explorer','hit counter','visitors','you are visitor']),
}
def get(url, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=30) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403,404,410,400): return None
            time.sleep(2*(i+1))
        except Exception as e:
            time.sleep(1.5*(i+1))
    return None
last = [0]
def pace():
    d = time.time()-last[0]
    if d < 0.3: time.sleep(0.3-d)
    last[0] = time.time()

def words(t): return [w for w in re.split(r'\W+',t.lower()) if len(w)>2]
seen=set()
import glob
for f in glob.glob(V+'/_raw/gifs*/*/*.gif'): seen.add(hashlib.sha1(open(f,'rb').read()).hexdigest())
for line in open(V+'/_raw/gif_index.jsonl'):
    d=json.loads(line); seen.add(d.get('checksum_dummy','x'))
cks=set()
ONLY=sys.argv[2].split(',')
idx=V+'/_raw/gif_index3.jsonl'
for theme,(n,terms) in THEMES.items():
    if theme not in ONLY: continue
    os.makedirs(V+'/_raw/gifs3/'+theme,exist_ok=True)
    per=max(3,n//len(terms)+2); got=0
    for t in terms:
        if got>=n: break
        pace(); b=get('https://gifcities.archive.org/api/v1/gifsearch?q='+urllib.parse.quote(t))
        if not b: continue
        res=json.loads(b); ws=words(t)
        res=[r for r in res if any(w in r['url_text'].lower() for w in ws)]
        if theme=='divider': res=[r for r in res if r['width']>=150 and r['height']<=40]
        else: res=[r for r in res if 14<=r['width']<=240 and 14<=r['height']<=240]
        pool=res[:150]; random.shuffle(pool); k=0
        for r in pool:
            if k>=per or got>=n: break
            if r['checksum'] in cks: continue
            ts,orig=r['gif'].split('/',1)
            pace(); data=get('https://web.archive.org/web/%sid_/%s'%(ts,orig))
            if not data or data[:3]!=b'GIF' or len(data)>300000: continue
            if len(data)>60000 and random.random()<0.8: continue
            h=hashlib.sha1(data).hexdigest()
            if h in seen: continue
            seen.add(h); cks.add(r['checksum'])
            fn='%s/%s-%s.gif'%(theme,theme,h[:8])
            open(V+'/_raw/gifs3/'+fn,'wb').write(data)
            with open(idx,'a') as f: f.write(json.dumps({'file':fn,'source':r['page'],'orig':orig,'w':r['width'],'h':r['height'],'bytes':len(data),'term':t,'text':r['url_text']})+'\n')
            k+=1; got+=1
        print(theme,t,k,got,flush=True)
