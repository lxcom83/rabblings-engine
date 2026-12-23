// ---------- the lab's story box, travel map, signposts and harbours ----------
// Shows what the scripts of roa1travel.js and roa1events.js ask for: a picture, a head, a text and answers.
'use strict';
let CX=null,filmOn=null,journey=null,wantHalt=false,answer=null,storyOn=false,mapArt=null;
const telling=()=>storyOn;
const sceneTables=()=>V1.findTravel(G.exe);
const V1=ROA1TRAVEL,E1=ROA1EVENTS,TK=ROA1TALKS,DG=ROA1DUNGEONS,EN=ROA1ENDINGS;
function context(){if(CX&&CX.arc===G.arc){CX.state=S;return CX;}
  CX={arc:G.arc,state:S,items,places:T,heroes:HT,magic:MT,travel:sceneTables(),tracks:V1.readTracks(G.arc),texts,ui:UI,rnd:Math.random,events:E1,finale:e=>EN.finale(CX,e),talks:TK.findTalks(G.exe,G.arc),
    talk:(f,p)=>TK.talk(CX,f,p),ruin:c=>TK.ruin(c),informer:n=>TK.informer(CX,n),swafnild:c=>TK.harbour(c),here:G,armours:BT.armours,companion:n=>{if(S.heroes.some(h=>h.npc))TK.part(CX,31);TK.join(CX,n);},showMap:()=>TK.showMap(CX)};
  CX.chests=DG.findChests(G.exe,CX.talks.base,CX.talks.first);(CX.talks.daspota||[]).forEach((h,i)=>{CX.travel.heaps['daspota'+(i+1)]=h;});return CX;}

// ---------- pictures ----------
function paintStage(){const c=$('stage').getContext('2d'),o=paintStage.off=paintStage.off||document.createElement('canvas');c.imageSmoothingEnabled=false;
  const put=(v,x,y,w,h)=>{o.width=v.w;o.height=v.h;o.getContext('2d').putImageData(new ImageData(R.toRGBA(v),v.w,v.h),0,0);c.drawImage(o,0,0,v.w,v.h,x,y,w,h);};
  if(filmOn){const f=filmOn;$('stage').width=f.film.w;$('stage').height=f.film.h;put({w:f.film.w,h:f.film.h,pixels:f.pixels,palette:f.film.palette},0,0,f.film.w,f.film.h);return;}
  mapArt=mapArt||V1.readMap(G.arc);$('stage').width=640;$('stage').height=400;c.imageSmoothingEnabled=false;put(mapArt,0,0,640,400);
  if(journey){c.lineWidth=3;c.strokeStyle='#d8402c';c.setLineDash([5,4]);c.beginPath();journey.done.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x*2+1,y*2+1));c.stroke();c.setLineDash([]);
    const p=journey.at;if(p){c.fillStyle='#fff';c.strokeStyle='#000';c.lineWidth=2;c.beginPath();c.arc(p[0]*2+1,p[1]*2+1,6,0,7);c.fill();c.stroke();}}
  else if(mapArt.town){const t=context().travel.towns[mapArt.town-1];c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(t.x*2+1,t.y*2+1,8,0,7);c.stroke();}}
// Parts of a picture move on their own clocks: each step is a frame and how long it stays, in units of 22 ms.
function startFilm(n){if(filmOn&&filmOn.n===n)return;const film=R.readFilm(G.arc,n);filmOn={n,film,pixels:film.pixels.slice(),parts:film.parts.map(p=>({p,at:-1,dir:1,next:0}))};paintStage();}
setInterval(()=>{const f=filmOn;if(!f||$('scene').hidden||document.hidden)return;const now=performance.now();let dirty=false;
  for(const s of f.parts){if(!s.p.steps.length||now<s.next)continue;s.at+=s.dir;if(s.at>=s.p.steps.length){if(s.p.back){s.dir=-1;s.at=Math.max(0,s.at-2);}else s.at=0;}if(s.at<=0){s.at=0;s.dir=1;}
    const t=s.p.steps[s.at],q=s.p.frames[t.frame];s.next=now+Math.max(20,t.time*22);if(!q)continue;for(let y=0;y<s.p.h;y++)f.pixels.set(q.subarray(y*s.p.w,(y+1)*s.p.w),(s.p.y+y)*f.film.w+s.p.x);dirty=true;}
  if(dirty)paintStage();},40);
