/* The original's own saved games, read into ours and written back: XEENnn.WOX with DARKnn.WOX (World of Xeen's two halves), XEENnn.SAV and DARKnn.SAV (the floppy versions'), SWRDnn.SAV
   (Swords of Xeen). Our own code. What each byte is was read by us from the CD's program (WORLD/XEEN.DAT, segment:offset) and seen in saves made in DOSBox; FORMATS.md has it all.
     a new game's maps out of the .CC 07ff:1324     a new game 1813:3349     save 1813:13d2, 07ff:1288     the two halves 07ff:0047, 0210, 0373     a map put away 1b98:55b4
     tests, gifts and where they live 1b98:05ee, 0fcc     the smiths' goods 3128:0aa0, 2b95:16a2     spells on the party 2964:2116 to 215a     squares on the map 09cc:2c92
   A save is the .CUR archive with the party and the maps as they are now. So: ours = the difference between a save and a new game's .CUR, and a file = that .CUR with ours put in.
   Every byte a save had that we have no name for is kept beside our game (P.orig, only what differs from the player's own files), and a field is written back only when it has changed since.
   That is why a save brought in and written out again, with nothing played in between, is the same file byte for byte.

     XeenWox.start(cc,which)            a new game's .CUR out of an archive's first parts ('clouds', 'dark', 'swords'), or null
     XeenWox.look(bytes,name)           {which, name, side, mark, war, level, map} of a save, or {error} in words
     XeenWox.bring(files,base,o)        files and base: {clouds, dark, swords} bytes (a save's, and a new game's)     -> {game, notes} or {error}     game: what main.js's loadSave takes
     XeenWox.write(game,base,o)         -> {files:[{name, bytes, which}], stays:[words]}     stays: what the original's file cannot hold, to be told before anything is written
       o: {have:['clouds','dark'], school(cls) -> spell names in the book's order, number, name, ext:'WOX'|'SAV', rnd(a,b), items:{weapons:n, ...}}
   No page in it. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,X=node?require('./xeen.js'):root.XEEN,Ed=node?require('./edits.js'):root.XeenEdits,H=node?require('./health.js'):root.XeenHealth,G=node?require('./goods.js'):root.XeenGoods,T=node?require('../lib/text.js'):root.RabText;
const HERO=354,HEROES=30,NAM=0xc848,MAX=4<<20;   /* NAM: 'maze.nam', the save's own name (20 letters at most), the side the party is on (29) and the mark its two halves share (30) */
const LETTERS=Array.from({length:256},(_,i)=>i>31?T.decode([i],'cp437'):'');
const s8=v=>v>127?v-256:v,clampTo=(v,a,b)=>Math.max(a,Math.min(b,Math.round(Number(v)||0)));
/* ---------- the file: a .CUR archive ---------- */
function open(bytes,name){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes||0),nm=name||'This file',no=t=>({error:nm+' '+t});
 if(b.length<300)return no('is too small to be a saved game of Xeen.');if(b.length>MAX)return no('is too large to be a saved game of Xeen.');
 const n=b[0]|b[1]<<8;if(!n||n>1000||2+n*8>b.length)return no('is not a saved game of Xeen.');
 const at=new Map();let k=0xAC,cut=0;const ix=new Uint8Array(n*8);for(let i=0;i<ix.length;i++){const v=b[2+i];ix[i]=(((v<<2|v>>>6)&255)+k)&255;k=(k+0x67)&255;}
 for(let i=0;i<n;i++){const o=i*8,id=ix[o]|ix[o+1]<<8,pos=ix[o+2]|ix[o+3]<<8|ix[o+4]<<16,size=ix[o+5]|ix[o+6]<<8;if(pos+size>b.length)cut++;else if(pos<2+n*8)cut+=1000;at.set(id,{pos,size});}
 const C=['maze.chr','maze.pty'].map(f=>at.get(X.nameId(f))),N=at.get(NAM);if(!C[0]||!C[1]||!N)return no('is not a saved game of Xeen.');
 if(cut>=1000)return no('is damaged: its list of parts makes no sense.');if(cut)return no('is cut short: '+cut+' of its '+n+' parts are missing.');
 if(C[0].size!==HERO*HEROES||C[1].size<812||N.size!==31)return no('is damaged: its party is not whole.');
 return {bytes:b,at,n,get:f=>{const e=at.get(typeof f==='number'?f:X.nameId(f));return e?b.subarray(e.pos,e.pos+e.size):null;}};}
/* which half it is: by the party's own file (Clouds keeps 812 bytes, Darkside 1,530, its floppy version and Swords 1,528), and by the maps: Swords' end at 99 */
const which=(c,name)=>{const n=c.get('maze.pty').length;return n===1530?'dark':n===812?'clouds':n!==1528?/^dark/i.test(name||'')?'dark':/^swrd/i.test(name||'')?'swords':'clouds':[...Array(100).keys()].some(i=>c.at.has(X.nameId(X.mazeName(100+i)+'.dat')))?'dark':'swords';};
const text=(b,o,n)=>T.cstr(b,o,'cp437',n);
function look(bytes,name){const c=open(bytes,name);if(c.error)return c;const w=which(c,name),nam=c.get(NAM),pty=c.get('maze.pty'),chr=c.get('maze.chr');let level=0;const n=Math.min(8,pty[0]);
 if(!n)return {error:(name||'This file')+' has nobody in its party.'};
 for(let i=0;i<n;i++){if(pty[2+i]>=HEROES)return {error:(name||'This file')+' is damaged: its party names a hero who is not there.'};if(!X.readCharacter(chr,pty[2+i]))return {error:(name||'This file')+' is damaged: one of its heroes has no name.'};level=Math.max(level,chr[pty[2+i]*HERO+35]+s8(chr[pty[2+i]*HERO+36]));}
 return {which:w,name:text(nam,0,28).trim(),side:w==='swords'?'swords':nam[29]?'dark':'clouds',mark:nam[30],war:pty[27]?1:0,level,map:pty[13]};}
