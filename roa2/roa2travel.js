// Realms of Arkania 2 (Star Trail): the overland map, its roads and travelling between towns.
// Written from our own notes in FORMATS.md ("Overland travel"). No THREE needed; works in the browser and in node.
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8;

// ROUTES.DAT: a table we do not use, then the road drawings: runs of u16 (x, y) points, each run starting after a pair
// FFFF FFFF. Run k is the drawing of SECTION.DAT row k, from its first point to its second.
// SECTION.DAT: 10-byte rows: point A, point B, two directions (0-7) and two more small numbers we have not worked out,
// the length (it follows the drawn length closely; we take it as miles), the kind of way (0-5, 9), a number that is
// mostly 0-3 and 50 on a few mountain sections, and a flag.
// Since worked out: the two small numbers are the landscape and the road's quality, the flag marks known roads (below).
function readRoutes(star){
  const r=star.get('ROUTES.DAT'),s=star.get('SECTION.DAT');if(!r||!r.length||!s||!s.length)throw new Error('ROUTES.DAT or SECTION.DAT is missing.');
  const runs=[];let cur=null;
  for(let o=0;o+4<=r.length;o+=4){const x=u16(r,o),y=u16(r,o+2);
    if(x===0xffff&&y===0xffff){if(cur&&cur.length)runs.push(cur);cur=[];continue;}if(cur)cur.push([x,y]);}
  if(cur&&cur.length)runs.push(cur);
  const sections=[];for(let o=0;o+10<=s.length;o+=10){const b=s.subarray(o,o+10);
    sections.push({id:sections.length,a:b[0],b:b[1],dirA:b[2],dirB:b[3],c:b[4],d:b[5],miles:b[6],way:b[7],e:b[8],flag:b[9],line:runs[sections.length]||[]});}
  return {sections,matched:runs.length===sections.length};}

// ORKLAND.AIF: the overland picture, 560 x 640, kept unpacked after its 30-byte header, with its colours (8-bit) at the
// end. The roads' coordinates sit 16 to the left and 20 above the picture's (its black border); MAP_OFFSET adds that back.
const MAP_OFFSET={x:16,y:20};
function readOverland(star){const b=star.get('ORKLAND.AIF');if(!b||b.length<30)throw new Error('ORKLAND.AIF is missing.');
  const w=u16(b,6),h=u16(b,8);if(30+w*h+768>b.length)throw new Error('ORKLAND.AIF is not laid out as expected.');
  // the palette is 6-bit VGA values with the top bits set (as in the game's other pictures): keep the low 6 bits, scale to 8
  const raw=b.subarray(30+w*h,30+w*h+768),palette=new Uint8Array(768);for(let i=0;i<768;i++)palette[i]=Math.round((raw[i]&63)*255/63);
  return {w,h,pixels:b.subarray(30,30+w*h),palette};}

// Which road points are which place. Towns: our own reading, from where the roads end and the game's printed map. Villages:
// from the game's own road events (STAR.EXE gives each village's point its own event with its name in the text, see
// FORMATS.md "Road events"), except where marked guessed. The names are GLOBLTXT.LTX strings 356-374 in this order.
// Towns have one point per gate. Points we have not named are crossroads.
const PLACES=[
  ['KVIRASIM',[1]],        // the road leaves the map to the north
  ['GASHOK',[2,3,4]],['FINSTER',[5]],['LOWANGEN',[7,9]],['TIEFHUS',[12,13,14,15,16]],['TJOLMAR',[19,20]],
  [null,[]],[null,[]],                                  // Ansvell, Aumond: no road event names them
  [null,[22]],[null,[23]],[null,[24]],[null,[25]],      // Hillhouse, New Lowangen, Reichsend, Nordhag
  [null,[21]],                                          // Yrramis: the Elvish village (guessed from its name)
  [null,[27]],                                          // Arsingen: the deserted town by the Svall (guessed)
  [null,[28]],                                          // Svellmia
  [null,[26]],                                          // Sibra: the Svellt village with the temple of Tsa (guessed)
  [null,[30]],[null,[31]],[null,[32]]];                 // Hilvalla, Norhus, Hiltorp