function showHead(v){const b=v&&v.head!==undefined?R.readHead(G.arc,v.head):null;$('head').hidden=!b;$('headname').textContent=v&&v.name?title(v.name):'';if(!b)return;const p=headColours();
  $('head').getContext('2d').putImageData(new ImageData(R.toRGBA({w:32,h:32,pixels:b,palette:p}),32,32),0,0);}

// ---------- questions ----------
// The torn treasure map: the pieces found lie where they belong
function paintTreasure(){filmOn=null;const c=$('stage').getContext('2d'),set=R.openNVF(G.arc.get('SKARTE.NVF')),{pal}=palFor('SKARTE.NVF',set),at=context().talks.pieces||[],M1=S.maps||{};$('stage').width=640;$('stage').height=400;c.imageSmoothingEnabled=false;c.fillStyle='#000';c.fillRect(0,0,640,400);
  const o=document.createElement('canvas');for(let i=0;i<10;i++){if(i<9?!M1[i]:M1[6])continue;const p=set.get(i);if(!at[i]||!p)continue;o.width=p.w;o.height=p.h;o.getContext('2d').putImageData(new ImageData(R.toRGBA({w:p.w,h:p.h,pixels:p.pixels,palette:pal}),p.w,p.h),0,0);c.drawImage(o,0,0,p.w,p.h,at[i].x*2,at[i].y*2,p.w*2,p.h*2);}}
// A picture of the whole screen; films fade in from black
function paintArt(a,light=1){const st=$('stage');st.width=a.w;st.height=a.h;const d=R.toRGBA(a);if(light<1)for(let i=0;i<d.length;i++)if((i&3)!==3)d[i]*=light;st.getContext('2d').putImageData(new ImageData(d,a.w,a.h),0,0);}
async function showArt(a){if(a.fade&&+$('fspeed').value)for(let i=1;i<16;i++){paintArt(a,i/16);await nap(35);}paintArt(a);}
function box(text,options,view){storyOn=true;$('scene').hidden=false;$('play').hidden=true;$('stext').hidden=false;
  if(view&&view.art){filmOn=null;if(box.art!==view.art)void showArt(view.art);box.art=view.art;}else if(view&&view.treasure)paintTreasure();else if(view&&view.ani)startFilm(view.ani);else if(journey||view&&view.map||!filmOn||!view){filmOn=null;if(mapArt)mapArt.town=view&&view.town||0;else{mapArt=V1.readMap(G.arc);mapArt.town=view&&view.town||0;}paintStage();}
  if(view&&view.music&&window.playSong)playSong(view.music);
  if(!journey&&!(view&&(view.art||view.ani||view.treasure||view.map||view.town))){filmOn=null;draw();const o=$('stage');o.width=208;o.height=135;o.getContext('2d').drawImage($('view'),0,0);}
  showHead(view);$('stext').textContent=pretty(text);$('sopts').innerHTML='';drawParty();
  return new Promise(done=>{answer=done;for(const [label,value] of options){const b=document.createElement('button');b.textContent=pretty(label);b.onclick=()=>{answer=null;$('sopts').innerHTML='';done(value);};$('sopts').append(b);}if(window.placeTold)placeTold();const b=$('sopts').querySelector('button');if(b)b.focus({preventScroll:true});});}
