// ---------- Blade of Destiny: the land map, roads and sea ways, camping, harbours ----------
// Our own code from our own notes (FORMATS.md, "Travel"). No DOM: all questions go through `ui` (async functions).
// A context c is {arc, state, items, places, heroes, magic, travel, texts, ui, rnd}: places, heroes, magic and travel are what
// findPlaces, findHeroes, findMagic and findTravel return; texts are the lines of TEXT.LTX.
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,R=node?require('./roa1.js'):root.ROA1,P=node?require('./roa1places.js'):root.ROA1PLACES,H=node?require('./roa1heroes.js'):root.ROA1HEROES,M=node?require('./roa1magic.js'):root.ROA1MAGIC;
const s8=v=>v>127?v-256:v,u16=(b,o)=>b[o]|b[o+1]<<8,s16=(b,o)=>u16(b,o)<<16>>16,seq=n=>Array.from({length:n},(_,i)=>i),trunc=Math.trunc;
const die=(c,n)=>1+Math.floor(c.rnd()*n),between=(c,a,b)=>a+Math.floor(c.rnd()*(b-a+1)),half=(a,b)=>trunc((a+trunc(b/2))/b);

// ---------- the program's tables ----------
function findTravel(exe){const b=exe instanceof Uint8Array?exe:new Uint8Array(exe),out={};
  // where the towns are on the map: 52 pairs of numbers inside 320 x 200, none of them 0, followed by the 10-byte squares of the map
  let p=-1;for(let o=0;o+212<b.length&&p<0;o+=1){if(b[o+1]||b[o+3]||!b[o]||!b[o+2])continue;let k=0;while(k<52&&u16(b,o+4*k)<320&&u16(b,o+4*k+2)<200)k++;
    if(k===52&&b[o-6]===255&&!b[o-5]&&!b[o-4]&&!b[o-3]&&!b[o-2]&&!b[o-1]&&b[o-12]&&b[o-12]<=52)p=o;}
  if(p<0)return out;out.towns=seq(52).map(k=>[u16(b,p+4*k),u16(b,p+4*k+2)]);
  // before them: the harbours, their sea ways, the signposts, their roads and the 59 roads (9 bytes: from, to, miles, speed,
  // chance of a meeting, two unknown, chance of a fight, one unknown)
  // rows of 6: town, number of the sign there, and where in the data its list stands; FF 0 0 0 0 0 closes them
  let q=p-6;const rows=()=>{const L=[],end=q;q-=6;while(b[q]&&b[q]<=52&&b[q+4]===b[end-2]&&b[q+5]===b[end-1]){L.unshift({town:b[q],index:b[q+1],at:u16(b,q+2)});q-=6;}q+=6;return L;};
  const list=o=>{const L=[];while(b[o]!==255&&L.length<12)L.push(b[o++]);return L;};
  // the lists of the harbours begin right behind the closing row of the signposts, which tells where the data starts in the file
  const harbours=rows();let g=q-1;while(!(b[g-6]===255&&!b[g-5]&&!b[g-4]&&!b[g-3]&&!b[g-2]&&!b[g-1]))g--;const base=g-Math.min(...harbours.filter(h=>h.town<47).map(r=>r.at));
  out.harbours=harbours.map(h=>({town:h.town,index:h.index,ways:list(h.at+base)}));
  q=g-6;const signs=rows();out.signs=signs.map(h=>({town:h.town,index:h.index,roads:list(h.at+base)}));
  const roads=signs[0].at+base-59*9;out.roads=[null,...seq(59).map(k=>{const o=roads+9*k;return {from:b[o],to:b[o+1],miles:b[o+2],speed:s8(b[o+3]),meetings:b[o+4],fights:b[o+7]};})];
  // stops on the roads: road, mile, event; then which of the 145 events can come again
  for(let o=p+208;o<p+1200;o++)if(b[o]===2&&b[o+2]===1&&b[o+3]===3&&b[o+5]===2&&b[o+6]===4&&b[o+8]===3){out.stops=[];for(let q=o;b[q]!==255;q+=3)out.stops.push({road:b[q],mile:b[q+1],event:b[q+2]});break;}
  for(let o=p+208;o<p+1600;o++)if(seq(145).every(k=>b[o+k]<2)&&b[o]===1&&b[o+1]===0&&b[o+2]===1&&b[o+3]===1&&b[o+6]===0){out.again=[0,...b.subarray(o,o+145)];break;}
  // the map's own squares (what one sees there): 5 numbers each
  out.sights=[];for(let o=p+208;s16(b,o)!==-1&&out.sights.length<40;o+=10)out.sights.push({x:u16(b,o),y:u16(b,o+2),x2:u16(b,o+4),y2:u16(b,o+6),line:u16(b,o+8)});
  // wild meetings: 59 kinds of country from 0 to 7, then 14 rows of 7 chances growing to 100
  for(let o=p;o+157<b.length;o++)if(b[o]===1&&b[o+5]===1&&b[o+7]===0&&b.subarray(o,o+59).every(v=>v<8)&&b.subarray(o+59,o+157).every(v=>v<=100)&&b.subarray(o+59,o+157).some(v=>v>60)){out.country=[0,...b.subarray(o,o+59)];out.wild=seq(14).map(k=>[...b.subarray(o+59+7*k,o+66+7*k)]);break;}
  // sea ways: 45 rows of 8 (from, to, miles, how rare, -, along the coast), after 8 ships of 4 (kind of passage, -, price, speed)
  for(let o=60;o+400<b.length;o++)if(b[o]===1&&b[o+1]===39&&b[o+8]===39&&!b[o+4]&&!b[o+6]&&!b[o+7]&&seq(45).every(k=>b[o+8*k]&&b[o+8*k]<53&&b[o+8*k+1]<53&&b[o+8*k+5]<2)){
    out.sea=seq(45).map(k=>({from:b[o+8*k],to:b[o+8*k+1],miles:b[o+8*k+2],rare:b[o+8*k+3],coast:b[o+8*k+5]}));out.ships=seq(8).map(k=>({passage:b[o-48+4*k],price:b[o-46+4*k],speed:b[o-45+4*k],name:u16(b,o-16+2*k)}));break;}
  // a word in capitals that stands three times in a row answers the gryphon
  for(let o=0;o+30<b.length&&!out.riddle;o++){if(b[o]||b[o+1]<65||b[o+1]>90)continue;let n=0;while(n<13&&b[o+1+n]>64&&b[o+1+n]<91)n++;if(n>2&&n<13&&!b[o+1+n]&&seq(2*n+2).every(k=>b[o+1+k]===b[o+2+n+k]))out.riddle=String.fromCharCode(...b.subarray(o+1,o+1+n));}
  // small heaps found on the way, pairs of (thing, how many) up to FF
  const heap=(...h)=>{for(let o=0;o<b.length;o++)if(h.every((v,i)=>b[o+i]===v)){const L=[];for(let q=o;b[q]!==255&&L.length<20;q+=2)L.push([b[q],b[q+1]]);return L;}return [];};
  out.heaps={hut:heap(75,1,92,1,91,1),gorah:heap(164,1,165,1,146,1),ledge:heap(113,1,92,1),corpse:heap(170,1,255,1,110),robbed:[[1,1],[110,1],[162,1]]};
  return out;}
