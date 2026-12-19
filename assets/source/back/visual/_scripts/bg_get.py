import re, sys, os, time, urllib.request, urllib.parse, json
V=sys.argv[1]
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
os.makedirs(V+'/_raw/bg',exist_ok=True); last=0; n=0
def get(u):
    global last
    d=time.time()-last
    if d<0.28: time.sleep(0.28-d)
    last=time.time()
    for i in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=30).read()
        except Exception: time.sleep(2)
for k in '1234':
    s=get(f'https://cyber.dabamos.de/mirrors/pics/backgrounds/{k}/').decode('latin1')
    for f in re.findall(r'<img [^>]*src="([^"]+)"',s):
        if not f.lower().endswith(('.gif','.jpg','.png')): continue
        data=get(f'https://cyber.dabamos.de/mirrors/pics/backgrounds/{k}/{urllib.parse.quote(f)}')
        if data: open(f'{V}/_raw/bg/{k}-{f.lower()}','wb').write(data); n+=1
print(n)
