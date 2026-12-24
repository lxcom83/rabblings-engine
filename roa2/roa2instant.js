/* Star Trail's Instant Battle: a party of heroes against any creatures, on one of the game's own battlefields, with a
   point score for everybody. A side's score is its fighters' points added up; equal scores are meant to be an even
   fight. This part has no page in it: it sets up fights, works out points and picks opponents. The points themselves
   (roa2points.js) were found with tens of thousands of trial fights (tools/roa2_points.js), run by the battle rules of
   roa2battle.js with the computer playing both sides. Works in the browser (window.ROA2INSTANT) and in node. */
(function(root){
'use strict';
const S=()=>root.ROA2BATTLE||require('./roa2battle.js');
const MOST=20,SCALE=100;           // creatures in one fight (as many as FIGHT.LST can hold); an ordinary Orc is 100 points
const KIND=['Dungeon','Town','Wilderness','Ship'];   // SCENARIO.LST's four backgrounds
// ---- the ground: one of the game's own fights lends its battlefield and its places; what does not fit there spills onto
// the open squares nearest to them, never closer than three squares to a hero, and only where the heroes can walk to
function open(field,c,r){const G=S().GRID;return c>=0&&r>=0&&c<G.columns&&r<G.rows&&field.cells[r*G.columns+c]===0;}
function ground(field,from){const G=S().GRID,key=(c,r)=>r*G.columns+c,seen=new Set([key(from.column,from.row)]),q=[[from.column,from.row]],out=[];
  while(q.length){const [c,r]=q.shift();out.push([c,r]);for(const [x,y] of [[1,0],[0,1],[-1,0],[0,-1]])if(open(field,c+x,r+y)&&!seen.has(key(c+x,r+y))){seen.add(key(c+x,r+y));q.push([c+x,r+y]);}}
  return out;}
function setUp(base,field,ids){const near=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]),H=base.heroes.slice(0,7).filter(h=>open(field,h.column,h.row));if(H.length<6)return null;
  const heroAt=H.map(h=>[h.column,h.row]),spots=ground(field,H[0]).filter(s=>heroAt.every(h=>near(s,h)>=3)),own=base.monsters.map(m=>[m.column,m.row]);if(!own.length||spots.length<ids.length)return null;
  const has=s=>own.some(o=>o[0]===s[0]&&o[1]===s[1]),mid=[0,1].map(k=>own.reduce((a,o)=>a+o[k],0)/own.length);
  spots.sort((a,b)=>has(b)-has(a)||near(a,mid)-near(b,mid));const cx=[0,1].map(k=>heroAt.reduce((a,o)=>a+o[k],0)/heroAt.length);
  const monsters=ids.map((id,i)=>{const [c,r]=spots[i];return {monster:id,column:c,row:r,facing:S().faceOf(cx[0]-c,cx[1]-r),round:0};});
  return {index:-1,name:'INSTANT',scenario:base.scenario,monsters,heroes:base.heroes,items:[],money:{ducats:0,silver:0,copper:0}};}
// the fights whose ground will do: [{fight, kind}]
function grounds(fights,fields){return fights.filter(f=>fields[f.scenario]&&setUp(f,fields[f.scenario],Array(MOST).fill(1))).map(f=>({fight:f,kind:fields[f.scenario].background}));}

// ---- points
// what a fighter's numbers are worth: the harm they do a turn against an ordinary foe, how long they last against one, a
// share for shooting, and on top their battle spells, each spell with a worth of its own. The weights come from the trials.
function parts(f){const d=f.damage||{count:1,sides:6,plus:0},avg=x=>x.plus+x.count*((x.sides||6)+1)/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const blow=x=>Math.max(.5,avg(x)-2.5),hit=clamp(f.attack/20,.05,.95)*.62;let harm=hit*blow(d),far=0;
  if((f.attacks||1)>1)harm+=hit*blow(f.damage2||d)*((f.attacks||1)-1);
  if(f.missile){const h=clamp(f.missile.value/20,.05,.95)*Math.max(.5,avg(f.missile.damage)-2.5);if(h>harm*.8){harm=h;far=1;}}
  const taken=.55*(1-.8*clamp(f.parry/20,.05,.95))*Math.max(.6,7.5-(f.armour||0)),last=Math.max(1,(f.lifeMax||f.life||1)-5)/taken;
  return {harm,last,far,magic:f.magic||{}};}
