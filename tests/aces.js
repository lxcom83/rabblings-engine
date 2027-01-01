/* Aces Over Europe: the readers against the player's own files, and the parts that need none.
     node tests/aces.js <the game's folder, holding SIM1.DYN, SIM2.DYN, COMMON1.DYN, SHELL1.DYN>
   Without the folder only the parts that need no game files are tried. Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),D=require('../dynamix/files.js'),R=require('../aces/aoefiles.js'),M=require('../aces/aoemodel.js'),G=require('../flight/ground.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
/* ---- the packing, on streams made here ---- */
{const r=D.rle(new Uint8Array([0x83,7,2,1,2,0x82,9]),7);check(same([...r],[7,7,7,1,2,9,9])&&r.used===7,'run-length: runs and plain bytes');}
{ /* an LZW writer of our own, by the rules the reader documents: 9 to 12 bits, low bit first, 256 starts afresh and the block of eight codes is padded out */
 const pack=(src,resetAt)=>{const out=[];let acc=0,nb=0,cnt=0,w=9;const put=c=>{acc|=c<<nb;nb+=w;cnt+=w;while(nb>=8){out.push(acc&255);acc>>>=8;nb-=8;}};
   let dict=new Map(),next=257,cur=-1,first=true;
   const emit=c=>{put(c);if(!first){if(next<4096){next++;if(next===(1<<w)&&w<12){w++;cnt=0;}}}first=false;};
   for(let i=0;i<src.length;i++){const b=src[i];
     if(resetAt&&i===resetAt){emit(cur);cur=-1;put(256);const blk=w*8,r=cnt%blk;if(r){let pad=blk-r;while(pad>0){const k=Math.min(pad,8);const sw=w;w=k;put(0);w=sw;pad-=k;}}w=9;cnt=0;next=257;dict=new Map();first=true;}
     if(cur<0){cur=b;continue;}const k=cur*256+b;if(dict.has(k)){cur=dict.get(k);continue;}
     emit(cur);if(next+(first?0:0)<=4096&&dict.size+257<4096)dict.set(k,257+dict.size);cur=b;}
   if(cur>=0)emit(cur);if(nb)out.push(acc&255);return new Uint8Array(out);};
 const src=new Uint8Array(6000);for(let i=0;i<src.length;i++)src[i]=(i*7+(i>>4)*3+((i%97)<40?i%5:i%11))&63;
 const a=D.lzw(pack(src,0),src.length);check(same([...a],[...src]),'LZW: what our own writer packs comes back the same, through the wider codes');
 const b=D.lzw(pack(src,2500),src.length);check(same([...b],[...src]),'LZW: a fresh start in the middle, the block of eight codes skipped');}
{const out=D.lzh(new Uint8Array(64),40);check(out.length===40,'LZHUF gives the length asked for');}
{const c=D.chunks(new Uint8Array([65,66,67,58,12,0,0,128, 88,89,90,58,4,0,0,0,1,2,3,4]));check(c.length===2&&c[0].group&&c[1].path==='ABC/XYZ'&&c[1].data.length===4,'chunks: a group and the chunk inside it');}
{const p=D.packed(new Uint8Array([1,4,0,0,0,0x84,5]));check(same([...p],[5,5,5,5]),'a packed chunk: kind, length, stream');}
/* ---- pictures, on streams made here ---- */
{ /* a 2 by 2 quadtree picture: not split, four blocks of one pixel each */
 const r=R.vqt(new Uint8Array([0x10,0x32,0x54,0x76,0x08]),2,2);check(same([...r.px],[0x21,0x43,0x65,0x87])&&r.used===5,'quadtree: four single pixels after the split bits');
 /* 4 by 4, one colour in each quarter: split bits 0, then for each 2 by 2 block a count of one colour (2 bits of 0) and the colour */
 const bits=[];const put=(v,k)=>{for(let i=0;i<k;i++)bits.push((v>>i)&1);};put(0,4);for(const c of [9,8,7,6]){put(0,2);put(c,8);}const by=new Uint8Array(Math.ceil(bits.length/8));bits.forEach((b,i)=>by[i>>3]|=b<<(i&7));
 const q=R.vqt(by,4,4);check(same([...q.px],[9,9,8,8,9,9,8,8,7,7,6,6,7,7,6,6]),'quadtree: a block of one colour for each quarter');}
{const s=R.scn(new Uint8Array([0x41,0x82,5,0xc3,0x12,0x30,0x05,0x83,7,0x40]),8,2);check(s.ended&&same([...s.px.subarray(0,6)],[5,5,1,2,3,255])&&same([...s.px.subarray(8,11)],[7,7,7]),'rows of runs: a run, plain colours, the next row stepping back, the end');}
/* ---- damaged files: the readers stop and say so, at once ---- */
{ /* nine-bit codes packed low bit first, as the LZW reader takes them */
 const codes9=cs=>{const out=new Uint8Array(Math.ceil(cs.length*9/8));cs.forEach((c,i)=>{for(let k=0;k<9;k++)if((c>>k)&1)out[(i*9+k)>>3]|=1<<((i*9+k)&7);});return out;};
 /* a stream whose table leads back into itself: code 258 is made to follow from 300 before 300 exists, then 300 is
    made to follow from 258, and 258 is asked for. A reader that walks the chain to its end never comes back. */
 const lits=Array.from({length:40},(_,i)=>70+i),loop=codes9([65,300,66,...lits,258,67,258,65,65]);
 let said='';const t0=Date.now();try{D.lzw(loop,4096);}catch(e){said=e.message;}
 check(/damaged/.test(said)&&Date.now()-t0<500,'LZW: a damaged stream whose codes lead round in a ring is stopped at once, in plain words ('+said+')');
 said='';try{D.packed(new Uint8Array([2,0,16,0,0,...loop]));}catch(e){said=e.message;}check(/damaged/.test(said),'and so through a packed chunk');
 /* a length no file of these games comes near */
 for(const len of [[0,0,0,0x80],[255,255,255,255],[1,0,0,4]]){said='';const t1=Date.now();try{D.packed(new Uint8Array([1,...len,0x84,5]));}catch(e){said=e.message;}
   check(/damaged: a packed part says it unpacks to \d+ MB/.test(said)&&Date.now()-t1<200,'a packed part that says it unpacks to '+Math.round(((len[0]|len[1]<<8|len[2]<<16|len[3]<<24)>>>0)/1048576)+' MB is refused before room is made for it ('+said+')');}
 check(D.packed(new Uint8Array([1,0,0,16,0,0x84,5])).length===1<<20,'a megabyte is still unpacked');
 /* picture files: a list of sizes (INF) and the pictures; the sizes are believed only within reason */
 const u16=v=>[v&255,(v>>8)&255],ch=(t,d)=>[...t].map(c=>c.charCodeAt(0)).concat([58],u16(d.length),[0,0],d),grp=(t,d)=>[...t].map(c=>c.charCodeAt(0)).concat([58],u16(d.length),[0,128],d);
 const bmp=(sizes,n)=>new Uint8Array(grp('BMP',[...ch('INF',[...u16(n==null?sizes.length:n),...sizes.flatMap(s=>u16(s[0])),...sizes.flatMap(s=>u16(s[1]))]),...ch('SCN',[0x82,5,0x40])]));
 const good=R.pictures(bmp([[4,2],[8,8]]));check(good.length===2&&good[0].w===4&&good[1].px.length===64,'a small picture file made here is read: two pictures');
 const refuse=(bytes,re,what)=>{let m='';const t1=Date.now(),m0=process.memoryUsage().rss;try{R.pictures(bytes);}catch(e){m=e.message;}check(re.test(m)&&Date.now()-t1<300&&process.memoryUsage().rss-m0<64e6,what+' ('+(m||'it was read')+')');};
 refuse(bmp([[65535,65535]]),/damaged: it says a picture is 65535 by 65535/,'a picture said to be 65,535 by 65,535 is refused, with no room made for it');
 refuse(bmp([[320,200],[4000,10]]),/a picture is 4000 by 10/,'one too wide among good ones');
 refuse(bmp([[320,200]],65535),/it says it holds 65535 pictures/,'65,535 pictures in one file');
 refuse(bmp([[320,200]],500),/list of pictures is cut short/,'more pictures than the list has sizes for');
 refuse(bmp(Array.from({length:2000},()=>[2048,2048])),/million pixels/,'two thousand pictures of the largest size: too many pixels in all');
 refuse(new Uint8Array(grp('BMP',[...ch('INF',[1]),...ch('SCN',[0x40])])),/cut short/,'a list of one byte');}
