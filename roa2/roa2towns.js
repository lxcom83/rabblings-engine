// Realms of Arkania 2 (Star Trail): the places in the towns (shops, inns, taverns, temples, healers, smiths) and what
// they offer. Written from our own notes in FORMATS.md ("Places in towns"). No THREE needed; works in the browser and node.
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8, s16=(b,o)=>{const v=u16(b,o);return v>32767?v-65536:v;};

// SUBLOCS.DAT: 3 bytes per place, all towns one after another: kind, number in that kind's table, and a third byte
// (a text or talk number for some kinds; 255 = none).
const KINDS={1:'temple',2:'tavern',3:'inn',4:'shop',5:'smith',6:'healer',7:'warehouse',11:'special',12:'brothel',15:'way out',17:'house'};
// How many places each town has, in the order the towns come in the level table and in SUBLOCS.DAT. Worked out from the
// towns' maps (see FORMATS.md); together they cover all 180 rows.
const TOWN_PLACES=[['KVIRASIM',9],['GASHOK',22],['FINSTER',11],['LOWANGEN',73],['TIEFHUS',28],['TJOLMAR',37]];
const SHOP_KINDS={1:'weapons',2:'herbs',3:'general'};

function need(star,n){const b=star.get(n);if(!b||!b.length)throw new Error(n+' is missing from STAR.DAT.');return b;}
// The tables: each starts with an unused row 0 and ends with a row starting FFFF.
function rows(b,size,read){const out=[];for(let o=size;o+size<=b.length&&!(b[o]===0xff&&b[o+1]===0xff);o+=size)out.push(read(b,o,out.length+1));return out;}
function readTowns(star){
  const sub=need(star,'SUBLOCS.DAT'),places=[];
  for(let o=0;o+3<=sub.length;o+=3)places.push({kind:KINDS[sub[o]]||'kind '+sub[o],code:sub[o],number:sub[o+1]===255?null:sub[o+1],extra:sub[o+2]===255?null:sub[o+2]});
  const towns={};let at=0;for(const [name,n] of TOWN_PLACES){towns[name]={first:at,count:n};at+=n;}
  return {places,towns,covers:at===places.length,
    shops:rows(need(star,'SHOP.DAT'),13,(b,o,id)=>({id,price_change:s16(b,o),price_change2:s16(b,o+2),sells:SHOP_KINDS[b[o+4]]||'kind '+b[o+4],
      size:b[o+5],always:[u16(b,o+6),u16(b,o+8),u16(b,o+10)].filter(Boolean),flag:b[o+12]})),
    inns:rows(need(star,'INN.DAT'),6,(b,o,id)=>({id,price_change:s16(b,o),quality:u16(b,o+2),third:b[o+4],flag:b[o+5]})),
    taverns:rows(need(star,'TAVERN.DAT'),7,(b,o,id)=>({id,price_change:s16(b,o),quality:u16(b,o+2),flag:b[o+4],last:u16(b,o+5)})),
    healers:rows(need(star,'HEALER.DAT'),5,(b,o,id)=>({id,price_change:s16(b,o),quality:b[o+2],flags:[b[o+3],b[o+4]]})),
    smiths:rows(need(star,'SMITH.DAT'),4,(b,o,id)=>({id,price_change:s16(b,o),quality:b[o+2],flag:b[o+3]})),
    temples:[...need(star,'TEMPLE.DAT').subarray(1)].map((f,i)=>({id:i+1,flag:f}))};}

// Which building is which place, best first:
// 1. by name: a talk file KVIR01, LOW33 ... is the person at that town's place 1, 33 ...; its NAME matches the name in
//    <...> of a building in the .INF ("Smith <Thorin Bromkop>").
// 2. by the map: a town square's high byte (in the .MAD) is the place's number in its town (Kvirasim, Gashok, Tiefhusen).
// 3. by kind, in .INF order (marked guessed): Lowangen and Tjolmar leave the high byte 0.
function kindOfName(n){
  if(/^Temple/i.test(n))return ['temple'];if(/^(Tavern|Pub)\b/i.test(n))return ['tavern'];if(/^(Inn|Hotel|Pension)\b/i.test(n))return ['inn'];
  if(/^Merchant\b/i.test(n))return ['shop','general'];if(/^Herbalist\b/i.test(n))return ['shop','herbs'];if(/^Armou?rer\b/i.test(n))return ['shop','weapons'];
  if(/^Smith\b/i.test(n))return ['smith'];if(/^Healer\b/i.test(n))return ['healer'];if(/^Brothel\b/i.test(n))return ['brothel'];
  if(/^Warehouse\b/i.test(n))return ['warehouse'];return [null];}