/* (game) 07ff:1324: a new game's .CUR lies at the head of the archive, as its first five parts (Clouds) or six, one behind the other */
const made=new WeakMap();
function start(cc,w){if(!cc||cc.length<100)return null;if(made.has(cc)&&made.get(cc).w===w)return made.get(cc).b;const n=cc[0]|cc[1]<<8,parts=w==='clouds'?5:6;let size=0,k=0xAC;
 for(let i=0;i<parts*8;i++){const v=cc[2+i],q=(((v<<2|v>>>6)&255)+k)&255;k=(k+0x67)&255;if(i%8===5)size+=q;if(i%8===6)size+=q<<8;}
 const at=2+n*8;let out=null;if(n>parts&&at+size<=cc.length){const b=cc.slice(at,at+size);for(let i=0;i<b.length;i++)b[i]^=0x35;const c=open(b);if(!c.error&&which(c)===w)out=b;}
 made.set(cc,{w,b:out});return out;}
/* ---------- the difference between two files, as text: copy so many bytes from there, then put these in ---------- */
const b64=u=>{if(typeof Buffer!=='undefined')return Buffer.from(u).toString('base64');let s='';for(let i=0;i<u.length;i+=4096)s+=String.fromCharCode(...u.subarray(i,i+4096));return btoa(s);};
const unb64=s=>{if(typeof Buffer!=='undefined')return new Uint8Array(Buffer.from(s,'base64'));const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u;};
function delta(a,b){const out=[],num=v=>{while(v>127){out.push(v&127|128);v=Math.floor(v/128);}out.push(v);},W=8;let p=0,from=0;const put=[];
 const flush=(src,len)=>{num(put.length);for(const v of put)out.push(v);put.length=0;num(src);num(len);};
 if(a.length===b.length){while(p<b.length){let n=0;while(p+n<b.length&&a[p+n]===b[p+n])n++;if(n>=6||p+n===b.length){flush(p,n);p+=n;}else if(n){for(let i=0;i<n;i++)put.push(b[p++]);}if(p<b.length)put.push(b[p++]);}if(put.length)flush(0,0);return b64(new Uint8Array(out));}
 const key=(u,o)=>{let h=0;for(let i=0;i<W;i++)h=Math.imul(h,31)+u[o+i]|0;return h;},seen=new Map();for(let i=0;i+W<=a.length;i++){const h=key(a,i);if(!seen.has(h))seen.set(h,[i]);else{const L=seen.get(h);if(L.length<12)L.push(i);}}
 const run=(i,j)=>{let n=0;while(i+n<a.length&&j+n<b.length&&a[i+n]===b[j+n])n++;return n;};
 while(p<b.length){let best=from<a.length?run(from,p):0,src=from;if(best<32&&p+W<=b.length)for(const i of seen.get(key(b,p))||[]){const n=run(i,p);if(n>best){best=n;src=i;}}
  if(best>=6){flush(src,best);p+=best;from=src+best;}else{put.push(b[p++]);from++;}}
 if(put.length)flush(0,0);return b64(new Uint8Array(out));}
function patch(a,d){const u=unb64(String(d)),out=new Uint8Array(MAX);let p=0,o=0;const num=()=>{let v=0,m=1;for(;;){if(p>=u.length)throw new Error('cut');const c=u[p++];v+=(c&127)*m;if(c<128)return v;m*=128;if(m>1e12)throw new Error('number');}};
 while(p<u.length){const n=num();if(p+n>u.length||o+n>MAX)throw new Error('cut');out.set(u.subarray(p,p+n),o);p+=n;o+=n;const s=num(),l=num();if(s+l>a.length||o+l>MAX)throw new Error('place');out.set(a.subarray(s,s+l),o);o+=l;}return out.slice(0,o);}
const print=b=>{let h=0x811c9dc5,g=b.length>>>0;for(let i=0;i<b.length;i++){h=Math.imul(h^b[i],0x01000193)>>>0;g=Math.imul(g^b[i]^(i&255),0x5bd1e995)>>>0;}return h.toString(36)+g.toString(36);};
/* ---------- a hero's 354 bytes ---------- */
const CATS=['weapons','armour','jewellery','other'],RES=[0,4,2,6,8,10];   /* the scripts' order of resistances against the record's */
function readHero(chr,k){const m=X.readCharacter(chr,k);if(!m)return null;const o=k*HERO,b=chr;
 m.cond={};H.NAMES.forEach((n,i)=>{if(b[o+323+i])m.cond[n]=b[o+323+i];});m.tmp={};for(let i=0;i<7;i++)if(b[o+21+i*2])m.tmp[i]=b[o+21+i*2];RES.forEach((q,i)=>{if(b[o+312+q])m.res[58+i]=b[o+312+q];});
 m.acTemp=s8(b[o+34]);m.levelTemp=s8(b[o+36]);m.ageAdd=b[o+38];if(b[o+160])m.beacon={key:b[o+310]?'dark':'clouds',map:b[o+160],x:s8(b[o+161]),y:s8(b[o+162])};if(b[o+66])m.arena=b[o+66];return m;}
