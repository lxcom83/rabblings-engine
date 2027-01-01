/* X-COM Interceptor: the readers on files made up here, and against the player's own copy when there is one.
     node tests/xint.js                         the parts that need no game files
     XINT_DIR="<the game's folder>" node tests/xint.js    the same, and then every shape and picture of the player's copy
   Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),X=require('../xint/xintfiles.js'),XM=require('../xint/xintmodel.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
const throwsInWords=f=>{try{f();return false;}catch(e){return e instanceof Error&&/[a-z]{3}/.test(e.message)&&!/undefined|NaN|not a function|Cannot read/.test(e.message);}};

/* ---------- files made up here ---------- */
const W=(size,fill=0xcd)=>{const b=new Uint8Array(size).fill(fill),v=new DataView(b.buffer);return {b,u32:(o,x)=>v.setUint32(o,x>>>0,true),i32:(o,x)=>v.setInt32(o,x,true),u16:(o,x)=>v.setUint16(o,x,true),f32:(o,x)=>v.setFloat32(o,x,true),
  str:(o,s,len)=>{for(let i=0;i<len;i++)b[o+i]=i<s.length?s.charCodeAt(i):i===s.length?0:0xcd;}};};
/* a shape of one level: verts [[x,y,z,nx,ny,nz,u,v]], faces [{v:[...], tex, flags, normal}], textures, points */
function makeMesh(name,o){const nv=o.verts.length,edges=[[0,0]],faces=o.faces.map(f=>({f,e:f.v.map((a,i)=>{const b=f.v[(i+1)%f.v.length];
      const back=edges.findIndex((e,k)=>k>0&&e[0]===b&&e[1]===a);if(back>0)return -back;edges.push([a,b]);return edges.length-1;})}));
  const nt=o.textures.length,pts=o.points||[],L=0x70,ov=0x30,oe=ov+nv*32,ot=oe+edges.length*16,op=ot+nt*32,tree=op+pts.length*64,faceBytes=faces.reduce((s,x)=>s+40+x.e.length*4,0),size=L+tree+64+faceBytes+16;
  const w=W(size);w.str(0,name.toLowerCase(),12);w.str(12,'MSH',4);w.u32(16,0);w.f32(32,o.radius||2);for(let i=0;i<6;i++)w.f32(40+i*4,i<3?-1:1);
  w.u32(64,pts.length);for(let i=0;i<4;i++)w.i32(68+i*4,-1);w.i32(84,L);for(let i=1;i<4;i++)w.i32(84+i*4,-1);
  w.f32(L,o.dist||1e8);w.u32(L+4,0);w.u32(L+8,nv);w.u32(L+12,ov);w.u32(L+16,edges.length);w.u32(L+20,oe);w.u32(L+24,nt);w.u32(L+28,ot);w.u32(L+32,pts.length);w.u32(L+36,op);w.u32(L+40,tree);
  o.verts.forEach((v,i)=>{for(let k=0;k<8;k++)w.f32(L+ov+i*32+k*4,v[k]);});
  edges.forEach((e,i)=>{if(!i)return;w.u32(L+oe+i*16,e[0]);w.u32(L+oe+i*16+4,e[1]);w.u32(L+oe+i*16+12,0);});
  o.textures.forEach((t,i)=>w.str(L+ot+i*32,t,32));
  pts.forEach((p,i)=>{const q=L+op+i*64;[...p.pos,1,0,0,0,1,0,0,0,1].forEach((x,k)=>w.f32(q+k*4,x));w.i32(q+48,p.id);w.i32(q+52,p.parent);});
  let q=L+tree;for(let i=0;i<10;i++)w.f32(q+i*4,0);w.i32(q+40,-1);w.i32(q+44,-1);w.u32(q+48,0);w.u32(q+52,faces.length);w.i32(q+56,o.part===undefined?-1:o.part);q+=64;
  for(const x of faces){const f=x.f;for(let k=0;k<3;k++)w.f32(q+k*4,f.normal[k]);w.f32(q+12,1);w.u32(q+16,f.flags||0);w.b[q+20]=200;w.b[q+21]=100;w.b[q+22]=50;w.b[q+23]=255;w.f32(q+24,0);w.f32(q+28,.1);w.i32(q+32,f.tex);w.u32(q+36,x.e.length);x.e.forEach((e,k)=>w.i32(q+40+k*4,e));q+=40+x.e.length*4;}
  return w.b;}