/* ---- a shape table and a world made here ---- */
{const u16=v=>[v&255,(v>>8)&255],i16=u16,ch=(t,d)=>[...t].map(c=>c.charCodeAt(0)).concat([58],u16(d.length),[0,0],d);
 /* one shape 'box': one level, one node, four points and a normal, one square face seen from above */
 const pts=[[0,0,2048],[-10,-10,0],[10,-10,0],[10,10,0],[-10,10,0]].flatMap(p=>p.flatMap(i16));
 const S=8;let d=[...u16(S),0,0,0,0,0,0];
 d=d.concat([64,6,0,0],u16(0),u16(0),u16(1),u16(34),u16(15),[...[-10,-10,0,10,10,0].flatMap(i16)]);   /* header to 34 */
 d=d.concat(u16(255),u16(1),u16(40));   /* the level at 34 */
 d=d.concat([255,0,255,5],u16(54),u16(1),u16(84),[0,0,0,0]);   /* the node at 40 */
 d=d.concat(pts);   /* points at 54, 30 bytes, to 84 */
 d=d.concat(u16(0),u16(1),u16(92),u16(0));   /* face block at 84 */
 d=d.concat([0xa1,0x38,0x38,8,8,0],u16(100));   /* the face at 92 */
 d=d.concat([1,2,3,4,255]);
 const map=[...u16(1),...u16(1),...u16(0),...u16(4),98,111,120,0];
 const tbl=new Uint8Array([...ch('MAP',map),...ch('GID',[0,0,0,0]),...ch('DAT',d)]);
 const T=R.table(tbl),sh=T.shape('box');check(T.count===1&&sh&&sh.levels.length===1&&sh.levels[0].nodes[0].faces.length===1,'a shape table made here: one shape, one face');
 const F=sh.levels[0].nodes[0].faces[0];check(F.cull&&F.shaded&&F.colour===0x38&&same(F.v,[1,2,3,4])&&F.normal&&F.normal[2]===1,'the face: its colour, its corners, its normal');
 check(Math.abs(sh.unit-0.03048)<1e-9,'a shape unit is a tenth of a foot');
 const pal=new Uint8Array(1024);for(let i=0;i<256;i++){pal[i*4]=pal[i*4+1]=pal[i*4+2]=i;pal[i*4+3]=255;}
 const g=M.build(THREE,sh,{pal});let tris=0;g.traverse(o=>{if(o.isMesh)tris+=o.geometry.getAttribute('position').count/3;});check(tris===2,'the model: a square is two triangles');
 const m=g.children[0],pos=m.geometry.getAttribute('position'),nor=m.geometry.getAttribute('normal');check(Math.abs(nor.getY(0)-1)<1e-6&&Math.abs(Math.abs(pos.getX(1))-0.3048)<1e-6,'the model: z up becomes y up, in metres');
 /* a world: that shape (flat here: flag 64 cleared in a copy) set at 1000 m east, and the ground drawn from it */
 const d2=d.slice();d2[S]=0;const tbl2=new Uint8Array([...ch('MAP',map),...ch('GID',[0,0,0,0]),...ch('DAT',d2)]);
 const i32=v=>[v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255];const ob=[...u16(0x4000),...u16(0),...i32(Math.round(1000/0.03048)),...i32(0),...i32(0),0,0,0,0,0,0,0,0,0,0];
 const wd=new Uint8Array([...'WD2:'].map(c=>c.charCodeAt(0)).concat(u16(ob.length+8),[0,128],ch('OB0',ob)));
 const W=R.world(wd);check(W.objects.length===1&&Math.abs(W.objects[0].x-1000)<.02,'a world made here: one object, a kilometre east');
 const gr=R.ground(W,R.table(tbl2),[],{cell:1,chunk:4,size:16,bounds:[998,-2,1002,2],land:3});
 const px=gr.pixels('0_0');check(px[8*16+8]===0x38&&px[0]===3,'the ground: the shape\'s colour where it lies, land elsewhere');
 const built=G.build(THREE,gr);check(built.group.children.length===1&&built.heightAt(1,-1)===0,'the ground goes into RabFlyGround as it is: flat, one picture');
 /* the shared ground in pieces on atlas pages (flight/land.js): pictures of 4 by 4, two to a page side, so a map of 6 by 3 pictures takes 3 pages across and 2 down */
 {const LAND=require('../flight/land.js'),keys=[],col=k=>{const [x,y]=k.split('_').map(Number);return [x*40,y*80,7];};for(let y=0;y<3;y++)for(let x=0;x<6;x++)keys.push(x+'_'+y);
  const pic=k=>{const c=col(k),rgba=new Uint8Array(64);for(let i=0;i<16;i++){rgba.set(c,i*4);rgba[i*4+3]=(i&1)?0:255;}return {w:4,h:4,rgba};};
  const slot=k=>{const [x,y]=k.split('_').map(Number),bx=x>>1,by=y>>1,rows=Math.min(2,3-by*2);return [by*3+bx,x&1,rows-1-(y&1)];};
  const o={n:12,nd:6,cell:10,chunk:2,height:()=>0,square:(x,y)=>({key:(x>>1)+'_'+(y>>1),uv:[[(x&1)/2,1-(y&1)/2],[(x&1)/2+.5,1-(y&1)/2],[(x&1)/2+.5,.5-(y&1)/2],[(x&1)/2,.5-(y&1)/2]]}),keys,picture:pic,slot,pad:0,unlit:true,skirt:0,alpha:true};
  const L=LAND.build(THREE,o);L.update({position:new THREE.Vector3(60,100,-30)},1e6,1e9);let ok=true;
  for(const k of keys){const s=L.atlas.slot.get(k),A=L.pages[s[4]],q=(Math.floor((s[1]+s[3]*.6)*A.height)*A.width+Math.floor((s[0]+s[2]*.1)*A.width))*4;if(A.mips[0].data[q]!==col(k)[0]||A.mips[0].data[q+1]!==col(k)[1])ok=false;}
  const st=L.stats(),one=LAND.build(THREE,Object.assign({},o,{slot:null,unlit:false}));
  check(L.pages.length===6&&ok&&L.material.isMeshBasicMaterial&&st.draws===st.pieces&&st.pieces===18&&L.pages[0].mips[0].data[3]===255&&L.pages[0].mips[0].data[7]===0&&!one.pages[0].pages&&one.material.isMeshLambertMaterial&&one.atlas.mips[0].data[3]===255,
   'shared ground on pages: 18 pictures on 6 pages, each where it was put, unlit, its alpha kept when asked, one draw a piece; without pages one lit atlas as before');
  L.setMaterial((P,i)=>new THREE.MeshBasicMaterial({map:P.texture,name:'p'+i}));check(L.chunks.every(c=>!c.mesh||c.mesh.material.name==='p'+c.mesh.userData.pages[0]),'a material for each page, by a function');}
 /* the Rabblings look of a shape: lit per pixel, and back */
 {const Lk=require('../aces/aoelook.js');M.shine(THREE,g,true);const ph=g.children[0].material;M.shine(THREE,g,false);
  check(Lk.OPTS.length===4&&ph.isMeshPhongMaterial&&ph.vertexColors&&g.children[0].material.isMeshLambertMaterial&&g.children[0].userData.look.phong===ph,'the Rabblings look: four settings; a shape lit per pixel with its own colours, and back to Classic');}}
