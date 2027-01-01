#!/usr/bin/env python3
"""Ground pictures for render/ground2d.js, made ready from a folder of seamless 1024 x 1024 paintings (ours, in art/land/).
   Usage: landart.py <folder with grass.jpg forest.jpg hills.jpg water.jpg shore.jpg road.jpg concrete.jpg> <out folder>
   - a painting that holds the same patch four times is cut to one patch, its edges blended;
   - for forest and hills a second picture, <name>-cells.png, says for each dot which tree or boulder it belongs to:
     red and green the way to its middle in dots of the picture (128: none), blue its number (0: the ground between).
     So a whole tree or boulder can be kept or left out at the edge of a wood, and none is cut in half."""
import sys,json,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,distance_transform_edt,label,binary_closing
from skimage.segmentation import watershed
from skimage.feature import peak_local_max
src,out=sys.argv[1],sys.argv[2];THINGS={}
def one(a,n=512,b=40):
    for ax in (0,1):
        a=np.moveaxis(a,ax,0);c=a[:n].copy();t=(np.arange(b)/b).reshape(-1,1,1);c[:b]=a[:b]*t+a[n:n+b]*(1-t);a=np.moveaxis(c,0,ax)
    return a
load=lambda n:np.asarray(Image.open(f'{src}/{n}.jpg').convert('RGB'),float)
save=lambda a,n,q=88:Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(f'{out}/{n}.jpg',quality=q,optimize=True)
def cells(a,name,solid,peaks,smooth,least):
    n=a.shape[0];t=lambda x:np.tile(x,(3,3)+(1,)*(x.ndim-2));m=t(solid)
    if peaks is None:
        w,c=label(m);p=range(c)
    else:
      d=gaussian_filter(np.minimum(distance_transform_edt(m),60)+peaks[1]*t(peaks[2]),smooth);p=peak_local_max(d,min_distance=peaks[0],labels=m.astype(int),exclude_border=False)
      mk=np.zeros(m.shape,int)
      for i,(y,x) in enumerate(p):mk[y,x]=i+1
      w=watershed(-d,mk,mask=m)
    cy=np.zeros(len(p)+2);cx=np.zeros(len(p)+2)
    cnt=np.bincount(w.ravel(),minlength=len(p)+2);yy,xx=np.mgrid[:3*n,:3*n];cy=np.bincount(w.ravel(),yy.ravel(),len(p)+2)/np.maximum(cnt,1);cx=np.bincount(w.ravel(),xx.ravel(),len(p)+2)/np.maximum(cnt,1)
    cy=np.round(cy);cx=np.round(cx);L=w[n:2*n,n:2*n];y,x=np.mgrid[n:2*n,n:2*n];o=np.zeros((n,n,3),np.uint8);on=(L>0)&(cnt[L]>=least)
    ids={};num=np.zeros(len(p)+2,int)
    for k in np.unique(L[on]):
        q=(int(cy[k])%n//2,int(cx[k])%n//2);ids.setdefault(q,len(ids)%255+1);num[k]=ids[q]
    dx=np.clip((cx[L]-x),-127,127);dy=np.clip((cy[L]-y),-127,127)
    o[...,0]=np.where(on,128+dx,128);o[...,1]=np.where(on,128+dy,128);o[...,2]=np.where(on,num[L],0);Image.fromarray(o).save(f'{out}/{name}-cells.png',optimize=True)
    # where each one stands and how large it is, in parts of the patch, for standing 3D ones there (render/wild3d.js)
    THINGS[name]=[[round((cx[k]%n)/n,4),round((cy[k]%n)/n,4),round(float((cnt[k]/np.pi)**.5)/n,4)] for k in range(1,len(cnt)) if cnt[k]>=least and n<=cx[k]<2*n and n<=cy[k]<2*n and cnt[k]<n*n/4]
    print(name,len(ids),'things','solid',round(on.mean(),2),'farthest',int(max(np.abs(dx[on]).max(),np.abs(dy[on]).max())));return L*on
for n in ('grass','forest','hills','water'):
    a=one(load(n));save(a,n)
    if n=='forest':
        g=a.mean(2);s=gaussian_filter(np.tile(g,(3,3)),9)[512:1024,512:1024];solid=gaussian_filter(np.tile(g,(3,3)),1.5)[512:1024,512:1024]>42;solid=binary_closing(np.tile(solid,(3,3)),iterations=3)[512:1024,512:1024]
        L=cells(a,n,solid,(13,.9,s),3,60)
    if n=='hills':
        mx,mn=a.max(2),a.min(2);f=gaussian_filter(np.tile((mx-mn)/np.maximum(mx,1)-(a.mean(2)-90)/400,(3,3)),2)[512:1024,512:1024];solid=f<.2
        L=cells(a,n,solid,None,5,90)
    if n in('forest','hills'):
        rng=np.random.default_rng(2);c=rng.integers(60,255,(L.max()+1,3));c[0]=0;Image.fromarray(np.hstack([a,c[L]*.6+a*.4]).clip(0,255).astype(np.uint8)).save(f'/tmp/cells_{n}.png')
for n in ('shore','road','concrete'):
    a=load(n);save(np.asarray(Image.fromarray(a.astype(np.uint8)).resize((512,512),Image.LANCZOS),float) if n!='shore' else a,n,78)
open(f'{out}/things.json','w').write(json.dumps(THINGS,separators=(',',':')))