function linkPlaces(t,mapName,map,named,people=[]){
  const key=String(mapName).replace(/\.MAD$/i,'').toUpperCase(),town=t.towns[key];if(!town)return [];
  const slice=t.places.slice(town.first,town.first+town.count).map((p,i)=>({...p,id:i+1}));
  const detail=p=>p.kind==='shop'?t.shops[p.number-1]:p.kind==='inn'?t.inns[p.number-1]:p.kind==='tavern'?t.taverns[p.number-1]:
    p.kind==='healer'?t.healers[p.number-1]:p.kind==='smith'?t.smiths[p.number-1]:p.kind==='temple'?t.temples[p.number-1]:null;
  const used=new Set(),out=[],done=n=>out.some(o=>o.x===n.x&&o.y===n.y),norm=x=>x.trim().toLowerCase();
  for(const n of named){const m=/<([^>]+)>/.exec(n.name);if(!m)continue;const who=people.find(p=>norm(p.name)===norm(m[1])&&slice[p.place-1]&&!used.has(p.place));
    if(who){used.add(who.place);out.push({...n,place:slice[who.place-1],detail:detail(slice[who.place-1]),guessed:false,by:'name'});}}
  for(const n of named){if(done(n))continue;const hi=map.cells[n.y*map.w+n.x]>>8;
    if(hi&&slice[hi-1]&&!used.has(hi)){used.add(hi);out.push({...n,place:slice[hi-1],detail:detail(slice[hi-1]),guessed:false,by:'map'});}}
  for(const n of named){if(done(n))continue;const [kind,sells]=kindOfName(n.name);if(!kind)continue;
    const p=slice.find(p=>!used.has(p.id)&&p.kind===kind&&(!sells||(t.shops[p.number-1]||{}).sells===sells));
    if(p){used.add(p.id);out.push({...n,place:p,detail:detail(p),guessed:true,by:'kind'});}}
  return out;}

// ---------- what a place offers (our reading; the stand-in numbers are in PLACE_RULES and the YAML file) ----------
const PLACE_RULES={
  sell_share:0.5,            // a shop pays this share of an item's price
  mend_share:0.5,            // (ours) mending a broken thing costs this share of its price
  stock_from:20,             // a shop of size s stocks items whose commonness (ITEMS.DAT byte 11) is at least stock_from - s
  night_price:100,           // a night at an inn, in bits, before the inn's price change
  meal_price:20,             // a meal at a tavern, in bits, before the tavern's price change
  heal_price:20,             // a healer's price per life point, in bits, before the healer's price change
  night_heals:'1d6'};        // life and astral points back after a night at an inn
const shopKinds={weapons:i=>(i.type&3)||i.type===18,herbs:i=>i.type===52||i.type===36,general:i=>[4,8,24,128,144].includes(i.type)};
const priced=(base,change)=>Math.max(1,Math.round(base*(100+change)/100));
// A shop's prices, matched to the original's own list in Kvirasim (price change -20): the change is worked on the price
// counted in its own coin (bits, silvers or ducats) and rounded up, so 5 bits become 4 and a 1 silver bottle stays at 1.
const coinOf=p=>p>=100&&p%100===0?100:p>=10&&p%10===0?10:1;
const shopPrice=(price,change)=>{const u=coinOf(price);return Math.max(1,Math.ceil(price/u*(100+change)/100-1e-9))*u;};
// ... and what it pays: half the price with the shop's change, to the nearest silver for anything priced in silver or
// more (a crowbar of 1 ducat fetched 4 silvers, a hammer of 6 silvers 2, a water skin of 2 silvers 1)
const sellPrice=(price,change,rules=PLACE_RULES)=>{const v=price*rules.sell_share*(100+(change||0))/100;const r=Math.max(10,Math.round(v/10)*10);return price>=10&&r<shopPrice(price,change||0)?r:Math.max(0,Math.floor(v));};
function stock(shop,items,rules=PLACE_RULES){
  const fits=shopKinds[shop.sells]||(()=>false),min=rules.stock_from-shop.size;
  const out=items.filter(i=>i.type!==0xffff&&i.price>0&&i.common>0&&i.common>=min&&fits(i));
  for(const id of shop.always){const i=items[id-1];if(i&&!out.includes(i))out.push(i);}
  return out.map(i=>({item:i.id,name:i.name,price:shopPrice(i.price,shop.price_change)}));}
