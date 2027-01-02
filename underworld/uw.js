/* Ultima Underworld I and II file reader for the Rabblings Engine (see FORMATS.md). Our own code.
   No Three.js here: everything comes out as plain arrays and objects. Nothing from the games is stored in the engine:
   players load their own files. */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,s16=(b,o)=>(u16(b,o)<<16)>>16,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;

/* ---------- archives (.ARK) ---------- */
/* UW2 packing: flag bytes, lowest bit first; 1 = copy a byte, 0 = copy a run from the last 4 KB */
function unpack(b){const out=[];let i=4;
  while(i<b.length){const f=b[i++];
    for(let k=0;k<8&&i<b.length;k++){
      if(f>>k&1){out.push(b[i++]);continue;}
      if(i+1>=b.length){i=b.length;break;}
      const a=b[i++],c=b[i++];let p=(c&0xf0)<<4|a,n=(c&15)+3;if(p&0x800)p-=0x1000;p+=18;
      while(p>out.length)p-=0x1000;while(p<out.length-0x1000)p+=0x1000;
      for(;n>0;n--,p++)out.push(p<0?0:out[p]||0);}}
  return Uint8Array.from(out);}
function readArk(b,uw2){const n=u16(b,0);
  if(!uw2){const off=[];for(let i=0;i<n;i++)off.push(u32(b,2+i*4));const sorted=[...new Set(off.filter(Boolean))].sort((x,y)=>x-y);
    return {count:n,get(i){const o=off[i];if(!o||o>=b.length)return null;const e=sorted[sorted.indexOf(o)+1]||b.length;return b.subarray(o,e);}};}
  return {count:n,get(i){if(i<0||i>=n)return null;const o=u32(b,6+i*4),fl=u32(b,6+(n+i)*4),sz=u32(b,6+(2*n+i)*4);if(!o||o>=b.length)return null;
    const d=b.subarray(o,sz?o+sz:b.length);return fl&2?unpack(d):d;}};}

/* ---------- text (STRINGS.PAK): a Huffman tree, then blocks of strings that end in "|" ---------- */
function readStrings(b){const nn=u16(b,0),tree=2;let o=2+nn*4;const nb=u16(b,o);o+=2;const dir=new Map(),cache=new Map();
  for(let i=0;i<nb;i++,o+=6)dir.set(u16(b,o),u32(b,o+2));
  function block(id){if(cache.has(id))return cache.get(id);const at=dir.get(id);let out=[];
    if(at!==undefined){const n=u16(b,at),base=at+2+n*2;
      for(let i=0;i<n;i++){let p=base+u16(b,at+2+i*2),bit=0,cur=0,s='';
        for(let guard=0;guard<4000;guard++){let node=nn-1;
          while(b[tree+node*4+2]!==255&&b[tree+node*4+3]!==255){if(!bit){cur=b[p++]||0;bit=8;}bit--;node=b[tree+node*4+(cur>>bit&1?3:2)];}
          const c=String.fromCharCode(b[tree+node*4]);if(c==='|')break;s+=c;}
        out.push(s);}}
    cache.set(id,out);return out;}
  return {ids:[...dir.keys()],block,get:(id,i)=>block(id)[i]||''};}

/* ---------- pictures ---------- */
function readPalettes(b){const out=[];for(let p=0;p+768<=b.length;p+=768){const c=new Uint8Array(768);for(let i=0;i<768;i++)c[i]=Math.min(255,b[p+i]*4+(b[p+i]>>4));out.push(c);}return out;}
/* run-length pictures of 4-bit or 5-bit words: runs and repeats take turns */
function rle(b,o,words,bits,size){const out=new Uint8Array(size);let pos=0,bit=o*8,left=words;
  const word=()=>{if(left--<=0)return 0;let v=0;for(let i=0;i<bits;i++,bit++)v=v<<1|((b[bit>>3]||0)>>(7-(bit&7))&1);return v;};
  const count=()=>{let c=word();if(c)return c;const a=word();c=a<<4|word();if(c)return c;const d=word(),e=word();return (d<<4|e)<<4|word();};
  const put=v=>{if(pos<size)out[pos++]=v;};
  let repeat=true;
  while(left>0&&pos<size){
    if(repeat){let c=count(),times=1;if(c===2){times=count();c=0;}
      if(c!==1||times>1)for(let t=0;t<times&&left>0;t++){const k=times>1||c===0?count():c,v=word();for(let i=0;i<k;i++)put(v);}
    }else{const c=count();for(let i=0;i<c&&left>0;i++)put(word());}
    repeat=!repeat;}
  return out;}
