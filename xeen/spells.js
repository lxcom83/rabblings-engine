/* What Xeen's spells do to the party (the ones that harm monsters take their numbers from rulesets/xeen/spells.yaml). Each was read by us from its own
   routine in the player's CD program (WORLD/XEEN.DAT, segment 2964, reached through the table at 2b95:22b5). Our own code.
   o: {level, rnd(a,b), stat} for the caster */
(function(root){
'use strict';
const HL=()=>root.XeenHealth||(typeof require!=='undefined'&&require('./health.js'));
/* spells cast on one hero. Each gives back what is said, or '' when it did nothing (the points are spent all the same) */
const gain=(m,n,max)=>{if(HL().gone(m))return false;if(m.hp<=max)m.hp=Math.min(max,m.hp+n);if(m.hp>0&&m.cond)delete m.cond.unconscious;return true;};
const healing=f=>(m,max,o)=>{const n=f(o);return gain(m,n,max)?m.name+' is healed by '+n+'.':'';};
const curing=c=>(m,max)=>{const had=m.cond&&m.cond[c];gain(m,0,max);if(m.cond)delete m.cond[c];return had?m.name+' is no longer '+HL().WORDS[c]+'.':'';};
const easing=c=>(m,max)=>{const v=Number((m.cond||{})[c]||0);if(v)m.cond[c]=v<4?1:v-3;return v?m.name+' feels a little better.':'';};
const weaker=m=>{const e=m.stats[3];if(e)e.value=Math.max(1,(e.value|0)-1);};
const ON_ONE={'First Aid':healing(()=>6),'Cure Wounds':healing(()=>15),"Nature's Cure":healing(()=>25),'Power Cure':healing(o=>o.rnd(2,12)*o.level),
 'Revitalize':curing('weak'),'Cure Poison':curing('poisoned'),'Cure Disease':curing('diseased'),'Cure Paralysis':curing('paralysed'),'Stone to Flesh':curing('stone'),
 'Suppress Poison':easing('poisoned'),'Suppress Disease':easing('diseased'),
 'Raise Dead':(m,max)=>{if(!m.cond||!m.cond.dead)return '';delete m.cond.dead;delete m.cond.unconscious;m.hp=0;gain(m,1,max);weaker(m);return m.name+' lives again.';},
 'Resurrect':(m,max)=>{if(!m.cond||!m.cond.eradicated)return '';delete m.cond.eradicated;gain(m,0,max);weaker(m);m.ageAdd=Math.min(250,(m.ageAdd|0)+5);return m.name+' is whole again.';}};
/* spells on everyone. P: the party's own record (buffs, light, eye, food) */
const set=(P,k,v)=>{P.buffs=P.buffs||{};P.buffs[k]=v;};
const ON_ALL={
 'Awaken':(P,ms)=>{for(const m of ms)if(m.cond){delete m.cond.asleep;if(m.hp>0)delete m.cond.unconscious;}},
 'Bless':(P,ms,o)=>set(P,'bless',o.level),'Heroism':(P,ms,o)=>set(P,'hero',o.level),'Holy Bonus':(P,ms,o)=>set(P,'holy',o.level),'Power Shield':(P,ms,o)=>set(P,'shield',o.level),
 'Light':P=>{P.light=(Number(P.light)||0)+1;},'Levitate':P=>set(P,'levitate',1),'Walk on Water':P=>set(P,'water',1),'Clairvoyance':P=>{P.eye=1;},'Wizard Eye':P=>{P.wizardEye=1;P.corner=false;},
 'Create Food':(P,ms)=>{P.food=(P.food|0)+ms.length;},
 'Day of Protection':(P,ms,o)=>{for(const k of ['hero','holy','bless','water','fire','electricity','cold','poison'])set(P,k,o.level);P.light=o.level;},
 'Day of Sorcery':(P,ms,o)=>{set(P,'shield',o.level);set(P,'levitate',o.level);P.eye=o.level;P.wizardEye=o.level;P.corner=false;P.light=o.level;},   /* (game) 2964:215a; the two that open the map in the corner put the party's own away (0bdf) */
 'Divine Intervention':(P,ms,o,caster)=>{caster.ageAdd=Math.min(250,(caster.ageAdd|0)+5);for(const m of ms){const e=(m.cond||{}).eradicated;m.cond=e?{eradicated:e}:{};if(!e)m.hp=o.max(m);}}};
/* (game) 2964:1d7e: Moon Ray strikes everyone in sight and heals every hero as well, 1 to 30 each */
const ALSO={'Moon Ray':(ms,o)=>{for(const m of ms)gain(m,o.rnd(1,30),m.maxHp);}};
const element=(P,k,level)=>set(P,k,Math.min(200,2*level+5));
const XeenSpells={ON_ONE,ON_ALL,ALSO,element};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSpells;else root.XeenSpells=XeenSpells;
})(typeof self!=='undefined'?self:this);