/* a box of six four-cornered faces; each face has its own four corners (its own normal and texture points) */
function box(flagsOf=()=>0){const verts=[],faces=[],D=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  D.forEach((d,fi)=>{const a=d[0]?[0,1,0]:[1,0,0],b=[d[1]*a[2]-d[2]*a[1],d[2]*a[0]-d[0]*a[2],d[0]*a[1]-d[1]*a[0]],base=verts.length;
    [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([s,t],k)=>verts.push([d[0]+a[0]*s+b[0]*t,d[1]+a[1]*s+b[1]*t,d[2]+a[2]*s+b[2]*t,d[0],d[1],d[2],(s+1)/2,(t+1)/2]));
    /* the game's faces run so that (b-a)x(c-a) points along the normal in its own left-handed axes */
    faces.push({v:[base,base+1,base+2,base+3],tex:fi<5?0:-1,flags:flagsOf(fi),normal:d});});
  return {verts,faces,textures:['PAINT'],points:[{pos:[0,0,-1],id:0,parent:-1}]};}
function makeTexture(name,w,h,kind,frames){const still=kind!==1,mips=still?[[w,h],[w>>1,h>>1],[w>>2,h>>2],[w>>3,h>>3]]:[],pix=still?mips.reduce((s,m)=>s+m[0]*m[1],0):frames*w*h,o=W(40+8192+16+pix);
  o.str(0,name,12);o.str(12,'TXR',4);o.u32(16,0);o.u16(32,w);o.u16(34,h);o.u16(38,kind);
  for(let s=0;s<16;s++)for(let c=0;c<256;c++){const k=Math.round((c&31)*(15-s)/15);o.u16(40+(s*256+c)*2,k<<10|(c>>5)<<5|0);}   /* red by the colour's low bits, dimmer by the shade; green its high bits */
  const H=40+8192;if(still){let at=H+16;mips.forEach((m,i)=>{o.u32(H+i*4,at);at+=m[0]*m[1];});for(let i=0;i<pix;i++)o.b[H+16+i]=i<w*h?(i%w+Math.floor(i/w))&255:7;}
  else{o.u32(H,frames);o.u32(H+4,67);for(let f=0;f<frames;f++)for(let i=0;i<w*h;i++)o.b[H+16+f*w*h+i]=f+1;}
  return o.b;}
function makeSprite(name){const o=W(60+8+20+2*6+4+20+4*4);o.str(0,name,12);o.str(12,'SPT',4);o.i32(32,8);o.i32(36,8);o.i32(40,4);o.i32(44,4);o.f32(48,2);o.u32(52,2);o.u32(56,2);
  const a=68,b=a+20+12+4;o.u32(60,a);o.u32(64,b);
  o.i32(a,1);o.i32(a+4,2);o.i32(a+8,2);o.i32(a+12,2);o.i32(a+16,6);o.u16(a+20,31<<10);o.u16(a+22,0);o.u16(a+26,31);o.u16(a+28,31<<5);   /* two rows of two colours, a spare word after each row */
  o.i32(b,0);o.i32(b+4,0);o.i32(b+8,2);o.i32(b+12,1);o.i32(b+16,4);o.u16(b+20,0x7fff);o.u16(b+22,0);return o.b;}
function makeTga(kind,bits,w,h,px,top,map){const B=bits/8,head=new Uint8Array(18);head[2]=kind;head[12]=w;head[14]=h;head[16]=bits;head[17]=top?0x20:0;
  let pal=[];if(map){head[1]=1;head[5]=map.length/3;head[7]=24;pal=map;}return Uint8Array.from([...head,...pal,...px]);}
