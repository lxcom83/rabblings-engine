/* Star Trail: casting outside a battle. What each spell does here was read from its routine in STAR.EXE (stubs 302 and 127 to
   130; FORMATS.md, "Spells"); every line shown is the game's own (SPELLS.LTX of the player's copy, by number). Many spells
   only say that there is no use for them here: that is the original, not something missing. What is still missing says so.
   Works on plain heroes, with the page's own ways to ask and say handed in, so it can be tested in node. */
(function(root){
'use strict';
// say: the game's line. free: it costs nothing when it says so. who: 'caster' or 'friend' is named in the line.
const OUT={
  1:{say:259,who:'friend',free:true},5:{say:5,who:'friend',free:true},13:{does:'theft'},14:{say:186,free:true},19:{say:187,free:true},20:{say:239,free:true},
  25:{does:'paces',ask:188,say:209,each:5,upto:'level'},26:{does:'paces',ask:189,say:210,each:2,upto:'half'},
  28:{say:268,free:true},29:{say:190,free:true},30:{say:191,who:'caster'},32:{does:'ice'},33:{does:'heal',each:1,least:7},34:{does:'heal',each:2,least:0,other:true},
  35:{say:21,who:'friend',free:true},36:{say:51,who:'friend',rest:true},37:{say:235,free:true},38:{say:24,who:'caster'},44:{say:193,free:true},47:{does:'shape',say:194,again:215},
  58:{say:195,free:true},59:{say:196,free:true},60:{does:'shape',say:197,again:267},
  63:{does:'attribute',attribute:'charisma'},64:{say:102,who:'caster'},65:{does:'attribute',attribute:'dexterity'},66:{does:'attribute',attribute:'agility'},67:{does:'attribute',attribute:'intuition'},
  68:{does:'attribute',attribute:'strength'},69:{does:'attribute',attribute:'wisdom'},70:{does:'attribute',attribute:'courage'},
  71:{say:198,free:true},77:{say:201,who:'caster'},79:{say:270,free:true},80:{say:109},81:{say:203,free:true},82:{say:110},83:{say:204,free:true},85:{say:205,free:true}};
const MISSING={2:'Destruction',31:'Transversalis',39:'Analyze',42:'Odem Arcanum',43:'Penetrating',74:"Ocean's Floor",75:'Visibili',76:'Abvenenum',78:'Burn!',84:'Silentium'};
const ATTRIBUTE_HOURS=2,ADD=2;
const known=(h,spells,worst)=>spells.filter(s=>s.when<=0&&(OUT[s.id]||MISSING[s.id])&&(h.spells||[])[s.id-1]>=worst);
const now=(h,a)=>{const v=h.attributes&&h.attributes[a];return v&&typeof v==='object'?v.now:v||0;};
// attributes raised by magic go back when their time is up (minutes on the game's clock)
function wearOff(party,clock){for(const h of party)if(h.raised&&h.raised.length){for(const r of h.raised.filter(r=>r.until<=clock)){const v=h.attributes[r.attribute];if(v&&typeof v==='object')v.now-=r.add;}h.raised=h.raised.filter(r=>r.until>clock);if(!h.raised.length)delete h.raised;}}
// io: {say, number, pick, line(n, ...names), clock(), test(hero, spell), rnd(n)}
async function cast(h,s,party,io,rules){const e=OUT[s.id],half=n=>n>=2?Math.floor(n/2):n;const pay=n=>{h.astral=Math.max(0,h.astral-n);};
  if(!e){await io.say((MISSING[s.id]||s.name)+' does not work in the engine yet.');return 'missing';}
  const cost=s.cost>0?s.cost:0;if(h.astral<Math.max(1,cost)){await io.say(io.line(140));return 'poor';}
  const fail=async n=>{pay(n);await io.say(io.line(141));return 'failed';};
  let t=h;if(e.who==='friend'||['heal','attribute','theft'].includes(e.does)){t=await io.pick(e.does==='heal'?'heal':'friend');if(!t)return null;
    if(t===h&&(e.other||e.does==='attribute'||e.does==='theft')){await io.say(e.does==='heal'?io.line(20,h.name,h.name):io.line(112));return null;}}
  if(e.does==='heal'){const lost=t.lifeMax-t.life;if(lost<=0){await io.say(io.line(180,t.name));return null;}
    const most=Math.min(lost,Math.floor(h.astral/e.each));if(most<1){await io.say(io.line(140));return 'poor';}
    const n=Math.min(most,await io.number(io.line(19,h.name,t.name),most,most)||0);if(n<1)return null;const c=Math.min(h.astral,Math.max(e.least,n*e.each));
    if(!io.test(h,s))return fail(half(c));pay(c);t.life+=n;await io.say(io.line(181,t.name));return 'ok';}
  if(e.does==='theft'){if((t.astral||0)<7){await io.say(io.line(289,t.name));return null;}if(h.astral>=h.astralMax){await io.say(io.line(291,h.name));return null;}
    const most=Math.min(t.astral,h.astralMax-h.astral),n=Math.min(most,await io.number(io.line(185,h.name,t.name,Math.min(7,most),most),most,most)||0);if(n<1)return null;
    if(!io.test(h,s))return fail(half(cost));pay(cost);t.astral-=n;h.astral=Math.min(h.astralMax,h.astral+n);await io.say(io.line(290,h.name,n,t.name));return 'ok';}
  if(e.does==='paces'){const most=e.upto==='level'?Math.min(h.level||1,Math.floor(h.astral/e.each)):Math.floor(h.astral/2);if(most<1){await io.say(io.line(140));return 'poor';}
    const n=Math.min(most,await io.number(e.upto==='level'?io.line(e.ask,h.name,most*2):io.line(e.ask,h.name,most),most,most)||0);if(n<1)return null;
    if(!io.test(h,s))return fail(half(n*e.each));pay(n*e.each);await io.say(e.upto==='level'?io.line(e.say,n*2,h.name):io.line(e.say,h.name,n));return 'ok';}
  if(e.does==='ice'){const most=Math.floor(h.astral/3)*5;if(most<5){await io.say(io.line(140));return 'poor';}const n=Math.min(most,await io.number(io.line(192,h.name,most),most,Math.min(30,most))||0);if(n<1)return null;const c=Math.floor(n/5)*3+5;
    if(!io.test(h,s))return fail(half(c));pay(c);h.ice_until=io.clock()+n;await io.say(io.line(213,h.name,n));return 'ok';}
  if(!io.test(h,s))return fail(half(cost));
  if(e.does==='attribute'){const v=t.attributes[e.attribute],i=['courage','wisdom','charisma','dexterity','agility','intuition','strength'].indexOf(e.attribute);
    if((t.raised||[]).some(r=>r.attribute===e.attribute)){pay(cost);await io.say(t.name+': '+e.attribute+' has been raised by magic already.');return 'ok';}
    pay(cost);if(v&&typeof v==='object')v.now+=ADD;(t.raised||(t.raised=[])).push({attribute:e.attribute,add:ADD,until:io.clock()+ATTRIBUTE_HOURS*60});await io.say(t.name+': '+e.attribute+' +'+ADD);void i;return 'ok';}
  if(e.does==='shape'){const m=5*(h.level||1);if((h.shape_until||0)>io.clock()){await io.say(io.line(e.again,h.name));return null;}pay(cost);h.shape_until=io.clock()+m;await io.say(s.id===60?io.line(e.say,h.name,m):io.line(e.say,m,h.name));return 'ok';}
  if(e.rest)t.rested=true;if(!e.free)pay(cost);await io.say(e.who==='caster'?io.line(e.say,h.name,h.name):e.who==='friend'?io.line(e.say,t.name,t.name):io.line(e.say));return 'ok';}
const api={OUT,MISSING,known,cast,wearOff,now};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2MAGIC=api;
})(typeof window!=='undefined'?window:globalThis);
