// Builds small test WADs by hand (no game files needed). Used by tests/wad.js and tests/wad_lab.py.
// One map in three formats: Doom, Hexen and UDMF. Rooms: A (square with a pillar), D (door), B (sky, secret),
// N (raised lift platform inside B). Exit switch on B's east wall.
const SECTORS=[ // floor, ceil, floor flat, ceil flat, light, special, tag
 {f:0,c:128,ft:'FLOOR4_8',ct:'FLAT5',l:192,sp:0,tag:0},   // 0 A
 {f:0,c:0,ft:'FLAT20',ct:'FLAT20',l:160,sp:0,tag:0},      // 1 D door, closed
 {f:32,c:160,ft:'FLOOR5_1',ct:'F_SKY1',l:224,sp:9,tag:0}, // 2 B
 {f:64,c:160,ft:'NUKAGE1',ct:'F_SKY1',l:224,sp:0,tag:5}]; // 3 N
// [from, to, right sector, left sector, special, tag]
const LINES=[
 [[0,0],[0,512],0,-1],[[0,512],[512,512],0,-1],[[512,512],[512,320],0,-1],[[512,320],[512,192],0,1,1,0],[[512,192],[512,0],0,-1],[[512,0],[0,0],0,-1],
 [[200,200],[264,200],0,-1],[[264,200],[264,264],0,-1],[[264,264],[200,264],0,-1],[[200,264],[200,200],0,-1],
 [[640,192],[512,192],1,-1],[[512,320],[640,320],1,-1],[[640,192],[640,320],2,1,1,0],
 [[640,128],[640,192],2,-1],[[640,320],[640,384],2,-1],[[640,384],[1024,384],2,-1],[[1024,384],[1024,128],2,-1,11,0],[[1024,128],[640,128],2,-1],
 [[800,200],[800,300],3,2],[[800,300],[900,300],3,2],[[900,300],[900,200],3,2,62,5],[[900,200],[800,200],3,2]];
const THINGS=[[100,100,0,1],[300,400,90,3004],[850,250,180,3001],[450,450,0,5],[150,450,0,2012],[400,100,0,2001],[700,350,0,2028],[300,300,0,9999]];
const TEX={0:'STARTAN3',1:'DOORTRAK',2:'BRICK1',3:'SUPPORT2'};

function geometry(){
 const verts=[],vkey=new Map(),vi=p=>{const k=p.join(',');if(!vkey.has(k)){vkey.set(k,verts.length);verts.push(p);}return vkey.get(k);};
 const sides=[],lines=[];
 for(const [a,b,r,l,sp=0,tag=0] of LINES){
  const two=l>=0,front=sides.length;sides.push({sec:r,mid:two?'-':TEX[r],up:two?'BIGDOOR2':'-',low:two?TEX[r]:'-'});
  let back=-1;if(two){back=sides.length;sides.push({sec:l,mid:'-',up:'BIGDOOR2',low:TEX[l]});}
  lines.push({v1:vi(a),v2:vi(b),flags:two?4:1,sp,tag,front,back});}
 return {verts,sides,lines};}

function name8(buf,o,s){for(let i=0;i<8;i++)buf[o+i]=i<s.length?s.charCodeAt(i):0;}
function wad(lumps){ // [[name, Uint8Array]]
 let size=12;for(const [,d] of lumps)size+=d.length;const dir=size;size+=lumps.length*16;
 const u8=new Uint8Array(size),dv=new DataView(u8.buffer);name8(u8,0,'PWAD');dv.setInt32(4,lumps.length,true);dv.setInt32(8,dir,true);
 let p=12;lumps.forEach(([n,d],i)=>{u8.set(d,p);const o=dir+i*16;dv.setInt32(o,p,true);dv.setInt32(o+4,d.length,true);name8(u8,o+8,n);p+=d.length;});
 return u8;}
function rec(n,size,fn){const u8=new Uint8Array(n*size),dv=new DataView(u8.buffer);for(let i=0;i<n;i++)fn(dv,u8,i*size,i);return u8;}

