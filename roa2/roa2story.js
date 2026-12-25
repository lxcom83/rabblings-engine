/* Star Trail: the automap, the disk panel with its saved games, hunger and thirst on the page's clock, and the ways the
   story ends. Read from STAR.EXE and checked against the original in DOSBox (FORMATS.md: "The automap", "Hunger and
   thirst", "How the story ends"). Loaded after roa2classic.js; uses the game page's own state. */
(function(){
'use strict';
const WHITE=[255,255,255],DIM=[255,203,162],YELLOW=[255,255,0];
const txt=(f,n)=>evText(f+'.LTX#'+n)||'';
const clean=t=>String(t||'').replace(/\r?\n(?=\S)/g,'@').replace(/\r/g,' ').replace(/\^/g,' ').replace(/[\u00f1\u00f0\u00f2]/g,'');
const fill=(t,...v)=>{let i=0;return clean(t).replace(/%-?l?[ds]/g,()=>String(v[i++]??''));};
const redraw=()=>{psLast=0;};
const close=v=>{const m=CL.m;if(!m)return;CL.m=null;redraw();m.res(v);};
const show=m=>new Promise(res=>{m.res=res;CL.m=m;redraw();});
const pics=new Map();
const aif=n=>{if(!pics.has(n)){let p=null;try{const a=ROA2BATTLE.readAIF(star.get(n));p=PS.gfx.pic(a,a.palette,false);}catch(e){console.warn(n,e);}pics.set(n,p);}return pics.get(n);};
const nvf=n=>{if(!pics.has(n)){let p=[];try{const v=ROA2BATTLE.readNVF(star.get(n));p=v.pictures.map(q=>q&&q.pixels?PS.gfx.pic(q,v.palette,false):null);}catch(e){console.warn(n,e);}pics.set(n,p);}return pics.get(n);};
const everyone=()=>[...getParty(),...(evState.away||[]).flatMap(a=>a.party)];
const inGame=()=>document.body.classList.contains('game')&&!document.body.classList.contains('booting')&&!document.body.classList.contains('creating');

// ---------- what the party has seen of a level ----------
// The square it stands on and the eight round it, as the original's map shows after its first steps.
let seenAt='';
function look(far){if(!built||!built.map)return;const [c,r]=squareAt(player.x,player.z),key=mapKey(level),at=key+c+','+r;if(!far&&at===seenAt)return;seenAt=at;const n=far||1;
  const S2=evState.seen=evState.seen||{},s=S2[key]=S2[key]||{};for(let y=r-n;y<=r+n;y++)for(let x=c-n;x<=c+n;x++)if(x>=0&&y>=0&&x<built.w&&y<built.h)s[y*built.w+x]=1;}
// ---------- the automap ----------
// The parchment (AMAPBACK.AIF) with one 16 x 16 picture a square: the picture's number is the square's own number, out of
// the tile file the level's row in the level table names. The party stands at the middle, in a white frame.
// A click on a square of a town's map takes the party there, if known streets lead to it; below ground only the spell
// Transversalis does that, to any square one can stand on (STAR.EXE, FORMATS.md: "The automap"; TJOLMAR.LTX 37 to 40).
// Like the program, it puts the party there at once: nothing on the way happens. A click takes no time on the clock (ours).
CL.automap=async spell=>{look();const m={type:'map',dx:0,dy:0,spell};for(;;){const to=await show(m);if(!Array.isArray(to))return false;const no=refuse(to,spell);if(no){await CL.say(no,{under:g=>drawMap(g,m)});continue;}
  const C=built.cell*S;CL.anim=null;CL.queue.length=0;player.x=to[0]*C;player.z=to[1]*C;look();redraw();return true;}};
CL.teleport=()=>CL.automap(true);
const free=(x,y)=>x>=0&&y>=0&&x<built.w&&y<built.h&&!built.solid[y*built.w+x]&&(built.map.cells[y*built.w+x]&255)>0;
function refuse([x,y],spell){const line=n=>clean(txt('TJOLMAR',n));if(!spell&&!built.sky)return line(37);if(!free(x,y))return line(40);if(spell)return '';
  const seen=(evState.seen||{})[mapKey(level)]||{},[c,r]=squareAt(player.x,player.z),w=built.w,done=new Set([r*w+c]),q=[[c,r]];
  for(const [a,b] of q){if(a===x&&b===y)return '';for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=a+dx,Y=b+dy,k=Y*w+X;if(!done.has(k)&&free(X,Y)&&seen[k]){done.add(k);q.push([X,Y]);}}}
  return line(38);}
const squareOn=(m,x,y)=>{const [c,r]=squareAt(player.x,player.z);return [c-m.dx+Math.floor((x-160)/16),r-m.dy+Math.floor((y-128)/16)];};
function drawMap(g,m){const bg=aif('AMAPBACK.AIF');bg?g.put(bg,0,0):g.clear([165,125,90]);const T=nvf(level.tiles||'CITYPART.NVF'),[c,r]=squareAt(player.x,player.z),s=(evState.seen||{})[mapKey(level)]||{};
  for(let y=0;y<built.h;y++)for(let x=0;x<built.w;x++){if(!s[y*built.w+x])continue;const X=160+16*(x-c+m.dx),Y=128+16*(y-r+m.dy);if(X<4||X>302||Y<48&&X>60&&X<290||Y<4||Y>182)continue;const p=T[built.map.cells[y*built.w+x]&255];if(p)g.put(p,X,Y);}
  const X=160+16*m.dx,Y=128+16*m.dy;if(X>=0&&X<304&&Y>=0&&Y<184){g.fill(X,Y,16,1,WHITE);g.fill(X,Y+15,16,1,WHITE);g.fill(X,Y,1,16,WHITE);g.fill(X+15,Y,1,16,WHITE);
    const d=((Math.round(-player.yaw/(Math.PI/2))%4)+4)%4,tip=[[7,2],[12,7],[7,12],[2,7]][d];g.fill(X+7,Y+7,2,2,[255,0,0]);g.fill(X+tip[0],Y+tip[1],2,2,[255,0,0]);}
  g.text(CL.levelName(),84,14,YELLOW,196);const l=placeLinks.find(l=>l.x===c&&l.y===r);if(l)g.text(String(l.name||'').replace(/[<>]/g,''),84,24,WHITE,196);}

// ---------- the disk panel (DISKMENU.AIF at 10,41) ----------
const SLOTS='roa2-saves',MAX=20;
// new heroes from the temple: the hero screen opens over the game; whoever is made there waits in the temple
CL.makeHeroes=()=>new Promise(res=>{const box=$('groster');box.classList.add('on');const back=()=>{box.classList.remove('on');box.innerHTML='';redraw();res();};
  RabRoster.open(box,ROA2ROSTER.adapter({rules,modPortraits:()=>modPortraits,ready:heroes.filter(h=>h.from==='ready-made'),figures:()=>artFigs,heads:()=>artHeads,skillTests:()=>skillTests,level:()=>gameLevel,onLevel:()=>{},back,
    begin:list=>{const inP=new Set(everyone().map(h=>h.name));for(const h of list)if(!inP.has(h.name)&&!(evState.benched||[]).some(x=>x.name===h.name))(evState.benched=evState.benched||[]).push(JSON.parse(JSON.stringify(h)));back();}}));});
const readSlots=()=>{try{const o=JSON.parse(localStorage.getItem(SLOTS)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}catch(e){return {};}};
const names=()=>Object.keys(readSlots()).sort((a,b)=>String(readSlots()[b].saved||'').localeCompare(String(readSlots()[a].saved||'')));
function writeSlot(name,g){const o=readSlots();Object.defineProperty(o,name,{value:g,enumerable:true,configurable:true,writable:true});try{localStorage.setItem(SLOTS,JSON.stringify(o));return true;}catch(e){return false;}}
const PX=10,PY=41;
function drawDisk(g,m){const p=aif('DISKMENU.AIF');if(p)g.put(p,PX,PY);m.names.slice(m.top,m.top+10).forEach((n,i)=>{const y=PY+20+8*i,on=m.top+i===m.sel;if(on)g.fill(PX+20,y-1,56,9,[90,20,20]);g.text(n,PX+22,y,on?YELLOW:WHITE,54);});
  const s=readSlots()[m.names[m.sel]];if(s){const L=[m.names[m.sel],new Date(s.saved).toLocaleString(),String(s.town||s.map||''),(s.party||[]).map(h=>h.name).join(', ')];let y=PY+20;for(const [i,t] of L.entries())for(const row of g.font.wrap(clean(t),160).slice(0,2)){g.text(row,PX+110,y,i?WHITE:YELLOW,164);y+=8;}}
  else g.font.wrap(clean(txt('DISKMENU',19)).split('@')[0],160).forEach((r,i)=>g.text(r,PX+110,PY+20+8*i,WHITE,164));
  if(m.hint)g.text(m.hint,PX+110,PY+59,DIM,164);}
const zone=(x,y)=>{x-=PX;y-=PY;if(x<0||y<0||x>=300||y>=120)return 'out';if(x>=19&&x<78&&y>=18&&y<102)return 'list';if(x>=18&&x<78&&y<18)return x<48?'up':'pgup';if(x>=18&&x<78&&y>=102)return x<48?'down':'pgdn';
  if(y>=72&&y<116){if(x>=87&&x<118)return 'new';if(x>=120&&x<184)return 'load';if(x>=186&&x<250)return 'save';if(x>=251&&x<291)return 'quit';}return '';};
const HINTS={new:6,load:7,save:8,quit:12};
async function saveAs(m){if(!everyone().length){await CL.say(txt('DISKMENU',20),{under:m.under});return;}
  let name=await ask(m,txt('DISKMENU',0));name=String(name||'').trim().slice(0,16);if(!name)return;const o=readSlots();
  if(o[name]){if(await list(m,fill(txt('DISKMENU',24),name))!==0)return;}else if(Object.keys(o).length>=MAX){await CL.say(txt('DISKMENU',13),{under:m.under});return;}
  const g=saveGame();if(!g)return;g.town=CL.levelName();const ok=writeSlot(name,g);await CL.say(ok?fill(txt('DISKMENU',9),name):'This browser has no room left for another saved game. Erase one first.',{under:m.under});m.names=names();m.sel=Math.max(0,m.names.indexOf(name));}
const ask=(m,t)=>{const p=CL.input(t);CL.m.under=m.under;return p;};
const list=(m,t)=>CL.list(t,[txt('GLOBLTXT',446)||'Yes',txt('GLOBLTXT',447)||'No'],{under:m.under});
CL.disk=async()=>{const m={type:'disk',names:names(),sel:0,top:0};m.under=g=>drawDisk(g,m);
  for(;;){const v=await show(m);const name=m.names[m.sel];
    if(v==='out'||v==null)return;
    if(v==='save'||v==='new'){await saveAs(m);continue;}
    if(v==='load'){if(!name)continue;if(await list(m,fill(txt('DISKMENU',23),name))!==0)continue;const g=readSlots()[name];if(!loadGame(g)){await CL.say('This saved game was made by another version of the engine (version '+(g&&g.version)+') and cannot be opened. It has been kept.',{under:m.under});continue;}seenAt='';return new Promise(()=>{});}
    if(v==='quit'){const i=await CL.list(txt('DISKMENU',4),[fill(txt('DISKMENU',12)),fill(txt('DISKMENU',11)),'Save to a file','Open a saved file','More (heroes, items, options, keys)',fill(txt('DISKMENU',10))],{under:m.under});
      if(i===0){if(await list(m,txt('DISKMENU',1))===0){toMenu();return;}}
      else if(i===1&&name){if(await list(m,fill(txt('DISKMENU',3),name))===0){const o=readSlots();delete o[name];localStorage.setItem(SLOTS,JSON.stringify(o));m.names=names();m.sel=Math.min(m.sel,Math.max(0,m.names.length-1));}}
      else if(i===2)exportSave();else if(i===3){importSave(m);}
      else if(i===4){return CL.more();}else if(i===5)return;}}};
// a saved game as a file, out and in: a backup, and a way between devices
function exportSave(old){const g=old&&old.party?old:saveGame();if(!g)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({game:'star-trail',...g,town:g===old?g.town:CL.levelName()},null,1)],{type:'application/json'}));a.download='star-trail-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
async function readSave(file){const g=JSON.parse(await file.text().then(t=>t||'null'));if(!g||g.version!==1||!Array.isArray(g.party)||!g.party.length)throw new Error('it is not a Star Trail saved game this version can read');
  const n=file.name.replace(/\.json$/i,'').slice(0,16);if(!goodSave(g))throw new Error('it is damaged');if(names().length>=MAX)throw new Error('there are '+MAX+' saved games already, erase one first');
  let k=n;for(let i=2;names().includes(k);i++)k=n.slice(0,13)+' '+i;if(!writeSlot(k,g))throw new Error('this browser has no room left');return k;}
