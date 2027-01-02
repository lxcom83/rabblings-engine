// Hand-made Xeen test files (no game data): a tiny .CC and .CUR built from scratch.
const X=require('../xeen/xeen.js');
function packCC(files,scramble){ // files: [[name, Uint8Array]]
 const n=files.length,index=new Uint8Array(n*8),parts=[];let pos=2+n*8;
 files.forEach(([nm,data],i)=>{const id=X.nameId(nm),o=i*8;index.set([id&255,id>>8,pos&255,(pos>>8)&255,pos>>16,data.length&255,data.length>>8,0],o);
  parts.push(scramble?data.map(b=>b^0x35):data);pos+=data.length;});
 // scramble the index the opposite way to how the reader unscrambles it
 let k=0xAC;for(let i=0;i<index.length;i++){const v=(index[i]-k)&255;index[i]=((v>>2)|(v<<6))&255;k=(k+0x67)&255;}
 const out=new Uint8Array(pos);out[0]=n&255;out[1]=n>>8;out.set(index,2);let p=2+n*8;for(const d of parts){out.set(d,p);p+=d.length;}return out;}
function sprite(){ // one frame, one cell: 4x2 pixels using each kind of drawing command
 const cell=[0,0,4,0,0,0,2,0,
  5,0, 0x01,7,8, 0x40,9,          // line 0: x=0, two plain pixels (7,8), then colour 9 three times -> 5 wide... (run of 3)
  3,1, 0x80,4,5];                 // line 1: x=1, two-colour pair 4,5 twice
 const body=new Uint8Array(6+cell.length);body.set([1,0,6,0,0,0],0);body.set(cell,6);return body;}
function maze(id,outdoors){const b=new Uint8Array(892);
 for(let i=0;i<256;i++){b[i*2]=outdoors?0x02:0;b[i*2+1]=0;}
 if(!outdoors){b[(5*16+5)*2]=0x00;b[(5*16+5)*2+1]=0x80;}  // square 5,5 has a north wall of type 8
 b[768]=id;b[770]=0;b[772]=0;b[774]=0;b[776]=0;b[780]=0;b[781]=outdoors?0x80:0;
 for(let i=0;i<16;i++){b[782+i]=i;b[798+i]=i;}b[826]=3;return b;}
function mob(){const b=[];for(let i=0;i<16;i++)b.push(i===0?7:255);for(let i=0;i<16;i++)b.push(i===0?1:255);for(let i=0;i<16;i++)b.push(255);
 b.push(3,4,0,2, 255,255,255,255, 6,7,0,0, 255,255,255,255, 255,255,255,255);return new Uint8Array(b);}
function pal(){const p=new Uint8Array(768);for(let i=0;i<256;i++){p[i*3]=i&63;p[i*3+1]=63;p[i*3+2]=0;}return p;}
/* ---------- a small playable world (hand-made, no game data): a land with shallow and deep water, a mountain and the edge
   of the world, and a town with a sign, a shop, a trainer, a gift of experience, a chest, a yes/no question, a trap and a monster ---------- */
const u16=(b,o,v)=>{b[o]=v&255;b[o+1]=(v>>8)&255;},u32=(b,o,v)=>{u16(b,o,v&0xFFFF);u16(b,o+2,v>>>16);};
/* the land. Its ground numbers deliberately do not equal the ground kinds, so reading the number without the map's own table fails */
const LAND={grass:3,shallow:5,deep:9,space:12,lava:7};
function land(id){const b=maze(id||1,true);for(let i=0;i<16;i++)b[798+i]=2;b[798+LAND.shallow]=0;b[798+LAND.deep]=8;b[798+LAND.space]=15;b[798+LAND.lava]=5;
 for(let i=0;i<16;i++)b[782+i]=0;b[782+1]=1;                           // scenery number 1 is a mountain
 const put=(x,y,g,env)=>{b[(y*16+x)*2]=(g&15)|((env||0)<<4);};
 for(let y=0;y<16;y++)for(let x=0;x<16;x++)put(x,y,LAND.grass);
 for(let y=0;y<16;y++){put(8,y,LAND.shallow);put(9,y,LAND.shallow);put(10,y,LAND.deep);put(11,y,LAND.deep);put(15,y,LAND.space);}   // a river: two shallow squares, then two deep
 put(5,8,LAND.grass,1);b[815]=6;b[824]=6;return b;}