const UI={
  ask:(text,options,view)=>box(text,options.map((o,i)=>[o,i]),view),say:(text,view)=>box(text,[['Go on',0]],view),yes:(text,view)=>box(text,[['Yes',true],['No',false]],view),
  hero:(text,list)=>box(text,[...list.map(h=>[P.shown(h),h]),['Nobody',null]],null),
  number(text,min,max){const r=box(text,[],null);const i=document.createElement('input');i.type='number';i.min=min;i.max=max;i.value=min;const b=document.createElement('button');b.textContent='Agree';const done=answer;b.onclick=()=>{$('sopts').innerHTML='';done(Math.max(min,Math.min(max,Math.trunc(+i.value)||0)));};i.onkeydown=e=>{if(e.key==='Enter')b.click();};$('sopts').append(i,b);i.focus();return r;},
  word(text){const r=box(text,[],null),i=document.createElement('input'),b=document.createElement('button'),done=answer;b.textContent='Say it';b.onclick=()=>{$('sopts').innerHTML='';done(i.value);};i.onkeydown=e=>{if(e.key==='Enter')b.click();};$('sopts').append(i,b);i.focus();return r;},
  // pictures one after the other; a click or a key goes on to the next
  async film(frames){if(frames==='hyggelik')frames=EN.hyggelik(G.arc,G.exe);if(!frames||!frames.length)return;const back=storyOn;storyOn=true;filmOn=null;$('scene').hidden=false;$('play').hidden=true;$('stext').textContent='';$('sopts').innerHTML='';showHead(null);const slow=+$('fspeed').value>0;let skip=false;const b=document.createElement('button');b.textContent='Skip';b.onclick=()=>{skip=true;};$('sopts').append(b);
    for(const f of frames){if(skip)break;if(slow)await showArt(f);else paintArt(f);await nap(slow?f.ms:1);}$('sopts').innerHTML='';if(!back)endScene();},
  // the bearer may still pass the sword on or change armour: the hero sheets below stay open for it
  async prepare(h){tab('Heroes');await box(P.shown(h)+' carries GRIMRING and will fight the duel. Open the heroes below to change arms and armour or to hand the sword to another hero.',[['Begin the duel',0]],{head:44});},
  async fight(n,o){const at=journey,intro=G.kind==='dungeon'&&!at&&DG.introOf(context(),n);if(intro)await UI.say(intro);const r=await storyBattle(n,o);$('scene').hidden=!storyOn;$('play').hidden=true;journey=at;filmOn=null;if(r.won&&G.kind==='dungeon')DG.wonIn(context(),n);if(storyOn)paintStage();return r;},
  travel(info){journey=info?{...info,done:[],at:null}:null;$('walkbar').hidden=!info;if(info){storyOn=true;$('scene').hidden=false;$('play').hidden=true;filmOn=null;wantHalt=false;$('halt').hidden=!!info.sea;}},
  async step(p){journey.done.push([p.x,p.y]);journey.at=[p.x,p.y];filmOn=null;const ms=+$('tspeed').value,L=journey.track.length;
    if(ms||p.at%40===0){showHead(null);$('stext').textContent=(journey.sea?'At sea to ':'On the road to ')+title(texts[235+(p.turned?journey.from:journey.to)]||'the other side of the forest')+'.\n'+p.mile.toFixed(0)+' of '+journey.length+' miles.';$('sopts').innerHTML='';if(ms||p.at===0)paintStage();drawParty();await nap(ms?Math.max(8,ms*60/Math.max(30,L)):0);}},
  halt(){const v=wantHalt;wantHalt=false;return v;},
  // the script goes on when the player leaves the house
  inn:(town,index)=>house({kind:'inn',index,x:0,y:0,name:'Wayside inn'}),temple:index=>house({kind:'temple',index,x:0,y:0,name:''}),
  tavern:index=>house({kind:'tavern',index,x:0,y:0,name:'Tavern'}),shop:index=>house({kind:'shop',index,x:0,y:0,name:'Goods',open:true}),smith:index=>house({kind:'smith',index,x:0,y:0,name:'Smithy',open:true}),healer:index=>house({kind:'healer',index,x:0,y:0,name:'Healer',open:true}),
};
let evening=false;
function house(p){return new Promise(done=>{const was=journey;$('scene').hidden=true;if(!visit(p)||$('place').hidden){$('scene').hidden=false;return UI.say($('say').textContent||'The door is shut.').then(done);}
  const wait=setInterval(()=>{if($('place').hidden&&!evening&&!BF){clearInterval(wait);journey=was;$('scene').hidden=false;$('play').hidden=true;done();}},60);});}
$('halt').onclick=()=>{wantHalt=true;};
function endScene(){storyOn=false;journey=null;filmOn=null;answer=null;$('scene').hidden=true;$('walkbar').hidden=true;if(!BF&&$('place').hidden)$('play').hidden=false;}
// The end of the party. The lab lets the player go on from the last save or with a new party.
async function gameOver(){$('sopts').innerHTML='';const art=S.over!=='late'&&EN.skull(G.arc);if(S.over!=='late'&&window.playSong)playSong('VICTORY.XMI');await UI.say('The adventure ends here. Load a saved game or start with a new party.',art?{art}:null);endScene();S.over=false;startParty();enter('town',NEW_GAME.town,NEW_GAME);}
// Does what a road or a voyage came to: another town, a dungeon, or nothing.
async function came(r){if(S.late&&!S.over){await EN.late(context());S.over='late';}
  if(S.finished){S.finished=false;$('savebtn').onclick();endScene();await UI.say('This is the end of the Blade of Destiny. The heroes are saved, ready for Star Trail.',{ani:1});endScene();startParty();enter('town',NEW_GAME.town,NEW_GAME);return;}
  if(S.over||r.over||!P.fit(S).length)return gameOver();if(r.stay){endScene();draw();return;}endScene();
  if(r.dungeon){S.outside=r.out||{town:S.town||1,x:G.x,y:G.y,dir:G.dir};enter('dungeon',r.dungeon);}else enter('town',r.town,{x:r.x,y:r.y,dir:r.dir});}
