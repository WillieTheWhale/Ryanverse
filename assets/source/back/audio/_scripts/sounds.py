import subprocess,json,os,sys,time,urllib.parse,re
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
O=ROOT+"/sounds/originals"; S=ROOT+"/sounds"
def ia(item,fn): return ("https://archive.org/download/%s/%s"%(item,urllib.parse.quote(fn)),"https://archive.org/details/"+item)
def fs(sid,user,hq=True):
    # preview url pattern: previews/<sid//1000>/<sid>_<userid>-hq.mp3 -> need real url, looked up from LIST below
    return (None,"https://freesound.org/people/%s/sounds/%s/"%(user,sid))
FS={ # id: (preview url, user)
}
# (name, kind, args, license, note, trim_seconds)
CC0="CC0 1.0 (per Freesound page)"; BY="CC BY (per Freesound page; attribution required)"
AOL="not stated (AOL proprietary, from fan archive)"; MS="not stated (Microsoft proprietary, from archive.org)"
spec=[]
def A(name,item,fn,lic,note,trim=None): spec.append((name,"ia",(item,fn),lic,note,trim))
def F(name,sid,user,pre,lic,note,trim=None): spec.append((name,"fs",(sid,user,pre),lic,note,trim))
im="im_20191103"
A("im-door-open",im,"BuddyIn.mp3",AOL,"AIM 'Buddy In' door opening creak")
A("im-door-close",im,"BuddyOut.mp3",AOL,"AIM 'Buddy Out' door closing")
A("im-message",im,"IM.mp3",AOL,"AIM incoming message chime")
A("im-goodbye",im,"Goodbye.mp3",AOL,"AIM sign-off 'Goodbye'")
A("im-welcome",im,"Welcome.mp3",AOL,"AIM sign-on 'Welcome'")
A("im-file-done",im,"File's Done.mp3",AOL,"AIM file transfer complete")
A("im-mail",im,"You've Got Mail.mp3",AOL,"AOL 'You've Got Mail'")
F("im-send-blip",878246,"Qvantor","https://cdn.freesound.org/previews/878/878246_19512113-hq.mp3",CC0,"UI digital blip, stand-in for IM send")
F("im-send-chat",113986,"Kastenfrosch","https://cdn.freesound.org/previews/113/113986_311243-hq.mp3",CC0,"Chatton, small chat notification")
w98="windows-98-system-sounds"
for n,f,note in [("desk-ding","Ding.mp3","Windows 98 Ding"),("desk-chord","Chord.mp3","Windows 98 Chord"),("desk-error-stop","Critical Stop.mp3","Windows 98 Critical Stop"),("desk-exclamation","Exclamation.mp3","Windows 98 Exclamation"),("desk-question","Question.mp3","Windows 98 Question"),("desk-notify","Notify.mp3","Windows 98 Notify"),("desk-recycle","Empty Recycle Bin.mp3","Windows 98 Empty Recycle Bin crumple"),("desk-tada","Tada.mp3","Windows 98 Tada fanfare, short startup-like chime"),("desk-minimize","Minimize.mp3","Windows 98 Minimize whoosh"),("desk-restore","Restore Up.mp3","Windows 98 Restore Up whoosh"),("desk-maximize","Maximize.mp3","Windows 98 Maximize whoosh"),("desk-menu-command","Menu Command.mp3","Windows 98 Menu Command click"),("desk-asterisk","Asterisk.mp3","Windows 98 Asterisk")]:
    A(n,w98,f,MS,note)
