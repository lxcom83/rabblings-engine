/* Rabblings Engine: Red Baron 3D, a page of the game's own screens drawn as the game draws them. Our own code, written from
   the player's files (see redbaron/FORMATS.md, "The books, boards and maps").

     RabRBPage.font(bytes)            a PFNT font of rbshell.vol (cour9.pft, chalk14.pft ...): {height, base, width(s), glyph(c)}
     RabRBPage.page(w, h)             an 8-bit page, the game's own way of drawing: a palette index a dot
       .blit(pic, x, y, o)            a picture (index 0 shows through unless o.solid); o.scale 2 draws every other dot (the
                                      planner's half-size map), o.zoom 2 each dot twice over (the debrief's map), o.src a part
       .text(font, s, x, y, ink, o)   words at x, y (the line's top); a font of one colour takes ink, a chalk font keeps its own;
                                      o.align 'center' or 'right' within o.w
       .wrap(font, s, w)              the lines s takes in w dots, broken at spaces and returns
       .fill(x, y, w, h, c), .line(x0, y0, x1, y1, c), .rect(x, y, w, h, c)
       .paint(canvas, palette)        onto a canvas of the page's size
     RabRBPage.near(palette, r, g, b) the palette index nearest a colour (for a font's ink)
     RabRBPage.REGIONS, mapXY(map, lat, lon)  the planner's region maps (planreg0 to 4.bmp, 1220 by 900) and where a place
                                      of a map's landmarks falls on its region's map, in its dots
   Nothing of the game is kept here: the pictures, fonts and words are the player's own. */
(function(root){
'use strict';
const tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]),u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,i32=(b,o)=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24;
const SH=()=>root.RabRBShell||(typeof require!=='undefined'?require('./rbshell.js'):null);
/* PFNT (certain, read from the fonts themselves): 'PFNT' u32, 'head' (48 bytes: u32 version 1, u32, u32, u32 the count of
   glyphs, u32 the line's height, u32 the baseline, u32 255, u32, u32 the cell height when every glyph fills its cell, else 0,
   ...), then a PBMA: 'head' (two counts), 'user' (12 bytes a glyph: i32 how far the glyph's foot is below the baseline, two
   more), then a PBMP a glyph. The glyphs run from character 256 - count (1 for the 255 of the plain fonts, 32 for the 224 of
   the chalk ones). A plain font's dots are 255 where there is ink; a chalk font's are colours of the board's own palette */
function font(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(tag(b,0)!=='PFNT')throw new Error('This font could not be read.');
  const H=16,count=u32(b,H+12),height=u32(b,H+16),base=u32(b,H+20),cell=u32(b,H+32);
  const pba=b.subarray(H+48),glyphs=SH().pictures(pba);let user=null;
  for(let p=8;p+8<=pba.length&&p<64;p+=4)if(tag(pba,p)==='user'){user=p+8;break;}
  const dy=i=>user!=null&&user+i*12+4<=pba.length?i32(pba,user+i*12):0,first=256-count;
  const one=glyphs.every(g=>{for(const v of g.px)if(v&&v!==255)return false;return true;});
  const glyph=c=>{const i=c-first;return i>=0&&i<glyphs.length?glyphs[i]:null;};
  const top=(c,g)=>cell?0:base-g.h+dy(c-first);
  return {height,base,cell,first,count,plain:one,glyph,top,
    width(s){let w=0;for(const ch of String(s)){const g=glyph(ch.charCodeAt(0)&255);w+=g?g.w:0;}return w;}};}