function town(id){const b=new Uint8Array(892);b[768]=id||28;for(let i=0;i<16;i++){b[782+i]=i;b[798+i]=0;}b[826]=0;b[815]=8;b[824]=8;
 const wall=(x,y,side,v)=>{const o=(y*16+x)*2,sh=[12,8,4,0][side],w=(b[o]|b[o+1]<<8)&~(15<<sh)|(v<<sh);u16(b,o,w);};
 for(let i=0;i<16;i++){wall(i,15,0,8);wall(i,0,2,8);wall(15,i,1,8);wall(0,i,3,8);}
 for(const [x,n] of [[5,4],[7,9],[9,13],[11,5],[13,11]]){wall(x,5,0,n);wall(x,6,2,n);}return b;}     // along row 5, to the north: a door, a locked grate, a locked door, a secret way, a thin wall. The locks are all 0: they open first time
const beside=(b,o,id)=>{u16(b,o,id);return b;};   /* a town of more than one part: 772 names the part to the east, 776 to the west */
const dark=id=>{const b=town(id);b[781]|=0x40;return b;};   // a mine nobody sees anything in without a Light spell
const ev=(x,y,dir,line,op,...p)=>[5+p.length,x,y,dir,line,op,...p];
const TOWN_TEXT=['Welcome','A sign','Do you agree?','Agreed'];
const TOWN_EVENTS=[ev(2,2,4,0,1,1),                                     // text on a square
 ev(3,2,4,0,17,1),ev(4,2,4,0,17,5),ev(5,2,4,0,17,3),                    // blacksmith, training, tavern
 ev(6,2,4,0,15,0),ev(6,2,4,1,12,0,0,0x10,0x88,0x13,0,0),ev(6,2,4,2,46),   // 5000 experience for everyone, once
 ev(7,2,4,0,20,0x22,100,0,0,0,0x23,5,0),ev(7,2,4,1,46),                 // 100 gold and 5 gems, once
 ev(8,2,4,0,1,2),ev(8,2,4,1,9,0x2c,0,3),ev(8,2,4,2,18),ev(8,2,4,3,12,0,0,0x14,7),  // yes sets quest flag 7
 ev(9,2,4,0,15,0),ev(9,2,4,1,22,0xe7,3,0),                                              // a trap: 999 damage to everyone
 ev(10,2,4,0,7,1,3,3),                                                  // the way out to the land
 ev(11,2,4,0,17,4),ev(12,2,4,0,17,2),ev(13,2,4,0,17,0),                 // temple, guild, bank
 ev(2,4,4,0,9,76,1,2),ev(2,4,4,1,18),ev(2,4,4,2,12,0,0,0x14,9),   // on day 1: quest flag 9
 ev(3,4,4,0,25,60,60,0),ev(3,4,4,1,12,0,0,0x14,21),ev(60,60,4,0,12,0,0,0x14,20),   // a called piece without a return (it sets 20): the rest (21) is never reached
 ev(4,4,4,0,25,61,61,0),ev(4,4,4,1,12,0,0,0x14,23),ev(61,61,4,0,12,0,0,0x14,22),ev(61,61,4,1,26),
 ev(5,4,4,0,19,16+5,4,0,3),
 ev(6,4,4,0,48,3,4,6),ev(6,4,4,1,12,0,0,0x14,24),ev(6,4,4,2,18),ev(6,4,4,4,12,0,0,0x14,25),ev(6,4,4,5,18),ev(6,4,4,6,12,0,0,0x14,26),
 ev(8,4,4,0,20,0x22,50,0,0,0,0x23,5,0,0x42,1),ev(8,4,4,1,48,1),ev(8,4,4,2,46),     // a find, a wait, and only then used up
 ev(9,4,4,0,9,0x14,40,4),ev(9,4,4,1,20,0x22,50,0,0,0,0x23,5,0,0x42,1),ev(9,4,4,2,48,1),ev(9,4,4,3,12,0,0,0x14,40),ev(9,4,4,4,18),   // the same, but a quest flag says it is used up
 ev(10,4,4,0,20,0x22,50,0,0,0,0x23,5,0,0x42,1),ev(10,4,4,1,48,1),        // the same, never used up
 ev(11,4,4,0,20,0x22,50,0,0,0,0x23,5,0,0x42,1),ev(11,4,4,1,46),          // the same without a wait
  ev(12,4,4,0,42,5,3),ev(12,4,4,1,12,0,0,0x14,27),ev(12,4,4,2,18),ev(12,4,4,3,12,0,0,0x14,28),   // 27 while monster 5 stands inside the map, 28 once it is gone
 ev(7,4,4,0,48,7,10,20,30,40,50,60),ev(7,4,4,1,12,0,0,0x14,37),ev(7,4,4,2,18),...[1,2,3,4,5,6].flatMap(i=>[ev(7,4,4,i*10,12,0,0,0x14,30+i),ev(7,4,4,i*10+1,18)])].flat();   // 6,4: one of three, lines 4 and 6 for the first two, the next line for the last; 7,4: one of seven, the answer's own flag, 31 to 37. 5,4: a wall change whose square number runs off the only map (21 is 5); 4,4: the same as 3,4 with a return, 22 and 23
