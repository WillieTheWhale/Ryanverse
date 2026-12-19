import json,os,subprocess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(R)
def secs(p):
    return round(float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p],capture_output=True,text=True).stdout),1)
rows=[]
ID="https://archive.org/details/"
music=[
("music/mystified-shifting-light.mp3","ghostly_radiance","CC BY 3.0 US","mystified, Shifting Light, Ghostly Radiance (split with The Ghost Between The Strings), 2009, Treetrunk. Foggy slow ambient","Slow ambient, short and light; the one that fits fog and low sun."),
("music/ghost-between-strings-back-to-the-cloud-factory.mp3","ghostly_radiance","CC BY 3.0 US","The Ghost Between The Strings, Back To The Cloud Factory, Ghostly Radiance, 2009, Treetrunk. Guitar-based ambient, trimmed to 4:00 with 4 s fade","Guitar-based ambient drift, trimmed to 4:00 (label tags the release as guitar ambience, mood not auditioned)."),
("music/seetyca-yeesland-simplon.mp3","Wallis","CC BY 3.0 US","Seetyca & Thom Yeesland, Simplon, Wallis E.P., 2008, Treetrunk. Guitar drone ambient, trimmed to 4:00 with 4 s fade","Guitar drone ambient, trimmed to 4:00."),
("music/epoq-lepidoptera.mp3","kahvi037","CC BY 1.0","Epoq, Lepidoptera, kahvi037, Kahvi Collective, c.2000 (year not stated). Ambient downtempo, minimal beat","Meandering, minimal beat, label calls it a refreshing breeze."),
("music/aereal-connect.mp3","mtk049","CC BY-NC-ND 1.0","Aereal, Connect, mtk049, Monotonik, c.2001 (ID3 date 01). Melodic IDM","Melodic electronica, emotional, early 2000s Monotonik."),
("music/aleksi-eeben-rocknroll-butterfly.mp3","mtk139-converted","CC BY-NC-ND 3.0","Aleksi Eeben, Rock'n'Roll Butterfly, The White Box, 2004, Monotonik. Vic-20/C64 chip music","Cheerful old-computer chip tune, 1:42."),
("music/nullsleep-fluffy-nougat.mp3","8bp017","CC BY-NC-ND 1.0","Nullsleep, Fluffy Nougat, Hello World, 2001, 8bitpeoples. Playful Game Boy chiptune","Playful bleeps, 1:36."),
("music/lee-rosevere-stare-of-an-empty-house.mp3","WM056","CC BY-NC-SA 2.5","Lee Rosevere, Stare Of An Empty House, Play 2, 2007, Webbed Hand. Quiet piano/ambient","Quiet minimal piano/ambient; title suits an interface with nobody in it (mood from album tags, not auditioned)."),
]
M=[]; L=["# LISTEN","","Nothing here was auditioned by ear (no audio output in the build environment). Descriptions come from the source titles and labels plus measured length and spectral centroid (higher centroid = brighter/hissier). Check anything you plan to use.","","## Music (128 kbps MP3, ID3 tags set)","","| file | length | size KB | what it is |","|---|---|---|---|"]
for f,item,lic,note,desc in music:
    b=os.path.getsize(f); s=secs(f)
    M.append(dict(file=f,source=ID+item,license=lic,bytes=b,seconds=s,note=note))
    L.append(f"| {f} | {s}s | {b//1024} | {desc} |")
st={l.split()[0]:l.split() for l in open("_scripts/stats.txt")}
L+=["","## Interface sounds (loudness-normalised ~-18 LUFS MP3; originals in sounds/originals/)","","| file | length | size KB | what it sounds like (centroid Hz) |","|---|---|---|---|"]
for e in json.load(open("_scripts/sounds_manifest.json")):
    n=os.path.basename(e["file"])[:-4]; c=int(st[n][-1]); br="dark" if c<900 else "mid" if c<2000 else "bright" if c<4000 else "very bright/hissy"
    e["note"]=e["note"]; M.append(e)
    L.append(f"| {e['file']} | {e['seconds']}s | {e['bytes']//1024} | {e['note']}; {br} ({c}) |")
sk={"clean-grey":("winampskin_Simply_Clean_Grey","grey minimal, blue-grey bevels"),"dark-blue-eyup":("winampskin_Dark_Blue_Eyup","dark blue, system-blue buttons"),"macosx-aqua":("winampskin_Apple_MacOSX_Aqua","white/translucent blue Aqua"),"matrix-v1":("winampskin_MatriX_v1_0","green phosphor"),"sony-2000":("winampskin_Sony_2000_SE","Sony hi-fi, silver chrome with cyan LCD"),"xpamp-silver":("winampskin_XPAMP_SILVER_SKIN","silver Windows XP look (Thumbs.db removed, files moved to archive root)")}
L+=["","## Skins (.wsz, each with <name>.png screenshot)","","| file | what it looks like |","|---|---|"]
for n,(item,d) in sk.items():
    for ext in ("wsz","png"):
        f=f"skins/{n}.{ext}"; M.append(dict(file=f,source=ID+item,license="not stated",bytes=os.path.getsize(f),seconds=None,note="Winamp skin, "+d if ext=="wsz" else "collection screenshot"))
    L.append(f"| skins/{n}.wsz | {d} |")
open("manifest.jsonl","w").write("\n".join(json.dumps(m) for m in M)+"\n")
open("LISTEN.md","w").write("\n".join(L)+"\n")
print(len(M))
