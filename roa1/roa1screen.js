// ---------- the lab's original-style screen: the game's frame with icons, clock, portraits ----------
'use strict';
const SC=ROA1FRAME;let SF=null;
const framed=()=>document.body.classList.contains('orig');
function openFrame(){SF=null;try{const f=G.exe&&SC.findScreen(G.exe);if(f)SF=SC.openScreen(G.arc,f,headColours());}catch(e){console.warn('screen',e);}document.body.classList.toggle('orig',!!SF&&$('oldscreen').checked);}
// The icons in the order they fill the nine places. Each is [what a click does, icon, its name]
const press=id=>()=>$(id).click(),shown=id=>!$(id).hidden;
const PLACE_ICONS={Buy:'buy',Sell:'sell',Talk:'talk',Repair:'repair',Eat:'eat',Rooms:'room',Treatment:'heal',Pray:'pray',Donate:'give',Heroes:'heroes',Leave:'leave'};
// The blue i: what the game's options offer
async function options(){const L=[['Save the game','savebtn'],['Load the saved game','loadbtn'],['Wait an hour','waitbtn'],['Back to the title','titlebtn']];let k;await story(async()=>{k=await UI.ask('What would you like to do?',[...L.map(v=>v[0]),'Go on playing'],{});return {stay:true};});if(L[k])$(L[k][1]).click();}
function iconButtons(){
  if(tradeOn())return tradeIcons();
  if(!$('place').hidden){const L=[...$('pacts').children].map(b=>[()=>b.click(),SC.ICON[PLACE_ICONS[b.textContent]],b.textContent]).filter(v=>v[1]!==undefined),get=n=>L.find(v=>v[2]===n);
    if(here&&here.kind==='temple'&&get('Heroes')){const h=get('Heroes')[0];return [[h,SC.ICON.heroes,'Take a hero along'],[h,SC.ICON.dismiss,'Leave a hero here'],[h,SC.ICON.remove,'Heroes'],[press('loadbtn'),SC.ICON.load,'Load the saved game'],[press('savebtn'),SC.ICON.save,'Save the game'],[press('titlebtn'),SC.ICON.quit,'Back to the title'],get('Pray'),get('Donate'),get('Leave')];}
    const care=get('Treatment'),rooms=get('Rooms'),out=L.indexOf(get('Leave')),heal=()=>{const i=S.heroes.findIndex(h=>P.alive(h)&&h.life<h.lifeMax);showHero(i<0?0:i);$('hero').scrollIntoView({block:'nearest'});};
    if(care&&out>0)L.splice(out,0,[care[0],SC.ICON.illness,'Illness'],[care[0],SC.ICON.poison,'Poison']);
    if(rooms&&out>0)L.splice(out,0,[heal,SC.ICON.skill,'Look after a hero'],[press('magicbtn'),SC.ICON.magic,'Magic'],[rooms[0],SC.ICON.sleep,'Sleep']);
    if(here&&here.kind!=='shop'&&!here.stall)L.sort((a,b)=>(b[2]==='Talk')-(a[2]==='Talk'));return L.slice(0,9);}
  if(telling()||BF||!$('scene').hidden)return [];const I=SC.ICON,none=text=>()=>say(text);
  const L=[[shown('splitbtn')?press('splitbtn'):none('Nobody can go alone here.'),I.split,'Split the party'],shown('joinbtn')?[press('joinbtn'),I.join,'Join the groups']:[none('There is no other group here.'),I.nojoin,'Join the groups'],[shown('nextbtn')?press('nextbtn'):none('There is no other group.'),I.next,'Next group'],
    [()=>void options(),I.info,'Options'],[press('mapbtn'),I.map,'Map'],[press('magicbtn'),I.magic,'Magic'],[press('restbtn'),I.camp,'Camp'],null,null];
  if(shown('marketbtn'))L[7]=[press('marketbtn'),I.market,'Market'];
  if(G.kind==='dungeon'){const a=DG.doorAhead(G),x=G.x+[0,1,0,-1][G.dir],y=G.y+[-1,0,1,0][G.dir],ahead=x<0||y<0||x>15||y>15?15:G.map.levels[G.level][16*y+x]>>4;
    if(a&&ahead===R.DTILE.DOOR)L[6]=[()=>act('forward'),I.door,'Open the door'];else if(ahead===R.DTILE.CHEST)L[6]=[()=>act('forward'),I.chest,'Open the chest'];else if(shown('leverbtn'))L[6]=[press('leverbtn'),I.lever,'Move the lever'];}
  return L;}
