// ---------- Blade of Destiny: what heroes wear, use, eat, brew and catch; how time treats them; rising in level ----------
// Our own code from our own notes (FORMATS.md, "Heroes"). No DOM. Messages come back as [line of TEXT.LTX, ...fill].
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,R=node?require('./roa1.js'):root.ROA1,P=node?require('./roa1places.js'):root.ROA1PLACES,M=node?require('./roa1magic.js'):root.ROA1MAGIC;
const s8=v=>v>127?v-256:v,s16=(b,o)=>(b[o]|b[o+1]<<8)<<16>>16,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,trunc=Math.trunc,seq=n=>Array.from({length:n},(_,i)=>i);
const {SLOT,FLAG,THING}=P,HOUR=M.HOUR,MINUTE=M.MINUTE,d=(rnd,n)=>1+Math.floor(rnd()*n),sum=(rnd,n,die=6)=>{let t=0;for(let i=0;i<n;i++)t+=d(rnd,die);return t;};

// ---------- the program's tables ----------
function findHeroes(exe){const b=exe instanceof Uint8Array?exe:new Uint8Array(exe),out={},is=(o,L)=>L.every((v,i)=>s16(b,o+2*i)===v);
  // what each class can not use: 12 lists of items ending in -1, straight before the bows (row of 9 x 8, then FF); warriors
  // may use no poisons (57, 55, 141, 144, ...), which marks the place. Each list is read as it stands.
  let p=-1;for(let o=0;o+30<b.length;o++)if(b[o]===57&&is(o,[57,55,141,144,56,58,59,143,142])){p=o;break;}
  if(p>0){const back=o=>{let q=o-4;while(q>0&&s16(b,q)!==-1)q-=2;return q+2;};let q=back(p)-4;while(s16(b,q-2)>0&&s16(b,q-2)<254)q-=2;out.unfit=[[]];for(let c=1;c<=12;c++){const L=[];while(L.length<90&&s16(b,q)!==-1){L.push(s16(b,q));q+=2;}q+=2;out.unfit.push(L);}}
  // things with magic in them: a row of 3 for each (group, charges, what it does)
  // herbs of the wild: 12 rows of 4: item, chance in percent, how many at most, how hard; then FF 0 0 0
  const HERBS=new Set([60,61,62,63,64,122,123,124,125,126,127,128,129,130,131,132,156,157]);
  for(let o=26;o+52<b.length;o++)if(b[o+48]===255&&!b[o+49]&&seq(12).every(k=>HERBS.has(b[o+4*k])&&b[o+4*k+1]<=99&&b[o+4*k+2]<=9&&b[o+4*k+3]<=30)&&new Set(seq(12).map(k=>b[o+4*k])).size===12){out.herbs=seq(12).map(k=>({item:b[o+4*k],chance:b[o+4*k+1],most:b[o+4*k+2],harder:b[o+4*k+3]}));
      out.nightFights=seq(4).map(k=>s16(b,o-8+2*k));out.schools=seq(9).map(k=>[b[o-26+2*k],b[o-25+2*k]]);break;}
  // recipes: 13 rows of 28: recipe, up to 10 parts (the first is the flask), result, astral points, how hard, hours
  for(let o=0;o+364<b.length;o++){if(b[o]!==186||b[o+1]||b[o+2]!==31)continue;const row=k=>{const q=o+28*k,parts=[];for(let i=0;i<10&&s16(b,q+2+2*i)!==-1;i++)parts.push(s16(b,q+2+2*i));return {recipe:s16(b,q),parts,makes:s16(b,q+22),astral:s16(b,q+24),harder:b[q+26],hours:b[q+27]};},L=seq(13).map(row);
    if(L.every(r=>r.parts.length>3&&r.parts.every(v=>v>0&&v<254)&&r.makes>0&&r.makes<254&&r.hours)){out.recipes=L;break;}}
  // experience for each level: 0, 100, 300, 600, ...
  for(let o=0;o+84<b.length;o++)if(!b[o]&&b[o+4]===100&&u32(b,o)===0&&u32(b,o+4)===100&&u32(b,o+8)===300&&u32(b,o+12)===600){out.levels=seq(21).map(k=>u32(b,o+4*k));break;}
  // tries at a new level: skills for 12 classes, spells for the 6 that cast, how many can be swapped, resistance by class
  for(let o=0;o+37<b.length;o++)if(b[o]===20&&seq(12).every(k=>b[o+k]>=10&&b[o+k]<=30)&&seq(6).every(k=>b[o+12+k]>=15&&b[o+12+k]<=50)&&b[o+18]===5&&b[o+19]===5&&b[o+20]===5&&!b[o+21]&&!b[o+24]&&s8(b[o+29])===-2){
    out.rise={skills:[0,...b.subarray(o,o+12)],spells:[0,0,0,0,0,0,0,...b.subarray(o+12,o+18)],swap:[0,0,0,0,0,0,0,...b.subarray(o+18,o+24)],resistance:seq(13).map(k=>s8(b[o+24+k]))};break;}
  // the spells each school of magic knows best: nine lists after the twelve groups, starting 1 2 3 4 5 42
  for(let o=0;o+130<b.length;o++)if(b[o]===1&&is(o,[1,2,3,4,5,42,-1,7])){out.special=[];let q=o;for(let i=0;i<9;i++){const L=[];while(s16(b,q)!==-1&&L.length<20){L.push(s16(b,q));q+=2;}q+=2;out.special.push(L);}break;}
  // the 32 colours of portraits and small pictures: black, two blues, skin ..., green in 22nd place, white at the end
  for(let o=0;o+96<b.length;o++)if(b[o+5]===63&&!b[o]&&!b[o+3]&&!b[o+4]&&b[o+66]===0&&b[o+67]===63&&b[o+68]===0&&b[o+93]===60&&b[o+94]===60&&b[o+95]===60&&b.subarray(o,o+96).every(v=>v<64)){out.colours=b.slice(o,o+96);break;}
  return out;}