/* .GR: a list of pictures. aux = ALLPALS.DAT, whose 16-colour rows the 4-bit pictures use. Colour 0 is clear. */
function readGR(b,aux){const n=u16(b,1),list=[];
  for(let i=0;i<n;i++){const o=u32(b,3+i*4),nx=i+1<n?u32(b,7+i*4):b.length;if(!o||o>=b.length||o===nx){list.push(null);continue;}
    const t=b[o],w=b[o+1],h=b[o+2],sz=w*h;let px=null;
    if(t===4)px=b.slice(o+5,o+5+sz);
    else if(t===8||t===10){const a=b[o+3]*16,len=u16(b,o+4);let raw;
      if(t===8)raw=rle(b,o+6,len,4,sz);else{raw=new Uint8Array(sz);for(let k=0;k<sz;k++)raw[k]=b[o+6+(k>>1)]>>(k&1?0:4)&15;}
      px=new Uint8Array(sz);for(let k=0;k<sz;k++)px[k]=aux[a+raw[k]];}
    list.push(px&&w&&h?{w,h,px}:null);}
  return list;}
function readTR(b){const s=b[1],n=u16(b,2),list=[];for(let i=0;i<n;i++){const o=u32(b,4+i*4);list.push(o&&o+s*s<=b.length?{w:s,h:s,px:b.subarray(o,o+s*s)}:null);}return list;}

/* one creature picture: size, the point that stays put, then 5-bit (or 4-bit) runs through a 32-colour row */
/* colour 253 is a shadow the game blends with the floor; we lay it down as a dark weave */
function critFrame(b,o,pal,shade){const w=b[o],h=b[o+1],t=b[o+4],raw=rle(b,o+7,u16(b,o+5),t===8?4:5,w*h),px=new Uint8Array(w*h);
  for(let k=0;k<px.length;k++){const v=pal[raw[k]]||0;px[k]=shade&&v===253?((k%w)+Math.floor(k/w)&1?shade:0):v;}return {w,h,hx:b[o+2],hy:b[o+3],px};}
