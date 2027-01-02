/* Classic mode's go-between: hands the party, the purse and the rules to the original's screens (screens-town.js, screens-hero.js,
   screens-magic.js, screens-fight.js) and takes back what they decide. The page gives it what it needs in ctx; it never reaches into the page.
   Classic screens are used while the screen layout is Xeen's own frame; every other layout keeps its own boxes. Our own code. */
(function(root){
'use strict';
const O=root.XeenOurs;   /* our words where the game's own are missing (ours.js) */
const TEACH={clouds:{28:10,30:15,73:20,49:100},dark:{29:30,31:50,37:200,43:100},swords:{}};
/* temples: what the town adds for wounds, for the dead or stoned, for the eradicated, for a curse; and the gift asked for (153c:1f4e) */
const TEMPLES={poor:[0,0,0,0,10],fair:[10,50,500,100,25],good:[20,100,1000,200,50],best:[100,500,5000,300,100],third:[50,100,1000,300,100]};   /* third: Swords' map 63 (1454:2034 there) */
const TEMPLE_AT={clouds:{28:'poor',30:'fair',73:'good',49:'best'},dark:{29:'poor',31:'fair',37:'good',43:'best'},swords:{49:'best',53:'poor',92:'fair',63:'third'}};
/* taverns: food for so many meals a hero and its price (153c:072c), the town's own word for it, its tips and its rumours (tavern.bin) */
const TAVERN_AT={clouds:{28:[0,15,10],30:[1,60,50],49:[2,120,100]},dark:{29:[0,15,10],31:[1,60,100],37:[2,120,250]},swords:{53:[0,15,50],92:[1,60,100],63:[2,120,0],49:[3,120,250]}};
function create(ctx){
 const Pr=root.XeenProgram,HL=root.XeenHealth,G=root.XeenGoods,HR=root.XeenHeroes;let program=Pr.read(null),texts=new Map();
 const screen=root.XeenScreen.create({typeIn:ctx.typeIn,boxUp:ctx.boxUp,art:ctx.art,program:()=>program,pal:ctx.pal,rect:ctx.rect});
 const on=()=>ctx.framed()&&!!ctx.art('fnt')&&!!ctx.art('esc.icn');
 const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
 const lines=n=>{const k=ctx.side()+':'+n;if(!texts.has(k)){const b=/^(award|qnotes)/.test(n)?ctx.artDark(n):ctx.art(n);   /* the game keeps these two for both sides in DARK.CC */const L=b?root.RabText.decode(b).split('\0').slice(0,-1):[];texts.set(k,L);}return texts.get(k);};
 const P=()=>ctx.play(),party=()=>((P().party||{}).members||[]);
 const speech={until:0};
 const H={screen,side:ctx.side,party,rnd,purse:()=>{const p=P();if(p.bank===undefined){p.bank=0;p.bankGems=0;}return p;},word:(a,b)=>Pr.say(program,a,b),
  /* sounds. A keeper's mouth moves while the last one plays */
  snd:n=>{speech.until=XeenClock.now()+ctx.sound(n)*1000;},speaking:()=>XeenClock.now()<speech.until,fx:n=>ctx.fx(n),
  /* heroes */
  able:HL.able,worst:HL.worst,condNames:HL.NAMES,maxHp:m=>m.maxHp,maxSp:m=>m.maxSp,level:m=>(m.level|0)+(m.levelTemp|0),stat:(m,i,base)=>ctx.stat(m,i,base),ac:(m,base)=>ctx.ac(m,base),
  age:(m,base)=>ctx.age(m,base),resist:(m,k)=>ctx.resist(m,k),skills:m=>(m.skills||[]).map((v,i)=>v?i:-1).filter(i=>i>=0),skillName:i=>root.XeenScript.SKILLS[i],thievery:m=>ctx.thievery(m),attacks:m=>ctx.attacks(m),
  buff:k=>ctx.buff(k),awards:m=>m.awards||[],
  faceOf:m=>{const w=HL.worst(m),t=[2,2,2,1,1,4,4,4,3,2,4,3,3,5,6,7,0][w];return t>4?['dse.fac',t-5]:['char'+String(m.slot+1).padStart(2,'0')+'.fac',t];},
  gemOf:m=>m.hp<1?4:m.hp>m.maxHp?3:m.hp===m.maxHp?0:m.hp>=(m.maxHp>>2)?1:2,
  async canAct(m){if(HL.able(m))return true;await town.note(Pr.fmt(H.word('not in any condition',O.cannotAct),m.name));return false;},
  condition(m,k,n){m.cond=m.cond||{};m.cond[k]=Number(m.cond[k]||0)+n;},
  awardLines(m){const L=lines('award.bin');return (m.awards||[]).slice().sort((a,b)=>a-b).filter(a=>a<88).map(a=>Pr.fmt(L[a]||'',a===9&&ctx.side()!=='swords'?m.arena|0||1:a===17?(m.race==='Half-orc'?'H-Orc':m.race):1));},
  pass:min=>ctx.passTime(min),town:i=>lines('tavern.bin')[i]||'',
  /* the bank, the temple, the training ground */
  training(m){const most=(HR.TEACHES[ctx.side()]||{})[ctx.map()]||255,full=m.level>=most;return {full,need:full?0:HR.expNeeded(m.cls,m.level)-(m.exp||0),cost:HR.trainingCost(m.level)};},
  earned:m=>HR.expTotal(m.cls,m.level,m.exp),   /* (game) 1813:0b46, shown at 328f:0559 and 345e:2472: all a hero has ever earned, with what training took */
  trainUp(m){m.exp-=HR.expNeeded(m.cls,m.level);m.level++;ctx.setMax(m);HL.heal(m,m.maxHp);m.sp=m.maxSp;},
  temple(m,given){const t=TEMPLES[(TEMPLE_AT[ctx.side()]||{})[ctx.map()]||'poor'],lv=H.level(m),c=m.cond||{},n=k=>Number(c[k]||0);let heal=m.hp<m.maxHp?10*lv+t[0]:0;
   for(const k of ['heartbroken','weak','poisoned','diseased','insane','inlove','drunk','asleep','depressed','confused','paralysed','unconscious'])if(c[k])heal+=10*lv;
   if(c.dead)heal+=100*lv+50*n('dead')+t[1];if(c.stone)heal+=100*lv+50*n('stone')+t[1];if(c.eradicated)heal+=1000*lv+500*n('eradicated')+t[2];
   const cursed=c.cursed||(m.gear||[]).some(g=>g.v&&(g.bonus||0)&64&&g.id);return {heal,curse:cursed?20*lv+t[3]:0,gift:given?0:t[4]};},
  healAll(m){const c=m.cond&&m.cond.cursed;m.cond=c?{cursed:c}:{};m.hp=m.maxHp;m.levelTemp=0;m.acTemp=0;m.tmp={};},
  uncurse(m){if(m.cond)delete m.cond.cursed;for(const g of (m.gear||[]))if(g.v)g.bonus=(g.bonus||0)&~64;},
  blessing(n){const p=P();p.buffs=p.buffs||{};for(const k of ['bless','shield','holy','hero'])p.buffs[k]=n;p.light=1;p.eye=1;ctx.lightUp();},
  tavern(){const [k,meals,cost]=(TAVERN_AT[ctx.side()]||{})[ctx.map()]||[0,15,10],d=ctx.side()==='clouds'?0:1;return {food:meals*Math.max(1,party().length),cost,foodText:(d?60:75)+k,tips:[[30,45,60],[30,40,50,30]][d][k],rumours:[0,10,20,0][k]};},
  signIn:async d=>{if(!inn)return ctx.signIn(d);ctx.inn.start();await inn.visit();ctx.inn.end();},inn:ctx.inn,guildMember:m=>ctx.guildMember(m),items:async(who,mode,only)=>{const r=await hero.items(who,mode,only);return typeof r==='number'?r:who;},guild:(who,info)=>magic?magic.guild(who,info):null,
  /* belongings */
  inFight:()=>ctx.inFight(),itemName(g,ink){const pad='\x0c'+String(ink).padStart(2,'0'),b=g.bonus||0,flags=g.v?b&192:0,c=(flags&128?H.word('32broken','\x0c32broken '):'')+(flags&64?H.word('09cursed','\x0c09cursed '):'');   /* (game) 345e:3017: only the first letter of all is a large one */
   return (pad+c+pad+ctx.rawName(g,!!flags)).replace(/^((?:\x0c..)+)(.)/,(q,i,l)=>i+l.toUpperCase());},
  baseName:g=>ctx.baseName(g),mayUse:(m,g)=>G.mayUse(m.cls,g),place:G.place,stops:(m,g)=>G.stops(m.gear||[],g),
  price(g,what,m){return G.cost(root.XeenRules.price(g),what,!!(m.skills&&m.skills[8]));},
  drop(m,g){const i=(m.gear||[]).indexOf(g);if(i>=0)m.gear.splice(i,1);},
  hand(a,g,b){H.drop(a,g);b.gear=b.gear||[];b.gear.push(Object.assign(g,{worn:0}));},
  hasPower:g=>g.cat==='other'&&!!g.id&&((g.bonus||0)&63)>0&&!((g.bonus||0)&192),
  stock(){return ctx.stock();},bought(m,g,stock){const L=stock[g.cat],i=L.indexOf(g);if(i>=0)L.splice(i,1);m.gear=m.gear||[];m.gear.push(Object.assign({},g,{worn:0}));},
  gearChanged(){ctx.gearChanged();},useThing:(who,g)=>ctx.useThing(party()[who],g),
  whatItDoes(g){const C=['Kn','Pa','Ar','Cl','So','Ro','Ni','Ba','Dr','Ra'],N=['Knight','Paladin','Archer','Cleric','Sorcerer','Robber','Ninja','Barbarian','Druid','Ranger'],R=root.XeenRules,ok=N.filter(c=>G.mayUse(c,g)),o=[ok.length===10?'All':ok.map(c=>C[N.indexOf(c)]).join(' '),'None','None','None','None','None','None','None'],s=v=>(v>=0?'+':'')+v,mt=g.cat==='other'?null:R.material(g.mat);
   if(g.cat==='weapons'){const d=R.weaponDamage(g);if(d){if(mt&&mt.metal)o[1]=s(mt.to_hit);o[2]=Math.max(0,d.dice+d.bonus)+' to '+(d.dice*d.sides+d.bonus);if(d.element)o[3]=s(d.element.amount)+' '+ctx.element(d.element.kind)+' Damage';}const sl=R.slayer(g);if(sl)o[7]='x3 vs '+sl.name.replace(/ .*/,'')+'s';}
   if(g.cat==='armour')o[5]=s(R.armourValue(g));if((g.cat==='armour'||g.cat==='jewellery')&&mt&&mt.element)o[4]=s(ctx.guard(mt))+' '+ctx.element(mt.element);
   if(mt&&mt.attribute)o[6]=s(mt.bonus)+' '+ctx.attribute(mt.attribute);if(g.cat==='other'){const p=R.power(g);if(p&&p.spell)o[7]=p.spell;}return o;},
  swap(a,b){const L=party();[L[a],L[b]]=[L[b],L[a]];ctx.changed();},
  /* magic */
  caster:m=>ctx.maxSpells(m),ready(m){const L=ctx.spellsOf(m),n=m.quick||ctx.firstReady(m);return n&&L.find(x=>x.name===n);},spellsOf:m=>ctx.spellsOf(m),guildSpells:(m,all)=>ctx.guildSpells(m,all),spellWords:id=>lines('spldesc.bin')[id]||'',learn:(m,n)=>ctx.learn(m,n),fightSpell:n=>false,cannotPay:(m,n)=>ctx.cannotPay(m,n),
  /* quests and notes */
  /* (game) 2e24:000f, Swords' 2ca2:000f: the name of the game stands over its own, one line of the list. Swords has one name, shorter lists, and notes that count from 0 */
  listed(n,name,of,half){const L=[],sw=ctx.side()==='swords',done={};for(let i=0;i<n;i++){if(!of(i))continue;const g=sw?'Swords':i<half?'Clouds':'Darkside';if(!done[g]){done[g]=1;L.push(H.word('04'+g+' of Xeen','\x08 \x08*-- \x0c04'+g+' of Xeen\x0cd --'));}L.push(name(i));}return L;},
  questItems(){const o=ctx.itemOff(),sw=ctx.side()==='swords',many=i=>sw?[20,27,41].includes(i):i===17||i===26||i>=79;return H.listed(sw?51:85,i=>{const n=ctx.questCount(82+o+i),nm=ctx.specialName(82+o+i);return many(i)?n+' '+nm+(n>1?'s':' '):nm;},i=>ctx.questCount(82+o+i),35);},
  quests(){const T=lines('qnotes.bin');return H.listed(ctx.side()==='swords'?49:56,i=>T[i]||'',i=>ctx.questFlag(i+1),29);},
  autoNotes(){const T=lines('qnotes.bin'),sw=ctx.side()==='swords';return H.listed(sw?49:128,i=>T[i+(sw?51:56)]||'',i=>ctx.noteFlag(sw?i:i+1),72);},
  answers:()=>ctx.answers?ctx.answers():{},gameName:()=>ctx.gameName(),repaint:()=>ctx.repaint(),spoken:()=>ctx.spoken(),hushSpeech:()=>ctx.hushSpeech(),options:()=>ctx.options(),words:()=>ctx.options().text,setOption:k=>ctx.setOption(k),save:()=>ctx.save(),saveName:()=>ctx.saveName(),slots:()=>ctx.slots()};
 const town=root.XeenTown.create(H);H.townScreen=town;const helpers=Object.assign({},town);H.town=Object.assign(i=>lines('tavern.bin')[i]||'',helpers);
 const hero=root.XeenHero.create(H),magic=root.XeenMagic?root.XeenMagic.create(H):null,fight=root.XeenFightScreen?root.XeenFightScreen.create(H):null;
 const inn=root.XeenInn&&ctx.inn?root.XeenInn.create(H):null;const talk=root.XeenTalk?root.XeenTalk.create(H):null;const map=root.XeenMap?root.XeenMap.create(H):null;H.magicScreen=magic;H.innScreen=inn;H.heroScreen=hero;
 /* the frame's ornaments, for the frame itself and for the pictures that fill its window */
 const surface=root.XeenScreen.create({art:ctx.art,program:()=>program,pal:ctx.pal,rect:ctx.rect});let tick=0;
 const state=()=>({levitate:ctx.buff('levitate'),secret:ctx.secret(),danger:ctx.danger(),buff:k=>ctx.buff(k),letter:party().some(m=>m.skills&&m.skills[6])?'NESW'[ctx.facing()]:'',tick,...H.heads});
 H.heads={};H.ornaments=(s,o)=>{root.XeenFrame.draw(s,{...state(),...o});for(const n of [2,10,35])if(s.isOpen(n))s.edge(n);};   /* the parchment beside the view lies over them */
 /* the corner of the frame: the game's name, or the map round the party */
 let beat=0;const corner=()=>{const o=ctx.corner&&on()&&root.XeenMap?ctx.corner():null;if(!o)return null;o.pics=root.XeenMap.pics(o);return surface.sprite(o.pics)?o:null;};
 const cornerSig=()=>{const o=corner();if(!o||!o.asked&&!o.eye)return 0;const L=[];for(let y=o.y-3;y<=o.y+4;y++)for(let x=o.x-4;x<=o.x+3;x++){const c=!o.asked||o.seen(x,y)?o.cell(x,y):null;L.push(c?[c.north,c.west,c.ground,c.surface,c.scenery,c.top].join('.'):'');}return [o.x,o.y,o.facing,o.name,o.asked,root.XeenMap.moves(o)?++beat:0,L.join()];};
 const extrasSig=()=>{if(!on())return 0;const o=state();return [root.XeenFrame.alive(o)?++tick:0,o.letter,talk?talk.sig():0,cornerSig(),['fire','electricity','cold','poison'].map(k=>!!ctx.buff(k))];};
 function extras(g){if(!on())return;surface.wipe();{const o=corner();if(o)root.XeenMap.corner(surface,o,beat);}root.XeenFrame.draw(surface,state());if(talk)talk.drawHeld(surface);surface.blit(g);}
 return {on,corner,extras,extrasSig,screen,town,hero,magic,fight,map,talk,H,lines,setProgram(p){program=p||Pr.read(null);},reset(){texts=new Map();screen.reset();surface.reset();},get program(){return program;}};}
root.XeenClassic={create};
})(window);