/* ---- missions without the game's files: a little map of our own, each kind flown and won by a script ---- */
const Mi=require('../aces/aoemission.js'),MF=require('./acesmission_fly.js'),FMi=require('../flight/mission.js');
{const d=MF.flat();check(Mi.KINDS.length===6&&Mi.wants('strike')&&Mi.wants('hist')&&!Mi.wants('dog1'),'missions offered: historical, sweep, scramble, intercept, escort, strike');
 check(R.date(16230).text==='8 June 1944'&&R.dayOf(1944,6,8)===16230&&R.date(1).text==='1 January 1900','days count from 31 December 1899: 16230 is 8 June 1944');
 {const e={p:{pos:new THREE.Vector3(0,0,0),quat:new THREE.Quaternion()}};check(Math.abs(FMi.bearing(e,100,0)-90)<1e-6&&Math.abs(FMi.bearing(e,0,-100))<1e-6&&FMi.turnWords(-40)==='left 40°'&&FMi.km(3210)==='3.2 km','where a point lies from a plane: right, ahead, and the words');}
 const pg=Mi.plan(d,{kind:'strike',side:'german',myId:'FW_190A',target:1,rnd:()=>.5}),pa=Mi.plan(d,{kind:'strike',side:'allied',myId:'SPIT_IX',target:1,rnd:()=>.5});
 check(pg&&pa&&pg.base.name==='Nordfeld Airdrome'&&pg.target.name==='South Rail Yard'&&pa.target.name==='Nord Rail Yard','a strike is planned from one of our airfields on a place of the kind asked for that the enemy holds');
 for(const kind of Mi.KINDS.map(k=>k.id).filter(k=>k!=='hist'))for(const [myId,side] of [['FW_190A','german'],['SPIT_IX','allied']]){const M=MF.fly(d,{kind,side,myId,limit:1500});
   check(M&&M.result&&M.result.success&&M.brief.length>=2,'a '+kind+' mission ('+side+', our own little map) starts and a script wins it: '+(M&&M.result?M.result.lines[0]+' '+JSON.stringify(M.result.numbers):'no mission'));}
 {const M=MF.fly(d,{kind:'strike',side:'allied',myId:'SPIT_IX',limit:.05});check(M&&!M.result.success&&M.bombsFull===4&&M.targets===6&&M.ours.length===2&&M.ours.every(e=>e.lead&&e.side==='allied'),'a strike left at once is no success; four bombs, six targets, two wingmen on the leader');}
 {const M=MF.fly(d,{kind:'escort',side:'allied',myId:'P51',limit:.05});check(M&&M.bombers.length===3&&M.bombers.every(e=>e.passive&&e.gunner&&e.side==='allied'),'an escort has three bombers of ours, with gunners');}}