/* creatures: get(kind 0-63) gives {frame(n), anim(action, view)}; actions: idle walk ready attack1-3 die; views 0-7, 0 = facing you, going round by eighths */
function readCritters1(files){const as=files.get('CRIT/ASSOC.ANM');const cache=new Map();
  return {get(kind){if(cache.has(kind))return cache.get(kind);const an=as[256+kind*2],ap=as[257+kind*2];let r=null;
    if(an!==255){const slots=new Map(),frames=[];const nm='CRIT/CR'+an.toString(8).padStart(2,'0')+'PAGE.N';
      for(let pg=0;pg<8;pg++){const b=files.get(nm+pg.toString(8).padStart(2,'0'));if(!b)continue;
        const sb=b[0],ns=b[1];let o=2+ns;const nseg=b[o++],seg=o;o+=nseg*8;const np=b[o++],pals=o;o+=np*32;const nf=b[o],fo=o+2,pal=b.subarray(pals+Math.min(ap,np-1)*32,pals+Math.min(ap,np-1)*32+32),base=frames.length;
        for(let i=0;i<nf;i++)frames.push({b,o:u16(b,fo+i*2),pal,pic:null});
        for(let i=0;i<ns;i++){const s=b[2+i];if(s===255)continue;const l=[];for(let k=0;k<8;k++){const f=b[seg+s*8+k];if(f!==255)l.push(base+f);}if(l.length)slots.set(sb+i,l);}}
      const A=(a,v)=>{const vv=(v+4)&7;let l=null;     /* the game's slots start from the back view */
        if(a==='idle')l=slots.get(0x20+vv)||slots.get(0);else if(a==='walk')l=slots.get(0x80+vv)||slots.get(7)||slots.get(0x20+vv);
        else if(a==='ready')l=slots.get(0);else if(a==='attack1')l=slots.get(1);else if(a==='attack2')l=slots.get(2)||slots.get(1);else if(a==='attack3')l=slots.get(3)||slots.get(1);else if(a==='die')l=slots.get(0xc);else if(a==='cast')l=slots.get(0xd)||slots.get(2)||slots.get(1);else if(a==='shoot')l=slots.get(5)||slots.get(1);   /* the first game's picture states: 0x0D casting, 5 throwing (UW.EXE 0x19D22, 0x19F59) */
        return l||slots.get(0x24)||slots.get(0)||[...slots.values()][0]||[0];};
      r={slots,anim:A,frame(n){const f=frames[n];if(!f)return null;if(!f.pic)f.pic=critFrame(f.b,f.o,f.pal);return f.pic;}};}
    cache.set(kind,r);return r;}};}
function readCritters2(files,dark){const as=files.get('CRIT/AS.AN'),cr=files.get('CRIT/CR.AN'),pg=files.get('CRIT/PG.MP'),cache=new Map();
  return {get(kind){if(cache.has(kind))return cache.get(kind);const an=as[kind*2],ap=as[kind*2+1];let r=null;
    if(an<32){const nm='CRIT/CR'+an.toString(8).padStart(2,'0')+'.',pics=new Map();
      const act={idle:0,walk:1,ready:2,attack1:3,attack2:4,attack3:5,cast:6,shoot:6,die:7};   /* 6: shooting or casting (UW2.EXE 0x195A6) */
      r={anim(a,v){const o=an*512+act[a]*64+((v+4)&7)*8,n=Math.min(7,cr[o+7]),l=[];for(let i=0;i<n;i++)if(cr[o+i]!==255)l.push(cr[o+i]);return l.length?l:a==='idle'?[0]:this.anim('idle',v);},
        frame(n){if(pics.has(n))return pics.get(n);let p=0;while(p<7&&pg[an*8+p]!==255&&pg[an*8+p]<n)p++;
          const b=files.get(nm+p.toString(8).padStart(2,'0'));let f=null;if(b){const o=u16(b,0x80+n*2),pal=b.subarray((ap&3)*32,(ap&3)*32+32),see=Array.from(pal).some(v=>v>=249&&v<=252);if(o&&o<b.length)f=critFrame(b,o,pal,see?0:dark);}   /* a see-through creature keeps its shadow colour 253 for XFER.DAT's fifth table (view.js) */pics.set(n,f);return f;}}
      /* does its colour list use the see-through colours 249-252 (drawn through XFER.DAT; view.js) */
      {const b=files.get(nm+'00');if(b)r.xf=Array.from(b.subarray((ap&3)*32,(ap&3)*32+32)).some(v=>v>=249&&v<=252);}}
    cache.set(kind,r);return r;}};}

/* ---------- levels ---------- */
/* Tile: type, floor (0-15), floor and wall picture (places in the level's own picture list), first thing in the square.
   Things: one flat list of 1024; 1-255 can move (creatures carry extra numbers). */
