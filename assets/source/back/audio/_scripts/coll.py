import sys,json,urllib.request,urllib.parse,time
q=sys.argv[1]; rows=sys.argv[2] if len(sys.argv)>2 else "100"
u="https://archive.org/advancedsearch.php?"+urllib.parse.urlencode([("q",q),("fl[]","identifier"),("fl[]","creator"),("fl[]","title"),("fl[]","date"),("fl[]","licenseurl"),("rows",rows),("output","json")])
r=urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/124"})
for d in json.load(urllib.request.urlopen(r))["response"]["docs"]:
    print(d["identifier"],"|",str(d.get("creator"))[:25],"|",str(d.get("title"))[:55],"|",str(d.get("date"))[:4],"|",str(d.get("licenseurl","-")).replace("http://creativecommons.org/licenses/",""))