const dir=process.argv[2];
if(!dir||!fs.existsSync(path.join(dir,'SIM1.DYN')))console.log('(no game folder given: the readers were not tried on the game\'s files)');
else{const A={};for(const f of ['COMMON1','SIM1','SIM2','SHELL1','INTRO1'])if(fs.existsSync(path.join(dir,f+'.DYN')))A[f]=R.dyn(fs.readFileSync(path.join(dir,f+'.DYN')));
 const all=R.layers([A.INTRO1,A.SHELL1,A.COMMON1,A.SIM2,A.SIM1]);
 check(A.SIM1.names().length===500&&A.SIM2.names().length===193&&A.COMMON1.names().length===98&&A.SHELL1.names().length===339,'the archives list 500, 193, 98 and 339 files');
 /* every packed chunk unpacks to the length it says, using all of its bytes */
 {let tot=0,off=0;for(const f in A)for(const nm of A[f].names()){if(!/\.(bmp|scr|cmp)$/.test(nm))continue;for(const c of D.chunks(A[f].get(nm))){if(c.group||!/^(BIN|VGA|AMG)$/.test(c.tag)||c.data[0]>2||c.data.length<6)continue;const want=D.U32(c.data,1),u=D.unpack(c.data[0],c.data.subarray(5),want);tot++;if(u.got!==want||Math.abs(u.used-(c.data.length-5))>(c.data[0]===2?24:0))off++;}}
  check(tot>200&&off===0,'every packed picture chunk unpacks to its own length ('+tot+' chunks, '+off+' off)');}
 const pal=R.palette(all.get('aces.pal'));check(pal[0]===0&&pal[15*4]>220&&pal[0x80*4+2]>120&&pal[0x80*4]<20,'the flight palette: black, a white, the sea\'s blue');
 const scr=R.screen(all.get('mainmenu.scr'));check(scr.px.length===64000&&new Set(scr.px).size>60,'the main menu screen is 320 by 200 in many colours');
 /* pictures: every one reads; quadtree pictures end exactly where the next begins; rows-of-runs pictures end on their end mark */
 {let pics=0,files=0,q=0,qbad=0,s=0,sbad=0;for(const nm of all.names()){if(!/\.bmp$/.test(nm))continue;files++;const b=all.get(nm),P=R.pictures(b);pics+=P.length;
   const cs=D.chunks(b),off=cs.find(c=>c.path==='BMP/OFF'),vq=cs.find(c=>c.path==='BMP/VQT'),inf=cs.find(c=>c.path==='BMP/INF').data,cnt=D.U16(inf,0);
   if(vq){const has=off&&off.data.length>=cnt*4;let sum=0;P.forEach((p,i)=>{q++;sum+=p.used;if(has){const e=i+1<cnt?D.U32(off.data,i*4+4):vq.data.length;if(p.used!==e-D.U32(off.data,i*4))qbad++;}});if(!has&&sum!==vq.data.length)qbad++;}
   if(P[0]&&P[0].kind==='scn')for(const p of P){s++;if(!p.ended)sbad++;}}
  check(files>200&&pics>1500,'every picture file reads ('+files+' files, '+pics+' pictures)');check(q>500&&qbad===0,'quadtree pictures use exactly their own bytes ('+q+', '+qbad+' off)');check(s>250&&sbad<=1,'rows-of-runs pictures reach their end mark ('+s+', '+sbad+' short)');}
 /* shapes */
 const spit=R.table(all.get('spit_ix.tbl')).shape(0);check(spit.name==='spit_ix'&&spit.levels.length===4&&spit.levels[3].nodes.length===23,'the Spitfire IX: four detail levels, 23 nodes at the finest');
 {const ac=R.aircraft(all.get('pltext0.dat'));check(ac.length===21&&ac[10].id==='SPIT_IX'&&ac[10].top===416&&ac[10].climb===3950&&ac[6].top===540,'the game\'s own aircraft table: 21 aircraft, the Spitfire IX 416 mph, the Me 262 540');
  /* the wingspans of the shapes against the game's own table: a unit is a tenth of a foot */
  let worst=0;for(const a of ac){const t=all.get(a.id.toLowerCase()+'.tbl');if(!t||!a.span)continue;const sh=R.table(t).shape(0),span=(sh.max[0]-sh.min[0])*sh.unit/R.FOOT;worst=Math.max(worst,Math.abs(span/a.span-1));}
  check(worst<.13,'each aircraft\'s shape is as wide as the game\'s own table says, within 13 in 100 (worst '+(worst*100).toFixed(1)+')');}
 {let shapes=0,faces=0,badN=0,solo=0;for(const nm of all.names()){if(!/\.tbl$/.test(nm))continue;const T=R.table(all.get(nm));for(let i=0;i<T.count;i++){const sh=T.shape(i);shapes++;for(const L of sh.levels)for(const N of L.nodes)for(const F of N.faces){faces++;if(F.cull&&!F.normal)badN++;if(F.v.length<2)solo++;}}}
  check(shapes>200&&faces>10000,'every shape in every table reads ('+shapes+' shapes, '+faces+' faces)');check(badN<=4,'faces seen from one side have a normal 2048 long (all but '+badN+')');}
 {const pal2=pal,sh=R.shades(all.get('shades.dat'));const g=M.build(THREE,spit,{pal:pal2,shades:sh});let v=0;const box=new THREE.Box3().setFromObject(g);g.traverse(o=>{if(o.isMesh)v+=o.geometry.getAttribute('position').count;});
  check(v>600&&Math.abs((box.max.x-box.min.x)-10.4)<.6&&box.max.z-box.min.z>8.5&&box.max.z-box.min.z<10.5,'the Spitfire as a model: about 10.4 m across and 9.5 m long ('+(box.max.x-box.min.x).toFixed(1)+' by '+(box.max.z-box.min.z).toFixed(1)+')');
  check(g.userData.props.length===1,'the Spitfire has one propeller to turn ('+v+' corners in the model)');
  for(const [nm,want] of [['fw_190a',1],['p38_j',2],['mos_vi',2],['me_262',0]])check(M.build(THREE,R.table(all.get(nm+'.tbl')).shape(0),{pal:pal2}).userData.props.length===want,nm+' has '+want+' to turn');
  const b17=M.build(THREE,R.table(all.get('b17_g.tbl')).shape(0),{pal:pal2,shades:sh});check(b17.userData.props.length===4,'the B-17 has four');}
 /* the world */
 const tab=R.table(A.SIM1.get('aw1.tbl')),tpl=R.templates(all.get('aw1.mbl')),W=R.world(all.get('aw1.wd3'));
 check(tab.count===82&&tpl.length===18&&tpl[0].name==='airbase1'&&tpl[17].name==='bridge3','the world\'s 82 shapes and 18 templates, airbase1 to bridge3');
 check(W.objects.length===163&&W.places.length===720,'the world: 163 single objects and 720 places');
 {const find=nm=>W.objects.find(o=>tab.names[o.shape]===nm),lon=find('london'),par=find('paris'),eif=find('eiffel');
  check(lon&&par&&par.x>lon.x&&par.y<lon.y,'Paris lies south-east of London');check(Math.hypot(par.x-eif.x,par.y-eif.y)<600,'the Eiffel tower stands in Paris');
  const gr=R.ground(W,tab,tpl,{cell:2000,chunk:8,size:64});const at=(x,y)=>{const sx=Math.floor((x-gr.origin[0])/gr.cell),sy=Math.floor((y-gr.origin[1])/gr.cell),sq=gr.square(sx,sy),px=gr.pixels(sq.key);const u=(sq.uv[0][0]+sq.uv[2][0])/2,v=(sq.uv[0][1]+sq.uv[2][1])/2;return px[Math.min(63,Math.floor(v*64))*64+Math.min(63,Math.floor(u*64))];};
  check(at(lon.x,lon.y+30000)!==0x80&&at(par.x,par.y-30000)!==0x80,'the ground north of London and south of Paris is land');
  check(at((lon.x+par.x)/2-20000,(lon.y+par.y)/2+12000)===0x80,'the Channel between them is sea');
  check(gr.hills.length>5000&&gr.polys.length>10000,'the ground\'s polygons and the objects standing on it ('+gr.polys.length+', '+gr.hills.length+')');
  /* the same ground on the shared pieces (flight/land.js): its pictures side by side on atlas pages, unlit, a few draws */
  {const LAND=require('../flight/land.js'),pal=R.palette(all.get('aces.pal')),G2=R.ground(W,tab,tpl,{pal,THREE,cell:2000,chunk:8,size:128,bounds:[lon.x-250000,lon.y-250000,lon.x+250000,lon.y+250000]}),L=LAND.build(THREE,Object.assign({},G2,{chunk:G2.chunkLand,unlit:true,skirt:0}));
   L.update({position:new THREE.Vector3(lon.x-G2.origin[0],900,-(lon.y-G2.origin[1]))},110000,1e9);const st=L.stats();let bad=0;
   for(let i=0;i<60;i++){const sx=(i*37)%G2.n,sy=(i*53)%G2.nd,sq=G2.square(sx,sy),u=(sq.uv[0][0]+sq.uv[2][0])/2,v=(sq.uv[0][1]+sq.uv[2][1])/2,c=G2.pixels(sq.key)[Math.floor(v*128)*128+Math.floor(u*128)];
     const sl=L.atlas.slot.get(sq.key),A=L.pages[sl[4]],q=(Math.floor((sl[1]+v*sl[3])*A.height)*A.width+Math.floor((sl[0]+u*sl[2])*A.width))*4;if(A.mips[0].data[q]!==pal[c*4]||A.mips[0].data[q+2]!==pal[c*4+2])bad++;}
   check(L.pages.length===4&&L.pages.every(A=>A.width<=2048&&A.height<=2048)&&L.material.isMeshBasicMaterial&&!bad&&st.draws>0&&st.draws<=30&&st.draws<G2.keys.length/20,'the ground on shared pieces: '+G2.keys.length+' pictures on '+L.pages.length+' atlas pages of 2048 at most, unlit, each in its place ('+bad+' wrong), '+st.draws+' draws within 110 km');}}
 /* the map's named places, and how large the map is drawn: 23 places against where they really are */
 {const T=R.targets(all.get('target.1')),by=nm=>T.find(t=>t.name===nm);check(T.length===403&&by('Laval Airdrome').kind===1&&by('Laval Airdrome').side(R.dayOf(1944,6,8))==='german'&&by('Laval Airdrome').side(R.dayOf(1944,9,1))==='allied'&&by('Bottisham Airbase').side(16200)==='allied'&&by('Calais V-1 Site').kindName==='V-1 site','the named places read whole: 403, each with its kind and who holds it on a day (Laval German in June 1944, Allied by September)');
  {const k=R.sentences(all.get('fltplan.dat'))[24],n={};for(const t of T)n[t.kind]=(n[t.kind]||0)+1;check(k&&k.length===14&&k[6]==='railroad yard'&&k[10]==='V-1 launch site'&&n[6]===26&&n[10]===11&&n[20]===13,'the kinds of place are the game\'s own fourteen (FLTPLAN.DAT names them), and cities');}
  check(T.length>380&&by('London')&&by('Hamburg')&&T.filter(t=>/Airbase/.test(t.name)).length>40,'the map\'s named places ('+T.length+'), London and Hamburg among them');
  const lon=W.objects.find(o=>tab.names[o.shape]==='london');check(Math.hypot(by('London').x-lon.x,by('London').y-lon.y)<3000,'the place named London is where the shape london stands');
  const real={'London':[51.51,-0.13],'Hamburg':[53.55,9.99],'Cologne':[50.94,6.96],'Stuttgart':[48.78,9.18],'Amsterdam':[52.37,4.90],'Berlin Rail Junction':[52.52,13.40],'Vienna Oil Refinery':[48.21,16.37],'Munich-Riem Airdrome':[48.14,11.69],'Brest Rail Yard':[48.39,-4.49],'Cherbourg Dockyards':[49.64,-1.62],'Caen Railyards':[49.18,-0.37],'Dieppe Harbor':[49.92,1.08],'Calais Shipyards':[50.95,1.86],'Antwerp Dockyards':[51.22,4.40],'Leipzig Road Bridge':[51.34,12.37],'Dresden Railyards':[51.05,13.74],'Essen Aviation Fuel Refinery':[51.46,7.01],'Rotterdam Road Bridge':[51.92,4.48],'Manston Airbase':[51.34,1.35],'Tangmere Airbase':[50.85,-0.71],'Portreath Airbase':[50.27,-5.27],'Llanbedr Airbase':[52.81,-4.12],'Hutton-Cranswick Airbase':[53.95,-0.44]};
  const P=[];for(const nm in real){const t=by(nm);if(t)P.push([t.x,t.y,(real[nm][1]-4)*111320*Math.cos(real[nm][0]*Math.PI/180),(real[nm][0]-51)*111190]);}
  const slope=(a,b)=>{const n=a.length,ma=a.reduce((s,v)=>s+v,0)/n,mb=b.reduce((s,v)=>s+v,0)/n;let sab=0,saa=0;for(let i=0;i<n;i++){sab+=(a[i]-ma)*(b[i]-mb);saa+=(a[i]-ma)**2;}return sab/saa;};
  const kx=slope(P.map(p=>p[0]),P.map(p=>p[2])),ky=slope(P.map(p=>p[1]),P.map(p=>p[3]));
  check(P.length===23&&kx>2.4&&kx<3&&ky>2.2&&ky<2.8,'the map is drawn about 2.6 times smaller than life, east to west and north to south alike ('+kx.toFixed(2)+', '+ky.toFixed(2)+')');}
 /* the cockpit: the script's view ahead, the panel's instruments, and all of it on the screen */
 {const Pit=require('../aces/aoepit.js'),sc=Pit.script(all.get('spit_ix.ttm')),g=R.gauges(all.get('spit_ix.gau'));
  check(sc.palette==='spit_ix.pal'&&sc.views.length>5&&sc.views[0].some(d=>/^panel/.test(d.file))&&sc.views[0].some(d=>d.flip),'the Spitfire\'s cockpit script: its palette, its views, the view ahead with a panel and mirrored struts');
  check(g.list.length===14&&g.list[0].file==='gamphus.bmp'&&g.list[0].kind===5&&g.list[0].x===87,'its instrument panel: 14 instruments, the speed dial first');
  let ok=0,lent=0;for(const id of R.AIRCRAFT){try{const c=Pit.compose(all,id);let n=0;for(const v of c.px)if(v)n++;if(n>20000&&c.gauges.length>8){if(c.borrowed)lent++;else ok++;}}catch(e){}}
  check(ok===16,'16 aircraft have a cockpit of their own that comes together ('+ok+')');
  {const none=['JU_88','B26','B25_D','B17_G','B24_J'].filter(id=>!['.ttm','.gau','.pal'].some(x=>all.has(id.toLowerCase()+x)));
   const j=Pit.compose(all,'JU_88');check(none.length===5&&lent===5&&j.borrowed==='me_262'&&Pit.compose(all,'B17_G').borrowed==='mos_vi'&&j.px.some((v,i)=>v!==Pit.compose(all,'ME_262').px[i]),'the five bombers have no cockpit files of their own and are given a twin\'s panel: the Ju 88 the Me 262\'s, the others the Mosquito\'s, without the gun sight ('+lent+')');}
  check(Pit.angle(5,{mph:0})===0&&Pit.angle(3,{feet:2500})===90&&Pit.angle(0,{climb:0})===270&&Pit.angle(12,{})===null,'needles: speed, height and climb at rest');}
 {const fm=R.flightModel(all.get('spit_ix.fmd')),f2=R.flightModel(all.get('me_262.fmd'));check(fm.stall===90&&f2.stall===160&&fm.turn>f2.turn,'flight models: the Spitfire stalls at 90, the Me 262 at 160, and the Spitfire turns faster');}}