xp="windows-xp-system-sounds-16-bit-44100-hz"
A("xp-logoff",xp,"Windows XP Logoff Sound.wav",MS,"Windows XP Logoff Sound")
A("xp-startup",xp,"Windows XP Startup.wav",MS,"Windows XP Startup",5.5)
A("xp-hardware-insert",xp,"Windows XP Hardware Insert.wav",MS,"Windows XP device connected, rising two-note")
A("xp-hardware-remove",xp,"Windows XP Hardware Remove.wav",MS,"Windows XP device removed, falling two-note")
A("xp-balloon",xp,"Windows XP Balloon.wav",MS,"Windows XP balloon tip pop")
A("hw-modem-handshake","56kModem56kDialupModemSound","Der 56k Modem Klang - The 56k dialup modem sound.mp3","public domain mark (per archive.org item)","56k dial-up handshake, first 8 s",8)
F("hw-cd-tray-open",505383,"lartti","https://cdn.freesound.org/previews/505/505383_1654547-hq.mp3",CC0,"CD tray opens and closes")
F("hw-cd-tray-mac",106369,"sandyrb","https://cdn.freesound.org/previews/106/106369_14771-hq.mp3",BY,"Mac lab CD tray motor, whirring out")
F("hw-cd-spinup",550459,"607freesound","https://cdn.freesound.org/previews/550/550459_8009151-hq.mp3",CC0,"CD drive spinning up, first 4.5 s",4.5)
F("hw-cd-spin-whirr",119744,"jesabat","https://cdn.freesound.org/previews/119/119744_2075258-hq.mp3",BY,"CD spinning in drive, first 4 s",4)
F("hw-cassette-clunk",477685,"Joao_Janz","https://cdn.freesound.org/previews/477/477685_9961300-hq.mp3",CC0,"Sony vintage cassette player knob/button snap")
F("hw-cassette-press",572138,"220bluebulb","https://cdn.freesound.org/previews/572/572138_10864120-hq.mp3",CC0,"Cassette player button press, first 2 s",2)
F("hw-camera-shutter-flash",353044,"montclairguy","https://cdn.freesound.org/previews/353/353044_5222728-hq.mp3",CC0,"Camera shutter and flash combined")
F("hw-camera-flash-whine",410559,"MichelleGrobler","https://cdn.freesound.org/previews/410/410559_7122722-hq.mp3",CC0,"Old camera flash charge whine and pop")
F("hw-crt-on",881761,"Qvantor","https://cdn.freesound.org/previews/881/881761_19512113-hq.mp3",CC0,"CRT TV turn on")
F("hw-crt-degauss",667514,"Skyrite","https://cdn.freesound.org/previews/667/667514_14288774-hq.mp3",CC0,"CRT monitor degauss thunk, first 3.5 s",3.5)
F("hw-hdd-click",422244,"mrJvfreesound","https://cdn.freesound.org/previews/422/422244_4542465-hq.mp3",CC0,"Seagate hard disk clicking")
F("hw-floppy-insert",636260,"micropolis","https://cdn.freesound.org/previews/636/636260_14036559-hq.mp3",CC0,"Floppy disk inserted, drive latch closes")
F("hw-key-tactile",766640,"StavSounds","https://cdn.freesound.org/previews/766/766640_7862587-hq.mp3",CC0,"Keyboard key, tactile")
F("hw-key-mechanical",378085,"bigmonmulgrew","https://cdn.freesound.org/previews/378/378085_6260145-hq.mp3",CC0,"Mechanical keyboard key, hard")
F("hw-mouse-click",534104,"pbimal","https://cdn.freesound.org/previews/534/534104_11830391-hq.mp3",CC0,"Mouse double click")
F("hw-mouse-click-single",678248,"Pixeliota","https://cdn.freesound.org/previews/678/678248_7806746-hq.mp3",CC0,"Mouse click, first 0.6 s",0.6)
F("toy-bell-small",447142,"f-r-a-g-i-l-e","https://cdn.freesound.org/previews/447/447142_8466114-hq.mp3",BY,"Small high-pitched bell, first 2.5 s",2.5)
F("toy-typewriter-bell",868291,"Mihacappy","https://cdn.freesound.org/previews/868/868291_10594370-hq.mp3",CC0,"Typewriter bell ding")
F("toy-sparkle",462095,"LilMati","https://cdn.freesound.org/previews/462/462095_6142149-hq.mp3",CC0,"Sparkling star twinkle")
F("toy-chime-shine",879797,"Qvantor","https://cdn.freesound.org/previews/879/879797_19512113-hq.mp3",CC0,"Shine chime")
F("toy-xylophone-sweep",232009,"DANMITCH3LL","https://cdn.freesound.org/previews/232/232009_4063700-hq.mp3",BY,"Xylophone sweep, rising run")
F("toy-harp-gliss",490831,"PhonosUPF","https://cdn.freesound.org/previews/490/490831_10350281-hq.mp3",CC0,"Harp glissando")
F("toy-music-box",411629,"JordanWoodland","https://cdn.freesound.org/previews/411/411629_5085627-hq.mp3",CC0,"Ballerina music box")
F("toy-casio-loop",700357,"8bitmyketison","https://cdn.freesound.org/previews/700/700357_15173053-hq.mp3",CC0,"Fake Casio loop 120 BPM, tiny keyboard riff")
F("toy-casio-tinkle",185196,"walkingdistance","https://cdn.freesound.org/previews/185/185196_3138227-hq.mp3",BY,"8-tone tinkle, toy keyboard melody")
F("toy-boink",882275,"Qvantor","https://cdn.freesound.org/previews/882/882275_19512113-hq.mp3",CC0,"Cartoon boink")

