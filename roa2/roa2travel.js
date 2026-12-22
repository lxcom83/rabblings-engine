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

const api={readRoutes,readOverland,MAP_OFFSET,PLACES,places,route,routeLine,TRAVEL_RULES,journey};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2TRAVEL=api;
})(typeof window!=='undefined'?window:globalThis);