// ---------- wearing ----------
const CROWNS=[217,171,245];                             // coronets are worn on the head though they are no armour
// Magic things that change their wearer: item -> [what, how much]. The cursed helmet and the skull belt show in the sheet.
const WORN={183:[['attributes','strength','now'],5],196:[['attributes','charisma','now'],-1],215:[['attributes','necrophobia','now'],-2],217:[['magic_resistance'],2],165:[['magic_resistance'],2],182:[['attributes','necrophobia','now'],-4],70:[['skills',50],2]},
  CARRIED={161:[['skills',29],3],163:[['magic_resistance'],5]};
const shift=(h,[path,n],sign)=>{let o=h;for(const k of path.slice(0,-1))o=o[k];o[path[path.length-1]]+=sign*n;};
const fits=(it,slot)=>it.armour?P.wornAt(it)===slot:CROWNS.includes(it.id)&&slot===SLOT.HEAD||slot===SLOT.RIGHT||slot===SLOT.LEFT;
const twoHanded=it=>it.weapon&&it.group===6;
// Puts a thing from the pack to a place on the body. Null if it worked, else a message.
function wear(h,entry,slot,T,items){const it=items[entry.item],old=h.items.find(e=>e.slot===slot),other=slot===SLOT.RIGHT?SLOT.LEFT:slot===SLOT.LEFT?SLOT.RIGHT:-1;
  if(((T.unfit||[])[h.class]||[]).includes(it.id))return [221,P.shown(h),'@'+(h.female?593+h.class:9+h.class),it.name];
  if(!fits(it,slot))return [222,it.name];
  const held=other>=0&&h.items.find(e=>e.slot===other&&e!==entry);if(held&&(twoHanded(it)||twoHanded(items[held.item])))return [829,P.shown(h)];
  const from=entry.slot;if(old&&from<SLOT.PACK&&!fits(items[old.item],from))return [222,items[old.item].name];
  if(old&&WORN[old.item]&&from>=SLOT.PACK)shift(h,WORN[old.item],-1);P.wear(h,entry,slot);if(WORN[it.id]&&from>=SLOT.PACK)shift(h,WORN[it.id],1);return null;}
function takeOff(h,entry){let slot=SLOT.PACK;while(h.items.some(e=>e.slot===slot))slot++;if(slot>=SLOT.COUNT)return [438];if(WORN[entry.item])shift(h,WORN[entry.item],-1);entry.slot=slot;h.items.sort((a,b)=>a.slot-b.slot);return null;}
// Anything that leaves or enters a pack goes through these two, so that amulets and the magic sickle work while carried.
function drop(h,entry,count,items){const it=items[entry.item];if(it.personal)return [454,it.name];if(entry.slot<SLOT.PACK&&WORN[it.id])shift(h,WORN[it.id],-1);if(CARRIED[it.id])shift(h,CARRIED[it.id],-1);P.take(h,entry,count,items);return null;}
function get(h,id,count,items){const n=P.give(h,id,count,items);if(n&&CARRIED[id])shift(h,CARRIED[id],1);return n;}
const BUNDLES={251:[10,200],252:[13,50],253:[40,20]};   // 200 arrows, 50 bolts, 20 climbing hooks
function getAll(state,id,count,items){if(BUNDLES[id])[id,count]=BUNDLES[id];let left=count;for(const h of state.heroes)if(left&&!h.gone&&P.together(state,h))left-=get(h,id,left,items);return count-left;}
function pass(from,entry,to,count,items){const it=items[entry.item];if(it.personal)return [454,it.name];const old={...entry},n=get(to,it.id,Math.max(1,count),items);if(!n)return [779,P.shown(to)];
  if(!it.stacks){const e=to.items.filter(e=>e.item===it.id).sort((a,b)=>b.slot-a.slot)[0];Object.assign(e,{...old,slot:e.slot});}drop(from,entry,n,items);return null;}