// The drawn roads: LROUT.DAT (land), HSROUT.DAT (7 ways over open sea), SROUT.DAT (38 along the coasts). Starts of 4 bytes each, then runs of x,y.
function readTracks(arc){const read=(name,n)=>{const b=arc.get(name);return seq(n).map(k=>{let o=4*n+u16(b,4*k)+4;const L=[];while(o+3<b.length&&s16(b,o)!==-1){L.push([s16(b,o),s16(b,o+2)]);o+=4;}return L;});};
  return {land:[[],...read('LROUT.DAT',59)],sea:[...read('HSROUT.DAT',7),...read('SROUT.DAT',38)]};}
// KARTE.DAT: 320 x 200 colour numbers, 2 bytes, then 32 colours
function readMap(arc){const b=arc.get('KARTE.DAT'),palette=new Uint8Array(768);for(let i=0;i<96;i++)palette[i]=Math.min(63,b[64002+i])*255/63|0;return {w:320,h:200,pixels:b.slice(0,64000),palette};}

const PRONOUNS=[['HE','SHE'],['HIS','HER'],['HIM','HER'],['HIM','HER']];
const leader=S=>P.fit(S).find(P.alive)||P.fit(S)[0],skillOf=(c,h,skill,harder)=>h?P.testSkill(h,skill,harder,c.places.skills,c.rnd):0,attributeOf=(c,h,k,harder)=>P.testAttribute(h,k,harder,c.rnd);
const S_={SHOTS:7,SNEAK:13,CLIMB:10,ACROBATICS:9,TACTICS:37,HIDE:17,LOCKS:48,DANGER:50,SWIM:14,TRACK:26,BEARINGS:28,HERBS:29,WILD:31,SENSE:51};
// What the party has with it: the packs of its dead count too, or a quest thing would be lost with its bearer
const packs=S=>{const L=S.heroes.filter(h=>!h.gone&&P.together(S,h));return [...L.filter(P.alive),...L.filter(h=>!P.alive(h))];};
const carrier=(S,id)=>packs(S).find(h=>h.items.some(e=>e.item===id)),count=(S,id)=>packs(S).reduce((n,h)=>n+h.items.filter(e=>e.item===id).reduce((k,e)=>k+Math.max(1,e.count),0),0);
const using=(c,id)=>{const h=carrier(c.state,id);if(h)P.take(h,h.items.find(e=>e.item===id),1,c.items);return !!h;};
const hurt=(h,n)=>{H.lose(h,n);};
const fill=(text,F)=>{F=F.slice();return String(text||'').replace(/%l?[dsS]/g,()=>F.length?String(F.shift()):'');};

