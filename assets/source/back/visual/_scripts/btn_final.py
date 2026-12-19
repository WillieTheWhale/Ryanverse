import os, re, json, random, hashlib, shutil
from PIL import Image
random.seed(5)
drop=set('discord_now best_chrome fblycos_adbtn flash202x justsay king 18plus_only twitter twitterbutton ytbutton wacdiscord yay_its_a_button skirt springbreakdiscounts springbreak monero-now monero_now legalize_now legalize-it kys_now ktlnow macmade3 spy-now hpvac-now hs25_now herc_now om_8831 18-only publicdomain wnabidjan ymusic hq-button15 hqbutton15 rps_now pingtool_now'.split())
names=sorted(os.listdir('_raw/btn'))
cats=[('browser',r'netscape|ns4now|netnow|msie|explorer|iexplorer|ie_|ie5|ie\d|mozilla|firefox|any.?browser|anybrowser|opera|browse|aol|lynx|k-?meleon|mie|ie_only'),
 ('plugin',r'shock|flash|real|quicktime|qtime|java|midi_plug|djvu|plug|acro|dhtml|pdf'),
 ('notepad',r'notepad|made.?with|built'),
 ('mac',r'mac|apple|imac'),
 ('host',r'geocit|geo-?citi|geo88|angelfire|tripod|xoom|fortunecity|homestead|lycos|neocities|hosted'),
 ('ring',r'ring|webring'),
 ('music',r'mp3|music|midi|audio|winamp|radio|cd|song|dj|sonar|boomb'),
 ('guestbook',r'guest|sign|gbook'),
 ('anti',r'anti|free|sucks|ie_only|nofram|no_|not_'),
 ('res',r'800|1024|640|resol|best|view|screen|srgb')]
def cat(n):
    for c,p in cats:
        if re.search(p,n,re.I): return c
    return 'misc'
keep=[]
for n in names:
    stem=n.rsplit('.',1)[0]
    if stem in drop or any(d in stem for d in drop if len(d)>6): continue
    im=Image.open('_raw/btn/'+n).convert('RGBA')
    if im.size!=(88,31): continue
    colors=len(set(im.getdata()))
    if colors<4: continue
    keep.append((n,cat(n)))
print(len(keep))
caps={'browser':24,'plugin':16,'notepad':12,'mac':14,'host':16,'ring':8,'music':14,'guestbook':10,'anti':10,'res':12,'misc':40}
by={}
for n,c in keep: by.setdefault(c,[]).append(n)
final=[]
for c,l in by.items():
    random.shuffle(l); final+= [(n,c) for n in l[:caps[c]]]
print({c:len(l) for c,l in by.items()}, len(final))
os.makedirs('buttons88x31',exist_ok=True)
man=[]; cnt={}
for n,c in sorted(final,key=lambda x:(x[1],x[0])):
    cnt[c]=cnt.get(c,0)+1
    out=f'buttons88x31/btn-{c}-{cnt[c]:03d}.gif'
    shutil.copy('_raw/btn/'+n,out)
    man.append({'file':out,'source':'https://cyber.dabamos.de/88x31/'+n,'license':'not stated','w':88,'h':31,'bytes':os.path.getsize(out),'note':'88x31 button, original file '+n})
json.dump(man,open('_raw/btn_man.json','w'))