// ---------- eating, drinking, medicines ----------
const POISON_ITEMS=[55,56,57,58,59,141,142,143,144],TOXIC=[122,126,132,62],RAW=[128,129,130,157,156,124,131];
const ELIXIRS=[147,148,149,150,151,152,153],BAD=[226,227,228,229,230,231,232],GLASS=31;
const words=n=>[n,'@392',n>1?'@393':''];
const cureIllness=(h,k)=>{if(h.ill.includes(k)){h.ill=h.ill.filter(v=>v!==k);mending(h,'ill',k);}},curePoison=(h,k)=>{h.poisoned=h.poisoned.filter(v=>v!==k);mending(h,'poisoned',k);};
const mending=(h,kind,k)=>{const c=(h.course=h.course||{})[kind+k];if(c)c.well=true;};
const heal=(h,n)=>{n=Math.max(0,Math.min(n,h.lifeMax-h.life));h.life+=n;return n;};
function consume(owner,entry,h,items,rnd=Math.random){
  const it=items[entry.item],id=it.id,empty=k=>P.give(owner,k,1,items),used=()=>P.take(owner,entry,1,items);
  if(it.food){if(it.group===1){h.hunger=Math.max(0,h.hunger-it.row);used();return [207];}
    if(entry.flags&FLAG.EMPTY)return [429];h.thirst=Math.max(0,h.thirst-it.row);
    if(id===30)entry.flags|=entry.flags&FLAG.HALF?FLAG.EMPTY:FLAG.HALF;else{used();if(id===92||id===91)drunk(h);else if(id!==23)empty(GLASS);}return [208];}
  if(!it.herb)return [206];
  if(!it.group&&(RAW.includes(id)))return [499];if(TOXIC.includes(id)||POISON_ITEMS.includes(id))return [500];
  const who=P.shown(h);used();
  if(!it.group)switch(id){
    case 63:M.change(h,['attributes','strength','now'],2,12*HOUR);heal(h,2);return [501];
    case 60:return [502,heal(h,d(rnd,6))];
    case 123:case 125:{const k=h.poisoned[0];if(k&&k<=(id===123?5:10))curePoison(h,k);M.change(h,['tough'],id===123?1:2,24*HOUR);return [503,who];}
    case 127:for(let k=9;k<19;k++)M.change(h,['skills',k],2,5*HOUR);return [504,who];
    case 61:return [505,heal(h,10)];
    case 64:h.deepSleep=1;return [51.5,who];}
  let k=ELIXIRS.indexOf(id);if(k>=0){empty(GLASS);M.change(h,['attributes',R.ATTRIBUTES[k],'now'],5,HOUR);return [509,who,'@'+(412+k),5];}
  k=BAD.indexOf(id);if(k>=0){empty(GLASS);M.change(h,['attributes',R.ATTRIBUTES[k],'now'],-7,HOUR);return [656,who,'@'+(412+k),7];}
  empty(id===146?42:GLASS);const caster=h.class>=7,astral=n=>{const v=Math.max(0,Math.min(n,h.astralMax-h.astral));h.astral+=v;return v;};
  switch(id){
    case 145:return [510,who,...words(heal(h,10))];case 146:return [510,who,...words(heal(h,d(rnd,20)+10))];
    case 236:h.lifeMax+=h.lifeLost;h.lifeLost=0;h.life=h.lifeMax;for(const v of [2,3])cureIllness(h,v);if(h.poisoned[0]<7)curePoison(h,h.poisoned[0]);return [511,who,h.female?'SHE':'HE'];
    case 237:h.deepSleep=3;return [738,who];
    case 154:return caster?[512,...words(astral(10)),who]:[804];
    case 155:{if(!caster)return [804];const v=astral(30);return h.astral>=h.astralMax?[513,who]:[512,...words(v),who];}
    case 180:if(h.poisoned[0]<5)curePoison(h,h.poisoned[0]);return [467,who];
    case 223:if(h.ill.length)cureIllness(h,h.ill[0]);return [467,who];}
  return [571];}
function drunk(h){if(h.drunk)return;h.drunk=1;for(const [k,n] of DRUNK)h.attributes[k].now+=n;}
const DRUNK=[['courage',1],['wisdom',-1],['charisma',-1],['dexterity',-1],['agility',-1],['intuition',1],['strength',1],['superstition',1],['acrophobia',-1],['claustrophobia',-1],['avarice',1],['necrophobia',-1],['curiosity',1],['violent_temper',1]];
function sober(h){if(!h.drunk)return;h.drunk=0;for(const [k,n] of DRUNK)h.attributes[k].now-=n;}

