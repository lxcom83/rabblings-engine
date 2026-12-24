/* Star Trail's Instant Battle: any army against any other, heroes and creatures on either side, on one of the game's own
   battlefields, with a point score for everybody. A side's score is its fighters' points added up, plus a teamwork bonus;
   equal scores are meant to be an even fight. This part has no page in it: it sets up fights, works out points, picks
   opponents and plays trial fights. The points themselves (roa2points.js) were found with trial fights
   (tools/roa2_points.js), run by the battle rules of roa2battle.js with the computer playing both sides.
   Works in the browser (window.ROA2INSTANT) and in node. */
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
// Both sides line up alike: a close group round the middle of the places the game's own fight had, those who fight hand to hand in front and those who shoot or cast behind them.
// ours: how many fighters on the player's side, or for each of them whether they stay behind;
// theirs: the other side, each a creature's number or {hero: fighter}, with `behind` for those who stay back
function setUp(base,field,ours,theirs){const near=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]),H=base.heroes.slice(0,7).filter(h=>open(field,h.column,h.row));if(H.length<6||!base.monsters.length)return null;
  const mid=l=>[0,1].map(k=>l.reduce((a,o)=>a+o[k],0)/l.length),all=ground(field,H[0]);
  const back1=typeof ours==='number'?Array(ours).fill(false):ours,foes=theirs.map(x=>typeof x==='object'?x:{monster:x}),back2=foes.map(x=>!!x.behind);
  const c1=mid(H.map(h=>[h.column,h.row]));let c2=mid(base.monsters.map(m=>[m.column,m.row]));
  // too close together for two groups of this size: the foes' group moves away along the line between them
  const need=Math.sqrt(back1.length)*.7+Math.sqrt(foes.length)*.7+4,gap=near(c1,c2)||1;if(gap<need)c2=[0,1].map(k=>c1[k]+(c2[k]-c1[k])*need/gap);
  const pull=s=>near(s,c1)-near(s,c2),group=(c,n,free)=>free.sort((a,b)=>near(a,c)-near(b,c)).slice(0,n);
  const mine=group(c1,back1.length,all.filter(s=>pull(s)<=-3)),spots=group(c2,foes.length,all.filter(s=>pull(s)>=3));if(mine.length<back1.length||spots.length<foes.length)return null;
  if(!mine.every(s=>spots.every(t=>near(s,t)>=3)))return null;
  // the nearest places go to the front line
  const m1=mid(mine),m2=mid(spots),post=(places,back,to)=>{const p=places.slice().sort((a,b)=>near(a,to)-near(b,to)),out=[];back.forEach((b,i)=>{if(!b)out[i]=p.shift();});back.forEach((b,i)=>{if(b)out[i]=p.shift();});return out;};
  const at1=post(mine,back1,m2),at2=post(spots,back2,m1),face=(s,c)=>S().faceOf(c[0]-s[0],c[1]-s[1]);
  return {index:-1,name:'INSTANT',scenario:base.scenario,instant:true,items:[],money:{ducats:0,silver:0,copper:0},
    heroes:at1.map(s=>({column:s[0],row:s[1],facing:face(s,m2),round:0})),
    monsters:foes.map((x,i)=>{const {behind:_,...m}=x;return {...m,column:at2[i][0],row:at2[i][1],facing:face(at2[i],m1),round:0};})};}
// the fights whose ground will do for two full sides: [{fight, kind}]
function grounds(fights,fields){return fights.filter(f=>fields[f.scenario]&&setUp(f,fields[f.scenario],MOST,Array(MOST).fill(1))).map(f=>({fight:f,kind:fields[f.scenario].background}));}
// a creature as a fighter for the player's side
function recruit(K,def,rules,rng){return {...K.monsterFighter(def,rules,rng,0),name:def.name,side:'party',figure:def.picture,monster:def.id,move:def.move||6};}

// ---- points
// what a fighter's numbers are worth: the harm they do a turn against an ordinary foe, how long they last against one, a
// share for shooting, and on top their battle spells, each spell with a worth of its own. The weights come from the trials.
function parts(f){const d=f.damage||{count:1,sides:6,plus:0},avg=x=>x.plus+x.count*((x.sides||6)+1)/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const blow=x=>Math.max(.5,avg(x)-2.5),hit=clamp(f.attack/20,.05,.95)*.62;let harm=hit*blow(d),far=0;
  if((f.attacks||1)>1)harm+=hit*blow(f.damage2||d)*((f.attacks||1)-1);
  if(f.missile){const h=clamp(f.missile.value/20,.05,.95)*Math.max(.5,avg(f.missile.damage)-2.5);if(h>harm*.8){harm=h;far=1;}}
  const taken=.55*(1-.8*clamp(f.parry/20,.05,.95))*Math.max(.6,7.5-(f.armour||0)),last=Math.max(1,(f.lifeMax||f.life||1)-5)/taken;
  return {harm,last,far,level:Math.min(20,f.level||1),attack:f.attack,parry:f.parry,armour:f.armour||0,life:f.lifeMax||f.life||1,damage:d.plus+d.count*3.5,magic:f.magic||{}};}
