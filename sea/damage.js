/* Rabblings Engine, shared by the submarine games: damage by part, the naval sibling of flight/damage.js (the same
   "rabblings-damage" way: a table of PARTS, each a box in the boat's own axes with a strength and LINKS to the boat's
   systems; a blow hurts the parts near it, less with the square of the distance; what a part's damage does is said by
   its links). Our own code and our own rules. A game supplies the table (Aces of the Deep: its own 36 parts in eight
   compartments, by the names in its SIM/LANGUAGE.TXT, set out in rulesets/aotd/damage.yaml); a modder can edit it.

     RabSeaDamage.SYSTEMS   the systems a link may name
     RabSeaDamage.create(table, {rng, repairs: 'slow' | 'quick', rules}) -> D
       D.burst([x, y, z], amount, radius) -> events   a depth charge, a bomb or a shell at a point in the boat's own axes
                              (metres: x to starboard, y up, z aft; the boat's middle at 0)
       D.hit(partId, amount) -> events
       D.step(dt, {surfaced, silent}) -> events      repairs (one part at a time, the worst first unless D.repairing is set),
                              and leaks
       D.parts                [{id, name, zone, damage 0..100, repair (s left), box, links}]
       D.sys                  each system's loss 0..1 (the worst of its linked parts, by share)
       D.leak                 how fast the hull takes water, 0..1;  D.hull 0..1 what is left of the pressure hull
       D.severity(p) -> 0..3  minor, moderate, serious, critical
     events: [{type: 'damaged' | 'repaired' | 'leak', part, level}] */
(function(root){
'use strict';
const SYSTEMS=['hull','rudder','props','shaft','planes-aft','planes-fore','motors','diesels','battery-aft','battery-fore','periscope','hydrophone',
  'radio','tubes-bow','tubes-stern','reload-bow','reload-stern','pumps','air','trim','snorkel','deck-gun','aa-gun','ammunition','rdf','fuel-tanks','hatch'];
/* (ours) how long a part takes to mend at sea, per point of damage, and what cannot be mended at sea at all */
const RULES={secondsPerPoint:{quick:12,slow:40},atSeaLimit:90,surfaceOnly:['deck-gun','aa-gun','rdf','fuel-tanks','periscope'],leakFrom:25};
function create(table,o){o=o||{};const R=o.rng||Math.random,rule=Object.assign({},RULES,table&&table.rules||{},o.rules||{}),mode=o.repairs==='slow'?'slow':'quick';
  const parts=((table&&table.parts)||[]).map(p=>({id:p.id,name:p.name||p.id,zone:p.zone||0,box:p.box||[[-1,-1,-1],[1,1,1]],links:p.links||[],strength:p.strength||1,damage:0,repair:0}));
  const D={parts,sys:{},leak:0,hull:1,repairing:null,events:[]};for(const s of SYSTEMS)D.sys[s]=0;
  const ev=(type,part,level)=>{const e={type,part:part.id,name:part.name,level};D.events.push(e);return e;};
  D.severity=p=>p.damage>=90?3:p.damage>=50?2:p.damage>=25?1:0;
  function recompute(){for(const s of SYSTEMS)D.sys[s]=0;for(const p of parts)for(const L of p.links){const k=typeof L==='string'?L:L.sys,sh=typeof L==='string'?1:L.share||1;D.sys[k]=Math.max(D.sys[k]||0,p.damage/100*sh);}
    D.hull=1-D.sys.hull;let leak=0;for(const p of parts)if(p.links.some(L=>(L.sys||L)==='hull'||(L.sys||L)==='hatch')&&p.damage>rule.leakFrom)leak+=(p.damage-rule.leakFrom)/(100-rule.leakFrom)*.25;D.leak=Math.min(1,leak);}
  D.hit=(id,amount)=>{const p=parts.find(q=>q.id===id);if(!p||!(amount>0))return [];const was=D.severity(p);p.damage=Math.min(100,p.damage+amount/p.strength);const now=D.severity(p);recompute();
    const out=[];if(now>was||was===0&&p.damage>0)out.push(ev('damaged',p,now));return out;};
  D.burst=(at,amount,radius)=>{const out=[];radius=radius||10;for(const p of parts){const [a,b]=p.box,dx=Math.max(a[0]-at[0],0,at[0]-b[0]),dy=Math.max(a[1]-at[1],0,at[1]-b[1]),dz=Math.max(a[2]-at[2],0,at[2]-b[2]),d=Math.hypot(dx,dy,dz);
      const k=amount/(1+(d*d)/(radius*radius));if(k>.5)out.push(...D.hit(p.id,k*(.6+.8*R())));}return out;};
  D.step=(dt,s)=>{s=s||{};const out=[];let p=D.repairing?parts.find(q=>q.id===D.repairing&&q.damage>0):null;
    if(!p){const L=parts.filter(q=>q.damage>0&&q.damage<rule.atSeaLimit&&(s.surfaced||!q.links.some(k=>rule.surfaceOnly.includes(k.sys||k))));L.sort((a,b)=>b.damage-a.damage);p=L[0]||null;}
    if(p&&p.damage<rule.atSeaLimit){p.damage=Math.max(0,p.damage-dt/rule.secondsPerPoint[mode]*(s.silent?.5:1));if(p.damage===0){out.push(ev('repaired',p,0));if(D.repairing===p.id)D.repairing=null;}recompute();}
    D.events.push(...out);return out;};
  D.take=()=>D.events.splice(0);
  recompute();return D;}
const api={SYSTEMS,RULES,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaDamage=api;
})(typeof window!=='undefined'?window:globalThis);
