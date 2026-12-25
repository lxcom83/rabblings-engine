/* Star Trail's Instant Battle: any army against any other, heroes and creatures on either side, on one of the game's own
   battlefields, with a point score for everybody. A side's score is its fighters' points added up, plus a teamwork bonus;
   equal scores are meant to be an even fight. This part has no page in it: it sets up fights, works out points, picks
   opponents and plays trial fights. The points themselves (roa2points.js) were found with trial fights
   (tools/roa2_trials.js, tools/roa2_points.py), run by the battle rules of roa2battle.js with the computer playing both sides.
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
// what a fighter's numbers are worth: the harm they do a turn against an ordinary foe and against a well armoured one, how
// long they last, their life, and their harmful battle spells. Besides that, spells that help friends (healing) or
// hinder foes count as help: worth what they say beside fighters who use the time they win, and little alone.
const through=(d,armour)=>{let l=[1],n=Math.min(6,d.count),z=d.sides||6;for(let k=0;k<n;k++){const o=Array(l.length+z-1).fill(0);l.forEach((p,i)=>{for(let f=0;f<z;f++)o[i+f]+=p/z;});l=o;}return l.reduce((a,p,i)=>a+p*Math.max(0,i+n+d.plus-armour),0);};
function parts(f){const d=f.damage||{count:1,sides:6,plus:0},clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hit=v=>clamp(v/20,.05,.95)*.62;
  const melee=a=>{let v=through(d,a);for(let k=1;k<(f.attacks||1);k++)v+=through(f.damage2||d,a);return hit(f.attack)*v;},shot=a=>f.missile?hit(f.missile.value)*through(f.missile.damage,a):0,far=shot(2)>melee(2)*.8?1:0,harm=a=>Math.max(.1,far?shot(a):melee(a));
  const taken=.55*(1-.8*clamp(f.parry/20,.05,.95))*Math.max(.6,7.5-(f.armour||0)),last=Math.max(1,(f.lifeMax||f.life||1)-5)/taken;
  return {harm:harm(2),hard:harm(5),last,far,level:Math.min(20,f.level||1),attack:f.attack,parry:f.parry,armour:f.armour||0,life:f.lifeMax||f.life||1,damage:d.plus+d.count*3.5,magic:f.magic||{}};}
// the weights were found for ordinary numbers: anything beyond those counts as the last ordinary one
const LOGS=['harm','hard','last','life'],PLAINLY=['far','level','attack','parry','armour','damage'],HARMFUL=[52,53];
const spellSum=(p,w,harmful)=>{let v=0;for(const k in p.magic)if(HARMFUL.includes(+k)===harmful)v+=(w.spells[k]||0)*p.magic[k];return v*Math.pow(Math.max(5,p.life)/30,w.spell_life||0);};   // who lives longer casts more
const ofParts=(p,w)=>{const L=w.limits||{},at=k=>L[k]?Math.max(L[k][0],Math.min(L[k][1],p[k])):p[k];let v=w.base;
  for(const k of LOGS)v+=(w[k]||0)*Math.log(Math.max(.05,p[k]));for(const k of PLAINLY)v+=(w[k]||0)*at(k);return Math.exp(v)+spellSum(p,w,true);};
// a member of a side: v what they are worth by themselves, help: what their help is worth, back: fights from behind others
const behind=p=>!!(p.far||Object.keys(p.magic).length),creatureBehind=def=>!!(def&&(def.missile||def.spell_list!=null));
const heroMember=(f,w)=>{const p=parts(f);return {v:ofParts(p,w),help:spellSum(p,w,false),back:behind(p)};};
const creatureMember=(def,points)=>({v:points/SCALE,help:0,back:creatureBehind(def)});
// one by themselves in a list: with their help as far as an ordinary party (COMPANY, in Orcs) would find a use for it
const COMPANY=15,worth=(f,w)=>standing(heroMember(f,w),w),standing=(m,w)=>m.v+(m.help||0)*useful(COMPANY,m.help,w);
// A side is worth more than its fighters one by one when some hold the front while others shoot or cast from behind them:
// that grows with whichever of the two halves is the smaller. Help counts for less the more of the side it is.
const whole=(front,back,help,w)=>{const own=front+back;return own?own+w.team*front*back/own+help*own/(own+(w.lone_help||1)*help):0;};
const useful=(own,help,w)=>own&&help?own/(own+(w.lone_help||1)*help):0;                 // how much of the help finds a use
// In whole points: what each one is worth in this army (help shared out as far as it is of use), the sum, the teamwork
// bonus, and all of it.
function armyPoints(members,w){let front=0,back=0,help=0;for(const m of members){if(m.back)back+=m.v;else front+=m.v;help+=m.help||0;}const use=useful(front+back,help,w);
  const each=members.map(m=>Math.max(1,Math.round(SCALE*(m.v+use*(m.help||0))))),sum=total(each),bonus=front&&back?Math.round(SCALE*w.team*front*back/(front+back)):0;return {each,sum,bonus,all:sum+bonus};}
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
// An army worth about so many points out of those who can be had. cands: [{v, help, back, once: only one of them, ...}];
// a few kinds at most, no more than MOST in all. Returns {list, all} (all: the army's points), or null.
function muster(cands,target,w,rng){let best=null;const alone=c=>SCALE*standing(c,w),near=cands.filter(c=>c.v>0&&alone(c)<=target*1.04&&(c.once||alone(c)*MOST>=target*.7));if(!cands.length)return null;
  for(let t=0;t<160;t++){const from=near.length?near:cands,kinds=1+Math.floor(rng()*4),pick=[],list=[];const S={f:0,b:0,h:0},all=c=>SCALE*whole(S.f+(c.back?0:c.v),S.b+(c.back?c.v:0),S.h+(c.help||0),w),take=c=>{list.push(c);if(c.back)S.b+=c.v;else S.f+=c.v;S.h+=c.help||0;};
    for(let k=0;k<kinds;k++)pick.push(from[Math.floor(rng()*from.length)]);if(from.some(c=>c.once))for(let k=0;k<6;k++)pick.push(from[Math.floor(rng()*from.length)]);
    while(list.length<MOST){const fit=pick.filter(c=>!(c.once&&list.includes(c))&&all(c)<=target*1.02);if(!fit.length)break;take(fit[Math.floor(rng()*fit.length)]);}
    if(!list.length)take(cands.slice().sort((a,b)=>Math.abs(alone(a)-target)-Math.abs(alone(b)-target))[0]);
    const sum=SCALE*whole(S.f,S.b,S.h,w),off=Math.abs(sum-target)/target;if(!best||off<best.off)best={off,list,all:sum};if(off<.015&&t>6)break;}
  return best;}

// ---- fights
// An army is a list of creatures' numbers and heroes as fighters (roa2combat.js, heroFighter, with their items and figure).
// X: what the battle needs: {fight, monsters, fields, rules, options for startBattle}.
const fresh=f=>({...f,damage:{...f.damage},missile:f.missile?{...f.missile}:f.missile,attributes:f.attributes&&{...f.attributes},spells:f.spells&&f.spells.slice()});
const staysBack=(X,x)=>typeof x==='number'?creatureBehind(X.monsters[x-1]):behind(parts(x));
// places both armies on the ground of one of the game's fights: {fight, team}, or null when there is no room
function deploy(X,ours,theirs,base,rng){const f=setUp(base,X.fields[base.scenario],ours.map(x=>staysBack(X,x)),theirs.map(x=>({...(typeof x==='number'?{monster:x}:{hero:fresh(x)}),behind:staysBack(X,x)})));
  return f&&{fight:f,team:ours.map(x=>typeof x==='number'?recruit(X.fight,X.monsters[x-1],X.rules,rng):{...fresh(x),side:'party'})};}
// one fight with the computer playing both sides: 1 our side wins, 0 it does not (beaten, or the last of it ran away),
// .5 nobody within the rounds allowed
// (weapons wear and break in a fight: a trial must not touch the heroes' own things)
const things=l=>l.map(x=>typeof x==='number'||!x.items?x:{...x,items:x.items.map(i=>({...i}))});
function trial(X,ours,theirs,base,rng){ours=things(ours);theirs=things(theirs);const d=deploy(X,ours,theirs,base,rng);if(!d)return null;
  const b=S().startBattle(d.fight,X.fields[base.scenario],d.team,X.monsters,{...X.options,fight:X.fight,rules:X.rules,rng});for(let n=0;!b.over&&n<400;n++)S().endTurn(b,true);
  return b.over==='party'?1:b.over==='monsters'||b.over==='fled'?0:.5;}
// the measured chance: the score's own word counts as much as this many fights, so the number does not jump about at first
const SAID=12,measured=(won,n,said)=>(won+SAID*said)/(n+SAID);
const api={MOST,SCALE,KIND,CASTS,HEALS,setUp,grounds,recruit,parts,ofParts,worth,HARMFUL,behind,creatureBehind,heroMember,creatureMember,standing,armyPoints,magicOf,typical,heroPoints,total,chance,muster,deploy,trial,measured};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.ROA2INSTANT=api;
})(typeof window!=='undefined'?window:globalThis);