/* a DLL of one section holding resources: types and names are strings (the names in quotes, as the game's are) */
function makePE(res){const types=[...new Set(res.map(r=>r.type))],strs=[],sOf=s=>{let i=strs.indexOf(s);if(i<0){strs.push(s);i=strs.length-1;}return i;};
  const dirSize=16+types.length*8+types.reduce((s,t)=>s+16+res.filter(r=>r.type===t).length*8,0)+res.length*(16+8);
  const ent=res.length*16;res.forEach(r=>{sOf(r.type);sOf('"'+r.name+'"');});const strOff=[];let so=dirSize+ent;for(const s of strs){strOff.push(so);so+=2+s.length*2;}so=(so+3)&~3;
  const dataOff=[];let d=so;for(const r of res){dataOff.push(d);d+=(r.data.length+3)&~3;}
  const HEAD=0x200,VA=0x1000,o=W(HEAD+d,0);o.b[0]=0x4d;o.b[1]=0x5a;o.u32(0x3c,0x40);o.u32(0x40,0x4550);o.u16(0x46,1);o.u16(0x54,224);const opt=0x58;o.u16(opt,0x10b);o.u32(opt+96+16,VA);o.u32(opt+96+20,d);
  const sec=opt+224;o.str(sec,'.rsrc',8);o.u32(sec+8,d);o.u32(sec+12,VA);o.u32(sec+16,d);o.u32(sec+20,HEAD);
  const R=HEAD;let p=16+types.length*8,leaf=dirSize-res.length*8-0,de=dirSize;   /* directories, then the language directories, then data entries */
  o.u16(R+12,types.length);let langDir=16+types.length*8+types.reduce((s,t)=>s+16+res.filter(r=>r.type===t).length*8,0);
  const putStr=(i)=>{const s=strs[i],q=R+strOff[i];o.u16(q,s.length);for(let k=0;k<s.length;k++)o.u16(q+2+k*2,s.charCodeAt(k));return 0x80000000|strOff[i];};
  types.forEach((t,ti)=>{o.u32(R+16+ti*8,putStr(sOf(t)));o.u32(R+20+ti*8,0x80000000|p);const mine=res.map((r,i)=>[r,i]).filter(x=>x[0].type===t);o.u16(R+p+12,mine.length);
    mine.forEach(([r,i],k)=>{o.u32(R+p+16+k*8,putStr(sOf('"'+r.name+'"')));o.u32(R+p+20+k*8,0x80000000|langDir);
      o.u16(R+langDir+14,1);o.u32(R+langDir+16,1033);o.u32(R+langDir+20,de);o.u32(R+de,VA+dataOff[i]);o.u32(R+de+4,r.data.length);o.b.set(r.data,R+dataOff[i]);langDir+=24;de+=16;});
    p+=16+mine.length*8;});
  return o.b;}