// The bar under the picture names the place; what the page has to say stands there for a while
const bar={text:'',until:0};
function barLine(){if(tradeOn())return tradeLine();if(!$('place').hidden)return here&&here.kind==='temple'?$('ptitle').textContent+' in '+placeName():$('ptitle').textContent.replace(/ \([a-z]+\)$/,'');if(journey)return $('stext').textContent.split('\n')[0];
  const t=$('say').textContent.split('\n')[0];if(t!==bar.text){bar.text=t;bar.until=/^You are in /.test(t)||t===G.map.name+'.'?0:Date.now()+4000;}return t&&Date.now()<bar.until?t:placeName();}
const placeName=()=>(G.map.texts&&G.map.texts[0]||G.map.name).split('\n')[0];
const PLACE_FILM=()=>{const k=here&&here.kind;return k==='temple'?3:k==='inn'?4:k==='healer'?23:k==='smith'?5:k==='tavern'?27:k==='shop'||k==='market'&&here.row?here.row&&here.row.kind===1?15:here.row&&here.row.kind===2?22:14:0;};
// Every temple shows the sign of its god above the altar
function godPicture(){const f=filmOn,god=P.godOf(T,here.index);if(f.god===god)return;f.god=god;const b=G.arc.get('TEMPICON');if(!b)return;const q=R.openNVF(b).get(god===15?7:god-1);for(let y=0;y<q.h;y++)f.pixels.set(q.pixels.subarray(y*q.w,(y+1)*q.w),(86+y)*f.film.w+83);}
const holeOf=(c)=>c.getContext('2d').getImageData(0,0,208,135).data;
// On the game's own screen the story's texts stand in a box over the picture
function placeTold(){document.body.classList.toggle('fighting',!!BF);const on=!!SF&&framed()&&!document.body.classList.contains('front'),home=$(on?'framebox':'stagebox');if($('told').parentNode!==home){const f=document.activeElement;home.append($('told'));if(f&&$('told').contains(f))f.focus({preventScroll:true});}
  $('framebox').classList.toggle('quiet',on&&($('scene').hidden||!!BF||!$('stext').textContent&&!$('sopts').children.length));}
setInterval(()=>placeTold(),90);
function paintFrame(){if(!SF||!framed()||!G.map||!S||document.body.classList.contains('front')||BF)return;const c=$('frame'),g=c.getContext('2d');
  if(!$('place').hidden&&!telling()){const n=PLACE_FILM();if(n)startFilm(n);if(filmOn&&filmOn.n===3)godPicture();}else if(!telling()&&filmOn)filmOn=null;
  const film=filmOn&&filmOn.film.w===208,stage=!$('scene').hidden&&!film&&$('stage').width!==208;
  if(stage){const s=$('stage');c.width=640;c.height=400;g.imageSmoothingEnabled=false;g.drawImage(s,0,0,640,400);return;}
  if(c.width!==320){c.width=320;c.height=200;}
  const L=iconButtons(),people=S.heroes.filter(h=>!h.npc).slice(0,6);while(people.length<6)people.push(null);people.push(S.heroes.find(h=>h.npc)||null);paintFrame.people=people;
  const view=tradeOn()?null:film?R.toRGBA({w:208,h:135,pixels:filmOn.pixels,palette:filmOn.film.palette}):holeOf($('view'));
  let line=barLine();
  if(SC.widthOf(SF,line)>307)line='';
  g.putImageData(new ImageData(SC.compose(SF,{view,dir:$('place').hidden&&!telling()?G.dir:null,minutes:S.minutes%1440,icons:Array.from({length:9},(_,i)=>L[i]?L[i][1]:null),line,
    heroes:people.map(h=>h&&{face:P.alive(h)||!h.dead?faceOf(h):R.readHead(G.arc,41)||faceOf(h),name:P.shown(h),life:h.life,lifeMax:h.lifeMax,astral:h.astral,astralMax:h.astralMax,away:(h.group||0)!==(S.group||0),tint:tradeOn()?tradeTint(h):null}),over:frameOver}),320,200),0,0);}