// ---------- camping ----------
// o: quality (how well one sleeps), forage and herbs (how much harder), special (an herb that grows here), leave (may one go on without sleeping),
// broken: 0-2 = in that watch something happens that the story itself tells; the one on guard is returned.
async function camp(c,o={}){const S=c.state,w=c.texts,ui=c.ui,busy=new Map(),guards=[null,null,null];let tries=0,herbs=0,out=null;const who=()=>P.fit(S).filter(h=>!h.stone);
  for(;;){if(!who().length||S.over)return out;const pick=await ui.ask(w[307],[w[308],w[309],w[315],w[316],...(o.leave?[w[814]]:[])],{ani:2,music:'CAMP.XMI'});
    if(pick===4||pick<0)return out;
    if(pick===0){const free=who().filter(h=>!busy.has(h));if(!free.length){await ui.say(w[332]);continue;}for(let i=0;i<3;i++)guards[i]=await ui.hero(fill(w[321],[i+1]),free);}
    if(pick===1){if(tries>=2){await ui.say(w[323]);continue;}const h=await ui.hero(w[322],who());if(!h)continue;if(busy.has(h)||guards.includes(h)){await ui.say(w[331]);continue;}tries++;busy.set(h,1);P.pass(S,60);await foragers(c,h,o.forage||0);}
    if(pick===2){if(herbs){await ui.say(w[336]);continue;}const h=await ui.hero(w[326],who());if(!h)continue;if(busy.has(h)||guards.includes(h)){await ui.say(w[331]);continue;}const n=await ui.number(w[327],1,12);if(n>0){herbs=1;busy.set(h,1);await herbSearch(c,h,n,o.herbs||0,o.special);}}
    if(pick===3){if(!await ui.yes(w[318]))continue;const hours=S.minutes<480?8-Math.floor(S.minutes/60):32-Math.floor(S.minutes/60);
      const watch=Math.max(1,Math.floor(hours/3)),told=o.broken!==undefined;let trouble=told?o.broken:-1;if(!told&&die(c,100)<(guards[0]?10:60)&&!(S.safeRest>0))trouble=die(c,3)-1;
      if(trouble>=0){P.pass(S,60*Math.min(hours-1,watch*trouble+Math.ceil(watch/2)),true);if(told)return guards[o.broken]||null;
        const r=await ui.fight(c.heroes.nightFights[die(c,4)-1],{surprise:true,weak:true});if(r.over)return out;await until(c,480);return out;}
      await until(c,480);for(const h of who())if(guards.filter(g=>g===h).length<2&&!h.brewing)sleepOne(c,h,o.quality||0);return out;}}}