function character(name,o={}){const c=new Uint8Array(354);for(let i=0;i<name.length;i++)c[i]=name.charCodeAt(i);
 c[16]=o.female|0;c[17]=o.race|0;c[19]=o.cls|0;for(let i=0;i<7;i++)c[20+i*2]=15;c[35]=o.level||1;for(const k of (o.skills||[]))c[39+k]=1;
 u16(c,342,o.hp||30);u16(c,344,o.sp||0);u32(c,348,o.exp||0);c.set([0,2,0,1],166);for(const k of (o.book||[]))c[121+k]=1;return c;}
/* heroes: name and options, as character(); the first six are the party, marching in the opposite order to their records. at: [map,x,y,facing] */
function party(heroes,at){const chr=new Uint8Array(354*30);heroes.forEach((h,i)=>chr.set(character(...h),i*354));
 const pty=new Uint8Array(700),n=Math.min(6,heroes.length);pty[0]=pty[1]=n;for(let i=0;i<n;i++)pty[2+i]=n-1-i;pty[10]=at[3]|0;pty[11]=at[1];pty[12]=at[2];pty[13]=at[0];u32(pty,638,800);u32(pty,642,10);u16(pty,612,1);u16(pty,614,610);u16(pty,616,480);u16(pty,618,90);return [chr,pty];}
function monsterList(){const b=new Uint8Array(120);const m=(o,n,hp,exp)=>{for(let i=0;i<n.length;i++)b[o+i]=n.charCodeAt(i);u32(b,o+16,exp);u16(b,o+20,hp);b[o+22]=1;b[o+23]=10;b[o+24]=1;u16(b,o+26,1);b[o+28]=2;b[o+31]=4;u16(b,o+42,7);};
 m(0,'Nobody',1,0);m(60,'Test Slime',2,50);b[60+47]=1;return b;}
function mobOf(monsters){const b=[];for(let i=0;i<16;i++)b.push(255);for(let i=0;i<16;i++)b.push(i===0?1:255);for(let i=0;i<16;i++)b.push(255);
 b.push(255,255,255,255);for(const [x,y] of monsters)b.push(x&255,y&255,0,0);b.push(255,255,255,255,255,255,255,255);return new Uint8Array(b);}