function importSave(m){const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=async()=>{const file=f.files[0];if(!file)return;try{const k=await readSave(file);m.names=names();m.sel=Math.max(0,m.names.indexOf(k));m.hint=k+' added';}catch(e){m.hint='Not opened: '+(e.message||e);}redraw();};f.click();}
// the same saved games for the Rabblings menu (roa2menu.js)
CL.saves={max:MAX,names,read:readSlots,write:writeSlot,remove(n){const o=readSlots();delete o[n];try{localStorage.setItem(SLOTS,JSON.stringify(o));}catch(e){}},town:()=>CL.levelName(),toFile:exportSave,fromFile:readSave};
function toMenu(){CL.cancel();MIX.stopMusic();running=false;document.body.classList.add('booting');try{$('gcont').hidden=!localStorage.getItem('roa2-lab-save');}catch(e){}}

// ---------- hunger and thirst on the clock ----------
const hourNow=()=>Math.floor((evState.clock==null?485:evState.clock)/60);
const phrase=o=>o.kind==='eat'?o.who.name+' eats: '+o.name+(o.from!==o.who?' from '+o.from.name:'')+'.':o.kind==='drink'?o.who.name+' drinks: '+o.name+(o.from!==o.who?' from '+o.from.name:'')+'.':o.kind==='hungry'?o.who.name+' is starving!':o.who.name+' is dying of thirst!';
// poisons move on every five minutes and burning lights every fifteen (roa2poison.js); what they say waits for a quiet moment
const told=[];let toldFor=null;
// news belongs to one game: another party's is dropped
const mine=()=>{if(toldFor!==evState){told.length=0;toldFor=evState;}};
window.bodyNews=()=>{mine();return told.splice(0).slice(-6);};
function body(){mine();const c=evState.clock==null?485:evState.clock,five=Math.floor(c/5),quarter=Math.floor(c/15);if(evState.fives==null||five<evState.fives){evState.fives=five;evState.quarters=quarter;return;}
  const n=Math.min(4320,five-evState.fives),q=quarter-(evState.quarters==null?quarter:evState.quarters);evState.fives=five;evState.quarters=quarter;if(!n)return;
  const all=everyone();for(const x of ROA2POISON.pass(all,n))told.push(clean(txt('POISON',x.line)).replace('%s',x.line===4||x.line===6||x.line===8||x.line===9||x.line===10||x.line===44?x.who.name:x.who.name+"'s").replace(/%s/g,x.who.name).replace('%d',x.by));
  ROA2POISON.burn(all,q);}