const ofParts=(p,w)=>{let v=Math.exp(w.base+w.harm*Math.log(p.harm)+w.last*Math.log(p.last)+w.far*p.far);for(const k in p.magic)v+=(w.spells[k]||0)*p.magic[k];return v;};
const worth=(f,w)=>ofParts(parts(f),w);
// a party is worth more than its heroes one by one when some hold the front while others shoot or cast from behind them:
// the bonus grows with whichever of the two halves is the smaller. l: [parts] -> {sum, bonus}
const behind=p=>!!(p.far||Object.keys(p.magic).length);
function side(l,w){let front=0,back=0;for(const p of l){const v=ofParts(p,w);if(behind(p))back+=v;else front+=v;}return {sum:front+back,bonus:front&&back?w.team*front*back/(front+back):0,front,back};}
// the same in whole points, for fighters
function partyPoints(l,w){const each=l.map(f=>heroPoints(f,w)),s=side(l.map(parts),w);return {each,sum:total(each),bonus:Math.round(SCALE*s.bonus),all:total(each)+Math.round(SCALE*s.bonus)};}
// the spells the computer casts in a fight, in the order it reaches for them (roa2spells.js, autoCast), with about what a
// cast costs; healing is besides. A caster's magic is {spell: how many good casts of it they have in them}.
const CASTS=[[52,15],[53,15],[72,13],[16,8],[49,5],[12,7],[7,8],[54,5]],HEALS=[[33,12],[34,12]],LEAST=.3;
function magicOf(f,spells,chance){const out={};if(!f.astralMax||!spells||!chance)return out;
  const first=l=>{for(const [id,cost] of l){const s=spells[id-1];if(!s||!f.spells||f.spells[id-1]==null||f.spells[id-1]<-5||f.astralMax<Math.max(1,s.cost))continue;const c=chance(f,s,s.resisted?3:0);if(c>=LEAST){
      // Fulminictus (52) hits for 3d6 and the caster's level, and costs as many astral points as it does harm
      const hurt=id===52?10.5+(f.level||1):0;out[id]=c*(hurt?Math.min(6,f.astralMax/hurt)*hurt/11.5:Math.min(6,f.astralMax/cost));return;}}};
  first(CASTS);first(HEALS);return out;}
// a creature's usual numbers, its dice at their average, in the shape of a fighter
const typical=m=>{const a=d=>d?d.plus+d.count*((d.sides||6)+1)/2:0;return {attack:m.attack,parry:m.parry,attacks:m.attacks,damage:m.damage,damage2:m.damage2&&m.damage2.count?m.damage2:null,armour:m.armour,lifeMax:a(m.life),missile:null,magic:{}};};
const heroPoints=(f,w)=>Math.max(1,Math.round(SCALE*worth(f,w)));
const total=l=>l.reduce((a,b)=>a+b,0);
// the chance the heroes win, from the two scores
const chance=(heroes,foes,steep)=>!foes?1:!heroes?0:1/(1+Math.pow(foes/heroes,steep));
// opponents worth about so many points: a few kinds at most, no more than MOST in all
function opponents(points,target,rng,pool){const ids=(pool||Object.keys(points).map(Number)).filter(i=>points[i]>0);let best=null;if(!ids.length)return null;
  for(let t=0;t<200;t++){const kinds=1+Math.floor(rng()*3),pick=[];const fit=ids.filter(i=>points[i]<=target*1.1&&points[i]*MOST>=target*.9);const from=fit.length?fit:ids;
    for(let k=0;k<kinds;k++)pick.push(from[Math.floor(rng()*from.length)]);
    const out=[];let sum=0;while(out.length<MOST){const c=pick.filter(i=>sum+points[i]<=target*1.04);if(!c.length)break;const i=c[Math.floor(rng()*c.length)];out.push(i);sum+=points[i];}
    if(!out.length){const i=ids.slice().sort((a,b)=>Math.abs(points[a]-target)-Math.abs(points[b]-target))[0];out.push(i);sum=points[i];}
    const off=Math.abs(sum-target)/target;if(!best||off<best.off)best={off,ids:out.sort((a,b)=>a-b),points:sum};if(off<.04&&t>3)break;}
  return best;}
const api={MOST,SCALE,KIND,CASTS,HEALS,setUp,grounds,parts,ofParts,worth,behind,side,partyPoints,magicOf,typical,heroPoints,total,chance,opponents};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.ROA2INSTANT=api;
})(typeof window!=='undefined'?window:globalThis);