const until=(c,minute)=>P.pass(c.state,(minute-c.state.minutes+1440)%1440||1440,true);
// One night outdoors: a die of six and the quality, for casters shared between life and astral points
function sleepOne(c,h,quality){if(!P.alive(h))return;let n=Math.max(1,die(c,6)+quality);const deep=h.deepSleep>0;if(deep){h.deepSleep--;n*=2;}const life=Math.min(n,h.lifeMax-h.life);h.life+=life;if(h.astralMax){let a=Math.max(1,die(c,6)+quality)*(deep?2:1);h.astral=Math.min(h.astralMax,h.astral+a);}}
async function foragers(c,h,harder){const w=c.texts,r=H.forage(c.state,h,harder,c.places,c.items,c.rnd),n=P.shown(h);await c.ui.say(fill(w[r.water?324:340],[n])+'@'+fill(w[r.game?325:341],[n]));}
async function herbSearch(c,h,hours,harder,special){P.pass(c.state,60*hours);const T={herbs:c.heroes.herbs.map(r=>r.item===special?{...r,chance:r.chance+10,most:r.most+1}:r)},L=H.gather(h,hours,harder,T,c.places,c.items,c.rnd);
  await c.ui.say(L.length?fill(c.texts[328],[P.shown(h)])+L.map(([id,n])=>n+' '+(n>1?c.items[id].plural:c.items[id].name)).join(', ').replace(/, ([^,]*)$/,' AND $1')+'.':fill(c.texts[342],[P.shown(h)]));}

// ---------- on the road ----------
// sign: a row of travel.signs. Asks where to go and walks there. Returns {town, x, y, dir} on arrival, {dungeon} for a way into the wild,
// {stay:true} if the party stays or came back, or {over:true}.
async function setOut(c,town,index){const V=c.travel,w=c.texts,sign=V.signs.find(s=>s.town===town&&s.index===index);if(!sign)return {stay:true};
  const map=R.readTexts(c.arc.get('MAPTEXT.LTX')),ends=sign.roads.map(r=>V.roads[r].from===town?V.roads[r].to:V.roads[r].from);
  const pick=await c.ui.ask(fill(w[545],[w[235+town]]),[...ends.map(t=>w[235+t]),w[613]],{map:true,town});if(pick<0||pick>=ends.length)return {stay:true};
  const road=sign.roads[pick];if(H.season(H.date(c.state.day).month)==='winter'&&[31,41,47,48,49].includes(road)){await c.ui.say(map[69]);return {stay:true};}
  return walk(c,road,town,ends[pick],map);}
async function walk(c,road,from,to,map){const S=c.state,V=c.travel,back=V.roads[road].from!==from,r=await follow(c,road,back,from,to,map);if(r.dungeon)r.out=r.turned?arrive(c,from,to,'signs','roads',V.roads):arrive(c,to,from,'signs','roads',V.roads);if(r.way||r.dungeon||r.over||r.town)return r.way?forest(c,r.way,from,map):r;
  return r.back?arrive(c,from,to,'signs','roads',V.roads):arrive(c,to,from,'signs','roads',V.roads);}