/* ---------- the readers ---------- */
const GLOW=0x80000000,B=box(fi=>fi===4?GLOW:fi===2?0x120:0),meshBytes=makeMesh('TESTBOX',B),texBytes=makeTexture('paint',16,8,0),cutBytes=makeTexture('holes',8,8,2),animBytes=makeTexture('beam',4,4,1,3),sprBytes=makeSprite('pop');
{const m=X.mesh(meshBytes),l=m.lods[0];
 check(m.name==='testbox'&&m.lods.length===1&&l.dist===1e8&&m.pointCount===1,'a shape gives its name, its levels and the distance each is drawn to');
 check(l.pos.length===72&&l.faces.length===6&&l.faces.every(f=>f.v.length===4)&&l.textures[0]==='PAINT','its vertices, faces and texture names are read');
 check(l.faces[0].v.join()==='0,1,2,3'&&l.faces[5].v.join()==='20,21,22,23','a face\'s corners come from its edges, in order');
 check(l.faces[4].glow&&!l.faces[0].glow&&l.faces[2].slot===0x20&&l.faces[0].slot===-1&&l.faces[5].tex===-1,'the flags give the self-lit faces and a base\'s panel slots; -1 is a plain-coloured face');
 check(l.points.length===1&&l.points[0].pos[2]===-1&&l.points[0].id===0,'points (engines, gun mounts) are read with their places');
 /* an edge walked backwards: two triangles sharing an edge */
 const t=X.mesh(makeMesh('TWO',{verts:[[0,0,0,0,0,1,0,0],[1,0,0,0,0,1,1,0],[1,1,0,0,0,1,1,1],[0,1,0,0,0,1,0,1]],faces:[{v:[0,1,2],tex:0,normal:[0,0,1]},{v:[0,2,3],tex:0,normal:[0,0,1]}],textures:['A']})).lods[0];
 check(t.faces[1].v.join()==='0,2,3','an edge another face already has is walked backwards');}
{const t=X.texture(texBytes),px=t.rgba(0,0),dim=t.rgba(0,15);
 check(t.w===16&&t.h===8&&t.kind===0&&t.frames.length===1&&t.mips.length===4&&t.mips[3].w===2,'a still texture gives its picture and three smaller copies');
 check(px[4*5]===Math.floor(5*255/31)&&px[4*5+3]===255&&dim[4*5]===0,'a pixel\'s colour comes from the texture\'s own shades, the brightest first');
 const c=X.texture(cutBytes).rgba();check(c[3]===0&&c[7]===255,'in a texture of kind 2, colour 0 is see-through');
 const a=X.texture(animBytes);check(a.frames.length===3&&a.delay===67&&a.frames[2][0]===3&&a.mips.length===0,'a texture of kind 1 is a run of frames with a delay');}
{const s=X.sprite(sprBytes);check(s.w===8&&s.cx===4&&s.scale===2&&s.frames.length===2&&s.frames[0].x===1&&s.frames[0].w===2,'a sprite gives its frames and where each sits');
 const f=s.frames[0].rgba;check(f[0]===255&&f[3]===255&&f[7]===0&&f[10]===255&&f[13]===255,'a sprite\'s colours are 5 bits each, 0 see-through, rows read at their own width');}
{const red=[0,0x7c],blue=[31,0],t=X.tga(makeTga(2,16,2,2,[...red,...blue,...blue,...blue],false));
 check(t.w===2&&t.rgba[8]===255&&t.rgba[0]===0&&t.rgba[2]===255,'a 16-bit Targa is read, its rows from the bottom up');
 const r=X.tga(makeTga(10,24,4,1,[0x83,10,20,30],true));check(r.rgba[12]===30&&r.rgba[13]===20&&r.rgba[14]===10,'a run-length Targa is unpacked');
 const m=X.tga(makeTga(1,8,2,1,[1,0],true,[9,8,7, 1,2,3]));check(m.mapped&&m.rgba[0]===3&&m.rgba[2]===1&&m.rgba[4]===7,'a Targa with a colour map is read through its map');}
{const lib=X.pe(makePE([{type:'XMSH',name:'TESTBOX',data:meshBytes},{type:'XTXR',name:'PAINT',data:texBytes},{type:'XTXR',name:'BEAM',data:animBytes}]));
 check(lib.list.length===3&&lib.names('xtxr').join()==='PAINT,BEAM','a DLL\'s resources are listed, the quotes round their names taken off');
 check(lib.get('xmsh','testbox').length===meshBytes.length&&X.mesh(lib.get('XMSH','TESTBOX')).name==='testbox'&&lib.get('XMSH','NONE')===null,'a resource is fetched by type and name, in any case');
 const two=X.library([lib,X.pe(makePE([{type:'XTXR',name:'PAINT',data:cutBytes}]))]);check(X.texture(two.get('XTXR','paint')).kind===2&&two.has('XMSH','TESTBOX')&&two.names('XTXR').length===2,'of several DLLs the later one wins');}
{const I=X.ini('; note\r\n[Laser]\r\nSide=XCOM\r\nWeaponClass=1\r\nEnergyCost=8 ; each shot\r\nSpeed=2500\r\n[SHIP_One]\r\nSide=XCOM\r\nHitPoints=100\r\n[R_THING]\r\nLevel=0\r\n[Launcher]\r\nSide=XCOM\r\nAmmoType=3\r\n[Easy]\r\nStartingTreasury=5\r\n'),S=X.settings(I);
 check(I.laser.energycost===8&&I.laser.side==='XCOM'&&I.ship_one.hitpoints===100,'an INI file is read, comments left out and numbers made numbers');
 check(S.beams.laser&&S.ships.one&&S.research.thing&&S.launchers.launcher&&S.difficulty.easy,'the game\'s figures are sorted into ships, weapons, research and the rest');}

