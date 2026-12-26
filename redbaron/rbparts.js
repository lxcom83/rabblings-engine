/* Rabblings Engine: Red Baron 3D on the engine's standard of damage by part (flight/damage.js, docs/DAMAGE-FORMAT.md,
   "rabblings-damage/1"). Our own code: a thin adapter. Each plane's own damage table is read from the player's files
   (redbaron/rbdamage.js) and turned into the standard's shape; the figures the game's program applies to every table
   are not here but in rulesets/redbaron/damage.yaml, which this page reads. Without that file, or without a plane's
   table, the plane plays by the standard's own rules, or by the fight's old simple rule.

     RabRBParts.table(rb, o)        -> a rabblings-damage/1 table from a table RabRBDamage.read gave
                                       o: {name, g: the airframe's g limit, rules: changes to the standard's rules}
     RabRBParts.parts(files, k, spec) -> the table for plane number k from the player's files (files.get(name) -> bytes),
                                       with the ruleset's figures, or null (no table for it)
     RabRBParts.ruleset(yamlText)   -> the ruleset read: {read: {engineScale, crewHit, emptyStrength}, rules}; ruleset(obj)
                                       takes it already parsed. load(url) fetches and reads it (the page does so by itself)
     RabRBParts.SYSTEMS             the game's flight systems by number -> the standard's names

   How the game's table becomes the standard's (all OURS, marked so where it is a choice, not a reading):
   - Axes: the game's feet, x across (left negative), y forward, z up -> metres, x right, y up, z back.
   - Strength: the game's damage is its hit figure x the round's weight figure x its speed against the plane; ours counts
     rifle-calibre rounds. A part's strength becomes its strength over (its hit figure x ROUND), ROUND a rifle round's
     speed in feet a second (OURS: 2,400, the same round number rbdamage.js summary uses). A part the game's rounds cannot
     hurt (a hit figure of 0) is left out, as the game lets bullets pass it.
   - Kinds: the wing panels, the tailplane's halves, the fin, the rear fuselage, the wheels and skid, the pilot, the
     observer and second gunner, each engine and propeller; the four spare places (which patches use for tanks and
     radiators, feeding the engine through their links) as fuselage parts that only pass their damage on.
   - What falls with what: RabRBDamage.layout and falls, as the program does it; the falls that depend on what has gone
     before (a bomber's) are taken as if nothing had.
   - Lost (OURS: the game's own rule was not followed): an inner wing panel, the upper centre section, or the rear
     fuselage (which takes the tail with it).
   - No round passes through a part (the game's do not), and boxes are exact (no grace), as the game tests them. */
