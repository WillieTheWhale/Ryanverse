import sys,json,urllib.request,re
for i in sys.argv[1:]:
    r=urllib.request.Request("https://archive.org/metadata/"+i,headers={"User-Agent":"Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/124"})
    m=json.load(urllib.request.urlopen(r)); md=m["metadata"]
    d=re.sub(r"<[^>]+>"," ",str(md.get("description",""))); 
    print("##",i,"|",md.get("title"),"|",md.get("date") or md.get("year"),"|",md.get("licenseurl"),"| subj:",md.get("subject"))
    print("   desc:",d[:260].replace("\n"," "))
    for f in m["files"]:
        if f["name"].lower().endswith(".mp3") and "64kb" not in f["name"].lower():
            print("   ",f["name"],f.get("size"),f.get("length",""),f.get("title","")[:40])