function needs(asleep){body();const n=hourNow();if(evState.needHour==null||n<evState.needHour){evState.needHour=n;return [];}const d=Math.min(240,n-evState.needHour);if(!d)return [];evState.needHour=n;
  const out=[];for(const p of [getParty(),...(evState.away||[]).map(a=>a.party)])out.push(...ROA2NEEDS.pass(p,d,rules.items,{asleep}));
  if(out.length&&typeof psSay==='function')psSay(phrase(out.find(o=>/ry|ty/.test(o.kind))||out[out.length-1]));days();return out;}
window.passNeeds=needs;
// time that passes without hunger: a new game's opening, a prison's own meals
window.skipNeeds=()=>{evState.needHour=hourNow();evState.fives=null;body();};
// In Lowangen the stolen Stone is out of reach after twelve midnights (DS:0xd5e, s99:345): the game is lost.
function days(){const d=Math.floor((evState.clock==null?485:evState.clock)/1440),V=evState.vars=evState.vars||{};if(evState.midnight==null)evState.midnight=d;const n=d-evState.midnight;evState.midnight=d;if(n<=0)return;
  if(evState.flags.includes('lowangen stone stolen')){if(holds(279)){V['stone days']=0;return;}if(mapKey(level)==='LOWANGEN'){V['stone days']=(V['stone days']||0)+n;if(V['stone days']>=12)lose('stone');}}}
