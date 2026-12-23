/* Doom module tests: node tests/doom.js. Hand-made data only, never the game's files. */
'use strict';
const assert=require('assert'),WAD=require('../import/doom/wad.js'),DA=require('../doom/dassets.js');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL: '+m);}};

/* a WAD made by hand: lumps given as [name, bytes] */
function wad(kind,lumps){let size=12;for(const [,b] of lumps)size+=b.length;const out=new Uint8Array(size+lumps.length*16),dv=new DataView(out.buffer);
  out.set([...kind].map(c=>c.charCodeAt(0)),0);dv.setInt32(4,lumps.length,true);let o=12;const at=[];for(const [,b] of lumps){out.set(b,o);at.push(o);o+=b.length;}
  dv.setInt32(8,o,true);lumps.forEach(([nm,b],i)=>{const d=o+i*16;dv.setInt32(d,at[i],true);dv.setInt32(d+4,b.length,true);for(let k=0;k<8&&k<nm.length;k++)out[d+8+k]=nm.charCodeAt(k);});
  return WAD.readWad(out,kind);}
const pal=new Uint8Array(768*14);for(let i=0;i<256;i++){pal[i*3]=i;pal[i*3+1]=255-i;pal[i*3+2]=7;}
const cmap=new Uint8Array(256*34);for(let m=0;m<34;m++)for(let i=0;i<256;i++)cmap[m*256+i]=Math.max(0,i-m);
/* a 3x4 picture: column 0 has a post of 2 at row 1, column 1 is empty, column 2 has two posts */
function pic(){const cols=[[ [1,[5,6]] ],[],[ [0,[9]],[2,[10,11]] ]],head=[3,0,4,0,1,0,2,0];const body=[];const offs=[];let o=8+3*4;
  for(const c of cols){offs.push(o);for(const [top,p] of c){body.push(top,p.length,0,...p,0);o+=4+p.length;}body.push(255);o+=1;}
  const b=new Uint8Array(o);b.set(head,0);offs.forEach((v,i)=>{b[8+i*4]=v&255;b[9+i*4]=v>>8;});b.set(body,8+12);return b;}
const snd=()=>{const s=[3,0,0x11,0x2b,40,0,0,0];for(let i=0;i<40;i++)s.push(i<16||i>=24?128:255);return Uint8Array.from(s);};