const le=(v,n)=>Array.from({length:n},(_,i)=>Math.floor(v/Math.pow(256,i))&255),int16=v=>le(v<0?v+65536:v,2);
/* as fields: [place, bytes]. The same list, in the same order, for every hero, so that two can be compared field by field. o.fresh: a hero the file has never had */
function heroFields(m,o,say){const F=[],put=(at,...v)=>F.push([at,v.flat()]),by=(at,v,w,lo=0,hi=255)=>{const n=Number(v)||0,c=clampTo(n,lo,hi);if(c!==Math.round(n)&&w)say(m.name+': '+w+' '+n+' goes down as '+c+'.');put(at,c&255);},on=v=>v===true?1:v;
 const nm=[...String(m.name)].map(c=>{const i=LETTERS.indexOf(c);if(i<0)say(m.name+': a letter the game has not.');return i<0?63:i;});if(nm.length>15)say(m.name+': a name keeps 15 letters.');put(0,Array.from({length:16},(_,i)=>i<15&&nm[i]||0));
 put(16,m.female?1:0);by(17,X.RACES.indexOf(m.race));put(18,m.townSide==='dark'?1:0);by(19,X.CLASSES.indexOf(m.cls));
 for(let i=0;i<7;i++){by(20+i*2,(m.stats&&m.stats[i]||{}).value,X.STATS[i]);by(21+i*2,(m.tmp||{})[i]);}
 by(34,m.acTemp,'',-128,127);by(35,m.level,'level');by(36,m.levelTemp,'',-128,127);by(37,m.bornDay||1);by(38,m.ageAdd);
 for(let i=0;i<18;i++)put(39+i,m.skills&&m.skills[i]?1:0);
 const A=Array(64).fill(0);for(const a of m.awards||[]){const i=a===73?62:a===81?63:a%64;if(a>=0&&a<128)A[i]|=a>=64?16:1;}A[9]=clampTo(m.arena||((m.awards||[]).includes(9)?1:0),0,255);put(57,A);   /* (game) 345e:1dfe: two to a byte, 73 and 81 in the last two; the ninth counts the Warzone's rounds */
 const L=o.school&&o.school(m.cls)||[],book=Array(39).fill(0);if(m.spells&&L.length){for(const n of m.spells){const i=L.indexOf(n);if(i>=0)book[i]=1;else say(m.name+': the spell '+n+'.');}}else (m.book||[]).forEach((v,i)=>{if(i<39)book[i]=v?1:0;});put(121,book);
 const B=m.beacon&&m.beacon.map?o.whole(m.beacon):null;put(160,B?[B.map&255,B.x&255,B.y&255]:[0,0,0]);put(310,B&&B.key==='dark'?1:0);if(o.fresh)put(163,L.length?1:0);
 const r=m.quick?L.indexOf(m.quick):-1;put(164,r>=0?r:m.ready==null?255:m.ready&255);put(165,m.quickDo&255);
 CATS.forEach((c,i)=>{const S=(m.gear||[]).filter(g=>g.cat===c).slice(0,9),out=[];for(let j=0;j<9;j++){const g=S[j];if(!g){out.push(0,0,0,0);continue;}const p=g.worn?G.place(g)||g.worn:0;out.push(g.mat&255,g.id&255,g.v?g.bonus&255:c==='other'?g.bonus&255:0,p&255);}put(166+i*36,out);});
 RES.forEach((q,i)=>{by(311+q,(m.res||{})[52+i]);by(312+q,(m.res||{})[58+i]);});H.NAMES.forEach((n,i)=>by(323+i,on((m.cond||{})[n])));
 put(340,clampTo(m.town,0,65535)&255,clampTo(m.town,0,65535)>>8);put(342,int16(clampTo(m.hp,-32768,32767)));put(344,int16(clampTo(m.sp,-32768,32767)));put(346,le(clampTo(m.born,0,65535),2));put(348,le(clampTo(m.exp,0,4294967295),4));return F;}
/* ---------- the party's own file ---------- */
const bit=(b,o,i)=>!!(b[o+(i>>3)]&0x80>>(i&7)),bitsOf=(b,o,n)=>{const s=new Set();for(let i=0;i<n;i++)if(o+(i>>3)<b.length&&bit(b,o,i))s.add(i);return s;},bitBytes=(s,n)=>{const a=Array(n>>3).fill(0);for(const v of s||[])if(v>=0&&v<n)a[v>>3]|=0x80>>(v&7);return a;};
const WARES={clouds:28,dark:832},BUFF={levitate:18,water:22,bless:23,shield:24,holy:25,hero:26},RESIST={fire:624,electricity:626,cold:628,poison:630};
const itemBase=sw=>sw?88:82;   /* the first quest thing's number; 85 of them, a count for each from 747 */
function readPty(b,sw){const w=o=>b[o]|b[o+1]<<8,d=o=>(w(o)+w(o+2)*65536),P={food:w(618),day:w(612),year:w(614),minutes:Math.min(1439,w(616)),gold:d(638),gems:d(642),bank:d(646),bankGems:d(650),playedMs:d(654)*1000,rested:!!b[658],war:b[27]?1:0,light:w(620),eye:b[21],wizardEye:b[20],corner:!!b[19],buffs:{},won:{},marks:new Map(),qcount:{}};
 for(const k in BUFF)if(b[BUFF[k]])P.buffs[k]=b[BUFF[k]];for(const k in RESIST)if(w(RESIST[k]))P.buffs[k]=w(RESIST[k]);
 P.marks.set(0x14,bitsOf(b,659,512));P.marks.set(0x67,bitsOf(b,723,128));P.marks.set(0x68,bitsOf(b,739,64));const Q=new Set();for(let i=0;i<85;i++)if(747+i<b.length&&b[747+i]){Q.add(itemBase(sw)+i);P.qcount[itemBase(sw)+i]=b[747+i];}P.marks.set(0x15,Q);
 if(sw){if(w(608)||w(606))P.won.swords=true;}else{if(w(604))P.won.clouds=true;if(w(606))P.won.dark=true;if(w(608))P.won.world=true;}
 P.smiths={};for(const k in WARES)P.smiths[k]=[0,1,2,3].map(s=>Object.fromEntries(CATS.map((cat,c)=>{const L=[];for(let i=0;i<9;i++){const q=WARES[k]+c*144+i*16+s*4;if(q+3<b.length&&(cat==='other'?b[q]:b[q+1]))L.push({cat,mat:b[q],id:b[q+1],bonus:b[q+2],worn:0,v:2});}return [cat,L];})));
 return P;}