// the weights were found for ordinary numbers: anything beyond those counts as the last ordinary one
const LOGS=['harm','last','life'],PLAINLY=['far','level','attack','parry','armour','damage'];
const ofParts=(p,w)=>{const L=w.limits||{},at=k=>L[k]?Math.max(L[k][0],Math.min(L[k][1],p[k])):p[k];let v=w.base;
  for(const k of LOGS)v+=(w[k]||0)*Math.log(Math.max(.05,p[k]));for(const k of PLAINLY)v+=(w[k]||0)*at(k);v=Math.exp(v);for(const k in p.magic)v+=(w.spells[k]||0)*p.magic[k];return v;};
const worth=(f,w)=>ofParts(parts(f),w);
// A side is worth more than its fighters one by one when some hold the front while others shoot or cast from behind them:
// the bonus grows with whichever of the two halves is the smaller. A member is {v: worth, back: fights from behind}.
const behind=p=>!!(p.far||Object.keys(p.magic).length),creatureBehind=def=>!!(def&&(def.missile||def.spell_list!=null));
const heroMember=(f,w)=>{const p=parts(f);return {v:ofParts(p,w),back:behind(p)};};
const creatureMember=(def,points)=>({v:points/SCALE,back:creatureBehind(def)});
function side(members,w){let front=0,back=0;for(const m of members)if(m.back)back+=m.v;else front+=m.v;return {sum:front+back,bonus:front&&back?w.team*front*back/(front+back):0};}
// the same in whole points
function armyPoints(members,w){const each=members.map(m=>Math.max(1,Math.round(SCALE*m.v))),bonus=Math.round(SCALE*side(members,w).bonus);return {each,sum:total(each),bonus,all:total(each)+bonus};}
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
// the chance our side wins, from the two scores
const chance=(ours,theirs,steep)=>!theirs?1:!ours?0:1/(1+Math.pow(theirs/ours,steep));
// An army worth about so many points out of those who can be had. cands: [{v: worth, back, once: only one of them, ...}];
// a few kinds at most, no more than MOST in all. Returns {list, all} (all: the army's points), or null.
function muster(cands,target,w,rng){let best=null;const near=cands.filter(c=>c.v>0&&c.v*SCALE<=target*1.04&&(c.once||c.v*SCALE*MOST>=target*.7));if(!cands.length)return null;
  for(let t=0;t<160;t++){const from=near.length?near:cands,kinds=1+Math.floor(rng()*4),pick=[],list=[];let front=0,back=0;const all=(f,b)=>SCALE*(f+b+(f&&b?w.team*f*b/(f+b):0));
    for(let k=0;k<kinds;k++)pick.push(from[Math.floor(rng()*from.length)]);if(from.some(c=>c.once))for(let k=0;k<6;k++)pick.push(from[Math.floor(rng()*from.length)]);
    while(list.length<MOST){const fit=pick.filter(c=>!(c.once&&list.includes(c))&&all(front+(c.back?0:c.v),back+(c.back?c.v:0))<=target*1.02);if(!fit.length)break;const c=fit[Math.floor(rng()*fit.length)];list.push(c);if(c.back)back+=c.v;else front+=c.v;}
    if(!list.length){const c=cands.slice().sort((a,b)=>Math.abs(a.v*SCALE-target)-Math.abs(b.v*SCALE-target))[0];list.push(c);if(c.back)back+=c.v;else front+=c.v;}
    const sum=all(front,back),off=Math.abs(sum-target)/target;if(!best||off<best.off)best={off,list,all:sum};if(off<.015&&t>6)break;}
  return best;}

// ---- fights
// An army is a list of creatures' numbers and heroes as fighters (roa2combat.js, heroFighter, with their items and figure).
// X: what the battle needs: {fight, monsters, fields, rules, options for startBattle}.
const fresh=f=>({...f,damage:{...f.damage},missile:f.missile?{...f.missile}:f.missile,attributes:f.attributes&&{...f.attributes},spells:f.spells&&f.spells.slice()});
const staysBack=(X,x)=>typeof x==='number'?creatureBehind(X.monsters[x-1]):behind(parts(x));
// places both armies on the ground of one of the game's fights: {fight, team}, or null when there is no room
function deploy(X,ours,theirs,base,rng){const f=setUp(base,X.fields[base.scenario],ours.map(x=>staysBack(X,x)),theirs.map(x=>({...(typeof x==='number'?{monster:x}:{hero:fresh(x)}),behind:staysBack(X,x)})));
  return f&&{fight:f,team:ours.map(x=>typeof x==='number'?recruit(X.fight,X.monsters[x-1],X.rules,rng):{...fresh(x),side:'party'})};}
// one fight with the computer playing both sides: 1 our side wins, 0 the other, .5 neither
function trial(X,ours,theirs,base,rng){const d=deploy(X,ours,theirs,base,rng);if(!d)return null;
  const b=S().startBattle(d.fight,X.fields[base.scenario],d.team,X.monsters,{...X.options,fight:X.fight,rules:X.rules,rng});for(let n=0;!b.over&&n<400;n++)S().endTurn(b,true);
  return b.over==='party'?1:b.over==='monsters'?0:.5;}
// the measured chance: the score's own word counts as much as this many fights, so the number does not jump about at first
const SAID=12,measured=(won,n,said)=>(won+SAID*said)/(n+SAID);
const api={MOST,SCALE,KIND,CASTS,HEALS,setUp,grounds,recruit,parts,ofParts,worth,behind,creatureBehind,heroMember,creatureMember,side,armyPoints,magicOf,typical,heroPoints,total,chance,muster,deploy,trial,measured};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.ROA2INSTANT=api;
})(typeof window!=='undefined'?window:globalThis);