// ---------- using things ----------
const RECIPES={167:639,169:640,202:649,203:650,204:651,205:652,206:653,186:681,240:682,242:684,243:685,244:686,241:683},PAPERS={170:641,187:645,189:646,190:647,192:648,222:654,224:655,235:657,247:759};
// c: {state, items, T (places), magic (tables of roa1magic), rnd, target}. Returns {text:[...]} or {spell:{line,fill}}, or {needs:'target'}.
function use(c,h,entry){const it=c.items[entry.item],id=it.id,rnd=c.rnd||Math.random,who=P.shown(h),S=c.state;
  if(it.food||it.herb&&!POISON_ITEMS.includes(id)&&id!==166&&id!==168)return {text:consume(h,entry,c.target||h,c.items,rnd)};
  if(RECIPES[id])return {text:[636,'@'+RECIPES[id]]};if(PAPERS[id])return {text:[PAPERS[id]]};
  if(id===176){if(!S.debtBook){S.debtBook=true;for(const g of P.fit(S))g.experience+=15;(S.people=S.people||{})[2]=1;}return {text:[642]};}
  if(id===179){if(!S.orcPlan&&P.testSkill(h,40,4,c.T.skills,rnd)<=0)return {text:[643]};if(!S.orcPlan){S.orcPlan=true;const L=P.fit(S);for(const g of L)g.experience+=trunc(20/L.length);}return {text:[644]};}
  if(id===238||id===239)return {text:[687]};
  if(id===246){h.spells[75]+=2;P.take(h,entry,1,c.items);return {text:[749]};}
  if(id===221){if(c.bag)c.bag();P.take(h,entry,1,c.items);return {text:[775]};}
  if(id===THING.TORCH||id===THING.LAMP){if(!h.items.some(e=>e.item===85))return {spell:{line:122,fill:[who]}};if(id===THING.TORCH){P.lightTorch(h,entry);return {spell:{line:108,fill:[who]}};}return {spell:{line:P.lightLamp(h,entry,c.items)?119:120,fill:[who]}};}
  if(id===THING.LAMP_LIT){const oil=h.items.find(e=>e.item===THING.OIL);if(!oil)return {spell:{line:120,fill:[who]}};entry.burn=100;P.take(h,oil,1,c.items);P.give(h,THING.FLASK,1,c.items);return {spell:{line:119,fill:[who]}};}
  if(POISON_ITEMS.includes(id)||id===166||id===168){const w=h.items.find(e=>e.slot===SLOT.RIGHT);if(!w||[9,19,12].includes(w.item))return {text:[805,who]};if(id===166)w.sick=true;else if(id===168)w.vomit=true;else Object.assign(w,{poison:VENOM[id],doses:5});
    P.take(h,entry,1,c.items);P.give(h,id===166||id===168?42:GLASS,1,c.items);return {text:[739,c.items[w.item].name]};}
  const kind={165:61,171:62,245:62,174:82}[id];
  if(kind){if(!(entry.count>0))return {text:[638]};if(kind!==82&&!c.target)return {needs:'target'};entry.count--;const t=c.target;
    if(kind===61){M.change(t,['magic_resistance'],2,HOUR);return {spell:{line:98,fill:[P.shown(t)]}};}
    if(kind===62){M.change(t,['armourBonus'],5,5*MINUTE);return {spell:{line:100,fill:[P.shown(t),5]}};}
    S.light=3*HOUR;return {spell:{line:110,fill:[]}};}
  return {text:[571]};}
const VENOM={55:1,56:2,57:3,58:4,59:5,144:6,141:7,142:8,143:9};       // which poison each flask puts on a blade

// ---------- brewing ----------
const recipesOf=(h,T)=>(T.recipes||[]).filter(r=>h.items.some(e=>e.item===r.recipe));
function missing(h,r){const L=h.items.map(e=>({item:e.item,n:Math.max(1,e.count)}));for(const id of r.parts){const e=L.find(e=>e.item===id&&e.n>0);if(!e)return id;e.n--;}return 0;}
// Brews at once; the caller lets the hours pass. True if the potion turned out well; the flask is left if not.
function brew(h,r,T,items,rnd=Math.random){for(const id of r.parts){const e=h.items.find(e=>e.item===id);if(!e)return null;P.take(h,e,1,items);if(id===91||id===92)P.give(h,GLASS,1,items);if(id===THING.OIL)P.give(h,THING.FLASK,1,items);}
  h.astral=Math.max(0,h.astral-r.astral);const ok=P.testSkill(h,32,r.harder,T.skills,rnd)>0;P.give(h,ok?r.makes:r.parts[0],1,items);return ok;}