/* an INI file whose sections and keys are the names every object already has: they are the file's own words and nothing
   more, and nothing is written onto the objects of the page */
{const keysWas=Object.keys,text='[__proto__]\r\npolluted=1\r\nkeys=1\r\n[constructor]\r\nkeys=1\r\nprototype=2\r\nassign=3\r\n[prototype]\r\npolluted=1\r\n[Laser]\r\n__proto__=5\r\nconstructor=6\r\ntoString=7\r\nSide=XCOM\r\nWeaponClass=1\r\nEnergyCost=8\r\n[SHIP___proto__]\r\nSide=XCOM\r\nHitPoints=9\r\n[hasOwnProperty]\r\nx=1\r\n';
 let I=null,S=null,threw='';try{I=X.ini(text);S=X.settings(I);}catch(e){threw=e.message;}
 check(!threw&&({}).polluted===undefined&&[].polluted===undefined&&Object.keys===keysWas&&typeof Object.assign==='function'&&Object.prototype.keys===undefined&&({}).x===undefined,'sections called [__proto__], [constructor] and [prototype] write nothing onto every object, nor onto Object itself'+(threw?' (threw: '+threw+')':''));
 check(I&&Object.getPrototypeOf(I)===null&&Object.keys(I).join()==='__proto__,constructor,prototype,laser,ship___proto__,hasownproperty'&&I.constructor.keys===1&&I.__proto__.polluted===1&&I.prototype.polluted===1,'they are read as sections like any other');
 check(I&&Object.getPrototypeOf(I.laser)===null&&I.laser.__proto__===5&&I.laser.constructor===6&&I.laser.tostring===7&&I.laser.side==='XCOM','and keys of those names as keys like any other');
 check(S&&S.beams.laser&&S.beams.laser.energycost===8&&S.ships.__proto__&&S.ships.__proto__.hitpoints===9&&Object.keys(S.ships).join()==='__proto__'&&S.tables.__proto__&&S.tables.constructor&&S.tables.hasownproperty,'the figures are sorted as before, such names among them');
 const plain=X.ini('[Easy]\r\nStartingTreasury=5\r\n');check(!('constructor' in plain)&&!('tostring' in plain.easy)&&plain.easy.startingtreasury===5&&JSON.stringify(plain)==='{"easy":{"startingtreasury":5}}','a section holds only what the file wrote in it');}

/* ---------- the shape made into triangles ---------- */
const area=s=>{let a=0;for(let t=0;t<s.pos.length;t+=9){const p=s.pos,ex=p[t+3]-p[t],ey=p[t+4]-p[t+1],ez=p[t+5]-p[t+2],fx=p[t+6]-p[t],fy=p[t+7]-p[t+1],fz=p[t+8]-p[t+2];a+=Math.hypot(ey*fz-ez*fy,ez*fx-ex*fz,ex*fy-ey*fx)/2;}return a;};
const outward=s=>{for(let t=0;t<s.pos.length;t+=9){const p=s.pos,ex=p[t+3]-p[t],ey=p[t+4]-p[t+1],ez=p[t+5]-p[t+2],fx=p[t+6]-p[t],fy=p[t+7]-p[t+1],fz=p[t+8]-p[t+2];
  if((ey*fz-ez*fy)*(p[t]+p[t+3]+p[t+6])+(ez*fx-ex*fz)*(p[t+1]+p[t+4]+p[t+7])+(ex*fy-ey*fx)*(p[t+2]+p[t+5]+p[t+8])<=0)return false;}return true;};
{const l=X.mesh(meshBytes).lods[0],s=XM.soup(l);
 check(s.face.length===12&&Math.abs(area(s)-24)<1e-4,'a box of six faces is twelve triangles covering the same area');
 check(outward(s),'every triangle faces outwards once z is turned round');
 {let okz=true;s.face.forEach((fi,t)=>{if(fi!==4)return;for(let k=0;k<3;k++)if(s.pos[(t*3+k)*3+2]!==-1||s.nor[(t*3+k)*3+2]!==-1)okz=false;});check(okz,'z is turned round, on places and normals alike');}
 /* a dented face: an L of six corners */
 const L=[[0,0],[2,0],[2,1],[1,1],[1,2],[0,2]],P=new Float32Array(L.flatMap(p=>[p[0],p[1],0])),tr=XM.cut(P,[0,1,2,3,4,5],[0,0,1]);
 let a=0,inside=true;for(const t of tr){const [A,Bq,C]=t.map(k=>L[k]);const ar=((Bq[0]-A[0])*(C[1]-A[1])-(Bq[1]-A[1])*(C[0]-A[0]))/2;a+=ar;const cx=(A[0]+Bq[0]+C[0])/3,cy=(A[1]+Bq[1]+C[1])/3;if(cx>1&&cy>1)inside=false;}
 check(tr.length===4&&Math.abs(a-3)<1e-9&&inside,'a dented face is cut into triangles that stay inside its outline');
 const sm=XM.smooth(s,l,42);let flat=true;for(let t=0;t<12;t++){const f=l.faces[s.face[t]].normal;for(let k=0;k<3;k++){const o=(t*3+k)*3;if(Math.abs(sm.nor[o]-f[0])+Math.abs(sm.nor[o+1]-f[1])+Math.abs(sm.nor[o+2]+f[2])>1e-5)flat=false;}}
 check(flat,'smoothing leaves a box\'s square edges hard');
 const lp=X.mesh(makeMesh('PLAIN',box())).lods[0],sp=XM.soup(lp),all=XM.smooth(sp,lp,100);let round=true;for(let i=0;i<all.nor.length;i+=3)for(let k=0;k<3;k++)if(Math.abs(Math.abs(all.nor[i+k])-1/Math.sqrt(3))>1e-4||Math.sign(all.nor[i+k])!==Math.sign(sp.pos[i+k]))round=false;
 check(round,'with a wider angle every corner of the box is rounded, however its faces were cut');
 const r=XM.refine(sm,l,42);check(r.face.length===48&&Math.abs(area(r)-24)<1e-4&&outward(r),'refining a box makes four triangles of each and moves nothing');
 const r2=XM.refine(all,lp,100),far=Math.max(...Array.from({length:r2.pos.length/3},(_,i)=>Math.hypot(r2.pos[i*3],r2.pos[i*3+1],r2.pos[i*3+2]))),mids=[];
 for(let i=0;i<r2.pos.length;i+=3)mids.push(r2.pos.slice(i,i+3).map(v=>v.toFixed(4)).join());
 check(area(r2)>24.01&&Math.abs(far-Math.sqrt(3))<1e-4,'refining a rounded shape lifts the new corners outwards and leaves the old ones where they were');
 /* no gaps: every new corner that lies on an edge is at one place for both triangles, so the count of distinct places is that of a closed surface (V = E_old + V_old = 18 + 8) */
 check(new Set(mids).size===26,'both triangles along a smooth edge get the same new corner, so no gap opens');
 const g=XM.smooth(XM.soup(X.mesh(makeMesh('GLOWBOX',box(fi=>fi===0?GLOW:0))).lods[0]),X.mesh(makeMesh('GLOWBOX',box(fi=>fi===0?GLOW:0))).lods[0],100);
 check(Math.abs(g.nor[0]-1)<1e-5,'a self-lit face is not smoothed into the hull round it');}
{const img=new Uint8Array(2*2*4).fill(255);img.set([255,0,0,255],0);const u=XM.up2(img,2,2);check(u.length===64&&u[0]===255&&u[1]===0,'a picture is doubled');
 const flat=new Uint8Array(4*4*4).fill(90),so=XM.soften(XM.up2(flat,4,4),8,8);check(so.every(v=>v===90),'a plain colour stays as it is through enlarging and blurring');
 const h=new Uint8Array(16);h.set([10,20,30,255],0);XM.bleed(h,2,2);check(h[4]===10&&h[7]===0,'see-through pixels take the colour beside them and stay see-through');}

