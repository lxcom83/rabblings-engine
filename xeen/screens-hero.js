/* Classic mode's screens about the heroes and their things, as the original draws them: the character sheet and what each line means, belongings
   (wearing, using, throwing away; and at the smith's: buying, selling, identifying, repairing), the quick reference, trading places, awards,
   quest items, quests and notes, the game information, and the control panel. The pictures and words are the player's own files'; how each works
   was read by us from the CD's WORLD/XEEN.DAT (345e:0506 sheet, 328f:0001 its lines, 345e:09b2 and 2b95:019e belongings, 2b95:101e what a thing does,
   345e:25c0 quick reference, 2e24:000f quests, 3128:0301 awards, 1813:1dc0 information, 1813:16a9 control panel). Our own code. */
(function(root){
'use strict';
const FX=[10,45,81,117,153,189],FACES=FX.map((x,i)=>[x,150,32,32,'F'+(i+1)]),TICK=1000/18.2,CATS=['weapons','armour','jewellery','other'];
const RATE=[3,5,7,9,11,13,15,17,19,21,25,30,35,40,50,75,100,125,150,175,200,225,250];
const RATING=['Nonexistant','Very Poor','Poor','Very Low','Low','Average','Good','Very Good','High','Very High','Great','Super','Amazing','Incredible','Gigantic','Fantastic','Astounding','Astonishing','Monumental','Tremendous','Collosal','Awesome','Awe Inspiring','Ultimate'];
const STAT=['Might','Intellect','Personality','Endurance','Speed','Accuracy','Luck'],LINES=[...STAT,'Age','Level','Armor Class','Hit Points','Spell Points','Resistances','Skills','Awards','Experience','Gold','Gems','Food','Condition'];
const COND=['Cursed','Heart Broken','Weak','Poisoned','Diseased','Insane','In Love','Drunk','Asleep','Depressed','Confused','Paralyzed','Unconscious','Dead','Stone','Eradicated','Good'];
/* the ink of a number: more than its full measure, the full measure, less, a quarter or less, nothing left */
const ink=(v,full)=>v<1?6:v>full?2:v===full?15:(full>>2)<=v?9:32;
const condInk=i=>i<8?9:i<12?32:i<16?6:15;
function create(H){
 const s=H.screen,W=(piece,ours)=>H.word(piece,ours),F=root.XeenProgram.fmt,T=H.town,m0=i=>H.party()[i];
 const days=()=>Math.floor((H.purse().food|0)/Math.max(1,H.party().length)/3);
 /* ---------- one hero's sheet ---------- */
 const SPOT=[];[10,61,112,177].forEach(x=>[24,47,70,93,116].forEach(y=>SPOT.push([x,y])));
 async function sheet(who){s.start();let cur=0,on=0,back=null;
  const paint=()=>{T.faces();T.chosen(who);const m=m0(who),b=i=>H.stat(m,i,true),v=i=>H.stat(m,i),P=H.purse(),w=H.worst(m),pair=(a,full)=>[ink(a,full),a],plus=w===16?['bless','hero','shield','holy']:[];
   const args=['Party Gold',m.name,m.female?'Female':'Male',m.race==='Half-orc'?'H-Orc':m.race,m.cls,...pair(v(0),b(0)),...pair(v(5),b(5)),...pair(m.hp,H.maxHp(m)),m.exp||0,...pair(v(1),b(1)),...pair(v(6),b(6)),...pair(m.sp,H.maxSp(m)),P.gold,
    ...pair(v(2),b(2)),...pair(H.age(m),H.age(m,true)),[11,12,13,14,15,16].reduce((t,k)=>t+H.resist(m,k),0),P.gems,...pair(v(3),b(3)),...pair(H.level(m),m.level),H.skills(m).length,days(),days()===1?' ':'s',
    ...pair(v(4),b(4)),...pair(H.ac(m),H.ac(m,true)),H.awards(m).length,condInk(w),COND[w],...['bless','shield','holy','hero'].map(k=>w===16&&H.buff(k)?'\x0c14+':'')];
   s.text(24,F(W('Mgt\t080Acy','\x0c00\r\x03l\t029\x0b018Mgt\t080Acy\t131H.P.\t196Experience\t029\x0b041Int\t080Lck\t131S.P.\t029\x0b064Per\t080Age\t131Resis\t196Party Gems\t029\x0b087End\t080Lvl\t131Skills\t196Party Food\t029\x0b110Spd\t080AC\t131Awrds\t196Condition\x03c\t290\x0b025Item\t290\x0b057Quick\t290\x0b089Exch\t290\x0b121Exit\x03l%s'),
    F(W('%s : %s %s %s','\x03l\x0b041\t196%s\t000\x0b002%s : %s %s %s\x03r\t053\x0b028\x0c%02u%u\x0cd\t103\x0c%02u%u\x0cd\x03l\t131\x0c%02u%d\x0cd\t196\x0c15%lu\x0cd\x03r\t053\x0b051\x0c%02u%u\x0cd\t103\x0c%02u%u\x0cd\x03l\t131\x0c%02u%u\x0cd\t196\x0c15%lu\x0cd\x03r\t053\x0b074\x0c%02u%u\x0cd\t103\x0c%02u%u\x0cd\x03l\t131\x0c15%u\x0cd\t196\x0c15%lu\x0cd\x03r\t053\x0b097\x0c%02u%u\x0cd\t103\x0c%02u%u\x0cd\x03l\t131\x0c15%u\x0cd\t196\x0c15%u day%c\x0cd\x03r\t053\x0b120\x0c%02u%u\x0cd\t103\x0c%02u%u\x0cd\x03l\t131\x0c15%u\x0cd\t196\x0c%02u%s\x0cd\t230%s%s%s%s\x0cd'),...args)));
   SPOT.forEach(([x,y],i)=>s.draw('view.icn',i*2,x,y));[[285,11],[285,43],[285,75],[285,107]].forEach(([x,y],i)=>s.draw('view.icn',40+i*2,x,y));mark();
   s.setButtons([...SPOT.map(([x,y],i)=>[x,y,24,20,'line:'+i]),[285,11,24,20,'I'],[285,43,24,20,'Q'],[285,75,24,20,'E'],[285,107,24,20,'Escape'],...FACES]);s.show();};
  /* the little frame that shows which line the arrow keys are on */
  const mark=()=>s.draw('view.icn',48+on,[9,60,111,176][Math.floor(cur/5)],[23,46,69,92,115][cur%5]);
  const go=n=>{if(n<0||n>19)return;on=0;mark();cur=n;on=1;mark();s.show();};
  s.open(24);paint();
  for(;;){const k=await s.key(4*TICK);if(k===null){if(!s.on)break;on^=1;mark();s.show();continue;}
   if(k==='Escape')break;const fk=/^F([1-6])$/.exec(k),ln=/^line:(\d+)$/.exec(k);
   if(fk){if(+fk[1]<=H.party().length){who=+fk[1]-1;paint();}}
   else if(k==='ArrowLeft')go(cur-5);else if(k==='ArrowRight')go(cur+5);else if(k==='ArrowUp')go(cur-1);else if(k==='ArrowDown')go(cur+1);
   else if(k==='I'){const r=await items(who,H.inFight()?'fight':'own');if(r&&r.use){back=r;break;}who=typeof r==='number'&&r>=0?r:who;paint();}
   else if(k==='Q'){await quick();paint();}
   else if(k==='E'){if(H.inFight())await T.note(W('Exchanging in combat','\x03c\x0b007\t000Exchanging in combat is not allowed!'));else who=await exchange(who);paint();}
   else if(k==='Enter'||ln){if(ln)go(+ln[1]);await line(m0(who),cur);paint();}}
  s.close(24);s.stop();if(back)await H.useThing(back.who,back.g);return who;}
 /* what one line of the sheet stands for */
 async function line(m,i){if(i===14)return awards(m);const X=[61,112,177,34][Math.floor(i/5)],Y0=[24,47,70,93,116][i%5];let h=52,t,n=0;const P=H.purse();
  const three=L=>L.map(x=>x||'');
  if(i<7){const v=H.stat(m,i),k=RATE.filter(r=>r<=v).length;t=F(W('Maximum\n\x03r\t054%lu\x03l\t058/ %lu\n\x03cRating','\x02\x03c%s\nCurrent / Maximum\n\x03r\t054%lu\x03l\t058/ %lu\n\x03cRating: %s\x01'),STAT[i],v,H.stat(m,i,true),RATING[k]);}
  else if(i===7){h=53;t=F(W('Current / Natural','\x02\x03c%s\nCurrent / Natural\n\x03r\t057%u\x03l\t061/ %u\n\x03cBorn: %u / %u\x01'),'Age',H.age(m),H.age(m,true),m.bornDay||1,m.born||0);}
  else if(i===8){h=53;const a=H.attacks(m);t=F(W('Attack%s/Round','\x02\x03c%s\nCurrent / Maximum\n\x03r\t054%u\x03l\t058/ %u\n\x03c%u Attack%s/Round\x01'),'Level',H.level(m),m.level,a,a===1?'':'s');}
  else if(i===10){h=42;t=F(W('Maximum\n\x03r\t054%d','\x02\x03c%s\nCurrent / Maximum\n\x03r\t054%d\x03l\t058/ %lu\x01'),'Hit Points',m.hp,H.maxHp(m));}
  else if(i===9||i===11){h=42;t=F('\x02'+W('\x03c%s\nCurrent / Maximum\n\x03r\t054%lu\x03l\t058/ %lu\x01','\x03c%s\nCurrent / Maximum\n\x03r\t054%lu\x03l\t058/ %lu\x01').replace(/^\x02/,''),LINES[i],i===9?H.ac(m):m.sp,i===9?H.ac(m,true):H.maxSp(m));}
  else if(i===12){h=80;t=F(W('Electricity\t100%u','\x02\x03c%s\x03l\n\t020Fire\t100%u\n\t020Cold\t100%u\n\t020Electricity\t100%u\n\t020Poison\t100%u\n\t020Energy\t100%u\n\t020Magic\t100%u\x01'),'Resistances',H.resist(m,11),H.resist(m,13),H.resist(m,12),H.resist(m,14),H.resist(m,15),H.resist(m,16));}
  else if(i===13||i===19){let L=[];
   if(i===13)L=H.skills(m).map(k=>k===0?F(W('\n\t020%s%u','\n\t020%s%u'),'Thievery\t100',H.thievery(m)):'\n\t020'+H.skillName(k));
   else{const c=m.cond||{};H.condNames.forEach((k,j)=>{if(c[k]||(j===12&&m.hp<1&&!c.dead))L.push(j<12?'\n\t020'+COND[j]+'\t095-'+Number(c[k]):'\n\t020'+COND[j]);});if(H.worst(m)===16)L.push('\n\t020'+COND[16]);
    for(const [k,w] of [['bless','Blessed'],['shield','Power Shield'],['holy','Holy Bonus'],['hero','Heroism']])if(H.buff(k))L.push('\n\t020'+w+'\t095+'+H.buff(k));}
   if(!L.length)L=['\n\t020None'];n=L.length;h=n*9+26;t='\x02\x03c'+LINES[i]+'\x03l'+L.join('')+'\x01';}
  else if(i===15){h=43;const need=H.training(m).need;t=F(W('Next Level:','\x02\x03c%s\x03l\n\t010Current:\t070%lu\n\t010Next Level:\t070%s\x01'),'Experience',m.exp||0,need>0?need:W('Eligible','\x0c12Eligible\x0cd'));}
  else if(i===16||i===17){h=43;const g=i===16;t=F(W('%lu in bank','\x02\x03cParty %s\n%lu on hand\n%lu in bank\x01\x03l'),LINES[i],g?P.gold:P.gems,(g?P.bank:P.bankGems)|0);}
  else{h=43;t=F(W('Enough for','\x02\x03cParty %s\n%u on hand\nEnough for %u day%s\x01\x03l'),'Food',P.food|0,days(),days()===1?'':'s');}
  let y=Y0;if(i===13)y-=(n>>1)<<3;if(i===19)y-=((n-1)>>1)<<3;if(y+h>199)y=199-h;y=Math.max(0,y);
  s.size(28,X,y,143,h);s.open(28);s.text(28,t);s.setButtons([]);s.show();await s.anyKey();s.close(28);}
 /* ---------- a list with its row of buttons (windows 29 and 30) ---------- */
 function frame(){const mine=!s.isOpen(29);if(mine){s.open(29);s.open(30);}return ()=>{if(mine){s.close(30);s.close(29);}};}
 function bar(pic,words,at){s.text(29,words);at.forEach(([x,k,i])=>s.draw(pic,i,x,109));s.setButtons([...at.map(([x,k])=>[x,109,24,20,k]),...FACES]);}
 async function awards(m){const shut=frame(),A=H.awardLines(m);let top=0;
  for(;;){bar('award.icn',W('\x03c\x0b021\t221','\x03c\x0b021\t221Up\t255Down\t289Exit'),[[216,'ArrowUp',0],[250,'ArrowDown',2],[284,'Escape',4]]);
   const L=A.length?A.slice(top,top+9):['',W('No Awards','\x03cNo Awards')];s.text(30,F(W('Awards for %s','\r\x01\x0cd\x03c\x0b000\t000Awards for %s the %s\x03l\x02\n%s\n%s\n%s\n%s\n%s\n%s\n%s\n%s\n%s\x01'),m.name,m.cls,...Array.from({length:9},(_,i)=>L[i]||'')));s.show();
   const k=await s.key();if(k===null||k==='Escape')break;if(k==='ArrowUp'||k==='U')top=Math.max(0,top-1);if((k==='ArrowDown'||k==='D')&&top+9<A.length)top++;}
  shut();}
 /* quest items, quests, notes */
 async function notes(tab=0){const own=!s.on;if(own)s.start();const shut=frame();let top=0;
  for(;;){bar('quest.icn',W('uto Notes\t221','\x03c\x0b021\t017Items\t085Quests\t153Auto Notes\t221Up\t255Down\t289Exit'),[[12,'I',0],[80,'Q',2],[148,'A',4],[216,'ArrowUp',6],[250,'ArrowDown',8],[284,'Escape',10]]);
   const L=tab===0?H.questItems():tab===1?H.quests():H.autoNotes(),per=tab===1?3:9;
   if(tab===0)s.text(30,L.length?F(W('Quest Items\x03l\x02\n\x0c04','\r\x01\x0cd\x03c\x0b000\t000Quest Items\x03l\x02'+'\n\x0c04 * \x0cd%s'.repeat(9)),...Array.from({length:9},(_,i)=>L[top+i]||'\x08 \x08 \x08*\x08 ')):W('No Quest Items','\r\x01\x0cd\x03c\x0b000\t000Quest Items\x03l\x02\n\n\x03cNo Quest Items'));
   else if(tab===1)s.text(30,F(W('000Current Quests\x03l','\r\x01\x0cd\x03c\t000\x0b000Current Quests\x03l\x02\n%s\n\n%s\n\n%s'),...(L.length?[0,1,2].map(i=>L[top+i]||''):[W('No Current Quests','\x03c\x0b000\t000\n\nNo Current Quests'),'',''])));
   else s.text(30,F(W('Auto Notes\x03l\x02','\r\x01\x0cd\x03c\t000\x0b000Auto Notes\x03l\x02'+'\n%s\x03l'.repeat(9)),...(L.length?Array.from({length:9},(_,i)=>L[top+i]||''):['',W('No Auto Notes','\x03cNo Auto Notes'),'','','','','','',''])));
   s.show();
   const k=await s.key();if(k===null||k==='Escape')break;const max=Math.max(0,L.length-1);
   if(k==='I'||k==='Q'||k==='A'){tab={I:0,Q:1,A:2}[k];top=0;}else if(k==='ArrowUp'||k==='U')top=Math.max(0,top-1);else if(k==='ArrowDown'||k==='D')top=Math.min(max,top+1);else if(k==='PageUp')top=Math.max(0,top-per);else if(k==='PageDown')top=Math.min(max,top+per);}
  shut();if(own)s.stop();}
 /* ---------- quick reference ---------- */
 async function quick(){const own=!s.on;if(own)s.start();const mine=!s.isOpen(24)||!own;s.open(24);const was=s.isOpen(24);
  const rows=H.party().slice(0,8).map((m,i)=>{const w=H.worst(m),c=COND[w].padEnd(4),p=(a,b)=>[ink(a,b),a];return F(W('\t110%c%c%c','\x0b%3d\t007%u)\t027%s\t110%c%c%c\x03r\t160\x0c%02u%u\x0cd\x03l\t170\x0c%02u%d\x0cd\t208\x0c%02u%u\x0cd\t247\x0c%02u%u\x0cd\t270\x0c%02u%c%c%c%c\x0cd'),
    i*10+24,i+1,m.name,...m.cls.slice(0,3),...p(H.level(m),m.level),...p(m.hp,H.maxHp(m)),...p(m.sp,H.maxSp(m)),...p(H.ac(m),H.ac(m,true)),condInk(w),...c.slice(0,4));}),P=H.purse();
  s.text(24,F(W('Quick Reference','\r\x03cQuick Reference Chart\x0b012\x03l\t007#\t027Name\t110Cls\t140Lvl\t176H.P.\t212S.P.\t241A.C.\t270Cond%s%s%s%s%s%s%s%s\x0b110\t064\x03cGold\t144Gems\t224Food\x0b119\t064\x0c15%lu\t144%lu\t224%u day%s\x0cd'),...Array.from({length:8},(_,i)=>rows[i]||''),P.gold,P.gems,days(),days()===1?'':'s'));
  s.setButtons([]);s.show();await s.anyKey();if(own){s.close(24);s.stop();}}
 async function pick(title,pic){s.open(31);s.text(31,title);s.draw(pic||'esc.icn',0,225,120);s.setButtons([[225,120,24,20,'Escape'],...FACES]);s.show();let r=-1;for(;;){const k=await s.key();if(k===null||k==='Escape')break;const f=/^F([1-6])$/.exec(k);if(f&&+f[1]<=H.party().length){r=+f[1]-1;break;}}s.close(31);return r;}
 async function exchange(who){const o=await pick(W('Exchange with whom','\t010\x0b005Exchange with whom?'));if(o>=0&&o!==who){H.swap(who,o);T.faces();return o;}return who;}
 /* ---------- belongings. mode: own, fight (choose one to use), buy (at the smith's), charge, enchant, gold (spells that need a thing) ---------- */
 const list=(m,c)=>{const L=(m.gear||[]).filter(g=>g.cat===CATS[c]);return L.length>9?L.slice(0,9):L;};
 async function items(who,mode='own'){const own=!s.on;if(own)s.start();s.open(29);s.open(30);
  let cat=mode==='fight'||mode==='charge'?3:0,sel=-1,act=mode==='buy'?'buy':mode,result=who;const stock=mode==='buy'?H.stock():null;
  const spell=mode==='charge'||mode==='enchant'||mode==='gold',pics=mode==='buy'?'buy.icn':'items.icn';
  const rows=()=>act==='buy'&&stock?stock[CATS[cat]].slice(0,9):list(m0(who),cat);
  const X=[12,46,80,114,148,182,216,250];
  function paint(){T.faces();T.chosen(who);const m=m0(who),shopping=mode==='buy',W4=spell?[]:shopping?[['B','uy'],['S','ell'],['I','dentify'],['F','ix']]:[cat===3?['U','se']:['E','quip'],['R','em'],['D','isc'],['Q','uest']];
   const words=spell?F(W('isc\t153\x0c37%s\t289Exit','\x03c\x0b021\t017Weap\t051Armor\t085Acces\t119Misc\t153%s\t289Exit'),{enchant:'E\x0cdnchant',charge:'R\x0cdechrg',gold:'G\x0cdold'}[mode]):F(W('isc\t153%s\t187%s','\x03c\x0b021\t017Weap\t051Armor\t085Acces\t119Misc\t153%s\t187%s\t221%s\t255%s\t289Exit'),...W4.map(([a,b])=>'\x0c37'+a+'\x0cd'+b));
   s.text(29,words);['W','A','C','M'].forEach((k,i)=>s.draw(pics,i*2,X[i],109));
   const at=[['W',X[0]],['A',X[1]],['C',X[2]],['M',X[3]]];
   if(spell){const k={enchant:'E',charge:'R',gold:'G'}[mode];s.draw(pics,8,X[4],109);at.push([k,X[4]]);}
   else{const hit={buy:0,sell:1,identify:2,fix:3}[act];W4.forEach(([k],i)=>{const f=!shopping&&cat===3&&i===0?18:8+i*2+(shopping&&hit===i?1:0);s.draw(pics,f,X[4+i],109);at.push([k,X[4+i]]);});}
   s.draw(pics,16,284,109);at.push(['Escape',284]);
   s.setButtons([...at.map(([k,x])=>[x,109,24,20,k]),...Array.from({length:9},(_,i)=>[8,20+i*9,255,8,String(i+1)]),...FACES]);
   const L=rows(),price=act==='buy'||act==='sell'||act==='fix'||act==='identify'||mode==='gold',lines=Array.from({length:9},(_,i)=>{const g=L[i];if(!g)return i?'':W('No items available','\x03c\n\t000No items available.');const c=i===sel?15:0,nm=H.itemName(g,c);
     if(cat===3&&(!price||act==='sell'&&false))return F(W('%s\x03r\t000%lu\n','\x03r\x0c%02u\t023%2d)\x03l\t028%s\x03r\t000%lu\n\x0cd'),c,i+1,nm,(g.bonus||0)&63);
     return price?F(W('%s\x03r\t000%lu\n','\x03r\x0c%02u\t023%2d)\x03l\t028%s\x03r\t000%lu\n\x0cd'),c,i+1,nm,H.price(g,act==='own'?'buy':act,m)):F(W('%2d)\x03l\t028%s\n','\x03r\x0c%02u\t023%2d)\x03l\t028%s\n\x0cd'),c,i+1,nm);});
   const C=['Weapons','Armor','Accessories','Miscellaneous'][cat],G=T.money(H.purse().gold).replace(' mil',' mil');
   let head;if(mode==='own'||mode==='fight')head=F(W('%s for %s the %s%s','\x01\x0cd\r%s\x0b000\t000%s for %s the %s%s\x0b011\x02%s%s%s%s%s%s%s%s%s\x01\x0cd'),cat===3?'\x03l':'\x03c',C,m.name,m.cls,cat===3?W('\x03r\t000Charges','\x03r\t000Charges\x03l'):'\x03l',...lines);
   else if(act==='buy')head=F(W('Available %s%s','\x01\x0cd\r\x03l\x0b000\t000Available %s%s\t150Gold - %lu\x03r\t000Cost\x03l\x0b011\x02%s%s%s%s%s%s%s%s%s\x01\x0cd'),C,'',H.purse().gold,...lines);
   else head=F(W('%s for %s\x03r\t000%s','\x01\x0cd\r\x03l\x0b000\t000%s for %s\x03r\t000%s\x03l\x0b011\x02%s%s%s%s%s%s%s%s%s\x01\x0cd'),C,m.name,mode==='gold'||mode==='buy'?'Cost':'Charges',...lines);
   s.text(30,head);if(cat<3)L.forEach((g,i)=>s.draw('equip.icn',H.mayUse(m,g)?(act==='buy'?H.place(g):g.worn||0):14,8,18+i*9));s.show();}
  const WHICH={own0:'Equip',R:'Remove',use:'Use',D:'Discard',buy:'Buy',sell:'Sell',identify:'Identify',fix:'Fix',enchant:'Enchant',charge:'Recharge',gold:'Gold'};
  /* no thing marked: the game asks for its number */
  async function which(verb){if(sel>=0&&rows()[sel])return rows()[sel];if(!rows().length)return null;s.open(13);s.text(13,F(W('%s which item','\t010\x0b005%s which item?'),verb));s.draw('esc.icn',0,235,111);s.setButtons([[235,111,24,20,'Escape'],...Array.from({length:9},(_,i)=>[8,20+i*9,255,8,String(i+1)])]);s.show();
   let g=null;for(;;){const k=await s.key();if(k===null||k==='Escape')break;const n=+k;if(n>=1&&n<=9&&rows()[n-1]){g=rows()[n-1];break;}}s.close(13);return g;}
  const say=t=>T.note(t);let done=false;
  while(!done){paint();const k=await s.key();if(k===null)break;const m=m0(who),fk=/^F([1-6])$/.exec(k);
   if(k==='Escape')break;
   const c={W:0,A:1,C:2,M:3}[k];if(c!==undefined){cat=c;sel=-1;continue;}
   if(k>='1'&&k<='9'&&k.length===1){const i=+k-1;if(act==='buy'||act==='sell'||act==='identify'||act==='fix'){const g=rows()[i];if(g){sel=i;paint();await deal(g);sel=-1;}}else sel=i===sel||!rows()[i]?-1:i;continue;}
   if(fk){const o=+fk[1]-1;if(o>=H.party().length||mode==='fight'||spell)continue;
    if(mode==='own'&&sel>=0&&rows()[sel]&&o!==who){const g=rows()[sel];if((g.bonus||0)&64)await say(W('You cannot remove a cursed','\x03cYou cannot remove a cursed item!'));else if(list(m0(o),cat).length>=9)await say(F(W(['weapons backpack','armor backpack','accessories backpack','miscellaneous backpack'][cat],"\x0b010\t000\x03c%s's backpack is full."),m0(o).name));else H.hand(m,g,m0(o));sel=-1;}
    else{who=o;result=o;sel=-1;}continue;}
   if(spell){if(k==={enchant:'E',charge:'R',gold:'G'}[mode]){const g=await which(WHICH[mode]);if(g){result={g,who};done=true;}}continue;}
   if(mode==='buy'){const a={B:'buy',S:'sell',I:'identify',F:'fix'}[k];if(a){act=a;sel=-1;}continue;}
   if(k==='Q'){await notes(0);sel=-1;continue;}
   if(k==='E'&&cat<3){const g=await which('Equip');if(g)await wear(m,g);sel=-1;}
   else if(k==='R'){if(cat===3)continue;const g=await which('Remove');if(g){if((g.bonus||0)&64)await say(W('You cannot remove a cursed','\x03cYou cannot remove a cursed item!'));else g.worn=0;}sel=-1;}
   else if(k==='D'){const g=await which('Discard');if(g){if((g.bonus||0)&64)await say(W('You cannot discard a cursed','\x03cYou cannot discard a cursed item!'));else if(g.cat==='weapons'&&g.id===34)await say(W("think you'll need the Xeen Slayer",'\x03cBetter keep that one.'));
      else if(await T.ask(F(W('Permanently discard','\x0b000\t000\x03lPermanently discard %s\x0cd?'),H.itemName(g,0))))H.drop(m,g);}sel=-1;}
   else if((k==='U'||k==='E')&&cat===3){const g=await which('Use');sel=-1;if(!g)continue;
     if(!H.able(m)){await say(F(W('is not in any condition','%s is not in any condition to perform actions!'),m.name));continue;}
     if(!H.hasPower(g)){await say(F(W('has no special abilities','\x0b005\x03c%s\x0cdhas no special abilities!'),H.itemName(g,15)));continue;}
     result={use:true,who,g};done=true;}
  }
  s.close(30);s.close(29);if(own)s.stop();T.faces&&s.on&&T.faces();H.gearChanged();return result;
  async function wear(m,g){if(!H.mayUse(m,g)){await say(F(W('are not proficient with','\t000\x0b007\x03c%ss are not proficient with a %s!'),m.cls,H.baseName(g)));return;}
   const st=H.stops(m,g);if(!st||(st.by&&st.by===g)){g.worn=H.place(g);return;}
   await say(st.full?F(W('You have equipped all','\x03c\x0b007You have equipped all the %ss you can!'),st.full):F(W('to equip %s','\x03c\x0b007You must remove %sto equip %s\x08 !'),H.baseName(st.by)+' ',H.baseName(g)+' '));}
  async function deal(g){const m=m0(who),pr=H.price(g,act,m),nm=H.itemName(g,15);
   if(act==='buy'){if(list(m,cat).length>=9){await say(F(W("%s's backpack is full","\x0b005\x03c\x0cd%s's backpack is full."),m.name));return;}
     if(!await T.ask(F(W('Buy %s','\x03l\x0b000\t000\x0cdBuy %s\x0cd for %lu gold?'),nm,pr))||!await T.pay(pr))return;if(H.side()!=='clouds')H.snd('choice2');H.bought(m,g,stock);}
   else if(act==='sell'){if(((g.bonus||0)&64)||(g.cat==='weapons'&&g.id===34)){await say(F(W('We have no need','\x0b005\x03c\x0cdWe have no need of this %s\x0cd!'),nm));return;}
     if(await T.ask(F(W('Sell %s','\x03l\x0b000\t000\x0cdSell %s\x0cd for %lu gold?'),nm,pr))){H.drop(m,g);H.purse().gold+=pr;}}
   else if(act==='fix'){if(!((g.bonus||0)&128)){await say(W('is not broken','\x0cdThat item is not broken!'));return;}if(await T.ask(F(W('%s %s\x0cd for %lu gold','\x03l\x0b000\t000%s %s\x0cd for %lu gold?'),'Fix',nm,pr))&&await T.pay(pr))g.bonus&=~128;}
   else if(act==='identify'){if(await T.ask(F(W('%s %s\x0cd for %lu gold','\x03l\x0b000\t000%s %s\x0cd for %lu gold?'),'Identify',nm,pr))&&await T.pay(pr)){s.open(14);s.text(14,F(W('Identify Item','\x0cd\x0b000\t000\x03cIdentify Item\x03l\n\n\x0b012%s\x0cd\n\n%s'),nm,F(W('Proficient Classes','Proficient Classes\t132:\t140%s\nto Hit Modifier\t132:\t140%s\nPhysical Damage\t132:\t140%s\nElemental Damage\t132:\t140%s\nElemental Resistance\t132:\t140%s\nArmor Class Bonus\t132:\t140%s\nAttribute Bonus\t132:\t140%s\nSpecial Power\t132:\t140%s'),...H.whatItDoes(g))));s.setButtons([]);s.show();await s.anyKey();s.close(14);}}}}
 /* ---------- game information (I) ---------- */
 async function info(){s.start();const P=H.purse(),min=P.minutes==null?480:P.minutes,h=Math.floor(min/60),L=[],B=k=>H.buff(k);
  const row=(w,v)=>L.push(v===undefined?w:w+'\x03r\t124'+v);
  if(P.light)row('\x03l\n\n\t024'+'Light',P.light===true?1:P.light);const lead=()=>L.length?'\x01\n\t024':'\n\n\t024',add=(w,v)=>L.push((L.length?'\x03l\n\t024':'\x03l\n\n\t024')+w+(v===undefined?'':'\x03r\t124'+v));
  for(const [k,w] of [['fire','Fire'],['electricity','Electricity'],['cold','Cold'],['poison','Poison/Acid']])if(B(k))add(w,B(k));if(P.eye)add('Clairvoyance');if(B('levitate'))add('Levitate');if(B('water'))add('Walk on Water');
  const DAYS=['Ten','One','Two','Three','Four','Five','Six','Seven','Eight','Nine'];
  const t=F(W('Game Information','\r\x03c\t000\x0b001\x0c37%s of Xeen\x0cd\nGame Information\n\nToday is \x0c37%ssday\x0cd\n\n\t032Time\t072Day\t112Year\n\t032\x0c37%d:%02d%c\t072%u\t112%u\x0cd%s'),H.gameName(),DAYS[(P.day||1)%10],h>12?h-12:h||12,min%60,h<12?'a':'p',P.day||1,P.year||0,L.join(''));
  s.size(28,88,20,160,92+(L.length?L.length*9+13:0));s.open(28);s.text(28,t);s.setButtons([[0,0,320,200,'Escape']]);s.show();await s.anyKey();s.close(28);s.stop();}
 /* ---------- the control panel ---------- */
 async function panel(){s.start();s.open(23);const AT=[[135,56,'E'],[135,75,'M'],[135,94,'L'],[214,56,'S'],[214,75,'A'],[214,94,'Q'],[135,113,'T'],[214,113,'P'],[175,132,'W']];let r=null;
  while(!r){const o=H.options(),on=v=>v?W('\x0c15on','\x0c15on\x0c11'):W('\x0c32off','\x0c32off\x0c11'),[X,Y]=s.windows(23);s.text(23,'\r');AT.forEach(([x,y,k])=>s.draw('cpanel.icn',{E:o.effects,M:o.music,T:o.text,P:o.speech}[k]?1:0,x,y));
   s.text(23,F(W('Control Panel','\x01\x0c00\x03c\x0b000\t000Control Panel\x03r\x0b022\t045Efx:\t124Save:\x0b041\t045Music:\t124Save:\x0b060\t045Load:\t124Quit:\x0b099\t084Mr Wizard:\x0b079\t045Text:\t124Speech%s\t000\x0b115\x02Current Game = %s\x01'),
     F(W('load\t141DOS','\x03c\x0b022\t062%s\t141game\x0b041\t062%s\t141as\x0b060\t062load\t141menu\x0b079\t062%s\t141%s\x0b098\t102Help\x0cd'),on(o.effects),on(o.music),on(o.text),on(o.speech)),H.saveName()));
   s.setButtons(AT.map(([x,y,k])=>[x,y,30,13,k]));s.show();const k=await s.key();
   if(k==='E'||k==='M'||k==='T'||k==='P')H.setOption({E:'effects',M:'music',T:'text',P:'speech'}[k]);
   else if(k==='S'){if(H.inFight())await T.note(W('No Saving Allowed','No Saving Allowed in Combat!'));else await saved(H.save());}
   else if(k==='A'){if(H.inFight())await T.note(W('No Saving Allowed','No Saving Allowed in Combat!'));else r='saveas';}
   else if(k==='L'){if(H.inFight())await T.note(W('No Loading Allowed','No Loading Allowed in Combat!'));else r='load';}
   else if(k==='Q'){if(await T.ask(W('sure you want to quit','Are you sure you want to quit?')))r='quit';}
   else if(k==='W'){if(await T.ask(W("want Mr. Wizard","Are you sure you want Mr. Wizard's Help?")))r='wizard';}
   else if(k===null||k==='Escape')r='done';}
  s.close(23);s.stop();return r;}
 async function saved(ok){await T.note(ok?F(W('has been saved','\r\x03c\x0b010Your Game \'%s\' has been saved.\n\nPress any key.'),H.saveName()):'\x03c\x0b010This browser would not keep the save.',11);}
 /* save and load slots: ten names in a scroll-like list */
 async function slots(load){s.start();s.open(20);let r=null;const L=H.slots();
  s.text(20,'\r\x03c'+(load?'Load':'Save')+'\x03l'+L.map((x,i)=>'\n\t005'+(i+1)%10+'. \t024'+(x?x.name:'\x0c11'+W('Empty','Empty')+'\x0cd')).join(''));s.setButtons(L.map((x,i)=>[80,55+i*10,160,10,String((i+1)%10)]));s.show();
  while(!r){const k=await s.key();if(k===null||k==='Escape')break;if(!/^[0-9]$/.test(k))continue;const i=(+k+9)%10;if(load){if(L[i])r={i};}else{if(L[i]&&!await T.ask(F(W('Ok to save over','Ok to save over %s?'),L[i].name)))continue;s.close(20);s.open(6);s.text(6,W('Enter a Name for this Game','\x03cEnter a Name for this Game\x03l\n\n'));s.show();const n=await s.line(6,{max:15,start:L[i]?L[i].name:'',just:1});s.close(6);if(n&&n.trim())r={i,name:n.trim()};break;}}
  s.close(20);s.stop();return r;}
 return {sheet,items,quick,notes,info,panel,slots,saved,exchange,pick};}
root.XeenHero={create,RATE};
})(window);