(function(root){
'use strict';
const DM=()=>root.RabRBDamage||require('./rbdamage.js'),Y=()=>root.RabYaml||(typeof require!=='undefined'?require('../mod/yaml.js'):null);
const FT=.3048,ROUND=2400;   /* ROUND: OURS (see above) */
const SYSTEMS={0:'wing-right-outer',1:'wing-left-outer',2:'wing-right-inner',3:'wing-left-inner',4:'aileron-right',5:'aileron-left',9:'gear',10:'engine-1',11:'engine-2',
  12:'tailplane-right',13:'tailplane-left',14:'elevator-right',15:'elevator-left',16:'fin',18:'rudder'};
const ID=s=>['wing-lower-left-outer','wing-lower-left-inner','wing-lower-right-inner','wing-lower-right-outer','wing-middle-left-outer','wing-middle-left-inner','wing-middle-right-inner','wing-middle-right-outer',
  'wing-upper-left-outer','wing-upper-left-centre','wing-upper-right-centre','wing-upper-right-outer','tailplane-left','tailplane-right','fin','rear-fuselage','wheel-left','wheel-right','tail-skid',
  'pilot','gunner-1','gunner-2','engine-1','propeller-1','engine-2','propeller-2','spare-26','spare-27','spare-28','spare-29'][s];
const KIND=s=>s<12?'wing':s<14?'tail':s===14?'fin':s===15?'fuselage':s<19?'gear':s<22?'crew':s===22||s===24?'engine':s===23||s===25?'propeller':'fuselage';
let SET=null;   /* the ruleset, once read */
function ruleset(y){const o=typeof y==='string'?Y().parse(y):y;if(!o||typeof o!=='object')throw new Error('The Red Baron damage ruleset could not be read.');
  const r=o.read||{},num=v=>typeof v==='number'&&isFinite(v)&&v>=0?v:undefined;
  return {read:{engineScale:num(r.engineScale),crewHit:num(r.crewHit),emptyStrength:num(r.emptyStrength)},rules:o.rules&&typeof o.rules==='object'?o.rules:null};}
async function load(url){try{const r=await fetch(url);if(!r.ok)return null;SET=ruleset(await r.text());return SET;}catch(e){console.warn('Red Baron damage ruleset:',e.message);return null;}}
function table(rb,o){o=o||{};const D=DM(),kind=D.layout(rb),parts=[],have=new Set();
  for(const p of rb.present){const s=p.slot,crew=s>=19&&s<=21;if(!crew&&!(p.hit>0&&p.strength>0))continue;have.add(s);}
  for(const p of rb.present){const s=p.slot;if(!have.has(s))continue;const k=KIND(s),crew=k==='crew';
    /* feet, x across, y forward, z up -> metres, x right, y up, z back */
    const box=[[p.min[0]*FT,p.min[2]*FT,-p.max[1]*FT],[p.max[0]*FT,p.max[2]*FT,-p.min[1]*FT]];
    const q={id:ID(s),name:p.name.charAt(0).toUpperCase()+p.name.slice(1),kind:k,box,strength:crew?0:+(p.strength/(p.hit*ROUND)).toFixed(3),pass:0,grace:false,
      open:p.open.slice(),links:p.links.filter(l=>SYSTEMS[l.system]).map(l=>({system:SYSTEMS[l.system],share:Math.max(0,Math.min(1,l.share))})),
      falls:D.falls(kind,s,()=>false).filter(f=>have.has(f)).map(ID)};
    if(crew){q.crew=s===19?'pilot':'gunner';if(s>19)q.seat=s-20;}
    if(s===22||s===23)q.engine=1;if(s===24||s===25)q.engine=2;
    if(s===1||s===2||s===9||s===10)q.vital='wing';if(s===15){q.vital='fuselage';q.falls=q.falls.concat([12,13,14].filter(f=>have.has(f)).map(ID));}   /* OURS */
    if(s<12)q.level=s<4?(kind==='monoplane'?'':'lower'):s<8?'middle':'upper';if(s===9||s===10)q.centre=true;
    parts.push(q);}
  if(!parts.some(p=>p.kind==='crew'&&p.crew==='pilot'))return null;
  const hp=parts.reduce((a,p)=>a+p.strength,0);
  return {format:'rabblings-damage/1',name:o.name||'',hp:+hp.toFixed(2),grace:0,limits:o.g>0?{g:o.g,vne:0}:undefined,rules:o.rules||null,parts};}
function parts(files,k,spec){const D=DM();let b=null;try{b=files&&files.get(D.fileName(k));}catch(e){b=null;}if(!b)return null;
  try{const R=SET||{read:{},rules:null},rb=D.read(b,R.read),g=spec&&spec.airframeG&&spec.airframeG[0]>0&&spec.airframeG[0]<20?spec.airframeG[0]:0;
    const t=table(rb,{name:'plane '+k,g,rules:R.rules});if(!t)return null;const FD=root.RabFlyDamage||require('../flight/damage.js'),bad=FD.validate(t);if(bad.length){console.warn('Red Baron plane '+k+': '+bad[0]);return null;}return t;}
  catch(e){console.warn('Red Baron plane '+k+': '+e.message);return null;}}
const api={table,parts,ruleset,load,SYSTEMS,ROUND,get set(){return SET;},set set(v){SET=v;}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.RabRBParts=api;if(typeof fetch!=='undefined')load('../rulesets/redbaron/damage.yaml');}
})(typeof window!=='undefined'?window:globalThis);
