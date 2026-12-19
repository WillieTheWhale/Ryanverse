import json, os, shutil, sys
from PIL import Image
def nfr(p):
    try:
        im=Image.open(p); n=0
        while True:
            im.seek(n); im.convert('RGBA'); n+=1
    except EOFError: return n
    except Exception: return -1

cands=json.load(open('_raw/cands.json'))
meta={}
for p in ('gif_index.jsonl','gif_index2.jsonl','gif_index3.jsonl'):
    if os.path.exists('_raw/'+p):
        for l in open('_raw/'+p):
            d=json.loads(l); meta[d['file']]=d
R=lambda s:list(s)
G={
 'star':[0,1,2,3,4,6,7,9,14,16,17,19,20,21,23,24,26,28,29,30,32,35,36,37,39,42,44,46,47,48,50,52,54,56,57,60,61,62,66,67,68,70,72,74,76,78,79,80,82],
 'music':[84,86,88,90,92,94,99,100,101,106,107,110,111,113,118,119,123,128,131,133],
 'angel':[127,134,137,140,143,147,152,154,161,164,165,167,170,171,172,176,177,182,185,188,189,192,194,195,196,197,381],
 'web':[116,121,166,193,198,200,201,203,205,207,208,209,210,212,213,214,215,216,218,219,224,226,232,236,238,239,242,246,247,248,249,252,253,254,258,338,348,392],
 'divider':list(range(260,272))+list(range(274,283)),
 'smiley':[292,293,296,299,301,302,303,304,305,307,313,315,321,322,325,328,330,331,308],
 'tech':[120,122,124,126,129,335,342,343,346,351,352,356,360,363,364,365,369],
 'sky':[371,388,391,395],
 'misc':[77,130,155,184,374,396,397,401,403,404,406,408,410,411,412,413,414,415,416,417,418,420,422,423,424,425,427,432,433,434,438,439,443,489,336],
 'meta':[445,448,450,452,454,458,460,462,463,464,466,473,474,477,478,479,481,482,483,484,487,488,490],
}
extra=json.load(open('_raw/sky3_keep.json')) if os.path.exists('_raw/sky3_keep.json') else []
os.makedirs('gifs',exist_ok=True)
for f in os.listdir('gifs'): os.remove('gifs/'+f)
man=[]; notes={'star':'star','music':'music/cd/radio','angel':'angel/wings/fairy','web':'web label','divider':'divider/rule','smiley':'smiley','tech':'computer/disk/globe','sky':'sky/weather','misc':'misc critter/flower/eye/alien','meta':'counter/award/webring'}
done=set()
for g,idxs in G.items():
    for n,i in enumerate(idxs,1):
        th,rel=cands[i]
        if rel in done: continue
        done.add(rel)
        if nfr('_raw/'+rel)<1: print('broken',rel); continue
        out=f'gifs/{g}-{n:03d}.gif'
        shutil.copy('_raw/'+rel,out)
        im=Image.open(out); d=meta.get(rel.split('/',1)[1],{})
        man.append({'file':out,'source':d.get('source','?'),'license':'not stated','w':im.size[0],'h':im.size[1],'bytes':os.path.getsize(out),'note':f"{notes[g]}; {'animated, %d frames; '%nfr(out) if nfr(out)>1 else ''}GifCities term '{d.get('term','')}', archived file {d.get('orig','')}"})
base=len([x for x in man if x['file'].startswith('gifs/sky-')])
for k,rel in enumerate(extra,1):
    out=f'gifs/sky-{base+k:03d}.gif'; shutil.copy('_raw/'+rel,out); im=Image.open(out); d=meta.get(rel.split('/',1)[1],{})
    man.append({'file':out,'source':d.get('source','?'),'license':'not stated','w':im.size[0],'h':im.size[1],'bytes':os.path.getsize(out),'note':f"sky/weather; GifCities term '{d.get('term','')}', archived file {d.get('orig','')}"})
json.dump(man,open('_raw/gif_man.json','w')); print(len(man), sum(m['bytes'] for m in man))
