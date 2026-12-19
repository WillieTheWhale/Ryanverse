import re, urllib.request, sys, json
V=sys.argv[1]
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
names=[]
for p in ['index.html','index2.html','index3.html','index4.html','index5.html']:
    s=urllib.request.urlopen(urllib.request.Request('https://cyber.dabamos.de/88x31/'+p,headers={'User-Agent':UA})).read().decode('utf8','replace')
    names+=re.findall(r'<img src="([^"]+)"[^>]*width="88"',s)
names=list(dict.fromkeys(names)); json.dump(names,open(V+'/_raw/btn_names.json','w')); print(len(names))
