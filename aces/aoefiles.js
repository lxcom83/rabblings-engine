/* Rabblings Engine: Aces Over Europe (Dynamix, 1993), reading the player's own files. Our own code, written from the files.
   Nothing of the game is stored with the engine: every byte here comes from the player's copy, in the page.
   The packing (run-length, LZW) and the tagged chunks are Dynamix's and live in dynamix/files.js (RabDyn).

     RabAces.dyn(bytes)            -> {names(), has(name), get(name) -> Uint8Array}   a DYN archive (SIM1.DYN, COMMON1.DYN ...)
     RabAces.layers(list)          -> the same three calls over several archives, the later ones winning
     RabAces.palette(bytes)        -> Uint8Array(1024) RGBA   a .PAL (256 colours of 6 bits)
     RabAces.screen(bytes)         -> {w: 320, h: 200, px}    a .SCR full-screen picture (palette indexes)
     RabAces.pictures(bytes)       -> [{w, h, px, kind, ox, oy}]   a .BMP: every picture in it; kind 'bin' (16 colours when the file
                                      has no VGA half), 'vqt' (quadtree), 'scn' (rows of runs; colours 0 to 15 over a base the
                                      game adds; px 255 is see-through; ox, oy where its first row starts)
     RabAces.table(bytes)          -> {names, count, shape(i or name)}   a .TBL shape table (one aircraft, or the world's 82 shapes)
       shape: {name, flags, kind, layer, shift, unit (metres to a unit), radius, min, max, levels: [{size, nodes}]}
       node:  {part (-1 none), state, anchor [x, y, z], pts Int16Array, faces}
       face:  {flags, solid, cull, shaded, ground, colour, colour2, other [2], normal [x, y, z] or null, v [point indexes],
               vn [normal indexes, one a corner] or null}
     RabAces.shades(bytes)         -> Uint8Array(256)   SHADES.DAT: how many darker steps each colour has below it
     RabAces.templates(bytes)      -> [{name, size, objects: [{shape, x, y, z}]}]   AW1.MBL: airfields, towns, bridges, set out in metres
     RabAces.world(bytes)          -> {objects: [{shape, x, y, z}], places: [{type, x, y, z, heading}]}   AW1.WD3, metres, x east, y north
     RabAces.ground(world, table, templates, o) -> what RabFlyGround.build takes ({n, nd, cell, height, square, texture}) and
                                      {origin, pixels(key), polys, hills}: the flat ground drawn from the game's own polygons;
                                      and what RabFlyLand.build takes for pieces on atlas pages: {keys, picture(key) -> {w, h, rgba},
                                      slot(key) -> [page, col, row], pad: 0}; picture's alpha is 0 on water
     RabAces.aircraft(bytes)       -> [{text, role, maker, date, top, ceiling, climb, range, crew, engine, empty, length, span, loaded ...}]
                                      PLTEXT0.DAT: the game's own aircraft table, in the order of AIRCRAFT
     RabAces.flightModel(bytes)    -> {words, stall (mph), limit (mph), turn and roll (degrees a second), power [9]}   an .FMD, as far as it is read
     RabAces.gauges(bytes)         -> {panel, top, pieces, list: [{file, frame, x, y, cx, cy, colour, kind}]}   a .GAU: the instrument panel
     RabAces.targets(bytes)        -> [{id, name, x, y, kind, kindName, owners, side(day)}]   TARGET.1: the map's 403 named places, metres
     RabAces.mission(bytes)        -> a historical mission (MISS0.DAT to MISS27.DAT): {kind, day, date, points, planes, ships, vehicles,
                                      fields, groups, words, player: {id, side, group}, route: the player's waypoints with their words}
     RabAces.histories(bytes)      -> [{title, orders, what, after}]   HISTTXT0.DAT: the 28 historical missions' texts
     RabAces.sentences(bytes)      -> [[sentence]]   BRIEF.DAT, DEBRIEF.DAT, FLTPLAN.DAT ...: the game's sentences, in its groups
     RabAces.nameList(bytes)       -> [name]   PILOT0.TXT, VFNAME0.TXT, SFNAME0.TXT
     RabAces.date(day) -> {y, m, d, text}, RabAces.dayOf(y, m, d)   the game's days count from 31 December 1899
     RabAces.sounds(files)         -> {patch, mt32: {timbres, program}, sim: [{n, name, sound}], named: Map(name -> {id, from, flags, sound})}
                                      the game's sounds and songs, read by audio/sci.js (AOEMENUS, MEDALS, MACHGUN, *radialext ...)
     RabAces.AIRCRAFT              -> the 21 aircraft, in the game's order, by the names their files carry
     RabAces.FOOT                  -> 0.3048; a shape's unit is a tenth of a foot times 2^shift

   File layouts, as read from the files (see aces/FORMATS.md):
   DYN   'Dynamix Volume File' 0, 26, ... u16 count at 32; then count entries of [u16 hash, u16 length in 4-byte steps] (the
         first entry's length is the header's); then each file: 13-byte name, u32 size, the bytes, padded to 4.
   TBL   chunks MAP (names), APP, GID (ground footprints, not read), DAT. DAT: far pointers [u16 offset, u16 segment], one a
         shape; a shape's own offsets count from segment * 16. Shape: u8 flags (64 solid object, 32 no box), u8 kind,
         u8 layer, u8 shift, u16, u16 size, u16 levels, u16 level table, u16 radius, [min x y z, max x y z unless flag 32];
         level: u16 size on screen, u16 nodes, u16 offset; node (14 bytes): u8 part, u8 first point (its anchor), u8, u8 points,
         u16 points offset, u16 state, u16 face block, 4 zero; face block: u16 0, u16 faces, u16 offset, u16 0;
         face (8 bytes): u8 flags, 4 colour bytes, u8 normal's point, u16 offset of its point list (bytes, 255 ends, 254
         starts one normal a corner). Points are i16 x, y, z; normals are points 2048 long. x across, y forward, z up. */