/* ---------- Three.js ---------- */
{const lib=X.pe(makePE([{type:'XMSH',name:'TESTBOX',data:meshBytes},{type:'XTXR',name:'PAINT',data:makeTexture('paint',16,16,0)}])),M=XM.create(THREE,lib,{});
 const c=M.model('testbox',{look:'classic'}),r=M.model('TESTBOX',{look:'rabblings'});
 const meshes=g=>{const out=[];g.traverse(m=>{if(m.isMesh)out.push(m);});return out;};
 check(M.names().join()==='TESTBOX'&&M.model('nothing')===null,'the shapes of the player\'s files are listed; one that is not there gives nothing');
 check(c.info.triangles===12&&c.info.faces===6&&c.info.glow===1&&!c.info.refined,'Classic draws the shape as it is held');
 const cm=meshes(c.group),lit=cm.find(m=>m.userData.xint.glow),hull=cm.find(m=>m.userData.xint.tex&&!m.userData.xint.glow),plain=cm.find(m=>!m.userData.xint.tex);
 check(lit.material.isMeshBasicMaterial&&hull.material.isMeshLambertMaterial&&hull.material.map.magFilter===THREE.NearestFilter&&hull.material.map.image.width===16,'Classic lights the hull per vertex, leaves the pictures unsmoothed and draws the self-lit faces at full brightness');
 check(plain&&Math.abs(plain.material.color.r-200/255)<1e-6,'a face without a texture takes its own colour');
 const rm=meshes(r.group),rh=rm.find(m=>m.userData.xint&&m.userData.xint.tex&&!m.userData.xint.glow);
 check(r.info.triangles===48&&r.info.refined&&rh.material.isMeshPhongMaterial&&rh.material.map.image.width===64&&rh.material.map.magFilter===THREE.LinearFilter,'Rabblings refines the hull, lights it per pixel and enlarges its pictures four times');
 check(rm.filter(m=>m.userData.xintHalo).length===1&&meshes(c.group).every(m=>!m.userData.xintHalo),'Rabblings puts a soft light over the self-lit faces; Classic has none');
 check(r.group.userData.xint.points[0].pos[2]===1,'the shape\'s points come out in our axes');
 M.low=true;const low=M.model('TESTBOX',{look:'rabblings'});check(!low.info.refined&&meshes(low.group).find(m=>m.userData.xint&&m.userData.xint.tex&&!m.userData.xint.glow).material.isMeshLambertMaterial,'on Low the hull is not refined and is lit the cheaper way');
 const part=X.mesh(makeMesh('TURRET',Object.assign(box(),{part:3}))),lib2={get:(t,k)=>t==='XMSH'?makeMesh('TURRET',Object.assign(box(),{part:3})):null,names:()=>['TURRET'],has:()=>true};
 const tg=XM.create(THREE,lib2,{}).model('TURRET').group;check(part.lods[0].faces[0].part===3&&tg.children.length===1&&tg.children[0].userData.part===3,'the faces of a moving part are kept together under its number');}