// Events 11 and 20 can lead off roads 11 and 14 into the old forest: that is road 59. At its far end (event 145) one chooses the town.
async function forest(c,way,from,map){const V=c.travel,r=await follow(c,59,way==='south',from,0,map);if(r.dungeon)r.out=arrive(c,from,0,'signs','roads',V.roads);if(r.dungeon||r.over||r.town)return r;const north=(way==='north')!==!!r.back;
  const pair=await c.events.crossing(c,north);
  // until the crossing is decoded (roa1placeholders.js) the forest road brings the party back where it set off
  if(!pair||pair[0]==null)return arrive(c,from,0,'signs','roads',V.roads);
  return arrive(c,pair[0],pair[1],'signs','roads',V.roads);}
// Walks along one road. Gives {} at its end, {back:true} if one came back to the start, or why it ended before.
async function follow(c,road,back,from,to,map){const S=c.state,V=c.travel,row=V.roads[road],track=back?[...c.tracks.land[road]].reverse():c.tracks.land[road],trip={road,from,to,turned:false,turn:false,detour:0,other:null,way:null};
  const was=S.wild;S.wild=true;S.trip=trip;let speed=166;const pace=()=>speed+trunc(row.speed*speed/10),length=100*row.miles,steps=track.length,step=length/steps;
  const stops=V.stops.filter(s=>s.road===road).map(s=>({at:100*(back?row.miles-s.mile:s.mile),event:s.event,done:0}));let last=null,i=0,progress=0,today=0,plan,spare=0,refresh=false;
  const newDay=()=>{const full=18*pace();today=0;plan={meeting:die(c,100)<=row.meetings?die(c,full):0,fight:die(c,100)<=trunc(row.fights/3)?die(c,full):0,informer:(S.questMonths||0)>3&&die(c,100)<=2?die(c,full):0};};newDay();
  const over=()=>S.over||S.finished||!P.fit(S).length;c.ui.travel({track,back,from,to,length:row.miles,road});
  try{while(i>=0&&i<steps){
    spare+=60*step/pace();const m=Math.floor(spare);spare-=m;if(m)P.pass(S,m);progress+=trip.turned?-step:step;today+=step;await c.ui.step({x:track[i][0],y:track[i][1],at:i,turned:trip.turned,mile:Math.max(0,Math.min(row.miles,progress/100))});
    if(over())return {over:true};
    if(c.ui.halt&&c.ui.halt()){const fresh=!(S.marched>0),k=await c.ui.ask(c.texts[815],[...(fresh?[map[74]]:[]),c.texts[816],c.texts[613]]);
      if(fresh&&k===0){const cost=trunc(die(c,10)/2);speed=i+197;S.marched=2;for(const h of P.fit(S))hurt(h,cost);}else if(k===(fresh?1:0)){await camp(c,{quality:-3,forage:99,herbs:99,leave:true});refresh=true;}}
    if(over())return {over:true};
    if(plan.meeting&&today>=plan.meeting){plan.meeting=0;await c.events.meeting(c,V.country[road]);}else if(plan.fight&&today>=plan.fight){plan.fight=0;await c.ui.fight(250,{most:between(c,5,10),weak:true});}
    else if(plan.informer&&today>=plan.informer){plan.informer=0;if(c.informer)await c.informer(die(c,100)<=50?10:12);}
    if(over())return {over:true};
    for(const s of stops)if((!trip.turned&&s.at<=progress&&!s.done)||(trip.turned&&s.at>=progress&&s.done===2)){last=s;const r=await c.events.run(c,s.event);s.done=!V.again[s.event]?1:trip.turned?0:2;if(r==='camped')refresh=true;if(over())return {over:true};if(trip.detour||trip.other||trip.turn||trip.way)break;}
    if(trip.other)return trip.other;if(trip.detour)return {dungeon:trip.detour,turned:trip.turned};if(trip.way)return {way:trip.way};
    if(S.minutes>=1200&&progress>2*step&&progress<length-2*step){await c.ui.say(map[70]);await camp(c,{});if(over())return {over:true};refresh=true;newDay();}
    if(refresh&&!trip.turn&&road!==59&&await c.ui.ask(map[71],[map[72],map[73]])===1)trip.turn=true;refresh=false;
    if(trip.turn){trip.turn=false;trip.turned=!trip.turned;if(last)last.done=trip.turned?0:2;}
    i+=trip.turned?-1:1;}
  }finally{S.wild=was;S.trip=null;c.ui.travel(null);}
  return trip.turned?{back:true}:{};}