function ptyFields(d,P,ids,o,say){const F=[],put=(at,...v)=>F.push([at,v.flat()]),sw=d.side==='swords',n=ids.length,num=(at,v,len,w)=>{const top=Math.pow(256,len)-1,q=Number(v===true?1:v)||0,c=clampTo(q,0,top);if(w&&c!==Math.round(q))say(w+' '+q+' goes down as '+c+'.');put(at,le(c,len));};
 put(0,n,n,...Array.from({length:8},(_,i)=>i<n?ids[i]:255));put(10,d.dir&3,d.lx&255,d.ly&255,d.map&255);
 for(const k in BUFF)num(BUFF[k],(P.buffs||{})[k],1);num(20,P.wizardEye?P.wizardEye:0,1);num(21,P.eye?P.eye:0,1);put(19,P.corner?1:0);put(27,P.war?1:0);
 num(612,P.day||1,2);num(614,P.year,2);num(616,P.minutes==null?480:P.minutes,2);num(618,P.food,2,'Food');num(620,P.light,2);for(const k in RESIST)num(RESIST[k],(P.buffs||{})[k],2);
 num(638,P.gold,4,'Gold');num(642,P.gems,4,'Gems');num(646,P.bank,4,'Gold in the bank');num(650,P.bankGems,4,'Gems in the bank');num(654,(P.playedMs||0)/1000,4);put(658,P.rested?1:0);
 const W=P.won||{};if(sw)num(608,W.swords?1:0,2);else{num(604,W.clouds?1:0,2);num(606,W.dark?1:0,2);num(608,W.world?1:0,2);}
 const M=k=>(P.marks&&P.marks.get&&P.marks.get(k))||new Set();put(659,bitBytes(M(0x14),512));put(723,bitBytes(M(0x67),128));put(739,bitBytes(M(0x68),64));
 const Q=M(0x15),b0=itemBase(sw);for(let i=0;i<85;i++){const v=b0+i,c=Q.has(v)?Math.max(1,(P.qcount||{})[v]|0):0;if(c>255)say('A quest thing counts to 255 at most.');put(747+i,Math.min(255,c));}for(const v of Q)if(v>=b0+85)say('A quest thing of ours, number '+v+'.');
 for(const k in WARES)CATS.forEach((cat,c)=>{const out=Array(144).fill(0);(P.smiths&&P.smiths[k]||[]).slice(0,4).forEach((S,s)=>(S[cat]||[]).slice(0,9).forEach((g,i)=>{const q=i*16+s*4;out[q]=g.mat&255;out[q+1]=g.id&255;out[q+2]=g.bonus&255;}));put(WARES[k]+c*144,out);});
 return F;}
/* ---------- the maps ---------- */
const SEEN=860,off=v=>v<=-100;
/* a side's maps as readSide makes them, with what this needs besides; kept for each file, and copied before anything is changed */
const sidesRead=new WeakMap();function sideOf(bytes){if(!sidesRead.has(bytes))sidesRead.set(bytes,X.readSide(null,X.readCC(bytes,'x.CUR'),''));return sidesRead.get(bytes);}
const copy=S=>new Map([...S.mazes].map(([id,m])=>[id,Object.assign({},m,{wall:m.wall.slice(),cell:m.cell.slice(),mob:m.mob&&Object.assign({},m.mob,{objects:m.mob.objects.map(o=>({...o})),monsters:m.mob.monsters.map(o=>({...o})),wallItems:m.mob.wallItems.map(o=>({...o}))})})]));
/* what a script runs by: each line's place in the file, and its command */
function lines(b){const L=[];let p=0;while(b&&p<b.length){const n=b[p];if(n<5||p+1+n>b.length)break;L.push({at:p+5,x:s8(b[p+1]),y:s8(b[p+2]),dir:b[p+3],line:b[p+4],op:b[p+5],rest:b.subarray(p+6,p+1+n).join()});p+=1+n;}return L;}
/* the lines of our files against a save's: for each of ours its counterpart, or nothing. A save of the floppy version on the CD's files, or the other way round, has the same scripts but
   for the spoken lines (60) the CD put in, by which its lines are numbered on: there they are matched in their order, square by square, and only where nearly all of it agrees */
function pair(a,b){const out=new Array(a.length),squares=L=>{const m=new Map();L.forEach((l,i)=>{const k=l.x+','+l.y;if(!m.has(k))m.set(k,[]);m.get(k).push(i);});return m;},A=squares(a),B=squares(b);
 for(const [k,I] of A){const J=B.get(k);if(!J)continue;if(I.length===J.length&&I.every((i,n)=>{const p=a[i],q=b[J[n]];return p.dir===q.dir&&p.line===q.line&&p.rest===q.rest;})){I.forEach((i,n)=>{out[i]=J[n];});continue;}
  const I2=I.filter(i=>a[i].op!==60),J2=J.filter(j=>b[j].op!==60);if(I2.length!==J2.length||!I2.every((i,n)=>a[i].dir===b[J2[n]].dir))continue;const agree=I2.filter((i,n)=>b[J2[n]].op===a[i].op).length;if(agree*2<I2.length&&J2.some(j=>b[j].op!==0))continue;I2.forEach((i,n)=>{out[i]=J2[n];});}
 return out;}
