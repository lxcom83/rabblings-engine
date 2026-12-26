/* Rabblings Engine: X-COM Interceptor (MicroProse, 1998), reading the player's own files. Our own code, written from the files.
   Nothing of the game is stored with the engine: every byte here comes from the player's copy, in the page.

     RabXInt.pe(bytes)        -> {list: [{type, name, off, size}], get(type, name) -> Uint8Array|null, names(type)}
                                 the resources of a Windows DLL (Resources/xobjects1.dll, CockpitA.dll ...); names any case
     RabXInt.library(pes)     -> the same calls over several DLLs, the later ones winning
     RabXInt.mesh(bytes)      -> {name, radius, box, pointCount, hulls, lods: [{dist, pos, nor, uv, textures, points, faces}]}
                                 an XMSH shape: up to four levels of detail, the finest first
     RabXInt.texture(bytes)   -> {name, w, h, kind, frames: [Uint8Array], mips: [{w, h, px}], shades: Uint16Array(4096),
                                 delay, rgba(frame, shade) -> Uint8Array}   an XTXR picture with its own 16 shades of 256 colours
     RabXInt.sprite(bytes)    -> {name, w, h, cx, cy, scale, frames: [{x, y, w, h, rgba}]}   an XSPT run of explosion frames
     RabXInt.tga(bytes)       -> {w, h, rgba}   a Targa picture (the TARG resources and the 3DObjects folder)
     RabXInt.ini(text)        -> {section: {key: value}}   the game's INI files, sections and keys in lower case
     RabXInt.settings(ini)    -> {difficulty, ships, research, modules, beams, launchers, missiles, mines, systems, tables}
                                 GameSettings.ini (its text, or what RabXInt.ini made of it) sorted into kinds
     RabXInt.rgb555(v)        -> [r, g, b]

   File layouts, as read from the files (see xint/FORMATS.md):
   XMSH  name (12), 'MSH', radius at 32, box at 40, count of point and slot numbers at 64, three hull offsets at 68, four level offsets at 84
         (-1 for none). A level: f32 the distance it is drawn to, 0, then count and offset of vertices (32 bytes: place,
         normal, texture point), edges (16: two vertex numbers; edge 0 is not used), texture names (32) and points
         (64: place, three axes, number, parent), and the offset of a tree. Offsets are from the level's start.
         A tree node is 64 bytes: a plane, a box, the offsets of the two sides (-1 for none), 0, a count of faces, a part
         number (-1 for the hull itself); its faces follow it. A face: normal, distance, flags, a colour, two floats, the
         texture's number (-1 for plain colour), a count, then that many edge numbers, negative for an edge walked backwards.
   XTXR  name (12), 'TXR', u16 width, height at 32, u16 kind at 38 (0 still, 1 frames, 2 still with see-through colour 0),
         4096 u16 colours at 40 (16 shades of 256, brightest first, 5 bits each of red, green, blue), then for a still four
         u32 offsets of the picture and its three smaller copies, for frames a count, a delay and 8 spare bytes; then the
         pictures, a byte a pixel.
   XSPT  name (12), 'SPT', i32 width, height, centre x, y, f32 scale, two counts, the frames' offsets; a frame is five i32
         (x, y, width, height, bytes a row) and rows of u16 colours, 0 see-through. */