// Where one stands on arrival: beside the signpost (or harbour) whose ways lead back to where one came from.
function arrive(c,town,from,list,ways,rows){const kind=list==='signs'?'signpost':'harbour',s=c.travel[list].find(s=>s.town===town&&s[ways].some(r=>{const w=rows[ways==='roads'?r:r-1];return w&&(w.from===from||w.to===from);}))||c.travel[list].find(s=>s.town===town);
  const place=s&&R.readTown(c.arc,town).places.find(p=>p.kind===kind&&p.index===s.index);if(!place)return {town};const a=place.arrive;
  return {town,x:a.x,y:a.y,dir:kind==='harbour'?a.dir+2&3:a.x<place.x?3:a.x>place.x?1:a.y<place.y?0:2};}

// ---------- harbours ----------
// state.sea: for each way when the next ship leaves (days), its kind and price; a booking is {way, days, quality, speed, ship}.
function seaDay(c,first){const S=c.state,V=c.travel,season=H.season(H.date(S.day).month),extra=season==='summer'?2:season==='winter'?4:0;if(!V.sea)return;const kind=w=>{const k=die(c,100);return w.coast?k<=10?4:k<=40?5:k<=80?6:7:k<=50?0:k<=80?1:k<=95?2:3;};
  if(!S.sea||first)S.sea=V.sea.map(w=>({days:between(c,0,w.rare),ship:kind(w),price:between(c,70,130)}));
  else S.sea.forEach((s,i)=>{if(--s.days<0){const w=V.sea[i];s.price=between(c,70,130);s.days=trunc(between(c,0,w.rare*10+w.rare*extra)/10);s.ship=kind(w);}});
  if(S.booked)S.booked.days--;S.wind=die(c,7);S.swell=die(c,6);}
const shipName=(s)=>s.ship*10+s.price%10+42;
function passages(c,town){const S=c.state,V=c.travel;if(!S.sea)seaDay(c,true);return V.sea.map((w,i)=>({way:i,...w,...S.sea[i],to:w.from===town?w.to:w.from})).filter((s,i)=>(V.sea[i].from===town||V.sea[i].to===town)&&(s.days===0&&S.minutes<840||s.days===1&&S.minutes>840)).slice(0,10)
    .map(s=>{const ship=V.ships[s.ship],speed=half(ship.speed*10,24),now=Math.max(1,half(speed*(6+(S.wind||0))*(100+15*(S.swell||0)),1000)),fare=ship.price?half(half(s.price*ship.price,10)*s.miles,100):0;return {...s,passage:ship.passage,speed:now*10,hours:Math.max(1,trunc(s.miles/now)),fare,name:shipName(s),kind:ship.name};});}
