/* Rabblings Engine tests: Aces of the Deep from the CD release (Version 4.30 sim, 4.8 shell, 27 Oct 1994) beside the floppy
   release (4.27 sim, 4.7 shell, 12 Oct 1994).
     AOTD_CD_DIR=<the CD's folder> node tests/aotd_cd.js       (AOTD_DIR=<the floppy's folder> as well compares the two)
   The CD's programs were rebuilt: their routines moved, but every figure our rules take from the floppy's program is found
   again in the CD's (searched for by value here, since the addresses differ). */
'use strict';
const fs=require('fs'),path=require('path'),R=require('../aotd/aotdfiles.js'),GM=require('../aotd/aotdgame.js'),Y=require('../mod/yaml.js');
global.RabAotd=R;const SEA=require('../aotd/aotdsea.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok)bad++;console.log((ok?'ok    ':'FAIL  ')+what);};
const yl=f=>Y.parse(fs.readFileSync(path.join(__dirname,'../rulesets/aotd/'+f),'utf8'));const RU={career:yl('career.yaml'),realism:yl('realism.yaml'),sea:yl('sea.yaml'),damage:yl('damage.yaml')};
const CD=process.env.AOTD_CD_DIR,FL=process.env.AOTD_DIR;
{/* without files: the release from LANGUAGE.TXT's line, and the CD's names */
  check(JSON.stringify(R.version(['x','Version 4.30 sim, 4.8 shell'],['main_cd.tem']))===JSON.stringify({sim:'4.30',shell:'4.8',cd:true,olm:false,name:'CD'})&&R.version(['Version 4.30 sim, 4.8 shell'],['resource.map','1.sct']).olm,'the CD release told from its own line');
  check(R.version(['Version 4.27 sim, 4.7 shell'],[]).name==='floppy','the floppy release told from its own');
  check(R.alias('SUBTYPE.ST_')==='subtype.st#'&&R.alias('cst_edit.tem')==='cst#edit.tem'&&R.alias('main.tem')==='main.tem','the CD\'s file names read as the floppy\'s');}
{/* the On-Line Manual's page, made up: two screens of words with the program's codes */
  const O=require('../aotd/aotdolm.js'),b=new Uint8Array(400),put=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);},w16=(o,v)=>{b[o]=v&255;b[o+1]=v>>8;};
  put(70,'2');put(80,'END');put(90,'Introduction');put(130,'The U-boat War');const t1='|f4|Head|f| one ',t2='two';
  w16(170,260);w16(172,0xffff);w16(174,t1.length);w16(176,2);put(178,t1);b[178+t1.length]=0x56;w16(260,0);w16(262,170);w16(264,t2.length);w16(266,2);put(268,t2);
  const P=O.page(b);check(P.next==='2'&&P.prev==='END'&&P.title==='Introduction'&&P.chapter==='The U-boat War'&&P.screens.length===2&&P.screens[0].runs[0].font===4&&O.plain(P.screens[0].text)==='Head one '&&O.plain(P.screens[1].text)==='two','a manual\'s page: its links, title, chapter, and two screens of words, the codes taken out and each cut at its own count');}
{const h=GM.historic('You are Joachim Schepke, and your Type VII B U-100 has a panther as its emblem.  Latest reports have the convoy nearly due east of your position, headed about 285 degrees.  It is August 29, 1940.');
  check(h.sub===2&&JSON.stringify(h.date)==='[1940,8,29]'&&Math.round(h.bearing*180/Math.PI)===90&&Math.round(h.course*180/Math.PI)===285,'a historic mission read from its own article: the Type VII B, 29 August 1940, the convoy east, heading 285');}