function places(names){return PLACES.map(([level,points],i)=>({name:(names&&names[i])||(level||'place '+(i+1)),level,points})).filter(p=>p.points.length);}

// Shortest way by miles between any point of one place and any point of another.
function route(sections,fromPoints,toPoints){
  const adj=new Map(),add=(p,s,to)=>{if(!adj.has(p))adj.set(p,[]);adj.get(p).push([s,to]);};
  for(const s of sections){add(s.a,s,s.b);add(s.b,s,s.a);}
  const dist=new Map(),prev=new Map(),todo=new Set();
  for(const p of fromPoints){dist.set(p,0);todo.add(p);}
  while(todo.size){let n=null;for(const p of todo)if(n===null||dist.get(p)<dist.get(n))n=p;todo.delete(n);
    if(toPoints.includes(n)){const path=[];let p=n;while(prev.has(p)){const [s,q]=prev.get(p);path.unshift({section:s,reversed:s.a!==q});p=q;}
      return {miles:dist.get(n),steps:path,from:p,to:n};}
    for(const [s,to] of adj.get(n)||[]){const d=dist.get(n)+s.miles;if(d<(dist.has(to)?dist.get(to):Infinity)){dist.set(to,d);prev.set(to,[s,n]);todo.add(to);}}}
  return null;}
function routeLine(r){const out=[];for(const st of r.steps){const L=st.reversed?[...st.section.line].reverse():st.section.line;out.push(...L);}return out;}

// ---------- travelling (our rules; the numbers are stand-ins, in TRAVEL_RULES and the YAML file) ----------
const TRAVEL_RULES={miles_a_day:30,ration_name:'ration package',hungry_life:1,night_life:1};
// Walk a route day by day: each hero eats a ration from their pack (or goes hungry and loses hungry_life), and gets
// night_life back after a night's sleep when fed.
function journey(party,r,items,rules=TRAVEL_RULES){
  const days=Math.max(1,Math.ceil(r.miles/rules.miles_a_day)),log=[],ration=items?items.find(i=>i.name===rules.ration_name):null;
  for(let d=1;d<=days;d++){const hungry=[];
    for(const h of party){const k=ration?h.items.findIndex(x=>x.item===ration.id&&x.slot>=15):-1;
      if(k>=0)h.items.splice(k,1);else{hungry.push(h.name);h.life=Math.max(1,h.life-rules.hungry_life);}
      if(k>=0)h.life=Math.min(h.lifeMax,h.life+rules.night_life);}
    log.push('Day '+d+(hungry.length?': '+hungry.join(', ')+(hungry.length>1?' go':' goes')+' hungry.':': everyone eats.'));}
  return {days,log};}