const holds=id=>everyone().some(h=>h.items.some(x=>x.item===id));   // 279 the Salamander Stone, 252 its imitation

// ---------- the ends of the story ----------
let over=false;
// each frame: has the clock moved on, has the party walked, does anybody still stand
function watch(){requestAnimationFrame(watch);if(!rules||!level||!built||over||!inGame())return;if(!townParty||!townParty.length)return;
  look();if(evRun||battle)return;needs(false);
  mine();if(told.length&&running&&!CL.busy()&&!trip){const t=told.splice(0);
    // the full 3D view has no message box of the original's
    if(!psOn()){toast(t.slice(-6).join(' '),4000+1500*Math.min(6,t.length));return;}
    running=false;(async()=>{for(const x of t.slice(-6))await CL.say(x);if(!CL.place&&!evRun&&!battle&&!over)running=true;})();return;}
  const P=getParty();if(P.every(h=>h.life<=0)){const A=evState.away||[],k=A.findIndex(a=>a.party.some(h=>h.life>0));if(k<0){lose('dead');return;}}
  const ing=everyone().find(h=>h.npc===2);if(ing&&ing.life<=0&&evState.flags.includes('final3 last battle'))lose('ingramosch');}
requestAnimationFrame(watch);
function screenOver(){over=true;CL.cancel();running=false;if(trip)trip=null;try{closeTravel();}catch(e){}$('place').hidden=true;running=false;}
// SEQUENCE.LTX 45-48, and GAMEOVER.XMI (the program's song 34). The words for a party that simply dies are OURS.
async function lose(how){if(over)return;screenOver();SND.song('GAMEOVER');
  const T={stone:[holds(252)?45:48,46],ingramosch:[47,46]}[how];
  await cards(T?T.map(n=>clean(txt('SEQUENCE',n))):['The last of your heroes has fallen.@@The Salamander Stone will not be delivered.']);over=false;MIX.stopMusic();toMenu();}