async function story(f){if(storyOn)return;try{const r=await f(context());await came(r||{stay:true});}catch(e){console.error(e);endScene();$('err').textContent='This part of the story stopped with an error: '+e.message;draw();}}
// Something that happens in a town. It may end elsewhere: at an informer's door, in another town, or under the ground.
function townStory(f){return story(async c=>{const S0=c.state,at=await f(c);if(S0.over)return {over:true};if(S0.carried){const v=S0.carried;S0.carried=null;return v;}if(S0.enter){const n=S0.enter;S0.enter=0;return {dungeon:n};}
  if(at&&(at.dungeon||at.over))return at;return at&&at.x!==undefined?{town:S0.town,...at}:{stay:true};});}
// An evening in the tavern whose door is open now
async function carouse(){const n=here.index;if(storyOn){evening=true;leave();$('scene').hidden=false;$('play').hidden=true;try{await TK.tavern(context(),n);}finally{evening=false;}}else{leave();await townStory(c=>TK.tavern(c,n));}}
// The door the party has just gone up to; false if there is nothing but its name.
function knock(p){if(!G.exe||!T.skills)return false;S.town=G.map.number;const k=p.kind;if(k==='dungeon'){S.outside={town:G.map.number,x:G.x,y:G.y,dir:G.dir+2&3};enter('dungeon',p.index);return true;}
  const f=S.town===TK.DASPOTA&&p.type>=3&&p.type<=5?c=>TK.daspota(c,p):k==='special'?async c=>{if(await TK.special(c,p.index)===false)await c.ui.say(p.name||'Nobody is here.');}:k==='informer'?c=>TK.informer(c,p.index):k==='citizen'?c=>TK.citizen(c,p.data||undefined)
    :k==='house'||k==='place'?c=>S.town===TK.DASPOTA||(G.dir+p.x+p.y)%2===0?TK.citizen(c):TK.house(c):null;if(!f)return false;townStory(f);return true;}
// After a step in a town: one in a hundred brings somebody along, and a companion may say farewell when a new day has begun.
function stroll(){if(!G.exe||!T.skills||storyOn)return;S.town=G.map.number;if(S.strolled!==S.day){S.strolled=S.day;if(S.heroes.some(h=>h.npc)&&S.companionMonths>0)return void townStory(TK.farewell);}
  if(!$('peace').checked&&Math.random()<.01)townStory(c=>TK.street(c));}
function depart(p){if(!G.exe||!T.skills){say('Travel needs the game\'s program among the files.');return;}S.town=G.map.number;return townStory(c=>p.kind==='signpost'?V1.setOut(c,G.map.number,p.index):V1.harbour(c,G.map.number,p.index));}
// A click on the map tells about the town or the country there.
$('stage').onclick=e=>{if(filmOn||!mapArt||!mapArt.town)return;const r=$('stage').getBoundingClientRect(),[u,v]=e.share||[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height],x=u*320,y=v*200,c=context(),t=R.readTexts(G.arc.get('MAPTEXT.LTX'));
  const i=c.travel.towns.findIndex(p=>Math.abs(p.x-x)<4&&Math.abs(p.y-y)<4),s=c.travel.sights.find(s=>x>=s.x&&x<=s.x2&&y>=s.y&&y<=s.y2);const n=i>=0?i:s?s.line+51:-1;if(n>=0&&t[n])$('stext').textContent=pretty(t[n]);};