// ---------- what a road is like (SECTION.DAT, measured against the original in DOSBox, 24 Dec 2026) ----------
// Bytes 4 and 5 are the landscape (0-7) and the road's quality (0-8): each picks its group of three texts in MMASK.LTX
// (30 + 3 x landscape, 54 + 3 x quality) and its picture beside the map. Byte 9 is 1 for the 30 roads the party knows
// from the start: the original draws only known roads.
const LANDS=['steppe','forest','river meadows','swamp','mountains','mountain valley','boat','ferry'];
// LANDS.NVF: steppe, forest, river, mountains, valley, water. The swamp's picture is OUR READING (the river meadows).
const LAND_PICTURE=[0,1,2,2,3,4,5,5];
// STREETS.NVF: paved, wide path, narrow path. Quality 0 and 1 show the paved one in the original; the rest is OUR READING.
const ROAD_PICTURE=[0,0,1,1,1,2,2,2,null];
const roadOf=s=>({land:Math.min(7,s.c),quality:Math.min(8,s.d),landPicture:LAND_PICTURE[Math.min(7,s.c)],roadPicture:ROAD_PICTURE[Math.min(8,s.d)]});
const isKnown=(s,learnt)=>s.flag===1||!!(learnt&&learnt.includes(s.id));
// How fast the party goes, 0-4: the horse's pace beside the map and the speed texts (MMASK.LTX, 3 x speed). In the
// original the horse gallops (4) on an imperial road under clouds and canters (3) there in the rain. The rest of the
// steps and the miles an hour are OUR READING, set so that a fair day on a good road is about TRAVEL_RULES.miles_a_day.
const MILES_AN_HOUR=[0,1.4,1.9,2.4,2.8];
function speedOf(s,weather,force){const q=Math.min(8,s.d);let v=q<=1?4:q<=4?3:q<=7?2:3;if(weather>=3)v--;v=Math.max(1,v);return {pace:Math.min(4,v+(force?1:0)),miles:MILES_AN_HOUR[v]*(force?1.3:1)};}
const DIRECTIONS=['north','northeast','east','southeast','south','southwest','west','northwest'];
// which of the eight directions a drawn line sets out in
function heading(line){const a=line[0],b=line[Math.min(line.length-1,12)];if(!a||!b||a===b)return 0;return ((Math.round(Math.atan2(b[0]-a[0],a[1]-b[1])/(Math.PI/4))%8)+8)%8;}
const lineOf=(s,reversed)=>reversed?s.line.slice().reverse():s.line;
// The ways out of a road point, one to a direction. Three points have two roads leaving the same way by the file: the
// second goes to the free direction nearest to the one it is drawn in.
function waysFrom(sections,point){const out=[],taken=new Set();
  const all=[];for(const s of sections){if(s.a===point)all.push({section:s,reversed:false,dir:s.dirA&7,to:s.b});if(s.b===point)all.push({section:s,reversed:true,dir:s.dirB&7,to:s.a});}
  for(const w of all){if(taken.has(w.dir)){const h=heading(lineOf(w.section,w.reversed));w.dir=[0,1,-1,2,-2,3,-3,4].map(k=>(h+k+8)%8).find(k=>!taken.has(k)&&!all.some(o=>o!==w&&o.dir===k));if(w.dir==null)continue;}taken.add(w.dir);out.push(w);}
  return out.sort((a,b)=>a.dir-b.dir);}
// where a road point is on the map's own picture, or null
function pointAt(sections,p){for(const s of sections){if(!s.line.length)continue;if(s.a===p)return [s.line[0][0]+MAP_OFFSET.x,s.line[0][1]+MAP_OFFSET.y];if(s.b===p){const q=s.line[s.line.length-1];return [q[0]+MAP_OFFSET.x,q[1]+MAP_OFFSET.y];}}return null;}
// where a party is that has gone so many miles along a road
function alongAt(s,reversed,miles){const L=lineOf(s,reversed);if(!L.length)return null;const i=Math.max(0,Math.min(L.length-1,Math.round((L.length-1)*miles/(s.miles||1))));return [L[i][0]+MAP_OFFSET.x,L[i][1]+MAP_OFFSET.y,i];}
// The road point outside a town's gate, and the gate for a road point: the town's points and gates are matched by which
// side they lie on. OUR READING: the program's own table is not found yet.
const side=(list)=>{const cx=list.reduce((a,p)=>a+p[0],0)/list.length,cy=list.reduce((a,p)=>a+p[1],0)/list.length;return list.map(([x,y])=>Math.atan2(y-cy,x-cx));};
const apart=(a,b)=>{const d=Math.abs(a-b)%(2*Math.PI);return Math.min(d,2*Math.PI-d);};
function matchGate(gates,points,which,back){if(!gates.length||!points.length)return 0;if(gates.length===1&&!back||points.length===1&&back)return 0;const G=gates.length>1?side(gates):[0],P=points.length>1?side(points):[0];
  const from=back?P[which]:G[which],to=back?G:P;let best=0;for(let i=1;i<to.length;i++)if(apart(to[i],from)<apart(to[best],from))best=i;return best;}

const api={readRoutes,readOverland,MAP_OFFSET,PLACES,places,route,routeLine,TRAVEL_RULES,journey,
  LANDS,roadOf,isKnown,speedOf,DIRECTIONS,heading,lineOf,waysFrom,pointAt,alongAt,matchGate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2TRAVEL=api;
})(typeof window!=='undefined'?window:globalThis);
