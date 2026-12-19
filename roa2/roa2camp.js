// Realms of Arkania 2 (Star Trail): what happens on the road. Skill tests, night camp (watches, hunting, herbs, sleep)
// and fights on the way. Written from our own notes in FORMATS.md ("On the road"). Works in the browser and in node.
// The game decides most of this in STAR.EXE code that we have not read; every number we chose is in CAMP_RULES, so it can
// be changed in the YAML.
(function(root){
'use strict';
const ATTR=['courage','wisdom','charisma','dexterity','agility','intuition','strength'];
const SHORT=['CO','WI','CH','DX','AG','IN','ST'];

// The skill table in STAR.EXE: 52 rows of 4 bytes (three tested attributes 0-6, then how many tries a hero gets to raise the
// skill on a new level), followed straight away by the skill groups as (first skill, count) byte pairs:
// 0 9, 9 10, 19 7, 26 6, 32 9, 41 9, 50 2. We look for that group list and step back 52 rows.
const GROUPS=[0,9,9,10,19,7,26,6,32,9,41,9,50,2];
function findSkillTable(exe){
  outer:for(let o=52*4;o+GROUPS.length<=exe.length;o++){
    for(let k=0;k<GROUPS.length;k++)if(exe[o+k]!==GROUPS[k])continue outer;
    const s=o-52*4;let ok=true;for(let i=0;i<52*4;i++)if((i&3)<3&&exe[s+i]>6)ok=false;
    if(ok)return s;}
  return -1;}
function readSkillTests(exe,names){const s=findSkillTable(exe);if(s<0)throw new Error('The skill table was not found in STAR.EXE.');
  const out=[];for(let i=0;i<52;i++){const o=s+4*i;
    // The nine combat skills have no test (their rows read courage three times); they are used through attack and parry.
    const combat=i<9;out.push({id:i,name:(names&&names[i])||'skill '+i,test:combat?null:[exe[o],exe[o+1],exe[o+2]].map(k=>ATTR[k]),tries:exe[o+3]});}
  return out;}
const testText=t=>t.test?t.test.map(a=>SHORT[ATTR.indexOf(a)]).join('/'):'combat';

// The Dark Eye 3rd edition skill test: three d20 against the tested attributes; skill points (less any penalty) pay for
// dice that roll over. Two 1s always pass, two 20s always fail. Same rule as spells (roa2spells.js spellTest).
function skillTest(hero,skill,mod,rng){
  const attrs=skill.test.map(a=>{const v=hero.attributes[a];return v&&typeof v==='object'?v.now:v;}),value=(hero.skills[skill.id]||0)-(mod||0);
  const d=[0,0,0].map(()=>1+Math.floor(rng()*20)),ones=d.filter(x=>x===1).length,twenties=d.filter(x=>x===20).length;
  if(twenties>=2)return {ok:false,left:0,dice:d};
  if(ones>=2)return {ok:true,left:Math.max(0,value),dice:d};
  if(value<0){const ok=d.every((x,k)=>x<=attrs[k]+value);return {ok,left:0,dice:d};}
  let left=value;for(let k=0;k<3;k++)if(d[k]>attrs[k])left-=d[k]-attrs[k];
  return {ok:left>=0,left:Math.max(0,left),dice:d};}
// The chance of passing, worked out by trying (for showing in the lab).
function skillChance(hero,skill,mod){let s=1,ok=0;const rng=()=>{s=(s*16807)%2147483647;return s/2147483647;};
  for(let i=0;i<2000;i++)if(skillTest(hero,skill,mod,rng).ok)ok++;return ok/2000;}

// Road battles: FIGHT.LST's RFIGHT01-15 are set around a camp fire (fights at night); RFIGHT51-65 have the same foes in the
// open with no fire (fights by day). Which ones can happen where is in STAR.EXE code; we pick at random.
// Our stand-in rules. The skill numbers are rows of the skill table: 26 Track, 29 Herb Lore, 31 Survival, 51 Perception.
const CAMP_RULES={
  hunt_skill:26,hunt_rations:'1 + points left / 3',
  herb_skill:29,herb_hours:2,herb_penalty_per_hour_less:2,
  guard_skill:51,guard_shifts:3,guard_doze_chance:0.1,
  sleep_life:'1d6',sleep_astral:'1d6',hungry_sleep:'no healing',
  road_fight_chance:0.12,night_fight_chance:0.1,night_thief_chance:0.06,visitor_chance:0.08,road_herb_chance:0.05,
  night_fights:['RFIGHT01','RFIGHT02','RFIGHT03','RFIGHT04','RFIGHT05','RFIGHT06','RFIGHT07','RFIGHT08','RFIGHT09','RFIGHT10','RFIGHT11','RFIGHT12','RFIGHT13','RFIGHT14','RFIGHT15'],
  day_fights:['RFIGHT51','RFIGHT52','RFIGHT53','RFIGHT54','RFIGHT55','RFIGHT56','RFIGHT57','RFIGHT58','RFIGHT59','RFIGHT60','RFIGHT61','RFIGHT62','RFIGHT63','RFIGHT64','RFIGHT65']};

const d6=rng=>1+Math.floor(rng()*6);
// Fill in a game text that uses %s and %d, in order.
function fill(t,...v){let i=0;return String(t||'').replace(/%[sd]/g,()=>String(v[i++]??'')).replace(/\r/g,' ').replace(/@/g,' ');}
const pick=(list,rng)=>list[Math.floor(rng()*list.length)];
// Herbs (item kind 52), weighted by how common the game says each one is (ITEMS.DAT byte 11), dried ones left out.
function herbList(items){return items.filter(i=>i.type===52&&!/^dried /.test(i.name)).map(i=>({id:i.id,name:i.name,weight:Math.max(1,i.common||1)}));}
function pickHerb(herbs,rng){const total=herbs.reduce((a,h)=>a+h.weight,0);let r=rng()*total;for(const h of herbs)if((r-=h.weight)<0)return h;return herbs[herbs.length-1];}
function give(hero,item){for(let s=15;s<23;s++)if(!hero.items.some(x=>x.slot===s)){hero.items.push({slot:s,item});return true;}return false;}
const alive=h=>h.life>0;

// Suggested jobs for the night: the best trackers hunt, the best herbalist looks for herbs, the most watchful keep watch.
function defaultJobs(party,tests,rules=CAMP_RULES){const jobs={},by=k=>[...party].filter(alive).sort((a,b)=>(b.skills[k]||0)-(a.skills[k]||0));
  const hunter=by(rules.hunt_skill)[0],herb=by(rules.herb_skill).find(h=>h!==hunter);
  if(hunter)jobs[hunter.name]='hunt';if(herb)jobs[herb.name]='herbs';
  by(rules.guard_skill).filter(h=>!jobs[h.name]).slice(0,rules.guard_shifts).forEach(h=>jobs[h.name]='watch');
  return jobs;}

// One day on the road: maybe a fight (one of the game's own road battles), maybe a herb by the wayside.
function roadDay(party,ctx){const {rng,rules=CAMP_RULES,texts={},fights=[],herbs=[]}=ctx,log=[];let fight=null;
  if(rng()<rules.road_fight_chance){const known=rules.day_fights.filter(n=>fights.includes(n));if(known.length)fight=pick(known,rng);}
  else if(herbs.length&&rng()<rules.road_herb_chance){const h=pick(party.filter(alive),rng),w=herbs.find(x=>x.name==='whirlweed')||herbs[0],n=1+Math.floor(rng()*3);
    let got=0;for(let i=0;i<n;i++)if(give(h,w.id))got++;if(got)log.push(fill(texts.whirlweed||'%s finds %d portion%s of whirlweed growing alongside the road!',h.name,got,got>1?'s':''));}
  return {fight,log};}

// The evening meal: each hero eats one ration package from their own pack, or from anyone's if they have none.
function supper(party,items,texts={}){const ration=items&&items.find(i=>i.name==='ration package'),hungry=[];
  for(const h of party.filter(alive)){let k=-1,from=null;
    if(ration)for(const o of [h,...party]){k=o.items.findIndex(x=>x.item===ration.id&&x.slot>=15);if(k>=0){from=o;break;}}
    if(k>=0){from.items.splice(k,1);h.fed=true;}else{h.fed=false;hungry.push(h.name);}}
  const log=[hungry.length<party.filter(alive).length?(texts.eat||'After you locate a fine camp site, you first take care of your hunger and thirst.'):''];
  if(hungry.length)log.push(hungry.join(', ')+(hungry.length>1?' go':' goes')+' to sleep hungry.');
  return {log:log.filter(Boolean),hungry};}

// The night. jobs maps a hero's name to 'hunt', 'herbs', 'watch' or 'sleep'. Returns the log, and the name of a night
// fight if one breaks out (the camp is then woken by the watch, or caught asleep when the watch dozed off).
function night(party,jobs,ctx){const {rng,rules=CAMP_RULES,tests,texts={},items=[],fights=[],herbs=[]}=ctx,log=[];
  const T=k=>tests[k],ration=items.find(i=>i.name==='ration package');
  for(const h of party.filter(alive)){const job=jobs[h.name]||'sleep';
    if(job==='hunt'){const r=skillTest(h,T(rules.hunt_skill),0,rng);
      if(r.ok&&ration){const n=1+Math.floor(r.left/3);let got=0;for(let i=0;i<n;i++)if(give(h,ration.id))got++;
        log.push(h.name+' '+(texts.kill||'kills something edible!')+' ('+got+' ration'+(got>1?'s':'')+')');}
      else log.push(h.name+' '+(texts.nogame||'finds no game at all!'));}
    else if(job==='herbs'){const r=skillTest(h,T(rules.herb_skill),0,rng);
      if(r.ok&&herbs.length){const herb=pickHerb(herbs,rng);give(h,herb.id);log.push(fill(texts.herbfound||'%s finds ',h.name)+herb.name+'.');}
      else log.push(fill(texts.noherbs||'Unfortunately, %s finds no herbs.',h.name));}}
  // Watches: each guard in turn; one may doze off.
  const guards=party.filter(h=>alive(h)&&jobs[h.name]==='watch');let dozed=null;
  for(const g of guards){if(rng()<rules.guard_doze_chance){dozed=g;log.push(fill(texts.doze||'%s fell asleep on guard duty!',g.name));break;}
    log.push(fill(texts.guard||'%s keeps guard!',g.name));}
  let fight=null,surprised=false;
  if(rng()<rules.night_fight_chance){const known=rules.night_fights.filter(n=>fights.includes(n));
    if(known.length){fight=pick(known,rng);const watch=guards.filter(g=>g!==dozed);
      surprised=!watch.some(g=>skillTest(g,T(rules.guard_skill),0,rng).ok);
      log.push(surprised?'Attackers are in the camp before anyone wakes!':fill(texts.alarm||'<I think I heard something!> %s answers.',(watch[0]||{}).name));}}
  else if(rng()<rules.night_thief_chance){const victim=pick(party.filter(h=>alive(h)&&h.items.some(x=>x.slot>=15)),rng);
    const watch=guards.filter(g=>g!==dozed);
    if(victim&&!watch.some(g=>skillTest(g,T(rules.guard_skill),2,rng).ok)){const k=victim.items.findIndex(x=>x.slot>=15),it=items.find(i=>i.id===victim.items[k].item);
      victim.items.splice(k,1);log.push(fill(texts.robbed||'Someone robbed %s. %s is missing!',victim.name,it?it.name:'something'));}
    else if(victim)log.push(fill(texts.sniff||'Suddenly, %s wakes up and notices something sniffing around your backpacks. When %s jumps up, a shadow disappears into the darkness.',(watch[0]||victim).name,(watch[0]||victim).name));}
  else if(rng()<rules.visitor_chance)log.push(texts.visitor||'A traveller sat with us by the fire for a while and told us about the area.');
  return {log,fight,surprised};}

// Sleep: everyone who ate gets 1d6 life and (spellcasters) 1d6 astral back; the hungry heal nothing.
// OUR READING: an illness takes a life point a night and stops the hero recovering, until a healer or Peraine's mercy
// cures it (the program runs each illness by its own five bytes in the hero's record; see roa2chars).
const isIll=h=>(h.illnesses||[]).some(x=>x.state);
function sleep(party,ctx){const {rng}=ctx,log=[];
  for(const h of party.filter(alive)){if(isIll(h)){h.life=Math.max(1,h.life-1);log.push(h.name+' passes a bad night with the illness.');continue;}
    if(h.fed===false)continue;const l=Math.min(d6(rng),h.lifeMax-h.life);h.life+=l;
    let a=0;if(h.astralMax){a=Math.min(d6(rng),h.astralMax-h.astral);h.astral+=a;}
    if(l||a)log.push(h.name+' recovers '+[l?l+' life':'',a?a+' astral':''].filter(Boolean).join(' and ')+'.');}
  return {log};}

// ---------- the weather (s382) and the season (s375:231) ----------
// The season comes from the month: 7, 8 and 9 are season 0, 10, 11 and 12 season 1, 1, 2 and 3 season 2 and the rest
// season 3 (the program's own three month lists). The weather walks a wheel of ten places: every day the program adds
// a d5-3 to the place it stands on, one less in season 2 and one more in season 0, wraps it into 0..9, and reads the
// weather off this table - 0 is the finest and 4 the foulest.
const SEASON_MONTHS={0:[7,8,9],1:[10,11,12],2:[1,2,3]};
const WEATHER_WHEEL=[2,3,4,3,2,2,0,1,0,2];
const seasonOf=month=>{for(const k of [0,1,2])if(SEASON_MONTHS[k].includes(month))return +k;return 3;};
function nextWeather(state,month,rng){const season=seasonOf(month);let t=((state&&state.trend)|0)+Math.floor(rng()*5)-2;
  if(season===2)t--;if(season===0)t++;if(t>9)t-=10;if(t<0)t+=10;
  return {trend:t,season,weather:WEATHER_WHEEL[t]};}
const WEATHER_WORDS=['fine','fair','grey','wet','foul'];

// Illnesses from the weather (stub 90): in the foulest weather a hero with nothing on their head catches the second
// illness at 6 in 100, with one covering at 3 and with both at 1; in the cold season a hero with bare feet catches the
// sixth at 3 in 100 and a shod one at 1. OUR READING: the program also looks at which part of the map the party is in.
function weatherIllness(party,w,ctx){const {rng}=ctx,log=[],names=ctx.illnesses||[];
  const catchIt=(h,k,chance)=>{if(!h.illnesses)h.illnesses=[];const cur=h.illnesses.find(x=>x.illness===k);
    if(cur&&cur.state)return;if(1+Math.floor(rng()*100)>chance)return;
    if(cur)cur.state=0xff;else h.illnesses.push({illness:k,state:0xff,days:0});
    log.push(h.name+' has caught '+(names[k-1]||'an illness')+'.');};
  for(const h of party.filter(alive)){
    const head=h.items.some(x=>x.slot===0),hood=h.items.some(x=>x.slot===9),feet=h.items.some(x=>x.slot===14);
    if(w.weather>=4)catchIt(h,2,head&&hood?1:head||hood?3:6);
    if(w.weather>0&&w.season===2)catchIt(h,6,feet?1:3);}
  return {log};}

const api={isIll,SEASON_MONTHS,WEATHER_WHEEL,WEATHER_WORDS,seasonOf,nextWeather,weatherIllness,ATTR,findSkillTable,readSkillTests,testText,skillTest,skillChance,CAMP_RULES,fill,herbList,pickHerb,defaultJobs,roadDay,supper,night,sleep};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2CAMP=api;
})(this);