// ---------- under the ground ----------
const standing=()=>({kind:G.kind,number:G.map.number,level:G.kind==='dungeon'?G.level:0,x:G.x,y:G.y,dir:G.dir,out:S.outside});
// Whoever acts next: its place may be elsewhere
function takeOver(gone){const to=DG.switchTo(S,standing(),gone);if(!to){say(pretty(texts[36]));return false;}if(to.kind!==G.kind||to.number!==G.map.number)enter(to.kind,to.number,{x:to.x,y:to.y,dir:to.dir,level:to.level});else{Object.assign(G,{x:to.x,y:to.y,dir:to.dir,level:to.level||0});draw();}say('Now: '+P.fit(S).map(P.shown).join(', ')+'.');return true;}
let busy=false;
// Runs one thing that happens in a dungeon and then looks what became of the party.
async function under(f){if(busy||storyOn)return;busy=true;let r=null;try{r=await f(context());}catch(e){console.error(e);$('err').textContent='This part of the dungeon stopped with an error: '+e.message;}finally{busy=false;}
  if(S.late&&!S.over){await EN.late(context());S.over='late';}
  if(S.over)return gameOver();if(storyOn)endScene();
  if(S.leaving){const o=S.leaving;S.leaving=null;enter('town',o.town,{x:o.x===undefined?9:o.x,y:o.y===undefined?9:o.y,dir:o.dir||0});return r;}
  if(!P.fit(S).length){if(!takeOver(true)){return gameOver();}}
  draw();return r;}
const foe=async()=>{const spot=G.map.fightAt(G.level,G.x,G.y);if(!spot||won(spot)||$('peace').checked)return;const t=DG.introOf(context(),spot.fight);if(t)await UI.say(t);if(storyOn)endScene();draw();const r=await new Promise(done=>{const s={...spot,done};if(!battle(spot.fight,s))done({won:true});});if(r.over)S.over=true;if(r.won)DG.wonIn(context(),spot.fight);};
// After a step or a turn: stairs, what the square holds, then whoever waits there
function delve(turned,was){return under(async c=>{G.turned=turned;if(!turned){G.was=was;const st=G.map.stairAt(G.level,G.x,G.y);if(st&&G.map.levels[st.to.level]){Object.assign(G,{level:st.to.level,x:st.to.x,y:st.to.y,dir:st.to.dir});draw();say('You take the stairs to level '+(G.level+1)+'.');}}
  if(T.skills)await DG.arrive(c);if(!turned&&!S.over&&!S.leaving&&P.fit(S).length)await foe();});}
function atDoor(){return under(async c=>{const e=DG.kit(c),free=$('ghost').checked;let r=await DG.door(e,free?'free':undefined);while(r===null){const k=await c.ui.ask('THE DOOR IS LOCKED.',[texts[542],texts[543],texts[544],texts[613]],{place:true});if(k>2)return;r=await DG.door(e,['force','pick','spell'][k])||null;if(!P.fit(S).length)return;}});}
function atChest(){return under(c=>DG.chest(DG.kit(c),G.x+[0,1,0,-1][G.dir],G.y+[-1,0,1,0][G.dir]));}
$('leverbtn').onclick=()=>under(c=>DG.lever(DG.kit(c)));
$('restbtn').onclick=()=>{if(!T.skills)return;(G.kind==='dungeon'?under:townStory)(c=>DG.rest(c,G.kind==='town'));};
$('nextbtn').onclick=()=>{if(!busy&&!storyOn)takeOver();};
$('splitbtn').onclick=()=>under(async c=>{const L=[];for(;;){const left=P.fit(S).filter(h=>!L.includes(h));if(left.length<2||left.filter(h=>!h.npc).length<2&&!L.length){if(!L.length)return UI.say(texts[514]);break;}const h=await UI.hero(texts[515],left.filter(h=>!h.npc));if(!h)break;L.push(h);}if(L.length)DG.split(c,L,standing());});
$('joinbtn').onclick=()=>under(async c=>{if(G.kind==='dungeon'&&await DG.hands(DG.kit(c)))return;if(!DG.merge(S,standing()))await UI.say(texts[516]);});
function groupButtons(){$('splitbtn').hidden=P.fit(S).length<2;$('nextbtn').hidden=!DG.others(S).length;$('joinbtn').hidden=!DG.mergeable(S,standing()).length&&!(G.kind==='dungeon'&&G.map.number===15&&G.level===1&&G.x===8&&DG.others(S).length);$('leverbtn').hidden=!(G.kind==='dungeon'&&DG.leverHere({n:G.map.number,g:G,D:DG.flagsOf(S,G.map.number)}));}
// The orcs' day may come while the party just waits
function tooLate(){setTimeout(()=>{if(S.late&&!S.over&&!storyOn&&!busy&&!BF&&$('place').hidden)void story(async()=>({stay:true}));},0);}
Object.assign(window.lab,{tooLate,under,delve,atDoor,atChest,takeOver,standing,story,townStory,knock,depart,context,UI,endScene,came,telling});
