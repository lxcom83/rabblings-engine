/* Classic mode's screens about the heroes and their things, as the original draws them: the character sheet and what each line means, belongings
   (wearing, using, throwing away; and at the smith's: buying, selling, identifying, repairing), the quick reference, trading places, awards,
   quest items, quests and notes, the game information, and the control panel. The pictures and words are the player's own files'; how each works
   was read by us from the CD's WORLD/XEEN.DAT (345e:0506 sheet, 328f:0001 its lines, 345e:09b2 and 2b95:019e belongings, 2b95:101e what a thing does,
   345e:25c0 quick reference, 2e24:000f quests, 3128:0301 awards, 1813:1dc0 information, 1813:16a9 control panel). Our own code. */
(function(root){
'use strict';
const O=root.XeenOurs;   /* our words where the game's own are missing (ours.js) */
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
   const args=['Party Gold',m.name,m.female?'Female':'Male',m.race==='Half-orc'?'H-Orc':m.race,m.cls,...pair(v(0),b(0)),...pair(v(5),b(5)),...pair(m.hp,H.maxHp(m)),H.earned(m),...pair(v(1),b(1)),...pair(v(6),b(6)),...pair(m.sp,H.maxSp(m)),P.gold,
    ...pair(v(2),b(2)),...pair(H.age(m),H.age(m,true)),[11,12,13,14,15,16].reduce((t,k)=>t+H.resist(m,k),0),P.gems,...pair(v(3),b(3)),...pair(H.level(m),m.level),H.skills(m).length,days(),days()===1?' ':'s',
    ...pair(v(4),b(4)),...pair(H.ac(m),H.ac(m,true)),H.awards(m).length,condInk(w),COND[w],...['bless','shield','holy','hero'].map(k=>w===16&&H.buff(k)?'\x0c14+':'')];
   s.text(24,F(W('Mgt\t080Acy',O.sheetNames),
    F(W('%s : %s %s %s',O.sheetFigures),...args)));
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
   else if(k==='E'){if(H.inFight())await T.note(W('Exchanging in combat',O.noSaveNow));else who=await exchange(who);paint();}
   else if(k==='Enter'||ln){if(ln)go(+ln[1]);await line(m0(who),cur);paint();}}
  s.close(24);s.stop();if(back)await H.useThing(back.who,back.g);return who;}
 /* what one line of the sheet stands for */
 async function line(m,i){if(i===14)return awards(m);const X=[61,112,177,34][Math.floor(i/5)],Y0=[24,47,70,93,116][i%5];let h=52,t,n=0;const P=H.purse();
  const three=L=>L.map(x=>x||'');
  if(i<7){const v=H.stat(m,i),k=RATE.filter(r=>r<=v).length;t=F(W('Maximum\n\x03r\t054%lu\x03l\t058/ %lu\n\x03cRating',O.statLine),STAT[i],v,H.stat(m,i,true),RATING[k]);}
  else if(i===7){h=53;t=F(W('Current / Natural',O.ageLine),'Age',H.age(m),H.age(m,true),m.bornDay||1,m.born||0);}
  else if(i===8){h=53;const a=H.attacks(m);t=F(W('Attack%s/Round',O.levelLine),'Level',H.level(m),m.level,a,a===1?'':'s');}
  else if(i===10){h=42;t=F(W('Maximum\n\x03r\t054%d',O.healthLine),'Hit Points',m.hp,H.maxHp(m));}
  else if(i===9||i===11){h=42;t=F('\x02'+W('=\x02\x03c%s\nCurrent / Maximum\n\x03r\t054%lu\x03l\t058/ %lu',O.pairLine).replace(/^\x02/,''),LINES[i],i===9?H.ac(m):m.sp,i===9?H.ac(m,true):H.maxSp(m));}
  else if(i===12){h=80;t=F(W('Electricity\t100%u',O.guardLine),'Resistances',H.resist(m,11),H.resist(m,13),H.resist(m,12),H.resist(m,14),H.resist(m,15),H.resist(m,16));}
  else if(i===13||i===19){let L=[];
   if(i===13)L=H.skills(m).map(k=>k===0?F(W('\n\t020%s%u','\n\t020%s%u'),'Thievery\t100',H.thievery(m)):'\n\t020'+H.skillName(k));
   else{const c=m.cond||{};H.condNames.forEach((k,j)=>{if(c[k]||(j===12&&m.hp<1&&!c.dead))L.push(j<12?'\n\t020'+COND[j]+'\t095-'+Number(c[k]):'\n\t020'+COND[j]);});if(H.worst(m)===16)L.push('\n\t020'+COND[16]);
    for(const [k,w] of [['bless','Blessed'],['shield','Power Shield'],['holy','Holy Bonus'],['hero','Heroism']])if(H.buff(k))L.push('\n\t020'+w+'\t095+'+H.buff(k));}
   if(!L.length)L=['\n\t020None'];n=L.length;h=n*9+26;t='\x02\x03c'+LINES[i]+'\x03l'+L.join('')+'\x01';}
  else if(i===15){h=43;const need=H.training(m).need;t=F(W('Next Level:',O.learntLine),'Experience',H.earned(m),need>0?need:W('Eligible','\x0c12Eligible\x0cd'));}
  else if(i===16||i===17){h=43;const g=i===16;t=F(W('%lu in bank',O.purseLine),LINES[i],g?P.gold:P.gems,(g?P.bank:P.bankGems)|0);}
  else{h=43;t=F(W('Enough for',O.foodLine),'Food',P.food|0,days(),days()===1?'':'s');}
  let y=Y0;if(i===13)y-=(n>>1)<<3;if(i===19)y-=((n-1)>>1)<<3;if(y+h>199)y=199-h;y=Math.max(0,y);
  s.size(28,X,y,143,h);s.open(28);s.text(28,t);s.setButtons([]);s.show();await s.anyKey();s.close(28);}
 /* ---------- a list with its row of buttons (windows 29 and 30) ---------- */
 function frame(){const mine=!s.isOpen(29);if(mine){s.open(29);s.open(30);}return ()=>{if(mine){s.close(30);s.close(29);}};}
 function bar(pic,words,at){s.text(29,words);at.forEach(([x,k,i])=>s.draw(pic,i,x,109));s.setButtons([...at.map(([x,k])=>[x,109,24,20,k]),...FACES]);}
 async function awards(m){const shut=frame(),A=H.awardLines(m);let top=0;
  for(;;){bar('award.icn',W('\x03c\x0b021\t221','\x03c\x0b021\t221Up\t255Down\t289Exit'),[[216,'ArrowUp',0],[250,'ArrowDown',2],[284,'Escape',4]]);
   const L=A.length?A.slice(top,top+9):['',W('No Awards',O.noNotes)];s.text(30,F(W('Awards for %s',O.awards),m.name,m.cls,...Array.from({length:9},(_,i)=>L[i]||'')));s.show();
   const k=await s.key();if(k===null||k==='Escape')break;if(k==='ArrowUp'||k==='U')top=Math.max(0,top-1);if((k==='ArrowDown'||k==='D')&&top+9<A.length)top++;}
  shut();}
 /* quest items, quests, notes */
 async function notes(tab=0){const own=!s.on;if(own)s.start();const shut=frame();let top=0;
  for(;;){bar('quest.icn',W('uto Notes\t221',O.notesBar),[[12,'I',0],[80,'Q',2],[148,'A',4],[216,'ArrowUp',6],[250,'ArrowDown',8],[284,'Escape',10]]);
   const L=tab===0?H.questItems():tab===1?H.quests():H.autoNotes(),per=tab===1?3:9;
   if(tab===0)s.text(30,L.length?F(W('Quest Items\x03l\x02\n\x0c04',O.questThings),...Array.from({length:9},(_,i)=>L[top+i]||'\x08 \x08 \x08*\x08 ')):W('No Quest Items',O.noQuestThings));
   else if(tab===1)s.text(30,F(W('000Current Quests\x03l',O.errands),...(L.length?[0,1,2].map(i=>L[top+i]||''):[W('No Current Quests',O.noErrands),'',''])));
   else s.text(30,F(W('Auto Notes\x03l\x02',O.notes),...(L.length?Array.from({length:9},(_,i)=>L[top+i]||''):['',W('No Auto Notes',O.noNotes),'','','','','','',''])));
   s.show();
   const k=await s.key();if(k===null||k==='Escape')break;const max=Math.max(0,L.length-1);
   if(k==='I'||k==='Q'||k==='A'){tab={I:0,Q:1,A:2}[k];top=0;}else if(k==='ArrowUp'||k==='U')top=Math.max(0,top-1);else if(k==='ArrowDown'||k==='D')top=Math.min(max,top+1);else if(k==='PageUp')top=Math.max(0,top-per);else if(k==='PageDown')top=Math.min(max,top+per);}
  shut();if(own)s.stop();}
 /* ---------- quick reference ---------- */
 async function quick(){const own=!s.on;if(own)s.start();const mine=!s.isOpen(24)||!own;s.open(24);const was=s.isOpen(24);
  const rows=H.party().slice(0,8).map((m,i)=>{const w=H.worst(m),c=COND[w].padEnd(4),p=(a,b)=>[ink(a,b),a];return F(W('\t110%c%c%c',O.glanceRow),
    i*10+24,i+1,m.name,...m.cls.slice(0,3),...p(H.level(m),m.level),...p(m.hp,H.maxHp(m)),...p(m.sp,H.maxSp(m)),...p(H.ac(m),H.ac(m,true)),condInk(w),...c.slice(0,4));}),P=H.purse();
  s.text(24,F(W('Quick Reference',O.glance),...Array.from({length:8},(_,i)=>rows[i]||''),P.gold,P.gems,days(),days()===1?'':'s'));
  s.setButtons([]);s.show();await s.anyKey();if(own){s.close(24);s.stop();}}
 async function pick(title,pic){s.open(31);s.text(31,title);s.draw(pic||'esc.icn',0,225,120);s.setButtons([[225,120,24,20,'Escape'],...FACES]);s.show();let r=-1;for(;;){const k=await s.key();if(k===null||k==='Escape')break;const f=/^F([1-6])$/.exec(k);if(f&&+f[1]<=H.party().length){r=+f[1]-1;break;}}s.close(31);return r;}
 async function exchange(who){const o=await pick(W('Exchange with whom',O.swapWhom));if(o>=0&&o!==who){H.swap(who,o);T.faces();return o;}return who;}
 /* ---------- belongings. mode: own, fight (choose one to use), buy (at the smith's), charge, enchant, gold (spells that need a thing) ---------- */
 const list=(m,c)=>{const L=(m.gear||[]).filter(g=>g.cat===CATS[c]);return L.length>9?L.slice(0,9):L;};
 async function items(who,mode='own',only=null,spellBy=null){   /* spellBy: {who casts, then(thing, whose)} for the three spells */
  const own=!s.on;if(own)s.start();s.open(29);s.open(30);
  let cat=only!==null?only:mode==='fight'||mode==='charge'?3:0,sel=-1,act=mode==='buy'?'buy':mode,result=who;const stock=mode==='buy'?H.stock():null;
  const spell=mode==='charge'||mode==='enchant'||mode==='gold',pics=mode==='buy'?'buy.icn':'items.icn';
  const rows=()=>only!==null&&cat!==only?[]:act==='buy'&&stock?stock[CATS[cat]].slice(0,9):list(m0(who),cat);
  const X=[12,46,80,114,148,182,216,250];
  function paint(){T.faces();T.chosen(spellBy?spellBy.who:who);const m=m0(who),shopping=mode==='buy',W4=spell?[]:shopping?[['B','uy'],['S','ell'],['I','dentify'],['F','ix']]:[cat===3?['U','se']:['E','quip'],['R','em'],['D','isc'],['Q','uest']];
   const words=spell?F(W('isc\t153\x0c37%s\t289Exit',O.thingsBarOne),{enchant:'E\x0cdnchant',charge:'R\x0cdechrg',gold:'G\x0cdold'}[mode]):F(W('isc\t153%s\t187%s',O.thingsBar),...W4.map(([a,b])=>'\x0c37'+a+'\x0cd'+b));
   s.text(29,words);['W','A','C','M'].forEach((k,i)=>s.draw(pics,i*2,X[i],109));
   const at=[['W',X[0]],['A',X[1]],['C',X[2]],['M',X[3]]];
   if(spell){const k={enchant:'E',charge:'R',gold:'G'}[mode];s.draw(pics,8,X[4],109);at.push([k,X[4]]);}
   else{const hit={buy:0,sell:1,identify:2,fix:3}[act];W4.forEach(([k],i)=>{const f=!shopping&&cat===3&&i===0?18:8+i*2+(shopping&&hit===i?1:0);s.draw(pics,f,X[4+i],109);at.push([k,X[4+i]]);});}
   s.draw(pics,spell?10:16,284,109);at.push(['Escape',284]);
   s.setButtons([...at.map(([k,x])=>[x,109,24,20,k]),...Array.from({length:9},(_,i)=>[8,20+i*9,255,8,String(i+1)]),...FACES]);
   const L=rows(),price=act==='buy'||act==='sell'||act==='fix'||act==='identify'||mode==='gold',lines=Array.from({length:9},(_,i)=>{const g=L[i];if(!g)return i?'':only!==null&&cat!==only?W('deal in these goods',O.notSold):W('No items available',O.nothing);const c=i===sel?15:0,nm=H.itemName(g,c);
     if(cat===3&&(!price||act==='sell'&&false))return F(W('%s\x03r\t000%lu\n',O.thingWith),c,i+1,nm,(g.bonus||0)&63);
     return price?F(W('%s\x03r\t000%lu\n',O.thingWith),c,i+1,nm,H.price(g,act==='own'?'buy':act,m)):F(W('%2d)\x03l\t028%s\n',O.thing),c,i+1,nm);});
   const C=['Weapons','Armor','Accessories','Miscellaneous'][cat],G=T.money(H.purse().gold).replace(' mil',' mil');
   let head;if(mode==='own'||mode==='fight')head=F(W('%s for %s the %s%s',O.thingsOf),cat===3?'\x03l':'\x03c',C,m.name,m.cls,cat===3?W('\x03r\t000Charges','\x03r\t000Charges\x03l'):'\x03l',...lines);
   else if(act==='buy')head=F(W('Available %s%s',O.thingsToBuy),C,'',H.purse().gold,...lines);
   else head=F(W('%s for %s\x03r\t000%s',O.thingsPriced),C,m.name,mode==='gold'||mode==='buy'?'Cost':'Charges',...lines);
   s.text(30,head);if(cat<3)L.forEach((g,i)=>s.draw('equip.icn',H.mayUse(m,g)?(act==='buy'?H.place(g):g.worn||0):14,8,18+i*9));s.show();}
  const WHICH={own0:'Equip',R:'Remove',use:'Use',D:'Discard',buy:'Buy',sell:'Sell',identify:'Identify',fix:'Fix',enchant:'Enchant',charge:'Recharge',gold:'Gold'};
  /* no thing marked: the game asks for its number */
  async function which(verb){if(sel>=0&&rows()[sel])return rows()[sel];if(!rows().length)return null;s.open(13);s.text(13,F(W('%s which item',O.whichThing),verb));s.draw('esc.icn',0,235,111);s.setButtons([[235,111,24,20,'Escape'],...Array.from({length:9},(_,i)=>[8,20+i*9,255,8,String(i+1)])]);s.show();
   let g=null;for(;;){const k=await s.key();if(k===null||k==='Escape')break;const n=+k;if(n>=1&&n<=9&&rows()[n-1]){g=rows()[n-1];break;}}s.close(13);return g;}
  const say=t=>T.note(t);let done=false;
  while(!done){paint();const k=await s.key();if(k===null)break;const m=m0(who),fk=/^F([1-6])$/.exec(k);
   if(k==='Escape')break;
   const c={W:0,A:1,C:2,M:3}[k];if(c!==undefined){cat=c;sel=-1;continue;}
   if(k>='1'&&k<='9'&&k.length===1){const i=+k-1;if(act==='buy'||act==='sell'||act==='identify'||act==='fix'){const g=rows()[i];if(g){sel=i;paint();await deal(g);sel=-1;}}else sel=i===sel||!rows()[i]?-1:i;continue;}
   if(fk){const o=+fk[1]-1;if(o>=H.party().length||mode==='fight'||spell)continue;
    if(mode==='own'&&sel>=0&&rows()[sel]&&o!==who){const g=rows()[sel];if((g.bonus||0)&64)await say(W('cannot remove a cursed',O.curseHolds));else if(list(m0(o),cat).length>=9)await say(F(W(['weapons backpack','armor backpack','accessories backpack','miscellaneous backpack'][cat],O.bagFull),m0(o).name));else H.hand(m,g,m0(o));sel=-1;}
    else{who=o;result=o;sel=-1;}continue;}
   if(spell){if(k==={enchant:'E',charge:'R',gold:'G'}[mode]){const g=await which(WHICH[mode]);if(g){result={g,who};if(spellBy)await spellBy.then(g,who);done=true;}}continue;}
   if(mode==='buy'){const a={B:'buy',S:'sell',I:'identify',F:'fix'}[k];if(a){act=a;sel=-1;}continue;}
   if(k==='Q'){await notes(0);sel=-1;continue;}
   if(k==='E'&&cat<3){const g=await which('Equip');if(g)await wear(m,g);sel=-1;}
   else if(k==='R'){if(cat===3)continue;const g=await which('Remove');if(g){if((g.bonus||0)&64)await say(W('cannot remove a cursed',O.curseHolds));else g.worn=0;}sel=-1;}
   else if(k==='D'){const g=await which('Discard');if(g){if((g.bonus||0)&64)await say(W('cannot discard a cursed',O.curseKeeps));else if(g.cat==='weapons'&&g.id===34)await say(W('need the Xeen Slayer',O.keepThat));
      else if(await T.ask(F(W('Permanently discard',O.throwAway),H.itemName(g,0))))H.drop(m,g);}sel=-1;}
   else if((k==='U'||k==='E')&&cat===3){const g=await which('Use');sel=-1;if(!g)continue;
     if(!H.able(m)){await say(F(W('not in any condition',O.cannotAct),m.name));continue;}
     if(!H.hasPower(g)){await say(F(W('has no special abilities',O.noPower),H.itemName(g,15)));continue;}
     result={use:true,who,g};done=true;}
  }
  s.close(30);s.close(29);if(own)s.stop();T.faces&&s.on&&T.faces();H.gearChanged();return result;
  async function wear(m,g){if(!H.mayUse(m,g)){await say(F(W('are not proficient with',O.notForYou),m.cls,H.baseName(g)));return;}
   const st=H.stops(m,g);if(!st||(st.by&&st.by===g)){g.worn=H.place(g);return;}
   await say(st.full?F(W('You have equipped all',O.allWorn),st.full):F(W('to equip %s',O.firstTakeOff),H.baseName(st.by)+' ',H.baseName(g)+' '));}
  async function deal(g){const m=m0(who),pr=H.price(g,act,m),nm=H.itemName(g,15);
   if(act==='buy'){if(list(m,cat).length>=9){await say(F(W("%s's backpack is full",O.shopFull),m.name));return;}
     if(!await T.ask(F(W('Buy %s',O.buyThis),nm,pr))||!await T.pay(pr))return;if(H.side()!=='clouds')H.snd('choice2');H.bought(m,g,stock);}
   else if(act==='sell'){if(((g.bonus||0)&64)||(g.cat==='weapons'&&g.id===34)){await say(F(W('We have no need',O.notWanted),nm));return;}
     if(await T.ask(F(W('Sell %s',O.sellThis),nm,pr))){H.drop(m,g);H.purse().gold+=pr;}}
   else if(act==='fix'){if(!((g.bonus||0)&128)){await say(W('is not broken',O.notBroken));return;}if(await T.ask(F(W('%s %s\x0cd for %lu gold',O.agreed),'Fix',nm,pr))&&await T.pay(pr))g.bonus&=~128;}
   else if(act==='identify'){if(await T.ask(F(W('%s %s\x0cd for %lu gold',O.agreed),'Identify',nm,pr))&&await T.pay(pr)){s.open(14);s.text(14,F(W('Identify Item',O.looked),nm,F(W('Proficient Classes',O.whatItDoes),...H.whatItDoes(g))));s.setButtons([]);s.show();await s.anyKey();s.close(14);}}}}
 /* ---------- game information (I) ---------- */
 async function info(){s.start();const P=H.purse(),min=P.minutes==null?480:P.minutes,h=Math.floor(min/60),L=[],B=k=>H.buff(k);
  const row=(w,v)=>L.push(v===undefined?w:w+'\x03r\t124'+v);
  if(P.light)row('\x03l\n\n\t024'+'Light',P.light===true?1:P.light);const lead=()=>L.length?'\x01\n\t024':'\n\n\t024',add=(w,v)=>L.push((L.length?'\x03l\n\t024':'\x03l\n\n\t024')+w+(v===undefined?'':'\x03r\t124'+v));
  for(const [k,w] of [['fire','Fire'],['electricity','Electricity'],['cold','Cold'],['poison','Poison/Acid']])if(B(k))add(w,B(k));if(P.eye)add('Clairvoyance');if(B('levitate'))add('Levitate');if(B('water'))add('Walk on Water');
  const DAYS=['Ten','One','Two','Three','Four','Five','Six','Seven','Eight','Nine'];
  const t=F(W('Game Information',O.about),H.gameName(),DAYS[(P.day||1)%10],h>12?h-12:h||12,min%60,h<12?'a':'p',P.day||1,P.year||0,L.join(''));
  s.size(28,88,20,160,92+(L.length?L.length*9+13:0));s.open(28);s.text(28,t);s.setButtons([[0,0,320,200,'Escape']]);s.show();await s.anyKey();s.close(28);s.stop();}
 /* ---------- the control panel ---------- */
 async function panel(){const R=root.XeenWayIn,ours=!!R&&R.on(),own=s.windows(23),six=own[3]<140;s.start();if(ours)s.size(23,own[0],own[1],own[2],own[3]+R.ROW,own[4]);s.open(23);const AT=[[135,56,'E'],[135,75,'M'],[135,94,'L'],[214,56,'S'],[214,75,'A'],[214,94,'Q'],[135,113,'T'],[214,113,'P'],[175,132,'W']].filter(a=>!six||!/[TP]/.test(a[2])).map(a=>six&&a[2]==='W'?[175,113,'W']:a);let r=null;   /* Swords' panel is a row shorter: no text and speech switches (1738:13d2) */
  while(!r){const o=H.options(),on=v=>v?W('\x0c15on','\x0c15on\x0c11'):W('\x0c32off','\x0c32off\x0c11'),[X,Y]=s.windows(23);s.text(23,'\r');AT.forEach(([x,y,k])=>s.draw('cpanel.icn',{E:o.effects,M:o.music,T:o.text,P:o.speech}[k]?1:0,x,y));
   s.text(23,F(W('Control Panel',O.panel),
     F(W('load\t141DOS',O.panelKeys),on(o.effects),on(o.music),on(o.text),on(o.speech)),H.saveName()));
   const more=ours?[R.panel(s)]:[];   /* (ours) one more button, under the original's */
   s.setButtons([...AT.map(([x,y,k])=>[x,y,30,13,k,k==='W'?[108,y-1,100,15]:x<200?[94,y-1,74,15]:[167,y-1,79,15]]),...more]);   /* the last: a key with its name, for the phone */s.show();const k=await s.key();
   if(k==='E'||k==='M'||k==='T'||k==='P')H.setOption({E:'effects',M:'music',T:'text',P:'speech'}[k]);
   else if(k==='S'){if(H.inFight())await T.note(W('No Saving Allowed',O.noSaveNow));else await saved(H.save());}
   else if(k==='A'){if(H.inFight())await T.note(W('No Saving Allowed',O.noSaveNow));else r='saveas';}
   else if(k==='L'){if(H.inFight())await T.note(W('No Loading Allowed',O.noLoadNow));else r='load';}
   else if(k==='Q'){if(await T.ask(W('you want to quit',O.leaveGame)))r='quit';}
   else if(k==='W'){if(await T.ask(W("want Mr. Wizard",O.callWizard)))r='wizard';}
   else if(k==='Rabblings'||k==='R'&&ours)r='rabblings';
   else if(k===null||k==='Escape')r='done';}
  s.close(23);if(ours)s.unsize(23);s.stop();return r;}
 async function saved(ok){await T.note(ok?F(W('has been saved',O.kept),H.saveName()):O.notKept,11);}
 return {sheet,items,quick,notes,info,panel,saved,exchange,pick};}
root.XeenHero={create,RATE};
})(window);