// ---------- healing by skill ----------
const best=(state,skill,T)=>P.fit(state).map(h=>[h,T.skills[skill].test.reduce((n,k)=>n+P.value(h,k),0)+h.skills[skill]]).sort((a,b)=>b[1]-a[1]).map(v=>v[0])[0];
const REMEDY={2:[123,61,60,64,124,129,125,156,130],4:[124],5:[[130,63]],6:[61],7:[130]};
const hurtMore=(h)=>{const n=Math.min(3,h.life-1);h.life-=n;return n;};
// skill 44 poison, 45 disease, 46 wounds. Returns messages; rests the patient for four hours or a day afterwards.
function treat(state,h,t,skill,harder,T,tables,items,rnd=Math.random){const a=P.shown(h),b=P.shown(t),test=n=>P.testSkill(h,skill,harder+n,T.skills,rnd);
  const now=state.day*1440+state.minutes,rested=()=>(t.healed||0)>now;
  if(skill===44){const k=t.poisoned[0];if(!k)return [[463,b]];if(rested())return [[697,b]];t.healed=now+240;if(test(0)<=0)return [[688,a,b]];P.pass(state,20);if(test(tables.poison.price[k])<=0)return [[689,a,b]];curePoison(t,k);return [[690,a,b]];}
  if(skill===45){const k=t.ill[0];if(!k)return [[462,b]];if(rested())return [[697,b]];const L=REMEDY[k],use=L?L.find(v=>[].concat(v).every(id=>h.items.some(e=>e.item===id))):[];if(!use)return [['s118',a]];
    P.pass(state,5);t.healed=now+240;if(test(0)<=0)return [[696,a,b]];const n=test(tables.illness.price[k]);if(n>0&&k!==1&&k!==3){const v=heal(t,n);cureIllness(t,k);for(const id of [].concat(use))P.take(h,h.items.find(e=>e.item===id),1,items);return [[695,a,b,b,v]];}return [[694,b,hurtMore(t)]];}
  if(t.life>=t.lifeMax)return [[461,b]];if(rested())return [[697,b]];t.healed=now+1440;if(test(0)<=0){if(d(rnd,20)<=7&&!t.ill.includes(1)){catchIllness(t,1);return [[699,a,b]];}return [[698,a,b]];}
  if(test(0)>0){const v=Math.max(1,h.skills[46]);return [[691,a,b,(heal(t,v),v)]];}return [[694,b,hurtMore(t)]];}

// ---------- illness and poison ----------
// Illnesses move once a day, poisons every five minutes. course['ill2'] = {n: how long, lost strength, agility, on, well}.
const catchIllness=(h,k)=>{if(P.alive(h)&&!h.ill.includes(k)){h.ill.push(k);(h.course=h.course||{})['ill'+k]={n:0,s:0,a:0};}};
const takePoison=(h,k)=>{if(P.alive(h)&&!h.poisoned.includes(k)){h.poisoned.push(k);(h.course=h.course||{})['poisoned'+k]={n:0,s:0,a:0};}};
const weaken=(h,c,s,a)=>{h.attributes.strength.now-=s;h.attributes.agility.now-=a;c.s+=s;c.a+=a;},blows=(h,n)=>{for(let k=0;k<7;k++){h.attack[k]+=n;h.parry[k]+=n;}};
function lose(h,n){if(n<=0||!P.alive(h))return;h.life=Math.max(0,h.life-n);if(!h.life){h.dead=true;h.ill=[];h.poisoned=[];h.course={};}}
const FEARS=['superstition','acrophobia','claustrophobia','avarice','necrophobia','curiosity','violent_temper'];
function sickDay(state,rnd=Math.random){const news=[],say=(...m)=>news.push(m);
  for(const h of state.heroes){if(!P.alive(h))continue;const C=h.course=h.course||{},who=P.shown(h),on=k=>h.ill.includes(k)&&(C['ill'+k]=C['ill'+k]||{n:0,s:0,a:0}),done=(k)=>{h.ill=h.ill.filter(v=>v!==k);if(C['ill'+k])C['ill'+k].well=true;},infect=(k,odds)=>{for(const g of P.fit(state))if(g!==h&&d(rnd,100)<=odds)catchIllness(g,k);};
    let c;
    if(c=on(1)){if(++c.n>13){done(1);say(561,who);}else{lose(h,Math.max(0,sum(rnd,2)-(c.n-1)));if(h.attributes.strength.now>0){weaken(h,c,1,0);say(572,who);}}}
    if(P.alive(h)&&(c=on(2))){if(!c.on){c.on=1;blows(h,-2);weaken(h,c,5,2);say(574,who);}if(++c.n>2)infect(2,20);if(d(rnd,100)<5){done(2);catchIllness(h,3);}else if(c.n>d(rnd,3)+4)done(2);else lose(h,d(rnd,6)-1);}
    if(P.alive(h)&&(c=on(3))){if(!c.on){c.on=1;blows(h,-4);weaken(h,c,trunc(h.attributes.strength.now/2),trunc(h.attributes.agility.now/2));}say(577,who);if(++c.n>3&&d(rnd,100)<=25){h.attributes.strength.normal--;h.attributes.strength.now--;const n=trunc(c.n/3);h.lifeMax-=n;h.life=Math.min(h.life,h.lifeMax);lose(h,n);done(3);say(576,who);}else{infect(3,20);lose(h,d(rnd,6)+2);}}
    if(P.alive(h)&&(c=on(4))){if(++c.n>d(rnd,3)+4)done(4);else{weaken(h,c,d(rnd,6),d(rnd,6));say(579,who);}}
    if(P.alive(h)&&(c=on(5))){const elf=h.class>=10;if(++c.n>7){if(d(rnd,100)<=(elf?30:20)){say(580,who);lose(h,1000);}else done(5);}else if(c.n>3){if(!c.on){c.on=1;weaken(h,c,5,0);say(581,who,h.female?'SHE':'HE');}infect(5,5);lose(h,sum(rnd,elf?2:1)+c.n-1);}}
    if(P.alive(h)&&(c=on(6))){if(++c.n>5){done(6);h.lifeMax--;h.life=Math.min(h.life,h.lifeMax);say(583,who);}else{weaken(h,c,1,1);say(740,who);}}
    if(P.alive(h)&&(c=on(7))){say(747,who);if(++c.n>5&&d(rnd,100)<=30)lose(h,1000);else for(const g of P.fit(state))if(g!==h&&d(rnd,100)<=10){lose(g,d(rnd,6));say(791,who);}}
    for(const k in C){c=C[k];if(!c.well||!k.startsWith('ill'))continue;if(c.on){c.on=0;const f=k==='ill2'?2:k==='ill3'?4:0;if(f){blows(h,f);h.attributes.strength.now+=c.s;h.attributes.agility.now+=c.a;c.s=c.a=0;say(f===2?575:576,who);}}
      if(c.s>0){c.s--;h.attributes.strength.now++;say(573,who);}if(c.a>0){c.a--;h.attributes.agility.now++;say(578,who);}if(!c.s&&!c.a)delete C[k];}
    if(h.attributes.strength.now<=0||h.attributes.agility.now<=0)lose(h,1000);}
  return news;}
