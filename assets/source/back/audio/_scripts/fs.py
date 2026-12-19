import sys,re,urllib.request,urllib.parse,time,html
q=sys.argv[1]; maxd=sys.argv[2] if len(sys.argv)>2 else "10"
u="https://freesound.org/search/?"+urllib.parse.urlencode({"q":q,"f":"duration:[0 TO %s]"%maxd,"s":"score desc"})
h=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36"})).read().decode()
parts=h.split('class="bw-search__result"')[1:]
for p in parts[:int(sys.argv[3]) if len(sys.argv)>3 else 8]:
    sid=re.search(r'data-sound-id="(\d+)"',p).group(1); user=re.search(r'data-username="([^"]+)"',p).group(1)
    t=html.unescape(re.search(r'data-title="([^"]*)"',p).group(1)); d=float(re.search(r'data-duration="([\d.]+)"',p).group(1))
    lic=re.search(r'License: ([^"]+)"',p); lic=lic.group(1) if lic else "?"
    mp3=re.search(r'data-mp3="([^"]+)"',p).group(1)
    print(sid,"|",user,"|",t[:50],"|",round(d,1),"s |",lic,"|",mp3)