/* ---------- damaged files ---------- */
{const kinds=[['shape',meshBytes,X.mesh],['texture',texBytes,b=>X.texture(b).rgba()],['frames',animBytes,b=>X.texture(b).rgba(2)],['sprite',sprBytes,X.sprite],['Targa',makeTga(10,24,4,1,[0x83,10,20,30],true),X.tga],
   ['DLL',makePE([{type:'XMSH',name:'TESTBOX',data:meshBytes}]),b=>{const p=X.pe(b);for(const e of p.list)p.get(e.type,e.name);}]];
 let seed=12345;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/4294967296;const t0=Date.now();
 for(const [what,good,read] of kinds){
   check(throwsInWords(()=>read(new Uint8Array(0))),'an empty '+what+' is refused in words');
   let ok=true;for(let cutAt=1;cutAt<Math.min(good.length,700);cutAt++){try{read(good.subarray(0,cutAt));}catch(e){if(!throwsInWords(()=>{throw e;}))ok=false;}}
   check(ok,'a '+what+' cut short anywhere in its head is refused in words or read as far as it goes');
   ok=true;const v=new DataView(good.buffer,good.byteOffset,good.byteLength);
   for(let o=0;o+4<=Math.min(good.length,what==='DLL'?0x400:400);o+=2){const c=good.slice();new DataView(c.buffer).setUint32(o,0xffffffff,true);try{read(c);}catch(e){if(!throwsInWords(()=>{throw e;}))ok=false;}
     const c2=good.slice();new DataView(c2.buffer).setUint32(o,0x7fffffff,true);try{read(c2);}catch(e){if(!throwsInWords(()=>{throw e;}))ok=false;}}
   check(ok,'a '+what+' with any count or offset set to its largest value is refused in words');
   ok=true;for(let i=0;i<300;i++){const c=good.slice();for(let k=0;k<6;k++)c[Math.floor(rnd()*Math.min(c.length,2000))]=Math.floor(rnd()*256);try{read(c);}catch(e){if(!throwsInWords(()=>{throw e;}))ok=false;}}
   check(ok,'300 copies of a '+what+' with bytes changed at random never fail any other way');}
 check(Date.now()-t0<20000,'all of that in good time ('+(Date.now()-t0)+' ms)');
 /* a tree that points back at itself must not run for ever */
 const loop=meshBytes.slice(),dv=new DataView(loop.buffer),L=0x70,tree=dv.getUint32(L+40,true);dv.setInt32(L+tree+40,tree,true);dv.setUint32(L+tree+52,0,true);
 check(throwsInWords(()=>X.mesh(loop)),'a shape whose tree leads back into itself is refused');}

