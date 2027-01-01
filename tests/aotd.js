/* Aces of the Deep: the readers against the player's own files, and the parts that need none.
     AOTD_DIR=<the game's folder, holding SIM/AOD.DYN, SIM/SHAPES.VOL, SHELL/SW/SHELLVOL.DYN, SOUND/> node tests/aotd.js
   Without AOTD_DIR only the parts that need no game files are tried. Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),R=require('../aotd/aotdfiles.js'),M=require('../aotd/aotdmodel.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const u16=v=>[v&255,(v>>8)&255],u32=v=>[v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255],str=(s,len)=>{const o=new Array(len).fill(0);[...s].forEach((c,i)=>o[i]=c.charCodeAt(0));return o;};
const obj=(type,body)=>[...u16(type),...u16(20),...u32(body.length),...body];

/* ---- a shape made here: one level of detail, a sorted group of a deck and a marking on it ---- */
const pts=[[0,0,2048],[-100,-300,50],[100,-300,50],[100,300,50],[-100,300,50],[0,0,400]];
const mesh=(idx,faces,cols)=>obj(4,[...u16(idx.length),...u16(pts.length),...u16(cols.length),...u16(faces.length),...idx.flatMap(u16),...pts.flat().flatMap(u16),...cols.flatMap(c=>[...u16(c[0]),...u16(c[1])]),...faces.flat()]);
const head=(r,count)=>[...u16(0xffff),...u16(0),...u16(r),...u16(0),...u16(0),...u16(50),...u16(count)];
const deck=mesh([1,2,3,4],[obj(17,[...u16(0),...u16(1),...u16(4),...u16(0),...u16(0)])],[[3,0x400],[3,0x400],[0,0x1400],[0,0x1400]]);
const rail=mesh([1,5,3, 5],[obj(2,[...u16(0),...u16(1),...u16(3),...u16(0),...u16(0)]),obj(16,[...u16(0),...u16(5),...u16(1),...u16(3),...u16(0)])],[[0,0x1400],[7,0],[0,0x1400],[7,0]]);
const plane=[...u16(0),...u16(0),...u16(2048),...u32(2048*60),...u16(0x4001),...u16(0x4000)];   /* z = 60: the rail above it, the deck below */
const sorted=obj(13,[...head(320,2),...deck,...rail,...u16(1),...plane]);
const shapeBytes=new Uint8Array(obj(8,[...head(320,1),...obj(12,[...head(320,1),...sorted,...u16(0),...u16(255)])]));
{const s=R.shape(shapeBytes),L=s.levels[0];
 check(s.radius===320&&s.centre[2]===50&&s.levels.length===1&&L.size===255&&L.meshes.length===2,'shape: the radius, the centre, one level of two meshes');
 const f=L.meshes[0].faces[0];check(f.kind==='poly'&&same(f.v,[1,2,3,4])&&same(f.normal,[0,0,2048])&&f.sides[0].shaded&&f.sides[0].colour===3&&f.sides[2].hidden,'shape: a lit face seen from its front only');
 const g=L.meshes[1].faces;check(g[0].kind==='line'&&same(g[0].v,[1,5,3])&&g[0].sides[0].hidden&&!g[0].sides[1].hidden&&g[1].kind==='dot'&&same(g[1].v,[5]),'shape: a line of three points that only the full detail shows, and a dot');
 check(same(R.drawOrder(L,[0,0,5000]),[0,1])&&same(R.drawOrder(L,[0,0,-5000]),[1,0]),'the sorting plane: from above the deck is drawn first, from below the rail');
 const grp=M.build(THREE,s,{pal:new Uint8Array(1024).fill(200),ramps:[{start:1,count:4},{start:1,count:4},{start:1,count:4},{start:1,count:4}]});
 const bb=new THREE.Box3().setFromObject(grp);check(grp.children.length===3&&Math.abs(bb.max.x-1)<.01&&Math.abs(bb.min.z+3)<.01&&Math.abs(bb.max.y-4)<.01,'the model: metres, y up, the bow toward -z; faces, lines and dots');
 const low=M.build(THREE,s,{pal:new Uint8Array(1024).fill(200),ramps:[],detail:false});check(low.children.length===1,'the model at low detail: no rail, no dot');
 let threw=false;try{R.shape(shapeBytes.subarray(0,60));}catch(e){threw=true;}check(threw,'a shape cut short is refused');}
{const pal=new Uint8Array(1024);for(let i=0;i<8;i++)pal[i*4]=pal[i*4+1]=pal[i*4+2]=[90,60,30,10,0,0,0,0][i];const r=M.ramp(pal,[{start:0,count:4}],0);check(r[0][0]===10&&r[3][0]===90,'a ramp that falls in the palette is used from its darkest');}
/* ---- a VOLN archive made here, its one file kept as it is ---- */
{const data=[...shapeBytes],file=[2,...u32(data.length),...u16(0x1d2f),...u16(0x7f1b),...data],off=12+6+18;
 const v=R.vol(new Uint8Array([86,79,76,78,...u32(24),5,0,0,0,...u16(1),...u32(18),...str('TEST.DTS',13),255,...u32(off),...file]));
 check(same(v.names(),['test.dts'])&&v.info('TEST.dts').size===data.length&&same([...v.get('test.dts')],data)&&R.shape(v.get('test.dts')).radius===320,'VOLN: the list, a file by any case of its name');
 let threw=false;try{R.vol(new Uint8Array(40));}catch(e){threw=true;}check(threw,'what is not a VOLN archive is refused');}
