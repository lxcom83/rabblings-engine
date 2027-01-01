// Realms of Arkania 2 (Star Trail): story events as data. The game decides its events in program code, square by square;
// we write them as scripts instead (roa2/events/*.js), using the game's own texts by reference (file and line number, so
// no game text is stored here) and the clue book's event spots. Works in the browser and in node.
(function(root){
'use strict';
const T437=(typeof module!=='undefined'&&module.exports)?require('./roa2text.js'):root.ROA2TEXT;  // DOS letters (umlauts); plain bytes if absent
const tch=x=>T437?T437.ch(x):String.fromCharCode(x);

// A script is a list of steps. Text references are 'FILE.LTX#line'.
//  {say:ref, fill:[...]}          show a text; fill names what each %s is: 'name', 'he', 'him', 'his', 'self' (of the hero
//                                  in play), or 'party' (the hero with the most of something is picked with `pick`)
//  {ask:ref, options:[{text:ref, do:[steps]}, ...]}   a choice
//  {pick:'chooser'|'best:<skill>'|'random'}           sets the hero in play (the player picks with 'chooser')
//  {test:'<skill or attribute>', mod:n, pass:[...], fail:[...]}  The Dark Eye test by the hero in play
//  {hurt:'1d6'|n, who:'hero'|'all'}   {heal:n}   {give:'item name', count:n}   {take:'item name'}   {money:bits}
//  {chest:row}     open a chest from CHEST.DAT     {fight:'FIGHT.LST name'}     {xp:n}
//  {fight:{like:'FIGHT.LST name', monsters:[[monster id, count], ...]}}  a fight the program puts together itself: those
//                                  monsters (MONSTER.DAT numbers) on the battlefield and hero places of the named fight
//  {set:'flag'}    {if:'flag', do:[...], else:[...]}    {has:'item name', do:[...], else:[...]}    {end:true}
//  {pick:'worst:<test>'|'holder:<item name>'|'any'|'last'}   more ways to choose the hero in play ('last' = at the back)
//  {count:'name', by:n|'input'}  add to a number kept with the flags    {setCount:'name', to:n|dice:'1d5+2'}
//  {countItem:'item name'|'weapons', atLeast:n, per:'hero', count:'name', do, else}  how many the party's packs hold
//  {ifCount:'name', atLeast:n, do:[...], else:[...]}    {number:ref, max:n|'money/10'|'money/100', default:n}  the player types a number
//  {move:'M14'}  the party is put on that square (clue book name)      count's by may also be 'input*10'
//  {money:{var:'name'|'input', times:k}}   {spoil:n}  a pile of loot from SPOIL.DAT    {wait:minutes}
//  {move:'C18', map:'BINGE4'}  the party is put on a square of another level
//  {move:..., face:0..3|'random'}  also turns the party (0 north, 1 east, 2 south, 3 west)
//  {favour:'all'|god 1..14, by:n}  the gods' favour (kept as vars 'favour 1'..'favour 14'; the program keeps 14 counters)
//  {road:n}  the party leaves the level onto the travel map at road point n (ends the event)
//  {pick:'classes:A,B,C'}  the first hero of class A, else of B, ... else the first hero
//  an event at '*' runs on every square that has no event of its own
//  {diary:'FILE.LTX#n'}  the program writes that line into the party's diary (kept as flag 'diary FILE.LTX#n')
//  {talk:'LOW47.TLK'}  the program opens that conversation (ends the event; the page shows the talk)
//  {talk:'LOW48.TLK', partner:n}  a binary talk file (ctx.binaryTalk gives it) is played right here, state by state,
//      with the scripts' hooks (see runTalk); {next:n} in a hook picks the talk's next state ({next:255} ends the talk).
//      The program's own action routine (stub 177) is asked about every state, not only the ones the file marks, so a
//      hook runs wherever the script has one
//  {leaveBehind:'name'}  the hero in play leaves the party and is kept under that name (vars[name] counts them);
//      {rejoin:'name'} brings them back, {loseKept:'name'} loses them for good
//  {donate:'weapons'|'<item name>', count:'var'}  the party hands over its pack's weapons (their price in bits goes
//      to vars[var]) or all of that item (the count goes to vars[var])
//  {confiscate:n}  each hero loses the first pack item, and each other one unless d100 <= n
//  {guards:k, days}  the town guard chases the party (k 0: d10 <= 2 gets away; 1 and 3: away; 2: caught);
//      caught means jail and the event ends
//  {ending:'won'}  the story is over: the page plays the closing films     {fillSkins:true}  the water skins are filled and
//      everyone drinks
//  {joins:n} the n-th person who can join (the *.NPC files in STAR.DAT order, from 1) joins (ctx.npc(n) gives a copy);
//      {npcLeaves:n} they leave; {ifNpc:n, do, else} they are in the party and standing
//  {ifNight:true, do, else}  night in town (ctx.night(); a page with no clock counts it as night)
//  {sicken:k, chance:n, who:'hero'|'all'}  the hero catches the k-th illness (1 to 7) on a d100 of n or less; the
//      sign of it is CMASK.LTX 10+k
//  {trader:{price_change, price_change2, sells:'general'|'weapons'|'herbs', size:n}}  a trader lays out his wares
//      (yields {kind:'trader'} with that shop; the page lets the party buy and sell)
//  {jail:n|{days:n, to:'square'}}  the party is thrown in jail: the guards take about a fifth of every pack and the
//      days pass in the cell
//  {noise:'Stealth', mod:n, count:'var'}  every standing hero tests; each failure adds 1 to vars[var]
//  {swap:true}  the hero and the other hero change places (tests, damage and fills go to the other one)
//  {dismiss:true}  the hero leaves the party (left behind)
//  {cast:'Meekness', cost:n, pass:[...], fail:[...]}  the hero casts a spell (ctx.castSpell(hero, name) when given,
//                otherwise one in two); costs astral points only when it works
//  fills 'other', 'otherHe', 'otherHim', 'otherHis' name the other hero
//  {turn:2}  the party turns that many quarter turns clockwise
//  {ifFacing:n|[n,..], do:[...], else:[...]}  by the way the party faces
//  {cell:['J16', ...], model:n}  the program changes these squares to show level model n (a floor drops, a wall opens)
//  {riddle:ref, answerFrom:ref|[refs], tries:n, pass:[...], fail:[...]}  (an answerFrom 'STAR.EXE#ds:xxxx' is a whole answer)  the player types an answer; the right one is the first
//                                  word of the text answerFrom (so the answer is read from the player's copy, not stored)
//  {giveAway:ref, worth:n, good:[...], poor:[...]}  the hero in play hands over an item the player picks; good if the
//                                  item's price is above n
//  {pick:'class:Dwarf'|'notclass:Dwarf'|'second', as:'other'}  'as' keeps the pick as a second hero (fill 'other'); 'second'
//                                  is someone other than the hero in play       {say:[ref, ref]}  texts run together
//  {pick:'next:strength'}  the one with the most of that attribute other than the hero in play
//  {ifPicked:'hero'|'other', do, else}  whether a pick found someone     {hurtTo:n}  the hero in play is left with n life (if above)
//  {chance:n, do:[...], else:[...]}  1 in n     {ifParty:n, do:[...], else:[...]}  n or more heroes standing
//  {ifStat:'strength', who:['hero','other'], plus:'1d5-1', atLeast:n, do, else}  their attribute added up, plus dice
//  a test's mod may be {base:n, count:'name', countBy:k}: n plus k times that count
//  {ifClass:'Dwarf', do, else}  whether the hero in play is of that class   {takeAll:'item name'}  every one the party has
//  {repeat:[steps], until:'flag'}  run them again and again until the flag is set (it is cleared afterwards; at most 50 times)
//  {visit:'inn'|'temple'|'smith'}  the party goes into a village's inn, temple or smithy (the page plays it)
//  {sail:'place name'}  the party takes a boat to that place (the page ends the journey there)   {reach:'place name'}  the
//                                  same on foot (a secret way)   {turnBack:true}  the journey
//                                  ends and the party goes back where it came from
//  {ifMoney:bits|{var,times}, do, else}  the party has that much money between them
//  {ifAstral:n, do, else}  the hero in play has at least n astral points at most   {lower:'lifeMax'|'astralMax', by:n}  lost for good
//  {ifWearing:['item', ...], do, else}  the hero in play wears all of them   {heroHas:'item', do, else}  carries it
//  {attr:'charisma', by:n, who:'hero'|'all'}  change an attribute     a fill may also be 'text:FILE.LTX#n' (that line)
// An event: {at:['M12', ...], once:true|false, flag:'name', do:[steps]}. Squares are the clue book's (column letter,
// row number counted from the bottom); toCell turns them into map squares.
function toCell(spot,h){const m=/^([A-Za-z\[\\\]^_`a-z])(\d+)$/.exec(spot);if(!m)return null;
  return {column:m[1].charCodeAt(0)-65,row:h-1-(+m[2])};}

const dice=(t,rng)=>{if(typeof t==='number')return t;const m=/^(\d*)d(\d+)([+-]\d+)?$/.exec(String(t));if(!m)return +t||0;
  let s=0;for(let i=0;i<(+m[1]||1);i++)s+=1+Math.floor(rng()*+m[2]);return s+(+m[3]||0);};
function pronouns(h){const f=h&&h.female;return {name:h?h.name:'',"name's":h?h.name+"'s":'',he:f?'she':'he',him:f?'her':'him',his:f?'her':'his',self:f?'herself':'himself',
  He:f?'She':'He',His:f?'Her':'His'};}
function fillText(t,fill,hero,other){const p=pronouns(hero);if(other){const q=pronouns(other);p.other=other.name;p.otherHe=q.he;p.otherHim=q.him;p.otherHis=q.his;}let i=0;
  return String(t||'').replace(/%[sd]/g,()=>{const k=(fill||[])[i++]||'name';return p[k]!=null?p[k]:k;})
    .replace(/[\r]/g,' ').replace(/\^/g,' ').replace(/@/g,'\n').replace(/\u200b/g,'');}

// Run one event. A generator: it yields what the player must see or decide, and takes the answer back.
//   yield {kind:'say', text}                 -> nothing
//   yield {kind:'ask', text, options:[text]} -> the option's index
//   yield {kind:'pick', heroes:[names]}      -> a hero's index
//   yield {kind:'fight', name}               -> 'party' if won
//   yield {kind:'number', text, max, default} -> the number typed
//   yield {kind:'move', to:'M14', map}        -> nothing (the party is put there; map only when it is another level)
//                                            (face 0..3 = north, east, south, west, when the step sets it)
//   yield {kind:'road', point:n}              -> nothing (the party is back on the roads at that point)
//   yield {kind:'talk', file, start}          -> nothing (the page opens that conversation)
//   yield {kind:'title', text}                -> nothing (who is speaking now)
//   yield {kind:'turn', by:n}                 -> nothing (the party turns n quarter turns clockwise)
//   yield {kind:'cell', cells:['J16'], model} -> nothing (the page rebuilds those squares)
//   yield {kind:'text', text}                 -> the words typed
//   yield {kind:'scene', name}                -> nothing (the page plays that talking scene: 'ELSURION', 'ALATZER'; none without the files)
//   yield {kind:'item', text, items:[{name, slot}]} -> the index picked, or -1
//   yield {kind:'visit', place} / {kind:'sail', to} -> nothing
// ctx.facing() (optional) gives the party's facing 0..3 for {ifFacing}.
// ctx: {party, rng, texts(ref)->string, tests (skill table), items, flags:Set, chests (CHEST.DAT rows), skillTest}
function* run(steps,ctx){
  for(const s of steps){
    if(ctx.ended)return;
    if(s.end){ctx.ended=true;return;}
    if(s.say!=null){const t=[].concat(s.say).map(r=>ctx.texts(r)||'').join('');yield {kind:'say',text:fillText(t,fills(s.fill,ctx),ctx.hero,ctx.other),...(s.face!=null?{face:s.face,who:s.who?ctx.texts(s.who):''}:{})};continue;}
    if(s.hurtTo!=null){const h=ctx.hero;if(h&&h.life>s.hurtTo){ctx.log.push(h.name+' loses '+(h.life-s.hurtTo)+' life.');h.life=s.hurtTo;}continue;}
    if(s.ask!=null){const k=yield {kind:'ask',text:fillText([].concat(s.ask).map(r=>ctx.texts(r)||'').join(' '),fills(s.fill,ctx),ctx.hero),options:s.options.map(o=>fillText(ctx.texts(o.text),fills(o.fill,ctx),ctx.hero))};
      const o=s.options[k|0];if(o&&o.do)yield* run(o.do,ctx);continue;}
    if(s.pick&&s.as){const keep=ctx.hero;yield* run([{...s,as:undefined}],ctx);ctx[s.as]=ctx.hero;ctx.hero=keep;continue;}
    if(s.pick){const alive=ctx.party.filter(h=>h.life>0),cls=n=>{const c=(ctx.classes||[]).find(x=>x.name===n);return c?c.id:-1;};
      if(s.pick.startsWith('class:')){ctx.hero=alive.find(h=>h.class===cls(s.pick.slice(6)))||null;continue;}
      if(s.pick.startsWith('classes:')){const ids=s.pick.slice(8).split(',').map(cls);ctx.hero=ids.map(id=>alive.find(h=>h.class===id)).find(Boolean)||alive[0]||null;continue;}
      if(s.pick.startsWith('notclass:')){ctx.hero=alive.find(h=>h.class!==cls(s.pick.slice(9)))||null;continue;}
      if(s.pick.startsWith('next:')){const k=s.pick.slice(5),v=h=>nowOf(h.attributes&&h.attributes[k])||0;
        ctx.hero=alive.filter(h=>h!==ctx.hero).sort((a,b)=>v(b)-v(a))[0]||null;continue;}
      if(s.pick==='last'){ctx.hero=alive[alive.length-1]||null;continue;}
      if(s.pick==='second'){ctx.hero=alive.find(h=>h!==ctx.hero)||ctx.hero;continue;}
      if(s.pick==='chooser'){const k=yield {kind:'pick',heroes:alive.map(h=>h.name)};ctx.hero=alive[k|0]||alive[0];}
      else if(s.pick.startsWith('worst:')){const t=findTest(ctx,s.pick.slice(6));ctx.hero=[...alive].sort((a,b)=>value(a,t)-value(b,t))[0];}
      else if(s.pick.startsWith('holder:')){const ids=idsBy(ctx,s.pick.slice(7));ctx.hero=alive.find(h=>h.items.some(x=>ids.has(x.item)))||null;}
      else if(s.pick==='any'){ctx.hero=alive[0];}
      else if(s.pick.startsWith('best:')){const t=findTest(ctx,s.pick.slice(5));ctx.hero=[...alive].sort((a,b)=>value(b,t)-value(a,t))[0];}
      else ctx.hero=alive[Math.floor(ctx.rng()*alive.length)];continue;}
    if(s.test){const t=findTest(ctx,s.test),h=ctx.hero||ctx.party.find(x=>x.life>0);if(!h)continue;const r=testHero(ctx,h,t,modOf(s.mod,ctx));
      {const m=modOf(s.mod,ctx);ctx.log.push(h.name+' tests '+t.name+(m?' '+(m>0?'+':'')+m:'')+': '+(r.ok?'passed':'failed'));}
      yield* run(r.ok?(s.pass||[]):(s.fail||[]),ctx);continue;}
    if(s.hurt!=null){const who=s.who==='all'?ctx.party.filter(h=>h.life>0):[ctx.hero].filter(Boolean);
      for(const h of who){const n=Math.min(h.life,dice(s.hurt,ctx.rng));h.life-=n;ctx.log.push(h.name+' loses '+n+' life.');}continue;}
    if(s.heal!=null){const h=ctx.hero;if(h){const n=Math.min(dice(s.heal,ctx.rng),h.lifeMax-h.life);h.life+=n;ctx.log.push(h.name+' gains '+n+' life.');}continue;}
    if(s.give){const it=itemBy(ctx,s.give),h=ctx.hero||ctx.party[0];let n=0;
      if(it)for(let i=0;i<(s.count||1);i++)if(giveItem(h,it.id,ctx))n++;
      ctx.log.push(n?h.name+' takes '+(n>1?n+' x ':'')+(it?it.name:s.give)+'.':'Nobody has room for the '+(it?it.name:s.give)+'.');continue;}
    if(s.ifStat!=null){const who=[].concat(s.who||'hero').map(k=>k==='other'?ctx.other:ctx.hero).filter(Boolean);
      let n=dice(s.plus||0,ctx.rng);for(const h of who)n+=nowOf(h.attributes&&h.attributes[s.ifStat])||0;
      yield* run(n>=s.atLeast?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.takeAll){const ids=idsBy(ctx,s.takeAll);let n=0;for(const h of ctx.party)h.items=h.items.filter(x=>!ids.has(x.item)||(n++,false));
      if(n)ctx.log.push(n+' x '+s.takeAll+' gone.');continue;}
    if(s.ifWearing!=null){const h=ctx.hero,ids=[].concat(s.ifWearing).map(n=>(itemBy(ctx,n)||{}).id);
      const ok=!!h&&ids.every(id=>h.items.some(x=>x.item===id&&x.slot<15));yield* run(ok?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.heroHas!=null){const h=ctx.hero,ids=idsBy(ctx,s.heroHas);yield* run(h&&h.items.some(x=>ids.has(x.item))?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.take){const ids=idsBy(ctx,s.take);for(const h of ctx.party){const k=h.items.findIndex(x=>ids.has(x.item));if(k>=0){h.items.splice(k,1);break;}}continue;}
    if(s.count!=null){const v=ctx.vars||(ctx.vars={});const m=/^input(?:\*(-?\d+))?$/.exec(String(s.by));v[s.count]=(v[s.count]||0)+(m?(v.input||0)*(m[1]?+m[1]:1):(+s.by||0));continue;}
    if(s.setCount!=null){(ctx.vars||(ctx.vars={}))[s.setCount]=s.dice!=null?dice(s.dice,ctx.rng):(s.to||0);continue;}
    if(s.ifCount!=null){const v=(ctx.vars||{})[s.ifCount]||0;yield* run(v>=(s.atLeast||1)?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.number!=null){const cash=ctx.party.reduce((a,h)=>a+(h.money||0),0),mm=/^money\/(\d+)$/.exec(String(s.max)),max=mm?Math.min(9999,cash/+mm[1]|0):(s.max||9999);
      const k=yield {kind:'number',text:fillText(ctx.texts(s.number),fills(s.fill,ctx),ctx.hero),max,default:Math.min(s.default||0,max)};
      (ctx.vars||(ctx.vars={})).input=Math.max(0,Math.min(max,k|0));continue;}
    if(s.move!=null){const y=s.map?{kind:'move',to:s.move,map:s.map}:{kind:'move',to:s.move};
      if(s.face!=null)y.face=s.face==='random'?Math.floor(ctx.rng()*4):s.face&3;yield y;continue;}
    if(s.favour!=null){const v=ctx.vars||(ctx.vars={});for(let g=1;g<=14;g++)if(s.favour==='all'||s.favour===g)v['favour '+g]=(v['favour '+g]||0)+(s.by|0);continue;}
    if(s.diary!=null){ctx.flags.add('diary '+s.diary);ctx.log.push('Diary: '+fillText(ctx.texts(s.diary),fills(s.fill,ctx),ctx.hero));continue;}
    if(s.scene!=null){yield {kind:'scene',name:s.scene};continue;}
    if(s.talk!=null){const t=ctx.binaryTalk&&ctx.binaryTalk(s.talk);if(t){yield* runTalk(t,s.talk,s.partner|0,ctx);continue;}
      yield {kind:'talk',file:s.talk,start:s.start||0};ctx.ended=true;return;}
    if(s.next!=null){ctx.talkNext=s.next;continue;}
    if(s.leaveBehind!=null){const h=ctx.hero,k=h?ctx.party.indexOf(h):-1;if(k>=0){ctx.party.splice(k,1);const kept=ctx.kept||(ctx.kept={});(kept[s.leaveBehind]=kept[s.leaveBehind]||[]).push(h);
      const v=ctx.vars||(ctx.vars={});v[s.leaveBehind]=(v[s.leaveBehind]||0)+1;ctx.log.push(h.name+' stays behind.');}ctx.hero=null;continue;}
    if(s.rejoin!=null){const kept=(ctx.kept||{})[s.rejoin]||[];for(const h of kept){ctx.party.push(h);ctx.log.push(h.name+' is back with you.');}
      if(ctx.kept)delete ctx.kept[s.rejoin];if(ctx.vars)ctx.vars[s.rejoin]=0;continue;}
    if(s.loseKept!=null){const kept=(ctx.kept||{})[s.loseKept]||[];for(const h of kept)ctx.log.push(h.name+' is lost to you.');if(ctx.kept)delete ctx.kept[s.loseKept];if(ctx.vars)ctx.vars[s.loseKept]=0;continue;}
    if(s.donate!=null){let n=0;const v=ctx.vars||(ctx.vars={});
      for(const h of ctx.party){h.items=h.items.filter(x=>{const it=ctx.items.find(i=>i.id===x.item);if(!it||x.slot<15)return true;
        if(s.donate==='weapons'&&(it.type&2)){n+=it.price||0;return false;}if(s.donate!=='weapons'&&it.name===s.donate){n++;return false;}return true;});}
      v[s.count]=n;ctx.log.push(s.donate==='weapons'?'You hand over weapons worth '+moneyText(n)+'.':'You hand over '+n+' x '+s.donate+'.');continue;}
    if(s.confiscate!=null){for(const h of ctx.party){let first=true;h.items=h.items.filter(x=>{if(x.slot<15)return true;
        const go=first||Math.floor(ctx.rng()*100)+1>s.confiscate;if(go){first=false;const it=ctx.items.find(i=>i.id===x.item);ctx.log.push(h.name+' loses '+(it?it.name:'an item')+'.');}return !go;});}continue;}
    if(s.guards!=null){const k=s.guards,roll=k===1||k===3?2:k===2?5:1+Math.floor(ctx.rng()*10);
      if(roll<=2){ctx.log.push(ctx.texts('GLOBLTXT.LTX#413')||'You get away from the guards.');}
      else{ctx.log.push(ctx.texts(k===2?'GLOBLTXT.LTX#414':'GLOBLTXT.LTX#415')||'The guards catch you.');yield* run([{jail:s.days||3}],ctx);ctx.ended=true;return;}continue;}
    if(s.ifNight!=null){yield* run((ctx.night?ctx.night():true)?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.ending){ctx.ended=true;yield {kind:'ending',how:s.ending};return;}
    if(s.fillSkins){yield {kind:'skins'};continue;}
    if(s.joins!=null){if(!ctx.party.some(h=>h.npc===s.joins)){const h=ctx.npc&&ctx.npc(s.joins);if(h){h.npc=s.joins;ctx.party.push(h);ctx.log.push(h.name+' joins the party.');}}ctx.flags.add('npc '+s.joins);continue;}
    if(s.npcLeaves!=null){const k=ctx.party.findIndex(h=>h.npc===s.npcLeaves);if(k>=0){ctx.log.push(ctx.party[k].name+' leaves the party.');ctx.party.splice(k,1);}ctx.flags.delete('npc '+s.npcLeaves);continue;}
    if(s.ifNpc!=null){yield* run(ctx.party.some(h=>h.npc===s.ifNpc&&h.life>0)?(s.do||[]):(s.else||[]),ctx);continue;}
    // {poison:1-9, who:'all'}: roa2poison.js
    if(s.poison!=null){const PO=typeof module!=='undefined'&&module.exports?require('./roa2poison.js'):root.ROA2POISON;for(const h of s.who==='all'?ctx.party.filter(x=>x.life>0):[ctx.hero].filter(Boolean))PO.give(h,s.poison);continue;}
    if(s.sicken!=null){const k=s.sicken,who=s.who==='all'?ctx.party.filter(h=>h.life>0):[ctx.hero||ctx.party.find(h=>h.life>0)];
      for(const h of who){if(!h)continue;if(!h.illnesses)h.illnesses=[];const cur=h.illnesses.find(x=>x.illness===k);
        if(cur&&cur.state)continue;
        if(1+Math.floor(ctx.rng()*100)<=(s.chance==null?100:s.chance)){if(cur)cur.state=0xff;else h.illnesses.push({illness:k,state:0xff,days:0});
          ctx.log.push(fillText(ctx.texts('CMASK.LTX#'+(10+k))||(h.name+' has caught something.'),['name'],h));}}
      continue;}
    if(s.trader!=null){yield {kind:'trader',like:typeof s.trader==='object'?s.trader.like:s.trader,shop:typeof s.trader==='object'?s.trader:null};continue;}
    // jail (s023:7f4): the guards take about one pack item in five from every hero - items the table marks (bit 6 of
    // the type) are left alone - and the party sits in the cell until the days are up. {jail:{days:n, to:'square'}}
    // names the cell the program walks the party to.
    if(s.jail!=null){const days=(typeof s.jail==='object'?s.jail.days:s.jail)||1,to=typeof s.jail==='object'?s.jail.to:null;
      ctx.flags.add('jailed');
      for(const h of ctx.party)h.items=h.items.filter(x=>{if(x.slot<15)return true;const it=ctx.items[x.item-1];
        if(it&&(it.type&0x40))return true;
        if(1+Math.floor(ctx.rng()*100)<=20){ctx.log.push(h.name+' loses '+(it?it.name:'an item')+' to the guards.');return false;}return true;});
      ctx.log.push('The party spends '+days+' day'+(days>1?'s':'')+' in jail.');
      for(const h of ctx.party)if(h.life>0)h.life=Math.max(1,h.life);
      if(to)yield {kind:'move',to};continue;}
    if(s.noise!=null){const t=findTest(ctx,s.noise),v=ctx.vars||(ctx.vars={});let n=0;
      for(const h of ctx.party.filter(x=>x.life>0)){const r=testHero(ctx,h,t,modOf(s.mod,ctx));if(!r.ok)n++;}
      v[s.count]=(v[s.count]||0)+n;if(n)ctx.log.push(n+' of you make a noise.');continue;}
    if(s.swap){const h=ctx.hero;ctx.hero=ctx.other;ctx.other=h;continue;}
    if(s.dismiss){const h=ctx.hero,k=h?ctx.party.indexOf(h):-1;if(k>=0){ctx.party.splice(k,1);ctx.log.push(h.name+' stays behind.');}ctx.hero=null;continue;}
    if(s.cast!=null){const h=ctx.hero,cost=s.cost||0;let ok=false;
      if(h&&(h.astral||0)>=cost)ok=ctx.castSpell?!!ctx.castSpell(h,s.cast):ctx.rng()<0.5;
      if(h){if(ok&&cost)h.astral-=cost;ctx.log.push(h.name+' casts '+s.cast+': '+(ok?'it works':'it fails'));}
      yield* run(ok?(s.pass||[]):(s.fail||[]),ctx);continue;}
    if(s.turn!=null){yield {kind:'turn',by:s.turn&3};continue;}
    if(s.ifFacing!=null){const f=ctx.facing?ctx.facing()&3:0;yield* run([].concat(s.ifFacing).includes(f)?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.cell!=null){yield {kind:'cell',cells:[].concat(s.cell),model:s.model};continue;}
    if(s.riddle!=null){const answer=r=>{const t=String(ctx.texts(r)||'');return /^STAR\.EXE#/i.test(r)?t.trim().toLowerCase():
        t.replace(/^[^A-Za-z]+/,'').split(/[^A-Za-z]/)[0].toLowerCase();};
      const rights=[].concat(s.answerFrom).map(answer).filter(Boolean);let ok=false;
      for(let i=0;i<(s.tries||1)&&!ok;i++){const a=yield {kind:'text',text:fillText(ctx.texts(s.riddle),fills(s.fill,ctx),ctx.hero),answers:rights};
        ok=rights.includes(String(a||'').trim().toLowerCase());}
      ctx.log.push(ok?'Right.':'Wrong.');yield* run(ok?(s.pass||[]):(s.fail||[]),ctx);continue;}
    if(s.giveAway!=null){const h=ctx.hero||ctx.party.find(x=>x.life>0),own=h?h.items.filter(x=>ctx.items[x.item-1]):[];
      const k=yield {kind:'item',text:fillText(ctx.texts(s.giveAway),fills(s.fill,ctx),h),items:own.map(x=>({name:ctx.items[x.item-1].name,slot:x.slot}))};
      const x=own[k];let good=false;
      ctx.given=null;if(x){const it=ctx.items[x.item-1];h.items.splice(h.items.indexOf(x),1);good=it.price>(s.worth||0);ctx.given=it.name;ctx.log.push(h.name+' gives away the '+it.name+'.');}
      yield* run(good?(s.good||[]):(s.poor||[]),ctx);continue;}
    if(s.countItem!=null){let n=0;
      if(s.countItem==='weapons'){for(const h of ctx.party)for(const x of h.items)if(x.slot>=15){const it=ctx.items[x.item-1];if(it&&(it.type&2))n++;}}
      else{const ids=idsBy(ctx,s.countItem);for(const h of ctx.party)n+=h.items.filter(x=>ids.has(x.item)).length;}
      const need=(s.atLeast||1)*(s.per==='hero'?Math.max(1,ctx.party.filter(h=>h.life>0).length):1);
      if(s.count)(ctx.vars||(ctx.vars={}))[s.count]=n;
      yield* run(n>=need?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.eachHero!=null){for(const h of ctx.party.filter(x=>x.life>0)){if(s.until&&ctx.flags.has(s.until))break;ctx.hero=h;yield* run(s.eachHero,ctx);}continue;}
    if(s.ifGiven!=null){yield* run(ctx.given===s.ifGiven?(s.do||[]):ctx.given?(s.else||[]):(s.none||[]),ctx);continue;}
    if(s.ifClass!=null){const c=(ctx.classes||[]).find(x=>x.name===s.ifClass);yield* run(ctx.hero&&c&&ctx.hero.class===c.id?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.repeat){for(let i=0;i<50&&!ctx.flags.has(s.until);i++){yield* run(s.repeat,ctx);if(ctx.ended)return;}ctx.flags.delete(s.until);continue;}
    if(s.visit){yield {kind:'visit',place:s.visit};continue;}
    if(s.sail){yield {kind:'sail',to:s.sail};ctx.ended=true;return;}
    if(s.reach){yield {kind:'sail',to:s.reach,by:'foot'};ctx.ended=true;return;}
    if(s.road!=null){yield {kind:'road',point:s.road};ctx.ended=true;return;}
    if(s.turnBack){yield {kind:'back'};ctx.ended=true;return;}
    if(s.ifMoney!=null){const m=s.ifMoney,v=ctx.vars||{},need=typeof m==='object'?Math.round(((m.var==='input'?v.input:v[m.var])||0)*(m.times||1)):m;
      yield* run(ctx.party.reduce((t,h)=>t+(h.money||0),0)>=need?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.ifAstral!=null){yield* run(ctx.hero&&(ctx.hero.astralMax||0)>=s.ifAstral?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.lower){const h=ctx.hero;if(h&&h[s.lower]!=null){h[s.lower]=Math.max(0,h[s.lower]-s.by);const now=s.lower==='lifeMax'?'life':'astral';if(h[now]>h[s.lower])h[now]=h[s.lower];
      ctx.log.push(h.name+' loses '+s.by+(s.lower==='lifeMax'?' life':' astral')+' points for good.');}continue;}
    if(s.ifPicked!=null){yield* run(ctx[s.ifPicked]?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.chance!=null){yield* run(Math.floor(ctx.rng()*s.chance)===0?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.ifParty!=null){yield* run(ctx.party.filter(h=>h.life>0).length>=s.ifParty?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.attr!=null){const who=s.who==='all'?ctx.party.filter(h=>h.life>0):[ctx.hero].filter(Boolean);
      for(const h of who){const a=h.attributes&&h.attributes[s.attr];if(a==null)continue;if(typeof a==='object')a.now=(a.now||0)+s.by;else h.attributes[s.attr]=a+s.by;}
      ctx.log.push(s.attr+' '+(s.by>0?'+':'')+s.by+(s.who==='all'?' for everyone.':' for '+(ctx.hero?ctx.hero.name:'nobody')+'.'));continue;}
    if(s.wait!=null){ctx.log.push(s.wait+' minutes pass.');continue;}
    if(s.spoil!=null){yield* openSpoil(s.spoil,ctx);continue;}
    if(s.money!=null&&typeof s.money==='object'){const v=ctx.vars||{},n=(s.money.var==='input'?v.input:v[s.money.var])||0;
      yield* run([{money:Math.round(n*(s.money.times||1))}],ctx);continue;}
    if(s.money!=null){let left=s.money;if(left<0){for(const h of ctx.party){const t=Math.min(h.money||0,-left);h.money=(h.money||0)-t;left+=t;}}
      else{const h=ctx.hero||ctx.party[0];h.money=(h.money||0)+left;}ctx.log.push((s.money>=0?'+':'')+s.money+' bits.');continue;}
    if(s.chest!=null){yield* openChest(ctx.chests[s.chest],ctx);continue;}
    if(s.fight){const r=yield typeof s.fight==='object'?{kind:'fight',name:s.fight.like,monsters:s.fight.monsters}:{kind:'fight',name:s.fight};if(r!=='party'){ctx.ended=true;return;}continue;}
    if(s.xp){for(const h of ctx.party)if(h.life>0)h.experience=(h.experience||0)+s.xp;ctx.log.push(s.xp+' experience each.');continue;}
    if(s.set){ctx.flags.add(s.set);continue;}
    if(s.unset){ctx.flags.delete(s.unset);continue;}
    if(s.if!=null){yield* run(ctx.flags.has(s.if)?(s.do||[]):(s.else||[]),ctx);continue;}
    if(s.has!=null){const ids=idsBy(ctx,s.has),ok=ctx.party.some(h=>h.items.some(x=>ids.has(x.item)));
      yield* run(ok?(s.do||[]):(s.else||[]),ctx);continue;}
  }}
// 'money:<count>' in a fill list stands for that count, written as money (it is kept in bits); 'count:<count>' the bare number.
// A %d in a text is filled like a %s.
function moneyText(b){const d=b/100|0,si=(b/10|0)%10,bi=b%10,o=[];if(d)o.push(d+' Ducat'+(d>1?'s':''));if(si)o.push(si+' Silver Crown'+(si>1?'s':''));
  if(bi||!o.length)o.push(bi+' Bit'+(bi===1?'':'s'));return o.join(', ');}
// 'kept:<name>:<i>' the i-th hero kept under that name ({leaveBehind}).
// 'god' is the hero in play's patron god (the hero record's god byte, counted from 1 in ctx.gods: OUR READING), 'purse'
// the money the whole party carries.
function fills(f,ctx){return f&&f.map(k=>k==='god'?((ctx.gods||[])[((ctx.hero||{}).god||0)-1]||'the gods'):k==='purse'?moneyText(ctx.party.reduce((a,h)=>a+(h.money||0),0)):/^money:/.test(k)?moneyText(((ctx.vars||{})[k.slice(6)])|0):/^count:/.test(k)?String(((ctx.vars||{})[k.slice(6)])|0):/^kept:/.test(k)?(()=>{const m=/^kept:(.*):(\d+)$/.exec(k),l=m&&(ctx.kept||{})[m[1]];return l&&l[+m[2]]?l[+m[2]].name:'';})():/^text:/.test(k)?fillText(ctx.texts(k.slice(5)),[],ctx.hero):k);}
// a test's modifier: a number, or {base, per:'<class name>', by} (base, plus `by` for each standing hero of that class)
function modOf(m,ctx){if(m==null)return 0;if(typeof m==='number')return m;const c=(ctx.classes||[]).find(x=>x.name===m.per),id=c?c.id:-1;
  return (m.base||0)+(m.per?(m.by||0)*ctx.party.filter(h=>h.life>0&&h.class===id).length:0)+(m.count?(m.countBy||1)*((ctx.vars||{})[m.count]||0):0);}
function findTest(ctx,name){const t=ctx.tests.find(x=>x.name.toLowerCase()===String(name).toLowerCase());
  if(t)return t;return {id:-1,name,attribute:name.toLowerCase()};}
const nowOf=v=>v&&typeof v==='object'?v.now:v;
function value(h,t){return t.id>=0?(h.skills[t.id]||0):nowOf(h.attributes[t.attribute])||0;}
function testHero(ctx,h,t,mod){
  if(t.id>=0&&t.test)return ctx.skillTest(h,t,mod,ctx.rng);
  const v=nowOf(h.attributes[t.attribute])||10,d=1+Math.floor(ctx.rng()*20);return {ok:d<=v-mod};}   // attribute test: d20 <= value
// an item by its name in the player's copy, or by its number as '#331' (two items share a name)
// two items share a name in ITEMS.LTX (the Salamander Stone is 279, its imitation 252), so scripts may say '#279'
function itemBy(ctx,n){const m=/^#(\d+)$/.exec(String(n));return m?ctx.items.find(i=>i.id===+m[1]):ctx.items.find(i=>i.name===n);}
// every item number a name stands for: a burning torch and a fresh one, a lit lantern and a dark one
function idsBy(ctx,n){const m=/^#(\d+)$/.exec(String(n));return new Set(m?[+m[1]]:ctx.items.filter(i=>i.name===n).map(i=>i.id));}
function giveItem(h,id,ctx){for(const o of [h,...ctx.party]){for(let s=15;s<31;s++)if(!o.items.some(x=>x.slot===s)){o.items.push({slot:s,item:id});return true;}}return false;}

// ---------- binary conversations ----------
// The state machine of a binary talk file (roa2talk parseBinaryTalk). A state's text is shown, with its answers as
// choices; on states the game's code acts on, the script's hook for that state runs (ctx.talkHooks(file, partner)
// gives {state: steps}; 'fill:<state>' gives that state's fill list). A hook may pick the next state with {next:n}.
// A code state (no text) with no hook goes on to its next state, unless that is state 0 (then the talk ends).
function* runTalk(t,file,pi,ctx){const p=t.partners[pi];if(!p)return;const hooks=(ctx.talkHooks&&ctx.talkHooks(file,pi))||{};
  if(p.name!=null)yield {kind:'title',text:t.strings[p.name]||''};let st=0,guard=0;
  while(st!==0xff&&st<p.states.length&&guard++<200&&!ctx.ended){const S=p.states[st],str=n=>t.strings[p.first+n]||'',fill=hooks['fill:'+st]||['name','other','name'];
    let k=-1;const text=S.text!=null?fillText(str(S.text),fills(fill,ctx),ctx.hero||ctx.party[0],ctx.other||ctx.party[1]):'';
    if(S.answers.length)k=(yield {kind:'ask',text,options:S.answers.map(a=>fillText(str(a.text),[],ctx.hero||ctx.party[0]))})|0;
    else if(S.text!=null)yield {kind:'say',text};
    ctx.talkNext=null;const h=hooks[st];
    if(h){yield* run(h,ctx);if(ctx.ended)return;}
    else if(S.text==null&&!S.answers.length&&S.next===0){break;}
    st=ctx.talkNext!=null?ctx.talkNext:(k>=0&&S.answers[k]?S.answers[k].to:S.next);}
  ctx.talkNext=null;}

// ---------- chests: CHEST.DAT ----------
// 52-byte rows: u16 ?, u16 money (silver), u16 its own key's item number, a special lock (0xff none; 0 the skeleton key and the
// shrine's coin; 1 one that sticks), trap (0xff none, else 0-4), tries, 1 while locked, how strong it is (0-13), ?, then up to 10 (u16 item, u16 count) pairs
// ended by 0xffff. Which chest stands on which square is in the program code; the scripts name the row.
function readChests(bytes){const out=[];if(!bytes)return out;const u=o=>bytes[o]|bytes[o+1]<<8;
  for(let o=0;o+52<=bytes.length;o+=52){const items=[];for(let k=12;k<52;k+=4){const id=u(o+k);if(id===0xffff)break;items.push({item:id,count:u(o+k+2)});}
    out.push({row:out.length,money:u(o+2),extra:u(o+4),lock:bytes[o+6]===0xff?null:bytes[o+6],trap:bytes[o+7]===0xff?null:bytes[o+7],kind:bytes[o+10],items});}
  return out;}
// Opening one as the program does (STAR.EXE, overlay 158): force it, pick the lock or cast Foramen, against the chest's own
// numbers; a trap goes off at the first try. What is left inside waits (ctx.vars 'chest n'); the flag 'chest n' is an empty chest.
// CHEST_KINDS: [strength needed, how hard the lock is, how hard for Foramen], by the row's 11th byte. 99 wants its key.
const CHEST_KINDS=[[11,0,3],[12,3,5],[13,6,6],[14,4,8],[15,8,10],[16,12,12],[17,5,10],[18,10,15],[19,15,20],[20,6,12],[20,10,18],[20,18,27],[21,30,49],[99,99,99]];
// Neither the iron key nor the skeleton key is given out anywhere in the program we have read, so what only they open can
// also be forced, picked or opened by Foramen, as hard as a kind 11 chest (ours).
const NO_KEY_FOUND=[306,266],LAST_RESORT=11;
const LOCKPICKS=35,FORAMEN=28,SKELETON_KEY=266,SHRINE_COIN=120,DUCATS=0x160;
function* openChest(c,ctx){const T=(n,...a)=>{let i=0;return String(ctx.texts('CHEST.LTX#'+n)||'').replace(/%l?[ds]/g,()=>String(a[i++]??'')).replace(/\r/g,' ').replace(/\^/g,' ').replace(/@/g,'\n');},say=(n,...a)=>({kind:'say',text:T(n,...a)});
  if(!c){yield say(3);return;}const key='chest '+c.row,V=ctx.vars=ctx.vars||{};if(ctx.flags.has(key)){yield say(3);return;}
  let S=null;try{S=JSON.parse(V[key]||'null');}catch(e){}if(!S||!Array.isArray(S.items))S={tries:0,open:false,items:c.items.map(x=>({...x})),money:c.money};
  const keep=()=>{V[key]=JSON.stringify(S);},up=()=>ctx.party.filter(h=>h.life>0),he=h=>pronouns(h).he,his=h=>pronouns(h).his,roll=(n,s)=>dice(n+'d'+s,ctx.rng),hurt=(h,n)=>{h.life=Math.max(0,h.life-n);};
  const holder=id=>up().find(h=>h.items.some(x=>x.item===id)),name=id=>(ctx.items[id-1]||{}).name||'';
  function* trap(h){const first=S.tries===1;switch(c.trap){
    case 0:if(first){yield say(12,h.name+"'s");hurt(h,roll(2,6));return;}break;
    case 1:yield say(11,h.name+"'s");hurt(h,roll(2,6));return;
    case 2:if(first){yield say(14,h.name);hurt(h,roll(3,6));return;}break;
    case 3:if(S.tries<=2){yield say(15,h.name);hurt(h,roll(5,6));return;}break;
    case 4:if(first&&(h.class||0)>=7){yield say(22,h.name,he(h));(typeof module!=='undefined'&&module.exports?require('./roa2poison.js'):root.ROA2POISON).give(h,9);return;}break;}
    yield say(13);}
  if(!S.open){let h=up()[0],won=false,left=false;if(!h)return;if(S.tries>10)yield say(0,h.name);let K=CHEST_KINDS[c.kind]||CHEST_KINDS[13],sealed=c.lock===0;if(c.kind===13&&NO_KEY_FOUND.includes(c.extra))K=CHEST_KINDS[LAST_RESORT];
    if(sealed&&!holder(SKELETON_KEY)){yield say(25);sealed=false;K=CHEST_KINDS[LAST_RESORT];}
    if(sealed){S.tries++;const k=holder(SKELETON_KEY);{const o=holder(SHRINE_COIN);if(o){yield say(23,o.name,he(o));won=true;}else yield say(24,k.name,his(k),his(k));}h=k||h;}
    // the chest of the crystal ball sticks until Eolan holds his hostages (DS:0xcf2)
    else if(c.lock===1){if((V['lowangen eolan']|0)===2){if(S.tries)yield say(29,h.name);won=true;}else{S.tries++;yield say(28,h.name);left=true;}}
    else if((c.kind===11||c.kind===13)&&c.extra&&holder(c.extra)){h=holder(c.extra);yield say(16,h.name,he(h),name(c.extra),he(h));won=true;}
    else{const k=yield {kind:'ask',text:T(18),options:[T(19),T(20),T(21),ctx.texts('CMASK.LTX#5')||'Return']};
      if(k===0){S.tries++;if((nowOf(h.attributes.strength)||0)>=K[0])won=true;else if(c.trap!=null)yield* trap(h);else yield say(6,h.name);}
      else if(k===1){const L=up().filter(x=>x.items.some(y=>y.item===LOCKPICKS));if(!L.length){yield say(1);left=true;}
        else{h=L.length>1?L[(yield {kind:'pick',heroes:L.map(x=>x.name)})|0]||L[0]:L[0];S.tries++;if(testHero(ctx,h,findTest(ctx,'Locks'),K[1]).ok)won=true;else if(c.trap!=null)yield* trap(h);else yield say(2,h.name);}}
      else if(k===2){const L=up().filter(x=>(x.class||0)>=7&&x.astralMax);if(!L.length){yield say(4);left=true;}
        else{h=L.length>1?L[(yield {kind:'ask',text:T(7),options:L.map(x=>x.name)})|0]||L[0]:L[0];S.tries++;
          if(h.astral>=6&&ctx.spellTest&&ctx.spellTest(h,FORAMEN,K[2])){h.astral-=6;won=true;}else{h.astral=Math.max(0,h.astral-3);if(c.trap!=null)yield* trap(h);else yield say(5,h.name);}}}
      else left=true;}
    if(!won){keep();// a hot temper kicks the thing
      if(!left&&h.life>0){const d=1+Math.floor(ctx.rng()*20);if(d<20&&d-S.tries<=(nowOf(h.attributes.violent_temper)||0)){yield say(8,h.name,his(h));h.life=Math.max(1,h.life-roll(1,3));}}
      return;}
    S.open=true;keep();}
  ctx.flags.add(key+' open');
  const full=!S.items.length;if(full&&!S.money){ctx.flags.add(key);delete V[key];yield say(3);return;}
  while(S.items.length){const back=ctx.texts('CMASK.LTX#5')||'Return',k=(yield {kind:'ask',text:T(9),options:[...S.items.map(x=>(x.count>1?x.count+' ':'')+(x.item===DUCATS?'ducats':x.count>1?(ctx.items[x.item-1]||{}).plural||name(x.item):name(x.item))),back]});
    if(k==null||k<0||k>=S.items.length)break;const x=S.items[k];let n=x.count;if(n>1)n=Math.max(0,Math.min(n,(yield {kind:'number',text:T(10),max:n,default:n})|0));if(!n)continue;
    let got=0;if(x.item===DUCATS){ctx.party[0].money=(ctx.party[0].money||0)+n*100;got=n;}else while(got<n&&giveItem(ctx.hero||up()[0]||ctx.party[0],x.item,ctx))got++;
    x.count-=got;if(x.count<=0)S.items.splice(k,1);keep();if(got<n){yield {kind:'say',text:'Nobody can carry any more.'};}}
  if(S.money){yield say(26,S.money);ctx.party[0].money=(ctx.party[0].money||0)+S.money*10;S.money=0;keep();}
  if(!S.items.length){ctx.flags.add(key);delete V[key];if(!full)yield say(27);}}

// ---------- loot piles: SPOIL.DAT ----------
// A run of lists, each a u16 length in bytes followed by that many bytes of (u16 item, u16 count) pairs.
// Events name a list by its place in the run (the Dwarven Pit's tool corner is list 36).
function readSpoils(bytes){const out=[];if(!bytes)return out;const u=o=>bytes[o]|bytes[o+1]<<8;
  for(let o=0;o+2<=bytes.length;){const n=u(o);o+=2;const items=[];for(let k=0;k+4<=n;k+=4)items.push({item:u(o+k),count:u(o+k+2)});o+=n;out.push(items);}
  return out;}
// What does not fit in the packs stays where it is and can be fetched later; single pieces (the ones that matter) go first.
function* openSpoil(n,ctx){const key='spoil '+n,V=ctx.vars=ctx.vars||{},left='left '+key;let list=(ctx.spoils||[])[n];
  if(ctx.flags.has(key))list=V[left]?JSON.parse(V[left]):null;
  if(!list||!list.length){yield {kind:'say',text:ctx.texts('SPOIL.LTX#0')};return;}
  ctx.flags.add(key);const got=[],rest=[];
  for(const x of [...list].sort((p,q)=>(p.count>1)-(q.count>1))){const it=ctx.items[x.item-1];if(!it)continue;let k=0;for(let i=0;i<x.count;i++)if(giveItem(ctx.hero||ctx.party[0],it.id,ctx))k++;else break;
    if(k)got.push((k>1?k+' x ':'')+it.name);if(k<x.count)rest.push({item:x.item,count:x.count-k});}
  if(rest.length)V[left]=JSON.stringify(rest);else delete V[left];
  yield {kind:'say',text:ctx.texts('SPOIL.LTX#1')+' '+(got.length?got.join(', '):'nothing')+'.'+(rest.length?' There is more than you can carry; the rest stays here.':'')};}

// Events of one map, keyed by square. Scripts for a map: {map:'BINGE2', height:20, events:[...]}.
function eventsAt(script,column,row){if(!script)return [];const h=script.height;
  return script.events.filter(e=>e.at.some(a=>{if(a==='*')return true;const c=toCell(a,h);return c&&c.column===column&&c.row===row;}));}
function eventKey(script,e){return script.map+':'+e.at[0];}

// A text the program keeps in its own data segment (a riddle's answers): 'STAR.EXE#ds:337e'. The data segment is
// found by the word MOOSE the program keeps at DS:31fa (see FORMATS.md); the text is read from the player's copy.
// 'STAR.EXE#lock:n' is the n-th (0-3) of the four numbers the combination lock on the last level accepts: the program
// compares the typed number with four constants in a row (cmp word [bp-6],n; jz ... three times, then jnz), found by
// that instruction pattern in the player's copy.
function exeLockNumber(exe,n){for(let i=0;i<exe.length-28;i++){let ok=true;
    for(let k=0;k<4&&ok;k++){const o=i+k*7;ok=exe[o]===0x81&&exe[o+1]===0x7e&&exe[o+2]===0xfa&&exe[o+5]===(k<3?0x74:0x75);}
    if(ok){const o=i+n*7;return String(exe[o+3]|exe[o+4]<<8);}}
  return '';}
function exeString(exe,ref){const lk=/#lock:([0-3])$/i.exec(ref||'');if(lk)return exe?exeLockNumber(exe,+lk[1]):'';const m=/ds:([0-9a-f]+)$/i.exec(ref||'');if(!exe||!m)return '';const hdr=(exe[8]|exe[9]<<8)*16;
  let base=-1;for(let i=hdr;i<exe.length-6;i++)if(exe[i]===77&&exe[i+1]===79&&exe[i+2]===79&&exe[i+3]===83&&exe[i+4]===69&&exe[i+5]===0){base=i-0x31fa;break;}
  if(base<0)return '';let o=base+parseInt(m[1],16),t='';while(o<exe.length&&exe[o])t+=tch(exe[o++]);return t;}
const api={CHEST_KINDS,exeString,moneyText,toCell,fillText,pronouns,run,readChests,openChest,readSpoils,openSpoil,eventsAt,eventKey,dice};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2EVENTS=api;
})(this);