function poisonSteps(state,steps,rnd=Math.random){const news=[],say=(...m)=>news.push(m);
  for(const h of state.heroes){if(!P.alive(h)||!h.poisoned.length&&!Object.keys(h.course||{}).some(k=>k.startsWith('poisoned')))continue;const C=h.course=h.course||{},who=P.shown(h);
    for(let i=0;i<steps&&P.alive(h);i++)for(const id of [1,2,3,4,5,6,7,8,9]){const key='poisoned'+id,ill=h.poisoned.includes(id);if(ill&&!C[key])C[key]={n:0,s:0,a:0};const c=C[key];if(!c)continue;
      const end=()=>{h.poisoned=h.poisoned.filter(v=>v!==id);c.well=true;};if(!ill&&!c.well)c.well=true;
      if(!c.well){const hour=c.n%12===0;
        if(id===1){if(c.n>=6)weaken(h,c,1,1);lose(h,d(rnd,6));}
        else if(id===2){if(c.n>=2&&!c.on){c.on=1;blows(h,-2);weaken(h,c,2,2);say(37,who);}if(c.n>=120)end();}
        else if(id===3){if(!c.on){c.on=1;h.attributes.courage.now-=2;for(const k of FEARS)h.attributes[k].now+=2;h.scared=true;say(39,who);}if(c.n>=7)end();}
        else if(id===4){if(!c.on){c.on=1;h.drugged=true;say(41,who);}if(c.n>=20)end();}
        else if(id===5){if(c.n>=sum(rnd,2)*12)end();if(hour)lose(h,sum(rnd,2)-3);}
        else if(id===6){if(c.n>=48)end();if(hour)lose(h,d(rnd,6)+2);}
        else if(id===7){if(c.n>=24)end();lose(h,sum(rnd,2));}
        else if(id===8){if(c.n>=3)end();lose(h,sum(rnd,50));}
        else{if(c.n>=sum(rnd,3))end();const n=d(rnd,6)+2;if(h.astral>=n){h.astral-=n;c.m=(c.m||0)+n;say(43,who,n);}}}
      else if(c.on){c.on=0;if(id===2){blows(h,2);h.attributes.strength.now+=c.s;h.attributes.agility.now+=c.a;c.s=c.a=0;say(38,who);}if(id===3){h.attributes.courage.now+=2;for(const k of FEARS)h.attributes[k].now-=2;h.scared=false;say(40,who);}if(id===4){h.drugged=false;say(42,who);}}
      else if(c.n%12===0){if(c.s>0){c.s--;h.attributes.strength.now++;}if(c.a>0){c.a--;h.attributes.agility.now++;}if(c.m>0){c.m--;h.astral++;}}
      c.n++;if(!P.alive(h))break;if(c.well&&!c.on&&!c.s&&!c.a&&!c.m)delete C[key];if(h.attributes.strength.now<=0||h.attributes.agility.now<=0){lose(h,1000);break;}}}
  return news;}