/* a tiny CD-ROM image with raw 2352-byte sectors: GAME/<files> */
function disc(files){const S=2352,secs=[],put=(n,b)=>{for(let i=0;i*2048<b.length||!i;i++){const s=new Uint8Array(S);s.set([0,255,255,255,255,255,255,255,255,255,255,0,0,2,0,1]);s.set(b.subarray(i*2048,i*2048+2048),16);secs[n+i]=s;}};
 const rec=(name,lba,size,dir)=>{const n=33+name.length+(name.length%2?0:1),r=new Uint8Array(n);r[0]=n;u32(r,2,lba);u32(r,10,size);r[25]=dir?2:0;r[32]=name.length;for(let i=0;i<name.length;i++)r[33+i]=name.charCodeAt(i);return [...r];};
 const pad=a=>{const b=new Uint8Array(2048);b.set(a);return b;};let lba=22;const recs=files.map(([n,b])=>{const r=rec(n+';1',lba,b.length);put(lba,b);lba+=Math.ceil(b.length/2048);return r;}).flat();
 const vol=new Uint8Array(2048);vol.set([1,67,68,48,48,49]);vol.set(rec('\0',20,2048,1),156);put(16,vol);put(20,pad([...rec('\0',20,2048,1),...rec('\x01',20,2048,1),...rec('GAME',21,2048,1)]));put(21,pad([...rec('\0',21,2048,1),...rec('\x01',20,2048,1),...recs]));
 const out=new Uint8Array(lba*S);for(let i=0;i<lba;i++)if(secs[i])out.set(secs[i],i*S);out.set(new Uint8Array([0,255,255,255,255,255,255,255,255,255,255,0,0,2,0,1]),0);return out;}
const HEROES=[['Test Knight',{cls:0,hp:40}],['Test Cleric',{cls:3,sp:20,book:[1,14,21]}],['Test Mage',{cls:4,sp:20,book:[0,22],skills:[4]}]];
/* what Classic's painted screens need, hand-made: a lettering file (every letter a small block, 4 dots wide), a stone frame and a few one-dot pictures */
function painted(){const f=new Uint8Array(4096+256);for(let c=33;c<256;c++){for(let r=0;r<6;r++){f[c*16+r*2]=0x15;}f[4096+c]=4;}f[4096+32]=4;const back=new Uint8Array(64000);for(let i=0;i<64000;i++){const x=i%320,y=i/320|0;back[i]=x>=8&&x<224&&y>=8&&y<140?0:90;}
 return [['fnt',f],['back.raw',back],...['esc.icn','main.icn','border.icn','view.icn','confirm.icn','combat.icn','cpanel.icn','train.icn','buy.icn','cast.icn','inn.icn','hpbars.icn','charpow.icn','town.til','global.icn','bnkr1.twn','blck1.twn','gild1.twn','tvrn1.twn','tmpl1.twn','trng1.twn','char01.fac','char02.fac','char03.fac','dse.fac'].map(n=>[n,sprite()])];}
function playable(o={}){const [chr,pty]=party(o.heroes||HEROES,o.at||[28,8,8,0]),txt=new Uint8Array([...TOWN_TEXT.join('\0')+'\0'].map(c=>c.charCodeAt(0)));
 return {cc:packCC([['mm4.pal',pal()],['ftown1.fwl',sprite()],['ftown2.fwl',sprite()],['001.mon',sprite()],['xeen.mon',monsterList()],['aaze0028.txt',txt],...(o.painted?painted():[])],true),
  cur:packCC([['maze0023.dat',land(23)],['maze0023.evt',new Uint8Array([ev(5,13,0,0,17,10),ev(2,2,0,0,17,12)].flat())],['maze0033.dat',dark(33)],...(o.castle?[['maze0029.dat',town(29)]]:[]),['maze0001.dat',land()],['maze0001.mob',mobOf([])],['maze0028.dat',o.wide?beside(town(),772,100):town()],...(o.wide?[['mazex100.dat',beside(town(100),776,28)]]:[]),['maze0028.mob',mobOf(o.monsters||[])],['maze0028.evt',new Uint8Array(TOWN_EVENTS)],
   ['maze.chr',chr],['maze.pty',pty]],false)};}