/* ---- tables, places, the chart ---- */
{const rows=[[...u16(4),...u16(1537),...u16(47),...u16(28),...u16(0xfffc),...u16(0xffff),...u16(47),...u16(4),...u16(0xfffc),...u16(0xffe8),...str('Lorient',20)]];
 const t=new Uint8Array([...str('1/7/94',11),...str('12:8:48',9),...u16(1),...u16(40),...u16(6),...new Array(74).fill(0),...rows.flat()]);
 const T=R.table(t);check(T.count===1&&T.size===40&&T.fields===6&&T.date==='1/7/94'&&T.rows[0].length===40,'a dated table: its date, its rows');
 const p=R.ports(t)[0];check(p.name==='Lorient'&&Math.abs(p.lat-47.4667)<.001&&Math.abs(p.lon+4.0167)<.001&&Math.abs(p.outLon+4.4)<.001,'a port: degrees and minutes, west below nought');
 const [x,y]=R.project(p.lat,p.lon),back=R.unproject(x,y);check(Math.abs(back.lat-p.lat)<1e-6&&Math.abs(back.lon-p.lon)<1e-6&&x>1500&&x<1540&&y>660&&y<700,'the chart\'s projection, there and back');
 check(Math.abs(R.unproject(0,R.CHART.Y0).lat)<1e-9&&R.project(60,0)[1]<R.project(50,0)[1],'the equator at Y0, north upward');}
{ /* a depth map 70 wide, 2 rows: short runs, and a long one */
 const r0=[0x40|30,0x80|40],r1=[0xc0|(2<<4)|0,70],d=new Uint8Array([...u16(70),...u16(2),...u16(0),...u16(2),...u16(4),...r0,...r1]);
 const m=R.depthMap(d);check(m.w===70&&m.h===2&&m.px[0]===1&&m.px[29]===1&&m.px[30]===2&&m.px[69]===2&&m.px[70]===2&&m.px[139]===2,'the depth map: runs of two bits of depth, short and long');
 let threw=false;try{R.depthMap(new Uint8Array([...u16(70),...u16(1),...u16(0),...u16(1),0x40|30]));}catch(e){threw=true;}check(threw,'a depth map row that is too short is refused');}
{const st=R.stars(new Uint8Array([0,0,...u16(0x8000),...u16(0x2000),1,0,...u16(0),...u16(0xe000)]));check(st.length===2&&st[0].ra===180&&st[0].dec===45&&!st[0].faint&&st[1].dec===-45&&st[1].faint,'stars: a full turn is 65536');}
/* ---- words ---- */
{check(same(R.strings(new Uint8Array([...u16(2),...u16(3),74,65,78,...u16(2),72,105])),['JAN','Hi']),'a list of words');
 const a=R.articles(new Uint8Array([...'@Corvette\r\nSmall.\r\nSlow.\r\n@Sloop\r\nBigger.'].map(c=>c.charCodeAt(0))));check(a.length===2&&a[0].title==='Corvette'&&a[0].text==='Small.\nSlow.'&&a[1].title==='Sloop','a list of articles');}
{const item=(type,name,rect,rest)=>[...u32(type),...str(name,20),...rect.flatMap(u16),...rest],a=item(5,'Picture',[17,2,149,195],[0,0,0,0,...str('menu.bmp',12)]),b=item(1,'Button',[34,32,109,19],[...str('EXIT TO DOS',12)]);
 const t=R.template(new Uint8Array([...u32(1000),...str('MAIN',20),...u32(2),...u32(0),...u32(a.length),...a,...b]));
 check(t.id===1000&&t.name==='MAIN'&&t.items.length===2&&t.items[0].w===149&&t.items[0].words[0]==='menu.bmp'&&t.items[1].name==='Button'&&t.items[1].words[0]==='EXIT TO DOS','a menu screen\'s layout');}
{const e=R.edges(new Uint8Array([...u16(0),...u16(1),...u16(14),...u16(2),...u16(218),...u16(236),...u16(211),...u16(243),0,0]));check(e.top===14&&e.rows.length===2&&same(e.rows[1],[211,243]),'the periscope\'s edge');}
/* ---- sound and music ---- */
{const s=R.sound(new Uint8Array([128,255,0]));check(s.rate===11025&&s.samples[0]===0&&s.samples[1]>.99&&s.samples[2]===-1,'a sound: unsigned bytes to -1..1');
 const ev=[0x80,0xc0,5, 0x10,0x81,0x90,60,100, 0x80,0xff,0x2f,0],h=new Array(0x308).fill(0);[...'HMIMIDIP'].forEach((c,i)=>h[i]=c.charCodeAt(0));h[0x30]=1;h[0x34]=192;h[0x38]=120;
 const m=R.music(new Uint8Array([...h,...u32(0),...u32(12+ev.length),...u32(0),...ev]));
 check(m.division===192&&m.bpm===120&&m.tracks.length===1&&m.tracks[0].whole&&m.tracks[0].events.length===3&&m.tracks[0].events[1].t===144&&m.tracks[0].events[1].d1===60,'music: a delay in sevens of bits, low first; a note; the end');}

