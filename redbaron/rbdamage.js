/* Rabblings Engine: Red Baron 3D's per-plane damage tables, read from the player's own files. Our own code.
   Nothing of the game (or of any patch for it) is stored with the engine: every number here comes from the player's copy.

     RabRBDamage.fileName(plane)        -> '0fdamage.dat'   the table's name for plane number 15 (two hex digits; in rb.vol,
                                           or loose in the Data folder, where a patch's copy wins)
     RabRBDamage.read(bytes)            -> {date, time, parts: [30 of part | null], present: [the parts there are]}
         part: {slot, name, group, shapePart (-1 none), sides (bits), open: ['front', ...], min: [x, y, z], max: [x, y, z],
                centre: [x, y, z], reach: [x, y, z], strength, hit, hitRaw, crew, links: [{system, name, share}]}
         feet; x across (left is negative), y forward, z up. strength is what the game holds the part to (the engine's
         figure in the file is multiplied by 2.75 as the game does on loading; strengthRaw is the file's). hit is the
         damage one unit of a bullet's momentum does (the file's figure; for the crew the game ignores the file and
         uses 0.125, with a throw of the dice for the wound).
     RabRBDamage.layout(plane)          -> 'biplane' | 'monoplane' | 'triplane' | 'twin'   which of the game's four ways of
                                           falling apart the plane NUMBER gets (the game goes by the number, not the table)
     RabRBDamage.falls(layout, slot, gone) -> [slots that go with it]   gone(slot) says whether a part is already lost
     RabRBDamage.paired(slot)           -> the slot that always takes the same damage (the two halves of the centre
                                           section, the two wheels), or -1
     RabRBDamage.summary(table)         -> {wings, tail, engine, crew, body, gear, total, hitsToKill: {...}}   sums for comparing tables
     RabRBDamage.SLOTS, SYSTEMS, SIDES, RULES   the names, and the game's own fixed rules (from its program, not the tables)

   The layout (see redbaron/FORMATS.md, "The planes' damage tables"): a 100-byte dated header (u16 30 records, u16 67 bytes
   at 20), then 30 records, one for each part a plane can have, always in the same order:
     u8 present, u8 the shape's part that shows the damage (255 none), u8 sides open to shell bursts,
     6 floats the part's box (least x, y, z; most x, y, z), 3 floats its outermost point, float strength, float hit factor,
     4 x (u8 flight system or 255, float share): how much of the part's damage each flight system feels. */