function readLevel(b){const tiles=[];
  for(let i=0;i<4096;i++){const a=u16(b,i*4),c=u16(b,i*4+2);tiles.push({type:a&15,floor:a>>4&15,light:a>>8&1,ftex:a>>10&15,nomagic:a>>14&1,door:a>>15,wtex:c&63,first:c>>6});}
  const things=[];
  for(let i=0;i<1024;i++){const o=i<256?0x4000+i*27:0x5b00+(i-256)*8,w0=u16(b,o),w1=u16(b,o+2),w2=u16(b,o+4),w3=u16(b,o+6);
    const t={i,id:w0&511,flags:w0>>9&7,enchant:w0>>12&1,doordir:w0>>13&1,invis:w0>>14&1,isq:w0>>15,tex:w0>>9&127,z:w1&127,heading:w1>>7&7,y:w1>>10&7,x:w1>>13&7,quality:w2&63,next:w2>>6,owner:w3&63,link:w3>>6};
    if(i<256&&t.id>=64&&t.id<128){const n=o+8;t.npc={hp:b[n],goal:u16(b,n+3)&15,gtarg:u16(b,n+3)>>4&255,level:u16(b,n+5)&15,talked:u16(b,n+5)>>13&1,attitude:u16(b,n+5)>>14&3,yhome:u16(b,n+14)>>4&63,xhome:u16(b,n+14)>>10&63,hunger:b[n+17]&127,whoami:b[n+18],
      /* read from UW.EXE's blow code (230C:15DE): bit 10 of the word at 0x0D adds to a creature's aim and damage */
      fierce:u16(b,n+5)>>10&1};}
    things.push(t);}
  return {tiles,things};}
function readTexMap(b,uw2){const walls=[],floors=[],doors=[];
  if(uw2){for(let i=0;i<64;i++)walls.push(u16(b,i*2));for(let i=0;i<16;i++)floors.push(walls[i]);for(let i=0;i<6;i++)doors.push(b[128+i]);return {walls,floors,doors,ceil:walls[15]};}
  for(let i=0;i<48;i++)walls.push(u16(b,i*2));for(let i=0;i<10;i++)floors.push(u16(b,96+i*2));for(let i=0;i<6;i++)doors.push(b[116+i]);return {walls,floors,doors,ceil:floors[9]};}

/* ---------- object tables ---------- */
function readComObj(b){const n=Math.floor((b.length-2)/11),out=[];for(let i=0;i<n;i++){const o=2+i*11,m=u16(b,o+1);
  out.push({height:b[o],radius:m&7,mass:m>>4,flags:b[o+3],take:b[o+3]>>5&1,container:b[o+3]>>7,value:u16(b,o+4),qclass:b[o+6]>>2&3,own:b[o+7]>>7,spring:b[o+6]>>5|(b[o+7]&1)<<3/* how much it bounces, of 15 (UW.EXE 0x2B626) */,slick:b[o+6]>>4&1/* it rolls further (0x2B61A) */,frag:b[o+7]>>1&15/* in how many of eight landings a missile breaks (UW2.EXE 0x2D69A); over 8 never */,qtype:b[o+10]&15,look:b[o+10]>>4&1,b6:b[o+6]/* bit 0: it can be bumped into (the place test only gathers such things) */,scale:b[o+8]/* which hurts it shrugs off: bits 0-1 magic (a roll of 0-2 under it), bit 3 fire, bit 7 marks the undead (UW.EXE 0x25EAF) */});}return out;}
