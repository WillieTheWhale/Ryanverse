import sys,json,urllib.request
for i in sys.argv[1:]:
    r=urllib.request.Request("https://archive.org/metadata/"+i,headers={"User-Agent":"Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/124"})
    m=json.load(urllib.request.urlopen(r)); md=m["metadata"]
    print("##",i,"|",md.get("creator"),"|",md.get("title"),"|",md.get("date") or md.get("year"),"|",md.get("licenseurl"))
    for f in m["files"]:
        if f["name"].lower().endswith((".mp3",".ogg",".flac")) and f.get("source")!="derivative" or f["name"].lower().endswith(".mp3") and "64kb" not in f["name"]:
            print("  ",f["name"],f.get("size"),f.get("title","")[:50],f.get("length",""))
