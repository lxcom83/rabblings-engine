"""Cut a magenta-background UI sheet into transparent PNG pieces.
   python3 tools/cut_ui_sheet.py sheet.jpg outdir name1,name2,...  [merge_px]"""
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
src,out,names=sys.argv[1],sys.argv[2],sys.argv[3].split(',');merge=int(sys.argv[4]) if len(sys.argv)>4 else 24
os.makedirs(out,exist_ok=True)
a=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r,g,b=a[...,0],a[...,1],a[...,2]
k=(np.minimum(r,b)-g)/255.0                     # 1 = pure magenta
cand=k>0.30
lab,n=nd.label(cand)
edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
bg=np.isin(lab,list(edge))|nd.binary_opening(k>0.70,iterations=2)   # magenta joined to the border, or near-pure magenta holes (inside a gear or handle); purple art stays
alpha=np.where(bg,0.0,1.0)
near=nd.binary_dilation(bg,iterations=3)&~bg     # soft edge: unmix the magenta
ka=np.clip((k-0.08)/0.62,0,1)
alpha[near]=1-ka[near]
A=alpha[...,None];M=np.array([255,0,255],np.float32)
col=np.where(A>0.02,(a-(1-A)*M)/np.maximum(A,0.02),0)
col=np.clip(col,0,255)
rgba=np.dstack([col,alpha*255]).astype(np.uint8)
fg=alpha>0.15
grp,m=nd.label(nd.binary_dilation(fg,iterations=merge))
objs=nd.find_objects(grp)
items=[]
for i,sl in enumerate(objs):
  if sl is None:continue
  ys,xs=sl;mask=(grp[sl]==i+1)&fg[sl]
  if mask.sum()<400:continue
  yy,xx=np.nonzero(mask);y0,y1,x0,x1=ys.start+yy.min(),ys.start+yy.max()+1,xs.start+xx.min(),xs.start+xx.max()+1
  items.append((y0,y1,x0,x1,i+1))
# reading order: rows by centre, then left to right
by_top=len(sys.argv)>5 and sys.argv[5]=='top'
key=(lambda t:t[0]) if by_top else (lambda t:(t[0]+t[1])/2)
items.sort(key=key)
rows=[];
for it in items:
  cy=key(it)
  if rows and abs(cy-rows[-1][0])<(200 if by_top else 120): rows[-1][1].append(it)
  else: rows.append([cy,[it]])
order=[it for _,rw in rows for it in sorted(rw,key=lambda t:t[2])]
print(src,'pieces',len(order),'names',len(names))
for j,(y0,y1,x0,x1,gi) in enumerate(order):
  p=4;y0=max(0,y0-p);x0=max(0,x0-p);y1=min(a.shape[0],y1+p);x1=min(a.shape[1],x1+p)
  piece=rgba[y0:y1,x0:x1].copy();piece[...,3]=np.where(grp[y0:y1,x0:x1]==gi,piece[...,3],0)
  nm=names[j] if j<len(names) else 'extra%d'%j
  Image.fromarray(piece).save(os.path.join(out,nm+'.png'),optimize=True)
  print(' ',nm,x1-x0,'x',y1-y0)