/* the files of a save and of a new game as the original has them (xeen/wox.js), hand-made: three little maps (a land, a town of two parts, a mine), the party, and the save's own name.
   which: 'clouds', 'dark' or 'swords'. o: {name, side, mark, monsters}. archive(): the same inside the head of a .CC, cut into the parts the original cuts it into */
function start(which,o={}){const [chr,small]=party(o.heroes||HEROES,o.at||(which==='swords'?[49,7,0,0]:which==='dark'?[29,9,9,0]:[28,8,8,0])),pty=new Uint8Array(which==='clouds'?812:which==='dark'?1530:1528),nam=new Uint8Array(31);pty.set(small);for(let i=pty[0];i<8;i++)pty[2+i]=255;
 [...(o.name||'Nobody yet')].forEach((c,i)=>{nam[i]=c.charCodeAt(0);});nam[29]=which==='swords'?1:o.side|0;nam[30]=o.mark|0;const t=which==='clouds'?28:which==='dark'?29:49,things=m=>{const b=[];for(let i=0;i<16;i++)b.push(i===0?7:i===1?9:255);for(let i=0;i<16;i++)b.push(i===0?1:255);for(let i=0;i<16;i++)b.push(i===0?3:255);
  b.push(3,4,0,2,5,6,0,1,255,255,255,255);for(const [x,y] of m)b.push(x&255,y&255,0,0);b.push(255,255,255,255,2,2,0,1,255,255,255,255);return new Uint8Array(b);},nm=(id,e)=>'maze'+(id>99?'x':'0')+String(id).padStart(3,'0')+e;
 return packCC([['maze.nam',nam],['maze.chr',chr],['maze.pty',pty],[nm(23,'.dat'),land(23)],[nm(23,'.mob'),things([[1,1]])],[nm(23,'.evt'),new Uint8Array(ev(5,13,0,0,17,10))],
  [nm(t,'.dat'),beside(town(t),772,which==='swords'?50:109)],[nm(t,'.mob'),things(o.monsters||[[8,12],[20,3],[-128,-128]])],[nm(t,'.evt'),new Uint8Array(TOWN_EVENTS)],[nm(which==='swords'?50:109,'.dat'),beside(town(which==='swords'?50:109),776,t)],[nm(33,'.dat'),dark(33)]],false);}
function archive(which,cur,rest){const n=which==='clouds'?5:6,each=Math.ceil(cur.length/n);return packCC([...Array.from({length:n},(_,i)=>['part'+i,cur.slice(i*each,(i+1)*each)]),...rest],true);}
const pieces=o=>[['mm4.pal',pal()],['ftown1.fwl',sprite()],['ftown2.fwl',sprite()],['001.mon',sprite()],['xeen.mon',monsterList()],['dark.mon',monsterList()],...(o&&o.painted?painted():[])];
module.exports={start,archive,pieces,disc,packCC,LAND,playable,HEROES,
 cc:()=>packCC([['mm4.pal',pal()],['ftown1.fwl',sprite()]],true),
 cur:()=>packCC([['maze0001.dat',maze(1,true)],['maze0001.mob',mob()],['maze0025.dat',maze(25,false)]],false)};
if(require.main===module){const fs=require('fs'),d=process.argv[2]||'.';fs.writeFileSync(d+'/XEEN.CC',module.exports.cc());fs.writeFileSync(d+'/XEEN.CUR',module.exports.cur());console.log('wrote test XEEN.CC and XEEN.CUR to',d);}