(function(root){
'use strict';
const D=root.RabDyn||require('../dynamix/files.js');
const {U16,F32,asBytes,text}=D;

/* the 30 parts, in the files' order. Found from every table of the game (which slots a monoplane, a triplane, a
   two-seater and the twin-engined bombers fill), from the boxes, and from the program's own uses of the numbers. */
const SLOTS=[
  ['lower wing, left outer','wing'],['lower wing, left inner','wing'],['lower wing, right inner','wing'],['lower wing, right outer','wing'],
  ['middle wing, left outer','wing'],['middle wing, left inner','wing'],['middle wing, right inner','wing'],['middle wing, right outer','wing'],
  ['upper wing, left outer','wing'],['upper wing, left centre','wing'],['upper wing, right centre','wing'],['upper wing, right outer','wing'],
  ['tailplane, left','tail'],['tailplane, right','tail'],['fin and rudder','tail'],['rear fuselage','body'],
  ['left wheel','gear'],['right wheel','gear'],['tail skid','gear'],['pilot','crew'],['observer','crew'],['second gunner','crew'],
  ['engine and nose','engine'],['propeller','engine'],['second engine','engine'],['second propeller','engine'],
  ['spare 26','spare'],['spare 27','spare'],['spare 28','spare'],['spare 29','spare']];
/* the flight model's damage systems (0 to 100 each): what a link's number means. 0 to 5, 10, 12 to 16 and 18 are certain
   (the flight code scales that surface's area or that control's travel by 100 less the figure); the rest are readings. */
const SYSTEMS={0:'right outer wing panel',1:'left outer wing panel',2:'right inner wing panel',3:'left inner wing panel',4:'right aileron',5:'left aileron',
  9:'undercarriage',10:'engine',11:'second engine',12:'right tailplane',13:'left tailplane',14:'right elevator',15:'left elevator',16:'fin',18:'rudder'};
const SIDES=[[1,'front'],[2,'rear'],[4,'left'],[8,'right'],[16,'top'],[32,'bottom']];
/* What the game's program does with the tables, the same for every plane (Baron.exe 2.1.0.24; see FORMATS.md). */
const RULES={
  engineStrength:2.75,          /* the engine's strength in the file is multiplied by this on loading */
  crewHit:.125,                 /* the crew's hit factor, whatever the file says */
  crewWounds:[[.5,.1],[.75,.25],[.9,.5],[1,1]],   /* a hit on a crewman: a throw under the first figure sets his damage to the second (1 is dead) */
  pilotSpared:.25,              /* one hit in four that would strike the pilot passes him by */
  fuelLeak:.01,                 /* a hit on the rear fuselage: the chance it starts a fuel leak */
  fire:.01,fireLeaking:.05,     /* a hit on the engine: the chance it starts a fire, and with fuel already leaking */
  noise:.2,                     /* a part groans as its damage passes this share of its strength */
  engineLoss:{from:20,each:1.25},  /* engine damage over 20% takes 1.25% of the output for each further 1% */
  overload:{warn:.8,fail:1.1,least:3,leastNegative:-2,parts:14}   /* wings and tailplane (slots 0 to 13) against g: see FORMATS.md */
};
const hex2=n=>(n<16?'0':'')+n.toString(16);
function fileName(plane){return hex2(plane)+'damage.dat';}

function read(bytes){const b=asBytes(bytes);if(b.length<100)throw new Error('This damage table is too short to be one.');
  const n=U16(b,20),size=U16(b,22);if(n<1||n>64||size<67||100+n*size>b.length)throw new Error('This is not a Red Baron 3D damage table (it should hold 30 parts of 67 bytes).');
  const parts=[],present=[];
  for(let r=0;r<n;r++){const o=100+r*size;if(!b[o]){parts.push(null);continue;}
    const f=i=>F32(b,o+3+i*4),sides=b[o+2],slot=SLOTS[r]||['part '+r,'spare'],crew=slot[1]==='crew';
    const min=[f(0),f(1),f(2)],max=[f(3),f(4),f(5)],raw=f(9),hitRaw=f(10),links=[];
    for(let i=0;i<4;i++){const s=b[o+47+i*5];if(s!==255)links.push({system:s,name:SYSTEMS[s]||'system '+s,share:F32(b,o+48+i*5)});}
    const p={slot:r,name:slot[0],group:slot[1],shapePart:b[o+1]===255?-1:b[o+1],sides,open:SIDES.filter(s=>sides&s[0]).map(s=>s[1]),min,max,
      centre:[(min[0]+max[0])/2,(min[1]+max[1])/2,(min[2]+max[2])/2],reach:[f(6),f(7),f(8)],
      strengthRaw:raw,strength:(raw||50)*(r===22?RULES.engineStrength:1),   /* a part with no strength is given 50 by the game */
      hitRaw,hit:crew&&r!==21?RULES.crewHit:hitRaw,crew,links};
    parts.push(p);present.push(p);}
  return {date:text(b,0,10),time:text(b,11,9),parts,present};}

/* Which way a plane falls apart is chosen by its NUMBER in the game's program, not by its table: planes 0 and 19 as
   monoplanes, 10 and 34 as triplanes, 9 and 39 as the twin-engined bombers, the rest as biplanes. A patch that puts
   another plane in a slot gets that slot's way. */
function layout(plane){return plane===0||plane===19?'monoplane':plane===10||plane===34?'triplane':plane===9||plane===39?'twin':'biplane';}
/* The parts that go when one is lost. An inner panel takes its outer panel; half the upper centre section takes the
   whole upper wing; a triplane's middle panels take the upper outer one above; a bomber's lower inner panel takes that
   side's engine, propeller and wheel, and with both gone the whole wing. */
const LEFT=[0,8,16,22,23],RIGHT=[3,11,17,24,25];
function falls(kind,slot,gone){gone=gone||(()=>false);
  if(kind==='monoplane')return slot===1?[0]:slot===2?[3]:[];
  if(kind==='twin')switch(slot){case 0:return [8];case 3:return [11];
    case 1:return gone(2)?LEFT.concat([9,10,11,3,17,24,25]):LEFT.slice();case 2:return gone(1)?RIGHT.concat([10,9,8,0,16,22,23]):RIGHT.slice();
    case 8:return gone(11)?[9,10]:[];case 11:return gone(8)?[9,10]:[];case 9:return [8,10,11];case 10:return [8,9,11];default:return [];}
  switch(slot){case 1:return [0];case 2:return [3];case 9:return [8,10,11];case 10:return [8,9,11];}
  if(kind==='triplane')switch(slot){case 4:return [8];case 5:return [8,4];case 6:return [11,7];case 7:return [11];}
  return [];}
function paired(slot){return slot===9?10:slot===10?9:slot===16?17:slot===17?16:-1;}

/* Sums for setting one table beside another. hitsToKill takes a bullet's momentum figure (the game's own bullet weighs 1
   and the figure is its speed against the plane in feet a second; 2,400 is a fair round number) and gives how many
   square hits each group's weakest part stands. */
function summary(t,momentum){momentum=momentum||2400;const sum={wing:0,tail:0,engine:0,crew:0,body:0,gear:0,spare:0},least={};
  for(const p of t.present){sum[p.group]+=p.strength;if(p.hit>0&&!p.crew){const h=p.strength/(p.hit*momentum);if(least[p.group]===undefined||h<least[p.group])least[p.group]=h;}}
  return {wings:sum.wing,tail:sum.tail,engine:sum.engine,crew:sum.crew,body:sum.body,gear:sum.gear,total:sum.wing+sum.tail+sum.engine+sum.body+sum.gear,hitsToKill:least};}

const api={read,fileName,layout,falls,paired,summary,SLOTS:SLOTS.map(s=>({name:s[0],group:s[1]})),SYSTEMS,SIDES:SIDES.map(s=>({bit:s[0],name:s[1]})),RULES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBDamage=api;
})(typeof window!=='undefined'?window:globalThis);