// ---------- hours and days ----------
const full=h=>h.items.find(e=>e.item===30&&!(e.flags&FLAG.EMPTY));
// Every hour hunger grows by 2 and, outside towns, thirst by 4; at rest a third of it, rounded down as the program does.
// Above 90 a hero eats and drinks from the pack; at 100 each hour costs a life point.
function hour(state,items,rested){const news=[],bag=id=>state.heroes.some(h=>!h.gone&&h.items.some(e=>e.item===id)),slow=rested?3:1;
  for(const h of state.heroes){if(!P.alive(h)||h.jail)continue;const who=P.shown(h),amulet=h.items.some(e=>e.item===175),his=h.female?'HER':'HIS';
    if(h.items.some(e=>e.item===197&&e.slot===SLOT.BODY))lose(h,1);
    if(bag(184)||amulet)h.hunger=Math.min(20,h.hunger);
    else{if(h.hunger>90){const e=h.items.find(e=>e.item===45);if(e){consume(h,e,h,items);if(!h.items.some(e=>e.item===45))news.push([800,who,his]);}else if(h.hunger<100)news.push([798,who]);}
      if(h.hunger<100)h.hunger=Math.min(100,h.hunger+trunc(2/slow));else starve(h,news,223);}
    if(bag(185)||amulet)h.thirst=Math.min(20,h.thirst);
    else if(state.wild){if(h.thirst>90){const e=h.items.find(e=>e.item===23)||full(h);if(e){consume(h,e,h,items);if(!full(h)&&!h.items.some(e=>e.item===23))news.push([799,who,his]);}else if(h.thirst<100)news.push([797,who]);}
      if(h.thirst<100)h.thirst=Math.min(100,h.thirst+trunc(4/slow));else starve(h,news,224);}}
  return news;}
function starve(h,news,line){h.life--;news.push([line,P.shown(h)]);if(h.life<=0){h.life=1;if(h.lifeMax>=2){h.lifeMax--;h.lifeLost++;}}}
// A year has twelve months of 30 days and five days without a name. Day 1 is the first of Praios; the game begins on day 17
// of the year 15, an Earth Day.
function date(day){const k=(day-1)%365,year=15+trunc((day-1)/365);return {day:k%30+1,month:k<360?trunc(k/30)+1:13,year,weekday:(day+1)%7,nameless:k>=360?k-359:0};}
const season=month=>[7,8,9].includes(month)?'winter':[10,11,12].includes(month)?'spring':[1,2,3].includes(month)?'summer':'autumn';

// Lets time pass and collects what the heroes have to say about it in state.news.
function passing(items,rnd=Math.random){return (state,minutes,rested,hours,steps,midnights)=>{const news=state.news=state.news||[];M.tickState(state,minutes*MINUTE);
  for(let i=0;i<hours;i++)news.push(...hour(state,items,rested));if(steps)news.push(...poisonSteps(state,steps,rnd));
  for(let i=0;i<midnights;i++){news.push(...sickDay(state,rnd));for(const h of state.heroes)sober(h);}};}

// ---------- in the wild ----------
// A night in the open: 1d6 + quality life (and astral points for those who cast), as in an inn; -3 is the plain ground.
function gather(h,hours,harder,T,places,items,rnd=Math.random){const found=[];for(const r of T.herbs||[])if(d(rnd,100)<=r.chance&&P.testSkill(h,29,r.harder-(hours-1)+harder,places.skills,rnd)>0){const n=get(h,r.item,d(rnd,r.most),items);if(n)found.push([r.item,n]);}return found;}
function forage(state,h,harder,places,items,rnd=Math.random){const water=P.testSkill(h,31,harder+5,places.skills,rnd)>0||state.findWater>0,game=P.testSkill(h,26,harder+5,places.skills,rnd)>0||state.goodHunt>0;
  if(water)for(const g of P.fit(state)){g.thirst=0;for(const e of g.items)if(e.item===30)e.flags&=~(FLAG.HALF|FLAG.EMPTY);}if(game){for(const g of P.fit(state))g.hunger=0;getAll(state,45,d(rnd,3),items);}return {water,game};}