/* ---- missions on the game's own files ---- */
if(dir&&fs.existsSync(path.join(dir,'SHELL1.DYN'))){const A2={};for(const f of ['COMMON1','SIM1','SIM2','SHELL1'])A2[f]=R.dyn(fs.readFileSync(path.join(dir,f+'.DYN')));const all=R.layers([A2.SHELL1,A2.COMMON1,A2.SIM2,A2.SIM1]);
 const ms=[];let okAll=true;for(let i=0;i<28;i++){try{ms.push(R.mission(all.get('miss'+i+'.dat')));}catch(e){okAll=false;ms.push(null);}}
 check(okAll&&ms.every(m=>m&&m.player&&m.route.length>=2&&m.kind&&m.groups.every(g=>g.at<m.points.length&&g.wps.every(w=>w<m.points.length)&&g.first+g.count<=(g.what==='air'?m.planes:g.what==='ship'?m.ships:m.vehicles).length)),'the 28 historical missions read to their last byte: each has the player, a route, and groups that point at real aircraft and places');
 {const m=ms[0],H=R.histories(all.get('histtxt0.dat'));check(m.kind==='shipping'&&m.date==='8 June 1944'&&m.player.id==='FW_190F'&&m.player.side==='german'&&m.route[1].order==='Destroy the invasion forces on or near the beach.'&&m.planes.filter(p=>p.id==='P47').length===4&&m.ships.length===3,'the first one: 8 June 1944, a Fw 190F against shipping off the beach, four P-47s over it');
  check(H.length===28&&H[0].title==='Flight to the Orne'&&/June 8/.test(H[0].after)&&H[27].title==='The Long Road Home','their texts: Flight to the Orne, flown on June 8, to The Long Road Home');
  const pil=R.nameList(all.get('pilot0.txt')),sh=R.nameList(all.get('sfname0.txt')),ve=R.nameList(all.get('vfname0.txt'));
  check(pil[16]==='player'&&pil[17]==='JJOHNSON'&&ms[5].planes.some(p=>p.pilot===17)&&ms[8].planes.some(p=>pil[p.pilot]==='CLOSTER')&&sh[ms[0].ships[0].type]==='LST'&&ve[ms[4].vehicles[0].type]==='TRAIN','pilots, ships and vehicles by the game\'s own lists: Johnson leads a flight in Lucky Thirteen, Closterman in Sweep From Volkel; landing ships off the beach; a train by the Seine');
  const T=R.targets(all.get('target.1')),home=T.find(t=>t.name==='Laval Airdrome');check(Math.hypot(home.x-m.route[0].x,home.y-m.route[0].y)<50,'it starts from the place the list of places calls Laval Airdrome');}
 {const B=R.sentences(all.get('brief.dat')),Db=R.sentences(all.get('debrief.dat'));check(B.length===12&&B[2].length===3&&/fighter sweep/.test(B[2][0])&&/Scramble/.test(B[3][0])&&/escort/.test(B[5][0])&&/Intercept|bombers/.test(B[6][0])&&B[11][1]==='German'&&Db.length===16&&/convoy/.test(Db[6][1]),'the brief\'s and the debrief\'s sentences, grouped by the kind of mission');}
 const d=Mi.load(all);check(d.missions.filter(Boolean).length===28&&d.targets.length===403&&d.pilots.length===41,'the mission data loads from the archives');
 /* every historical mission starts; one of each aim is flown and won by a script */
 {let started=0;const aims={};for(let i=0;i<28;i++){const M=MF.fly(d,{kind:'hist',hist:i,limit:.2});if(M&&M.brief.length>=4&&M.wps.length){started++;aims[M.aim]=(aims[M.aim]||0)+1;}}
  check(started===28&&aims.strike>=10&&aims.sweep>=8&&aims.intercept===4&&aims.escort===1,'all 28 historical missions start, each with its brief and waypoints ('+JSON.stringify(aims)+')');}
 for(const [i,aim] of [[0,'strike'],[1,'sweep'],[2,'intercept'],[27,'escort'],[4,'strike']]){const M=MF.fly(d,{kind:'hist',hist:i,limit:1200});
   check(M&&M.aim===aim&&M.result&&M.result.success,'historical mission '+i+' ('+(M?M.label:'')+', '+aim+') is flown and won by a script: '+(M&&M.result?M.result.lines[0]:''));}
 {const M=MF.fly(d,{kind:'hist',hist:0,limit:.2});check(M.targets===6&&M.theirs.length===4&&M.ours.length===2&&M.bombsFull===6,'Flight to the Orne: three landing ships and three tanks on the beach to destroy, four P-47s over them, two wingmen, six bombs and rockets');}
 for(const kind of ['sweep','scramble','intercept','escort','strike'])for(const [myId,side] of [['FW_190A','german'],['P51','allied']]){const M=MF.fly(d,{kind,side,myId,limit:1500,seed:kind.length*31+side.length});
   check(M&&M.result&&M.result.success&&!/%[a-z]/.test(M.brief.join(' ')),'on the game\'s map a '+kind+' ('+side+') is planned, briefed in the game\'s sentences, flown and won: '+(M?M.brief[0]+' | '+M.brief[1].slice(0,90)+' | '+M.result.lines[0]:'no mission'));}}
