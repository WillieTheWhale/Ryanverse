import urllib.error, json, os, sys, time, random, hashlib, urllib.request, urllib.parse, re
V = sys.argv[1]
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
random.seed(7)
THEMES = {
 'star': (60, ['star','stars','spinning star','twinkle star','shooting star','sparkle','gold star','silver star','glitter star','blue star','rotating star','falling star']),
 'music': (34, ['cd','compact disc','music note','headphones','radio','cassette','boombox','walkman','mp3','winamp','spinning cd','dj']),
 'angel': (34, ['angel','angel wings','wings','feather','dove','white dove','cherub','halo','bird flying']),
 'web': (50, ['under construction','new','updated','welcome','enter','email me','mailbox','sign my guestbook','guestbook','links','back','next','home','e-mail','mail']),
 'divider': (26, ['divider','line','hr','rainbow line','sparkle line','bar','star divider','chrome line','silver line']),
 'smiley': (26, ['smiley','smiley face','emoticon','yellow smiley','happy face','ball smiley','smilie','smile ball']),
 'tech': (28, ['computer','floppy disk','spinning globe','globe','modem','mouse','cursor','monitor','mac','keyboard','floppy']),
 'sky': (18, ['moon','cloud','rain','lightning','fire','flame','crescent moon','raindrops','storm']),
 'misc': (34, ['cat','butterfly','flower','eye','alien','ufo','skull','kitten','rose','spinning eye']),
 'meta': (34, ['counter','digits','numbers','best viewed with','webring','award','cool site award','netscape now','internet explorer','hit counter','visitors']),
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
seen = set(); out = []
idx = os.path.join(V,'_raw','gif_index.jsonl')
ONLY = sys.argv[2].split(',')
import glob
for line in open(idx):
    d=json.loads(line); seen.add(d['file'].split('-')[-1][:-4])
for f in glob.glob(V+'/_raw/gifs/*/*.gif'): seen.add(hashlib.sha1(open(f,'rb').read()).hexdigest())

for theme,(n,terms) in THEMES.items():
    if theme not in ONLY: continue
    os.makedirs(os.path.join(V,'_raw','gifs',theme), exist_ok=True)
    per = max(4, n//len(terms)+2)
    got = len(os.listdir(os.path.join(V,'_raw','gifs',theme)))
    for t in terms:
        pace(); b = get('https://gifcities.archive.org/api/v1/gifsearch?q='+urllib.parse.quote(t))
        if not b: print('search fail', t); continue
        res = json.loads(b)
        if theme=='divider': res=[r for r in res if r['width']>=150 and r['height']<=40]
        else: res=[r for r in res if 14<=r['width']<=240 and 14<=r['height']<=240]
        res=[r for r in res if r['checksum'] not in seen]
        pool = res[:120]; random.shuffle(pool)
        k = 0
        for r in pool:
            if k>=per or got>=n: break
            ts, orig = r['gif'].split('/',1)
            url = 'https://web.archive.org/web/%sid_/%s' % (ts, orig)
            pace(); data = get(url)
            if not data or data[:3]!=b'GIF' or len(data)>300000: continue
            if len(data)>60000 and random.random()<0.8: continue
            h = hashlib.sha1(data).hexdigest()
            if h in seen or r['checksum'] in seen: continue
            seen.add(h); seen.add(r['checksum'])
            fn = '%s/%s-%s.gif' % (theme, theme, h[:8])
            open(os.path.join(V,'_raw','gifs',fn),'wb').write(data)
            with open(idx,'a') as f: f.write(json.dumps({'file':fn,'source':r['page'],'orig':orig,'w':r['width'],'h':r['height'],'bytes':len(data),'term':t,'text':r['url_text']})+'\n')
            k+=1; got+=1
        print(theme,t,k,got,flush=True)