function near(P,r,g,b){let best=0,bd=1e9;for(let i=1;i<256;i++){const d=(P[i*4]-r)**2+(P[i*4+1]-g)**2+(P[i*4+2]-b)**2;if(d<bd){bd=d;best=i;}}return best;}
function page(w=640,h=480){const px=new Uint8Array(w*h);
  const P={w,h,px,
    blit(pic,x,y,o={}){if(!pic)return P;x=Math.round(x);y=Math.round(y);const sc=o.zoom?1/o.zoom:(o.scale||1),[sx,sy,sw,sh]=o.src||[0,0,pic.w,pic.h],dw=Math.floor(sw/sc),dh=Math.floor(sh/sc);
      for(let j=0;j<dh;j++){const Y=y+j;if(Y<0||Y>=h)continue;const row=(sy+j*sc|0)*pic.w;for(let i=0;i<dw;i++){const X=x+i;if(X<0||X>=w)continue;const v=pic.px[row+(sx+i*sc|0)];if(v||o.solid)px[Y*w+X]=o.ink!=null&&v?o.ink:v;}}return P;},
    fill(x,y,ww,hh,c){for(let j=Math.max(0,y);j<Math.min(h,y+hh);j++)px.fill(c,j*w+Math.max(0,x),j*w+Math.min(w,x+ww));return P;},
    rect(x,y,ww,hh,c){P.fill(x,y,ww,1,c);P.fill(x,y+hh-1,ww,1,c);P.fill(x,y,1,hh,c);P.fill(x+ww-1,y,1,hh,c);return P;},
    line(x0,y0,x1,y1,c,wd=1){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
      for(let n=0;n<4000;n++){for(let a=0;a<wd;a++)for(let bb=0;bb<wd;bb++){const X=x0+a,Y=y0+bb;if(X>=0&&Y>=0&&X<w&&Y<h)px[Y*w+X]=c;}if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}return P;},
    text(f,s,x,y,ink,o={}){if(!f)return 0;s=String(s==null?'':s);let X=x;const z=o.zoom||1,tw=f.width(s)*z;if(o.w!=null){if(o.align==='center')X=x+Math.floor((o.w-tw)/2);else if(o.align==='right')X=x+o.w-tw;}
      for(const ch of s){const c=ch.charCodeAt(0)&255,g=f.glyph(c);if(!g)continue;if(o.halo!=null)for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1]])P.blit(g,X+a,y+f.top(c,g)*z+b,{ink:o.halo,zoom:z});P.blit(g,X,y+f.top(c,g)*z,{ink:f.plain?ink:null,zoom:z});X+=g.w*z;}return tw;},
    wrap(f,s,ww){const out=[];for(const para of String(s||'').replace(/\r/g,'').split('\n')){const ind=/^ */.exec(para)[0];let line=ind,first=true;for(const word of para.slice(ind.length).replace(/ +$/,'').split(' ')){const t=first?line+word:line+' '+word;if(!first&&f.width(t)>ww){out.push(line);line=word;}else line=t;first=false;}out.push(line);}return out;},   /* a paragraph's own indent kept, as the game's books show it */
    paint(cv,pal){const g=cv.getContext('2d'),im=g.createImageData(w,h),d=im.data;for(let i=0;i<w*h;i++){const k=px[i]*4;d[i*4]=pal[k];d[i*4+1]=pal[k+1];d[i*4+2]=pal[k+2];d[i*4+3]=255;}g.putImageData(im,0,0);return cv;}};
  return P;}
/* The planner's maps (certain: the pictures' own names, Baron.exe 0x534220; the five tabs FRONT, FLANDERS, MARNE, VERDUN,
   ALSACE are planreg0 to 4). Where a place falls on a region's map (found on the original's own screens, the planner run
   under Wine: its aerodromes' marks against their landmarks, 61 of 65 on the Marne, 69 of 120 in Flanders within two dots,
   45 of 57 at Verdun, 20 of 28 in Alsace): x = 372.37 lon + b, y = -573.46 lat + d, in the map's full-size dots. The
   planner shows the map at half size from 10, 10; the debrief at full size about the event */
const KX=372.37,KY=-573.46;
const REGIONS=[{pic:'planreg0.bmp',name:'Front'},{pic:'planreg1.bmp',map:1,b:-320.5,d:29437.0,name:'Flanders'},{pic:'planreg2.bmp',map:0,b:-570.0,d:28612.6,name:'Marne'},
  {pic:'planreg3.bmp',map:2,b:-1323.6,d:28560.8,name:'Verdun'},{pic:'planreg4.bmp',map:3,b:-1808.5,d:28200.4,name:'Alsace'}];
const regionOf=map=>REGIONS.findIndex(r=>r.map===map);
function mapXY(map,lat,lon){const r=REGIONS[regionOf(map)];if(!r)return null;return {region:regionOf(map),x:KX*lon+r.b,y:KY*lat+r.d};}
function latLon(map,x,y){const r=REGIONS[regionOf(map)];if(!r)return null;return {lat:(y-r.d)/KY,lon:(x-r.b)/KX};}
const api={font,page,near,REGIONS,regionOf,mapXY,latLon,KX,KY};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBPage=api;
})(typeof window!=='undefined'?window:globalThis);
