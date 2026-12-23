// Quarantine player checks, using hand-made data only (no game files). node tests/quarantine.js
const assert=require('assert');
const QR=require('../quarantine/qr.js'),QFLI=require('../quarantine/fli.js'),QEXE=require('../quarantine/qexe.js'),QA=require('../audio/voc.js');
const QF=require('../quarantine/qfares.js'),QC=require('../quarantine/qcombat.js'),QS=require('../quarantine/qshop.js'),QSC=require('../quarantine/qscreen.js');
{const Y=require('../mod/yaml.js'),R=Y.parse(require('fs').readFileSync(require('path').join(__dirname,'../rulesets/quarantine/rules.yaml'),'utf8'));Object.assign(QS.TEXTKEYS,R.shop_text);}   /* the shop texts' keys come from the ruleset */
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>8&255,v>>16&255,v>>>24&255];

// --- SPR: count, sizes, pixels; dashboard sheets are planar
{const b=new Uint8Array([2,4,2,2,1, 1,2,3,4,5,6,7,8, 9,10]);const s=QR.readSpr(b);ok(s.length===2&&s[0].w===4&&s[0].px[5]===6&&s[1].px[1]===10,'row-major SPR');
 const p=QR.readSpr(b,'WHEELSPR');ok(p[0].px[0]===1&&p[0].px[1]===3&&p[0].px[2]===5&&p[0].px[4]===2,'planar SPR: every fourth column together');
 ok(QR.PLANAR.test('CABFONT')&&QR.PLANAR.test('FONT2')&&!QR.PLANAR.test('PEDH1'),'which sheets are planar');}

// --- MAP: width, height, tiles
{const b=new Uint8Array([...u16(2),...u16(1),...u16(0x0135),...u16(0x0277)]);const m=QR.readMap(b);ok(m.w===2&&m.h===1&&m.t[1]===0x277,'MAP');}

// --- BLK: one block with one floor, one wall, styles, one object
{const floor=[0,3,0,(-1)&255,4,0, 0,0,1, 16,0,1, 16,16,1, 0,16,1];
 const wall=[1,1,...u16(64),...u16(0),...u16(64),...u16(0),...u16(0),...u16(20),...u16(0),0,0];
 const styles=[0,3, 5,7];   // 2c bytes with c=2: floor style, wall style (one group of c/... entries)
 const obj=[...u16(100),...u16(100),...u16(20),...u16(0),...u16(2),...u16(64)];
 const head=[...u16(1),...u16(1),...u16(1),...u16(1),...u16(2),...u16(1)];
 const b=new Uint8Array([...head,...floor,...wall,...styles,...obj]);let B;try{B=QR.readBlk(b);}catch(e){B=null;}
 ok(B&&B[0]&&B[0].P.length===1&&B[0].P[0].tex===3&&B[0].P[0].z===16,'BLK floor: texture and height (x4+20)');
 ok(B&&B[0].W.length===1&&B[0].W[0].dx===64&&B[0].W[0].h===64&&B[0].W[0].z===20,'BLK wall');
 ok(B&&B[0].O.length===1&&B[0].O[0].pic===2,'BLK object');}

// --- FLI: a 2x2 animation with a palette, a BRUN frame, then a delta (LC) frame
{const W=2,H=2;const chunk=(t,d)=>[...u32(6+d.length),...u16(t),...d];
 const pal=chunk(11,[...u16(1),0,2,0,0,0, 63,0,0]);              // 2 colours: black, red
 const brun=chunk(15,[0,(-2)&255,1,1, 0,2,0]);                    // row 0: literal 1,1; row 1: run 2 of 0
 const lc=chunk(12,[...u16(1),...u16(1),1,1,(-1)&255,1]);         // line 1: skip 1, run 1 of colour 1
 const frame=c=>{const body=c.flat();return [...u32(16+body.length),...u16(0xf1fa),...u16(c.length),0,0,0,0,0,0,0,0,...body];};
 const f1=frame([pal,brun]),f2=frame([lc]);const body=[...f1,...f2];
 const hdr=new Array(128).fill(0);hdr.splice(0,4,...u32(128+body.length));hdr.splice(4,2,...u16(0xaf11));hdr.splice(6,2,...u16(2));hdr.splice(8,2,...u16(W));hdr.splice(10,2,...u16(H));hdr.splice(16,4,...u32(5));
 const a=QFLI.open(new Uint8Array([...hdr,...body]));a.next();ok(a.px[0]===1&&a.px[1]===1&&a.px[2]===0&&a.pal[3]===255,'FLI first frame: colours and BRUN');
 a.next();ok(a.px[3]===1&&a.px[2]===0,'FLI delta frame');ok(Math.abs(a.speed-1000*5/70)<1e-6,'FLI speed in 1/70 s');}