if(!CD)console.log('AOTD_CD_DIR is not set: the parts that need the CD\'s files are skipped.');
else{
  /* a copy as the page gets it: every file by its name, the CD's names read as the floppy's */
  const load=dir=>{const m=new Map();(function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory()){if(!/^(OLM|INN|INSTALL)$/i.test(f))walk(p);}else if(!m.has(R.alias(f)))m.set(R.alias(f),p);}})(dir);return m;};
  const C=load(CD),rd=(m,nm)=>m.has(nm)?new Uint8Array(fs.readFileSync(m.get(nm))):null;
  const lines=b=>Buffer.from(b).toString('latin1').replace(/\r/g,'').split('\n');
  const V=R.version(lines(rd(C,'language.txt')),new Set([...C.keys(),...(fs.existsSync(path.join(CD,'OLM'))?fs.readdirSync(path.join(CD,'OLM')).map(f=>f.toLowerCase()):[])]));
  check(V.sim==='4.30'&&V.shell==='4.8'&&V.cd&&V.olm,'the CD copy: Version 4.30 sim, 4.8 shell, with its On-Line Manual');
  const sim=R.dyn(rd(C,'aod.dyn')),sh=R.dyn(rd(C,'shellvol.dyn'));
  const get=nm=>{nm=R.alias(nm);return sim.has(nm)?sim.get(nm):sh.has(nm)?sh.get(nm):rd(C,nm);};
  const G=GM.read(get,RU.sea);check(!G.warnings.length,'every table read from the CD ('+G.warnings.join(' ')+')');
  check(G.merchants.length===11&&G.escorts.length===10&&G.warships.length===11&&G.planes.length===12&&G.patrols.length===16,'the CD\'s tables: 11 merchants, 10 escorts, 11 warships, 12 aircraft, 16 patrol areas');
  const vol=R.vol(rd(C,'shapes.vol'));check(vol.names().length===52&&vol.info('type7.dts').comp!==9,'the CD\'s shapes: the same 52, stored unpacked');
  {let ok=0;for(const nm of vol.names()){try{const S=R.shape(vol.get(nm));if(S&&S.meshes&&S.meshes.length)ok++;}catch(e){}}check(ok===52,'every one of the CD\'s shapes reads ('+ok+')');}
  check(R.articles(rd(C,'historic.lst')).length===16,'the CD has sixteen historic missions (the floppy ten)');
  /* the figures our rules take from the program, found again in the CD's (by value: its routines moved) */
  const ex=Buffer.from(rd(C,'subsim.exe')),has=b=>ex.indexOf(Buffer.from(b))>=0,i32s=a=>Buffer.from(new Int32Array(a).buffer),i16s=a=>Buffer.from(new Int16Array(a).buffer);
  check(has(i32s(RU.sea.hydrophones.reach_cm)),'the hydrophones\' table is in the CD\'s program');
  check(has(i16s(RU.sea.duds.per_period)),'so is the dud torpedoes\' table');
  /* round 9's figures found again in the CD's program by their code (the floppy's addresses in tests/aotd_play.js) */
  const hx=h=>Buffer.from(h,'hex');
  check(has(hx('81c6abeaffff'))&&has(hx('68aa0a0000'))&&has(hx('c78691000000b0b9ffff'))&&has(hx('68501affff')),'the aircraft\'s release (10 s less a throw of 5 s, the CD throwing it by its helper 0x36F10) and the bomb\'s fall and sinking are in the CD\'s program');
  check(has(hx('b800350c00'))&&has(hx('81c1a00f0000'))&&has(hx('68cc0c0000'))&&has(hx('6844040000'))&&has(hx('6850c30000'))&&has(hx('6858f8ffff')),'so are the guns\' 8 km, 40 m misses, 6 s and 2 s reloads and the aircraft\'s round');
  check(has(hx('68cccc0c00'))&&has(hx('81c1204e0000'))&&has(hx('3d00009000'))&&has(hx('6681c1dc05'))&&has(i32s(RU.damage.water.pressure)),'and the water: the pumps, 200 m, the 9/8 warning, the leak\'s base and the pressure table');
  check(has(hx('81ffc0c62d00'))&&has(hx('0500000f00'))&&has(hx('0500800700'))&&has(hx('6a07')),'and contact broken: 30 km, half an hour, every quarter hour');
  check(has([0x68,0xc9,0x77,0x03,0x00])&&has([0x81,0xc3,0xc7,0x58,0,0])&&has([0xbe,0x90,0xd0,0x03,0x00])&&has([0x66,0x81,0x7d,0xec,0xc7,0x11])&&has([0x66,0x3d,0x55,0x75]),'and the ASDIC\'s figures (22727, 227273, 250000, 25 degrees, astern)');
  {const T=[];for(let s=0;s<11;s++)for(let e=0;e<16;e++)T.push([0,0,3,0,9,0,5,2,1,0,9,4,0,6,7,10][e]);const i=ex.indexOf(Buffer.from([0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,9,0,0,0,0,0,0,0,5,0,0,0,2,0,0,0,1,0,0,0,0,0,0,0,9,0,0,0,4,0,0,0,0,0,0,0,6,0,0,0,7,0,0,0,10,0,0,0]));check(i>0,'and the escorts\' states\' table (its first row)');}
  check(has([0xb8,0x40,0x77,0x1b,0x00])||has([0xb9,0x40,0x77,0x1b,0x00]),'and the lookouts\' reach on Expert (1,800,000)');
  {const i=ex.indexOf(Buffer.from([0x75,0x00,0x66,0xc7,0x05]));check(i>0&&ex.indexOf(Buffer.from([0x5a,0x10,0x66,0xc7,0x05]))>0&&ex.indexOf(Buffer.from([0x22,0x01]))>0&&has([0x81,0xfe,0xa8,0x61,0,0]),'and the firing computer\'s errors (117, 4186, 290; 250 m)');}
  check(has([0x81,0xc6,0x20,0x03])||has([0x66,0x81,0xc6,0x20,0x03]),'and a torpedo\'s 800');
  {const T=RU.sea.tactics,hx=h=>has(Buffer.from(h,'hex'));
   check(has(i32s(T.states.flat()))&&has(i16s(T.throwers_deg))&&has(i16s(T.give_up_min.flat()))&&has(i16s(T.by_level))&&has(i16s(T.hedgehog_by_period))&&has(i32s(T.radar_cm))&&has(i16s(T.radar_size))&&has(i32s(T.horizon_cm)),'and the escorts\' tactics\' tables (states, throwers, give-up times, Combat Level shares, the ahead-thrown weapon, radar)');
   check(['c60604','c6460102','66c746026400','810600000500','68e2040000','68f4010000','6681f94006','66817ddcaa2a','817de000800200','817de000800000','b83cf6ffff','81fb9ce6ffff','b9401f0000','81feb8880000','81fec8af0000','810600001e00','8186c601000080380100'].every(hx),'and their figures in its code (throwers, charges, reloads, speeds, settings, ranges, the box\'s legs)');
   check(hx('8b831c010000b9080000008945fc99f7f98b4dfc03c18b4df83bc17d03894712'),'and the firing computer\'s cap on the guessed speed (9/8 of her top)');
   {const win=(a,h)=>ex.slice(a+0x486a,a+0x486a+0x400).indexOf(Buffer.from(h,'hex'))>=0;check(win(0x322c4,'c6432b01')&&win(0x1b3c4,'81c600400600')&&win(0x39188,'6a3e')&&win(0x39188,'6a3f')&&win(0x8774,'00800200'),'and the air cover\'s carrier group, its 4 km, its aircraft 62 and 63 and the convoy\'s 5-minute reports (in the routines matching the floppy\'s 0x2E004, 0x1A2B0, 0x36538, 0x77D0)');}
   {const at=(a,h)=>Buffer.from(ex.slice(a+0x486a,a+0x486a+h.length/2)).toString('hex')===h;
    check(at(0x2be8,'817f4470170000')&&at(0x2c4f,'817f44d0070000')&&at(0x13e79,'b8320000002b8672030000')&&at(0x150cc,'c7867203000050c30000'),'the CD\'s charge harm to the boat as the floppy\'s: 60 m, 20 m, the bottom (moved, same figures)');
    check(at(0x225fe,'c78691000000f862ffff')&&at(0x225d3,'680c81ffff')&&at(0x2248a,'c78691000000b0b9ffff')&&at(0x169a3,'0500c0506800710200')&&at(0x16501,'00400000eb05bf00c00000'),'and its ahead-thrown bombs (6.7 m/s, 325 m), a partner\'s 1.6 km to port, a box search\'s quarter turns');}
   check(['6888130000','3de0930400','3d400d0300','3da0860100','683cf6ffff','6844a70500','817b44c0971a01'].every(hx),'and the aircraft\'s attack\'s figures');}
  /* the CD's saved historic set-ups (SIM/SAVE/HISTnn.SAV), read and checked against the missions' own articles */
  {const arts=R.articles(rd(C,'historic.lst')),S=[];for(let k=0;k<16;k++)S.push(R.histSave(rd(C,'hist'+String(k).padStart(2,'0')+'.sav')));
   check(S.every(s=>s.boat&&s.date&&s.period>=0&&s.period<8)&&S[1].commander==='Topp'&&S[3].commander==='Kretschmer'&&S[10].commander==='Schepke','all sixteen saved set-ups read: the boat, the date, the part of the war, the commander (Topp, Kretschmer, Schepke ...)');
   const dated=arts.map((a,k)=>[k,GM.historic(a.text)]).filter(([k,h])=>h.date);const dd=(a,b)=>Math.abs(Date.UTC(a[0],a[1]-1,a[2])-Date.UTC(b[0],b[1]-1,b[2]))/864e5;check(dated.length>=4&&dated.every(([k,h])=>dd(S[k].date,h.date)<=1),'their dates are the articles\' own, or the night before ('+dated.map(([k,h])=>h.date.join('-')).join(', ')+')');
   const typed=arts.map((a,k)=>[k,GM.historic(a.text)]).filter(([k,h])=>h.sub!==null);check(typed.length>=10&&typed.every(([k,h])=>S[k].boat.type===h.sub),'their boats are the articles\' own types ('+typed.length+')');
   const brg=[];for(const [k,h] of arts.map((a,k)=>[k,GM.historic(a.text)])){const s=S[k];if(h.bearing===null||!s.merchants.length||!(s.boat.x||s.boat.z))continue;const cx=s.merchants.reduce((a,m)=>a+m.x,0)/s.merchants.length,cz=s.merchants.reduce((a,m)=>a+m.z,0)/s.merchants.length,d=Math.hypot(cx-s.boat.x,cz-s.boat.z);if(d>150000)continue;
     const b=Math.atan2(cx-s.boat.x,cz-s.boat.z),off=Math.abs(((b-h.bearing)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)*180/Math.PI;brg.push([k,Math.round(off)]);}
   check(brg.length>=7&&brg.filter(([k,o])=>o<=30).length>=brg.length-1,'the convoy lies where the article says from the boat, but for Kretschmer\'s (his article\'s "north" is the other boats\'; degrees off: '+brg.map(x=>x.join(':')).join(' ')+')');
   const war=S.map(s=>s.warships.map(w=>(G.warships.find(q=>q.row===w.row)||{}).name));check(/Audacity/.test(war[5].join())&&/Bogue/.test(war[8].join())&&!S[8].merchants.length,'HG.76 sails with the escort carrier Audacity, the Block Island\'s group (a Bogue class carrier) with no merchants');
   const P=SEA.create({G,mission:{kind:'historic',save:S[2],choices:{mission:2,sub:S[2].boat.type,period:S[2].period}},rules:RU,realism:{boxes:{}},seed:4}),W=P.world;
   check(W.convoy&&W.convoy.merchants.length===S[2].merchants.length&&W.convoy.escorts.length===S[2].escorts.length&&Math.abs(W.convoy.kn-S[2].convoy.kn)<.01&&P.period===S[2].period,'a historic mission set from its save: '+W.convoy.merchants.length+' merchants, '+W.convoy.escorts.length+' escorts at '+W.convoy.kn+' kn, as saved');}
  {const ps=Buffer.from(rd(C,'ps.exe'));check(ps.indexOf(i16s(RU.career.score.period_percent))>=0&&ps.indexOf(i16s(RU.realism.boxes.map(b=>b.off_percent)))>=0,'the career\'s and the realism\'s shares are in the CD\'s menus\' program');}
  /* the On-Line Manual */
  {const O=require('../aotd/aotdolm.js'),D=path.join(CD,'OLM'),m=new Map();for(const f of fs.readdirSync(D))if(/\.sct$/i.test(f))m.set(f,fs.readFileSync(path.join(D,f)));
   const L=O.library(m);check(L.count>=55&&L.chapters.length>=10&&L.chapters[0].name==='The U-boat War'&&L.chapters[0].pages[0].title==='Introduction','the manual in English: '+L.count+' articles in '+L.chapters.length+' chapters, beginning with the U-boat war\'s introduction');
   check(!L.chapters.some(c=>/appendix/i.test(c.name))&&!L.get('art35'),'Sierra\'s catalogue and another game\'s design document left out');
   const P=L.get('1');check(O.plain(P.screens[0].text).startsWith('Mistaken Identity')&&!/V$/.test(O.plain(P.screens[0].text).trim()),'the introduction\'s first screen, its words whole');
   check(O.library(m,{lang:'fr'}).count>=50&&O.library(m,{lang:'de'}).count>=50,'and in French and German');
   /* its pictures, by our own reading of RESOURCE.MAP / .000, its LZS packing and its cels */
   const M=require('../aotd/aotdmask.js'),R=O.resources(new Uint8Array(fs.readFileSync(path.join(D,'RESOURCE.MAP'))),new Uint8Array(fs.readFileSync(path.join(D,'RESOURCE.000'))));
   check(R.list(0).length===332&&R.list(1).length===30,'the manual\'s resources: 332 photographs with their cels, 30 whole screens');
   const S=O.picture(R,1,10);let blue=0;for(let i=0;i<S.rgba.length;i+=4)if(S.rgba[i+2]>S.rgba[i]+40)blue++;check(S.w===640&&S.h===480&&blue>640*480*.3,'a whole screen read: the main map, 640 by 480, mostly sea');
   const ph=O.picture(R,0,32);check(ph.w===266&&ph.h===290,'a photograph read (266 by 290)');
   const used=new Set();for(const C of L.chapters)for(const p of C.pages)for(const sc of L.get(p.id).screens)for(const x of sc.pics)used.add(x.n);
   check([...used].every(n=>M.OLM_CHECKED.has(n)),'every photograph the manual shows was looked over for Nazi symbols ('+used.size+')');
   check(M.photo(100,O.picture(R,0,100))===false&&M.photo(544,O.picture(R,0,544))===false&&M.photo(32,ph)===true&&M.photo(9999,ph)===false,'one mostly such a symbol, or not looked over, is left out; the rest masked');
   {const a=O.picture(R,0,32),before=a.rgba.slice();M.photo(32,a);let ch=0;for(let i=0;i<before.length;i++)if(before[i]!==a.rgba[i])ch++;check(ch>0&&ch<before.length*.1,'a portrait\'s cap badge and Knight\'s Cross filled from the colours round them');}}
  /* the CD's historic missions set from their articles */
  {const A=R.articles(rd(C,'historic.lst')),k=A.findIndex(a=>a.title==='Hunting Cat'),h=GM.historic(A[k].text);
   const P=SEA.create({G,mission:{kind:'historic',choices:{mission:k,sub:h.sub,period:1,bearing:h.bearing,course:h.course}},rules:RU,realism:{boxes:{}},seed:5}),W=P.world,B=W.boat,Cv=W.convoy;
   const brg=(Math.atan2(Cv.x-B.x,-(Cv.z-B.z))*180/Math.PI+360)%360;check(Math.abs(brg-90)<2&&Math.abs(Cv.base*180/Math.PI-285)<1&&P.type===2,'Hunting Cat: a Type VII B, the convoy due east ('+Math.round(brg)+'), heading 285');}
  /* the saved set-up's own course and speed of the boat (the floppy's HIST00-09 are on its install disk 3; the CD's, loose, are what a
     floppy sim plays too: seen in DOSBox, round 17); without one the player is told */
  {const s0=R.histSave(rd(C,'hist00.sav')),P=SEA.create({G,mission:{kind:'historic',save:s0,choices:{mission:0,sub:s0.boat.type,period:s0.period}},rules:RU,realism:{boxes:{}},seed:4});
   const deg=P.world.boat.heading*180/Math.PI;check(Math.abs(deg-254.5)<1.5&&Math.abs(P.world.boat.kn-12)<.1,'the Tutorial starts on the save\'s course and speed ('+Math.round(deg)+' at 12 kn; the original\'s chart read 255)');
   /* round 18: the convoy's own route in the save (+0x2B5, +0x2A7 of +0x30D) gives its course: HIST00 heads for 61 38 N 29 49 W */
   {const cv=s0.convoy,want=GM.bearing(cv.lat,cv.lon,cv.route[0][0],cv.route[0][1])*180/Math.PI,got=P.world.convoy.base*180/Math.PI;
    check(cv.route.length===4&&Math.abs(cv.route[0][0]-61.633)<.01&&Math.abs(cv.route[0][1]+29.817)<.01&&cv.leg===0&&Math.abs(got-want)<.5&&want>30&&want<50,'a historic convoy sails its saved route: HIST00\'s for 61 38 N 29 49 W, course '+Math.round(got));
    const all=[];for(let k=0;k<16;k++){const h=R.histSave(rd(C,'hist'+String(k).padStart(2,'0')+'.sav'));if(h.convoy&&h.convoy.route&&h.convoy.route.length>=4)all.push(k);}check(all.length===16,'every historic save holds its convoy\'s route ('+all.length+')');}
   const Q=SEA.create({G,mission:{kind:'historic',choices:{mission:0,sub:2,period:1}},rules:RU,realism:{boxes:{}},seed:4});check(Q.log.some(l=>/SIM\/SAVE\/HIST/.test(l.text)),'and without the save the player is told what is missing');}
  /* a mission at sea on the CD's own tables */
  const P=SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew:1,convoy:0,escort:1,time:1,weather:0,period:2}},rules:RU,realism:{boxes:{}},seed:3});
  for(let i=0;i<120;i++)P.step(1);check(P.world.convoy&&P.world.convoy.merchants.length>0&&!P.over,'a convoy encounter plays on the CD\'s tables');
  if(FL){const F=load(FL);
    const same=nm=>{const a=rd(F,nm),b=rd(C,nm);return a&&b&&Buffer.compare(Buffer.from(a),Buffer.from(b))===0;};
    check(['aod.dyn','shellvol.dyn','escort.dat','merchant.dat','torpedo.dat','sub.dat'].filter(x=>F.has(x)).every(same),'the floppy and the CD hold the same archives and tables');
    const fv=R.vol(rd(F,'shapes.vol'));check(vol.names().every(nm=>Buffer.compare(Buffer.from(fv.get(nm)),Buffer.from(vol.get(nm)))===0),'and the same 52 shapes, once unpacked');
    check(R.version(lines(rd(F,'language.txt')),new Set(F.keys())).name==='floppy','the floppy copy told apart');}
}
console.log('aotd cd: '+(bad?bad+' of '+n+' FAILED':'all '+n+' checks passed'));process.exit(bad?1:0);