const SLEEP_ABOARD=[-1,0,4,2,1,0,-1];
async function harbour(c,town,index){const S=c.state,w=c.texts,t=R.readTexts(c.arc.get('HAFEN.LTX')),ui=c.ui;if(c.swafnild&&await c.swafnild(c))return {stay:true};
  for(;;){const pick=await ui.ask(t[9],[t[10],t[11],t[12],t[13]],{ani:6,music:'TERMS.XMI'});if(pick===3||pick<0||S.over)return {stay:true};
    if(pick===0){const L=passages(c,town);if(!L.length){await ui.say(t[15]);continue;}const k=await ui.ask(t[14],[...L.map(s=>w[235+s.to]),w[613]]);if(k<0||k>=L.length)continue;const s=L[k];
      if(await ui.yes(fill(t[16],[t[s.kind],t[s.name],s.days?t[6]:t[5],t[29+s.passage],w[235+s.to],s.hours,s.fare?P.coins(s.fare):'NOTHING']))){if(P.money(S)<s.fare){await ui.say(w[401]);continue;}P.setMoney(S,P.money(S)-s.fare);S.booked={way:s.way,town,days:s.days,quality:SLEEP_ABOARD[s.passage]||0,speed:s.speed};await ui.say(t[s.days?18:17]);}}
    if(pick===1){if(P.night(S.minutes)){await ui.say(w[568]);continue;}const k=await ui.ask(t[0],[t[1],t[2],t[3]],{head:11,name:t[4]});if(k>1||k<0)continue;if(P.money(S)<10){await ui.say(t[8]);continue;}P.setMoney(S,P.money(S)-10);if(!S.sea)seaDay(c,true);
      const L=c.travel.sea.map((v,i)=>({...v,days:S.sea[i].days})).filter(v=>(v.from===town||v.to===town)&&(k===1||v.days===1||v.days===2)).map(v=>w[235+(v.from===town?v.to:v.from)]);const names=L.join(', ').replace(/, ([^,]*)$/,t[7]+'$1');
      await ui.say(L.length?fill(t[k===0?28:22],[t[L.length>1?24:23]])+names+t[25]:t[26],{head:11,name:t[4]});}
    if(pick===2){const b=S.booked;if(!b||b.town!==town){await ui.say(t[19]);continue;}if(b.days){await ui.say(t[b.days<0?27:20]);if(b.days<0)S.booked=null;continue;}
      await ui.say(t[21]);S.booked=null;return sail(c,b,town);}}}
async function sail(c,b,town){const S=c.state,way=c.travel.sea[b.way],back=way.from!==town,to=back?way.from:way.to,track=back?[...c.tracks.sea[b.way]].reverse():c.tracks.sea[b.way],full=18*trunc(b.speed*11/10);
  const night=()=>{for(const h of P.fit(S)){sleepOne(c,h,b.quality);h.hunger=h.thirst=0;}},dead=b.way<7&&S.deadShip&&!S.deadShipDone&&die(c,100)<=20?die(c,full):0,octopus=die(c,100)<=5&&!(S.safePassage>0)?die(c,full):0,pirates=die(c,100)<=10?die(c,full):0;
  const met={};let day=S.day,today=0;c.ui.travel({track,back,from:town,to,at:0,sea:true,length:way.miles});if(S.minutes!==540)P.pass(S,(540-S.minutes+1440)%1440,true);if(S.day!==day){night();day=S.day;}
  const length=100*way.miles,step=Math.max(1,trunc(length/track.length)),minutes=60*length/b.speed/track.length;
  try{for(let i=0;i<track.length;i++){P.pass(S,Math.max(1,Math.round(minutes)),true);today+=step;await c.ui.step({x:track[i][0],y:track[i][1],at:i,sea:true,mile:(i+1)*step/100});
      if(dead&&!met.dead&&today>=dead){met.dead=1;if(c.events.deadShip&&await c.events.deadShip(c))return {dungeon:1,out:arrive(c,to,town,'harbours','ways',c.travel.sea)};}else if(octopus&&!met.octopus&&today>=octopus){met.octopus=1;await c.events.octopus(c);}else if(pirates&&!met.pirates&&today>=pirates){met.pirates=1;await c.events.pirates(c);}
      if(S.over||!P.fit(S).length)return {over:true};if(S.day!==day){day=S.day;night();}}}finally{c.ui.travel(null);}
  return arrive(c,to,town,'harbours','ways',c.travel.sea);}

const api={findTravel,readTracks,readMap,setOut,walk,camp,harbour,passages,seaDay,sail,arrive,sleepOne,foragers,herbSearch,leader,skillOf,attributeOf,carrier,count,using,hurt,fill,die,between,until,PRONOUNS,TEST:S_};
if(node)module.exports=api;else root.ROA1TRAVEL=api;
})(typeof self!=='undefined'?self:this);