/* ---- sound: audio/sci.js and the shared chip, first on a sound and a patch made here, then on the game's own ---- */
{const Sci=require('../audio/sci.js');
 /* a sound made here: device 0 (AdLib) plays channel 2; the channel: program 1, volume, a note held 30 ticks (F8 waits on), loop at 0 */
 const chan=[2,0x11, 0,0xC2,1, 0,0xB2,7,127, 0,0x92,57,127, 30,57,0, 0,0xFC];
 const res=[0x84,0, 0, 0,0, 9,0, chan.length,0, 0xFF, 0xFF].concat(chan);   /* table: device 0, channel at 9 (after the header), its size */
 const snd=Sci.readSound(new Uint8Array(res)),ev=Sci.merged(snd,0);
 check(ev&&ev.length===4&&ev[2].s===0x92&&ev[2].a===57&&ev[3].t===30&&ev[3].s===0x92&&ev[3].a===57&&ev[3].b===0&&snd.ticks===30,'an SCI sound made here: its device table, its channel, running status and waits');
 /* a patch made here: 96 instruments; number 1 a plain sine carrier under a quiet modulator */
 const pat=new Uint8Array(2+4+2690);pat[0]=0x89;pat[1]=4;pat.set([65,66,67,68],2);const ins=6+28;pat.set([0,1,0,15,0,1,0,8,63,0,0,0,1, 0,1,0,15,2,1,4,8,0,0,0,0,1, 0,0],ins);
 const P=Sci.readPatch(pat);check(P.name==='ABCD'&&P.ins.length===96&&P.ins[1].car[1]===0&&P.ins[1].mod[1]===63&&P.ins[1].con===0&&(P.ins[1].car[2]>>4)===15,'an AdLib patch made here: name, 96 instruments, levels, frequency modulation');
 const pl=new Sci.Player(P,22050);pl.play('a',snd,{});const out=new Float32Array(22050);pl.render(out,out.length);
 let pk=0,z=0;for(let i=1;i<out.length;i++){pk=Math.max(pk,Math.abs(out[i]));if(i>1000&&i<=9820&&(out[i-1]<0)!==(out[i]<0))z++;}z/=.4;
 const early=out.subarray(2000,8000).reduce((a,x)=>a+x*x,0),late=out.subarray(16000).reduce((a,x)=>a+x*x,0);
 check(pk>.05&&pk<=1&&Math.abs(z/2-220)<12&&late<early*.05,'the chip plays note 57 at 220 Hz ('+Math.round(z/2)+'), bounded ('+pk.toFixed(2)+'), and lets it go after half a second');}