(function(root){
'use strict';
const U32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,I32=(b,o)=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24,U16=(b,o)=>b[o]|b[o+1]<<8;
const F32=(()=>{const f=new Float32Array(1),u=new Uint8Array(f.buffer);return (b,o)=>{u[0]=b[o];u[1]=b[o+1];u[2]=b[o+2];u[3]=b[o+3];return f[0];};})();
const asBytes=x=>x instanceof Uint8Array?x:new Uint8Array(x.buffer?x.buffer:x,x.byteOffset||0,x.byteLength);
const text=(b,o,max)=>{let s='';for(let i=o;i<o+max&&i<b.length&&b[i];i++)s+=String.fromCharCode(b[i]);return s;};
const need=(b,o,n,what)=>{if(!(o>=0&&n>=0&&o+n<=b.length))throw new Error('This '+what+' is cut short or damaged.');};
const rgb555=v=>[(v>>10&31)*255/31|0,(v>>5&31)*255/31|0,(v&31)*255/31|0];

/* ---------- the resources of a DLL ---------- */
const MAX_RES=20000;
function pe(bytes){const b=asBytes(bytes),bad=()=>new Error('This is not a Windows DLL this reader knows.');
  if(b.length<0x40||b[0]!==0x4d||b[1]!==0x5a)throw bad();
  const p=U32(b,0x3c);if(p+24>b.length||U32(b,p)!==0x4550)throw bad();
  const nsec=U16(b,p+6),optSize=U16(b,p+20),opt=p+24;need(b,opt,optSize,'DLL');
  const magic=U16(b,opt),dir=opt+(magic===0x20b?112:96);need(b,dir,24,'DLL');
  const resRva=U32(b,dir+16),secs=[];let s=opt+optSize;
  for(let i=0;i<nsec&&i<96;i++,s+=40){need(b,s,40,'DLL');secs.push({va:U32(b,s+12),vs:Math.max(U32(b,s+8),U32(b,s+16)),raw:U32(b,s+20)});}
  const at=rva=>{for(const q of secs)if(rva>=q.va&&rva<q.va+q.vs)return q.raw+rva-q.va;return -1;};
  const list=[],base=resRva?at(resRva):-1;
  if(base>=0){
    const nameOf=v=>{if(!(v&0x80000000))return String(v);const o=base+(v&0x7fffffff);need(b,o,2,'DLL');const n=U16(b,o);need(b,o+2,n*2,'DLL');let t='';for(let i=0;i<n;i++)t+=String.fromCharCode(U16(b,o+2+i*2));return t.replace(/^"|"$/g,'');};   /* the makers' resource compiler kept the quotes round the names */
    const walk=(o,path,depth)=>{need(b,o,16,'DLL');const n=U16(b,o+12)+U16(b,o+14);need(b,o+16,n*8,'DLL');
      for(let i=0;i<n;i++){const id=U32(b,o+16+i*8),to=U32(b,o+20+i*8),pth=path.concat(nameOf(id));
        if(to&0x80000000){if(depth<3)walk(base+(to&0x7fffffff),pth,depth+1);}
        else{const e=base+to;need(b,e,16,'DLL');const off=at(U32(b,e)),size=U32(b,e+4);if(off<0||off+size>b.length)continue;
          if(list.length>=MAX_RES)throw new Error('This DLL lists more resources than any of the game\'s has.');
          list.push({type:pth[0],name:pth[1]||'',off,size});}}};
    walk(base,[],0);}
  const key=(t,n)=>String(t).toUpperCase()+'/'+String(n).toUpperCase(),map=new Map();for(const e of list)map.set(key(e.type,e.name),e);
  return {list,has:(t,n)=>map.has(key(t,n)),get(t,n){const e=map.get(key(t,n));return e?b.subarray(e.off,e.off+e.size):null;},
    names:t=>list.filter(e=>e.type.toUpperCase()===String(t).toUpperCase()).map(e=>e.name)};}
function library(pes){pes=pes.filter(Boolean);const find=(t,n)=>{for(let i=pes.length-1;i>=0;i--)if(pes[i].has(t,n))return pes[i];return null;};
  return {has:(t,n)=>!!find(t,n),get:(t,n)=>{const p=find(t,n);return p?p.get(t,n):null;},names:t=>[...new Set(pes.flatMap(p=>p.names(t).map(n=>n.toUpperCase())))]};}

/* ---------- shapes ---------- */
const MAX_V=20000,MAX_F=40000,MAX_NODES=40000,MAX_CORNERS=256;
/* what a face's flags say, as far as the files show: the top bit is on the faces that light themselves (engine ends, light
   bars, gun tubes), bit 29 and the low 9 bits on a base's module panels (a slot number the game repaints), the middle bits on
   the lights that blink */
const GLOW=0x80000000,PANEL=0x100;
function level(b,B,what){need(b,B,44,what);
  const dist=F32(b,B),nv=U32(b,B+8),ov=U32(b,B+12),ne=U32(b,B+16),oe=U32(b,B+20),nt=U32(b,B+24),ot=U32(b,B+28),np=U32(b,B+32),op=U32(b,B+36),tree=U32(b,B+40);
  if(nv>MAX_V||ne>MAX_V*4||nt>256||np>1024)throw new Error('This '+what+' has counts no shape of the game has.');
  need(b,B+ov,nv*32,what);need(b,B+oe,ne*16,what);need(b,B+ot,nt*32,what);need(b,B+op,np*64,what);
  const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),uv=new Float32Array(nv*2);
  for(let i=0,q=B+ov;i<nv;i++,q+=32){for(let k=0;k<3;k++){pos[i*3+k]=F32(b,q+k*4);nor[i*3+k]=F32(b,q+12+k*4);}uv[i*2]=F32(b,q+24);uv[i*2+1]=F32(b,q+28);}
  const textures=[];for(let i=0;i<nt;i++)textures.push(text(b,B+ot+i*32,32));
  const points=[];for(let i=0,q=B+op;i<np;i++,q+=64){const f=[];for(let k=0;k<12;k++)f.push(F32(b,q+k*4));points.push({pos:f.slice(0,3),axes:[f.slice(3,6),f.slice(6,9),f.slice(9,12)],id:I32(b,q+48),parent:I32(b,q+52)});}
  const faces=[];let nodes=0;
  const E=B+oe,start=e=>{const k=e<0?-e:e;if(k<1||k>=ne)throw new Error('This '+what+' names an edge it does not have.');const v=U32(b,E+k*16+(e<0?4:0));if(v>=nv)throw new Error('This '+what+' names a vertex it does not have.');return v;};
  const stack=[[B+tree,-1]];
  while(stack.length){const [o,up]=stack.pop();if(++nodes>MAX_NODES)throw new Error('This '+what+' has a tree that does not end.');
    need(b,o,64,what);const front=I32(b,o+40),back=I32(b,o+44),nf=U32(b,o+52),own=I32(b,o+56),part=own>=0?own:up;
    if(nf>MAX_F||faces.length+nf>MAX_F)throw new Error('This '+what+' has more faces than any shape of the game has.');
    let q=o+64;
    for(let i=0;i<nf;i++){need(b,q,40,what);const n=U32(b,q+36);if(n<3||n>MAX_CORNERS)throw new Error('This '+what+' has a face that could not be read.');need(b,q+40,n*4,what);
      const v=new Array(n);for(let k=0;k<n;k++)v[k]=start(I32(b,q+40+k*4));
      const flags=U32(b,q+16);
      faces.push({normal:[F32(b,q),F32(b,q+4),F32(b,q+8)],d:F32(b,q+12),flags,colour:[b[q+20],b[q+21],b[q+22]],level:F32(b,q+24),size:F32(b,q+28),tex:I32(b,q+32),part,
        glow:(flags&GLOW)!==0,slot:(flags&PANEL)?flags&0xff:-1,v});q+=40+n*4;}
    if(back>0)stack.push([B+back,part]);if(front>0)stack.push([B+front,part]);}
  for(const f of faces)if(f.tex>=nt)throw new Error('This '+what+' names a texture it does not have.');
  return {dist,pos,nor,uv,textures,points,faces};}
function mesh(bytes){const b=asBytes(bytes),what='shape';need(b,0,112,what);
  if(text(b,12,4)!=='MSH')throw new Error('This is not one of the game\'s shapes (it is not marked MSH).');
  const out={name:text(b,0,12),radius:F32(b,32),box:{min:[F32(b,40),F32(b,44),F32(b,48)],max:[F32(b,52),F32(b,56),F32(b,60)]},pointCount:U32(b,64),hulls:0,lods:[]};
  for(let i=0;i<4;i++)if(I32(b,68+i*4)>0)out.hulls++;   /* the boxes the game tests hits against; not read further here */
  for(let i=0;i<4;i++){const o=I32(b,84+i*4);if(o>0)out.lods.push(level(b,o,what));}
  if(!out.lods.length)throw new Error('This shape has no level of detail in it.');
  return out;}

/* ---------- pictures ---------- */
function texture(bytes){const b=asBytes(bytes),what='picture';need(b,0,40+8192+16,what);
  if(text(b,12,4)!=='TXR')throw new Error('This is not one of the game\'s textures (it is not marked TXR).');
  const w=U16(b,32),h=U16(b,34),kind=U16(b,38);if(!w||!h||w>1024||h>1024)throw new Error('This picture has a size none of the game\'s has.');
  const shades=new Uint16Array(4096);for(let i=0;i<4096;i++)shades[i]=U16(b,40+i*2);
  const H=40+8192,frames=[],mips=[];let delay=0;
  if(kind===1){const n=U32(b,H);delay=U32(b,H+4);if(n<1||n>512)throw new Error('This picture has a count of frames none of the game\'s has.');need(b,H+16,n*w*h,what);for(let i=0;i<n;i++)frames.push(b.subarray(H+16+i*w*h,H+16+(i+1)*w*h));}
  else{let o=H+16,mw=w,mh=h;need(b,o,w*h,what);frames.push(b.subarray(o,o+w*h));
    for(let i=0;i<4&&mw&&mh&&o+mw*mh<=b.length;i++){mips.push({w:mw,h:mh,px:b.subarray(o,o+mw*mh)});o+=mw*mh;mw>>=1;mh>>=1;}}
  return {name:text(b,0,12),w,h,kind,frames,mips,shades,delay,clear:kind===2,
    rgba(frame=0,shade=0){const px=frames[Math.min(frames.length-1,Math.max(0,frame|0))],out=new Uint8Array(w*h*4),row=Math.min(15,Math.max(0,shade|0))*256;
      for(let i=0;i<w*h;i++){const c=px[i],v=shades[row+c];out[i*4]=(v>>10&31)*255/31;out[i*4+1]=(v>>5&31)*255/31;out[i*4+2]=(v&31)*255/31;out[i*4+3]=kind===2&&c===0?0:255;}
      return out;}};}
function sprite(bytes){const b=asBytes(bytes),what='sprite';need(b,0,60,what);
  if(text(b,12,4)!=='SPT')throw new Error('This is not one of the game\'s sprites (it is not marked SPT).');
  const w=I32(b,32),h=I32(b,36),n=U32(b,52);if(w<1||h<1||w>2048||h>2048||n>1024)throw new Error('This sprite has a size none of the game\'s has.');
  need(b,60,n*4,what);const frames=[];
  for(let i=0;i<n;i++){const o=U32(b,60+i*4);need(b,o,20,what);const x=I32(b,o),y=I32(b,o+4),fw=I32(b,o+8),fh=I32(b,o+12),stride=I32(b,o+16);
    if(fw<0||fh<0||fw>2048||fh>2048||stride<fw*2)throw new Error('This sprite has a frame that could not be read.');need(b,o+20,fh?stride*(fh-1)+fw*2:0,what);
    const rgba=new Uint8Array(fw*fh*4);for(let yy=0;yy<fh;yy++)for(let xx=0;xx<fw;xx++){const v=U16(b,o+20+yy*stride+xx*2),k=(yy*fw+xx)*4;rgba[k]=(v>>10&31)*255/31;rgba[k+1]=(v>>5&31)*255/31;rgba[k+2]=(v&31)*255/31;rgba[k+3]=v?255:0;}
    frames.push({x,y,w:fw,h:fh,rgba});}
  return {name:text(b,0,12),w,h,cx:I32(b,40),cy:I32(b,44),scale:F32(b,48),frames};}
/* Targa: the kinds the game uses are plain and run-length true colour (2, 10) at 16, 24 or 32 bits and 8 bits with a colour
   map (1); grey (3, 11) and run-length mapped (9) are read as well */
function tga(bytes){const b=asBytes(bytes),what='Targa picture';need(b,0,18,what);
  const idLen=b[0],mapType=b[1],kind=b[2],mapLen=U16(b,5),mapBits=b[7],w=U16(b,12),h=U16(b,14),bits=b[16],desc=b[17];
  if(!w||!h||w>4096||h>4096||![1,2,3,9,10,11].includes(kind)||![8,15,16,24,32].includes(bits))throw new Error('This Targa picture is of a kind this reader does not know.');
  const mapped=(kind&7)===1,MB=(mapBits+7)>>3;if(mapped&&(bits!==8||!mapType||MB<2||MB>4||mapLen>256))throw new Error('This Targa picture is of a kind this reader does not know.');
  const map=18+idLen;let p=map+(mapType?mapLen*MB:0);const B=(bits+7)>>3,n=w*h,raw=new Uint8Array(n*B);if(mapped)need(b,map,mapLen*MB,what);
  if(kind<8){need(b,p,n*B,what);raw.set(b.subarray(p,p+n*B));}
  else{let o=0;while(o<raw.length){need(b,p,1+B,what);const c=b[p++],k=(c&127)+1;
      if(c&128){for(let i=0;i<k&&o<raw.length;i++)for(let j=0;j<B;j++)raw[o++]=b[p+j];p+=B;}
      else{need(b,p,k*B,what);for(let i=0;i<k*B&&o<raw.length;i++)raw[o++]=b[p++];}}}
  const rgba=new Uint8Array(n*4),top=(desc&0x20)!==0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=((top?y:h-1-y)*w+x)*B,k=(y*w+x)*4;
    if(mapped){const c=raw[s]-U16(b,3),m=map+c*MB;if(c<0||c>=mapLen){rgba[k+3]=255;continue;}
      if(MB===2){const v=b[m]|b[m+1]<<8;rgba[k]=(v>>10&31)*255/31;rgba[k+1]=(v>>5&31)*255/31;rgba[k+2]=(v&31)*255/31;}else{rgba[k]=b[m+2];rgba[k+1]=b[m+1];rgba[k+2]=b[m];}rgba[k+3]=255;}
    else if(B===1){rgba[k]=rgba[k+1]=rgba[k+2]=raw[s];rgba[k+3]=255;}
    else if(B===2){const v=raw[s]|raw[s+1]<<8;rgba[k]=(v>>10&31)*255/31;rgba[k+1]=(v>>5&31)*255/31;rgba[k+2]=(v&31)*255/31;rgba[k+3]=255;}
    else{rgba[k]=raw[s+2];rgba[k+1]=raw[s+1];rgba[k+2]=raw[s];rgba[k+3]=B===4?raw[s+3]:255;}}
  return {w,h,bits,mapped,rgba};}

