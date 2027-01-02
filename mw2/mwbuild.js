/* Rabblings engine: MechWarrior 2, building a mech. Our own code; the rules were read from the original's mech lab and
   are in rulesets/mechwarrior2/lab.yaml (see FORMATS.md, "Mech designs"). No drawing here, so the tests can use it.
     const D = MWBUILD.open(MW2.readMek(bytes), LAB)    -> a design to change
     D.mass()   -> what each part of it weighs, in hundredths of a ton;   D.wrong() -> what still stands in the way, or ''
     D.write()  -> the design as the game keeps it (.MEK), to fight with
   Places on a mech hold numbers: under 5000 a weapon (its kind times 100, and which one), 5000 to 5999 things built in,
   6000 heat sinks, 7000 jump jets, 8000 endo steel, 9000 ferro-fibrous armour, 10000 and up ammunition. */
(function(root){
'use strict';
const ROOM=[6,12,12,12,12,12,6,6],ENGINE=5850,HAND=5450,LOWER=5400,MASC=5000;
const PARTS=['Head','Right Torso','Center Torso','Left Torso','Right Arm','Left Arm','Right Leg','Left Leg'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function open(m,LAB,name){
  const R=LAB.rules,arms=new Map(LAB.arms.map(a=>[a.type,a])),engines=LAB.engines,frame=LAB.frames.find(f=>f.tons===m.tons)||LAB.frames.reduce((a,b)=>Math.abs(b.tons-m.tons)<Math.abs(a.tons-m.tons)?b:a);
  const D={tons:m.tons,name:name||m.name||'',pool:[],parts:m.sections.map((s,i)=>({armour:s.armour,rear:s.rear<0||s.rear>0x7fffffff||![1,2,3].includes(i)?-1:s.rear,slots:[...s.slots,...new Array(12).fill(0)].slice(0,Math.max(ROOM[i],s.slots.length))}))};
  const all=()=>D.parts.flatMap(p=>p.slots),has=(a,b)=>all().some(c=>c>=a&&c<=b);
  D.xl=D.parts[1].slots.includes(ENGINE);D.rating=clamp(m.walk*m.tons,10,400);D.jets=m.jump;D.endo=has(8001,8099);D.ferro=has(9001,9099);D.masc=has(5001,5009);
  {const c=all().find(q=>q>6000&&q<6100);D.double=c==null?m.sinks>=2*R.sinks:all().filter(q=>q===c).length>1;}
  D.sinks=Math.max(R.sinks,Math.round(m.sinks/(D.double?2:1)));
  D.weapons=m.weapons.map(w=>w.id);D.ammo=m.ammo.map(a=>({id:a.id,weapon:a.weapon}));
  const half=v=>Math.floor((2*v+50)/100)*50,points=()=>D.parts.reduce((t,p)=>t+p.armour+Math.max(0,p.rear),0);
  D.armour=half(points()*100/(R.points*(D.ferro?R.ferro:1)));
  const jet=()=>{const j=R.jets,t=D.tons*100;return t<=j[0]?j[1]:t<=j[2]?j[3]:j[4];},kind=id=>arms.get(Math.floor(id/100)%100)||{places:1,mass:0,rounds:0,name:'?'};
  D.walk=()=>Math.floor(D.rating/D.tons);D.run=()=>Math.floor(3*D.walk()/2)+1;D.maker=()=>(LAB.makers||[])[Math.floor(D.rating/5)-2]||'';
  D.engine=()=>{const e=engines.find(q=>q.rating>=D.rating)||engines[engines.length-1];return D.xl?Math.floor(e.mass/2):e.mass;};
  D.outside=()=>Math.max(0,D.sinks-Math.floor(D.rating/25));
  D.internal=i=>i===0?3:i===2?frame.centre:i<4?frame.side:i<6?frame.arm:frame.leg;D.most=i=>i===0?R.heads:2*D.internal(i);
  D.points=points;D.allowed=()=>Math.floor((D.armour*R.points*(D.ferro?R.ferro:1)+49)/100);
  D.mascTons=()=>Math.max(1,Math.round(D.tons/25));
  D.mass=()=>{const o={engine:D.engine(),gyro:Math.ceil(D.rating/100)*100,cockpit:R.cockpit,sinks:(D.sinks-R.sinks)*100,jets:D.jets*jet(),internal:Math.floor(D.tons*100/(D.endo?20:10)),armour:D.armour,
      weapons:D.weapons.reduce((t,w)=>t+kind(w).mass,0),ammo:D.ammo.length*100,gear:D.masc?D.mascTons()*100:0};o.used=Object.values(o).reduce((a,b)=>a+b,0);o.most=D.tons*100;return o;};
  /* --- places --- */
  const drop=id=>{for(const p of D.parts)p.slots=p.slots.map(c=>c===id?0:c);D.pool=D.pool.filter(q=>q.id!==id);};
  const want=(id,n)=>{D.pool.push({id,n});},size=id=>{const n=all().filter(c=>c===id).length;if(n)return n;const q=D.pool.find(x=>x.id===id);return q?q.n:0;};
  const count=(base,n,places)=>{for(let i=1;i<100;i++){const s=size(base+i);if(i>n){if(s)drop(base+i);}else if(s!==places){drop(base+i);want(base+i,places);}}};
  const settle=()=>{D.jets=Math.min(D.jets,D.walk());count(6000,D.outside(),D.double?2:1);count(7000,D.jets,1);count(8000,D.endo?R.endoPlaces:0,1);count(9000,D.ferro?R.ferroPlaces:0,1);count(MASC,D.masc?D.mascTons():0,1);
    let i=0;while(points()>D.allowed()&&i<400){const p=D.parts[i++%8];if(p.rear>0&&i%16>7)p.rear--;else if(p.armour>0)p.armour--;}};
  const built=id=>id>=5010&&id<6000;D.built=built;
  /* what fits: a jump jet belongs in a torso or a leg */
  D.put=(part,id)=>{const q=D.pool.find(x=>x.id===id);if(!q)return'';if(id>7000&&id<8000&&[0,4,5].includes(part))return'Jump jets may only be put in the torso or the legs.';const gun=id<5000&&arms.get(Math.floor(id/100));if(gun&&gun.where&&!gun.where.includes(['head','side','centre','side','arm','arm','leg','leg'][part]))return gun.name+' may only be put in the '+gun.where.map(w=>w==='side'?'left or right torso':w).join(' or the ')+'.';
    const s=D.parts[part].slots;if(s.filter(c=>c===0).length<q.n)return'There is not enough room there.';let n=q.n;D.parts[part].slots=s.map(c=>c===0&&n>0?(n--,id):c);D.pool=D.pool.filter(x=>x!==q);return'';};
  D.take=(part,slot)=>{const id=D.parts[part].slots[slot];if(!id)return'';if(built(id))return'That is built in and cannot be moved.';const n=size(id);drop(id);want(id,n);return'';};
  /* put whatever is still loose wherever it fits, biggest first (ours) */
  D.fill=()=>{for(const q of [...D.pool].sort((a,b)=>b.n-a.n))for(const p of [4,5,1,3,2,6,7,0])if(!D.put(p,q.id))break;return D.pool.length;};
  /* --- changes; each gives '' or why not --- */
  D.speed=by=>{const w=D.walk()+by,r=w*D.tons;if(w<1||r<10||r>400)return'No engine fits that.';D.rating=r;settle();return'';};
  D.setXl=on=>{if(on===D.xl)return'';if(on){for(const p of[1,3]){const s=D.parts[p].slots;let need=2;for(let i=0;i<s.length&&s.filter(c=>c===0).length<need;i++)if(s[i]&&!built(s[i]))D.take(p,i);if(D.parts[p].slots.filter(c=>c===0).length<need)return'There is not enough room there.';D.parts[p].slots=D.parts[p].slots.map(c=>c===0&&need>0?(need--,ENGINE):c);}}
    else for(const p of[1,3])D.parts[p].slots=D.parts[p].slots.map(c=>c===ENGINE?0:c);D.xl=on;return'';};
  D.setSinks=n=>{if(n<R.sinks||n>60)return'An engine needs '+R.sinks+' heat sinks.';D.sinks=n;settle();return'';};D.setDouble=on=>{D.double=on;settle();return'';};
  D.setJets=n=>{if(n<0||n>D.walk())return'It is too slow for more jump jets.';D.jets=n;settle();return'';};
  D.setEndo=on=>{D.endo=on;settle();return'';};D.setFerro=on=>{D.ferro=on;settle();return'';};D.setMasc=on=>{D.masc=on;settle();return'';};
  const full=()=>D.parts.reduce((t,p,i)=>t+D.most(i),0);
  D.setArmour=c=>{if(c<0||(c>D.armour&&D.allowed()>=full()))return'It cannot carry more armour.';D.armour=c;settle();return'';};
  D.guard=(part,by,rear)=>{const p=D.parts[part];if(rear&&p.rear<0)return'';const v=(rear?p.rear:p.armour)+by;if(v<0)return'';if(by>0&&p.armour+Math.max(0,p.rear)+by>D.most(part))return'That part can carry no more.';if(by>0&&points()+by>D.allowed())return'All the armour is given out. Add some first.';if(rear)p.rear=v;else p.armour=v;return'';};
  D.spread=()=>{const left=D.allowed(),share=Math.min(1,left/full());let t=0;D.parts.forEach((p,i)=>{const n=Math.floor(D.most(i)*share);if(p.rear>=0){p.rear=Math.floor(n*.3);p.armour=n-p.rear;}else p.armour=n;t+=n;});for(let k=0;k<200&&t<left;k++){const i=[2,1,3,0,6,7,4,5][k%8],p=D.parts[i];if(p.armour+Math.max(0,p.rear)<D.most(i)){p.armour++;t++;}}};
  D.addWeapon=type=>{const a=arms.get(type);if(!a||a.offered===false)return'There is no such weapon.';if(D.weapons.length>=R.weapons)return'A mech carries '+R.weapons+' weapons at most.';let id=type*100+1;while(D.weapons.includes(id))id++;D.weapons.push(id);want(id,a.places);return'';};
  D.dropWeapon=id=>{if(!D.weapons.includes(id))return'';D.weapons=D.weapons.filter(w=>w!==id);drop(id);const t=Math.floor(id/100);if(!D.weapons.some(w=>Math.floor(w/100)===t)){for(const a of D.ammo.filter(a=>Math.floor(a.id/100)-100===t))drop(a.id);D.ammo=D.ammo.filter(a=>Math.floor(a.id/100)-100!==t);}else for(const a of D.ammo)if(a.weapon===id)a.weapon=D.weapons.find(w=>Math.floor(w/100)===t);return'';};
  D.addAmmo=type=>{const a=arms.get(type),w=D.weapons.filter(q=>Math.floor(q/100)===type);if(!a||!a.rounds)return'That weapon needs no ammunition.';if(!w.length)return'There is no such weapon aboard.';if(D.ammo.length>=R.ammo)return'A mech carries '+R.ammo+' tons of ammunition at most.';
    let id=10000+type*100+1;while(D.ammo.some(x=>x.id===id))id++;const load=q=>D.ammo.filter(x=>x.weapon===q).length;D.ammo.push({id,weapon:w.reduce((b,q)=>load(q)<load(b)?q:b,w[0])});want(id,1);return'';};
  D.dropAmmo=type=>{const l=D.ammo.filter(x=>Math.floor(x.id/100)-100===type),x=l[l.length-1];if(!x)return'';D.ammo=D.ammo.filter(q=>q!==x);drop(x.id);return'';};
  /* the hand and the lower arm can be left off; the hand goes with the arm it is on */
  D.actuator=(part,which,on)=>{const id=(which==='hand'?HAND:LOWER)+(part===4?1:2),s=D.parts[part].slots;if(part!==4&&part!==5)return'';if(!on){D.parts[part].slots=s.map(c=>c===id||(which==='lower'&&c===HAND+(part===4?1:2))?0:c);return'';}
    if(s.includes(id))return'';if(which==='hand'&&!s.includes(LOWER+(part===4?1:2)))return'A hand needs its lower arm.';const i=s.indexOf(0);if(i<0)return'There is not enough room there.';s[i]=id;return'';};
  D.hasActuator=(part,which)=>D.parts[part].slots.includes((which==='hand'?HAND:LOWER)+(part===4?1:2));
  D.wrong=()=>{const q=D.mass();return D.pool.length?'Some parts have no place yet.':q.used>q.most?'The mech cannot carry that mass.':'';};
  D.label=id=>{if(!id)return'-';const n=id%100;if(id>=10000){const a=D.ammo.find(a=>a.id===id);return'Ammo ('+(a&&D.weapons.includes(a.weapon)?D.label(a.weapon):kind(id).name)+') #'+n;}if(id<3100)return kind(id).name+' #'+n;const t=Math.floor(id/50)*50;
    return({5000:'MASC',5050:'Targeting Computer',5100:'ECM',5150:'Artemis IV',5200:'Beagle Active Probe',5250:'TAG',5300:'Shoulder',5350:'Upper Arm Actuator',5400:'Lower Arm Actuator',5450:'Hand Actuator',5500:'Hip',5550:'Upper Leg Actuator',5600:'Lower Leg Actuator',5650:'Foot Actuator',5700:'Sensors',5750:'Cockpit',5800:'Gyro',5850:'Engine',5900:'Life Support'})[t]||(id<7000?'Heat Sink':id<8000?'Jump Jet':id<9000?'Endo Steel':'Ferro-Fibrous');};
  D.write=()=>{const nw=D.weapons.length,na=D.ammo.length,b=new Uint8Array(0x158+8*(nw+na)+50),v=new DataView(b.buffer),p32=(o,x)=>v.setInt32(o,x,true);
    [D.tons,D.walk(),D.jets,D.sinks*(D.double?2:1),nw,na].forEach((x,i)=>p32(4*i,x));
    D.parts.forEach((p,i)=>{const o=0x18+40*i,s=p.slots.slice(0,12);p32(o,p.armour);p32(o+4,Math.max(0,p.rear));p32(o+8,D.internal(i));s.forEach((c,k)=>v.setUint16(o+12+2*k,c,true));v.setUint16(o+36,s.length,true);v.setUint16(o+38,1,true);});
    let o=0x158;for(const w of D.weapons){p32(o,w);p32(o+4,-1);o+=8;}for(const a of D.ammo){p32(o,a.id);p32(o+4,a.weapon);o+=8;}
    for(let i=0;i<49&&i<D.name.length;i++)b[o+i]=D.name.charCodeAt(i)&127;return b;};
  return D;}
const api={open,PARTS,ROOM};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWBUILD=api;
})(typeof window!=='undefined'?window:globalThis);