function doomWad(hexen){
 const g=geometry(),E=new Uint8Array(0);
 const things=hexen?rec(THINGS.length,20,(d,u,o,i)=>{const t=THINGS[i];d.setInt16(o+2,t[0],true);d.setInt16(o+4,t[1],true);d.setInt16(o+8,t[2],true);d.setUint16(o+10,t[3]===3001?10030:t[3]===3004?107:t[3],true);d.setUint16(o+12,7|0x100|0x200|0x400,true);})
  :rec(THINGS.length,10,(d,u,o,i)=>{const t=THINGS[i];d.setInt16(o,t[0],true);d.setInt16(o+2,t[1],true);d.setInt16(o+4,t[2],true);d.setUint16(o+6,t[3],true);d.setUint16(o+8,7,true);});
 const lines=hexen?rec(g.lines.length,16,(d,u,o,i)=>{const l=g.lines[i];d.setUint16(o,l.v1,true);d.setUint16(o+2,l.v2,true);
   let sp=0,args=[0,0,0,0,0],flags=l.flags;if(l.sp===1){sp=12;args=[0,16,150];flags|=(1<<10)|0x200;}else if(l.sp===11){sp=74;args=[2];flags|=1<<10;}else if(l.sp===62){sp=62;args=[5,32,105];flags|=(1<<10)|0x200;}
   d.setUint16(o+4,flags,true);u[o+6]=sp;for(let k=0;k<5;k++)u[o+7+k]=args[k];d.setUint16(o+12,l.front,true);d.setUint16(o+14,l.back<0?0xFFFF:l.back,true);})
  :rec(g.lines.length,14,(d,u,o,i)=>{const l=g.lines[i];d.setUint16(o,l.v1,true);d.setUint16(o+2,l.v2,true);d.setUint16(o+4,l.flags,true);d.setUint16(o+6,l.sp,true);d.setUint16(o+8,l.tag,true);d.setUint16(o+10,l.front,true);d.setUint16(o+12,l.back<0?0xFFFF:l.back,true);});
 const sides=rec(g.sides.length,30,(d,u,o,i)=>{const s=g.sides[i];name8(u,o+4,s.up);name8(u,o+12,s.low);name8(u,o+20,s.mid);d.setUint16(o+28,s.sec,true);});
 const verts=rec(g.verts.length,4,(d,u,o,i)=>{d.setInt16(o,g.verts[i][0],true);d.setInt16(o+2,g.verts[i][1],true);});
 const secs=rec(SECTORS.length,26,(d,u,o,i)=>{const s=SECTORS[i];d.setInt16(o,s.f,true);d.setInt16(o+2,s.c,true);name8(u,o+4,s.ft);name8(u,o+12,s.ct);d.setInt16(o+20,s.l,true);
  d.setUint16(o+22,hexen?(s.sp===9?1024:0):s.sp,true);d.setUint16(o+24,s.tag,true);});
 const L=[['MAP01',E],['THINGS',things],['LINEDEFS',lines],['SIDEDEFS',sides],['VERTEXES',verts],['SEGS',E],['SSECTORS',E],['NODES',E],['SECTORS',secs],['REJECT',E],['BLOCKMAP',E]];
 if(hexen)L.push(['BEHAVIOR',new Uint8Array([65,67,83,0,8,0,0,0,0,0,0,0])]);
 return wad(L);}

function udmfWad(){
 const g=geometry(),o=['namespace = "zdoom";'];
 for(const t of THINGS)o.push(`thing { x = ${t[0]}.0; y = ${t[1]}.0; angle = ${t[2]}; type = ${t[3]}; skill1 = true; skill2 = true; skill3 = true; skill4 = true; skill5 = true; single = true; }`);
 for(const v of g.verts)o.push(`vertex { x = ${v[0]}.0; y = ${v[1]}.0; }`);
 for(const l of g.lines){let sp='';if(l.sp===1)sp='special = 12; arg1 = 16; playeruse = true; repeatspecial = true;';else if(l.sp===11)sp='special = 243; playeruse = true;';else if(l.sp===62)sp='special = 62; arg0 = 5; playeruse = true; repeatspecial = true;';
  o.push(`linedef { v1 = ${l.v1}; v2 = ${l.v2}; sidefront = ${l.front}; ${l.back>=0?'sideback = '+l.back+'; twosided = true;':'blocking = true;'} ${sp} }`);}
 for(const s of g.sides)o.push(`sidedef { sector = ${s.sec}; texturetop = "${s.up}"; texturebottom = "${s.low}"; texturemiddle = "${s.mid}"; }`);
 SECTORS.forEach(s=>o.push(`sector { heightfloor = ${s.f}; heightceiling = ${s.c}; texturefloor = "${s.ft}"; textureceiling = "${s.ct}"; lightlevel = ${s.l}; ${s.tag?'id = '+s.tag+';':''} ${s.sp===9?'secret = true;':''} // room\n}`));
 const txt=new TextEncoder().encode('/* test map */\n'+o.join('\n')),E=new Uint8Array(0);
 return wad([['MAP01',E],['TEXTMAP',txt],['ENDMAP',E]]);}

module.exports={doomWad:()=>doomWad(false),hexenWad:()=>doomWad(true),udmfWad};
if(require.main===module){const fs=require('fs'),dir=process.argv[2]||'.';fs.writeFileSync(dir+'/test-doom.wad',doomWad(false));fs.writeFileSync(dir+'/test-hexen.wad',doomWad(true));fs.writeFileSync(dir+'/test-udmf.wad',udmfWad());console.log('wrote 3 test WADs to',dir);}