// The closing films (OUTRO01-09.FLI) one after the other, each with its text of OUTRO.LTX (0-8) in the box the program
// gives it, then the last page (10). Line 9 comes first when the party left the vault split up.
const CAPTION=[[0,5,160],[5,15,310],[100,5,210],[5,5,310],[165,5,155],[5,0,200],[5,5,310],[170,7,140],[95,5,140]];
async function won(){if(over)return;const split=(evState.away||[]).length>0;screenOver();evState.flags.push('game won');
  if(split)await cards([clean(txt('OUTRO',9))]);SND.song('OUTRO');
  const box=$('films'),c=$('fcanvas'),x=c.getContext('2d'),st={next:false,all:false};box.classList.add('on');box.querySelector('.skip').textContent='Click for the next scene, Esc to skip';
  const key=e=>{e.preventDefault();e.stopPropagation();if(e.key==='Escape')st.all=true;st.next=true;};addEventListener('keydown',key,true);box.onclick=()=>{st.next=true;};
  for(let i=0;i<9&&!st.all;i++){st.next=false;await scene(c,x,'OUTRO0'+(i+1),clean(txt('OUTRO',i)),CAPTION[i],st);}
  removeEventListener('keydown',key,true);box.onclick=null;box.classList.remove('on');box.querySelector('.skip').textContent='Click or press a key to skip';
  await cards([clean(txt('OUTRO',10))]);over=false;MIX.stopMusic();toMenu();}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let face=null;const font=()=>face||(face=ROA2SCENE.font(star));
function words(img,W,t,x,y,w){const F=font(),ln=F.wrap(t,w);ln.forEach((r,i)=>{for(const [dx,dy] of [[1,1],[1,0],[0,1],[-1,0],[0,-1]])F.draw(img.data,W,r,x+dx,y+8*i+dy,[0,0,0]);F.draw(img.data,W,r,x,y+8*i,WHITE);});}
async function scene(c,x,name,text,[tx,ty,tw],st){let f=null;try{const b=films&&films.get(name+'.FLI');if(b&&b.length>128)f=ROA2MEDIA.openFli(b);}catch(e){}
  c.width=320;c.height=200;const img=x.createImageData(320,200),paint=fr=>{if(fr){const p=fr.pixels,pal=fr.palette;for(let i=0,j=0;i<64000;i++,j+=4){const k=p[i]*3;img.data[j]=pal[k];img.data[j+1]=pal[k+1];img.data[j+2]=pal[k+2];img.data[j+3]=255;}}else for(let j=0;j<img.data.length;j+=4){img.data[j]=img.data[j+1]=img.data[j+2]=0;img.data[j+3]=255;}
    words(img,320,text,tx,ty,tw-4);x.putImageData(img,0,0);};
  const t0=performance.now(),read=Math.max(5000,text.length*70);let n=0,done=!f;if(!f)paint(null);
  while(!st.next&&(!done||performance.now()-t0<read)){if(!done){const fr=f.next();if(!fr)done=true;else{paint(fr);n++;await wait(Math.max(0,t0+n*f.delay-performance.now()));continue;}}await wait(50);}}