// ---------- rising ----------
const due=(h,T)=>P.alive(h)&&h.level<20&&!!T.levels&&h.experience>T.levels[h.level];
const baseOf=h=>{const n=h.attributes.intuition.normal+h.attributes.strength.normal+h.attributes.agility.normal;return trunc((n+2)/5);};
const resistance=(h,T)=>trunc((h.attributes.wisdom.normal+h.attributes.courage.normal+h.level)/3)-2*h.attributes.superstition.normal+T.rise.resistance[h.class]+(h.items.some(e=>e.item===217&&e.slot===0)?2:0)+(h.items.some(e=>e.item===165&&e.slot===4)?2:0)+(h.items.some(e=>e.item===163)?5:0);
// up: a good attribute (0-6) to raise, down: a bad one (7-13) to lower (three dice of 20, one at or below it is enough);
// life: how much of the d6+2 a spell caster puts into life. Tries are left in h.tries for raise().
function rise(h,choice,T,rnd=Math.random){const A=k=>h.attributes[R.ATTRIBUTES[k]],out={lowered:false},before=baseOf(h);h.level++;h.raised={};
  if(choice.up>=0&&A(choice.up).normal<20){A(choice.up).normal++;A(choice.up).now++;}
  if(choice.down>=7&&A(choice.down).normal>2&&[0,0,0].some(()=>d(rnd,20)<=A(choice.down).normal)){A(choice.down).normal--;A(choice.down).now--;out.lowered=true;}
  const mr=resistance(h,T);out.resistance=mr!==h.magic_resistance?mr:null;h.magic_resistance=mr;h.tries={skills:(h.tries?h.tries.skills:0)+T.rise.skills[h.class],spells:(h.tries?h.tries.spells:0)+T.rise.spells[h.class]};
  let n=choice.points||d(rnd,6);if(h.class>=7){n+=choice.points?0:2;const life=Math.max(0,Math.min(n,choice.life===undefined?trunc(n/2):choice.life));h.lifeMax+=life;h.life+=life;h.astralMax+=n-life;h.astral+=n-life;out.life=life;out.astral=n-life;
    if(choice.convert&&h.class===9){h.tries.spells-=10;const k=2+d(rnd,6);h.astralMax+=k;h.astral+=k;out.converted=k;}}else{h.lifeMax+=n;h.life+=n;out.life=n;}
  const change=baseOf(h)-before;if(change)blows(h,change);out.base=change;return out;}
// How often a value may rise at one level: skills by the program's table; spells once, home spells twice, a school's own three times.
function most(h,kind,k,T,places,magic){if(kind==='skills')return places.skills[k].tries;const from=magic.spells[k].school,own={7:[2],8:[0],9:[1],10:[3,4,5],11:[3,4,5],12:[3,4,5]}[h.class]||[];
  if(h.class===9&&T.special&&T.special[h.school]&&T.special[h.school].includes(k))return 3;const range=h.class===9&&T.schools&&T.schools[h.school];return own.includes(from)||range&&k>=range[0]&&k<=range[1]?2:1;}
// One try: two dice below 11, three from there on (the program rolls 2-12 and 3-18 evenly); more than the value has raises it.
function raise(h,kind,k,T,places,magic,rnd=Math.random,side){const list=h[kind],i=kind==='spells'?k-1:k,key=kind+k,r=h.raised=h.raised||{},c=r[key]=r[key]||{up:0,failed:0};
  if(!h.tries||!(h.tries[kind]>0))return {ok:false,why:'tries'};if(c.up>=most(h,kind,k,T,places,magic)||list[i]>=18)return {ok:false,why:'most'};if(c.failed>=3)return {ok:false,why:'failed'};
  h.tries[kind]--;const v=list[i]>=11?3+Math.floor(rnd()*16):2+Math.floor(rnd()*11);if(v<=list[i]){c.failed++;return {ok:false,why:'roll'};}list[i]++;c.failed=0;c.up++;
  if(kind==='skills'&&k<7){if((side||(h.attack[k]>h.parry[k]?'parry':'attack'))==='parry')h.parry[k]++;else h.attack[k]++;}return {ok:true};}
// For novices the program spends the tries: skills by a list for each class (BSKILLS.DAT: 25 rows of skill, wanted value
// for each class), spells of the hero's own kind first.
function readPlans(b){return seq(13).map(c=>seq(25).map(i=>[s16(b,100*c+4*i),s16(b,100*c+4*i+2)]));}
function spend(h,T,places,magic,plans,rnd=Math.random){let n=0;const step=(kind,k)=>{while(h.tries[kind]>0){const r=raise(h,kind,k,T,places,magic,rnd);if(r.ok){n++;break;}if(r.why!=='roll')break;}};
  for(let i=0;i<6;i++)for(const [k,want] of plans[h.class]||[])if(k>=0&&k<52&&h.skills[k]<want)step('skills',k);
  if(h.class>=7){const order=seq(85).map(i=>i+1).sort((a,b)=>most(h,'spells',b,T,places,magic)-most(h,'spells',a,T,places,magic)||h.spells[b-1]-h.spells[a-1]);for(let i=0;i<4;i++)for(const k of order)if(h.spells[k-1]<11||i>1)step('spells',k);}
  h.tries={skills:0,spells:0};return n;}

const api={findHeroes,WORN,CARRIED,fits,wear,takeOff,drop,get,getAll,pass,consume,use,recipesOf,missing,brew,best,treat,catchIllness,takePoison,lose,sickDay,poisonSteps,hour,date,season,passing,gather,forage,due,rise,raise,most,spend,readPlans,baseOf,resistance,sober,drunk};
if(node)module.exports=api;else root.ROA1HEROES=api;
})(typeof self!=='undefined'?self:this);