/* ---------- INI ---------- */
/* The result and every section are objects with nothing behind them (Object.create(null)): a file's own words are their
   only names. On an ordinary object a section called [__proto__] is every object's shared parent, and [constructor] is
   Object itself, so a file could have written its keys onto every object in the page (keys=1 would have broken them all). */
function ini(src){const out=Object.create(null);let cur=null;const s=typeof src==='string'?src:Array.from(asBytes(src),c=>String.fromCharCode(c)).join('');
  for(let line of s.split(/\r?\n/)){line=line.replace(/\s*(;|\/\/).*$/,'').trim();if(!line)continue;
    const m=/^\[(.+)\]$/.exec(line);if(m){const name=m[1].trim().toLowerCase();cur=out[name]=out[name]||Object.create(null);continue;}
    const e=line.indexOf('=');if(e<0||!cur)continue;const k=line.slice(0,e).trim().toLowerCase(),v=line.slice(e+1).trim();cur[k]=/^-?\d+(\.\d+)?$/.test(v)?Number(v):v;}
  return out;}

/* the game's figures (GameSettings.ini) sorted into kinds by what each section is called and holds; the values as they are */
function settings(src){const I=typeof src==='object'&&!(src instanceof Uint8Array)&&!src.buffer?src:ini(src);let out;
  out={};for(const k of ['difficulty','ships','research','modules','beams','launchers','missiles','mines','systems','tables'])out[k]=Object.create(null);   /* each kind holds the file's own names and nothing else, as ini's sections do */
  for(const name of Object.keys(I)){const v=I[name];if(!v||typeof v!=='object')continue;const has=k=>Object.prototype.hasOwnProperty.call(v,k);
    const kind=name.startsWith('ship_')?'ships':name.startsWith('r_')?'research':name.startsWith('m_')?'modules':has('startingtreasury')?'difficulty':
      has('ammotype')?'launchers':has('impactdamage')?'missiles':has('weaponclass')&&has('energycost')?'beams':has('side')&&has('damage')?'mines':has('side')?'systems':'tables';
    out[kind][kind==='ships'?name.slice(5):kind==='research'||kind==='modules'?name.slice(2):name]=v;}
  return out;}

const api={pe,library,mesh,texture,sprite,tga,ini,settings,rgb555,GLOW,PANEL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabXInt=api;
})(typeof window!=='undefined'?window:globalThis);
