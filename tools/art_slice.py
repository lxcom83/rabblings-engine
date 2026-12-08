# Cut a Gemini sheet (JPG, magenta background) into frames with clean transparent edges.
import sys,json,numpy as np
from PIL import Image
from scipy import ndimage
def key(im):
    a=np.asarray(im.convert('RGB')).astype(np.int16); r,g,b=a[...,0],a[...,1],a[...,2]
    # how "magenta" each pixel is: strong red and blue, weak green
    mag=np.minimum(r,b)-g
    bg=(mag>95)&(np.abs(r-b)<110)
    fringe=(mag>45)&~bg
    return a,bg,fringe
def slice_sheet(path,minarea=900,merge=4):
    im=Image.open(path); a,bg,fringe=key(im)
    fg=~bg
    fg=ndimage.binary_opening(fg,iterations=1)
    lab,n=ndimage.label(ndimage.binary_dilation(fg,iterations=merge))
    objs=ndimage.find_objects(lab); out=[]
    for i,sl in enumerate(objs):
        m=(lab[sl]==i+1)&fg[sl]
        if m.sum()<minarea: continue
        sub=a[sl].copy()
        # pull magenta spill out of edge pixels: drop red/blue towards green
        f=fringe[sl]&m; s=sub[f]; avg=(s[:,0]+s[:,2])//2
        s[:,0]=np.minimum(s[:,0],s[:,1]+ (s[:,0]-avg)//2+40); s[:,2]=np.minimum(s[:,2],s[:,1]+(s[:,2]-avg)//2+40); sub[f]=s
        alpha=(m*255).astype(np.uint8); alpha[f]=160
        rgba=np.dstack([np.clip(sub,0,255).astype(np.uint8),alpha])
        y0,x0=sl[0].start,sl[1].start
        out.append(dict(x=x0,y=y0,w=rgba.shape[1],h=rgba.shape[0],img=Image.fromarray(rgba,'RGBA')))
    # rows: group by vertical centre
    out.sort(key=lambda o:o['y']+o['h']/2); rows=[]
    for o in out:
        c=o['y']+o['h']/2
        if rows and abs(c-rows[-1]['c'])<max(60,o['h']*0.45): rows[-1]['items'].append(o); rows[-1]['c']=np.mean([q['y']+q['h']/2 for q in rows[-1]['items']])
        else: rows.append(dict(c=c,items=[o]))
    res=[]
    for r in rows:
        its=sorted(r['items'],key=lambda o:o['x']); merged=[]
        for o in its:
            if merged:
                p=merged[-1]; ov=min(p['x']+p['w'],o['x']+o['w'])-max(p['x'],o['x'])
                if ov>0.3*min(p['w'],o['w']):
                    x0,y0=min(p['x'],o['x']),min(p['y'],o['y']); x1,y1=max(p['x']+p['w'],o['x']+o['w']),max(p['y']+p['h'],o['y']+o['h'])
                    c=Image.new('RGBA',(x1-x0,y1-y0)); c.alpha_composite(p['img'],(p['x']-x0,p['y']-y0)); c.alpha_composite(o['img'],(o['x']-x0,o['y']-y0))
                    merged[-1]=dict(x=x0,y=y0,w=x1-x0,h=y1-y0,img=c); continue
            merged.append(o)
        big=max(m['w']*m['h'] for m in merged)
        res.append([m for m in merged if m['w']*m['h']>big*0.04])
    return [r for r in res if r]
if __name__=='__main__':
    rows=slice_sheet(sys.argv[1]); print([len(r) for r in rows],[[ (o['w'],o['h']) for o in r] for r in rows][:3])