if(dir&&fs.existsSync(path.join(dir,'SIM2.DYN'))){const Sci=require('../audio/sci.js'),A3={};for(const f of ['INTRO1','SHELL1','COMMON1','SIM2','SIM1'])if(fs.existsSync(path.join(dir,f+'.DYN')))A3[f]=R.dyn(fs.readFileSync(path.join(dir,f+'.DYN')));
 const all=R.layers(Object.values(A3)),S=R.sounds(all,Sci);
 check(S.patch&&S.patch.name==='AdLib - AOE'&&S.patch.ins.length===96&&S.patch.levels&&S.patch.levels.length===64&&S.patch.levels[1]===12&&S.patch.levels[63]===63,'the AdLib patch (96 instruments) and the driver\'s velocity table, from SX0.OVL');
 check(S.mt32.timbres.length===64&&S.mt32.timbres.includes('MACHGUN')&&S.mt32.program[7]==='MACHGUN','the MT-32 patch names its 64 timbres (MACHGUN is program 7)');
 const sim=S.sim.filter(x=>x.sound);check(S.sim.length===38&&sim.length===38&&sim.every(x=>x.sound.tracks.has(0)&&x.sound.tracks.has(12)),'all 38 of SIMSNDS0.SNG\'s sounds parse, each with AdLib and MT-32 parts');
 const want=['MACHGUN','ENEMY GUN','BIGEXP-CS','ENEMEXP-CS','RICOCHET1','RICOCH3-CS','BOMBREL2','*radialext','*radialint','*lcoolext','*lcoolint','*multext','*multint','*bomber','BURNER'];
 check(want.every(n=>S.sim.some(x=>x.name===n)),'the sim\'s sounds are named by their MT-32 timbres: guns, hits, blasts, bombs and every kind of engine');
 const songs=['SELECT','TAB','WRONG','teletype','AOEMENUS','CREDITS','SIMKILL','SIMCAP','SIMCRSH','SIMEJECT','SIMINJ','MEDALS','_intpln','LOGOSTAR','gun_12mm','DYNAMIX','AOETHEM2'];
 check(songs.every(n=>S.named.has(n)&&S.named.get(n).sound.tracks.has(0)),'all 17 of SHELL.SX\'s and INTRO.SX\'s sounds and songs parse by name, each with an AdLib part');
 const level=(snd,sec,o)=>{const p=new Sci.Player(S.patch,11025);p.play('a',snd,o||{});const out=new Float32Array(Math.round(sec*11025));for(let i=0;i<out.length;i+=256)p.render(out.subarray(i,Math.min(out.length,i+256)),Math.min(256,out.length-i));
   let pk=0,e=0,bad=false;for(const x of out){if(!isFinite(x))bad=true;pk=Math.max(pk,Math.abs(x));e+=x*x;}return {pk,rms:Math.sqrt(e/out.length),bad,out};};
 let fails=[];for(const x of sim){const r=level(x.sound,1.5,{loop:true});if(r.bad||r.pk>1||(Sci.merged(x.sound,0).some(e=>e.s>>4===9&&e.b)&&r.rms<1e-3))fails.push(x.n+':'+x.name+' '+r.rms.toFixed(4));}
 check(!fails.length,'every sim sound with AdLib notes renders sound, bounded and finite'+(fails.length?' (silent or bad: '+fails.join(', ')+')':''));
 {const m=level(S.named.get('AOEMENUS').sound,6),e=level(S.byName?null:S.sim.find(x=>x.name==='*radialext').sound,3,{loop:true});
  const tail=e.out.subarray(e.out.length-5000).reduce((a,x)=>a+x,0)/5000;
  check(m.rms>.02&&m.pk<=1&&e.rms>.03&&Math.abs(tail)<.01,'the menu song plays ('+m.rms.toFixed(3)+') and a radial engine keeps going round its loop ('+e.rms.toFixed(3)+'), with no standing offset');}}
console.log(bad?'aces: '+bad+' of '+n+' checks FAILED':'aces: all '+n+' checks passed');process.exit(bad?1:0);
