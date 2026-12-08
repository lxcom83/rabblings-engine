# Cuts the raw Gemini sheets into the demo frames in art/ascension/demo (python3 tools/art_export.py).
import sys,json,os,glob; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import art_slice as S
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R=ROOT+"/art/ascension/gemini-raw/"; OUT=ROOT+"/art/ascension/demo/"
cache={}
def rows(sid):
    if sid not in cache: cache[sid]=S.slice_sheet(glob.glob(R+sid+'_*.jpg')[0])
    return cache[sid]
def pick(spec): # "05r0:0-4" -> list of images
    sid,rest=spec.split('r'); r,idx=rest.split(':'); a,b=(idx.split('-')+[idx])[:2]
    return [o['img'] for o in rows(sid)[int(r)][int(a):int(b)+1]]
# target heights in pixels for the biggest frame of each set (about 2x the brief's sizes, for sharpness)
CAST={
 'gnawling':dict(h=80,angles='05r0:0-4',walk='06r0:0-3',attack='06r1:0-2'),
 'kilnborn':dict(h=192,angles='19r0:0-4',walk='17r0:0-3',attack='17r0:4-7',death='17r1:0-5'),
 'cinderling':dict(h=150,angles='27r0:0-0',walk='27r0:0-5',attack='27r2:0-2',death='27r2:3-4'),
 'warden':dict(h=300,angles='16r0:0-2',walk='16r1:0-3',attack='16r1:4-6',death='17r1:3-5'),
 'weaveleech':dict(h=150,angles='28r1:0-4',walk='32r0:0-3',attack='32r0:4-5',death='32r3:0-4'),
 'tallyman':dict(h=200,angles='12r0:0-0',walk='12r0:0-8',attack='12r1:1-2',death='12r1:3-4',ring='12r1:0-0'),
 'kilnking':dict(h=420,angles='36r0:0-0,33r0:0-3',walk='33r0:0-0',attack='35r1:0-1',death='35r3:0-3',fireball='35r1:2-2'),
 'crystals':dict(h=72,angles='18r0:0-4'),
 'textures':dict(h=128,items='01r0:0-3,01r2:0-0,01r3:0-1'),
}
man={}
for name,c in CAST.items():
    os.makedirs(OUT+name,exist_ok=True); man[name]={}
    sets={k:sum([pick(s) for s in v.split(',')],[]) for k,v in c.items() if k!='h'}
    big=max(im.height for v in sets.values() for im in v)
    for k,ims in sets.items():
        files=[]
        for i,im in enumerate(ims):
            sc=c['h']/big if name!='textures' else 128/max(im.size)
            im2=im.resize((max(1,round(im.width*sc)),max(1,round(im.height*sc))),Image.LANCZOS)
            fn='%s_%02d.png'%(k,i); im2.save(OUT+name+'/'+fn,optimize=True); files.append(fn)
        man[name][k]=files
json.dump(man,open(OUT+'manifest.json','w'),indent=1)
print(json.dumps({k:{a:len(b) for a,b in v.items()} for k,v in man.items()}))
