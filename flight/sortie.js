/* Rabblings Engine, shared by the flight games: a Rabblings mission (levels/mission.js) flown on a Rabblings level
   (levels/level.js) with the shared fight (flight/fight.js) and ground targets (flight/mission.js). Our own code.
   It gives the same mission object as the older games' missions, so flight/missionui.js shows its brief and debrief.

     RabFlySortie.start(ctx) -> M: {label, brief, step(dt), line(), over, done, result, finish(), end(), drop(), bombsFull, judged}
       ctx: {THREE, scene, fight, me (the player's entry in the fight), mission, level,
             spawn(unit, i, {pos, quat, speed}) -> an entry in the fight (the page makes the plane and its model),
             heightAt(x, z) (the world's ground), ui (flight/missionui.js), targets (optional: [{x, y, h, box, strength, place, name, hide, down}]
             ground objects that can be shot at, in map metres; down: destroyed before the start, a mission carrying damage on),
             onBlast(pos, from) (optional: each bomb as it goes off, for craters), damage() (optional: what is knocked down,
             kept in the result as result.damage)}
   The player's unit may carry bombs ("bombs": n in the mission): the Bomb button and B drop them.
   Orders, by what each unit is told (an open list: an order it does not know is left to the game):
     patrol {route, loop}   fly the route round and round;  attack {place}  to the place and circle it;
     intercept {sight}      fight whatever comes within sight (metres) on the way;  escort {unit}  keep station on that unit;
     fly {passive: true}    keep to the route and never seek a fight;  bust {units}  go for those balloons (still units)
     escort {unit, slot}    slot: the place kept on the leader, metres right, up and back (default 60, 40, 60)
   Foo fighters (flight/foo.js) may come in a WW2 sortie, as the mission's "foo" and the player's choice allow:
     ctx.foo (optional): {player: 'off' | 'on' | 'often', test: a setting that wins (?foo=always), seed, sky() the sky now};
     M.foo is them (or null), and the debrief has a line when any were seen (result.foo: [{count, secs}]).
   Damage by part (flight/damage.js): a plane put down with no engine left (e.down) counts as brought down; a player who
   gets home hurt has a debrief line saying what was hit, and result.plane {share 0..1, summary in words}.
   The mission is judged a few times a second (RabMission.judge): lost is the end at once; won is said on the HUD, and
   the flight goes on until the player lands where the mission asks, or presses End. */
