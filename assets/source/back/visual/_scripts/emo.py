import json, sys, os, urllib.request, time
V=sys.argv[1]
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
def j(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA})))
sets=[('phpbb','https://api.github.com/repos/phpbb/phpbb/contents/phpBB/images/smilies?ref=release-3.0.14','GPL-2.0 (phpBB 3.0.14)',lambda n:n.replace('icon_e_','').replace('icon_','')),
      ('mybb','https://api.github.com/repos/mybb/mybb/contents/images/smilies?ref=mybb_1405','GPL-3.0 (MyBB 1.4.5)',lambda n:n)]
man=[]
for name,api,lic,fx in sets:
    try: items=j(api)
    except Exception as e: print('fail',name,e); continue
    os.makedirs(f'{V}/emoticons/{name}',exist_ok=True)
    for it in items:
        if not it['name'].lower().endswith(('.gif','.png')) or it['name']=='blank.gif': continue
        data=urllib.request.urlopen(urllib.request.Request(it['download_url'],headers={'User-Agent':UA})).read()
        fn=f"emoticons/{name}/{name}-{fx(it['name'])}"
        open(f'{V}/{fn}','wb').write(data); man.append((fn,it['html_url'],lic)); time.sleep(0.3)
json.dump(man,open(V+'/_raw/emo_man.json','w')); print(len(man))