/* what differs between a save's maps and a new game's, as the changes our page keeps */
function bringMaps(k,c,base,P,done){const S=sideOf(base),B=open(base),N=new Map();P.edits=P.edits||[];P.killed=P.killed||new Set();P.spawned=P.spawned||new Map();P.opened=P.opened||new Set();P.seen=P.seen||{};
 for(const [id,m] of S.mazes){const nm=X.mazeName(id),b=c.get(nm+'.dat');if(!b||b.length<892)continue;const t=X.readMaze(b,id);if(!t)continue;N.set(id,b);const add=e=>P.edits.push(Object.assign({side:k,maze:id},e));
  for(let i=0;i<256;i++){const x=i&15,y=i>>4;if(t.wall[i]!==m.wall[i])add({kind:'sq',x,y,val:t.wall[i]});if((t.cell[i]^m.cell[i])&0x7f)add({kind:'cell',x,y,val:t.cell[i]&0x7f});if(t.cell[i]&~m.cell[i]&0x80)P.opened.add(k+':'+id+':'+x+','+y);}
  const q=c.get(nm+'.mob'),u=q&&X.readMob(q);if(u&&m.mob){m.mob.objects.forEach((o,i)=>{const v=u.objects[i];if(!v)return;if(v.x!==o.x||v.y!==o.y)add({kind:'obj',i,x:v.x,y:v.y});if(v.i!==o.i&&v.i<16)add({kind:'slot',i,val:v.i});});
   m.mob.wallItems.forEach((o,i)=>{const v=u.wallItems[i];if(v&&(v.x!==o.x||v.y!==o.y))add({kind:'wobj',i,x:v.x,y:v.y});});
   m.mob.monsters.forEach((o,i)=>{const v=u.monsters[i],key=k+':'+id+':'+i;if(!v||(v.x===o.x&&v.y===o.y))return;if(off(v.x)||off(v.y)){if(!off(o.x)&&!off(o.y))P.killed.add(key);}else P.spawned.set(key,{id,i,x:v.x,y:v.y});});}
  /* lines of a script turned into another command, or the whole square's into nothing */
  const ev=c.get(nm+'.evt'),eb=B.get(nm+'.evt');if(ev&&eb){const was=lines(eb),now=lines(ev),to=pair(was,now),sq=new Map();was.forEach((l,i)=>{const at=l.x+','+l.y;if(!sq.has(at))sq.set(at,[]);if(to[i]!==undefined)sq.get(at).push([l,now[to[i]]]);});
   for(const [at,L] of sq){const ch=L.filter(([a,n])=>n.op!==a.op);if(!ch.length)continue;if(L.every(([,n])=>n.op===0)){done.push(k+':'+id+':'+at);continue;}for(const [a,n] of ch)done.push(k+':'+id+':'+at+'#'+a.dir+'#'+a.line+'='+n.op);}}}
 /* the squares the party has stood on, for each area as the page keeps them: one bit each, from its first map's corner */
 for(const a of S.areas){const out=new Uint8Array(Math.ceil(a.w*a.h/8));let any=false;for(const z of a.mazes){const b=N.get(z.id);if(!b)continue;for(let i=0;i<256;i++)if(bit(b,SEEN,i)){const q=(z.gy*16+(i>>4))*a.w+z.gx*16+(i&15);out[q>>3]|=1<<(q&7);any=true;}}if(any)P.seen[k+':'+a.id]=b64(out);}}
