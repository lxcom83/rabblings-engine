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
                                      {origin, pixels(key), polys, hills}: the flat ground drawn from the game's own polygons
     RabAces.aircraft(bytes)       -> [{text, role, maker, date, top, ceiling, climb, range, crew, engine, empty, length, span, loaded ...}]
                                      PLTEXT0.DAT: the game's own aircraft table, in the order of AIRCRAFT
     RabAces.flightModel(bytes)    -> {words, stall (mph), limit (mph), turn and roll (degrees a second), power [9]}   an .FMD, as far as it is read
     RabAces.gauges(bytes)         -> {panel, top, pieces, list: [{file, frame, x, y, cx, cy, colour, kind}]}   a .GAU: the instrument panel
     RabAces.targets(bytes)        -> [{id, name, x, y}]   TARGET.1: the map's named places (airfields, towns, factories), metres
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
function pictures(bytes){const cs=chunks(bytes),inf=part(cs,'BMP/INF');if(!inf)throw new Error('This picture could not be read.');
  const n=U16(inf,0),W=i=>U16(inf,2+i*2),H=i=>U16(inf,2+n*2+i*2),out=[];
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
      polys.push({layer:sh.layer,colour:F.colour,line:F.v.length===2,sea,P,x0,y0,x1,y1});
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
  return {n,nd,cell,height:()=>0,square,texture,pixels,origin:[ox,oy],polys,hills,chunk,size};}

/* ---------- the aircraft table and the flight models ---------- */
/* TARGET.1 (COMMON1): the named places of the map. TAG: u16 count, then [u16 number, the name, 0]. DAT: u16 count, then
   records of 34 bytes or more: u16 number, u16, u16, i32 x, y, z (tenths of a foot), then what is not read yet. The
   records' lengths differ, so each is found by its number rising and its place being on the map. */
function targets(bytes){const cs=chunks(bytes),d=part(cs,'DAT'),t=part(cs,'TAG');if(!d||!t)throw new Error('This list of places could not be read.');
  const n=U16(t,0),names=new Map();for(let i=0,p=2;i<n&&p+2<t.length;i++){const id=U16(t,p),s=text(t,p+2);names.set(id,s);p+=3+s.length;}
  const out=[];let q=2,last=0;const ok=q=>q+18<=d.length&&U16(d,q)>last&&U16(d,q)<=last+40&&U16(d,q+2)<64&&I32(d,q+14)===0&&Math.abs(I32(d,q+6))<3e7&&Math.abs(I32(d,q+10))<3e7&&names.has(U16(d,q));
  while(q+18<=d.length){if(!ok(q)){let f=-1;for(let k=1;k<80;k++)if(ok(q+k)){f=q+k;break;}if(f<0)break;q=f;}const id=U16(d,q);out.push({id,name:names.get(id),x:I32(d,q+6)*UNIT,y:I32(d,q+10)*UNIT});last=id;q+=34;}
  return out;}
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

const api={gauges,targets,dyn,layers,palette,screen,pictures,vqt,scn,shades,table,templates,world,placed,ground,aircraft,flightModel,AIRCRAFT,FOOT,UNIT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAces=api;
})(typeof window!=='undefined'?window:globalThis);