const money=b=>{const d=Math.floor(b/100),s=Math.floor(b%100/10),c=b%10;return ((d?d+'D ':'')+(s?s+'S ':'')+(c||(!d&&!s)?c+'B':'')).trim();};
// The party's purse is the sum of the heroes' money; paying takes it from the richest first.
const purse=party=>party.reduce((a,h)=>a+(h.money||0),0);
// money found is shared out evenly among those still on their feet, what does not divide going to the first (OUR READING)
function earn(party,bits){const up=party.filter(h=>h.life>0);if(!up.length||!(bits>0))return 0;const each=Math.floor(bits/up.length);up.forEach((h,i)=>{h.money=(h.money||0)+each+(i?0:bits-each*up.length);});return bits;}
function pay(party,bits){if(purse(party)<bits)return false;let left=bits;
  for(const h of [...party].sort((a,b)=>b.money-a.money)){const t=Math.min(h.money,left);h.money-=t;left-=t;if(!left)break;}return true;}
function buy(party,hero,offer){if(!pay(party,offer.price))return 'not enough money';
  const used=new Set(hero.items.map(x=>x.slot));for(let s=15;s<=30;s++)if(!used.has(s)){hero.items.push({slot:s,item:offer.item,extra:0});return 'ok';}
  hero.money+=offer.price;return 'the backpack is full';}
function sell(hero,slot,items,rules=PLACE_RULES){const k=hero.items.findIndex(x=>x.slot===slot);if(k<0)return 0;
  const it=items[hero.items[k].item-1];const got=Math.floor((it?it.price:0)*rules.sell_share);hero.items.splice(k,1);hero.money+=got;return got;}
function rest(party,inn,rng,rules=PLACE_RULES){const price=priced(rules.night_price,inn.price_change)*party.length;
  if(!pay(party,price))return null;const d=()=>1+Math.floor(rng()*6);
  // OUR READING: an ill hero loses a life point in the night instead of getting any back (see roa2camp)
  for(const h of party){if((h.illnesses||[]).some(x=>x.state)){h.life=Math.max(1,h.life-1);continue;}
    h.life=Math.min(h.lifeMax,h.life+d());if(h.astralMax)h.astral=Math.min(h.astralMax,h.astral+d());}return price;}
function heal(party,hero,healer,rules=PLACE_RULES){const lost=hero.lifeMax-hero.life;if(!lost)return 0;
  const each=priced(rules.heal_price,healer.price_change),n=Math.min(lost,Math.floor(purse(party)/each));if(!n)return null;
  pay(party,n*each);hero.life+=n;return n*each;}

// ---------- praying for a miracle in a temple (stub 22) ----------
// For each god the program keeps a factor and how many miracles he may send: the chance of being heard is the factor
// times the god's favour divided by a hundred, plus that count, against a d100; praying costs ten of the favour. When
// the prayer is heard the program rolls a number under the count and reads the miracle off the god's own bands, which
// is why the plain miracles come up far more often than the great ones. The texts are MIRACLE.LTX, 0 for a prayer that
// was not answered. (Gods in GLOBLTXT.LTX order: Praios, Rondra, Efferd, Travia, Boron, Hesinde, Firun, Tsa, Phex,
// Peraine, Ingerimm, Rahja and the Nameless, who sends nothing.)
const MIRACLE_FACTOR=[2,15,10,20,5,10,1,15,3,15,5,10,0];
const MIRACLE_COUNT=[9,9,10,17,6,10,10,18,10,19,8,15,0];
const MIRACLE_BANDS=[[[5,1],[7,2],[8,3]],[[5,4],[7,5],[8,6]],[[5,7],[8,8],[9,9]],[[10,10],[15,11],[16,12]],
  [[3,13],[4,14],[5,15]],[[3,16],[6,17],[7,18]],[[3,19],[6,19],[7,20]],[[10,21],[15,22],[18,23]],[[5,24],[8,25],[9,26]],
  [[10,27],[16,27],[18,28]],[[5,29],[6,30],[7,31]],[[8,32],[13,33],[14,34]],[]];
const MIRACLE_COST=10;
function pray(god,favour,rng){const f=MIRACLE_FACTOR[god-1]||0,n=MIRACLE_COUNT[god-1]||0;
  const cost=favour>=MIRACLE_COST?MIRACLE_COST:0,chance=f*Math.floor(favour/100)+n,roll=Math.floor(rng()*100);
  if(roll>chance||!n)return {cost,text:0,heard:false};
  const si=Math.floor(rng()*n);
  for(const [max,t] of MIRACLE_BANDS[god-1]||[])if(si<=max)return {cost,text:t,si,heard:true};
  return {cost,text:0,heard:false};}

const api={shopPrice,sellPrice,MIRACLE_FACTOR,MIRACLE_COUNT,MIRACLE_BANDS,MIRACLE_COST,pray,KINDS,TOWN_PLACES,PLACE_RULES,readTowns,kindOfName,linkPlaces,stock,money,purse,earn,pay,buy,sell,rest,heal,priced};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2TOWNS=api;
})(typeof window!=='undefined'?window:globalThis);
