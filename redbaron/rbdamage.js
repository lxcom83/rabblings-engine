/* Rabblings Engine: Red Baron 3D's per-plane damage tables, read from the player's own files. Our own code.
   Nothing of the game (or of any patch for it) is stored with the engine: every number comes from the player's copy, or
   from whoever calls this. The game's PROGRAM also holds fixed figures of its own that it applies to every table (how
   much stronger it makes the engine, the chances of fire, and so on). Those are not in the player's files and are NOT
   kept here either: each such rule is told below in our own words, without its figure, and where the reader needs one it
   takes it as an option from its caller.

     RabRBDamage.fileName(plane)        -> '0fdamage.dat'   the table's name for plane number 15 (two hex digits; in rb.vol,
                                           or loose in the Data folder, where a patch's copy wins)
     RabRBDamage.read(bytes, o)         -> {date, time, parts: [30 of part | null], present: [the parts there are]}
         part: {slot, name, group, shapePart (-1 none), sides (bits), open: ['front', ...], min: [x, y, z], max: [x, y, z],
                centre: [x, y, z], reach: [x, y, z], strength, strengthRaw, hit, hitRaw, crew, links: [{system, name, share}]}
         feet; x across (left is negative), y forward, z up. strengthRaw and hitRaw are the file's own figures. strength
         and hit are the same unless the caller gives the program's rules as options (all optional, none kept here):
           o.engineScale    what the engine's strength is multiplied by on loading (left out: the file's figure as it is)
           o.crewHit        the hit figure used for the pilot and the observer in place of the file's (left out: the file's)
           o.emptyStrength  the strength given to a part that is there but has none in the file (left out: none)
     RabRBDamage.layout(table)          -> 'biplane' | 'monoplane' | 'triplane' | 'twin'   which of the four ways of falling
                                           apart suits the plane, told from the parts its own table has (below)
     RabRBDamage.falls(layout, slot, gone) -> [slots that go with it]   gone(slot) says whether a part is already lost
     RabRBDamage.paired(slot)           -> the slot that always takes the same damage (the two halves of the centre
                                           section, the two wheels), or -1
     RabRBDamage.summary(table, momentum) -> {wings, tail, engine, crew, body, gear, total, hitsToKill: {...}}   sums for comparing tables
     RabRBDamage.SLOTS, SYSTEMS, SIDES  the names of the file's places, flight systems and sides
     RabRBDamage.RULES                  the program's own rules, each told in words (no figures): what a game that plays
                                           by them must be given by its caller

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
/* the flight model's damage systems (each a share, none to all): what a link's number means. 0 to 5, 10, 12 to 16 and 18
   are certain (the flight code takes that share off the surface's area or the control's travel); the rest are readings. */
const SYSTEMS={0:'right outer wing panel',1:'left outer wing panel',2:'right inner wing panel',3:'left inner wing panel',4:'right aileron',5:'left aileron',
  9:'undercarriage',10:'engine',11:'second engine',12:'right tailplane',13:'left tailplane',14:'right elevator',15:'left elevator',16:'fin',18:'rudder'};
const SIDES=[[1,'front'],[2,'rear'],[4,'left'],[8,'right'],[16,'top'],[32,'bottom']];
/* What the game's program does with the tables, the same for every plane (see FORMATS.md). These rules are in the
   program, not in the player's files, so their figures are not written here: each is named and told in our own words. A
   game that plays by them is handed the figures by its caller (read's options for the three that change what a table
   says; its own settings for the rest). */
const RULES={
  engineScale:'On loading, the engine\'s strength in the file is multiplied by a fixed factor: an engine stands a good deal more than its file figure says.',
  crewHit:'For the pilot and the observer the file\'s hit figure is not used: a small fixed one of the program\'s own stands in.',
  emptyStrength:'A part that is there but has no strength in the file is given a small fixed strength.',
  crewWounds:'A hit on a crewman does not add up. A throw of the dice sets how badly he is hurt: a light wound most often, then a worse one, then a grave one, and death least often.',
  pilotSpared:'A share of the hits that would strike the pilot pass him by.',
  fuelLeak:'Each hit on the rear fuselage has a small chance of starting a fuel leak.',
  fire:'Each hit on the engine has a small chance of starting a fire, a larger one when fuel is already leaking.',
  noise:'A part groans as its damage passes a set share of its strength.',
  engineLoss:'Engine damage costs no power up to a threshold; past it, each further point of damage takes rather more than a point of the output.',
  overload:'The wings and the tailplane are held to the plane\'s g limit, lowered by each part\'s share of damage but never below a floor. Near the limit the airframe groans; past it a part may, by a throw that grows with the excess, take damage: a damaged wing pulled hard comes off.'
};
const hex2=n=>(n<16?'0':'')+n.toString(16);
function fileName(plane){return hex2(plane)+'damage.dat';}