/* a side's maps as a game of ours has them, and everything about them that a save holds: fields for .dat and .mob, commands for .evt */
function mapFields(k,base,P,done,say){const S=sideOf(base),B=open(base),M=copy(S),out=new Map();for(const e of P.edits||[])if(e.side===k)Ed.apply(M,e);
 const killed=P.killed||new Set(),sp=P.spawned||new Map(),opened=new Set(P.opened||[]),sq=new Map(),seen=new Map();
 for(const d of done){const m=/^(\w+):(\d+):(-?\d+,-?\d+)(?:#(\d)#(\d+)=(\d+))?(~old)?$/.exec(d);if(!m||m[1]!==k)continue;if(m[7]){say('A script on map '+m[2]+' that an older version of ours had put to sleep.');continue;}const id=+m[2];if(!sq.has(id))sq.set(id,{all:new Set(),one:new Map()});if(m[4]===undefined)sq.get(id).all.add(m[3]);else sq.get(id).one.set(m[3]+','+m[4]+','+m[5],+m[6]);}
 for(const a of S.areas){const t=(P.seen||{})[k+':'+a.id];if(typeof t!=='string'||!/^[A-Za-z0-9+\/]*=*$/.test(t))continue;const u=unb64(t);for(const z of a.mazes){const s=new Set();for(let i=0;i<256;i++){const q=(z.gy*16+(i>>4))*a.w+z.gx*16+(i&15);if(u[q>>3]>>(q&7)&1)s.add(i);}seen.set(z.id,s);}}
 for(const [id,m] of M){const nm=X.mazeName(id),dat=[],mob=[],evt=new Map(),s=seen.get(id)||new Set();
  for(let i=0;i<256;i++)dat.push([i*2,[m.wall[i]&255,m.wall[i]>>8]]);for(let i=0;i<256;i++)dat.push([512+i,[opened.has(k+':'+id+':'+(i&15)+','+(i>>4))?m.cell[i]|0x80:m.cell[i]]]);dat.push([SEEN,bitBytes(s,256),'or']);
  if(m.mob){m.mob.objects.forEach((o,i)=>mob.push([0,i,[o.x&255,o.y&255,o.i&255]]));m.mob.monsters.forEach((o,i)=>{const key=k+':'+id+':'+i,v=killed.has(key)?{x:-128,y:-128}:sp.get(key)||o;mob.push([1,i,[v.x&255,v.y&255]]);});m.mob.wallItems.forEach((o,i)=>mob.push([2,i,[o.x&255,o.y&255]]));}
  const Q=sq.get(id);if(Q)lines(B.get(nm+'.evt')).forEach((l,i)=>{const at=l.x+','+l.y,v=Q.all.has(at)?0:Q.one.get(at+','+l.dir+','+l.line);if(v!==undefined)evt.set(i,v);});
  out.set(id,{dat,mob,evt});}
 return out;}
/* (game) a town or dungeon of several parts is one map to the program, the first of them, with squares up to 31: the others hold walls and nothing else. Ours counts from each part's own corner */
function whole(bytes,at){if(!bytes||!at||!at.map)return at;for(const a of sideOf(bytes).areas){const z=a.mazes.find(z=>z.id===at.map);if(!z||a.outdoors||a.mazes.length<2)continue;const m=a.mazes.reduce((p,q)=>q.id<p.id?q:p),x=(z.gx-m.gx)*16+at.x,y=(z.gy-m.gy)*16+at.y;return x<0||y<0||x>31||y>31?at:Object.assign({},at,{map:m.id,x,y});}return at;}
/* ---------- a save into our game ---------- */
const HOME={clouds:{map:28,x:18,y:4,dir:0},dark:{map:29,x:25,y:21,dir:0},swords:{map:49,x:7,y:0,dir:0}};   /* where a new game begins, in the files themselves */
/* T: {clouds, dark, swords} the save's files as they are to be (a half that was missing is a new game's). has: the sides the player has loaded */
function toGame(TT,base,o){const sw=!!TT.swords,lead=sw?'swords':TT.dark?'dark':'clouds',c=open(TT[lead]),pty=c.get('maze.pty'),chr=c.get('maze.chr'),nam=c.get(NAM),P=readPty(pty,sw),done=[];
 const ids=Array.from(pty.subarray(2,2+Math.min(8,pty[0]))),heroes=[];for(let k=0;k<HEROES;k++){const m=readHero(chr,k);if(!m)continue;m.flags=[...bitsOf(pty,1408+k*4,pty.length>=1408+k*4+4?32:0)];if(!m.flags.length)delete m.flags;if(sw&&m.beacon)m.beacon.key='swords';heroes.push(m);}
 const members=ids.map(i=>heroes.find(m=>m.slot===i)).filter(Boolean),have=o.have||Object.keys(base);let side=sw?'swords':nam[29]?'dark':'clouds',at={map:pty[13],x:s8(pty[11]),y:s8(pty[12]),dir:pty[10]&3};if(!TT.dark&&!sw)side='clouds';
 const notes=[];if(!have.includes(side)){notes.push('The party stands on the '+(side==='dark'?'Darkside':'Clouds side')+', which is not loaded: it goes on from '+(side==='dark'?'Vertigo':'Castleview')+'.');side=have.find(k=>k!=='swords')||side;at=HOME[side];}
 const home=sw?'swords':have.includes('clouds')?'clouds':'dark';Object.assign(P,{gid:'',home,tables:1,elder:1,flagSides:1,brought:1,items:0,started:true,roster:heroes.filter(m=>!members.includes(m)),pack:[]});
 P.party=Object.assign({members,gold:P.gold,gems:P.gems,day:P.day,year:P.year,minutes:P.minutes,food:P.food},HOME[home]);
 for(const k of Object.keys(TT))if(base[k])bringMaps(k,open(TT[k]),base[k],P,done);
 return {d:{v:2,doneV:2,at:0,gid:'',side,map:at.map,lx:at.x,ly:at.y,yaw:at.dir?-at.dir*Math.PI/2:0,plays:{[home]:P},done},P,notes};}
/* (game) 1813:3349 to 3415: a new game of the World has Clouds' heroes and their belongings in Darkside's file, and begins on day 1 of 610 (Darkside alone: 850) */
function newGame(base,w){const out={};for(const k of Object.keys(base))if(base[k]&&(k==='swords')===(w==='swords'))out[k]=base[k];if(w!=='world'||!out.clouds||!out.dark)return out;out.dark=withParty(base.dark,base.clouds);return out;}
/* (game) 07ff:0047: where only Clouds' half is there, Darkside's is made with its party; nobody comes over above level 25 */
function withParty(dark,clouds,cap){const b=dark.slice(),D=open(b),C=open(clouds),chr=D.get('maze.chr'),pty=D.get('maze.pty');chr.set(C.get('maze.chr'));if(cap){for(let k=0;k<HEROES;k++)if(chr[k*HERO+35]>24)chr[k*HERO+35]=25;pty.fill(0);}pty.set(C.get('maze.pty').subarray(0,812));return b;}
function bring(files,base,o){o=o||{};const L={},names=o.names||{},notes=[];
 for(const k of Object.keys(files)){const q=look(files[k],names[k]);if(q.error)return {error:q.error};if(q.which!==k)return {error:(names[k]||'This file')+' belongs to another game of the series.'};if(!base[k])return {error:(names[k]||'This file')+' is a save of '+{clouds:'Clouds of Xeen',dark:'Darkside of Xeen',swords:'Swords of Xeen'}[k]+', whose files are not loaded.'};L[k]=q;}
 const ks=Object.keys(L);if(!ks.length)return {error:'There is no saved game of Xeen among those files.'};if(L.swords&&ks.length>1)return {error:'Swords of Xeen and World of Xeen are two games: bring their saves in one after the other.'};
 if(L.clouds&&L.dark&&L.clouds.mark!==L.dark.mark)return {error:(names.clouds||'The Clouds half')+' and '+(names.dark||'the Darkside half')+' are not two halves of one game. Look for the two that were saved together.'};
 const TT=Object.assign({},files);
 if(!L.swords&&base.clouds&&base.dark){if(!L.dark){TT.dark=withParty(base.dark,files.clouds,true);open(TT.dark).get(NAM).set(open(files.clouds).get(NAM));open(TT.dark).get(NAM)[29]=0;notes.push('Only the Clouds half was there. The Darkside starts as new, with the party as the Clouds half has it: where the two were saved together, that is an older party than the Darkside half\'s.');}
  else if(!L.clouds){TT.clouds=base.clouds;notes.push('Only the Darkside half was there, with the party. The Clouds side starts as new.');}}
 let g;try{g=toGame(TT,base,o);}catch(e){return {error:(names[ks[0]]||'This file')+' could not be read: '+e.message+'.'};}if(!g.P.party.members.length)return {error:(names[ks[0]]||'This file')+' has nobody in its party.'};
 const orig={name:(L.dark||L.swords||L.clouds).name,mark:(L.dark||L.swords||L.clouds).mark,ext:o.ext||'',number:o.number|0,files:{}};
 for(const k of Object.keys(TT)){if(TT[k]===base[k]||!base[k])continue;const d=delta(base[k],TT[k]);if(!sameBytes(patch(base[k],d),TT[k]))return {error:(names[k]||'This file')+' could not be taken in whole.'};orig.files[k]={of:print(base[k]),d};}
 g.P.orig=orig;g.P.gid=g.d.gid=o.gid||'brought'+Math.random().toString(36).slice(2,10);g.d.at=o.at||Date.now();return {game:g.d,notes:[...notes,...g.notes],name:orig.name,level:Math.max(...g.P.party.members.map(m=>m.level)),war:g.P.war};}
const sameBytes=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
/* ---------- our game into the original's files ---------- */
function write(d,base,o){o=Object.assign({},o);const stays=[],say=t=>{if(!stays.includes(t))stays.push(t);},quiet=()=>{},P=Object.values(d.plays||{}).find(p=>p&&p.party&&p.party.members&&p.party.members.length);if(!P)return {error:'There is nobody in the party.'};
 const sw=d.side==='swords'||P.home==='swords',w=sw?'swords':'world',done=[...(d.done||[])],have=Object.keys(base).filter(k=>base[k]&&(k==='swords')===sw);if(!have.length)return {error:'Load the game\'s own files first: a save is written over them.'};
 /* the file to write over: the one this game came from, put together again, or a new game's */
 let TT=newGame(base,w);const O=P.orig;if(O&&O.files)for(const k of have)if(O.files[k]){let b=null;if(O.files[k].of===print(base[k]))try{b=patch(base[k],O.files[k].d);if(open(b).error)b=null;}catch(e){}if(b)TT[k]=b;else say('Small things of the save this game came from (bytes nobody has a name for): it was made with another copy of the game.');}
 o.have=have;o.whole=b=>whole(base[b.key],b);const R=toGame(TT,base,o),was=R.P,lead=sw?'swords':TT.dark?'dark':'clouds',files={};for(const k of have)files[k]=TT[k].slice();
 if(!P.smiths&&!o.smiths){const rnd=o.rnd||((a,b)=>a+Math.floor(Math.random()*(b-a+1)));o.smiths={clouds:[0,1,2,3].map(i=>G.stock('clouds',i,rnd)),dark:[0,1,2,3].map(i=>G.stock('dark',i,rnd))};}
 const mine=Object.assign({},P,{smiths:P.smiths||o.smiths});
 /* who sits where: a hero keeps the place the file has him in, which is also his face */
 const team=P.party.members.slice(0,8),rest=(P.roster||was.roster).filter(m=>!team.some(t=>t.slot===m.slot&&t.name===m.name)),seat=new Map(),taken=new Set();if(P.party.members.length>8)say('More than eight heroes.');
 for(const m of [...team,...rest])if(m.slot>=0&&m.slot<HEROES&&!taken.has(m.slot)){seat.set(m,m.slot);taken.add(m.slot);}for(const m of [...team,...rest])if(!seat.has(m)){let k=0;while(k<24&&taken.has(k))k++;if(k<24){seat.set(m,k);taken.add(k);say(m.name+' gets another face: two heroes of one face cannot be kept.');}else say(m.name+': the inn has room for twenty-four.');}
 /* what lies in the shared pack goes to whoever has room, as on our own pages */
 const gear=new Map([...seat.keys()].map(m=>[m,(m.gear||[]).slice()])),known=g=>g&&CATS.includes(g.cat)&&(g.cat==='other'?g.mat<=((o.items||{}).other||21):g.id<=((o.items||{})[g.cat]||255))&&g.id<256&&g.mat<256,nameOf=o.nameOf||(g=>g.cat+' number '+(g.cat==='other'?g.mat:g.id));
 for(const it of P.pack||[]){if(!it.g){say((it.name||'A thing')+' in the pack.');continue;}const m=team.find(m=>seat.has(m)&&gear.get(m).filter(x=>x.cat===it.g.cat).length<9);if(m)gear.get(m).push(Object.assign({},it.g,{worn:0}));else say(nameOf(it.g)+': nobody has room for it.');}
 for(const [m,L] of gear){const ok=L.filter(known);for(const g of L)if(!known(g))say(nameOf(g)+', which a mod added.');for(const c of CATS){const S=ok.filter(g=>g.cat===c);for(const g of S.slice(9))say(nameOf(g)+': '+m.name+' can carry nine of a kind.');}for(const g of ok)if(!g.v&&g.cat!=='other'&&g.bonus)say(nameOf(g)+' loses its +'+g.bonus+': the original has no such thing.');gear.set(m,ok);}
 const LT=P.loot;if(LT&&(LT.gold||LT.gems||(LT.items||[]).length||(LT.special||[]).length))say('What lies on the ground after the last fight.');if(P.beacon)say('A Lloyd\'s Beacon set in an older version of ours.');
 if(d.yaw){const q=d.yaw/(Math.PI/2);if(Math.abs(q-Math.round(q))>.01)say('Which way the party looks between two quarters: it faces the nearer one.');}
 const dir=v=>((Math.round(-(v||0)/(Math.PI/2))%4)+4)%4,T0=open(files[lead]),chr=T0.get('maze.chr'),pty=T0.get('maze.pty'),nam=T0.get(NAM);
 const into=(b,at,now,ref,or)=>{now.forEach(([p,v,how],i)=>{const r=ref&&ref[i];if(at+p+v.length>b.length)return;if(how==='or'){v.forEach((x,j)=>{const n=x&~(r?r[1][j]:0);if(n)b[at+p+j]|=n;});return;}if(r&&r[1].every((x,j)=>x===v[j]))return;v.forEach((x,j)=>{b[at+p+j]=x;});});};
 const old=[...was.party.members,...was.roster];
 for(let k=0;k<HEROES;k++){const m=[...seat].find(([,s])=>s===k),r=old.find(x=>x.slot===k);if(!m){if(r&&P.roster){chr.fill(0,k*HERO,(k+1)*HERO);if(pty.length>=1408+k*4+4)pty.fill(0,1408+k*4,1412+k*4);}continue;}
  const same=r&&r.name===m[0].name;if(!same)chr.fill(0,k*HERO,(k+1)*HERO);const mm=Object.assign({},m[0],{gear:gear.get(m[0])}),f=x=>[...heroFields(x,Object.assign({},o,{fresh:!same}),x===mm?say:quiet)];into(chr,k*HERO,f(mm),same?f(r):null);
  into(pty,1408+k*4,[[0,bitBytes(m[0].flags||[],32)]],same?[[0,bitBytes(r.flags||[],32)]]:null);}
 const ids=team.filter(m=>seat.has(m)).map(m=>seat.get(m)),pos=x=>{const q=whole(base[x.side],{map:x.map,x:x.lx,y:x.ly});return {side:x.side,map:q.map,lx:q.x,ly:q.y,dir:dir(x.yaw)};};let here=pos(d);if(here.map==null||!have.includes(here.side)){here=Object.assign({side:P.home},(h=>({map:h.map,lx:h.x,ly:h.y,dir:h.dir}))(HOME[P.home]));say('Where the party stands: it goes on from where the journey began.');}
 into(pty,0,ptyFields(here,mine,ids,o,say),ptyFields(pos(R.d),was,was.party.members.map(m=>m.slot),o,quiet));
 if(!sw&&(R.d.side==='dark')!==(here.side==='dark'))nam[29]=here.side==='dark'?1:0;
 /* its name, and the mark by which the two halves know each other (07ff:0373 throws out a pair whose marks differ) */
 const name=String(o.name==null?(O&&O.name)||'Rabblings':o.name).replace(/[\x00-\x1f]/g,' ').slice(0,20),mark=O&&O.mark||clampTo((o.rnd||((a,b)=>a+Math.floor(Math.random()*(b-a+1))))(1,254),1,254),out=[],number=clampTo(o.number||(O&&O.number)||1,1,99),ext=o.ext||(O&&O.ext)||(sw?'SAV':'WOX');
 for(const k of have){const c=open(files[k]),n=c.get(NAM);if(text(n,0,28).trim()!==name.trim()||!O)for(let i=0;i<28;i++){const v=LETTERS.indexOf(name[i]);n[i]=i<name.length?(v<0?63:v):0;}if(!O||!O.files[k]){n[30]=mark;if(sw)n[29]=1;}   /* Swords' own saves have a 1 there */
  const now=mapFields(k,base[k],P,done,say),ref=mapFields(k,base[k],was,R.d.done,quiet);
  for(const [id,m] of now){const r=ref.get(id),nm=X.mazeName(id),b=c.get(nm+'.dat');if(b)into(b,0,m.dat,r.dat);
   const q=c.get(nm+'.mob');if(q&&!(k==='clouds'&&id===85)){const at=[[],[],[]];let p=48;for(let g=0;g<3;g++){while(p+4<=q.length){const end=q[p]===255&&q[p+1]===255&&q[p+2]===255&&q[p+3]===255;if(!end)at[g].push(p);p+=4;if(end)break;}}   /* 85: the Warzone, whose monsters the program makes afresh */
    m.mob.forEach(([g,i,v],j)=>{const z=r.mob[j];if(at[g][i]===undefined||v.every((x,n)=>x===z[2][n]))return;v.forEach((x,n)=>{q[at[g][i]+n]=x;});});}
   const ev=c.get(nm+'.evt');if(ev&&m.evt.size){const now=lines(ev),to=pair(lines(open(base[k]).get(nm+'.evt')),now);for(const [i,v] of m.evt)if(v!==r.evt.get(i)&&to[i]!==undefined)ev[now[to[i]].at]=v;}}
  out.push({which:k,name:{clouds:'XEEN',dark:'DARK',swords:'SWRD'}[k]+String(number).padStart(2,'0')+'.'+ext,bytes:files[k]});}
 return {files:out,stays,name};}
const XeenWox={start,look,bring,write,open,delta,patch,newGame,toGame,print,lines,pair,HOME};
if(node)module.exports=XeenWox;else root.XeenWox=XeenWox;
})(typeof self!=='undefined'?self:this);