/* ---------- the player's own copy ---------- */
const dir=process.env.XINT_DIR||process.argv[2];
if(!dir){console.log('(XINT_DIR is not set: the trials on the player\'s own copy are skipped)');}
else{const res=path.join(dir,'Resources'),open=f=>X.pe(fs.readFileSync(path.join(res,f))),o1=open('xobjects1.dll'),o2=open('xobjects2.dll'),lib=X.library([o1,o2]);
  const shapes=lib.names('XMSH'),pics=lib.names('XTXR'),sprites=lib.names('XSPT');
  check(shapes.length===297&&pics.length===799&&sprites.length===10,'the two object DLLs hold 297 shapes, 799 textures and 10 sprites ('+shapes.length+', '+pics.length+', '+sprites.length+')');
  let faces=0,levels=0,empty=0,missing=new Set(),glow=0,ok=true,four=0;
  for(const s of shapes){try{const m=X.mesh(lib.get('XMSH',s));if(m.name.toUpperCase()!==s)ok=false;levels+=m.lods.length;if(m.lods.length===4)four++;if(!m.lods[0].faces.length)empty++;
      for(let i=1;i<m.lods.length;i++)if(m.lods[i].dist<=m.lods[i-1].dist)ok=false;
      for(const l of m.lods){faces+=l.faces.length;for(const t of l.textures)if(!lib.has('XTXR',t))missing.add(t);for(const f of l.faces)if(f.glow)glow++;
        const sp=XM.soup(l);if(sp.pos.some(v=>!isFinite(v)))ok=false;}}catch(e){ok=false;console.log('     '+s+': '+e.message);}}
  check(ok,'every shape reads, is named as its resource is, and its levels of detail run from near to far');
  check(missing.size===0,'every texture a shape names is there'+(missing.size?' (missing '+[...missing].slice(0,5).join(' ')+')':''));
  check(empty===4&&four===79&&levels===554,'four shapes are empty in the files themselves; '+four+' have all four levels of detail');
  console.log('     '+shapes.length+' shapes, '+levels+' levels, '+faces+' faces, '+glow+' self-lit');
  ok=true;const kinds=[0,0,0];for(const p of pics){try{const t=X.texture(lib.get('XTXR',p));kinds[t.kind]++;if(t.rgba().length!==t.w*t.h*4)ok=false;if(t.kind!==1&&t.mips.length!==4)ok=false;}catch(e){ok=false;console.log('     '+p+': '+e.message);}}
  check(ok&&kinds[1]===11&&kinds[2]===5,'every texture reads: '+kinds[0]+' stills with three smaller copies, '+kinds[1]+' runs of frames, '+kinds[2]+' with a see-through colour');
  ok=true;for(const s of sprites){try{const sp=X.sprite(lib.get('XSPT',s));if(!sp.frames.length)ok=false;}catch(e){ok=false;}}check(ok,'every sprite reads');
  let tg=0;ok=true;for(const f of ['CockpitA.dll','CockpitB.dll','CockpitC.dll','CockpitMisc.dll','SpritesDLL.dll','WrappersDLL.dll']){const p=open(f);for(const e of p.list){if(e.type!=='TARG')continue;try{const t=X.tga(p.get('TARG',e.name));tg++;if(!t.w)ok=false;}catch(er){ok=false;}}}
  check(ok&&tg===3244,'every picture of the cockpit, sprite and screen DLLs is a Targa this reader reads ('+tg+')');
  const S=X.settings(fs.readFileSync(path.join(dir,'GameSettings.ini'),'latin1'));
  check(Object.keys(S.ships).length===21&&Object.keys(S.research).length===71&&Object.keys(S.beams).length===9&&Object.keys(S.missiles).length===10&&Object.keys(S.launchers).length===10,'the game\'s figures give 21 ships, 71 research subjects, 9 beam weapons, 10 launchers and 10 missiles');
  check(S.ships.inttype1.maxspeed>0&&S.ships.inttype1.hitpoints>0&&S.beams.lasercannon.damage>0,'a craft has its speed and strength, a weapon its damage');
  /* the program names its shapes: the craft the figures describe are all among the shapes */
  const exe=fs.readFileSync(path.join(dir,'Interceptor.exe'),'latin1').toUpperCase(),named=shapes.filter(s=>exe.includes(s+'\0'));
  check(named.length>=240&&['INTTYPEA','FIRESTAR6','AVENGER16','ALIENSH3','ALIENB4','ALIENC7','XBASE7','AL-BASE01'].every(s=>named.includes(s)),'the program itself names '+named.length+' of the shapes, the player\'s three craft and the alien ships among them');
  const M=XM.create(THREE,lib,{});for(const s of ['AVENGER16','ALIENSH3']){const c=M.model(s,{look:'classic'}),r=M.model(s,{look:'rabblings'});
    check(c.info.lods===4&&r.info.triangles===c.info.triangles*4&&c.info.glow>0,s+' is built in both looks ('+c.info.triangles+' and '+r.info.triangles+' triangles)');}
  M.dispose();}
console.log('xint: '+(bad?bad+' of '+n+' failed':'all '+n+' passed'));process.exit(bad?1:0);
