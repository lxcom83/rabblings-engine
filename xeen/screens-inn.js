/* The tavern's book, where heroes are signed in and out, and the page where new ones are made. Order, places, keys and dice read by us from the CD's
   XEEN.DAT (328f:0e8a, 1159, 1347 and 2e24:1784 to 23fb; tables at 480a to 480e) and checked against DOSBox; pictures and words are the player's
   files'. Built on screen.js. H is what the page hands in (classic.js): H.inn has everyone staying in this town, and takes changes. Our own code. */
(function(root){
'use strict';
const TICK=1000/18.2;
const ST=['Might','Intellect','Personality','Endurance','Speed','Accuracy','Luck'];
/* what each class asks for, by the seven statistics above */
const OPEN=[v=>v[0]>14,v=>v[0]>12&&v[2]>12&&v[3]>12,v=>v[1]>12&&v[5]>12,v=>v[2]>12,v=>v[1]>12,v=>v[6]>12,v=>v[4]>12&&v[5]>12,v=>v[3]>14,v=>v[1]>14&&v[2]>14,v=>v[1]>11&&v[2]>11&&v[3]>11&&v[4]>11];
/* what a new hero starts with: skill by class and by race, spells by class (their places in the school's list; the first one ready), what each race withstands
   (fire, electricity, cold, poison, energy, magic) */
const CLASS_SKILL=[1,5,-1,-1,4,0,0,-1,6,11],RACE_SKILL=[14,-1,17,16,-1],SPELLS=[[],[21],[22],[21,1,14],[22,0,25],[],[],[],[20,1,11,23],[20,1]],
 GUARD=[[7,7,7,7,7,7],[0,0,0,0,5,5],[2,2,2,2,2,20],[5,5,5,20,5,0],[10,10,10,0,0,0]];
/* seven statistics, three dice of 1 to 7 each, thrown again until some class will have them */
function throwDice(rnd){for(;;){const v=ST.map(()=>[0,0,0].reduce(n=>n+Math.floor(rnd(10,79)/10),0)),open=OPEN.map(f=>f(v));if(open.some(Boolean))return {v,open};}}
function create(H){const s=H.screen,W=H.word,F=root.XeenProgram.fmt,T=H.town;
 /* ---------- the book ---------- */
 async function visit(){let page=0,note=null;s.start();
  const people=()=>H.inn.here(),shown=()=>people().slice(page,page+4);
  const AT=[[16,16],[117,16],[16,59],[117,59]];
  const paint=()=>{s.forget();s.raw('back.raw');if(H.side()==='swords')s.draw('logo.int',0,232,9);H.ornaments(s,{});T.faces();s.open(11);const L=shown(),c=[0,1,2,3].flatMap(i=>{const m=L[i];if(!m)return ['','','',''];
    return [H.inn.inParty(m)?W('In Party','\x0c15In Party\x0cd'):m.name,m.race==='Half-orc'?'H-Orc':m.race,m.female?'Female':'Male',m.cls];});
   s.text(11,F(W('5%s\x0b009\t035%s\x0b017','\r\x03l\x02\x0c00\x0b001\t035%s\x0b009\t035%s\x0b017\t035%s\x0b025\t035%s\x0b001\t136%s\x0b009\t136%s\x0b017\t136%s\x0b025\t136%s\x0b044\t035%s\x0b052\t035%s\x0b060\t035%s\x0b068\t035%s\x0b044\t136%s\x0b052\t136%s\x0b060\t136%s\x0b068\t136%s'),...c)+W('013Up\t048Down','\x02\x03c\x0b106\t013Up\t048Down\t083\x0c37D\x0cdel\t118\x0c37R\x0cdem\t153\x0c37C\x0cdreate\t188E\x0c37x\x0cdit\x01').replace(/^%s/,''));
   L.forEach((m,i)=>s.draw(H.faceOf({...m,cond:{},hp:1})[0],0,...AT[i]));[16,52,87,122,157,192].forEach((x,i)=>s.draw('inn.icn',i*2,x,100));
   s.setButtons([...['ArrowUp','ArrowDown','D','R','C','X'].map((k,i)=>[[16,52,87,122,157,192][i],100,24,20,k]),...AT.map(([x,y],i)=>[x,y,95,32,String(i+1)]),...T.FACES]);s.show();};
  /* Delete asks for one of the four on the page, Remove for one of the party */
  async function which(del){s.size(28,50,del?112:76,216,36);s.open(28);s.text(28,F(W('which character','\x03l\t010\x0b005%s which character?'),del?'Delete':'Remove'));const y=del?120:84;s.draw('esc.icn',0,225,y);
   s.setButtons([[225,y,24,20,'Escape'],...(del?AT.map(([x,yy],i)=>[x,yy,95,32,String(i+1)]):T.FACES)]);s.show();
   for(;;){const k=await s.key();if(k===null||k==='Escape')return null;if(del&&k>='1'&&k<='4'&&k.length===1&&shown()[+k-1])return shown()[+k-1];const f=/^F([1-6])$/.exec(k);if(!del&&f&&H.party()[+f[1]-1])return H.party()[+f[1]-1];}}
  for(;;){paint();const k=await s.key();const n=people().length;
   if(k==='ArrowUp'){if(page)page-=4;}else if(k==='ArrowDown'){if(page+4<n)page+=4;}
   else if(k>='1'&&k<='4'&&k.length===1){const m=shown()[+k-1];if(!m||H.inn.inParty(m))continue;if(H.party().length>=6){H.fx(21);await T.note(W('party is full','\x0b007Your party is full!'));}else H.inn.join(m);}
   else if(k==='R'){if(!H.party().length)continue;const m=await which(false);if(m)H.inn.leave(m);}
   else if(k==='D'){if(!n)continue;const m=await which(true);if(!m)continue;if((m.gear||[]).some(g=>g.cat==='weapons'&&g.id===34))await T.note(W('cannot be deleted','\x0b000\t000'+m.name+' has something that must not be lost, and has to stay.'));
     else if(await T.ask(F(W('want to delete %s','Are you sure you want to delete %s the %s?'),m.name,m.cls)))H.inn.drop(m);}
   else if(k==='C'){if(n>=24||!H.inn.free().length)await T.note(W('Roster is full','Your Roster is full!'));else await make();}
   else if(/^F[1-6]$/.test(k||'')){const i=+k[1]-1;if(H.party()[i])await H.heroScreen.sheet(i);}
   else if(k===null||k==='Escape'||k==='X'||k==='E'||k===' '){if(!H.party().length){await T.note(W('no one to adventure','You have no one to adventure with'));continue;}break;}}
  s.stop();}
 /* ---------- making a hero ---------- */
 const STATY=[19,43,67,91,115,139,163],KEYS=['M','I','P','E','S','A','L'];
 async function make(){let faces=H.inn.free(),at=0,cls=-1,arrow=0,dice=throwDice(H.rnd),done=false;
  /* three dice bounce about in their corner (2e24:18d0) */
  const D=[{x:17,y:20,vx:10,vy:-10,f:0},{x:35,y:112,vx:-10,vy:-10,f:2},{x:50,y:61,vx:-10,vy:10,f:4}],DW=[26,20,27,30,26,20,27],DH=[27,27,27,31,27,27,27];
  const roll=()=>{s.draw('dice.vga',7,12,11);for(const d of D){d.f=(d.f+1)%7;d.x+=d.vx;d.y+=d.vy;if(d.x<13){d.x=13;d.vx*=-1;}if(d.x>163-DW[d.f]){d.x=163-DW[d.f];d.vx*=-1;}if(d.y<12){d.y=12;d.vy*=-1;}if(d.y>93-DH[d.f]){d.y=93-DH[d.f];d.vy*=-1;}s.draw('dice.vga',d.f,d.x,d.y,{box:[12,11,152,83]});}};
  const first=()=>dice.open.indexOf(true);arrow=first();
  const race=()=>Math.floor(faces[at]/4)%5,female=()=>faces[at]&1,RACES=['Human','Elf','Dwarf','Gnome','Half-orc'],CL=['Knight','Paladin','Archer','Cleric','Sorcerer','Robber','Ninja','Barbarian','Druid','Ranger'];
  const paint=press=>{s.forget();s.raw('create.raw');
   const skill=i=>i<0?'':H.skillName(i),a=cls>=0?skill(CLASS_SKILL[cls]):'',b=skill(RACE_SKILL[race()]),ink=i=>cls===i?12:dice.open[i]?4:2;
   const inner=F(W('022\x0b148Race','\x0c04\x03l\t022\x0b148Race\t055: %s\n\t022Sex\t055: %s\n\t022Class\t055:\n\x03r\t215\x0b031%d\t215\x0b055%d\t215\x0b079%d\t215\x0b103%d\t215\x0b127%d\t215\x0b151%d\t215\x0b175%d\x03l\t242\x0b020\x0c%2dKnight\t242\x0b031\x0c%2dPaladin\t242\x0b042\x0c%2dArcher\t242\x0b053\x0c%2dCleric\t242\x0b064\x0c%2dSorcerer\t242\x0b075\x0c%2dRobber\t242\x0b086\x0c%2dNinja\t242\x0b097\x0c%2dBarbarian\t242\x0b108\x0c%2dDruid\t242\x0b119\x0c%2dRanger\x0c04\x03c\t265\x0b142Skills\x03l\t223\x0b155%s\t223\x0b170%s%s'),
    race()===4?'H-Orc':RACES[race()],female()?'Female':'Male',...dice.v,...CL.map((c,i)=>ink(i)),a,b,cls>=0?'\t062\x0b168'+CL[cls]:'');
   STATY.forEach((y,i)=>s.draw('create.icn',10+i*2+(press===i?1:0),168,y));for(let i=0;i<10;i++)s.draw('create.icn',24+i*2,227,19+i*11);
   for(let i=0;i<7;i++)s.draw('create.icn',50+i,195,31+i*24);[57,58,59].forEach((f,i)=>s.draw('create.icn',f,62,148+i*10));s.draw('create.icn',61,220,19);s.draw('create.icn',64,220,155);s.draw('create.icn',65,220,170);
   s.draw('char'+String(faces[at]+1).padStart(2,'0')+'.fac',0,27,102);[[0,132,98],[2,132,128],[4,132,158],[6,86,98],[8,86,120]].forEach(([f,x,y])=>s.draw('create.icn',f,x,y));
   s.text(0,F(W('oll\t144\x0b149','\x0c04\x03c\x02\t144\x0b119\x0c37R\x0c04oll\t144\x0b149\x0c37C\x0c04reate\t144\x0b179\x0c37ESC\x0c04\x03l\x01\t195\x0b021\x0c37M\x0c04gt\t195\x0b045\x0c37I\x0c04nt\t195\x0b069\x0c37P\x0c04er\t195\x0b093\x0c37E\x0c04nd\t195\x0b116\x0c37S\x0c04pd\t195\x0b140\x0c37A\x0c04cy\t195\x0b164\x0c37L\x0c04ck%s'),inner));
   s.draw('create.icn',61,220,19);s.draw('create.icn',63,220,21+arrow*11);
   s.setButtons([[132,98,24,20,'R'],[132,128,24,20,'C'],[132,158,24,20,'Escape'],[86,98,24,20,'ArrowUp'],[86,120,24,20,'ArrowDown'],...STATY.map((y,i)=>[168,y,24,20,'stat'+i]),...CL.map((c,i)=>[227,19+i*11,85,10,'class'+i])]);};
  const key=async()=>{for(;;){roll();s.show();const k=await s.key(TICK);if(k!==null)return k;}};
  paint();
  while(!done){const k=await key();if(k===null||k==='Escape')break;const st=/^stat(\d)$/.exec(k),cl=/^class(\d)$/.exec(k),letter=KEYS.indexOf(k);
   if(k==='R'||k===' '){dice=throwDice(H.rnd);cls=-1;arrow=first();paint();}
   else if(k==='ArrowUp'||k==='ArrowDown'){const n=at+(k==='ArrowUp'?-1:1);if(n<0||n>=faces.length)continue;at=n;paint();}
   else if(k==='ArrowLeft'||k==='ArrowRight'){const d=k==='ArrowLeft'?-1:1;let c=arrow+d;while(c>=0&&c<10&&!dice.open[c])c+=d;if(c>=0&&c<10)arrow=c;paint();}
   else if(k==='Enter'){cls=arrow;paint();}
   else if(cl){if(dice.open[+cl[1]]){cls=arrow=+cl[1];}paint();}
   else if(st||letter>=0){const i=st?+st[1]:letter;paint(i);s.show();const j=await swap(i);if(j>=0){[dice.v[i],dice.v[j]]=[dice.v[j],dice.v[i]];dice.open=OPEN.map(f=>f(dice.v));cls=-1;arrow=Math.max(0,first());}paint();}
   else if(k==='C'){if(cls<0){await T.note(W('Select a Class before','\x0b006\x03cSelect a Class before saving.\x03l'));paint();continue;}
    s.open(6);s.text(6,'\r\x0cd\x01'+W('Name for this Character','\x03cEnter a Name for this Character\n\n'));s.show();const n=await s.line(6,{max:10,just:1,names:1});s.close(6);if(!n||!n.trim()){paint();continue;}
    const r=race(),skills=Array(18).fill(0),book=Array(39).fill(0);for(const q of [CLASS_SKILL[cls],RACE_SKILL[r]])if(q>=0)skills[q]=1;for(const q of SPELLS[cls])book[q]=1;
    H.inn.add({slot:faces[at],name:n.trim(),female:!!female(),race:RACES[r],cls:CL[cls],stats:ST.map((q,i)=>({name:q,value:dice.v[i]})),skills,awards:[],level:H.side()==='dark'?5:1,exp:0,gear:[],book,ready:SPELLS[cls].length?SPELLS[cls][0]:255,quickDo:0,
     res:Object.fromEntries(GUARD[r].map((v,i)=>[52+i,v])),made:true});
    faces=H.inn.free();at=0;cls=-1;dice=throwDice(H.rnd);arrow=first();if(!faces.length)break;paint();}
  }}
 /* Exchange one statistic with another */
 async function swap(i){const NAMES=['Might','Intellect','Personality','Endurance','Speed','Accuracy','Luck'];s.open(26);s.text(26,F(W('Exchange %s with','Exchange %s with...'),NAMES[i]));s.draw('create2.icn',0,118,58);s.setButtons([[118,58,24,20,'Escape'],...STATY.map((y,j)=>[168,y,24,20,'stat'+j])]);s.show();
  for(;;){const k=await s.key();if(k===null||k==='Escape'){s.close(26);return -1;}const st=/^stat(\d)$/.exec(k),j=st?+st[1]:KEYS.indexOf(k);if(j<0||j===i)continue;s.close(26);return j;}}
 return {visit,make};}
root.XeenInn={create,throwDice,OPEN,CLASS_SKILL,RACE_SKILL,GUARD};
if(typeof module!=='undefined'&&module.exports)module.exports=root.XeenInn;
})(typeof window!=='undefined'?window:globalThis);