function readObjects(b){const T=(o,n,s,f)=>{const l=[];for(let i=0;i<n;i++)l.push(f(o+i*s));return l;};
  return {melee:T(2,16,8,o=>({slash:b[o],bash:b[o+1],stab:b[o+2],min:b[o+3],speed:b[o+4],max:b[o+5],skill:b[o+6],durability:b[o+7]})),
    ranged:T(0x82,16,3,o=>({ammo:(u16(b,o)>>9)+16,durability:b[o+2],damage:b[o],speed:b[o+1],uses:b[o+2]})),   /* byte 1: the speed a missile leaves at (UW2.EXE 0x1AE95, 0x29381); byte 2: for a launcher, which missile it takes (0x26B77) */
    armour:T(0xb2,32,4,o=>({protection:b[o],durability:b[o+1],slot:b[o+3]})),
    critters:T(0x132,64,48,o=>({level:b[o],armour:[b[o+1],b[o+2],b[o+3]],hp:b[o+4],strength:b[o+5],dexterity:b[o+6],intelligence:b[o+7],remains:b[o+8]>>4,blood:b[o+8]&15,race:b[o+9],passive:b[o+10],speed:b[o+12],poison:b[o+15],category:b[o+16],equip:b[o+17],defence:b[o+18],
      attacks:[0,1,2].map(k=>({hit:b[o+19+k*3],damage:b[o+20+k*3],chance:b[o+21+k*3]})),exp:u16(b,o+40),raw:Array.from(b.subarray(o,o+48))})),
    containers:T(0xd32,16,3,o=>({capacity:b[o],accepts:b[o+1],slots:b[o+2]})),
    lights:T(0xd62,16,2,o=>({brightness:b[o+1],duration:b[o]})),
    food:Array.from(b.subarray(0xd82,0xd92)),
    anims:T(0xda2,16,4,o=>({start:b[o+2],count:b[o+3]}))};}

/* ---------- conversations (CNV.ARK) ---------- */
function readConv(b){if(!b||b.length<16)return null;const n=u16(b,4),imports=[];let o=16;const ni=u16(b,14);
  for(let i=0;i<ni;i++){const l=u16(b,o);let s='';for(let k=0;k<l;k++)s+=String.fromCharCode(b[o+2+k]);o+=2+l;imports.push({name:s,id:u16(b,o),func:u16(b,o+4)===0x111,ret:u16(b,o+6)});o+=8;}
  const code=new Uint16Array(n);for(let i=0;i<n;i++)code[i]=u16(b,o+i*2);return {code,strings:u16(b,10),vars:u16(b,12),imports};}