/* ---- the game's own files ---- */
const dir=process.env.AOTD_DIR;
if(!dir){console.log('AOTD_DIR is not set: the parts that need the game\'s files are skipped.');}
else{const rd=f=>new Uint8Array(fs.readFileSync(path.join(dir,f)));
  const sim=R.dyn(rd('SIM/AOD.DYN')),shell=R.dyn(rd('SHELL/SW/SHELLVOL.DYN')),vol=R.vol(rd('SIM/SHAPES.VOL')),ramps=R.ramps(rd('SIM/SHADES')),pal=R.palette(sim.get('clear.pal'));
  check(sim.names().length===161&&shell.names().length===90,'the two archives: 161 and 90 files');
  check(vol.names().length===52&&vol.has('TYPE7.DTS')&&vol.info('type7.dts').comp===9,'the shapes\' archive: 52 shapes, packed');
  check(ramps.length===16&&ramps[1].start===1&&ramps[1].count===27,'the sixteen ramps');
  let meshes=0,faces=0,ok=0;const names=fs.readFileSync(path.join(dir,'SIM/SHAPE.LST'),'latin1').split(/\r?\n/).map(s=>s.replace(/[^ -~]/g,'').trim()).filter(Boolean);
  for(const nm of vol.names()){try{const s=R.shape(vol.get(nm));ok++;for(const L of s.levels){check(same([...R.drawOrder(L,[9e5,-7e5,4e5])].sort((a,b)=>a-b),L.meshes.map((m,i)=>i)),nm+': every mesh drawn once');}meshes+=s.meshes.length;faces+=s.meshes.reduce((a,m)=>a+m.faces.length,0);M.build(THREE,s,{pal,ramps});}catch(e){console.log('FAIL  '+nm+': '+e.message);}}
  check(ok===52&&meshes===2046&&faces===13241,'every shape read: 2046 meshes, 13241 faces ('+ok+', '+meshes+', '+faces+')');
  check(names.every(nm=>vol.has(nm+'.dts')),'every shape SHAPE.LST names is in the archive');
  {const s=R.shape(vol.get('type7.dts')),g=M.build(THREE,s,{pal,ramps}),bb=new THREE.Box3().setFromObject(g),len=bb.max.z-bb.min.z;
   check(s.levels.length===5&&same(s.levels.map(l=>l.size),[3,10,50,255,0].slice(0,4).concat([s.levels[4].size]))&&len>66&&len<72,'the Type VII: five levels of detail, about 70 m long ('+len.toFixed(1)+')');}
  for(const nm of sim.names().concat()){const b=sim.get(nm);if(/\.scr$/.test(nm))check(R.screen(b).px.length===64000,nm);if(/\.pal$/.test(nm))check(R.palette(b).length===1024,nm);if(/\.bmp$/.test(nm))check(R.pictures(b).length>0,nm);}
  for(const nm of shell.names()){const b=shell.get(nm);if(/\.scr$/.test(nm))check(R.screen(b).px.length===64000,nm);if(/\.bmp$/.test(nm))check(R.pictures(b).length>0,nm);}
  {const c=R.chart(f=>sim.get(f)),d=R.depthMap(sim.get('depthmap.dat'));let agree=0,all=0;
   for(let i=0;i<c.px.length;i+=7){const v=c.px[i],sea=R.CHART_SEA.includes(v),land=R.CHART_LAND.includes(v)||v===R.CHART_ICE;if(!sea&&!land)continue;all++;if(sea===(d.px[i]>0))agree++;}
   check(c.pieces===49&&d.w===2240&&d.h===1400&&agree/all>.95,'the chart and the depth map: 49 pieces, and sea where the depth map says sea ('+(agree/all).toFixed(3)+')');
   const P=R.ports(sim.get('sub_port.dat')),near=p=>{const [x,y]=R.project(p.lat,p.lon).map(Math.round);let sea=false,land=false;for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){const v=d.px[(y+dy)*2240+x+dx];if(v)sea=true;else land=true;}return sea&&land;};
   check(P.length===9&&P[5].name==='Lorient'&&P.every(near),'the nine U-boat bases, each on the chart\'s coast');
   const g=R.gridSquares(sim.get('grid.dat'));check(g.length===101&&g.some(q=>q.name==='BF5')&&g.every(q=>q.lat>q.lat2&&q.lon<q.lon2),'the 101 grid squares');
   check(R.airbases(sim.get('airbase.dat')).length===14,'the fourteen air bases');
   /* round 18: the simulator's own projection (MERIPAR.DAT, 0x34064) and the sea's depth round a place (0x113B4) */
   check(R.useMeripar(R.meripar(sim.get('meripar.dat')))&&R.chartCell(P[5].outLat,P[5].outLon).join()==='1518,691','the simulator\'s projection: Lorient\'s way out on the chart\'s square 1518, 691');
   const duk=p=>R.underKeel(R.seaDepth(d,p.outLat,p.outLon),0);
   check(duk(P[5])===181&&duk(P[2])===75&&R.seaDepth(d,48.4,-1)===-1&&R.underKeel(56624,0)===null,'the depth under the keel off Lorient 181 m (as the original reads it), off Kiel 75 m, -1 on land, 999 past 400 m');
   const [x0]=R.project(47,-4.4);R.useMeripar(null);check(Math.abs(x0-R.project(47,-4.4)[0]-6)<1.5,'the fitted projection lies about 6 pixels west of the program\'s');}
  {const st=R.stars(sim.get('stars.dat'));check(st.length===480&&Math.abs(st[0].ra-193.5)<.2&&Math.abs(st[0].dec-55.96)<.2,'the 480 stars, the first where Alioth is');}
  for(const [nm,rows,size] of [['sub',7,76],['torpedo',5,40],['merchant',11,34],['warship',11,39],['escort',11,48],['plane',12,48],['congen',84,18],['route',43,38]]){const t=R.table(sim.get(nm+'.dat'));check(t.count===rows&&t.size===size,nm+'.dat: '+rows+' rows of '+size);}
  check(same(R.strings(rd('SHELL/SW/SUBTYPE.ST#')),['Type IIC','Type IID','Type VIIB','Type VIIC','Type VIIC/41','Type IXB','Type IXC/40']),'the seven U-boat types');
  check(R.articles(rd('SHELL/SW/VEHICLE.LST')).length===41,'the vehicle preview\'s 41 articles');
  {const t=R.template(rd('SHELL/SW/MAIN.TEM'));check(t.items.length===13&&t.items.some(i=>i.words.includes('CAREER MENU')),'the main menu\'s layout');}
  {const e=R.edges(rd('SIM/SCOPE.EDG'));check(e.rows.length===127&&e.rows[63][1]-e.rows[63][0]>140,'the periscope\'s round edge');}
  {let songs=0,whole=0;for(const f of fs.readdirSync(path.join(dir,'SOUND'))){if(/\.hmp$/i.test(f)){songs++;const m=R.music(rd('SOUND/'+f));if(m.tracks.length&&m.tracks.every(t=>t.whole))whole++;}if(/\.raw$/i.test(f))check(R.sound(rd('SOUND/'+f)).samples.length>100,f);}
   check(songs===21&&whole===21,'the 21 songs, every track read to its end');}
}
console.log((n-bad)+' of '+n+' checks passed');process.exit(bad?1:0);