// plain pages of text on black, a click or a key for each
async function cards(pages){const box=$('films'),c=$('fcanvas'),x=c.getContext('2d');c.width=320;c.height=200;box.classList.add('on');
  for(const t of pages){const img=x.createImageData(320,200);for(let j=3;j<img.data.length;j+=4)img.data[j]=255;const F=font(),ln=F.wrap(t,270);ln.forEach((r,i)=>F.draw(img.data,320,r,Math.round(160-F.width(r)/2),Math.round(100-4*ln.length+8*i),WHITE));x.putImageData(img,0,0);
    await wait(300);await new Promise(res=>{const go=e=>{if(e){e.preventDefault&&e.preventDefault();e.stopPropagation&&e.stopPropagation();}removeEventListener('keydown',go,true);box.onclick=null;res();};addEventListener('keydown',go,true);box.onclick=go;});}
  box.classList.remove('on');}
window.ROA2STORY={won,lose,needs,look,cards,over:()=>over};

// ---------- the new screens inside the Classic play screen ----------
const draw0=CL.draw,click0=CL.click,key0=CL.key,move0=CL.move;
CL.draw=g=>{const m=CL.m;if(m&&m.type==='map')return drawMap(g,m);if(m&&m.type==='disk')return drawDisk(g,m);return draw0(g);};
function press(m,z){if(z==='list')return;if(z==='up')m.top=Math.max(0,m.top-1);else if(z==='down')m.top=Math.min(Math.max(0,m.names.length-10),m.top+1);else if(z==='pgup')m.top=Math.max(0,m.top-10);else if(z==='pgdn')m.top=Math.min(Math.max(0,m.names.length-10),m.top+10);else if(z)close(z);redraw();}
CL.click=(x,y,right)=>{const m=CL.m;if(m&&m.type==='map'){CL.mouse=[x,y];if(right){close();return true;}if(x<40)m.dx++;else if(x>280)m.dx--;else if(y<48)m.dy++;else if(y>180)m.dy--;else{const to=squareOn(m,x,y),at=squareAt(player.x,player.z);close(to[0]===at[0]&&to[1]===at[1]?null:to);}redraw();return true;}
  if(m&&m.type==='disk'){CL.mouse=[x,y];if(right){close('out');return true;}const z=zone(x,y);if(z==='list'){const k=m.top+Math.floor((y-PY-20)/8);if(k>=0&&k<m.names.length)m.sel=k;redraw();}else press(m,z);return true;}
  return click0(x,y,right);};
CL.move=(x,y)=>{const m=CL.m;if(m&&m.type==='disk'){const z=zone(x,y),h=HINTS[z]!=null?clean(txt('DISKMENU',HINTS[z])):'';if(h!==m.hint&&(h||!/added|Not opened/.test(m.hint||''))){m.hint=h;redraw();}CL.mouse=[Math.round(x),Math.round(y)];return;}move0(x,y);};
CL.key=e=>{const m=CL.m,k=e.key;if(m&&m.type==='map'){const d={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[k];if(d){m.dx+=d[0];m.dy+=d[1];redraw();}else if(k==='Escape'||k==='Enter'||k===' '||k==='Tab')close();return true;}
  if(m&&m.type==='disk'){const n=m.names.length;if(k==='ArrowUp')m.sel=Math.max(0,m.sel-1);else if(k==='ArrowDown')m.sel=Math.min(Math.max(0,n-1),m.sel+1);else if(k==='Enter'||/^l$/i.test(k))close('load');else if(/^s$/i.test(k)||/^n$/i.test(k))close('save');else if(k==='Escape')close('out');
    if(m.sel<m.top)m.top=m.sel;if(m.sel>=m.top+10)m.top=m.sel-9;redraw();return true;}
  return key0(e);};
// the disk icon opens the original's panel; what the engine adds stays one step further (its skull, or the M key)
CL.more=CL.menu;
const wrap=async f=>{const keep=CL.place;if(!keep){CL.place={};running=false;}try{await f();}finally{if(!keep&&!over&&inGame()){CL.place=null;running=true;}redraw();}};
CL.menu=()=>wrap(CL.disk);
const act0=CL.act;CL.act=async id=>{if(id==='automap')return wrap(CL.automap);if(id==='disk')return CL.menu();return act0(id);};
})();