/* ---------- 3D models (inside UW.EXE / UW2.EXE) ---------- */
/* a small drawing language: points, then faces made of those points. We read every face and leave the sorting to the 3D card. */
function readModels(exe){let tab=-1,base=0;
  const find=(...sig)=>{for(let i=0x30000;i<exe.length-4;i++)if(exe[i]===sig[0]&&exe[i+1]===sig[1]&&exe[i+2]===sig[2]&&exe[i+3]===sig[3])return i;return -1;};
  if((tab=find(0xb6,0x4a,0x06,0x40))>=0)base=tab+0x8e;else if((tab=find(0xd4,0x64,0xaa,0x59))>=0)base=tab+0x9a;else return [];
  const fx=o=>s16(exe,o)/256,vn=o=>u16(exe,o)>>3,out=[];
  for(let m=0;m<32;m++){const start=base+u16(exe,tab+m*2),V=[],faces=[];let col=0,shade=0,tex=-1,steps=0,soft=false,gcol=0;const SV=[];const ext=[fx(start+4),fx(start+6),fx(start+8)];let centre=[0,0,0],bad=false;const T=[0,0,0];
    const P=i=>V[i]?V[i].slice():[0,0,0];
    const face=(idx,uv,t)=>{const p=idx.map(P);if(p.length>=3)faces.push({p,uv:uv||null,tex:uv?t:-1,col:soft&&!uv?gcol:col,shade,sv:soft&&!uv?idx.map(i=>SV[i]||0):null});};
    const run=(o,depth)=>{if(depth>40)return;
      while(o>0&&o+2<exe.length&&!bad){if(++steps>6000){bad=true;return;}const op=u16(exe,o);let a=o+2;
        switch(op){
          case 0:return;
          case 0x06:run(a+14+u16(exe,a+12),depth+1);run(a+16+u16(exe,a+14),depth+1);o=a+16;break;
          case 0x0c:case 0x0e:case 0x10:run(a+10+u16(exe,a+8),depth+1);run(a+12+u16(exe,a+10),depth+1);o=a+12;break;
          case 0x12:run(a+2+s16(exe,a),depth+1);o=a+2;break;   /* draw a part written once and used again (the portcullis' bars) */
          case 0x14:o=a+6;soft=false;col=u16(exe,a+2);break;case 0x16:o=a+6;break;case 0x2e:o=a+2;break;
          case 0x40:case 0x44:soft=false;o=a;break;
          case 0xd6:soft=true;o=a;break;   /* plain faces from here on are shaded softly, till a flat colour is set: the colour and the corners' darkness that 0xd4 set (ours took the last flat colour: a chest all grey) */
          case 0x48:o=a+2+s16(exe,a);break;
          case 0x4a:o=a+6;break;
          case 0x58:o=a+14;break;case 0x5e:case 0x60:case 0x62:o=a+10;break;case 0x64:case 0x66:case 0x68:o=a+6;break;
          case 0x78:centre=[fx(a+2),fx(a+4),fx(a+6)];o=a+10;break;
          case 0x7a:V[vn(a+6)]=[fx(a),fx(a+2),fx(a+4)];o=a+8;break;
          case 0x82:{const n=u16(exe,a),f=vn(a+2);for(let i=0;i<n;i++)V[f+i]=[fx(a+4+i*6),fx(a+6+i*6),fx(a+8+i*6)];o=a+4+n*6;break;}
          case 0x86:case 0x88:case 0x8a:{const v=P(vn(a)),k={0x86:0,0x88:2,0x8a:1}[op];v[k]+=fx(a+2);V[vn(a+4)]=v;o=a+6;break;}
          case 0x90:case 0x92:case 0x94:{const v=P(vn(a+4)),k={0x90:[0,2],0x92:[0,1],0x94:[1,2]}[op];v[k[0]]+=fx(a);v[k[1]]+=fx(a+2);V[vn(a+6)]=v;o=a+8;break;}
          case 0x8c:{const v=P(vn(a));v[2]=NaN;V[vn(a+4)]=v;o=a+6;break;}          /* reaches up to the ceiling */
          case 0x7e:{const n=u16(exe,a),ix=[];for(let i=0;i<n;i++)ix.push(vn(a+2+i*2));face(ix);o=a+2+n*2;break;}
          case 0xa8:case 0xb4:case 0xce:{if(op===0xa8){tex=u16(exe,a);a+=2;}const n=u16(exe,a),ix=[],uv=[];for(let i=0;i<n;i++){ix.push(vn(a+2+i*6));uv.push([u16(exe,a+4+i*6)/65535,u16(exe,a+6+i*6)/65535]);}face(ix,uv,tex<0?0:tex);o=a+2+n*6;break;}
          /* a textured four-sided face: its four corners are vertex numbers, one byte each (not times eight as elsewhere: read that way
             every corner was vertex 0, so the painting's picture and the levers' faces had no size) */
          case 0xa0:case 0xd2:{if(op===0xa0){tex=u16(exe,a);a+=2;}face([0,1,2,3].map(i=>exe[a+i]),[[0,0],[1,0],[1,1],[0,1]],tex<0?0:tex);o=a+4;break;}
          case 0xb2:tex=u16(exe,a);o=a+2;break;
          case 0xba:run(a+4+s16(exe,a+2),depth+1);o=a+4;break;
          case 0xbc:soft=false;col=u16(exe,a);shade=u16(exe,a+2);o=a+4;break;
          case 0xbe:o=a+4;break;
          case 0xd4:{const n=u16(exe,a);col=gcol=u16(exe,a+2);for(let i=0;i<n;i++)SV[vn(a+4+i*3)]=exe[a+6+i*3];o=a+4+n*3+(n&1);break;}
          default:bad=true;}}};
    run(start+10,0);out.push({ext,centre,faces,bad});}
  /* each model's own colours: a little table of palette numbers in the program; a face's colour picks from it */
  const uw2=tab+0x9a===base,cbase=uw2?0x2680:0x2920;let ct=-1;
  if(uw2)ct=tab+0x1439a;else for(let i=0x40000;i<exe.length-20;i++)if(exe[i]===0xec&&exe[i+4]===0xeb&&exe[i+8]===0xec&&exe[i+12]===0xe4){ct=i;break;}
  out.forEach((M,m)=>{let c=[];if(ct>0){if(uw2){const o=ct+m*5,n=exe[o]&15;for(let k=0;k<Math.min(3,n);k++)if(exe[o+1+k]||!k)c.push(exe[o+1+k]);}else{const o=ct+m*4;for(let k=0;k<3&&exe[o+k];k++)c.push(exe[o+k]);}}
    M.colours=c;for(const f of M.faces)f.ci=Math.max(0,(f.col-cbase)>>1);});
  return out;}