// The wares and the green box lie over everything. Black of the box must not let the view through
function frameOver(px){if(tradeOn())paintTrade(px);if(!FD.box)return;const b=new Uint8Array(64000).fill(1);FD.paint(b);for(let i=0;i<64000;i++)if(b[i]!==1)px[i]=b[i]||0xe0;}
setInterval(()=>{if(!document.hidden)paintFrame();},90);
const spotOf=e=>{const r=$('frame').getBoundingClientRect();return SC.hit((e.clientX-r.left)*320/r.width,(e.clientY-r.top)*200/r.height);};
$('frame').onclick=e=>{if($('frame').width===640){const s=$('stage'),r=$('frame').getBoundingClientRect(),q=(e.clientX-r.left)/r.width,w=(e.clientY-r.top)/r.height;s.onclick({share:[q,w]});return;}
  if(tradeClick(...pointOf($('frame'),e)))return paintFrame();const t=spotOf(e);if(t.walk)act(t.walk);else if(t.icon!==undefined){const b=iconButtons()[t.icon];if(b)b[0]();}else if(t.hero!==undefined){const h=paintFrame.people[t.hero],i=S.heroes.indexOf(h);if(h){const d=document.querySelector('#party [data-hero="'+i+'"]');if(d)d.click();}}else if(t.menu)$('titlebtn').click();else if(t.clock)say($('clock').textContent);paintFrame();};
$('frame').onmousemove=e=>{if($('frame').width===640)return;tradeOver(...pointOf($('frame'),e));if(FD.box||TR.on&&spotOf(e).icon===undefined){$('frame').style.cursor='pointer';$('frame').title='';return;}const t=spotOf(e),L=t.icon!==undefined&&iconButtons()[t.icon];$('frame').style.cursor=t.walk?{'turn-left':'w-resize','turn-right':'e-resize',forward:'n-resize',back:'s-resize'}[t.walk]:L||t.hero!==undefined||t.menu||t.clock?'pointer':'default';$('frame').title=L?L[2]:t.menu?'Title':'';};
$('mapbtn').onclick=()=>document.body.classList.toggle('showmap');
$('magicbtn').onclick=()=>{const i=S.heroes.findIndex(h=>h.astralMax&&P.alive(h));if(i<0)return say('Nobody here can cast spells.');showHero(i);$('hero').scrollIntoView({block:'nearest'});};
$('oldscreen').onchange=()=>{openFrame();placeTold();if(BF){closeField();const u=mine();if(u)turn(u);}};
Object.assign(window.lab,{paintFrame,openFrame});
// The rules, places and battles of this copy as one YAML file for modders
function rulesFile(){return ROA1YAML.write({items,monsters:R.readMonsters(G.arc),fights:R.readFights(G.arc),places:T,magic:MT,names:MT.names,heroes:HT,battle:BT,travel:G.exe?sceneTables():null,texts,rules:{now:B.PRESETS[$('frules').value],presets:B.PRESETS},party:S&&S.heroes});}
$('yamlbtn').onclick=()=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rulesFile()],{type:'text/yaml'}));a.download='blade-of-destiny-rules.yaml';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}catch(e){$('err').textContent='The rules could not be written: '+e.message;}};
window.lab.rulesFile=rulesFile;
