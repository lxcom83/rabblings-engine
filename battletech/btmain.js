/* BattleTech: The Crescent Hawk's Inception: the page. The game itself is btgame.js; here are the player's files, the picture (the shared flat field,
   render/field2d.js, in the engine's 3D view), keys, mouse, finger and controller, and what is kept. Our own code. */
(function(){
'use strict';
const $=id=>document.getElementById(id),SETS={amiga:null,dos:null};let REPORT=[],who='amiga',game=null,V=null,F=null,glass=null,land=null,wide=null,ground=null,folk=null,mechs=null,px=null,MENU=null,ending=false;
const HOW=RabOptions.game('battletech',[{k:'view',name:'Camera',c:'Flat',r:'Leaning',why:'Lean over the land in 3D, and see further, instead of looking straight down.'},{k:'land',name:'Land',c:'Original',r:'Painted',why:'Painted woods, water, hills and roads, in the same places and shapes as the original\'s.'},{k:'mechs',name:'\'Mechs',c:'Original',r:'3D',why:'\'Mechs as 3D models. One is ready so far, the Locust; the others keep their own figures.'},{k:'quiz',name:'Written test',c:'Asked',r:'Skipped',why:'The test on \'Mech parts before the first mission. Its answers were in the printed manual.'},{k:'towns',name:'Towns',c:'Charted',r:'Shuffled',why:'The cities change places with each other when a new game starts. What people say about the way to them may then be wrong.'}],()=>{if(game)draw('land');});
RabLoad.create({box:$('load'),game:'battletech',start:'Play',accept:'.icn,.cmp,.mtp,.bld,.anm,.exe',amiga:true,ruleset:{version:1,files:['mechs.yaml','encounters.yaml','world.yaml']},together:true,
  about:{status:'In progress: walk the land, its towns, shops, banks and the first two training missions. Fights, repairs and the Arena are in, and new \'Mechs by mod. The Star League cache and the ending are not in yet.',bring:'your own copy: the Amiga disk (.adf), the DOS game folder, or a zip of either or both.'},
  titles:[{id:'bt',name:'The Crescent Hawk\'s Inception',needs:['BTTLTECH.ICN',['MAPS','MAP1.MTP'],['BUILDS.BLD','TRAINING.BLD'],['BATTLETECH','BTECH.EXE']]}],onStart:r=>start(r).catch(e=>{console.error(e);if(game){paused=true;tellBox('The game has stopped: '+e.message+'. Your saved games are safe.','Start again',()=>location.reload());}else tellBox('The game could not start: '+e.message+'.','Close');})});
/* something the player has to know, in words, over whatever shows */
function tellBox(text,label,then){$('errtext').textContent=text.replace(/\.\.$/,'.');$('errok').textContent=label;$('errok').onclick=()=>{$('err').hidden=true;if(then)then();};$('err').hidden=false;}
const bytes=async f=>new Uint8Array(await f.arrayBuffer());
/* one version's files: the Amiga's and the DOS ones share names, so each is told by what it is */
async function read(all,amiga){const M=new Map();for(const x of all){const n=x.path.split('/').pop().toUpperCase();if(!!x.amiga===amiga&&!M.has(n))M.set(n,x.file);}
  if(!amiga&&!M.has('BTECH.EXE')&&M.has('BATTLETECH'))amiga=true;   /* an Amiga disk already unpacked to a folder */
  const main=M.get(amiga?'BATTLETECH':'BTECH.EXE');if(!main||!M.has('BTTLTECH.ICN'))return null;const prog=RabBTProg.open(await bytes(main)),get=async n=>{const f=M.get(n);if(!f)throw new Error(n+' is missing');return bytes(f);};
  const maps=amiga?RabBT.maps(await get('MAPS')):await Promise.all([...Array(15)].map(async(_,i)=>RabBT.map(await get('MAP'+(i+1)+'.MTP')))),buildings=amiga?RabBT.buildings(await get('BUILDS.BLD'),prog.longs('buildings',26)):await Promise.all(RabBT.BUILDINGS.map(async n=>RabBT.building(await get(n+'.BLD'))));
  const sheets={},pals={},pics={};for(const n of ['BTTLTECH','DESTRUCT','STARLEAG']){const t=RabBT.tiles(await get(n+'.ICN'));sheets[n]=t.px;if(n==='BTTLTECH')pals.land=amiga?t.pal:RabBT.EGA_LAND;}
  for(const n of ['BTBORDER','MECHSHAP','BTSTATS','BTTITLE','INFOCOM','TINYLAND']){const p=RabBT.picture(await get(n+'.CMP'));pics[n]=p.px;pals[n]=p.pal;}if(M.has('ENDMECH.CMP')){const p=RabBT.picture(await get('ENDMECH.CMP'));pics.ENDMECH=p.px;pals.ENDMECH=p.pal;}
  const reel=amiga&&M.has('ANIMATION.ANM')?await get('ANIMATION.ANM'):null,at=reel?prog.longs('films',22):null,films={};if(!amiga)for(let i=0;i<22;i++)if(M.has('O'+i+'.ANM'))films[i]=await get('O'+i+'.ANM');
  return {amiga,prog,maps,buildings,pals,film:n=>n>21?null:reel?reel.subarray(at[n],n<21?at[n+1]:reel.length):films[n]||null,art:{border:pics.BTBORDER,figures:RabBTScreen.figures(pics.MECHSHAP),quiz:pics.BTSTATS,tiny:pics.TINYLAND,picture:n=>pics[n],sheet:n=>sheets[n===11?'DESTRUCT':n===14?'STARLEAG':'BTTLTECH']}};}
const D={};const use=w=>{who=w;Object.assign(D,{amiga:SETS[w].amiga,pals:SETS[w].pals,film:SETS[w].film,art:SETS[w].art});};
const WIDE=[688,560,336,280];
async function start(r){REPORT=[...(r.report||[])];let why=null;for(const w of ['amiga','dos']){try{SETS[w]=await read(r.all,w==='amiga');}catch(e){why=why||e;console.warn(w,e);}}
  if(SETS.dos&&SETS.dos.amiga&&!SETS.amiga){SETS.amiga=SETS.dos;SETS.dos=null;}if(!SETS.amiga&&!SETS.dos&&why)throw why;if(!SETS.amiga&&!SETS.dos)throw new Error('the program (BATTLETECH or BTECH.EXE) is missing');
  let w=null;try{w=localStorage.getItem('rabblings.battletech.art');}catch(e){}if(!SETS[w])w=SETS.amiga?'amiga':'dos';const S=SETS[w];const base=RabBTRules.base(S.prog),laid=r.mods&&r.mods.length?RabMods.apply(base,r.mods):{rules:base,report:[]};D.rules=RabBTRules.ready(laid.rules,base);REPORT.push(...laid.report,...D.rules.problems);if(REPORT.length)tellBox('From your mods: '+REPORT.slice(0,8).join('. ')+(REPORT.length>8?'. And '+(REPORT.length-8)+' more':'')+'.','Play on');Object.assign(D,{prog:S.prog,maps:S.maps,buildings:S.buildings});use(w);
  $('front').hidden=true;$('play').hidden=false;V=RabView3D.create({parent:$('view'),fov:40,box:4/3,background:0,antialias:true});F=RabField2D.create(V,{w:320,h:200,box:4/3});land=F.layer({name:'land',rect:[104,0,216,200]});wide=F.layer({name:'wide',rect:[104+104-WIDE[2],96-WIDE[3],WIDE[0],WIDE[1]]});glass=F.layer({name:'glass',rect:[0,0,320,200],order:1,screen:true,clear:16});px=new Uint8Array(WIDE[0]*WIDE[1]);
  const at=[208-WIDE[2],96-WIDE[3],WIDE[0],WIDE[1]];ground=RabGround2D.create(F,{rect:at,onReady:()=>draw('land')});folk=F.layer({name:'folk',rect:at,order:.5,clear:16});folk.visible=false;mechs=RabBTMechs.create(F,{ready:()=>draw('land')});
  game=RabBTGame.create(D,io);window.btlab={game,D,V,F,io,mechs,use:w=>{use(w);draw('land');}};makeMenu();V.start(dt=>mechs.frame(dt));const how=await game.run(new URLSearchParams(location.search).has('skip'));if(!ending){ending=true;location.reload();}void how;}
/* the picture: the glass over the land */
let painted=false;
function draw(what){if(!game)return;const g=game,S=g.S,lean=HOW.get('view')&&S.look==='land',pal=new Uint8Array(768);(D.pals[S.look]||D.pals.land).forEach((c,k)=>pal.set(c,k*3));F.palette(pal);glass.write(S.px,320);
  const paint=HOW.get('land')&&ground.ready&&S.look==='land'&&g.sheet()!==14;   /* the Star League's halls keep their own pictures */
  const deep=HOW.get('mechs')&&S.look==='land',bare=(x,y)=>(id,key,a,b,...q)=>mechs.stand(id,key,a+x,b+y,...q),far=bare(208-WIDE[2],96-WIDE[3]);if(deep!==mechs.on){mechs.show(deep);what='land';}if(what==='land')mechs.begin(lean);
  land.visible=!lean&&!paint;wide.visible=lean&&!paint;ground.visible=folk.visible=paint;if(what==='land'||paint!==painted){if(paint){ground.sheet(D.art.sheet(g.sheet()),D.pals.land,RabBTGround.kind(D.amiga,RabGround2D.KIND));ground.show(g.land.tile,...g.corner(WIDE[2],WIDE[3]));g.paint(px,...WIDE,true,far);folk.write(px,WIDE[0]);}
    else if(lean){g.paint(px,...WIDE,false,far);wide.write(px,WIDE[0]);}else{if(deep)g.paint(S.land,216,200,104,96,false,bare(104,0));land.write(S.land,216);}painted=paint;mechs.end();}
  F.rig(lean?{lean:48,zoom:1.5,about:[212-52/1.5,104]}:{});}
/* ---- what the player does ---- */
const queue=[];let wake=null,paused=false;const held=new Map();let point=null,walking=false;
const KEYS={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],Numpad8:[0,-1],Numpad2:[0,1],Numpad4:[-1,0],Numpad6:[1,0],Numpad7:[-1,-1],Numpad9:[1,-1],Numpad1:[-1,1],Numpad3:[1,1],KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]},NAME={Numpad8:'ArrowUp',Numpad2:'ArrowDown',Numpad4:'ArrowLeft',Numpad6:'ArrowRight',NumpadEnter:'Enter',KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight'};
const WAYS=['0,-1','1,-1','1,0','1,1','0,1','-1,1','-1,0','-1,-1'];
const push=e=>{queue.push(e);if(queue.length>8)queue.shift();if(wake)wake();};
const io={show:draw,rabblings:()=>MENU.open(),shuffle:()=>HOW.get('towns'),pressed(){const e=queue.length>0;queue.length=0;return e;},skipQuiz:()=>HOW.get('quiz')||!D.prog.amiga,   /* the DOS release known here never asks */
  way(){walking=true;if(paused)return -1;let x=0,y=0;for(const k of held.values()){x+=k[0];y+=k[1];}let w=x||y?WAYS.indexOf(Math.sign(x)+','+Math.sign(y)):-1;if(w<0&&point)w=towards(point);if(w>=0)for(let i=queue.length-1;i>=0;i--)if(queue[i].way!=null)queue.splice(i,1);return w;},
  event(ticks,why){if(why!=='walk'&&why!=='still')walking=why===undefined&&ticks===10;return new Promise(ok=>{const end=ticks?performance.now()+ticks*20:0;$('num').hidden=why!=='number';let left=ticks*20,last=performance.now(),t=0;
      const done=v=>{wake=null;$('num').hidden=true;clearTimeout(t);ok(v);};
      const look=()=>{const now=performance.now();if(!paused)left-=now-last;last=now;if(paused){t=setTimeout(look,100);return;}if(why!=='walk'&&queue.length)return done(queue.shift());if(ticks&&left<=0)return done(null);if(ticks)t=setTimeout(look,Math.max(4,left));else if(paused)t=setTimeout(look,100);};void end;wake=()=>{if(!paused&&why!=='walk'){clearTimeout(t);look();}};look();});},
  async save(k,t){localStorage.setItem('rabblings.battletech.save.'+k,t);},async load(k){return localStorage.getItem('rabblings.battletech.save.'+k);}};
/* which way from the party to a place on the land (the original's own rule: a slant when neither way is twice the other) */
function towards(p){const dx=p[0]-212,dy=p[1]-100,ax=Math.abs(dx),ay=Math.abs(dy);if(ax<6&&ay<6)return -1;return WAYS.indexOf((dx*2>=ay&&dx>0?1:-dx*2>=ay&&dx<0?-1:0)+','+(dy*2>=ax&&dy>0?1:-dy*2>=ax&&dy<0?-1:0));}
const open=()=>!$('play').hidden&&!paused;
addEventListener('keydown',e=>{if(!open()||e.ctrlKey||e.altKey||e.metaKey)return;const way=KEYS[e.code];if(way&&/^(Arrow|Numpad|Key)/.test(e.code)){held.set(e.code,way);if(!e.repeat||!walking)push({key:NAME[e.code]||e.key,way:WAYS.indexOf(way.join())});e.preventDefault();return;}
  if(e.code==='Space')push({key:' '});else if(NAME[e.code]||e.key==='Enter')push({key:'Enter'});else if(/^(Backspace|Escape|[0-9]|[a-zA-Z])$/.test(e.key))push({key:e.key});else return;e.preventDefault();});
addEventListener('keyup',e=>held.delete(e.code));addEventListener('blur',()=>{held.clear();point=null;});
const box=$('view'),spot=e=>{const a=F.at(e.clientX,e.clientY);return [a.x,a.y];};
box.addEventListener('contextmenu',e=>e.preventDefault());
box.addEventListener('pointerdown',e=>{if(!F||!open())return;e.preventDefault();if(e.button===2){push({key:' '});return;}const p=spot(e);if(walking&&p[0]>=104){point=p;box.setPointerCapture(e.pointerId);if(towards(p)<0)push({key:' '});}else push({click:p});});
box.addEventListener('pointermove',e=>{if(point)point=spot(e);});for(const n of ['pointerup','pointercancel'])box.addEventListener(n,()=>{point=null;});
/* the number pad: for a sum, without a keyboard */
for(const k of ['1','2','3','4','5','6','7','8','9','Backspace','0','Enter']){const b=document.createElement('button');b.type='button';b.textContent=k==='Enter'?'OK':k==='Backspace'?'\u232b':k;b.setAttribute('aria-label',k==='Backspace'?'Rub out':b.textContent);b.onclick=()=>{push({key:k});b.blur();};$('num').append(b);}
$('mbtn').onclick=()=>{push({key:' '});$('mbtn').blur();};$('okbtn').onclick=()=>{push({key:'Enter'});$('okbtn').blur();};
function makeMenu(){const pair=SETS.amiga&&SETS.dos;
  MENU=RabMenu.create({game:'battletech',title:'The Crescent Hawk\'s Inception',how:HOW,pause(){paused=true;held.clear();point=null;},resume(){paused=false;if(wake)wake();},settings:pair?[{id:'art',tab:'how',label:'Pictures',type:'choice',options:[['amiga','Amiga'],['dos','DOS']],get:()=>who,set:v=>{use(v);game.repaint();try{localStorage.setItem('rabblings.battletech.art',v);}catch(e){}draw('land');},def:'amiga'}]:[]});
  if(window.RabPad)RabPad.setup({game:'battletech',title:'The Crescent Hawk\'s Inception',menus:['.rab-menu'],touch:{sel:'#touch',display:'flex'},active:()=>open(),
    actions:[['up','North','ArrowUp',['b12','a1-']],['down','South','ArrowDown',['b13','a1+']],['left','West','ArrowLeft',['b14','a0-']],['right','East','ArrowRight',['b15','a0+']],['ok','Choose','Enter',['b0']],['menu','Menu','Space',['b9','b3']],['yes','Yes','KeyY',['b2']],['no','No','KeyN',['b1']]].map(([id,label,key,pad])=>({id,label,key,pad}))});}
})();
