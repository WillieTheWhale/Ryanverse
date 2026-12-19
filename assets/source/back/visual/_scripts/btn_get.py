import json, re, random, time, sys, os, io, hashlib, urllib.request, urllib.parse
from PIL import Image
V=sys.argv[1]; random.seed(3)
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
names=json.load(open(V+'/_raw/btn_names.json'))
bad=re.compile(r'sex|porn|tits|xxx|nazi|antifa|defund|christvote|decline|vote|bush|kill|nude|fuck|adult|gay|lesb|babe|bdsm|hitler|rape|drug|weed|420|bong|casino|bet|poker|gamble|jesus|christ|god|islam|jew|nigg|fag|slut|whore|bitch|dick|cock|pussy|ass|hentai|erotic|girls|hot_?babes|dating|viagra|loan|pills|trump|obama|political|socialis|commun|anarch|nra|gun|war|bomb|terror|racis|white_?power|swastika|kkk|abort|pro-?life|hate|boobs|breast|stripper|naked|lingerie|bikini|sexy|fetish|cam|singles|escort|pimp|hooker|queer|trans|pride|bbc|mlm|cash|money|earn|income|mortgage|credit|lottery|pharm|dating',re.I)
want=[('netscape|nscp|netnow|ns_now|now\\b',6),('explorer|msie|ie_|_ie|ienow|bestie',6),('shock|flash',6),('real_?(audio|player|now)|realplay',6),('quicktime|qtime',6),('winamp',6),('notepad',8),('mac|apple|imac',5),('geocit|geo88|angelfire|tripod|xoom|fortunecity|homestead|lycos',6),('ring',5),('mp3|music|audio|midi|cd|cdrom|song|dj|radio|napster',5),('guestbook|gbook|sign',6),('anti|free|no_|not_',3),('800|1024|640|resol|screen',6),('best|view',4),('star|angel|wing|moon|heaven|dream|smile|happy',4),('construct|wip',4),('mail|email',3),('cool|hot|award|site_of|pick',3),('aol|aim|icq|msn|yahoo|java|any_?browser|html|ftp|irc|win95|win98|windows|linux|amiga|atari|dos|ascii|bitmap',3),('made|powered|built|edit',3),('pink|silver|chrome|metal|glass|cyber|matrix|robot|alien|ufo|space',3),('cat|kitty|butterfly|flower|eye|skull|ghost',2)]
sc={}
for n in names:
    if bad.search(n): continue
    s=random.random()
    for pat,w in want:
        if re.search(pat,n,re.I): s+=w
    sc[n]=s
cand=sorted(sc,key=lambda n:-sc[n])[:330]
os.makedirs(V+'/_raw/btn',exist_ok=True)
seen=set(); n=0; last=0
for fn in cand:
    d=time.time()-last
    if d<0.28: time.sleep(0.28-d)
    last=time.time()
    data=None
    for t in range(3):
        try:
            data=urllib.request.urlopen(urllib.request.Request('https://cyber.dabamos.de/88x31/'+urllib.parse.quote(fn),headers={'User-Agent':UA}),timeout=30).read();break
        except Exception as e: time.sleep(2)
    if not data: print('fail',fn); continue
    try: im=Image.open(io.BytesIO(data)); sz=im.size
    except Exception: continue
    if sz!=(88,31): continue
    h=hashlib.sha1(data).hexdigest()
    if h in seen: continue
    seen.add(h)
    open(V+'/_raw/btn/'+re.sub(r'[^a-z0-9._-]','_',fn.lower()),'wb').write(data); n+=1
print('kept',n)