(function(root){
'use strict';
const D=root.RabDyn||require('../dynamix/files.js');
const {U16,I16,U32,I32,asBytes,text,chunks,packed}=D;
const FOOT=0.3048,UNIT=FOOT/10;
const AIRCRAFT=['ME_109G','ME_109K','FW_190A','FW_190F','FW_190D','JU_88','ME_262','ARADO','TYPHOON','TEMPEST','SPIT_IX','SPIT_14','MOS_18','MOS_VI','P51','P38_J','P47','B26','B25_D','B17_G','B24_J'];

/* ---------- DYN ---------- */
function dyn(bytes){const b=asBytes(bytes);if(text(b,0,19)!=='Dynamix Volume File')throw new Error('This is not a Dynamix archive (it does not begin with Dynamix Volume File).');
  const n=U16(b,32),E=new Map();let p=36+n*4;
  while(p+17<=b.length){const name=text(b,p,13).toLowerCase(),size=U32(b,p+13);if(!name||p+17+size>b.length)break;E.set(name,{off:p+17,size});p=(p+17+size+3)&~3;}
  if(E.size!==n-1&&E.size!==n)throw new Error('This archive\'s list does not match its files ('+E.size+' of '+n+').');
  return {names:()=>[...E.keys()],has:f=>E.has(String(f).toLowerCase()),get(f){const e=E.get(String(f).toLowerCase());return e?b.subarray(e.off,e.off+e.size):null;},info:f=>E.get(String(f).toLowerCase())||null};}
function layers(list){list=list.filter(Boolean);const find=n=>{for(let i=list.length-1;i>=0;i--)if(list[i].has(n))return list[i];return null;};
  return {names:()=>[...new Set(list.flatMap(v=>v.names()))],has:n=>!!find(n),get:n=>{const v=find(n);return v?v.get(n):null;}};}
const part=(cs,path)=>{const c=cs.find(c=>c.path===path);return c?c.data:null;};

/* ---------- palettes and pictures ---------- */
function palette(bytes){const d=part(chunks(bytes),'PAL/VGA');if(!d||d.length<768)throw new Error('This palette could not be read.');
  const out=new Uint8Array(1024);for(let i=0;i<256;i++){for(let k=0;k<3;k++){const v=d[i*3+k]&63;out[i*4+k]=v<<2|v>>4;}out[i*4+3]=255;}return out;}
/* two packed halves of four bits a pixel: BIN the low four, VGA the high four; the first pixel of a byte is its high half */
function nibbles(lo,hi,n,at){const px=new Uint8Array(n);for(let i=0;i<n;i++){const j=at+i,s=(j&1)?0:4;px[i]=((lo[j>>1]>>s)&15)|(hi?((hi[j>>1]>>s)&15)<<4:0);}return px;}
function screen(bytes){const cs=chunks(bytes),lo=part(cs,'SCR/BIN'),hi=part(cs,'SCR/VGA');if(!lo)throw new Error('This screen could not be read.');
  return {w:320,h:200,px:nibbles(packed(lo),hi?packed(hi):null,64000,0)};}
/* VQT: a quadtree. Four bits say which quarters are split again (8 top left, 4 top right, 2 bottom left, 1 bottom right);
   a quarter not split is a block: a count of colours less one (in as many bits as the block's area needs), then either
   every pixel as a byte, or one colour, or the colours and an index a pixel. Blocks are written column by column. */
function vqt(src,w,h){const px=new Uint8Array(w*h);let bp=0;const lim=src.length*8+64;
  const bits=n=>{let v=0;for(let i=0;i<n;i++,bp++)v|=(((src[bp>>3]||0)>>(bp&7))&1)<<i;return v;};
  function block(x,y,bw,bh){if(!bw||!bh)return;if(bw===1&&bh===1){px[y*w+x]=bits(8);return;}
    const area=bw*bh;let nb=8;if(area<256){nb=0;let a=area-1;do{nb++;a>>=1;}while(a);}
    let first=bits(nb),ib=0;const nc=(first&255)+1;while(first){ib++;first>>=1;}
    if(area*8<=area*ib+nc*8){for(let xx=x;xx<x+bw;xx++)for(let yy=y;yy<y+bh;yy++)px[yy*w+xx]=bits(8);return;}
    if(nc===1){const v=bits(8);for(let xx=x;xx<x+bw;xx++)for(let yy=y;yy<y+bh;yy++)px[yy*w+xx]=v;return;}
    const t=new Uint8Array(nc);for(let i=0;i<nc;i++)t[i]=bits(8);
    for(let xx=x;xx<x+bw;xx++)for(let yy=y;yy<y+bh;yy++)px[yy*w+xx]=t[bits(ib)];}
  function quad(x,y,qw,qh){if(!qw&&!qh)return;if(bp>lim)throw new Error('A picture runs past its end.');const m=bits(4),wl=qw>>1,wr=(qw+1)>>1,ht=qh>>1,hb=(qh+1)>>1;
    (m&8?quad:block)(x,y,wl,ht);(m&4?quad:block)(x+wl,y,wr,ht);(m&2?quad:block)(x,y+ht,wl,hb);(m&1?quad:block)(x+wl,y+ht,wr,hb);}
  quad(0,0,w,h);return {px,used:(bp+7)>>3};}
/* SCN: rows of runs. A byte's top two bits: 0 next row, stepping back its count (and 64 times the next byte, when that is
   1 to 63); 1 step forward (a count of 0 ends the picture); 2 a run of one colour; 3 that many colours, four bits each. */
function scn(src,w,h){const px=new Uint8Array(w*h).fill(255),pts=[];let p=0,x=0,y=0,end=false;
  while(p<src.length&&!end){const c=src[p++],op=c>>6,n=c&63;
    if(op===0){let back=n;if(p<src.length&&src[p]>0&&src[p]<64)back+=src[p++]*64;x-=back;y++;}
    else if(op===1){if(n===0&&p>1)end=true;else x+=n;}
    else if(op===2){const v=src[p++];for(let k=0;k<n;k++)pts.push(x++,y,v);}
    else{for(let k=0;k<n;k++){const b=src[p+(k>>1)];pts.push(x++,y,k&1?b&15:b>>4);}p+=(n+1)>>1;}}
  let x0=1e9,y0=1e9;for(let i=0;i<pts.length;i+=3){if(pts[i]<x0)x0=pts[i];if(pts[i+1]<y0)y0=pts[i+1];}
  for(let i=0;i<pts.length;i+=3){const X=pts[i]-x0,Y=pts[i+1]-y0;if(X<w&&Y<h)px[Y*w+X]=pts[i+2];}
  return {px,used:p,ended:end,ox:pts.length?x0:0,oy:pts.length?y0:0};}
/* A picture file says how many pictures it holds and how big each is, and room is made for each before it is read: a
   damaged file can say 65,535 pictures of 65,535 by 65,535. The largest in the games read here: 255 pictures in a file,
   none over 320 by 200, a third of a million pixels in all. Past these limits the file is refused. */
const MAX_PICS=2048,MAX_SIDE=2048,MAX_PIXELS=16<<20;
function pictures(bytes){const cs=chunks(bytes),inf=part(cs,'BMP/INF');if(!inf)throw new Error('This picture could not be read.');
  if(inf.length<2)throw new Error('This picture file is damaged: its list of pictures is cut short.');
  const n=U16(inf,0),W=i=>U16(inf,2+i*2),H=i=>U16(inf,2+n*2+i*2),out=[];
  if(n>MAX_PICS)throw new Error('This picture file is damaged: it says it holds '+n+' pictures.');
  if(inf.length<2+n*4)throw new Error('This picture file is damaged: its list of pictures is cut short.');
  {let all=0;for(let i=0;i<n;i++){const w=W(i),h=H(i);if(w>MAX_SIDE||h>MAX_SIDE)throw new Error('This picture file is damaged: it says a picture is '+w+' by '+h+'.');all+=w*h;}
    if(all>MAX_PIXELS)throw new Error('This picture file is damaged: its pictures come to '+Math.round(all/1048576)+' million pixels.');}
  const off=part(cs,'BMP/OFF'),offs=off&&off.length>=4*n?Array.from({length:n},(_,i)=>U32(off,i*4)):null;
  const lo=part(cs,'BMP/BIN'),q=part(cs,'BMP/VQT'),s=part(cs,'BMP/SCN');
  if(lo){const hi=part(cs,'BMP/VGA'),L=packed(lo),Hh=hi?packed(hi):null;let at=0;for(let i=0;i<n;i++){const w=W(i),h=H(i);if((at+w*h+1)>>1>L.length)break;out.push({w,h,px:nibbles(L,Hh,w*h,at),kind:'bin',ox:0,oy:0});at+=w*h;}}
  else if(q){let p=0;for(let i=0;i<n;i++){const w=W(i),h=H(i),o=offs?offs[i]:p,r=vqt(q.subarray(o),w,h);p=o+r.used;out.push({w,h,px:r.px,kind:'vqt',ox:0,oy:0,used:r.used});}}
  else if(s){for(let i=0;i<n;i++){const w=W(i),h=H(i),o=offs?offs[i]:0,e=offs&&i+1<n?offs[i+1]:s.length,r=scn(s.subarray(o,e),w,h);out.push({w,h,px:r.px,kind:'scn',ox:r.ox,oy:r.oy,used:r.used,ended:r.ended});}}
  else throw new Error('This picture is in a form this reader does not know.');
  return out;}
function shades(bytes){const b=asBytes(bytes);if(b.length<256)throw new Error('This shade table could not be read.');return b.subarray(0,256);}

/* ---------- shape tables ---------- */
function table(bytes){const cs=chunks(bytes),m=part(cs,'MAP'),d=part(cs,'DAT');if(!m||!d)throw new Error('This shape table could not be read.');
  const n=U16(m,0),nb=m.subarray(4+2*n+2),names=[];for(let i=0;i<n;i++)names.push(text(nb,U16(m,4+i*2)));
  const cache=new Map();
  function shape(which){const i=typeof which==='number'?which:names.indexOf(String(which).toLowerCase());if(i<0||i>=n)return null;if(cache.has(i))return cache.get(i);
    const base=U16(d,i*4+2)*16,S=base+U16(d,i*4),flags=d[S],nlev=U16(d,S+8),box=!(flags&32);
    if(S+14>d.length||nlev>16)throw new Error('The shape '+names[i]+' could not be read.');
    const sh={name:names[i],index:i,flags,kind:d[S+1],layer:d[S+2],shift:d[S+3],unit:UNIT*Math.pow(2,d[S+3]),radius:U16(d,S+12),
      min:box?[I16(d,S+14),I16(d,S+16),I16(d,S+18)]:null,max:box?[I16(d,S+20),I16(d,S+22),I16(d,S+24)]:null,levels:[]};
    const arrays=new Map();
    for(let l=0;l<nlev;l++){const q=base+U16(d,S+10)+l*6,nn=U16(d,q+2),no=base+U16(d,q+4),L={size:U16(d,q),nodes:[]};if(nn>96||no+nn*14>d.length)throw new Error('The shape '+names[i]+' could not be read.');
      for(let k=0;k<nn;k++){const p=no+k*14,np=d[p+3],po=base+U16(d,p+4),key=po+':'+np;if(po+np*6>d.length)throw new Error('The shape '+names[i]+' could not be read.');
        if(!arrays.has(key)){const a=new Int16Array(np*3);for(let j=0;j<np*3;j++)a[j]=I16(d,po+j*2);arrays.set(key,a);}
        const pts=arrays.get(key),fb=base+U16(d,p+8),nf=U16(d,fb+2),fo=base+U16(d,fb+4),b1=d[p+1];
        const N={part:d[p]===255?-1:d[p],state:U16(d,p+6),anchor:b1<np?[pts[b1*3],pts[b1*3+1],pts[b1*3+2]]:null,pts,faces:[]};
        for(let j=0;j<nf;j++){const r=fo+j*8,fl=d[r],ni=d[r+5],v=[],vn=[];let at=base+U16(d,r+6),into=v;
          while(at<d.length&&d[at]!==255&&into.length<64){if(d[at]===254)into=vn;else if(d[at]<np)into.push(d[at]);at++;}
          let normal=null;if((fl&1)&&ni<np){const x=pts[ni*3],y=pts[ni*3+1],z=pts[ni*3+2],len=Math.hypot(x,y,z);if(Math.abs(len-2048)<16)normal=[x/len,y/len,z/len];}
          N.faces.push({flags:fl,solid:!!(fl&128),cull:!!(fl&1),shaded:!!(fl&32),ground:!!(fl&64),colour:d[r+1],colour2:d[r+2],other:[d[r+3],d[r+4]],normal,v,vn:vn.length===v.length&&v.length?vn:null});}
        L.nodes.push(N);}
      sh.levels.push(L);}
    cache.set(i,sh);return sh;}
  return {names,count:n,shape};}

/* ---------- the world ---------- */
/* AW1.MBL: u8, u16 count; each: an 8-byte name, u16 objects, three i32 (its size), then objects of 22 bytes:
   u16 flags, u16 shape, i32 x, y, z (tenths of a foot), 6 more */
function templates(bytes){const b=asBytes(bytes),n=U16(b,1),out=[];let p=3;
  for(let i=0;i<n&&p+22<=b.length;i++){const name=text(b,p,8).trim(),c=U16(b,p+8),T={name,size:[I32(b,p+10)*UNIT,I32(b,p+14)*UNIT,I32(b,p+18)*UNIT],objects:[]};p+=22;
    for(let k=0;k<c&&p+22<=b.length;k++,p+=22)T.objects.push({flags:U16(b,p),shape:U16(b,p+2),x:I32(b,p+4)*UNIT,y:I32(b,p+8)*UNIT,z:I32(b,p+12)*UNIT,heading:U16(b,p+16)*360/65536});
    out.push(T);}
  return out;}
/* AW1.WD3: WD2 holding WHD (header), OB0 (26-byte objects: u16 flags, u16 shape, i32 x, y, z, 10 more) and MBL (u16 count,
   22-byte places: u16 flags, u16 template with its top bit set, i32 x, y, z, u16 heading of 65536 to the turn, 4 more) */
function world(bytes){const cs=chunks(bytes),ob=part(cs,'WD2/OB0'),mb=part(cs,'WD2/MBL');if(!ob)throw new Error('This world could not be read.');
  const objects=[],places=[];
  for(let p=0;p+26<=ob.length;p+=26)objects.push({flags:U16(ob,p),shape:U16(ob,p+2),x:I32(ob,p+4)*UNIT,y:I32(ob,p+8)*UNIT,z:I32(ob,p+12)*UNIT});
  if(mb){const n=U16(mb,0);for(let i=0,p=2;i<n&&p+22<=mb.length;i++,p+=22)places.push({flags:U16(mb,p),type:U16(mb,p+2)&0x7fff,x:I32(mb,p+4)*UNIT,y:I32(mb,p+8)*UNIT,z:I32(mb,p+12)*UNIT,heading:U16(mb,p+16)*360/65536});}
  return {objects,places};}
/* every shape standing in the world, the templates set out: [{shape, x, y, z, heading}] in metres and degrees */
function placed(w,tpl){const out=w.objects.map(o=>({shape:o.shape,x:o.x,y:o.y,z:o.z,heading:0}));
  for(const pl of w.places){const T=tpl&&tpl[pl.type];if(!T)continue;const a=pl.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    for(const o of T.objects)out.push({shape:o.shape,x:pl.x+o.x*c-o.y*s,y:pl.y+o.x*s+o.y*c,z:pl.z+o.z,heading:pl.heading+o.heading,place:pl.type});}
  return out;}

/* the runways: the concrete strips of the airbases' runway shapes (bs_rnwy*, colour 96, four corners), each as a rectangle
   {x, y (its middle, metres), len, wid, ang (radians, the long side from east towards north)}, for a look that lays its own
   concrete over them */
function runways(G){const out=[];for(const p of G.polys){if(!/rnwy/.test(p.shape||'')||p.line||p.colour!==96||p.P.length!==8)continue;const P=p.P;
  const e=(i,j)=>[P[j*2]-P[i*2],P[j*2+1]-P[i*2+1]],a=e(0,1),b=e(1,2),la=Math.hypot(...a),lb=Math.hypot(...b),L=la>=lb?a:b,len=Math.max(la,lb),wid=Math.min(la,lb);
  if(wid<4||len<wid*1.5)continue;out.push({x:(P[0]+P[2]+P[4]+P[6])/4,y:(P[1]+P[3]+P[5]+P[7])/4,len,wid,ang:Math.atan2(L[1],L[0])});}
  return out;}

/* ---------- the ground ---------- */
/* The game's ground is flat. Its sea is polygons (the lm and tile shapes), and so are fields, towns, runways, roads and
   rivers; the land itself is whatever they leave. Here they are drawn into squares of picture for RabFlyGround:
   o: {cell (metres a square, 4000), chunk (squares a picture, 8), size (pixels a picture, 128), pal, land (palette index, 0x61),
       bounds [x0, y0, x1, y1] in metres (the sea shapes' own extent when left out), THREE (for texture())} */
function ground(w,tab,tpl,o){o=o||{};const cell=o.cell||4000,chunk=o.chunk||8,size=o.size||128,land=o.land===undefined?0x61:o.land,pal=o.pal;
  const polys=[],hills=[];let bx0=1e12,by0=1e12,bx1=-1e12,by1=-1e12;
  for(const it of placed(w,tpl)){let sh;try{sh=tab.shape(it.shape);}catch(e){sh=null;}if(!sh||!sh.levels.length)continue;
    const L=sh.levels[sh.levels.length-1],a=it.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=sh.unit;let flat=!(sh.flags&64);
    if(!flat){hills.push(it);continue;}
    const sea=/^(lm|tile)/.test(sh.name);
    for(const N of L.nodes)for(const F of N.faces){if(F.v.length<2)continue;const P=[];let x0=1e12,y0=1e12,x1=-1e12,y1=-1e12;
      for(const v of F.v){const px=N.pts[v*3]*u,py=N.pts[v*3+1]*u,X=it.x+px*c-py*s,Y=it.y+px*s+py*c;P.push(X,Y);if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y;}
      polys.push({layer:sh.layer,colour:F.colour,line:F.v.length===2,sea,P,x0,y0,x1,y1,shape:sh.name});
      if(sea&&sh.shift<10){if(x0<bx0)bx0=x0;if(y0<by0)by0=y0;if(x1>bx1)bx1=x1;if(y1>by1)by1=y1;}}}
  polys.sort((p,q)=>q.layer-p.layer);   /* the larger layers lie underneath: sea 6, fields and roads 5, runways 4, rivers 3, towns 2 and 1 */
  const B=o.bounds||[bx0,by0,bx1,by1],span=cell*chunk,n=Math.max(1,Math.ceil((B[2]-B[0])/span))*chunk,nd=Math.max(1,Math.ceil((B[3]-B[1])/span))*chunk,ox=B[0],oy=B[1];
  /* one picture's palette indexes: row 0 is its north edge */
  function pixels(key){const [cx,cy]=key.split('_').map(Number),X0=ox+cx*span,Y0=oy+cy*span,k=size/span,px=new Uint8Array(size*size).fill(land),xs=[];
    for(const pl of polys){if(pl.x1<X0||pl.x0>X0+span||pl.y1<Y0||pl.y0>Y0+span)continue;const P=pl.P,m=P.length/2;
      if(pl.line){let ax=(P[0]-X0)*k,ay=size-(P[1]-Y0)*k,bx=(P[2]-X0)*k,by=size-(P[3]-Y0)*k;const st=Math.max(1,Math.ceil(Math.max(Math.abs(bx-ax),Math.abs(by-ay))));
        for(let i=0;i<=st;i++){const x=Math.floor(ax+(bx-ax)*i/st),y=Math.floor(ay+(by-ay)*i/st);if(x>=0&&y>=0&&x<size&&y<size)px[y*size+x]=pl.colour;}continue;}
      const r0=Math.max(0,Math.floor(size-(pl.y1-Y0)*k)),r1=Math.min(size-1,Math.ceil(size-(pl.y0-Y0)*k));
      for(let r=r0;r<=r1;r++){const Y=Y0+(size-r-.5)/k;xs.length=0;
        for(let i=0,j=m-1;i<m;j=i++){const ay=P[i*2+1],by=P[j*2+1];if((ay>Y)!==(by>Y))xs.push(P[i*2]+(P[j*2]-P[i*2])*(Y-ay)/(by-ay));}
        xs.sort((p,q)=>p-q);for(let i=0;i+1<xs.length;i+=2){const c0=Math.max(0,Math.round((xs[i]-X0)*k)),c1=Math.min(size,Math.round((xs[i+1]-X0)*k));for(let c=c0;c<c1;c++)px[r*size+c]=pl.colour;}}}
    return px;}
  const tex=new Map();
  function texture(key){if(tex.has(key))return tex.get(key);const T=o.THREE;let t=null;
    if(T&&pal){const px=pixels(key),img=new Uint8Array(size*size*4);for(let i=0;i<size*size;i++){const c=px[i];img[i*4]=pal[c*4];img[i*4+1]=pal[c*4+1];img[i*4+2]=pal[c*4+2];img[i*4+3]=255;}
      t=new T.DataTexture(img,size,size,T.RGBAFormat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.flipY=false;if('encoding' in t&&T.sRGBEncoding)t.encoding=T.sRGBEncoding;t.needsUpdate=true;}
    tex.set(key,t);return t;}
  /* a square's corners (x,y), (x+1,y), (x+1,y+1), (x,y+1) on its picture: u east, v from the north edge down */
  function square(x,y){const cx=Math.floor(x/chunk),cy=Math.floor(y/chunk),u0=(x-cx*chunk)/chunk,u1=u0+1/chunk,v0=1-(y-cy*chunk)/chunk,v1=v0-1/chunk;
    return {key:cx+'_'+cy,uv:[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]};}
  /* for the shared ground in pieces (flight/land.js): every picture, its colours, and where it sits on an atlas page. The
     pictures are pieces of one map, so a page holds a block of them side by side as they lie (north at the top), with no
     border: a page is a part of the map in one picture, 2048 pixels at most a side */
  /* the sea and the rivers are all the palette's colour 128: marked in the pictures' alpha (0), for a look that wants water (unlit, the alpha is not drawn) */
  const WATER=128,kx=n/chunk,ky=nd/chunk,PB=Math.max(1,Math.floor((o.maxAtlas||2048)/size)),across=Math.ceil(kx/PB),keys=[];
  for(let y=0;y<ky;y++)for(let x=0;x<kx;x++)keys.push(x+'_'+y);
  function picture(key){if(!pal)return null;const px=pixels(key),rgba=new Uint8Array(size*size*4);for(let i=0;i<size*size;i++){const c=px[i];rgba[i*4]=pal[c*4];rgba[i*4+1]=pal[c*4+1];rgba[i*4+2]=pal[c*4+2];rgba[i*4+3]=c===WATER?0:255;}return {w:size,h:size,rgba};}
  function slot(key){const [x,y]=key.split('_').map(Number),bx=Math.floor(x/PB),by=Math.floor(y/PB),rows=Math.min(PB,ky-by*PB);return [by*across+bx,x-bx*PB,rows-1-(y-by*PB)];}
  return {n,nd,cell,height:()=>0,square,texture,pixels,origin:[ox,oy],polys,hills,chunk,size,keys,picture,slot,pad:0,chunkLand:chunk*4};}

/* ---------- the aircraft table and the flight models ---------- */
/* TARGET.1 (COMMON1): the named places of the map. TAG: u16 count, then [u16 number, the name, 0]. DAT: u16 count, then
   one record a place: u16 number; u16 count and that many [u16 day, i32 x, y, z] (where it is, tenths of a foot); u16 0;
   u16 count and that many [u16 day, u16 kind] (what stands there: KINDS below); u16 count and that many [u16 day, u16 owner]
   (who holds it from that day: 1 the Germans, anything else the Allies); u16 0. Days count from 31 December 1899.
   Each place: {id, name, x, y (metres), from (the day it is there from), kind, kindName, owners: [[day, owner]], side(day) -> 'german' or 'allied'} */
const PLACE_KINDS={0:'airfield',1:'airfield',2:'supply depot',3:'fortifications',4:'harbour',5:'coastal battery',6:'rail yard',7:'road bridge',8:'bridge',9:'rail bridge',10:'V-1 site',11:'radar',12:'aircraft factory',13:'refinery',20:'city'};
function targets(bytes){const cs=chunks(bytes),d=part(cs,'DAT'),t=part(cs,'TAG');if(!d||!t)throw new Error('This list of places could not be read.');
  const n=U16(t,0),names=new Map();for(let i=0,p=2;i<n&&p+2<t.length;i++){const id=U16(t,p),s=text(t,p+2);names.set(id,s);p+=3+s.length;}
  const out=[],cnt=U16(d,0);let p=2;
  for(let i=0;i<cnt&&p+8<=d.length;i++){const id=U16(d,p),np=U16(d,p+2);p+=4;if(np>8||p+np*14+6>d.length)throw new Error('This list of places could not be read (place '+id+').');
    let x=0,y=0,from=0;for(let k=0;k<np;k++,p+=14)if(!k){from=U16(d,p);x=I32(d,p+2)*UNIT;y=I32(d,p+6)*UNIT;}
    p+=2;const nk=U16(d,p);p+=2;let kind=-1;for(let k=0;k<nk;k++,p+=4)if(!k)kind=U16(d,p+2);
    const no=U16(d,p);p+=2;const owners=[];for(let k=0;k<no;k++,p+=4)owners.push([U16(d,p),U16(d,p+2)]);p+=2;
    const T={id,name:(names.get(id)||'').trim(),x,y,from,kind,kindName:PLACE_KINDS[kind]||'',owners};
    T.side=day=>{let o=owners.length?owners[0][1]:1;for(const w of owners)if(day==null||w[0]<=day)o=w[1];else break;return o===1?'german':'allied';};out.push(T);}
  if(p!==d.length)throw new Error('This list of places could not be read (it does not end where it should).');
  return out;}

/* ---------- missions and their words ---------- */
/* days count from 31 December 1899 (1 is 1 January 1900): 16230 is 8 June 1944 */
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function date(day){const d=new Date(Date.UTC(1899,11,31)+day*864e5);return {y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate(),text:d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+' '+d.getUTCFullYear()};}
const dayOf=(y,m,d)=>Math.round((Date.UTC(y,m-1,d)-Date.UTC(1899,11,31))/864e5);
/* BRIEF.DAT, DEBRIEF.DAT, FLTPLAN.DAT, STRINGS.DAT, MISC.DAT (SHELL1): sentences in groups. u16 groups; each group u16 count
   and that many u16 starts; u16 the length of the text; the text, each sentence ending in 0 (most begin with a space) */
function sentences(bytes){const b=asBytes(bytes),n=U16(b,0);let p=2;const G=[];if(n>200)throw new Error('These sentences could not be read.');
  for(let g=0;g<n;g++){const c=U16(b,p);p+=2;const o=[];for(let k=0;k<c&&p+2<=b.length;k++,p+=2)o.push(U16(b,p));G.push(o);}
  const len=U16(b,p);p+=2;if(p+len>b.length+1)throw new Error('These sentences could not be read.');
  return G.map(o=>o.map(x=>text(b,p+x).trim()));}
/* HISTTXT0.DAT (SHELL1): u32 length of the text, u16 count, u32 start of each, the texts ending in 0. The historical
   missions' are four a mission: its title, the orders, what it is, and what happened on the day */
function textList(bytes){const b=asBytes(bytes),n=U16(b,4),at=6+n*4,out=[];if(n>4000||at>b.length)throw new Error('These texts could not be read.');
  for(let i=0;i<n;i++)out.push(text(b,at+U32(b,6+i*4)).replace(/\s+/g,' ').trim());return out;}
function histories(bytes){const t=textList(bytes),out=[];for(let i=0;i+3<t.length;i+=4)out.push({title:t[i],orders:t[i+1],what:t[i+2],after:t[i+3]});return out;}
/* a list of names parted by spaces (PILOT0.TXT, VFNAME0.TXT, SFNAME0.TXT in SIM1) */
const nameList=bytes=>{let s='';for(const c of asBytes(bytes))s+=c>32&&c<127?String.fromCharCode(c):' ';return s.trim().split(/\s+/);};
/* MISS0.DAT to MISS27.DAT (SHELL1): one historical mission. A header of 54 bytes: u16 10; byte 7 the kind of mission
   (MISSION_KINDS); u16 at 10 the weather (0 to 3); u16 at 18 the day; u16 at 20 the time of day; the rest not read. Then
   sections, each u16 which, u16 count and records of a fixed length:
     7  points, 14 bytes: u8 0, u8 which of the player's waypoints it is (255 none), i32 x, y, z in tenths of a foot
     1  aircraft, 24 bytes: u8 type (the aircraft table's order), u8 service (0 USAAF, 1 RAF, 2 Luftwaffe), u8 pilot (PILOT0.TXT's
        order: 0 to 15 novice, regular, veteran, expert of each service, 16 the player, 17 on the aces), 9 bytes not read,
        five pairs [u8 store, u8 how many] (255 none), u16 not read
     2  ships, 16 bytes: u8 type (SFNAME0.TXT's order in SIM1, GHOST first), u8 side (1 Allied, 2 German), the rest not read
     3  vehicles, 6 bytes: u8 type (VFNAME0.TXT's order in SIM1, VGHOST first), u8 side, the rest not read
     4  airfields, 10 bytes: u8, u8 service, i32 x, y
     5  groups, 58 bytes: u8 what (0 aircraft, 1 ships, 2 vehicles), u8 its orders (not read), u8 (0 on the ground, else in the
        air), u8, u8 heading (256 to the turn, anticlockwise from north), 3 bytes, u16, u16 how many, u16 the first of them in
        its section, u16 the point it starts at, u16, u8 squadron, u8 count and three u16 (not read), u16 waypoints, u16 the
        first of them among the points, 10 bytes, i16 x, y, z it stands off from its starting point, 12 bytes
     8  the waypoints' words: u16 count, u16 start of each, u16 9, u16 length, the text: for each of the player's waypoints
        "what is said on reaching it|the order|what is said on the way to it" */
const MISSION_KINDS={0:'duel',1:'engage',2:'sweep',3:'scramble',5:'escort',6:'intercept',7:'shipping',8:'strike',9:'support',10:'crossbow'};
const SERVICES=['USAAF','RAF','Luftwaffe'];
function mission(bytes){const b=asBytes(bytes);if(b.length<60||U16(b,0)!==10)throw new Error('This mission could not be read.');
  const M={type:b[7],kind:MISSION_KINDS[b[7]]||'',weather:U16(b,10),day:U16(b,18),date:date(U16(b,18)).text,time:U16(b,20),points:[],planes:[],ships:[],vehicles:[],fields:[],groups:[],words:[]};
  const SZ={7:14,1:24,2:16,3:6,4:10,5:58};let p=54;
  while(p+4<=b.length){const id=U16(b,p),n=U16(b,p+2);p+=4;
    if(id===8){const q=p+n*2+4,len=U16(b,p+n*2+2);for(let k=0;k<n;k++){const f=text(b,q+U16(b,p+k*2)).split('|').map(s=>s.trim());M.words.push({reached:f[0]||'',order:f[1]||'',going:f[2]||''});}p=q+len;continue;}
    if(!SZ[id]||p+n*SZ[id]>b.length)throw new Error('This mission could not be read (part '+id+').');
    for(let k=0;k<n;k++,p+=SZ[id]){
      if(id===7)M.points.push({wp:b[p+1]===255?-1:b[p+1],x:I32(b,p+2)*UNIT,y:I32(b,p+6)*UNIT,z:I32(b,p+10)*UNIT});
      else if(id===1){const loads=[];for(let j=0;j<5;j++)if(b[p+12+j*2]!==255)loads.push({store:b[p+12+j*2],count:b[p+13+j*2]});M.planes.push({type:b[p],id:AIRCRAFT[b[p]]||null,service:b[p+1],pilot:b[p+2],player:b[p+2]===16,loads});}
      else if(id===2)M.ships.push({type:b[p],side:b[p+1]===2?'german':'allied'});
      else if(id===3)M.vehicles.push({type:b[p],side:b[p+1]===2?'german':'allied'});
      else if(id===4)M.fields.push({service:b[p+1],x:I32(b,p+2)*UNIT,y:I32(b,p+6)*UNIT});
      else{const nw=U16(b,p+26),w0=U16(b,p+28),wps=[];for(let j=0;j<nw;j++)wps.push(w0+j);
        M.groups.push({what:['air','ship','vehicle'][b[p]]||'',orders:b[p+1],airborne:b[p+2]!==0,heading:b[p+4]*360/256,count:U16(b,p+10),first:U16(b,p+12),at:U16(b,p+14),squadron:b[p+18],wps,off:[I16(b,p+40)*UNIT,I16(b,p+42)*UNIT,I16(b,p+44)*UNIT]});}}}
  if(p!==b.length)throw new Error('This mission could not be read (it does not end where it should).');
  const pi=M.planes.findIndex(q=>q.player),g=M.groups.find(g=>g.what==='air'&&pi>=g.first&&pi<g.first+g.count);
  M.player=pi<0||!g?null:{plane:pi,id:M.planes[pi].id,group:M.groups.indexOf(g),side:b[M.planes[pi].type]!==undefined&&M.planes[pi].type<8?'german':'allied'};
  if(M.player)M.player.side=M.planes[pi].type<8?'german':'allied';
  /* the player's route: where the group starts, then its waypoints, each with its words */
  M.route=g?[g.at,...g.wps].map(i=>{const q=M.points[i]||{x:0,y:0,z:0,wp:-1};return Object.assign({x:q.x,y:q.y,z:q.z},M.words[q.wp]||{reached:'',order:'',going:''});}):[];
  return M;}
/* a .GAU (SIM2), an aircraft's instrument panel on the 320 by 200 screen: the panel's picture (14-byte name) and u16 the row
   its top sits on; a picture of shared pieces and two u16; then one instrument a record of 28 bytes: 14-byte name of its
   face, u16 which picture of that file, u16 x, y of the face, u16 x, y of the needle's pivot in the face, u16 the needle's
   colour, u16 what it shows (0 climb, 2 rpm, 3 height, 5 speed, 10 heading, 16 fuel ...: our reading of the names) */
function gauges(bytes){const b=asBytes(bytes);if(b.length<34)throw new Error('This instrument panel could not be read.');
  const out={panel:text(b,0,14).toLowerCase(),top:U16(b,14),pieces:text(b,16,14).toLowerCase(),list:[]};
  for(let p=34;p+28<=b.length;p+=28){const name=text(b,p,14).toLowerCase();if(!/\.bmp$/.test(name))break;out.list.push({file:name,frame:U16(b,p+14),x:U16(b,p+16),y:U16(b,p+18),cx:U16(b,p+20),cy:U16(b,p+22),colour:U16(b,p+24),kind:U16(b,p+26)});}
  return out;}
const num=s=>{const m=/-?[\d,]+(\.\d+)?/.exec(s||'');return m?parseFloat(m[0].replace(/,/g,'')):null;};
/* PLTEXT0.DAT: u32 length, u32 count, u16 ends; each text is the description, then fields parted by @ */
function aircraft(bytes){const b=asBytes(bytes),n=U32(b,4),out=[];let start=8+n*2;
  for(let i=0;i<n;i++){const end=U16(b,8+i*2)+8+n*2;let s='';for(let k=start;k<end&&k<b.length;k++)if(b[k])s+=String.fromCharCode(b[k]);start=end;
    const f=s.split('@').map(x=>x.trim());
    out.push({id:AIRCRAFT[i]||null,text:f[0],role:f[1],maker:f[2],date:f[3],top:num(f[4]),ceiling:num(f[5]),climb:num(f[6]),climbText:f[6],range:num(f[7]),crew:num(f[8]),
      guns:[f[9],f[10],f[11]].filter(Boolean),stores:[f[12],f[13],f[14]].filter(Boolean),engine:f[15],empty:num(f[16]),length:num(f[17]),span:num(f[18]),ratings:[f[19],f[20],f[21]],loaded:num(f[22])});}
  return out;}
/* an .FMD: 111 words. Read so far (our reading): 2 to 10 a falling table by height; 95 the best turn in degrees a second;
   98 the stall and 105 a speed limit, both in twelfths of a mile an hour; 20 how fast it rolls, degrees a second (a guess:
   the Fw 190 96, the P-51 78, the B-17 52) */
function flightModel(bytes){const b=asBytes(bytes),w=[];for(let i=0;i+2<=b.length;i+=2)w.push(I16(b,i));if(w.length<111)throw new Error('This flight model could not be read.');
  return {words:w,power:w.slice(2,11),roll:w[20],turn:w[95],stall:w[98]/12,limit:w[105]/12};}

/* ---------- sound (aces/FORMATS.md, "Sound"): Sierra's SCI1 sound resources and patches, read by audio/sci.js (RabSci).
   SX0.OVL (SIM2) / SXCODE.OVL (COMMON1): SSM: chunks M32 NLD ADL TAN PS1 STD (the drivers' code), 001 (the MT-32 patch),
   003 (the AdLib patch), 101 (not read). SIMSNDS0.SNG: SSM: 38 SNG chunks (packed sound resources) and INF (two bytes each).
   SHELL.SX, INTRO.SX: SND: INF (u16 1, u16 count, u16 ids), TAG (u16 count, then u16 id and a name), FNM (the same with the
   sound's old file name), DAT (u16 id, two flag bytes, the packed resource). The sim's sounds are named here by their
   MT-32 program's timbre (MACHGUN, BIGEXP-CS, *radialext ...), the only names the files give them. ---------- */
function sounds(files,Sci){Sci=Sci||root.RabSci||require('../audio/sci.js');const out={patch:null,mt32:null,sim:[],named:new Map()};
  const ovl=files.get('sx0.ovl')||files.get('sxcode.ovl');if(!ovl)return out;
  const parts=D.chunks(ovl).filter(c=>!c.group),part=t=>{const c=parts.find(x=>x.tag===t);try{return c?D.packed(c.data):null;}catch(e){return null;}};
  const ad=part('003');if(ad){out.patch=Sci.readPatch(ad);out.patch.levels=Sci.readLevels(part('ADL'));}
  const mt=part('001');out.mt32=mt?Sci.readMT32(mt):{timbres:[],program:[]};
  const sng=files.get('simsnds0.sng');
  if(sng)for(const c of D.chunks(sng)){if(c.group||c.tag!=='SNG')continue;let snd=null;try{snd=Sci.readSound(D.packed(c.data));}catch(e){}
    let name='';if(snd){const m=Sci.merged(snd,Sci.MT32)||[],pc=m.find(e=>e.s>>4===0xC&&(e.s&15)!==15);if(pc)name=out.mt32.program[pc.a]||'';}
    out.sim.push({n:out.sim.length,name,sound:snd});}
  for(const k of ['shell.sx','intro.sx']){const b=files.get(k);if(!b)continue;const cs=D.chunks(b).filter(c=>!c.group),tag=cs.find(c=>c.tag==='TAG'),names=new Map();
    if(tag){const t=tag.data;let p=2;for(let i=0;i<D.U16(t,0)&&p<t.length;i++){const id=D.U16(t,p);p+=2;let e=p;while(e<t.length&&t[e])e++;names.set(id,String.fromCharCode(...t.subarray(p,e)));p=e+1;}}
    for(const c of cs){if(c.tag!=='DAT')continue;const id=D.U16(c.data,0);try{out.named.set(names.get(id)||String(id),{id,from:k,flags:[c.data[2],c.data[3]],sound:Sci.readSound(D.packed(c.data.subarray(4)))});}catch(e){}}}
  return out;}

const api={runways,sounds,gauges,targets,mission,histories,sentences,textList,nameList,date,dayOf,PLACE_KINDS,MISSION_KINDS,SERVICES,dyn,layers,palette,screen,pictures,vqt,scn,shades,table,templates,world,placed,ground,aircraft,flightModel,AIRCRAFT,FOOT,UNIT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAces=api;
})(typeof window!=='undefined'?window:globalThis);
