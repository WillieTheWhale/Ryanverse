import sys
from PIL import Image
out=sys.argv[1]; fs=sys.argv[2:]; cols=int(__import__('os').environ.get('COLS','3')); W=int(__import__('os').environ.get('TW','640'))
ims=[Image.open(f).convert('RGB') for f in fs]
ims=[i.resize((W,round(i.size[1]*W/i.size[0]))) for i in ims]
H=max(i.size[1] for i in ims); rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(W*cols+4*(cols-1),H*rows+4*(rows-1)),'white')
for k,i in enumerate(ims): S.paste(i,((k%cols)*(W+4),(k//cols)*(H+4)))
S.save(out,quality=90)