// --- the program's texts: story and shop texts found by shape
{const s='junk\0\0002022 AD\nKEMO\n2047 AD\n\0ROOF GUN#SIX BARRELS#MAX. AMMO 300 ROUNDS\0';const b=new Uint8Array([...s].map(c=>c.charCodeAt(0)));
 ok(QEXE.story(b).join('|')==='2022 AD|KEMO|2047 AD|','story text');ok(QEXE.hashTexts(b).length===1,'shop texts');
 /* the goods: 21 weapon texts in the program's order, the GUNS text, 21 ammunition texts; prices from a GAME.ENC */
 const T=[{text:'ROOF MOUNTED RAIL GUN#SIX BARRELS#MAX. AMMO 300 ROUNDS'}];for(let i=1;i<21;i++)T.push({text:'WEAPON '+i+'#A#B'});T.push({text:'#GUNS#GUNS#GUNS'});
 for(let i=0;i<21;i++)T.push({text:'AMMO '+i+'#A#MAX. 10'});
 const gb=new Uint8Array(366);const w16=(o,v)=>{gb[o]=v&255;gb[o+1]=(v>>8)&255;};w16(10,549);w16(14,300);w16(16,1);w16(10+25*8,199);w16(10+25*8+4,250);w16(10+25*8+6,10);w16(0xfa+6,5);w16(0xfa+3*8,249);w16(0xfa+3*8+4,30);
 const sb=new Uint8Array(500);sb[100]=1;   /* district 1 stocks only the rail gun */
 const g=QS.goods(T,QS.readGame(gb),QS.readStock(sb),1);const rail=g.weapons.find(x=>x.slot===0),mg=g.weapons.find(x=>x.slot===25);
 ok(g.weapons.length===21&&rail.name==='ROOF MOUNTED RAIL GUN'&&rail.price===549&&rail.max===300&&rail.inStock&&!mg.inStock&&rail.ammo.name==='AMMO 0','goods from texts and GAME.ENC');
 ok(QS.ammoCost(mg,250)===25&&QS.ammoCost(rail,300)===300,'ammunition: per unit, or a dollar for every 10 bullets');
 ok(g.repair[0].unit===5,'repairs at the program\'s flat rate');}

// --- VOC sound
{const head=[...'Creative Voice File'].map(c=>c.charCodeAt(0));const b=new Uint8Array([...head,0x1a,26,0,0x0a,1,0x29,0x11, 1,...u16(6),0,156,0, 128,255,0,128, 0]);
 const v=QA.readVoc(b);ok(v&&v.rate===10000&&v.samples.length===4&&v.samples[1]>0.99&&v.samples[2]===-1,'VOC: rate and samples');}

// --- fares: XOR 0x55, names and lines, mission codes
{const t='/ GROUCH\n"RIDE?",\n"NO.",\n"YES.",\n"SLOW!",\n"THANKS.",\n"LATE!",\n/ PACKAGE A\n"70DELIVER THIS?",\n"FINE.",\n"GO.",\n"DONE.",\n"LATE."\n';
 const b=[...t].map(c=>c.charCodeAt(0)^0x55);const f=QF.parse(b);ok(f.length===2&&f[0].name==='GROUCH'&&f[0].lines.length===6&&f[0].lines[3]==='SLOW!','fare lines');
 ok(f[1].code==='70'&&f[1].lines[0]==='DELIVER THIS?','mission code');
 const tk=QF.Ticker();tk.say('passenger pickup');tk.tick(0.1);ok(tk.text==='PASSENGER PICKUP','ticker');}

// --- ENEMY.ENC: three lists ending in 99, then 21 records of five numbers
{const v=[1,2,99,3,99,4,5,99];while(v.length<70)v.push(0);for(let k=0;k<21;k++)v.push(16+k,k%4,5+k,512,10);const b=new Uint8Array(v.flatMap(x=>u16(x&65535)));
 const e=QC.readEnemies(b);ok(e.lists[0].join()==='1,2'&&e.lists[2].join()==='4,5'&&e.kinds.length===21&&e.kinds[3].hp===8&&e.kinds[0].speed===16,'enemy table');}

// --- garages: found by block number, per district
{const m={w:3,h:2,t:[0x35,0x0177,0,0,0x36,0x0235]};const b=QS.find(m,1);ok(b.length===4&&b.filter(x=>x.kind==='weapon').length===2&&b.find(x=>x.kind==='exit').tx===1&&b[1].rot===1,'garages by block and turn');}

// --- the screen: sprites with colour 0 see-through, text widths
{const can={getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})};const S=QSC.Screen(can);
 S.clear(9);S.spr({w:2,h:1,px:new Uint8Array([0,7])},0,0);ok(S.px[0]===9&&S.px[1]===7,'sprite colour 0 is see-through');
 const font=[];font[33]={w:3,h:1,px:new Uint8Array([1,1,1])};ok(S.measure(font,'AA')===8&&S.measure(font,'A A',{space:4})===12,'text width');}

// --- the ruleset parses
{const vm=require('vm'),fs=require('fs');const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../mod/yaml.js','utf8')+';this.Y=RabYaml;',ctx);
 const d=ctx.Y.parse(fs.readFileSync(__dirname+'/../rulesets/quarantine/rules.yaml','utf8'));ok(d.game==='quarantine'&&d.districts.length===6&&d.districts[0].id==='kcity'&&d.labels.pickup.length>0&&d.start.at[0]===69376,'ruleset');}

{const R=[];const b=new Uint8Array(80);const dv=new DataView(b.buffer);dv.setInt16(0,3,true);dv.setUint32(4,(10+5)*512,true);dv.setUint32(8,(2+7)*512,true);dv.setInt16(40,2,true);dv.setUint32(44,(1+5)*512,true);dv.setUint32(48,(3+7)*512,true);
 const recs=QS.readBays(b);const M={w:20,h:10,t:new Uint16Array(200)};M.t[2*20+10]=0x21;M.t[3*20+1]=0x21;const B=QS.find(M,4,Math.random,recs);
 ok(recs[0].kind==='weapon'&&recs[1].kind==='exit'&&B.find(x=>x.tx===10).kind==='weapon'&&B.find(x=>x.tx===1).kind==='exit','garage kinds from BAY?.DAT records, lined up by their offset');}
console.log('quarantine: all '+n+' checks passed');