/* ---------- sound effects: Creative .VOC, 8-bit ---------- */
/* VOC sounds are read by the engine's shared audio/voc.js */
const VOC=(typeof module!=='undefined'&&module.exports)?require('../audio/voc.js'):root.RabVOC;

/* ---------- the whole game: files is a Map of "DATA/NAME.EXT" to bytes ---------- */
function openGame(files,uw2){const need=n=>{const f=files.get('DATA/'+n);if(!f)throw new Error(n+' is missing');return f;};
  const lev=readArk(need('LEV.ARK'),uw2),cnv=readArk(need('CNV.ARK'),uw2),aux=need('ALLPALS.DAT'),gr=new Map(),G={uw2,files,levels:uw2?80:9};
  G.scd=uw2&&files.get('DATA/SCD.ARK')?readArk(files.get('DATA/SCD.ARK'),true):null;   /* the second game's scheduled events (scd.js) */
  G.pals=readPalettes(need('PALS.DAT'));G.pal=G.pals[0];G.text=readStrings(need('STRINGS.PAK'));G.aux=aux;
  G.gr=n=>{if(!gr.has(n)){const f=files.get('DATA/'+n+'.GR');gr.set(n,f?readGR(f,aux):[]);}return gr.get(n);};
  if(uw2)G.walls=G.floors=readTR(need('T64.TR'));else{G.walls=readTR(need('W64.TR'));G.floors=readTR(need('F32.TR'));}
  /* each picture's plain colour: the first dot of its small copy (UW.EXE 0x21A84, 0x218B5), for the Detail setting and doors' jambs */
  {const f=(n,big)=>{const b=!uw2&&files.get('DATA/'+n),l=b?readTR(b):[];return big.map((p,i)=>{const q=l[i]||p;return q?q.px[0]:0;});};G.wallPlain=f('W16.TR',G.walls);G.floorPlain=uw2?G.wallPlain:f('F16.TR',G.floors);}
  const ter=need('TERRAIN.DAT');G.terrainW=n=>u16(ter,n*2);G.terrainF=n=>u16(ter,uw2?n*2:512+n*2);
  G.hasLevel=n=>!!lev.get(n);
  /* what a new game's map already shows: LEV.ARK's map blocks (first game 27 + level, second 160 + level; a byte a square, 0 for
     not seen) and the notes written on it (36 + level / 240 + level: 54-byte records of 50 letters ending in 0, then the note's
     x and its height from the screen's foot, in the map screen's pixels). The second game's castle comes mapped and labelled. */
  G.startMap=n=>{const a=lev.get((uw2?160:27)+n),seen=[];if(a&&a.length>=4096)for(let i=0;i<4096;i++){const t=a[i]&15;if(t>=1&&t<=9)seen.push(i);}   /* low nibble 1-9 a seen square's type; the castle's 10 and 11 are not drawn by the original */
    const b=lev.get((uw2?240:36)+n),notes=[];if(b)for(let o=0;o+54<=b.length;o+=54){let t='';for(let i=0;i<50&&b[o+i];i++)t+=String.fromCharCode(b[o+i]);if(t.trim())notes.push({text:t,x:u16(b,o+50),y:u16(b,o+52)});}
    return {seen,notes};};
  G.level=n=>{const b=lev.get(n);if(!b||b.length<0x7300)return null;const L=readLevel(b),t=lev.get(uw2?80+n:18+n);L.no=n;L.tex=readTexMap(t,uw2);return L;};
  G.com=readComObj(need('COMOBJ.DAT'));G.obj=readObjects(need('OBJECTS.DAT'));
  {let best=1,sum=999;for(let i=1;i<240;i++){const v=G.pal[i*3]+G.pal[i*3+1]+G.pal[i*3+2];if(v<sum){sum=v;best=i;}}G.black=best;}
  G.crit=(uw2?readCritters2:readCritters1)(files,G.black);
  G.conv=n=>readConv(cnv.get(n));G.convCount=cnv.count;
  {const b=files.get('DATA/BABGLOBS.DAT');G.globs=new Map();if(b)for(let o=0;o+4<=b.length;o+=4)G.globs.set(u16(b,o),u16(b,o+2));}
  {const b=need('CMB.DAT');G.combine=[];for(let o=0;o+6<=b.length;o+=6){const x=u16(b,o),y=u16(b,o+2),z=u16(b,o+4);if(!x&&!y&&!z)break;if(x===0xffff)continue;G.combine.push({a:x&511,b:y&511,make:z&511,useA:x>>15,useB:y>>15});}}
  G.bitmap=(n)=>{if(uw2){const a=readArk(need('BYT.ARK'),true).get(n);return a&&a.length>=64000?{w:320,h:200,px:a.subarray(0,64000)}:null;}const f=files.get('DATA/'+n+'.BYT');return f?{w:320,h:200,px:f}:null;};
  /* PANELS.GR: the right-hand panels (0 the body and pack, 1 the rune bag, 2 the character's stats), whole pictures without
     their own size: 83 x 114 in the first game, 79 x 112 in the second */
  G.panels=()=>{if(G._panels)return G._panels;const b=files.get('DATA/PANELS.GR'),w=uw2?79:83,h=uw2?112:114,L=[];if(b){const n=u16(b,1);for(let i=0;i<n;i++){const o=u32(b,3+i*4);L.push(o+w*h<=b.length?{w,h,px:b.subarray(o,o+w*h)}:null);}}return G._panels=L;};
  G.shades=files.get('DATA/SHADES.DAT')||null;G.lightmap=files.get('DATA/LIGHT.DAT')||null;
  {const b=files.get('DATA/SKILLS.DAT');G.classes=[];if(b){let o=32;for(let c=0;c<8;c++){const pick=[];for(let k=0;k<5;k++){const n=b[o++];pick.push(Array.from(b.subarray(o,o+n)));o+=n;}G.classes.push({stats:Array.from(b.subarray(c*4,c*4+4)),pick});}}}
  {const e=files.get(uw2?'UW2.EXE':'UW.EXE');G.models=e?readModels(e):[];}
  G.sound=n=>{const f=files.get('SOUND/'+n+'.VOC');if(!f)return null;try{return VOC.readVoc(f);}catch(e){return null;}};
  return G;}
/* ---------- SOUNDS.DAT: the effects ---------- */
function readEffects(b,uw2){const out=[];if(!b)return out;const n=b[0],sz=uw2?8:5;for(let i=0;i<n;i++){const o=1+i*sz;if(o+sz>b.length)break;out.push({patch:b[o],note:b[o+1],vel:b[o+2],x:b[o+3],len:b[o+4],voc:uw2&&b[o+5]?b[o+6]:-1,y:uw2?b[o+7]:0});}return out;}
const UW={readEffects,u16,s16,u32,unpack,readArk,readStrings,readPalettes,rle,readGR,readTR,readLevel,readTexMap,readComObj,readObjects,readConv,readModels,openGame};
if(typeof module!=='undefined'&&module.exports)module.exports=UW;else root.UW=UW;
})(typeof self!=='undefined'?self:this);