{const w=wad('IWAD',[['PLAYPAL',pal],['COLORMAP',cmap],['MAP01',new Uint8Array(0)],['TITLEPIC',pic()],['DSPISTOL',snd()],
   ['S_START',new Uint8Array(0)],['TROOA1',pic()],['TROOA2A8',pic()],['TROOB0',pic()],['S_END',new Uint8Array(0)],
   ['F_START',new Uint8Array(0)],['FLOOR1',new Uint8Array(4096).fill(3)],['F_END',new Uint8Array(0)]]);
 const A=DA.open([w]);
 ok(A.game==='doom2','a WAD with MAP01 is Doom II');ok(A.palettes===14&&A.palette(0)[3]===1,'fourteen palettes');ok(A.colormap()&&A.colormap()[256+5]===4,'light tables');
 const p=A.picture('TITLEPIC');ok(p&&p.w===3&&p.h===4&&p.left===1&&p.top===2,'picture size and offsets');
 ok(p.px[1*3+0]===5&&p.px[2*3+0]===6&&p.mask[0]===0,'a post starts at its row');ok(!p.mask[0*3+1]&&!p.mask[3*3+1],'an empty column stays see-through');
 ok(p.px[0*3+2]===9&&p.px[2*3+2]===10&&p.px[3*3+2]===11&&!p.mask[1*3+2],'two posts in one column');
 const S=A.sprites(),T=S.get('TROO');ok(T&&T.get('A')[0].lump==='TROOA1'&&T.get('A')[1].lump==='TROOA2A8'&&T.get('A')[7].flip,'rotations, with mirrored ones');
 ok(T.get('B').single&&T.get('B').every(r=>r.lump==='TROOB0'),'a frame with one picture for every angle');
 ok(A.flat('FLOOR1')&&A.flat('FLOOR1').px[100]===3&&!A.flat('NOPE'),'flats between their markers');
 const s=A.sound('DSPISTOL');ok(s&&s.rate===11025&&s.samples.length===8&&s.samples[0]>0.98,'a sound without its padding');
 const r=DA.rgba(p,A.palette(0),A.colormap(),1);ok(r.data[(1*3)*4]===4&&r.data[(1*3)*4+3]===255&&r.data[3]===0,'drawn through a light table, see-through kept');
 const w2=wad('PWAD',[['TITLEPIC',pic().map((v,i)=>i===8+12+4?77:v)]]);const B=DA.open([w,w2]);ok(B.picture('TITLEPIC').px[6]===77,'a later file replaces a lump');}
{const E=new Uint8Array(0),F=n=>new Uint8Array(4096).fill(n);
 const w=wad('IWAD',[['PLAYPAL',new Uint8Array(768*14)],['COLORMAP',new Uint8Array(256*34)],['F_START',E],['F1_START',E],['FA',F(1)],['F1_END',E],['F2_START',E],['FB',F(2)],['F2_END',E],['F3_START',E],['FC',F(3)],['F3_END',E],['F_END',E],['FD',F(4)]]);
 const A=DA.open([w]);ok(A.flat('FA')&&A.flat('FB')&&A.flat('FC')&&A.flat('FC').px[0]===3&&!A.flat('FD'),'flats inside nested sections (F1 to F3) are all found, and nothing after F_END');}
{let e=null;try{DA.open([wad('PWAD',[['X',new Uint8Array(4)]])]);}catch(x){e=x;}ok(e&&/PLAYPAL/.test(e.message),'without the base game, says which file is missing');}
ok(DA.decodePicture(new Uint8Array(6))===null&&DA.decodePicture(Uint8Array.from([0,1,1,0,0,0,0,0]))===null,'a damaged picture is refused, not thrown');
/* the line table: every moving-room special the map reader knows has an entry saying how far and how fast */
{const Y=require('../mod/yaml.js'),L=Y.parse(require('fs').readFileSync(__dirname+'/../rulesets/doom/lines.yaml','utf8'));const has={floor:'floors',ceiling:'ceilings',crusher:'crushers',stairs:'stairs'};
 const ids=new Set();let dup=0;for(const k of ['doors','floors','ceilings','crushers','stairs','lights'])for(const e of L[k]){if(ids.has(e.id))dup++;ids.add(e.id);}ok(!dup,'no special is listed twice in lines.yaml');
 const miss=[];for(let sp=1;sp<200;sp++){const d=WAD.describe({format:'doom',game:'doom',things:[],sectors:[{special:0,tag:1,floorTex:'F',ceilTex:'C'}],lines:[{special:sp,tag:1,front:0,back:-1,flags:0}],sides:[{sector:0}],vertices:[],warnings:[]}).actions[0];
  if(d&&has[d.action]&&!L[has[d.action]].some(e=>e.id===sp))miss.push(sp);}
 ok(!miss.length,'every floor, ceiling, crusher and stairs special has a table entry'+(miss.length?' (missing '+miss+')':''));
 ok(L.damage_floors.find(e=>e.special===7).damage===5&&L.damage_floors.find(e=>e.special===16).damage===20,'hurting floors: 5 and 20');}