def run(c): return subprocess.run(c,capture_output=True,text=True)
def dur(p):
    r=run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p]); 
    try: return float(r.stdout.strip())
    except: return 0.0
man=[]
os.makedirs(O,exist_ok=True)
only=set(sys.argv[1:])
for name,kind,a,lic,note,trim in spec:
    if only and name not in only: continue
    if kind=="ia": url,page=ia(*a); ext=os.path.splitext(a[1])[1]
    else: url=a[2]; page=a[2] and "https://freesound.org/people/%s/sounds/%s/"%(a[1],a[0]); ext=".mp3"
    orig=O+"/"+name+ext
    if not os.path.exists(orig) or os.path.getsize(orig)<500:
        time.sleep(0.4)
        r=run(["curl","-sL","--retry","3","-A",UA,"-o",orig,"-w","%{http_code}",url])
        if r.stdout.strip()!="200" or os.path.getsize(orig)<500: print("FAIL",name,r.stdout,url); 
        if r.stdout.strip()!="200": 
            if os.path.exists(orig): os.remove(orig)
            continue
    out=S+"/"+name+".mp3"
    d0=dur(orig); t=min(trim,d0) if trim else d0
    pre=["-t",str(t)] if trim else []
    fade="afade=t=out:st=%.3f:d=0.03"%max(0,t-0.03) if trim else "anull"
    run(["ffmpeg","-v","error","-y","-i",orig]+pre+["-af","loudnorm=I=-18:TP=-2:LRA=11,"+fade,"-ar","44100","-codec:a","libmp3lame","-b:a","128k","-map_metadata","-1","-metadata","title="+name,out])
    d1=dur(out)
    if d1<t-0.25 or d1>t+0.6:  # loudnorm misbehaved on very short clip: peak-normalise instead
        vd=run(["ffmpeg","-i",orig]+pre+["-af","volumedetect","-f","null","-"]).stderr
        m=re.search(r"max_volume: (-?[\d.]+) dB",vd); g=(-3-float(m.group(1))) if m else 0
        run(["ffmpeg","-v","error","-y","-i",orig]+pre+["-af","volume=%.1fdB,%s"%(g,fade),"-ar","44100","-codec:a","libmp3lame","-b:a","128k","-map_metadata","-1","-metadata","title="+name,out]); d1=dur(out)
    man.append({"file":"sounds/%s.mp3"%name,"source":page,"license":lic,"bytes":os.path.getsize(out),"seconds":round(d1,2),"note":note})
    print(name,os.path.getsize(out),round(d1,2))
json.dump(man,open(ROOT+"/_scripts/sounds_manifest.json","w"),indent=0)
