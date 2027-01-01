/* Rabblings Engine: Red Baron 3D, how good the computer's pilots are. Our own code, written from the program's rules
   (redbaron/FORMATS.md, "Pilot skill"). Every figure is in rulesets/redbaron/skill.yaml, read by redbaron/rbrules.js;
   nothing here knows one.

     RabRBSkill.check(R)                     -> [problems]   R is skill.yaml as read
     RabRBSkill.level(R, id | number)        -> the level's number (0 the lowest), 'random' a throw among them, or null
     RabRBSkill.slider(R, setting)           -> the Enemy AI slider (0 to 1) for one of our page's settings
     RabRBSkill.bonus(R, slider)             -> what the Enemy AI setting adds to every computer pilot's skills
     RabRBSkill.generic(R, level, slider, rnd) -> {sight, strength, handling, courage, tactics, nerve}   a generic pilot
     RabRBSkill.ace(R, fileSkills, slider)   -> the same for an ace of PILOTS.DAT (his file's five figures)
     RabRBSkill.fight(R, skills, slider, rnd) -> {skill, skills, panic, persist}   what flight/fight.js's addPlane takes
     RabRBSkill.mean(R, skills)              -> our fight's one skill figure from the six */
(function(root){
'use strict';
const num=v=>typeof v==='number'&&isFinite(v),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function check(R){const bad=[],need=(ok,t)=>{if(!ok)bad.push(t);};
  need(R&&typeof R==='object','skill.yaml has nothing in it.');if(bad.length)return bad;
  need(Array.isArray(R.levels)&&R.levels.length&&R.levels.every(l=>l&&l.id&&num(l.level)),'levels needs entries with an id and a level number.');
  const G=R.generic||{};need(['floor_base','floor_step','floor_most','ceiling_base','ceiling_step'].every(k=>num(G[k])),'generic needs floor_base, floor_step, floor_most, ceiling_base and ceiling_step.');
  const E=R.enemy_ai||{};need(num(E.bonus_easy)&&num(E.bonus_hard),'enemy_ai needs bonus_easy and bonus_hard.');
  need(E.settings&&typeof E.settings==='object'&&Object.values(E.settings).every(num),'enemy_ai.settings needs a number for each setting.');
  need(R.aces&&num(R.aces.file_scale),'aces needs file_scale.');
  const ids=Array.isArray(R.skills)?R.skills.map(s=>s&&s.id):[];
  need(['sight','strength','handling','courage','tactics','nerve'].every(k=>ids.includes(k)),'skills needs sight, strength, handling, courage, tactics and nerve.');
  const F=R.fight||{},P=F.panic||{},Q=F.persist||{};
  need(Array.isArray(F.pull)&&F.pull.every(k=>ids.includes(k)),'fight.pull names skills that are not in the list.');
  need(['chance','under_fire','base','spread','fear_base','fear_slider','time'].every(k=>num(P[k])),'fight.panic needs chance, under_fire, base, spread, fear_base, fear_slider and time.');
  need(['after_seconds','range_base','range_tactics'].every(k=>num(Q[k])),'fight.persist needs after_seconds, range_base and range_tactics.');
  need(Array.isArray(F.ours_mean)&&F.ours_mean.length&&F.ours_mean.every(k=>ids.includes(k)),'fight.ours_mean names skills that are not in the list.');
  return bad;}
const levels=R=>R.levels.filter(l=>!l.retired).slice().sort((a,b)=>a.level-b.level);
function level(R,v,rnd){const L=levels(R);if(v==='random'){const r=(rnd||Math.random)();return L[Math.min(L.length-1,Math.floor(r*L.length))].level;}
  if(num(v))return clamp(Math.round(v),L[0].level,L[L.length-1].level);const f=L.find(l=>l.id===v);return f?f.level:null;}
function slider(R,setting){const s=R.enemy_ai.settings;return num(setting)?clamp(setting,0,1):num(s[setting])?s[setting]:(num(s.veteran)?s.veteran:.5);}
function bonus(R,s){const E=R.enemy_ai;return E.bonus_easy+clamp(s,0,1)*(E.bonus_hard-E.bonus_easy);}
const IDS=R=>R.skills.map(s=>s.id);
/* a generic pilot: each skill drawn evenly between the floor and the ceiling of his level (the program's own sum) */
function generic(R,lv,s,rnd){rnd=rnd||Math.random;const G=R.generic,b=bonus(R,s);
  const lo=Math.min(G.floor_most,G.floor_base+G.floor_step*lv+b),hi=Math.min(1,G.ceiling_base+G.ceiling_step*lv+b),out={};
  for(const k of IDS(R))out[k]=lo+rnd()*(hi-lo);return out;}
/* an ace: his file's figures, scaled, the Enemy AI bonus added, each held to 1; his nerve begins at his courage */
function ace(R,file,s){const b=bonus(R,s),out={};for(const d of R.skills){if(d.file==null)continue;const v=file&&num(file[d.file])?file[d.file]:0;out[d.id]=Math.min(1,v*R.aces.file_scale+b);}
  if(out.nerve==null)out.nerve=out.courage||0;return out;}
function mean(R,sk){const l=R.fight.ours_mean;return clamp(l.reduce((a,k)=>a+(sk[k]||0),0)/l.length,0,1);}
/* what the shared dogfight (flight/fight.js) takes: the game's own skills where its rules reach, our mean elsewhere */
function fight(R,sk,s,rnd){rnd=rnd||Math.random;const F=R.fight,P=F.panic,Q=F.persist,m=mean(R,sk),x=1-clamp(s,0,1);
  const pull=clamp(F.pull.reduce((a,k)=>a*(sk[k]||0),1),0,1),nerve=clamp(sk.nerve||0,0,1);
  return {skill:m,skills:{lead:m,see:m,fire:m,aim:m,pull},
    panic:{chance:under=>Math.pow(1-nerve,3)*P.chance*(under?P.under_fire:1),
      time:under=>{const fear=under?P.fear_base+P.fear_slider*x:0;return P.base+rnd()*(P.spread+fear)+P.time*x;}},
    persist:{after:Q.after_seconds,range:Q.range_base+Q.range_tactics*(sk.tactics||0)}};}
const api={check,level,slider,bonus,generic,ace,fight,mean};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBSkill=api;
})(typeof window!=='undefined'?window:globalThis);
