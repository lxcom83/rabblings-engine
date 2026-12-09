# Cuts the player-view sheets (hands, spell projectiles, impacts) into frames by fixed slots.
# Hands keep the same box across a set so they do not jump between frames. python3 tools/art_fx.py
import os,glob,json,numpy as np
from PIL import Image
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import art_slice as S
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R=ROOT+"/art/ascension/gemini-raw/"; OUT=ROOT+"/art/ascension/demo/"
def keyed(sid):
    im=Image.open(glob.glob(R+sid+'_*.jpg')[0]); a,bg,fringe=S.key(im)
    sub=a.copy();f=fringe;s=sub[f];avg=(s[:,0]+s[:,2])//2
    s[:,0]=np.minimum(s[:,0],s[:,1]+(s[:,0]-avg)//2+40);s[:,2]=np.minimum(s[:,2],s[:,1]+(s[:,2]-avg)//2+40);sub[f]=s
    alpha=np.where(bg,0,np.where(fringe,150,255)).astype(np.uint8)
    return Image.fromarray(np.dstack([np.clip(sub,0,255).astype(np.uint8),alpha]),'RGBA')
def slots(im,y0,y1,n,x0=0,x1=None,skip=()):
    x1=x1 or im.width;w=(x1-x0)/n
    return [im.crop((round(x0+i*w),y0,round(x0+(i+1)*w),y1)) for i in range(n) if i not in skip]
def save_set(folder,name,ims,h,shared=True,minpix=60):
    os.makedirs(OUT+folder,exist_ok=True)
    boxes=[im.getchannel('A').point(lambda v:255 if v>200 else 0).getbbox() for im in ims]
    files=[]
    if shared:   # one box for the whole set, so frames line up
        bb=[min(b[0] for b in boxes if b),min(b[1] for b in boxes if b),max(b[2] for b in boxes if b),max(b[3] for b in boxes if b)]
        ims=[im.crop(bb) for im in ims]
    else: ims=[im.crop(b) for im,b in zip(ims,boxes) if b]
    sc=h/max(im.height for im in ims)
    for i,im in enumerate(ims):
        im2=im.resize((max(1,round(im.width*sc)),max(1,round(im.height*sc))),Image.LANCZOS)
        fn='%s_%02d.png'%(name,i);im2.save(OUT+folder+'/'+fn,optimize=True);files.append(fn)
    return files
man={}
# hands: B1 idle (2), B2 ember (4), B3 shards (4), B4 rift (5); bottom of the slot is the bottom of the screen
B1=keyed('42');B2=keyed('41');B3=keyed('40');B4=keyed('39')
def bottom(ims):  # keep the bottom edge: pad crops so the hands touch the bottom of the picture
    return ims
hands={}
hands['idle']=save_set('hands','idle',slots(B1,500,1288,2),240)
hands['ember']=save_set('hands','ember',slots(B2,330,726,4),240)
hands['shards']=save_set('hands','shards',slots(B3,330,945,4),240)
hands['rift']=save_set('hands','rift',slots(B4,230,510,5),240)
man['hands']=hands
# projectiles (B5) and impacts (B6), each frame trimmed on its own and centred by the game
P=keyed('38');I=keyed('37')
fx={}
fx['ember']=save_set('fx','ember',slots(P,120,450,4),48,shared=False)
fx['shard']=save_set('fx','shard',slots(P,650,900,4,skip=(2,3)),40,shared=False)
fx['rift']=save_set('fx','rift',slots(P,1050,1520,4),64,shared=False)
fx['emberhit']=save_set('fx','emberhit',slots(I,60,480,5,x0=215,x1=2365),128,shared=False)
fx['shardhit']=save_set('fx','shardhit',slots(I,520,940,4,x0=430,x1=2150),96,shared=False)
fx['rifthit']=save_set('fx','rifthit',slots(I,960,1420,6,x0=0,x1=2576),160,shared=False)
man['fx']=fx
mp=OUT+'manifest.json';M=json.load(open(mp));M.update(man);json.dump(M,open(mp,'w'),indent=1)
print({k:{a:len(b) for a,b in v.items()} for k,v in man.items()})
