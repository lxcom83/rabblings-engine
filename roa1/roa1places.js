// ---------- Blade of Destiny: shops, inns, taverns, healers, smiths, temples ----------
// Our own code from our own notes (FORMATS.md). Prices and places come from tables in the player's own program,
// found by what they look like. Money is counted in bits: 10 bits are a silver crown, 100 a ducat.
(function(root){
'use strict';
const R=typeof module!=='undefined'&&module.exports?require('./roa1.js'):root.ROA1;
const s8=v=>v>127?v-256:v,u16=(b,o)=>b[o]|b[o+1]<<8,s16=(b,o)=>(u16(b,o)<<16)>>16,trunc=Math.trunc;
const cents=v=>v%10===0&&v>=-90&&v<=90,mod5=v=>v%5===0&&v>=-90&&v<=90;

// ---------- the program's tables ----------
const seq=n=>Array.from({length:n},(_,i)=>i);
// Looks for `n` rows of `size` bytes that all pass, with a closing row; calls pass(byte offset) for each row.
function rows(b,n,size,pass,closes,from=0){
  const last=b.length-size*(n+1);
  for(let p=from;p<=last;p++){if(!closes(p+n*size)||!pass(p))continue;let i=1;while(i<n&&pass(p+i*size))i++;if(i===n)return p;}
  return -1;}
function findPlaces(exe,items){
  const b=exe instanceof Uint8Array?exe:new Uint8Array(exe),out={},ff=p=>u16(b,p)===0xffff;
  // healers: price change in percent, quality (lower is better); 40 and an end row FF 00
  let p=rows(b,40,2,o=>mod5(s8(b[o]))&&b[o+1]>=1&&b[o+1]<=20,o=>b[o]===255&&b[o+1]===0);
  if(p>=0)out.healers=seq(40).map(i=>({price:s8(b[p+2*i]),quality:b[p+2*i+1]}));
  // inns: quality, price change; 76
  p=rows(b,76,4,o=>u16(b,o)>=1&&u16(b,o)<=20&&Math.abs(s16(b,o+2))<=90,o=>ff(o)&&!u16(b,o+2));     // one has 1 percent
  if(p>=0)out.inns=seq(76).map(i=>({quality:u16(b,p+4*i),price:s16(b,p+4*i+2)}));
  // shops: price change, kind (1 weapons, 2 herbs, 3 general), how rare a thing must not be, three extra things; 90
  p=rows(b,90,9,o=>mod5(s8(b[o]))&&b[o+1]>=1&&b[o+1]<=3&&b[o+2]<=20&&[3,5,7].every(k=>u16(b,o+k)<300),o=>true);
  if(p>=0)out.shops=seq(90).map(i=>{const o=p+9*i;return {price:s8(b[o]),kind:b[o+1],rarity:b[o+2],extra:[3,5,7].map(k=>u16(b,o+k)).filter(Boolean)};});
  // smiths: price change, quality; 41, after the shops
  p=rows(b,41,2,o=>mod5(s8(b[o]))&&b[o+1]<=20,o=>b[o]===255&&b[o+1]===0,p<0?0:p+810);
  if(p>=0)out.smiths=seq(41).map(i=>({price:s8(b[p+2*i]),quality:b[p+2*i+1]}));
  // taverns: quality, price change; 88, and straight after the end row the temples of each god, as 14 lists ending in FF
  p=rows(b,88,4,o=>u16(b,o)>=1&&u16(b,o)<=20&&cents(s16(b,o+2)),ff,p<0?0:p);
  if(p>=0){out.taverns=seq(88).map(i=>({quality:u16(b,p+4*i),price:s16(b,p+4*i+2)}));
    let q=p+356;const gods=[[]];for(let g=1;g<=14;g++){const L=[];while(q<b.length&&b[q]!==255&&L.length<40)L.push(b[q++]);q++;gods.push(L);}
    const all=gods.flat();if(all.length&&new Set(all).size===all.length&&all.every(v=>v&&v<=70))out.temples=gods;}
  // miracles: two lists of 15 by god, chance added per 100 crowns given and basic chance; Swafnir (13) grants none
  for(let i=0;i+30<=b.length&&!out.miracles;i++){if(b[i]||b[i+13]||b[i+15]||b[i+28])continue;
    if(seq(15).every(k=>k===0||k===13||b[i+k]>=1&&b[i+k]<=30&&b[i+15+k]>=5&&b[i+15+k]<=30))out.miracles={bonus:[...b.subarray(i,i+15)],dice:[...b.subarray(i+15,i+30)]};}
  // markets: least choice, price change, day of the week (-1 every day), choice (rolled each day); 33
  p=rows(b,33,8,o=>u16(b,o)>=1&&u16(b,o)<=20&&cents(s16(b,o+2))&&s16(b,o+4)>=-1&&s16(b,o+4)<=6&&u16(b,o+6)===0,ff);
  if(p>=0)out.markets=seq(33).map(i=>({rarity:u16(b,p+8*i),price:s16(b,p+8*i+2),day:s16(b,p+8*i+4)}));
  // illnesses: 8 prices, 8 chances; poisons: 10 and 10; one after another, each starting with an unused 0
  const costs=(o,n)=>u16(b,o)===0&&seq(n-1).every(i=>u16(b,o+2+2*i)>=2&&u16(b,o+2+2*i)<=20),odds=(o,n)=>u16(b,o)===0&&seq(n).every(i=>{const v=s16(b,o+2*i);return v>=-90&&v<=90&&v%5===0;});
  for(let i=0;i+72<=b.length;i++)if(costs(i,8)&&odds(i+16,8)&&costs(i+32,10)&&odds(i+52,10)){const L=(o,n)=>seq(n).map(k=>s16(b,o+2*k));
    out.illness={price:L(i,8),chance:L(i+16,8)};out.poison={price:L(i+32,10),chance:L(i+52,10)};break;}
  // skills: three attributes and the tries per level, 52 of them, then where each group of skills starts
  const groups=[0,9,9,10,19,7,26,6,32,9,41,9,50,2];
  for(let i=208;i+14<=b.length;i++)if(groups.every((v,k)=>b[i+k]===v)){out.skills=seq(52).map(k=>({test:[...b.subarray(i-208+4*k,i-205+4*k)],tries:b[i-205+4*k]}));break;}
  // what each class starts with (12 rows of 4, first a weapon), then what everyone gets: waterskin, ration, ration, trousers
  const is=(id,k)=>id>0&&items[id]&&items[id][k];
  if(items)for(let i=0;i+104<=b.length;i++){const v=k=>s16(b,i+2*k);if(v(49)!==v(50)||!is(v(49),'food')||!is(v(51),'armour')||items[v(51)].group!==5)continue;
    if(!seq(48).every(k=>v(k)===-1?k%4>0:is(v(k),'name')&&(k%4>0||items[v(k)].weapon)))continue;
    out.kit={classes:[[],...seq(12).map(c=>seq(4).map(k=>v(4*c+k)).filter(x=>x>0))],all:seq(4).map(k=>v(48+k))};break;}
  return out;}

// ---------- the party ----------
const SLOT={HEAD:0,ARMS:1,BODY:2,RIGHT:3,LEFT:4,LEGS:5,FEET:6,PACK:7,COUNT:23},FLAG={BROKEN:1,HALF:2,EMPTY:4,MAGIC:8,KNOWN:128};
const SKILL={SHOTS:7,THROWS:8,STEALTH:13,SEDUCE:20,HAGGLE:21,PERCEPTION:51},THING={LAMP:25,OIL:41,FLASK:42,TORCH:65,TORCH_LIT:22,LAMP_LIT:249};
const shown=h=>h.alias||h.name;
const alive=h=>!h.dead&&h.life>0;
const value=(h,k)=>{const a=h.attributes[R.ATTRIBUTES[k]];return a.now+a.change;};
const load=(h,items)=>h.items.reduce((n,i)=>n+items[i.item].weight*(items[i.item].stacks?i.count:1),0);
const together=(party,h)=>(h.group||0)===(party.group||0);      // a party can split into groups; only one of them acts
const fit=party=>party.heroes.filter(h=>alive(h)&&!h.gone&&together(party,h));
const money=party=>party.heroes.reduce((n,h)=>together(party,h)?n+(h.money||0):n,0);
// the program shares the purse out evenly after every change; bits that don't divide are lost, so we give them to the first
function setMoney(party,bits){const L=fit(party);bits=Math.max(0,trunc(bits));for(const h of party.heroes)if(together(party,h))h.money=0;if(!L.length)return;
  const each=trunc(bits/L.length);L.forEach((h,i)=>{h.money=each+(i?0:bits-each*L.length);});}
function coins(bits){const d=trunc(bits/100),s=trunc(bits/10)%10,b=bits%10;return [d&&d+' D',s&&s+' S',(b||!d&&!s)&&b+' B'].filter(Boolean).join(' ');}
const CHARGES={165:5,171:5,174:10,245:5};               // spells stored in a new ring, coronet or amulet
function give(h,id,count,items){                       // how many of them the hero took
  const it=items[id];let left=count;
  if(value(h,6)*100<=load(h,items))return 0;
  if(it.stacks){const s=h.items.find(i=>i.item===id&&i.count<99);if(s){const n=Math.min(left,99-s.count);s.count+=n;return n;}}
  while(left>0){let slot=SLOT.PACK;while(h.items.some(i=>i.slot===slot))slot++;if(slot>=SLOT.COUNT)break;
    const n=it.stacks?Math.min(left,99):1;h.items.push({slot,item:id,count:it.stacks?n:CHARGES[id]||0,flags:it.magic?FLAG.MAGIC:0,wear:it.breaks||0,lost:0});left-=n;}
  h.items.sort((a,b)=>a.slot-b.slot);return count-left;}
function take(h,entry,count,items){if(items[entry.item].stacks&&entry.count>count)entry.count-=count;else h.items.splice(h.items.indexOf(entry),1);}
// where a thing is worn: armour carries its place, weapons go to the right hand
const wornAt=it=>it.armour?it.group===9?SLOT.LEFT:it.group<=6?it.group:-1:it.weapon?SLOT.RIGHT:-1;
function wear(h,entry,slot){const old=h.items.find(i=>i.slot===slot);if(old)old.slot=entry.slot;entry.slot=slot;h.items.sort((a,b)=>a.slot-b.slot);}
// What the temple hands a hero who joins for the first time.
function equip(h,kit,items){if(h.equipped||!kit)return;
  const put=(id,slot)=>{if(!give(h,id,1,items))return;const e=[...h.items].reverse().find(i=>i.item===id);if(slot>=0&&!h.items.some(i=>i.slot===slot))wear(h,e,slot);};
  kit.all.forEach((id,i)=>put(id,i===3?SLOT.LEGS:-1));
  if(h.female&&h.class!==3&&h.class!==9)put(48,SLOT.BODY);         // a shirt
  (kit.classes[h.class]||[]).forEach((id,i)=>put(id,i===0?SLOT.RIGHT:items[id].armour?wornAt(items[id]):-1));
  h.equipped=true;}

// Light: a torch burns up to ten quarters of an hour, a lantern a hundred on one oil. In a dungeon every step below ten
// darkens the picture; a wand with its second spell and the spell of light give full light, the spell of darkness none.
const put=(h,id,count,items)=>give(h,id,count,items);
function lightTorch(h,entry){if(entry.item!==THING.TORCH)return false;entry.item=THING.TORCH_LIT;if(!entry.burn)entry.burn=10;return true;}
function lightLamp(h,entry,items){const oil=h.items.find(e=>e.item===THING.OIL);if(entry.item!==THING.LAMP||!oil)return false;entry.item=THING.LAMP_LIT;entry.burn=100;take(h,oil,1,items);put(h,THING.FLASK,1,items);return true;}
function putOut(h,entry){if(entry.item===THING.TORCH_LIT)entry.item=THING.TORCH;else if(entry.item===THING.LAMP_LIT)entry.item=THING.LAMP;else return false;return true;}
function burn(state,quarters){for(const h of state.heroes)for(const e of [...h.items]){if(e.item!==THING.TORCH_LIT&&e.item!==THING.LAMP_LIT)continue;e.burn=(e.burn||0)-quarters;if(e.burn>0)continue;
  if(e.item===THING.TORCH_LIT)h.items.splice(h.items.indexOf(e),1);else{e.item=THING.LAMP;e.burn=0;}}}
function lightOf(state,cell=0){if(state.dark>0)return 0;if(cell&1&&cell>>4!==11)return 10;if(state.light>0||fit(state).some(h=>h.class===9&&h.wand>=2))return 10;let n=0;
  for(const h of fit(state))for(const e of h.items)if(e.item===THING.TORCH_LIT)n=Math.max(n,Math.min(10,e.burn||0));else if(e.item===THING.LAMP_LIT)n=Math.max(n,trunc((e.burn||0)/10));return n;}

// ---------- tests ----------
const d=(rnd,n)=>1+Math.floor(rnd()*n);
function testAttribute(h,k,harder,rnd=Math.random){const r=d(rnd,20);return r===20?-99:value(h,k)-r-harder+1;}
// The program adds up all three rolls and all three attributes: easier than the pen and paper rules. Two 20s always fail.
function testSkill(h,skill,harder,skills,rnd=Math.random){
  const r=[d(rnd,20),d(rnd,20),d(rnd,20)];if(r.filter(v=>v===20).length>1)return -99;
  return skills[skill].test.reduce((n,k)=>n+value(h,k),0)+h.skills[skill]-harder-r[0]-r[1]-r[2]+1;}
// Chance in percent that a skill test works, worked out over all 8,000 rolls.
function chance(h,skill,harder,skills){const have=skills[skill].test.reduce((n,k)=>n+value(h,k),0)+h.skills[skill]-harder;let n=0;
  for(let a=1;a<=20;a++)for(let b=1;b<=20;b++)for(let c=1;c<=20;c++)if((a===20)+(b===20)+(c===20)<2&&a+b+c<=have)n++;return Math.round(n/80);}
// How much harder haggling is: few kinds of goods, small sums and big discounts make it harder.
const haggle=(kinds,bits,percent)=>(kinds===1?2:kinds===2?1:kinds<5?0:kinds<9?-1:-2)+(bits<100?2:bits<500?1:bits<1000?0:bits<2000?-1:-2)+trunc(percent/5)+1;

// ---------- hours (minutes since midnight) ----------
const H=60;
function closed(kind,row,minutes,weekday){
  if(kind==='shop')return minutes<8*H||minutes>19*H?'Open from 8 to 19.':null;
  if(kind==='smith')return minutes<6*H||minutes>20*H?'Open from 6 to 20.':null;
  if(kind==='tavern'){const from=row.quality>=6&&row.quality<=13?11:16;return minutes<from*H&&minutes>3*H?'Open from '+from+' to 3.':null;}
  if(kind==='market')return minutes<6*H||minutes>16*H?'The market is open from 6 to 16.':row.day!==-1&&row.day!==weekday?'There is no market today.':null;
  return null;}

// ---------- shops ----------
const SHOP_KIND=it=>it.armour||it.weapon?1:it.herb?2:3;
const priced=(it,row)=>it.base+trunc(it.base*row.price/100);
function stock(row,items){
  const L=[];for(const it of items)if(it.id&&it.rarity>=row.rarity&&SHOP_KIND(it)===row.kind)L.push(it);
  for(const id of row.extra||[])if(items[id])L.push(items[id]);
  return L.map(it=>({item:it.id,price:priced(it,row)*it.unit})).sort((a,b)=>row.kind===1?(items[a.item].weapon?0:1)-(items[b.item].weapon?0:1)||a.price-b.price:a.price-b.price);}
function offer(row,entry,items){const it=items[entry.item];if(SHOP_KIND(it)!==row.kind)return 0;
  return entry.flags&FLAG.BROKEN||entry.lost?1:Math.max(1,trunc(priced(it,row)/2))*it.unit;}
function mend(row,entry,items){const it=items[entry.item];if(!it.armour&&!it.weapon)return 0;
  return entry.flags&FLAG.BROKEN?Math.max(1,trunc(priced(it,row)/2))*it.unit:entry.lost&&it.armour?Math.max(1,trunc(priced(it,row)/4))*it.unit:0;}
// Ten more bought than sold of one thing makes it a tenth dearer everywhere, ten more sold than bought a tenth cheaper.
function traded(state,id,count,items){const t=state.traded=state.traded||{};t[id]=(t[id]||0)+count;const it=items[id];
  if(t[id]>=10||t[id]<=-10){it.base+=(t[id]>0?1:-1)*trunc(it.base/10);it.price=it.base*it.unit;t[id]=0;}}
// Pays for a basket [{item,count,price}]; gives back what could not be carried.
function buy(state,basket,percent,items){
  let sum=basket.reduce((n,b)=>n+b.price*b.count,0);sum-=trunc(sum*percent/100);
  if(sum>money(state))return {ok:false,why:'money'};
  let left=0,taken=0;
  for(const b of basket){let need=b.count;for(const h of fit(state)){if(!need)break;const n=give(h,b.item,need,items);need-=n;taken+=n;if(n)traded(state,b.item,n,items);}left+=need;}
  if(!taken)return {ok:false,why:'room'};
  setMoney(state,money(state)-sum);return {ok:true,paid:sum,left};}
function sell(state,basket,percent,items){               // basket: [{hero,entry,count,price}]
  let sum=basket.reduce((n,b)=>n+b.price*b.count,0);sum+=trunc(sum*percent/100);
  for(const b of basket){take(b.hero,b.entry,b.count,items);traded(state,b.entry.item,-b.count,items);}
  setMoney(state,money(state)+sum);return {ok:true,paid:sum};}

// ---------- eating and sleeping ----------
const mealPrice=(row,n)=>{const p=n*(6-trunc(row.quality/4));return Math.max(1,(p+trunc(p*row.price/100))*10);};
function eat(state,row){for(const h of fit(state)){h.hunger=Math.max(0,h.hunger-Math.min(100,(21-row.quality)*20));h.thirst=Math.max(0,h.thirst-Math.min(100,(21-row.quality)*30));}}
// The program works out the dearer rooms' price change from the dormitory's price, so they hardly change; kept as it is.
const roomPrices=row=>{const a=5+trunc(5*row.price/100),x=trunc(a*row.price/100);return [a,30+x,100+x];};
// room: 1 dormitory, 2 single, 3 suite. Good inns lift the sleep by one, bad ones lower it.
const sleepQuality=(row,room)=>room+(row.quality<8?1:row.quality>15?-1:0);
function sleep(state,quality,nights,rnd=Math.random){const report=[];
  for(const h of fit(state)){let life=0,astral=0;
    if(!h.ill.length&&!h.poisoned.length)for(let i=0;i<nights;i++){let a=d(rnd,6)+quality,m=d(rnd,6)+quality;const mage=h.class>=7;
      if(mage&&a<m)[a,m]=[m,a];                         // spell casters mend their life first
      a=Math.max(0,Math.min(a,h.lifeMax-h.life));h.life+=a;life+=a;if(mage){m=Math.max(0,Math.min(m,h.astralMax-h.astral));h.astral+=m;astral+=m;}}
    report.push({hero:h,life,astral});}
  return report;}
// Time goes by: lights burn down, and roa1heroes.js (through onPass) lets the heroes grow hungry, sick or well.
let onPass=null;const setClock=f=>{onPass=f;};
function pass(state,minutes,rested){const a=state.minutes,b=a+minutes,steps=n=>Math.floor(b/n)-Math.floor(a/n);state.minutes=b;if(steps(15))burn(state,steps(15));
  let nights=0;while(state.minutes>=1440){state.minutes-=1440;state.day++;nights++;}if(onPass)onPass(state,minutes,rested,steps(60),steps(5),nights);}

// ---------- healers ----------
const night=minutes=>minutes>21*H||minutes<6*H;
function healPrice(h,row,what,tables,minutes){               // in silver crowns; 0: nothing to do
  let p=what==='wounds'?h.lifeLost*50+(h.lifeMax+h.lifeLost-h.life)*5:what==='illness'?(h.ill.length?tables.illness.price[h.ill[0]]*10:0):(h.poisoned.length?tables.poison.price[h.poisoned[0]]*20:0);
  p+=trunc(p*row.price/100);return night(minutes)?p*2:p;}
function heal(state,h,row,what,tables,rnd=Math.random){
  let bits=healPrice(h,row,what,tables,state.minutes)*10;if(!bits)return {ok:false,why:'well'};
  if(bits>money(state))return {ok:false,why:'money'};
  if(what==='wounds'){h.lifeMax+=h.lifeLost;h.lifeLost=0;pass(state,h.lifeMax-h.life);h.life=h.lifeMax;setMoney(state,money(state)-bits);return {ok:true,paid:bits};}
  const L=what==='illness'?h.ill:h.poisoned,t=what==='illness'?tables.illness:tables.poison;pass(state,60);
  const ok=d(rnd,100)<=120-row.quality*(what==='illness'?10:5)+t.chance[L[0]];if(ok)L.shift();else bits=trunc(bits/2);
  setMoney(state,money(state)-bits);return {ok,paid:bits,why:ok?null:'failed'};}

// ---------- temples ----------
const godOf=(tables,index)=>Math.max(1,(tables.temples||[]).findIndex(L=>L.includes(index)));
function donate(state,god,crowns){const bits=Math.min(crowns*10,money(state));state.favour=state.favour||{};
  state.favour[god]=(state.favour[god]||0)+trunc(bits/10);setMoney(state,money(state)-bits);return bits;}
// Each prayer costs 10 points of favour and needs 100. What the lab can act on is done; the rest is reported as text only.
// Line numbers are those of WONDER.LTX.
const WONDERS={1:[[5,1],[7,2],[8,3]],2:[[5,4],[7,5],[8,6]],3:[[5,7],[8,8],[9,9]],4:[[10,10,'feed'],[15,11,'heal',1,2],[16,12]],5:[[3,13],[4,14,'raise'],[5,15]],6:[[3,16],[6,17],[7,18]],
  7:[[8,19],[9,20,'feedOne']],8:[[10,21,'heal',2,0],[15,22,'healAll'],[18,23,'raise']],9:[[5,24],[8,25],[9,26]],10:[[10,27,'heal',1,0],[16,27,'heal',2,0],[18,28,'cure']],
  11:[[5,29,'bless'],[6,30],[7,31,'mend']],12:[[8,32],[13,33],[14,34,'charm']],14:[[8,19],[9,20,'feedOne']]};
function pray(state,god,tables,items,rnd=Math.random){
  const F=state.favour=state.favour||{},m=tables.miracles,none={line:0};if((F[god]||0)<100||!m)return none;
  const bonus=trunc(m.bonus[god]*trunc(F[god]/100)/10)+(state.town===23?2:0);F[god]-=10;       // Clanegh is a holy place
  if(d(rnd,100)>m.dice[god]+bonus)return none;
  const roll=d(rnd,m.dice[god]),L=fit(state),pick=()=>L[Math.floor(rnd()*L.length)];
  const raise=line=>{const h=state.heroes.find(h=>!alive(h));if(!h)return none;h.dead=false;h.life=Math.min(h.lifeMax,7);return {line,hero:h};};
  if(roll===m.dice[god])return raise(35);
  if(god===9&&F[9]+10<=500+10)return none;               // Phex wants more than 500 left after the prayer
  const w=(WONDERS[god]||[]).find(w=>roll<=w[0]);if(!w||!L.length)return none;const [,line,act,n,add]=w;
  if(act==='raise')return raise(line);
  if(act==='feed')for(const h of L)h.hunger=h.thirst=0;
  else if(act==='feedOne'){const h=pick();h.hunger=h.thirst=0;return {line,hero:h};}
  else if(act==='healAll')for(const h of L)h.life=h.lifeMax;
  else if(act==='heal'){const h=[...L].sort((a,b)=>(b.lifeMax-b.life)-(a.lifeMax-a.life))[0];if(h.life>=h.lifeMax)return none;let v=add;for(let i=0;i<n;i++)v+=d(rnd,6);v=Math.min(v,h.lifeMax-h.life);h.life+=v;return {line,hero:h,points:v};}
  else if(act==='cure'){const h=L.find(h=>h.ill.length);if(!h)return none;h.ill.shift();return {line,hero:h};}
  else if(act==='bless')for(const h of L)for(const e of h.items)if(items[e.item].weapon&&e.wear>0)e.wear=Math.max(0,e.wear-2);
  else if(act==='mend'){for(const h of L)for(const e of h.items)if(items[e.item].weapon&&e.flags&FLAG.BROKEN){e.flags&=~FLAG.BROKEN;return {line,hero:h,item:e.item};}return none;}
  else if(act==='charm')for(const h of L){h.skills[20]++;h.skills[13]++;}
  return {line,hero:line===2||line===3||line===6||line===17||line===30?pick():null,told:!act};}

// ---------- talks with keepers ----------
// What the program does at some states of the everyday talks. next: go there; test: [attribute, harder, works, fails];
// brawl: a fight breaks out (1d6 life each); banned: not welcome any more; cheap: prices fall to three quarters.
const KEEPERS={
  'GHANDEL.TLK':{0:{banned:[1,4]},1:{second:[2,3]},6:{ban:1},10:{test:[2,0,11,12]}},
  'KHANDEL.TLK':{0:{banned:[1,2]},5:{brawl:1,ban:1},7:{ban:1},8:{luck:[3,20,9,null]},11:{cheap:1},12:{test:[2,4,13,10]}},
  'WHANDEL.TLK':{0:{banned:[26,1]},7:{brawl:1,ban:1},13:{brawl:1,ban:1},8:{ban:1},16:{ban:1},18:{test:[2,0,19,null]},25:{haggle:[23,24]}},
  'HERBERG.TLK':{0:{banned:[1,2]},1:{ban:1},14:{ban:1},11:{brawl:1,ban:1},12:{test:[2,5,14,11]},13:{test:[2,0,14,7]},15:{test:[2,-3,16,17]},17:{meal:1}},
  'SCHMIED.TLK':{0:{banned:[1,4]},1:{second:[2,3]},3:{ban:2},6:{brawl:1,ban:2},26:{brawl:1,ban:2},11:{ban:1},14:{ban:1},16:{ban:1},23:{ban:1},19:{cheap:1},31:{cheap:1}}};
// Runs a state's rule. Returns {next, events}; `key` names the place, state.banned remembers it.
function keeper(file,k,state,key,tables,rnd=Math.random){
  const r=(KEEPERS[file]||{})[k],out={next:null,events:[]};if(!r)return out;
  const B=state.banned=state.banned||{},who=fit(state)[0];
  if(r.banned)out.next=r.banned[B[key]?0:1];if(r.second)out.next=r.second[B[key]>1?0:1];
  if(r.brawl){const n=d(rnd,6);for(const h of fit(state))h.life=Math.max(0,h.life-n);out.events.push('brawl');}
  if(r.ban)B[key]=Math.max(B[key]||0,r.ban);
  if(r.cheap){state.cheap=key;out.events.push('cheap');}if(r.meal)out.events.push('meal');
  if(r.test)out.next=who&&testAttribute(who,r.test[0],r.test[1],rnd)>0?r.test[2]:r.test[3];
  if(r.luck)out.next=d(rnd,r.luck[1])<=r.luck[0]?r.luck[2]:r.luck[3];
  if(r.haggle){const ok=who&&testSkill(who,SKILL.HAGGLE,0,tables.skills,rnd)>0;out.next=r.haggle[ok?0:1];if(ok){state.cheap=key;out.events.push('cheap');}}
  return out;}

// What the %s in a keeper's line stands for: [file, state] -> lines of WAFFINFO.LTX (first, how many), or the town's gossip.
const HINTS={'WHANDEL.TLK':{19:[0,19],23:[0,19]},'KHANDEL.TLK':{13:[19,40]},'GHANDEL.TLK':{11:[59,67]},'HERBERG.TLK':{16:'gossip'}};
function hint(file,k,arc,town,rnd=Math.random){const r=(HINTS[file]||{})[k];if(!r)return null;
  // the program picks gossip by a rule of its own; we take any town line that is not the name of a place
  if(r==='gossip'){const names=new Set(town.places.map(p=>p.name).filter(Boolean)),L=town.texts.slice(1).filter(t=>t.trim()&&!names.has(t));return L[Math.floor(rnd()*L.length)]||'';}
  return R.readTexts(arc.get('WAFFINFO.LTX'))[r[0]+Math.floor(rnd()*r[1])]||'';}

const api={together,shown,setClock,THING,lightTorch,lightLamp,putOut,burn,lightOf,HINTS,hint,SLOT,FLAG,SKILL,KEEPERS,WONDERS,findPlaces,money,setMoney,coins,give,take,wornAt,wear,equip,load,fit,alive,value,testAttribute,testSkill,chance,haggle,closed,stock,offer,mend,traded,buy,sell,
  mealPrice,eat,roomPrices,sleepQuality,sleep,pass,night,healPrice,heal,godOf,donate,pray,keeper};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA1PLACES=api;
})(typeof self!=='undefined'?self:this);
