/* Star Trail: casting outside a battle. What each spell does here was read from its routine in STAR.EXE (stubs 302 and 127 to
   130; FORMATS.md, "Spells"); every line shown is the game's own (SPELLS.LTX of the player's copy, by number). Many spells
   only say that there is no use for them here: that is the original, not something missing.
   Works on plain heroes, with the page's own ways to ask and say handed in, so it can be tested in node. */
(function(root){
'use strict';
// say: the game's line. free: it costs nothing when it says so. who: 'caster' or 'friend' is named in the line.
const OUT={
  1:{say:259,who:'friend',free:true},5:{say:5,who:'friend',free:true},13:{does:'theft'},14:{say:186,free:true},19:{say:187,free:true},20:{say:239,free:true},
  25:{does:'paces',ask:188,say:209,each:5,upto:'level'},26:{does:'paces',ask:189,say:210,each:2,upto:'half'},
  28:{say:268,free:true},29:{say:190,free:true},30:{say:191,who:'caster'},32:{does:'ice'},33:{does:'heal',each:1,least:7},34:{does:'heal',each:2,least:0,other:true},
  35:{does:'antidote',who:'friend'},36:{say:51,who:'friend',rest:true},37:{say:235,free:true},38:{say:24,who:'caster'},44:{say:193,free:true},47:{does:'shape',say:194,again:215},
  58:{say:195,free:true},59:{say:196,free:true},60:{does:'shape',say:197,again:267},
  63:{does:'attribute',attribute:'charisma'},64:{say:102,who:'caster'},65:{does:'attribute',attribute:'dexterity'},66:{does:'attribute',attribute:'agility'},67:{does:'attribute',attribute:'intuition'},
  68:{does:'attribute',attribute:'strength'},69:{does:'attribute',attribute:'wisdom'},70:{does:'attribute',attribute:'courage'},
  71:{say:198,free:true},77:{say:201,who:'caster'},79:{say:270,free:true},80:{say:109},81:{say:203,free:true},82:{say:110},83:{say:204,free:true},85:{say:205,free:true}};
for(const [k,does] of Object.entries({2:'destroy',31:'teleport',39:'analyze',42:'odem',43:'uncover',74:'water',75:'invisible',76:'cleanse',78:'burn',84:'silent'}))OUT[k]={does};
// Analyze: [item, how well the test has to go, the line that tells what it is]
const ANALYZE=[[162,2,54],[165,3,56],[171,4,57],[245,4,57],[172,3,58],[173,6,59],[174,0,60],[175,6,61],[178,0,62],[215,3,63],[216,3,64],[217,4,65],[158,4,66],[159,4,67],[160,4,68],[161,6,69],[163,2,70],[188,0,71],[198,15,72],[183,7,73],[199,5,74],[197,5,75],
  [223,15,76],[220,5,77],[218,6,78],[70,2,79],[264,2,31],[265,4,32],[280,0,33],[286,7,146],[321,8,147],[323,3,148],[324,3,149],[182,5,152],[185,0,153],[184,0,154],[322,0,155],[256,2,156],[255,2,157],[196,10,158],[311,10,159],[313,10,159],[312,10,159],[251,5,175],[298,5,176],
  [327,5,227],[336,5,228],[340,5,266]];
// things that stay: Destruction refuses them. Words that stand for several: the lines have an ending for those.
const KEEPS=[255,256],SEVERAL=[35,50,51,52,90,189,250,288,287,192,221,312],COUNTED=16,FIXED=64;
const TORCH=65,LIT_TORCH=22,LANTERN=25,LIT_LANTERN=249,OIL=41,FLASK=42,SPOILED=310,FRESH=309;
const ATTRIBUTE_HOURS=2,ADD=2;
const known=(h,spells,worst)=>spells.filter(s=>s.when<=0&&OUT[s.id]&&(h.spells||[])[s.id-1]>=worst);
const now=(h,a)=>{const v=h.attributes&&h.attributes[a];return v&&typeof v==='object'?v.now:v||0;};
// attributes raised by magic go back when their time is up (minutes on the game's clock)
function wearOff(party,clock){for(const h of party)if(h.raised&&h.raised.length){for(const r of h.raised.filter(r=>r.until<=clock)){const v=Object.prototype.hasOwnProperty.call(h.attributes,r.attribute)?h.attributes[r.attribute]:null;if(v&&typeof v==='object')v.now-=+r.add||0;}h.raised=h.raised.filter(r=>r.until>clock);if(!h.raised.length)delete h.raised;}}
// Destruction, Analyze, Odem Arcanum: the caster chooses something they carry
const def=(io,x)=>(io.items||[]).find(i=>i.id===x.item)||{},many=(d,x)=>(x.count||1)>1&&!!(d.type&COUNTED)||SEVERAL.includes(x.item);
const called=(d,x)=>many(d,x)?d.plural||d.name:d.name;
const things=async(h,io,t)=>{const L=(h.items||[]).filter(x=>x.item);return L.length?io.choose(t,L,x=>called(def(io,x),x)):null;};
// io: {say, number, pick, choose(title, things, name), line(n, ...names), other(n) (GLOBLTXT), items, clock(), test(hero, spell) (how well it went, 0: failed), rnd(n), dungeon, teleport(), uncover(reach), state}
async function cast(h,s,party,io,rules){const e=OUT[s.id],half=n=>n>=2?Math.floor(n/2):n;const pay=n=>{h.astral=Math.max(0,h.astral-n);};
  if(!e)return null;
  const cost=s.cost>0?s.cost:0;if(h.astral<Math.max(1,cost)){await io.say(io.line(140));return 'poor';}
  const fail=async n=>{pay(n);await io.say(io.line(141));return 'failed';};
  let t=h;if(e.who==='friend'||['heal','attribute','theft'].includes(e.does)){t=await io.pick(e.does==='heal'?'heal':'friend');if(!t)return null;
    if(t===h&&(e.other||e.does==='attribute'||e.does==='theft')){await io.say(e.does==='heal'?io.line(20,h.name,h.name):io.line(112));return null;}}
  // the cure for poison: no test, and it costs as much as the poisons are bad (STAR.EXE, overlay 128)
  if(e.does==='antidote'){const PO=typeof module!=='undefined'&&module.exports?require('./roa2poison.js'):root.ROA2POISON,all=Object.keys(t.poisons||{}).filter(k=>t.poisons[k].state==='on');
    if(!all.length){await io.say(io.line(21,t.name));return null;}const c=all.reduce((n,k)=>n+PO.POISONS[k].level,0);if(c>h.astral)return fail(half(c));pay(c);PO.cureAll(t);await io.say(io.line(22,t.name));return 'ok';}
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
  const rnd=io.rnd||(n=>1+Math.floor(Math.random()*n)),st=io.state||{},now0=io.clock();
  if(e.does==='destroy'){const x=await things(h,io,io.line(206));if(!x)return null;const d=def(io,x),of=called(d,x);if(d.type&FIXED||KEEPS.includes(x.item)){await io.say(io.line(261,'the '+of));return null;}
    h.items.splice(h.items.indexOf(x),1);pay(4+rnd(46));await io.say(io.line(260,'The '+of,many(d,x)?'ve':'s'));return 'ok';}
  if(e.does==='teleport'){if(!io.dungeon){await io.say(io.line(18));return null;}if(h.astral<20){await io.say(io.line(140));return 'poor';}
    if(io.dungeon===10||io.dungeon===16){pay(20);await io.say(io.line(271,h.name));return 'ok';}if(!await io.teleport())return null;pay(20);return 'ok';}
  if(e.does==='analyze'){const x=await things(h,io,io.other(240));if(!x)return null;const d=def(io,x),well=+io.test(h,s);if(!well){pay(half(cost));await io.say(io.line(53,h.name,io.line(55)));return 'failed';}
    pay(cost);const row=ANALYZE.find(a=>a[0]===x.item);let t=d.magic?io.line(150):io.line(52);if(row)t=(d.magic?io.line(150)+'@':'')+(well>=row[1]?io.line(row[2]):io.line(55));if(!row||well>=row[1])x.known=true;await io.say(io.line(53,h.name,t));return 'ok';}
  if(e.does==='odem'){const x=await things(h,io,io.other(240));if(!x)return null;if(!io.test(h,s))return fail(half(cost));pay(cost);const d=def(io,x),of=called(d,x);x.known=!!d.magic||x.known;
    await io.say(d.magic?x.item===185?io.line(151):io.line(81,'The '+of):io.line(many(d,x)?174:82,'the '+of));return 'ok';}
  if(e.does==='water'){const n=io.party||party.length,per=7*n;if(h.astral<Math.floor(per/2)){await io.say(io.line(140));return 'poor';}const most=Math.floor(h.astral*10/per);
    let m=await io.number(io.line(221,most),most,most)||0;if(m<1)return null;m=Math.max(5,Math.min(most,m));const c=Math.floor(Math.floor(m/5)*per/2);if(!io.test(h,s))return fail(half(c));pay(c);st.water_until=now0+m;await io.say(io.line(222,m));return 'ok';}
  if(e.does==='invisible'){t=await io.pick('friend');if(!t)return null;if((t.invisible_until||0)>now0){await io.say(io.line(223,t.name));return null;}const most=Math.floor(h.astral/5);if(most<1){await io.say(io.line(140));return 'poor';}
    const m=Math.min(most,await io.number(io.line(105,t.name),most,most)||0);if(m<1)return null;if(!io.test(h,s))return fail(half(5*m));pay(5*m);t.invisible_until=now0+5*m;await io.say(io.line(106,t.name));return 'ok';}
  if(e.does==='cleanse'){const L=(h.items||[]).filter(x=>x.item===SPOILED);if(!L.length){pay(2);await io.say(io.line(224,h.name));return 'ok';}if(!io.test(h,s))return fail(half(cost));pay(cost);L.forEach(x=>x.item=FRESH);await io.say(io.line(200,h.name));return 'ok';}
  if(e.does==='burn'){const I=h.items||[],torch=I.find(x=>x.item===TORCH),lamp=I.find(x=>x.item===LANTERN);if(!torch&&!lamp){await io.say(io.line(121,h.name));return null;}
    let x=torch||lamp;if(torch&&lamp){x=await io.choose(io.line(107,h.name),[torch,lamp],y=>def(io,y).name);if(!x)return null;}const oil=I.find(y=>y.item===OIL);if(x===lamp&&!oil){await io.say(io.line(120,h.name));return null;}
    const c=rnd(20);if(!io.test(h,s))return fail(half(c));pay(c);const use=(y,to)=>{if((y.count||1)>1){y.count--;I.push({slot:y.slot,item:to,extra:0,count:1});return I[I.length-1];}y.item=to;return y;};
    if(x===torch){use(x,LIT_TORCH).burn=10;await io.say(io.line(108,h.name));}else{use(oil,FLASK);use(x,LIT_LANTERN).burn=100;await io.say(io.line(119,h.name));}return 'ok';}
  if(e.does==='silent'){if((st.silent_until||0)>now0){await io.say(io.line(226));return null;}if(h.astral<5){await io.say(io.line(140));return 'poor';}if(!io.test(h,s))return fail(2);pay(5);st.silent_until=now0+5;await io.say(io.line(111));return 'ok';}
  if(!io.test(h,s))return fail(half(cost));
  if(e.does==='uncover'){pay(cost);io.uncover(2);return 'ok';}
  if(e.does==='attribute'){const v=t.attributes[e.attribute],i=['courage','wisdom','charisma','dexterity','agility','intuition','strength'].indexOf(e.attribute);
    if((t.raised||[]).some(r=>r.attribute===e.attribute)){pay(cost);await io.say(t.name+': '+e.attribute+' has been raised by magic already.');return 'ok';}
    pay(cost);if(v&&typeof v==='object')v.now+=ADD;(t.raised||(t.raised=[])).push({attribute:e.attribute,add:ADD,until:io.clock()+ATTRIBUTE_HOURS*60});await io.say(t.name+': '+e.attribute+' +'+ADD);void i;return 'ok';}
  if(e.does==='shape'){const m=5*(h.level||1);if((h.shape_until||0)>io.clock()){await io.say(io.line(e.again,h.name));return null;}pay(cost);h.shape_until=io.clock()+m;await io.say(s.id===60?io.line(e.say,h.name,m):io.line(e.say,m,h.name));return 'ok';}
  if(e.rest)t.rested=true;if(!e.free)pay(cost);await io.say(e.who==='caster'?io.line(e.say,h.name,h.name):e.who==='friend'?io.line(e.say,t.name,t.name):io.line(e.say));return 'ok';}
const api={OUT,ANALYZE,known,cast,wearOff,now};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2MAGIC=api;
})(typeof window!=='undefined'?window:globalThis);