(function(root){
'use strict';
const MI=()=>root.RabMission||require('../levels/mission.js'),FOO=()=>root.RabFoo||(typeof require!=='undefined'?(()=>{try{return require('./foo.js');}catch(e){return null;}})():null),LV=()=>root.RabLevel||require('../levels/level.js'),FM=()=>root.RabFlyMission||require('./mission.js');
const SLOTS=[{x:-40,y:-6,z:30},{x:40,y:-10,z:34},{x:-80,y:-14,z:64},{x:80,y:-18,z:68}];
function start(ctx){const T=ctx.THREE,fight=ctx.fight,me=ctx.me,Ms=ctx.mission,L=ctx.level,R=MI().resolve(Ms,L);
  const V=(x,y,z)=>new T.Vector3(x,y,z),W=p=>V(p.x,p.h,-p.y),Q=hd=>new T.Quaternion().setFromAxisAngle(V(0,1,0),-hd*Math.PI/180);   /* heading clockwise from north; nose is -z */
  const M={label:Ms.name||Ms.id,over:false,done:false,result:null,time:0,said:'',saidT:0,units:new Map(),judged:null,landedT:0};
  const ground=FM().create(T,ctx.scene,{heightAt:ctx.heightAt,fight,onBlast:ctx.onBlast});M.ground=ground;if(fight.setGround)fight.setGround(ground.hitGround);
  for(const t of ctx.targets||[]){const e=ground.addTarget({x:t.x,y:t.h,z:-t.y,heading:t.heading||0,box:t.box,strength:t.strength||2000,group:t.place||'',name:t.name||t.kind,onDie:t.hide});if(t.down){e.dead=true;e.hp=0;e.cold=true;}e.id=t.id;}
  /* the player */
  const pu=R.units.find(u=>u.id===R.player);
  if(pu){me.p.pos.copy(W(pu.at));me.p.quat.copy(Q(pu.at.heading));me.p.onGround=pu.at.onGround;
    if(pu.at.onGround){me.p.speed=0;me.p.throttle=0;if(me.p.vel)me.p.vel.set(0,0,0);me.p.pos.y=pu.at.h+(me.p.model?me.p.model.gear:1.5);}
    else{me.p.speed=Math.min(pu.at.speed||Math.max(90,(me.p.vstall||40)*2),(me.p.vmax||1e9)*.9);if(me.p.vel)me.p.vel.copy(V(0,0,-1).applyQuaternion(me.p.quat).multiplyScalar(me.p.speed));}
    M.units.set(pu.id,[me]);me.unit=pu.id;}
  /* everyone else, from their orders */
  for(const u of R.units){if(u.id===R.player)continue;const out=[];M.units.set(u.id,out);
    const route=u.route.map(W);let opt={side:u.side,skill:u.skill==null?.45:u.skill,route:route.length?route:null,sight:3000};
    for(const o of u.orders){if(o.do==='patrol'){opt.loop=o.loop!==false;}
      else if(o.do==='attack'&&o.place){const p=LV().find(L,o.place);if(p){/* to the place, then round it */const h=(route.length?route[route.length-1].y:W(u.at).y),c=[[-1,0],[0,1],[1,0],[0,-1]].map(d=>V(p.x+d[0]*1200,h,-(p.y+d[1]*1200)));opt.route=(opt.route||[]).concat(c);}}
      else if(o.do==='intercept'){opt.sight=o.sight||5000;}
      else if(o.do==='fly'&&o.passive){opt.passive=true;}
      else if(o.do==='escort'&&o.unit){opt.escort=o.unit;}
      else if(o.do==='bust'&&o.units){opt.bust=new Set([].concat(o.units));}}   /* go for these balloons (fight.js leaves balloons alone otherwise) */
    for(let i=0;i<u.count;i++){const s=SLOTS[(i-1+SLOTS.length)%SLOTS.length],q=Q(u.at.heading),pos=W(u.at);if(i)pos.add(V(s.x,s.y,s.z).applyQuaternion(q));
      const e=ctx.spawn(u,i,{pos,quat:q,speed:u.at.speed});if(!e)continue;Object.assign(e,{unit:u.id,side:u.side,skill:opt.skill,sight:opt.sight,passive:!!opt.passive,loop:!!opt.loop,bust:opt.bust||null});
      if(opt.route)e.route=opt.route.map(v=>i?v.clone().add(V(s.x,0,s.z).applyQuaternion(q)):v.clone());
      if(i&&!opt.passive){e.lead=out[0];e.slot=s;}out.push(e);}}
  for(const u of R.units)for(const o of u.orders)if(o.do==='escort'&&o.unit){const lead=(M.units.get(o.unit)||[])[0];for(const e of M.units.get(u.id)||[])if(lead&&!e.lead){e.lead=lead;e.slot=e.slot||o.slot||{x:60,y:40,z:60};}}
  /* the facts the mission is judged by */
  const of=id=>id==='player'?[me]:M.units.get(id)||[];
  const F={level:L,get time(){return M.time;},dead:id=>of(id).filter(e=>e.dead||e.down).length,   /* down: an AI plane with no engine left, gliding out of the fight (damage by part) */
    count:id=>of(id).length,
    near:(id,at)=>of(id).some(e=>!e.dead&&Math.hypot(e.p.pos.x-at.x,-e.p.pos.z-at.y)<at.r),
    landed:(id,pl)=>{const p=LV().find(L,pl);return !!p&&of(id).some(e=>!e.dead&&e.p.onGround&&!e.p.crashed&&e.p.speed<12&&Math.hypot(e.p.pos.x-p.x,-e.p.pos.z-p.y)<(p.r||1500));},
    share:pl=>ground.groupState(pl).share,
    sideDown:s=>{let d=0,n=0;for(const q of fight.planes)if(q.side===s){n++;if(q.dead||q.down)d++;}return [d,n];}};
  M.facts=F;
  /* foo fighters: rolled for this sortie, seeded; never in the fight, never on the HUD */
  {const FO=FOO(),fo=ctx.foo||{};M.foo=null;if(FO){const seed=fo.seed==null?(Ms.id||'sortie')+'-'+Math.floor(Math.random()*1e9):fo.seed;
    const plan=FO.plan({era:Ms.era||'ww2',weather:Ms.weather,hour:R.hour,night:!!fo.night,setting:FO.setting(Ms.foo,fo.player||'on',fo.test),seed});
    if(plan.encounters.length||fo.test)M.foo=FO.create(T,ctx.scene,{plan,seed,heightAt:ctx.heightAt,sky:fo.sky});}}
  const objs=Ms.objectives;
  M.brief=[(Ms.about||'')].concat(Ms.brief).concat(objs.length?['Objectives: '+objs.map(o=>(o.text||o.kind)+(o.optional?' (if you like)':'')).join('; ')+'.']:[]).filter(Boolean);
  const say=s=>{if(s){M.said=s;M.saidT=6;}};let tick=0,was={};
  M.step=dt=>{if(M.over)return;M.time+=dt;ground.step(dt);if(M.foo)M.foo.step(dt,me.p);if(M.saidT>0)M.saidT-=dt;tick-=dt;if(tick>0)return;tick=.25;
    const J=MI().judge(Ms,F,M.judged&&M.judged.state);M.judged=J;
    for(const o of objs)if(J.state[o.id]==='done'&&was[o.id]!=='done'&&o.text)say('Done: '+o.text+'.');was=J.state;
    if(J.lost){M.why=J.why;finish();return;}
    if(J.won&&!M.done){M.done=true;M.wonAt=M.time;say((Ms.debrief.won||['Mission won.'])[0]);}
    /* landed where an objective asks and stopped there for a moment: the flight is over */
    const landObj=objs.find(o=>o.kind==='land'&&J.state[o.id]==='done');M.landedT=landObj&&me.p.speed<3?M.landedT+.25:0;if(M.landedT>2)finish();
    if(me.p.crashed||me.dead)finish();};
  /* the next thing to do, and where it is */
  const where=(x,z)=>FM().km(Math.hypot(x-me.p.pos.x,z-me.p.pos.z))+' '+FM().turnWords(FM().bearing(me,x,z));
  M.line=()=>{if(M.over)return M.label+': '+(M.result?M.result.short:'over');let s=M.label+': ';const J=M.judged||{state:{}};
    const next=objs.find(o=>J.state[o.id]===''&&o.kind!=='defend'&&!(o.after&&[].concat(o.after).some(a=>J.state[a]!=='done')));
    if(next){s+=next.text||next.kind;if(next.kind==='destroy'){const foes=[].concat(next.units||[]).flatMap(of).filter(e=>!e.dead&&!e.down);let n=null,nd=1e18;for(const e of foes){const d=e.p.pos.distanceTo(me.p.pos);if(d<nd){nd=d;n=e;}}
        if(n)s+=': '+foes.length+' left, nearest '+where(n.p.pos.x,n.p.pos.z);}
      else{const p=LV().find(L,next.place||next.point)||(next.x!=null?{x:next.x,y:next.y}:null);if(p)s+=': '+where(p.x,-p.y);}}
    else if(M.done)s+='won. End when you like.';else s+='fly where you like. End when you are done.';
    if(M.saidT>0&&M.said)s+='\n'+M.said;return s;};
  function finish(){if(M.over)return;M.over=true;const J=MI().judge(Ms,F,M.judged&&M.judged.state),dead=me.dead||me.p.crashed,won=(M.done||J.won)&&!dead;
    const D=Ms.debrief,lines=[].concat(won?D.won||['Mission won.']:J.lost||dead?D.lost||['Mission lost.']:D.ended||['Mission over.']);
    if(J.lost&&M.why&&M.why!=='lost'&&M.why!=='time')lines.push(M.why);else if(dead)lines.push(me.p.crashed?'You crashed.':'You were shot down.');
    const n=[['Kills',fight.kills],['Hits',me.hits||0],['Time',Math.floor(M.time/60)+' min '+Math.round(M.time%60)+' s']];
    for(const o of objs)n.push([o.text||o.kind,J.state[o.id]==='done'?'done':J.state[o.id]==='failed'?'failed':o.kind==='defend'&&won?'done':'not done']);
    /* damage by part: the player's plane brought home hurt, in a line, and kept in the result (result.plane: {share, summary}) */
    const Dm=me.dmg;if(Dm&&!dead&&Dm.share>0)lines.push('You got home damaged. '+Dm.summary()+'.');
    const fl=M.foo&&M.foo.line();if(fl)lines.push(fl);
    M.result={success:won,short:won?'won':J.lost||dead?'lost':'over',lines,numbers:n,time:M.time};if(M.foo)M.result.foo=M.foo.report();if(ctx.damage)M.result.damage=ctx.damage();if(Dm)M.result.plane={share:Dm.share,summary:Dm.summary()};M.result.carry=Ms.damage==='carry';if(ctx.ui&&ctx.ui.debrief)ctx.ui.debrief(M);}
  M.finish=finish;M.end=()=>{ground.clear();if(M.foo){M.foo.dispose();M.foo=null;}if(fight.setGround)fight.setGround(null);};M.drop=()=>ground.drop(me);M.bombsFull=pu&&pu.bombs>0?pu.bombs:0;if(M.bombsFull)ground.setBombs(me,M.bombsFull);
  return M;}
const api={start};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlySortie=api;
})(typeof window!=='undefined'?window:globalThis);