function read(bytes,o){o=o||{};const num=v=>typeof v==='number'&&isFinite(v)&&v>=0?v:null,engineScale=num(o.engineScale),crewHit=num(o.crewHit),emptyStrength=num(o.emptyStrength);
  const b=asBytes(bytes);if(b.length<100)throw new Error('This damage table is too short to be one.');
  const n=U16(b,20),size=U16(b,22);if(n<1||n>64||size<67||100+n*size>b.length)throw new Error('This is not a Red Baron 3D damage table (it should hold 30 parts of 67 bytes).');
  const parts=[],present=[];
  for(let r=0;r<n;r++){const o=100+r*size;if(!b[o]){parts.push(null);continue;}
    const f=i=>F32(b,o+3+i*4),sides=b[o+2],slot=SLOTS[r]||['part '+r,'spare'],crew=slot[1]==='crew';
    const min=[f(0),f(1),f(2)],max=[f(3),f(4),f(5)],raw=f(9),hitRaw=f(10),links=[];
    for(let i=0;i<4;i++){const s=b[o+47+i*5];if(s!==255)links.push({system:s,name:SYSTEMS[s]||'system '+s,share:F32(b,o+48+i*5)});}
    const p={slot:r,name:slot[0],group:slot[1],shapePart:b[o+1]===255?-1:b[o+1],sides,open:SIDES.filter(s=>sides&s[0]).map(s=>s[1]),min,max,
      centre:[(min[0]+max[0])/2,(min[1]+max[1])/2,(min[2]+max[2])/2],reach:[f(6),f(7),f(8)],
      /* the file's own figures, changed only as the caller says the program changes them (RULES: emptyStrength, engineScale, crewHit) */
      strengthRaw:raw,strength:(raw||(emptyStrength===null?0:emptyStrength))*(r===22&&engineScale!==null?engineScale:1),
      hitRaw,hit:crew&&r!==21&&crewHit!==null?crewHit:hitRaw,crew,links};
    parts.push(p);present.push(p);}
  return {date:text(b,0,10),time:text(b,11,9),parts,present};}

/* Which way a plane falls apart. The game's program chooses by the plane's NUMBER, from a short list of its own (its
   monoplanes, its triplanes and its twin-engined bombers each have their way, every other plane the biplane's); that
   list is the program's and is not kept here. The same four kinds are told here from the plane's own table, by which
   parts it has: a second engine makes it a twin, a middle wing a triplane, no upper wing a monoplane. (For the stock
   game the two agree. A patch that puts another kind of aeroplane into a numbered slot is given, in the game, that
   slot's way; a caller who wants that passes falls() the kind it chooses.) */
function layout(table){const P=table&&table.parts||[],has=s=>!!P[s];
  if(has(24))return 'twin';if([4,5,6,7].some(has))return 'triplane';if(![8,9,10,11].some(has))return 'monoplane';return 'biplane';}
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

/* Sums for setting one table beside another. hitsToKill takes a round's momentum figure (its weight figure times its
   speed against the plane in feet a second, as the caller reckons them; left out, 2,400, a rifle bullet's speed in feet a
   second and our own round number) and gives how many square hits each group's weakest part stands. */
function summary(t,momentum){momentum=momentum||2400;const sum={wing:0,tail:0,engine:0,crew:0,body:0,gear:0,spare:0},least={};
  for(const p of t.present){sum[p.group]+=p.strength;if(p.hit>0&&!p.crew){const h=p.strength/(p.hit*momentum);if(least[p.group]===undefined||h<least[p.group])least[p.group]=h;}}
  return {wings:sum.wing,tail:sum.tail,engine:sum.engine,crew:sum.crew,body:sum.body,gear:sum.gear,total:sum.wing+sum.tail+sum.engine+sum.body+sum.gear,hitsToKill:least};}

const api={read,fileName,layout,falls,paired,summary,SLOTS:SLOTS.map(s=>({name:s[0],group:s[1]})),SYSTEMS,SIDES:SIDES.map(s=>({bit:s[0],name:s[1]})),RULES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBDamage=api;
})(typeof window!=='undefined'?window:globalThis);