/* music: a hand-made MUS song and GENMIDI bank */
{const MU=require('../audio/mus.js');
 const ev=[0x10|0x80,60|0x80,90,35,  0x00|0x80,60,70,  0x1F|0x00,36|0x80,127, 0x0F|0x80,36,1, 0x60];   /* note on (vol 90) wait 35; release wait 70; drum on; drum off wait 1; end */
 const h=[0x4D,0x55,0x53,0x1A,ev.length,0,16,0,1,0,0,0,0,0,0,0];const s=MU.readMus(Uint8Array.from(h.concat(ev)));
 const notes=s.events.filter(e=>e.kind==='note');ok(notes.length===2&&notes[0].a===60&&notes[0].b===90&&Math.abs(notes[0].dur-0.25)<1e-9,'a MUS note keeps its volume and lasts until its release (35 ticks at 140 a second)');
 ok(notes[1].ch===9&&Math.abs(notes[1].t-105/140)<1e-9,'MUS channel 15 is the drums (MIDI channel 9), timed after both waits');
 let e=null;try{MU.readMus(new Uint8Array(20));}catch(x){e=x;}ok(e&&/not a MUS/.test(e.message),'a file that is not MUS is refused with a reason');
 const g=new Uint8Array(8+175*36+175*32);g.set([...'#OPL_II#'].map(ch=>ch.charCodeAt(0)));const o=8+29*36;g.set([0,0,128,0, 0x21,0xF1,0xFF,0,0x40,0x10,0x0A, 0x51,0xF0,0xFF,1,0x80,0x05,0, 0xFE,0xFF],o);
 const d=8+128*36;g.set([1,0,128,26],d);const B=MU.readGenmidi(g);const I=B.get(29);
 ok(I.mod[0]===0x21&&I.mod[1]===(0x40|0x10)&&I.mod[2]===0xF1&&I.car[1]===(0x80|0x05)&&I.fbc===0x0A,'GENMIDI: registers in the Miles bank order, key scale and level joined');
 ok(I.transpose===-2+12&&B.get(127*256+35).transpose===26+12,'GENMIDI: note offset and fixed drum notes, an octave up as DMX plays them');}
/* damaged files, as the review standard asks: empty, cut at every header byte, counts at their largest, random bytes.
   Each must end quickly, in words or with a result, never a hang or a raw error */
{const MU=require('../audio/mus.js');let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/4294967296;
 const tries=(name,f,base)=>{let raw=0,slow=0;const t0=Date.now();const cases=[new Uint8Array(0)];for(let i=0;i<Math.min(64,base.length);i++)cases.push(base.slice(0,i));
   const big=base.slice();for(let i=4;i<Math.min(16,big.length);i++)big[i]=255;cases.push(big);
   for(let k=0;k<300;k++){const x=base.slice();for(let j=0;j<4;j++)x[(rnd()*x.length)|0]=(rnd()*256)|0;cases.push(x);}
   for(const x of cases){const t=Date.now();try{f(x);}catch(e){if(!(e instanceof Error)||!/[a-z] [a-z]/i.test(e.message)||e instanceof TypeError||e instanceof RangeError)raw++;}if(Date.now()-t>1000)slow++;}
   ok(!raw&&!slow&&Date.now()-t0<20000,name+': '+cases.length+' damaged files end quickly, any error in words'+(raw?' ('+raw+' raw errors)':'')+(slow?' ('+slow+' slow)':''));};
 const song=Uint8Array.from([0x4D,0x55,0x53,0x1A,12,0,16,0,1,0,0,0,0,0,0,0, 0x90,60|0x80,90,35, 0x80,60,70, 0x1F,36|0x80,127, 0x60,0,0]);
 tries('MUS songs',x=>MU.readMus(x),song);
 const g=new Uint8Array(8+175*36+175*32);g.set([...'#OPL_II#'].map(ch=>ch.charCodeAt(0)));for(let i=8;i<g.length;i++)g[i]=(i*31)&255;
 tries('GENMIDI banks',x=>MU.readGenmidi(x),g);
 const pic=Uint8Array.from([2,0,2,0,0,0,0,0, 16,0,0,0, 21,0,0,0, 0,2,0,5,6,0,255, 0,1,0,7,0,255]);
 tries('Doom pictures',x=>DA.decodePicture(x,'T'),pic);}
console.log(bad?bad+' of '+n+' checks failed':'doom: all '+n+' checks passed');process.exitCode=bad?1:0;
