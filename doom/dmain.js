/* Doom, Doom II and Final Doom in the Rabblings engine: the game page. Our own code.
   An early test, Stage 2 in progress (see ORIGINAL-VS-OURS.md for what matches and what does not): start-up screens,
   the menus, the maps with the game's own textures, moving rooms, things and sprites, pickups, fighting, the status bar,
   the weapon in hand, sounds, music, the automap, saves, and the next map.
   Shared pieces: ui/loadscreen.js, render/view3d.js, audio/mixer.js, mod/yaml.js; import/doom/wad.js and wadmesh.js
   (shared with Ascension's map import); doom/dassets.js for the game's pictures. */
'use strict';
const $=id=>document.getElementById(id);
const DBG=/[?&]debug/.test(location.search);
let LEVELS=null,LINES=null,MON=new Map(),WEAPONS={},C=null,FX=[],RULES=null,THINGS=new Map(),wads=[],A=null,pal=null,game='doom2';

/* ---------- the 320 by 200 screen, drawn in the game's own colours over the 3D view ---------- */
const SW=320,SH=200,scr=new Uint8Array(SW*SH),smask=new Uint8Array(SW*SH);
const sc=$('scr'),sg=sc.getContext('2d'),simg=sg.createImageData(SW,SH);
function clear(){scr.fill(0);smask.fill(0);}
function fill(x,y,w,h,v){for(let j=Math.max(0,y);j<Math.min(SH,y+h);j++)for(let i=Math.max(0,x);i<Math.min(SW,x+w);i++){scr[j*SW+i]=v;smask[j*SW+i]=1;}}
/* draw a picture with its offsets, as the game does: (x, y) is where its offset point goes */
function pic(name,x,y,o){const p=typeof name==='string'?(o&&o.sprite?A.spritePicture(name):A.picture(name)):name;if(!p)return null;const X=x-p.left,Y=y-p.top,flip=o&&o.flip;
  for(let j=0;j<p.h;j++){const sy=Y+j;if(sy<0||sy>=SH)continue;for(let i=0;i<p.w;i++){const k=j*p.w+(flip?p.w-1-i:i);if(!p.mask[k])continue;const sx=X+i;if(sx<0||sx>=SW)continue;scr[sy*SW+sx]=p.px[k];smask[sy*SW+sx]=1;}}
  return p;}
function present(palNo){const P=A.palette(palNo|0),d=simg.data;for(let i=0;i<SW*SH;i++){if(!smask[i]){d[i*4+3]=0;continue;}const c=scr[i]*3;d[i*4]=P[c];d[i*4+1]=P[c+1];d[i*4+2]=P[c+2];d[i*4+3]=255;}sg.putImageData(simg,0,0);}
/* numbers in the status bar's fonts, right-aligned at x */
function num(prefix,n,x,y,o){const s=String(Math.max(0,n|0));for(let i=s.length-1;i>=0;i--){const p=A.picture(prefix+s[i]);if(!p)continue;x-=p.w;pic(p,x+p.left,y+p.top);}if(o&&o.pct){const p=A.picture('STTPRCNT');if(p)pic(p,o.pctX+p.left,y+p.top);}}

/* ---------- the 3D view: the game's window above the status bar, with tall pixels ---------- */
const V=RabView3D.create({parent:$('wrap'),fov:74,near:.05,far:600,fixedCanvas:true,onError:e=>{console.error(e);note('Something went wrong: '+(e.message||e)+'. The game carries on.');}});
const THREE=V.THREE;
/* the 3D window by screen size, as the game sizes it: 11 fills the screen with no status bar, 10 fills above the bar,
   3 to 9 shrink it (32 pixels across a step) in the middle of the space above the bar, with the border picture round it */
function viewRect(){const s=SET?SET.screen:10;if(s>=11)return [0,0,SW,SH];if(s===10)return [0,0,SW,168];const w=s*32,h=Math.floor(s*168/10)&~7;return [(SW-w)>>1,(168-h)>>1,w,h];}
function fit(){V.setBox(4/3);V.setWindow(scene==='play'?{screen:[SW,SH],rect:viewRect(),fovAcross:90}:{screen:[SW,SH],rect:[0,0,SW,SH],fovAcross:90});
  const b=V.box;Object.assign(sc.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'});}
V.onFit(()=>{const b=V.box;if(b)Object.assign(sc.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'});});
let noteT=0;function note(t){$('note').textContent=t;noteT=4;}
/* the game's own messages, top left in its font, for four seconds (when Messages is on) */
let msg='',msgT=0;function say(t){msg=t;msgT=4;}

/* ---------- sound ---------- */
const MIX=RabMixer.create({});let soundOn=true,musicBank=null;
/* music: the game's MUS songs on the shared AdLib chip, with the game's own GENMIDI instruments (audio/mus.js) */
function song(lump,once){if(!A||!A.has(lump))return;if(!musicBank){const g=A.lump('GENMIDI');if(!g)return;try{musicBank=RabMus.readGenmidi(g);}catch(e){return;}MIX.setBank(musicBank);}
  let s;try{s=RabMus.readMus(A.lump(lump));}catch(e){return;}MIX.music(lump,s,false,once);}
const isDoom1=()=>game==='doom'||/^E\dM\d$/.test(mapName);
function mapSong(){if(!LEVELS)return null;const e=/^E(\d)M(\d)$/.exec(mapName),m=/^MAP(\d\d)$/.exec(mapName);if(e)return 'D_E'+e[1]+'M'+e[2];if(m)return LEVELS.music_doom2[+m[1]-1]||null;return null;}
function sfx(name){if(!soundOn||!SET.sfx)return;const k='DS'+name;if(!MIX.has(k)){const s=A&&A.sound(k);if(!s)return;MIX.add(k,s.samples,s.rate);}MIX.play(k,{vol:Math.min(1,.8*SET.sfx/8)});}

/* ---------- loading ---------- */
async function rules(){const T=async f=>{const r=await fetch('../rulesets/doom/'+f);if(!r.ok)throw new Error('The ruleset file '+f+' could not be read.');return RabYaml.parse(await r.text());};
  RULES=(await T('rules.yaml'));const th=await T('things.yaml');THINGS=new Map(th.things.map(t=>[t.id,t]));
  const li=await T('lines.yaml');LINES={};for(const k of ['doors','floors','ceilings','crushers','stairs','lights'])LINES[k]=new Map((li[k]||[]).map(e=>[e.id,e]));LINES.perpetual=new Set(li.perpetual_lifts||[]);LINES.damage=new Map((li.damage_floors||[]).map(e=>[e.special,e.damage]));
  LEVELS=await T('levels.yaml');
  const mo=await T('monsters.yaml');MON=new Map(mo.monsters.map(m=>[m.id,m]));WEAPONS=mo.weapons;RULES.armor_absorb=mo.armor_absorb;}
/* the Classic / Rabblings options (ui/options.js), all Classic until the player chooses, behind the Rabblings badge */
let LOOK=null;const HOW=RabOptions.game('doom',[{k:'textures',name:'Pictures',c:'Original',r:'Sharper',why:'Smooth the stair-steps on walls and monsters while keeping hard edges.'},{...RabWeather.OPTION},{...RabGameLooks.OPTION}],(s,k)=>{if(LOOK)LOOK.show();if((k==='looks'||k===null)&&RabGameLooks.current)RabGameLooks.current.choose(s.looks==='r');});
LOOK=V.lookRows(HOW,{game:'doom'});V.onLook(l=>{if(LIGHT)LIGHT.setLook(l);});
RabLoad.create({box:$('loadbox'),game:'doom',discs:true,discSkip:/^INSTALL\/(FRENCH|GERMAN|ITALIAN|SPANISH)\//i,rules:['doom'],how:{mode:()=>HOW.mode(),set:v=>HOW.all(v)},
 about:{"status": "An early test of the maps as the originals played them: the lighting, doors, lifts, moving floors, crushers and stairs, the weapons and monsters, the music, the menus, the map screen and saves. Monsters do not yet behave quite as the original's, and the title's demos and the help screens are not in yet.", "bring": "your own DOOM2.WAD, TNT.WAD or PLUTONIA.WAD.", "buy": {"label": "DOOM + DOOM II on Steam, which includes TNT: Evilution and The Plutonia Experiment", "href": "https://store.steampowered.com/app/2280/DOOM__DOOM_II/"}},
 start:'Start',accept:'.wad,.WAD',
  titles:[{id:'doom2',name:'Doom II: Hell on Earth',needs:['DOOM2.WAD']},{id:'tnt',name:'Final Doom: TNT: Evilution',needs:['TNT.WAD']},
          {id:'plutonia',name:'Final Doom: The Plutonia Experiment',needs:['PLUTONIA.WAD']},{id:'doom',name:'The Ultimate Doom',needs:[['DOOM.WAD','DOOMU.WAD']]}],
  async onStart({title,files,mods}){try{
    $('load').textContent='Reading the game...';await rules();
    const want={doom2:['DOOM2.WAD'],tnt:['TNT.WAD'],plutonia:['PLUTONIA.WAD'],doom:['DOOM.WAD','DOOMU.WAD']}[title.id];
    const f=want.map(n=>files.get(n)).find(Boolean);if(!f)throw new Error('The game file '+want[0]+' was not found.');
    wads=[WAD.readWad(new Uint8Array(await f.arrayBuffer()),f.name)];A=DoomAssets.open(wads);game=A.game==='doom'?'doom':'doom2';
    $('loadbox').hidden=true;$('load').hidden=true;MIX.unlock&&MIX.unlock();start();}
   catch(e){console.error(e);$('load').hidden=false;$('load').textContent=e.message;}}});

/* ---------- start-up: the title picture, then the menu ---------- */
let scene='load',tScene=0,skill=2,skullT=0,SAVES=null;
function start(){makeMenu();applySettings();openSaves();scene='title';tScene=0;fit();loop();song(LEVELS.music_title[game==='doom'?'doom':'doom2'],true);}
function drawTitle(){clear();pic('TITLEPIC',0,0);present();}
/* the menus: doom/dmenu.js draws them with the game's pictures; the settings they change are kept in this browser */
/* kept through the shared options store (ui/options.js), under the game's one settings key */
const OPT=RabOptions.store('doom'),SET={messages:true,detail:false,screen:10,mouse:5,sfx:8,music:8};for(const k in SET)SET[k]=OPT.get(k,SET[k]);
function keepSettings(){for(const k in SET)OPT.set(k,SET[k]);}
function applySettings(){MIX.setMusicVolume&&MIX.setMusicVolume(SET.music/15);fit();}
let MENU=null;const menuUp=()=>!!(MENU&&(MENU.list||MENU.asking));
function openMenu(l){MENU.open(l);}
/* (ours) the main menu's Rabblings row: the letter badge (ui/skins) in the game's own colours, and the word in the game's own font
   at the menu's size (the small font, each pixel doubled), red as the menu's words are */
let RABPIC=null,RABIMG=null;
function rabPic(){if(RABPIC&&RABPIC.A===A)return RABPIC;if(!RABIMG){RABIMG=new Image();RABIMG.src=RabMenu.badgeSrc();}if(!RABIMG.complete||!RABIMG.naturalWidth||!A)return null;
  const N=16,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(RABIMG,0,0,N,N);const d=g.getImageData(0,0,N,N).data,P=A.palette(0),px=new Uint8Array(N*N),mask=new Uint8Array(N*N);
  for(let i=0;i<N*N;i++){if(d[i*4+3]<128)continue;mask[i]=1;let b=0,bd=1e9;for(let k=0;k<256;k++){const e=(P[k*3]-d[i*4])**2+(P[k*3+1]-d[i*4+1])**2+(P[k*3+2]-d[i*4+2])**2;if(e<bd){bd=e;b=k;}}px[i]=b;}
  RABPIC={w:N,h:N,left:0,top:0,px,mask,A};return RABPIC;}
function bigText(s,x,y){for(const ch of s.toUpperCase()){if(ch===' '){x+=8;continue;}const p=A.picture('STCFN'+String(ch.charCodeAt(0)).padStart(3,'0'));if(!p){x+=8;continue;}
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){const k=j*p.w+i;if(!p.mask[k])continue;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const sx=x+i*2+dx,sy=y+j*2+dy;if(sx>=0&&sx<SW&&sy>=0&&sy<SH){scr[sy*SW+sx]=p.px[k];smask[sy*SW+sx]=1;}}}x+=p.w*2;}}
function rabRow(x,y){const b=rabPic();if(b)pic(b,x,y-1);bigText('Rabblings',x+20,y+1);}
function makeMenu(){MENU=DoomMenu.create({pic:(n,x,y)=>pic(n,x,y),text,textWidth,sfx,rabRow,rabblings:()=>RMENU.open(),rules:RULES.menu,game,inGame:()=>scene==='play'&&!!P&&!(C&&C.dead),
  slots:()=>{const L=new Array(6).fill(null);if(SAVES)for(const s of SAVES.list())if(s.slot>=0&&s.slot<6)L[s.slot]=s.label;return L;},
  get:n=>SET[n],set:(n,v)=>{SET[n]=v;keepSettings();applySettings();},
  do:{newGame:s=>{skill=s;newGame();},endGame:()=>{endGame();},quit:()=>{endGame();},save:(slot,label)=>saveGame(slot,label),load:slot=>loadGame(slot)}});}
/* ---------- saving and loading: six slots, kept in this browser by the shared saves (lib/saves.js) ---------- */
function openSaves(){try{const w=wads[0],head=w.bytes?w.bytes.slice(0,65536):new Uint8Array(0);SAVES=RabSaves.open({game:'doom-'+(A.game||game),id:RabSaves.fingerprint(head),version:1,ruleset:{version:1}});}catch(e){SAVES=null;}}
function saveGame(slot,label){if(!SAVES||!P)return;const M=info.map,L=level;
  const heights=[],lights=[];for(let s=0;s<M.sectors.length;s++){const h=L.heights(s),o=M.sectors[s];if(h.floor!==o.floor||h.ceil!==o.ceil)heights.push([s,h.floor,h.ceil]);if(L.lightLevel(s)!==o.light&&!effects.has(s))lights.push([s,L.lightLevel(s)]);}
  const things=sprites.map((o,i)=>o.dropped?null:{i,g:o.gone?1:0,x:o.t.x,y:o.t.y,a:o.angle||0,hp:o.hp,st:o.state,cur:o.cur,anim:o.anim,ai:o.ai,boom:o.boom?1:0}).filter(Boolean);
  const drops=sprites.filter(o=>o.dropped&&!o.gone).map(o=>[o.t.type,o.t.x,o.t.y]);
  const data={map:mapName,skill,game:A.game,P:{x:P.x,y:P.y,z:P.z,yaw:P.yaw},
    ST:Object.assign({},ST,{weapons:[...ST.weapons],keys:[...ST.keys],totals:Object.assign({},ST.totals)}),
    heights,lights,used:[...used],movers:[...movers.values()].map(m=>({s:m.s,what:m.what,to:m.to,speed:m.speed})),crushing:[...crushing],things,drops,
    automap:AMAP.toJSON()};
  const r=SAVES.save(slot,data,label);say(r&&r.ok===false?(r.error||'the game could not be saved.'):'game saved.');return r;}
function loadGame(slot){if(!SAVES)return;const r=SAVES.load(slot);if(!r.ok){say(r.error||'that save could not be read.');return;}const d=r.data;
  if(!d||typeof d!=='object'||typeof d.map!=='string'||!d.ST||!d.P){say('that save is damaged and could not be loaded.');return;}
  try{loadInto(d);}catch(e){say('that save is damaged: '+e.message);startMap(d.map);}}
function loadInto(d){
  skill=d.skill;startMap(d.map);if(mapName!==d.map)return;
  Object.assign(ST,d.ST,{weapons:new Set(d.ST.weapons),keys:new Set(d.ST.keys)});
  for(const [s,f,cl] of d.heights)level.setHeights(s,f,cl);for(const [s,l] of d.lights)level.setLight(s,l);
  for(const k of d.used)used.add(k);for(const m of d.movers)move(m.s,m.what,m.to,m.speed);
  /* crushers carry on going up and down from where they were (ours: the game also keeps each one's top) */
  for(const s of d.crushing){const a=info.actions.find(a=>a.action==='crusher'&&a.sectors.includes(s));if(a&&!crushing.has(s))runAction(a);}
  for(const t of d.things){const o=sprites[t.i];if(!o)continue;o.t.x=t.x;o.t.y=t.y;o.angle=t.a;o.sector=level.sectorAt(t.x,t.y);
    if(t.g){o.gone=true;o.sp.visible=false;}if(t.hp!=null)o.hp=t.hp;if(t.st)o.state=t.st;if(t.cur)o.cur=t.cur;if(t.anim)o.anim=t.anim;if(t.ai!=null)o.ai=t.ai;if(t.boom)o.boom=true;}
  for(const [type,x,y] of d.drops)addThing(type,x,y,true);
  try{const am=RabAutomap.fromJSON(d.automap).map;for(const k of am.levels()){const L=d.automap.levels[k],sq=[];for(let i=0;i<L.w*L.h;i++)if(am.seen(k,i%L.w,(i/L.w)|0))sq.push(i);AMAP.adopt(k,L.w,L.h,sq);}}catch(e){}   /* (ours) what was seen joins what is known now */
  Object.assign(P,d.P);P.vz=0;say('game loaded.');}
function endGame(){scene='title';tScene=0;P=null;if(level){V.scene.remove(level.group);}MIX.stopMusic();fit();song(LEVELS.music_title[game==='doom'?'doom':'doom2'],true);}
function drawMenu(){const back=scene==='play'?null:'TITLEPIC';if(back){clear();pic(back,0,0);}MENU.draw(skullT);present();}

/* ---------- modern looks (render/gamelooks.js; off unless the player chooses them) ---------- */
let LOOKS=null;
function lookLamps(){const L=[];if(!P||!level)return L;const put=(o,i)=>{if(o.gone||o.boom||!o.sp||!o.sp.visible)return;const dx=o.t.x-P.x,dy=o.t.y-P.y;if(dx*dx+dy*dy>1000*1000)return;const p=level.toWorld(o.t.x,o.t.y,floorAt(o.t.x,o.t.y));L.push({key:mapName+i,kind:o.t.type,x:p.x,y:p.y,z:p.z});};
  sprites.forEach(put);return L;}
setTimeout(()=>{if(window.RabGameLooks)LOOKS=window.DOOM_LOOKS=RabGameLooks.start({V,rules:'../rulesets/doom/looks.yaml',store:RabGameLooks.kept(()=>HOW),unit:1,ownLight:on=>{if(LIGHT)LIGHT.setFullBright(!on||!!ST.powers.visor);},place:()=>'level',lamps:lookLamps});},0);

/* ---------- the player ---------- */
let LIGHT=null,P=null,level=null,info=null,mapName='',movers=new Map(),used=new Set(),sprites=[],skyTex=null,skyName='';
const ST={health:100,armor:0,aclass:0,ammo:{bullets:50,shells:0,rockets:0,cells:0},max:null,weapons:new Set(['fist','pistol']),weapon:'pistol',keys:new Set(),pal:0,palT:0,face:0,faceT:0,kills:0,items:0,secrets:0,totals:{kills:0,items:0,secrets:0},time:0,powers:{},berserk:false,fullmap:false};
function restart(){Object.assign(ST,{health:RULES.player.start.health,armor:0,aclass:0,ammo:{bullets:RULES.player.start.bullets,shells:0,rockets:0,cells:0},max:Object.assign({},RULES.player.max),weapons:new Set(['fist','pistol']),weapon:'pistol',backpack:false,ouch:0});startMap(mapName);}
function newGame(){Object.assign(ST,{health:RULES.player.start.health,armor:RULES.player.start.armor,aclass:0,ammo:{bullets:RULES.player.start.bullets,shells:0,rockets:0,cells:0},max:Object.assign({},RULES.player.max),weapons:new Set(['fist','pistol']),weapon:'pistol'});
  startMap(game==='doom'?'E1M1':'MAP01');}
function startMap(name){const entry=wads.flatMap(w=>w.maps).filter(m=>m.name===name).pop();if(!entry){note('There is no '+name+' in this game.');scene='menu';openMenu('main');return;}
  mapName=name;info=WAD.describe(WAD.loadMap(entry),{game:'doom'});
  if(level){V.scene.remove(level.group);V.dispose(level.group);}for(const s of sprites)V.scene.remove(s.sp);sprites=[];movers.clear();used.clear();ST.keys.clear();waits=[];lifts.clear();crushing.clear();effects.clear();ST.powers={};ST.berserk=false;ST.fullmap=false;hurtT=0;crushT=0;tics=0;
  const art=DoomLight.art(THREE,A);art.setLook({style:V.style,wear:V.wear});level=WADMESH.buildLevel(THREE,info,{art});V.scene.add(level.group);LIGHT=art;if(LOOKS&&LOOKS.on)art.setFullBright(true);startEffects();{const s=mapSong();if(s)song(s,false);}
  sky(WADMESH.wadArt(THREE,wads));placeThings();for(const f of FX)V.scene.remove(f.sp);FX=[];
  C=null;V.setFog(null);   /* light falls off through the game's own light tables (doom/dlight.js) */Object.assign(ST,{kills:0,items:0,secrets:0,time:0,pal:0,palT:0});
  const s=info.start||Object.assign(level.biggestRoom(),{angle:90});P={x:s.x,y:s.y,z:floorAt(s.x,s.y),vz:0,yaw:(s.angle||0)*Math.PI/180,bob:0,sector:level.sectorAt(s.x,s.y)};
  C=DoomCombat.create({info,level,P,ST,sprites,rules:RULES,monsters:MON,weapons:WEAPONS,sfx,skill,spawn:addThing,puff,missileSprite,showMissile,dropSprite});
  scene='play';fit();if(DBG)console.log(name,info.report);}
function floorAt(x,y){const s=level.sectorAt(x,y);return s>=0?level.heights(s).floor:0;}

/* the sky: the map's sky texture wrapping round four times a turn, as the game draws it. With the status bar the view is 168 rows
   and its middle row shows sky row 100, so screen row y shows sky row y+16, wrapping at 128 as the game's does (checked against DOSBox, Plutonia MAP01) */
const skyCan=document.createElement('canvas');skyCan.width=1024;skyCan.height=168;
function sky(art){const n=game==='doom'?'SKY'+mapName[1]:(()=>{const k=+mapName.slice(3);return k<12?'SKY1':k<21?'SKY2':'SKY3';})();skyName=n;
  const m=art.material(n),img=m&&m.map&&m.map.image;const g=skyCan.getContext('2d');g.fillStyle='#000';
  g.fillRect(0,0,1024,168);if(img){const H=img.height||128;for(let y=0;y<168;y++){const r=(y+16)%H;for(let i=0;i<4;i++)g.drawImage(img,0,r,Math.min(256,img.width),1,i*256,y,256,1);}}
  skyTex=V.texture(skyCan,{upscale:false,repeat:true});skyTex.wrapS=THREE.RepeatWrapping;skyTex.repeat.set(.25,1);V.scene.background=skyTex;}

/* ---------- things ---------- */
const texCache=new Map();
function spriteTex(lump){if(texCache.has(lump))return texCache.get(lump);const p=A.spritePicture(lump);if(!p){texCache.set(lump,null);return null;}
  const c=document.createElement('canvas');c.width=p.w;c.height=p.h;c.getContext('2d').putImageData(new ImageData(DoomAssets.rgba(p,A.palette(0)).data,p.w,p.h),0,0);
  const t={tex:V.texture(c),p};texCache.set(lump,t);return t;}
const SKILL=s=>s<=1?'easy':s===2?'normal':'hard';
let SPR=null;
function addThing(type,x,y,dropped){const d=THINGS.get(type);if(!d||!d.sprite)return null;const F=SPR.get(d.sprite);if(!F)return null;const sec=level.sectorAt(x,y);if(sec<0)return null;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({alphaTest:.5,fog:false}));V.scene.add(sp);
  const o={t:{type,x,y,angle:0},d,F,sp,frame:0,ft:Math.random(),gone:false,sector:sec,angle:0,dropped:!!dropped};sprites.push(o);return o;}
/* bullet puffs and blood: short-lived sprites (PUFF, BLUD), shown frame by frame */
function puff(name,x,y,z){const F=SPR.get(name);if(!F)return;const sp=new THREE.Sprite(new THREE.SpriteMaterial({alphaTest:.5,fog:false}));V.scene.add(sp);FX.push({F,sp,x,y,z,t:0,letters:name==='BLUD'?'CBA':'ABCD'});}
function missileSprite(name){const sp=new THREE.Sprite(new THREE.SpriteMaterial({alphaTest:.5,fog:false}));V.scene.add(sp);return {sp,F:SPR.get(name),t:0};}
function showMissile(s,boom){const M=s.sprite;if(!M.F){M.sp.visible=false;return;}M.t+=1/60;const L=boom?(M.F.get('C')?'CDE'[Math.min(2,Math.floor((.35-s.boom)/.12))]:'A'):(Math.floor(M.t*8)%2?'B':'A');
  const rots=M.F.get(L)||M.F.get('A');const T=rots&&rots[0]&&spriteTex(rots[0].lump);if(!T){M.sp.visible=false;return;}const S=level.scale,p=T.p;
  if(M.sp.material.map!==T.tex){M.sp.material.map=T.tex;M.sp.material.needsUpdate=true;}M.sp.scale.set(p.w*S,p.h*S*1.2,1);M.sp.center.set(p.left/p.w,(p.h-p.top)/p.h);
  M.sp.position.copy(level.toWorld(s.x,s.y,s.z-p.h/2));M.sp.visible=true;}
function dropSprite(M){V.scene.remove(M.sp);}
function placeThings(){const S=level.scale;SPR=A.sprites();ST.totals={kills:0,items:0,secrets:info.sectors.filter(s=>s.secret).length};
  for(const t of info.things){const d=THINGS.get(t.type);if(!d||!d.sprite)continue;if(t.together)continue;if(t.skill&&!t.skill[SKILL(skill)])continue;
    const F=SPR.get(d.sprite);if(!F)continue;const sec=level.sectorAt(t.x,t.y);if(sec<0)continue;
    const mat=new THREE.SpriteMaterial({alphaTest:.5,fog:false}),sp=new THREE.Sprite(mat);V.scene.add(sp);
    const o={t,d,F,sp,frame:0,ft:Math.random(),gone:false,sector:sec,angle:(t.angle||0)};sprites.push(o);
    if(d.kind==='monster')ST.totals.kills++;if(['health','armor','power','ammo','weapon','key'].includes(d.kind)&&d.kind!=='key'&&d.always!==false)ST.totals.items+=d.kind==='power'||d.always?1:0;}}
function showThing(o,dt){const d=o.d;o.ft+=dt;const per=d.kind==='monster'?0.29:0.17,frames=d.frames||'A';if(o.ft>=per){o.ft=0;o.frame=(o.frame+1)%frames.length;}
  const FF=o.boom?(SPR.get('BEXP')||o.F):o.F,rots=FF.get(o.cur||frames[o.frame])||FF.get('A');if(!rots){o.sp.visible=false;return;}
  let r=0;if(!rots.single){const a=Math.atan2(P.y-o.t.y,P.x-o.t.x)*180/Math.PI;r=Math.floor(((a-o.angle)%360+360+22.5)%360/45)%8;}
  if(o.gone){o.sp.visible=false;return;}
  const R=rots[r]||rots[0];if(!R){o.sp.visible=false;return;}const T=spriteTex(R.lump);if(!T){o.sp.visible=false;return;}
  const S=level.scale,p=T.p;if(o.sp.material.map!==T.tex){o.sp.material.map=T.tex;o.sp.material.needsUpdate=true;}
  const h=level.heights(o.sector),z=d.hang?h.ceil-(d.height||16):h.floor;
  o.sp.scale.set(p.w*S*(R.flip?-1:1),p.h*S*1.2,1);   /* (ours) 1.2: the game's tall pixels */
  o.sp.center.set(R.flip?1-p.left/p.w:p.left/p.w,(p.h-p.top)/p.h);o.sp.position.copy(level.toWorld(o.t.x,o.t.y,z));
  /* sprites take the light table their room and distance give (ours: as a brightness, not the table itself) */
  const row=d.bright?0:DoomLight.row(level.lightLevel(o.sector),Math.hypot(o.t.x-P.x,o.t.y-P.y),LIGHT?LIGHT.falloff:undefined);o.sp.material.color.setScalar(1-row/32);o.sp.visible=true;}

/* ---------- rooms each tic: floors that hurt, crushers, flickering lights, power-ups running out ---------- */
let hurtT=0,crushT=0,tics=0,ticAcc=0,waits=[],waitId=0;
/* waits counted in game tics, so they stop while the game is paused or in a menu */
function later(fn,ms){const id=++waitId;waits.push({id,at:tics+Math.max(1,Math.round(ms/1000*35)),fn});return id;}
function cancel(id){waits=waits.filter(w=>w.id!==id);}
function startEffects(){for(let s=0;s<info.map.sectors.length;s++){const sp=info.map.sectors[s].special,L=level.lightLevel(s);
  const n=neighbours(s).map(o=>level.lightLevel(o)).filter(x=>x<L),lo=n.length?Math.min(...n):0;
  if(sp===1)effects.set(s,{kind:'blink',hi:L,lo,t:Math.floor(Math.random()*64)});
  else if(sp===2||sp===4||sp===3||sp===12||sp===13)effects.set(s,{kind:'strobe',hi:L,lo:lo===L?0:lo,dark:sp===3||sp===12?35:15,t:sp===12||sp===13?1:Math.floor(Math.random()*8)+1,on:false});
  else if(sp===8)effects.set(s,{kind:'glow',hi:L,lo,dir:-1,v:L});
  else if(sp===17)effects.set(s,{kind:'fire',hi:L,lo:lo+16,t:4});}}
function tic(){tics++;if(tics%4===0&&P&&P.sector>=0)amLook();if(waits.length){const due=waits.filter(w=>w.at<=tics);if(due.length){waits=waits.filter(w=>w.at>tics);for(const w of due)w.fn();}}
  for(const [s,e] of effects){
    if(e.kind==='glow'){e.v+=e.dir*8;if(e.v<=e.lo){e.v=e.lo;e.dir=1;}else if(e.v>=e.hi){e.v=e.hi;e.dir=-1;}level.setLight(s,e.v);}
    else if(e.kind==='fire'){if(--e.t>0)continue;e.t=4;level.setLight(s,Math.max(e.lo,e.hi-(Math.floor(Math.random()*4))*16));}
    else if(e.kind==='strobe'){if(--e.t>0)continue;e.on=!e.on;level.setLight(s,e.on?e.hi:e.lo);e.t=e.on?5:e.dark;}
    else if(e.kind==='blink'){if(--e.t>0)continue;e.on=!e.on;level.setLight(s,e.on?e.hi:e.lo);e.t=e.on?Math.floor(Math.random()*64)+1:Math.floor(Math.random()*8)+1;}}
  for(const k in ST.powers){ST.powers[k]-=1/35;if(ST.powers[k]<=0){delete ST.powers[k];if(k==='visor'&&LIGHT&&!(LOOKS&&LOOKS.on))LIGHT.setFullBright(false);}}
  const s=P.sector;if(s==null||s<0||!C||C.dead)return;const h=level.heights(s);
  /* floors that hurt: every 32 tics while standing on them, unless in the radiation suit (the 20-point floors still get through now and then) */
  const dmg=LINES.damage.get(info.map.sectors[s].special&31)||info.sectors[s].damage;
  if(dmg&&P.z<=h.floor+1){if(++hurtT>=32){hurtT=0;if(!ST.powers.suit||(dmg>=20&&Math.random()<5/256)){C.hurtPlayer(dmg);ST.ouch=.3;}}}else hurtT=0;
  /* a crusher coming down on the player: 10 every 4 tics while the gap is less than the player's height */
  if(crushing.has(s)&&h.ceil-h.floor<RULES.player.height){if(++crushT>=4){crushT=0;C.hurtPlayer(10);ST.ouch=.3;}}else crushT=0;}
function rooms(dt){if(msgT>0)msgT-=dt;ticAcc+=dt*35;while(ticAcc>=1){ticAcc-=1;tic();}}

/* ---------- pickups (amounts from things.yaml) ---------- */
const AMMO=['bullets','shells','rockets','cells'];
function pickup(o){const d=o.d,s=ST;let took=false,sound='ITEMUP';
  if(d.kind==='health'){if(d.set_health){s.health=Math.max(s.health,d.set_health);s.armor=Math.max(s.armor,d.set_armor||0);s.aclass=d.armor_class||s.aclass;took=true;sound='GETPOW';}
    else if(d.always||s.health<d.max){s.health=Math.min(d.max,s.health+d.health);took=true;if(d.health>=100)sound='GETPOW';}}
  else if(d.kind==='armor'){if(d.set_armor){if(s.armor<d.set_armor){s.armor=d.set_armor;s.aclass=d.armor_class;took=true;}}else{s.armor=Math.min(d.max,s.armor+d.armor);if(!s.aclass)s.aclass=1;took=true;}}
  else if(d.kind==='ammo'||d.kind==='weapon'){if(d.backpack&&!s.backpack){s.backpack=true;for(const k of AMMO)s.max[k]*=2;}
    for(const k of AMMO)if(d[k]){const half=(skill===0||skill===4?2:1)*(o.dropped&&d.kind==='ammo'?.5:1);if(s.ammo[k]<s.max[k]){s.ammo[k]=Math.min(s.max[k],s.ammo[k]+Math.floor(d[k]*half));took=true;}}
    if(d.weapon&&!s.weapons.has(d.weapon)){s.weapons.add(d.weapon);s.weapon=d.weapon;took=true;sound='WPNUP';}}
  else if(d.kind==='key'){if(!s.keys.has(d.key)){s.keys.add(d.key);took=true;}}
  else if(d.kind==='power'){took=true;sound='GETPOW';const T=RULES.powers||{};
    if(d.power==='berserk'){s.berserk=true;s.health=Math.max(s.health,100);s.weapon='fist';}else if(d.power==='map')s.fullmap=true;
    else s.powers[d.power]=T[d.power]||30;if(d.power==='visor'&&LIGHT)LIGHT.setFullBright(true);}
  if(!took)return;o.gone=true;o.sp.visible=false;if(d.always||d.kind==='power')s.items++;sfx(sound);s.pal=9;s.palT=.2;}

/* ---------- walking (the game's sizes: rules.yaml player) ---------- */
function blocking(l,z){const m=info.map,R=RULES.player;if(l.back<0||(l.flags&1))return true;const a=level.heights(m.sides[l.front].sector),b=level.heights(m.sides[l.back].sector);
  const fl=Math.max(a.floor,b.floor),ce=Math.min(a.ceil,b.ceil);return fl-z>R.step||ce-Math.max(fl,z)<R.height;}
function collide(){const m=info.map,R=RULES.player.radius;
  for(let it=0;it<3;it++){for(const l of m.lines){const p=m.vertices[l.v1],q=m.vertices[l.v2],dx=q.x-p.x,dy=q.y-p.y,L2=dx*dx+dy*dy;if(!L2)continue;
      let t=((P.x-p.x)*dx+(P.y-p.y)*dy)/L2;t=Math.max(0,Math.min(1,t));const cx=p.x+t*dx,cy=p.y+t*dy,ex=P.x-cx,ey=P.y-cy,d=Math.hypot(ex,ey);
      if(d>=R||d===0||!blocking(l,P.z))continue;P.x=cx+ex/d*R;P.y=cy+ey/d*R;}
    for(const o of sprites){if(o.gone||!o.d.solid)continue;const rr=R+(o.d.radius||16),ex=P.x-o.t.x,ey=P.y-o.t.y,d=Math.hypot(ex,ey);if(d>=rr||d===0)continue;P.x=o.t.x+ex/d*rr;P.y=o.t.y+ey/d*rr;}}}
function hit(ax,ay,bx,by,cx,cy,dx,dy){const r=(bx-ax)*(dy-cy)-(by-ay)*(dx-cx);if(!r)return null;const t=((cx-ax)*(dy-cy)-(cy-ay)*(dx-cx))/r,u=((cx-ax)*(by-ay)-(cy-ay)*(bx-ax))/r;return t>=0&&t<=1&&u>=0&&u<=1?t:null;}
function side(px,py,l){const m=info.map,p=m.vertices[l.v1],q=m.vertices[l.v2];return (q.x-p.x)*(py-p.y)-(q.y-p.y)*(px-p.x)>0;}
function neighbours(s){const out=new Set(),m=info.map;for(const i of level.linesOf(s)){const l=m.lines[i];for(const sd of [l.front,l.back])if(sd>=0){const o=m.sides[sd].sector;if(o!==s)out.add(o);}}return [...out];}
/* where a floor or ceiling goes, by the ruleset's words (see rulesets/doom/lines.yaml) */
function target(s,word,what){const h=level.heights(s),n=neighbours(s).map(o=>level.heights(o)),m=/^([a-z]+)(?::(\d+))?([+-]\d+)?$/.exec(word)||[];const k=m[1],add=+(m[3]||0);let v;
  if(k==='up')v=h.floor+(+m[2]);else if(k==='lnf')v=Math.min(h.floor,...n.map(x=>x.floor));else if(k==='hnf')v=n.length?Math.max(...n.map(x=>x.floor)):h.floor;
  else if(k==='nnf'){const up=n.map(x=>x.floor).filter(f=>f>h.floor);v=up.length?Math.min(...up):h.floor;}
  else if(k==='lnc')v=n.length?Math.min(...n.map(x=>x.ceil)):h.ceil;else if(k==='hnc')v=n.length?Math.max(...n.map(x=>x.ceil)):h.ceil;
  else if(k==='floor')v=h.floor;else if(k==='shortest')v=h.floor+64;   /* (ours) the shortest lower texture: 64 until texture heights are read here */
  else v=what==='floor'?h.floor:h.ceil;v+=add;if(what==='floor')v=Math.min(v,h.ceil);return v;}
const lifts=new Map(),crushing=new Set(),effects=new Map();
function move(s,what,to,speed,then){const m={s,what,to,speed,then};movers.set(s+':'+what,m);return m;}
/* a door coming down on the player goes back up, waits and tries again, as the game's doors do */
function closeDoor(s,open,sp,fast){sfx(fast?'BDCLS':'DORCLS');const m=move(s,'ceil',level.heights(s).floor,sp);m.reopen=()=>{sfx(fast?'BDOPN':'DOROPN');move(s,'ceil',open,sp,()=>later(()=>{if(!movers.has(s+':ceil'))closeDoor(s,open,sp,fast);},150/35*1000));};}
const KEYS={blue:['blue','blueskull'],yellow:['yellow','yellowskull'],red:['red','redskull']};
function hasKey(k){if(!k)return true;if(k==='any')return ST.keys.size>0;if(k==='all')return ['blue','yellow','red'].every(c=>KEYS[c].some(x=>ST.keys.has(x)));return (KEYS[k]||[k]).some(x=>ST.keys.has(x));}
/* door speeds and waits in tics (ours, until read from the game): normal doors 2 units a tic, waiting 150 tics */
function runAction(a){
  if(a.key&&!hasKey(a.key)){note('You need a '+a.key+' key to open this door.');sfx('OOF');return false;}
  if(a.unsupported){return false;}
  switch(a.action){
    case 'door':case 'doorclose':{const D=LINES.doors.get(a.special)||{kind:a.action==='doorclose'?'close':'normal'},sp=D.fast?8:2;let any=false;
      for(const s of a.sectors){const h=level.heights(s),open=Math.min(...neighbours(s).map(o=>level.heights(o).ceil))-4;const busy=movers.get(s+':ceil');
        if(D.kind==='close'||D.kind==='close30'){if(busy&&busy.to<=h.floor)continue;any=true;sfx(D.fast?'BDCLS':'DORCLS');move(s,'ceil',h.floor,sp,D.kind==='close30'?()=>later(()=>{sfx('DOROPN');move(s,'ceil',open,sp);},30000):null);continue;}
        if(busy&&a.manual&&busy.to>h.floor+1){closeDoor(s,open,sp,D.fast);any=true;continue;}   /* using an opening door again closes it */
        if(!(open>h.floor)||h.ceil>=open)continue;any=true;sfx(D.fast?'BDOPN':'DOROPN');
        move(s,'ceil',open,sp,D.kind==='normal'?()=>later(()=>{if(movers.has(s+':ceil'))return;closeDoor(s,open,sp,D.fast);},150/35*1000):null);}
      return any;}
    case 'lift':{const perp=LINES.perpetual.has(a.special),fast=a.special>=120&&a.special<=123,sp=fast?8:4;
      for(const s of a.sectors){if(movers.has(s+':floor'))continue;const up=level.heights(s).floor,low=Math.min(up,...neighbours(s).map(o=>level.heights(o).floor));
        const cycle=()=>{sfx('PSTART');move(s,'floor',low,sp,()=>{sfx('PSTOP');lifts.set(s,later(()=>{sfx('PSTART');move(s,'floor',up,sp,()=>{sfx('PSTOP');if(perp)lifts.set(s,later(cycle,3000));});},3000));});};
        cycle();}return true;}
    case 'stop':{for(const s of a.sectors){cancel(lifts.get(s));lifts.delete(s);const m=movers.get(s+':ceil');if(m&&m.crush){movers.delete(s+':ceil');}crushing.delete(s);}return true;}
    case 'floor':{const F=LINES.floors.get(a.special);if(!F)return false;let any=false;
      if(F.to==='donut'){for(const s of a.sectors){const ring=neighbours(s)[0];if(ring==null||movers.has(ring+':floor'))continue;const out=neighbours(ring).filter(o=>o!==s)[0];if(out==null)continue;
        const to=level.heights(out).floor;any=true;sfx('STNMOV');move(s,'floor',to,F.speed);move(ring,'floor',to,F.speed);}return any;}
      for(const s of a.sectors){if(movers.has(s+':floor'))continue;const to=target(s,F.to,'floor');if(to===level.heights(s).floor)continue;any=true;sfx('STNMOV');move(s,'floor',to,F.speed,()=>sfx('PSTOP'));}return any;}
    case 'ceiling':{const F=LINES.ceilings.get(a.special);if(!F)return false;let any=false;
      for(const s of a.sectors){if(movers.has(s+':ceil'))continue;const to=target(s,F.to,'ceil');if(to===level.heights(s).ceil)continue;any=true;sfx('STNMOV');move(s,'ceil',to,F.speed);}return any;}
    case 'crusher':{const F=LINES.crushers.get(a.special)||{speed:1};
      for(const s of a.sectors){if(crushing.has(s))continue;const top=level.heights(s).ceil;crushing.add(s);
        const down=()=>{if(!crushing.has(s))return;move(s,'ceil',level.heights(s).floor+8,F.speed,up);const m=movers.get(s+':ceil');if(m)m.crush=true;},up=()=>{if(!crushing.has(s))return;move(s,'ceil',top,F.speed,down);};
        if(!F.silent)sfx('STNMOV');down();}return true;}
    case 'stairs':{const F=LINES.stairs.get(a.special);if(!F)return false;const M=info.map,seen=new Set();
      for(const s0 of a.sectors){if(seen.has(s0))continue;let s=s0,h=level.heights(s0).floor+F.step,flat=M.sectors[s0].floorTex;seen.add(s);move(s,'floor',h,F.speed);
        for(let guard=0;guard<64;guard++){let nxt=-1;for(const i of level.linesOf(s)){const l=M.lines[i];if(l.back<0||M.sides[l.front].sector!==s)continue;const b=M.sides[l.back].sector;if(seen.has(b)||M.sectors[b].floorTex!==flat)continue;nxt=b;break;}
          if(nxt<0)break;s=nxt;seen.add(s);h+=F.step;move(s,'floor',h,F.speed);}}sfx('STNMOV');return true;}
    case 'light':{const F=LINES.lights.get(a.special);if(!F)return true;
      for(const s of a.sectors){if(F.blink){effects.set(s,{kind:'strobe',t:0,hi:level.lightLevel(s),lo:Math.min(level.lightLevel(s),...neighbours(s).map(o=>level.lightLevel(o)))});continue;}
        const n=neighbours(s).map(o=>level.lightLevel(o));level.setLight(s,F.to==='brightest'?Math.max(...n,0):F.to==='dimmest'?Math.min(...n,255):F.to);}return true;}
    case 'exit':case 'secretexit':sfx('SWTCHN');leave(a.action==='secretexit');return true;
    case 'teleport':{const dest=info.things.find(t=>t.type===14&&a.sectors.includes(level.sectorAt(t.x,t.y)));
      if(dest){P.x=dest.x;P.y=dest.y;P.z=floorAt(dest.x,dest.y);P.yaw=(dest.angle||0)*Math.PI/180;sfx('TELEPT');}return !!dest;}
    case 'scroll':return true;
    default:return false;}}
function tryUse(){if(!P)return;const reach=RULES.player.use_reach,x2=P.x+Math.cos(P.yaw)*reach,y2=P.y+Math.sin(P.yaw)*reach,m=info.map;let best=null,bd=1e9,wall=1e9;
  for(let i=0;i<m.lines.length;i++){const l=m.lines[i],p=m.vertices[l.v1],q=m.vertices[l.v2],t=hit(P.x,P.y,x2,y2,p.x,p.y,q.x,q.y);if(t===null)continue;
    const a=info.actions.find(x=>x.line===i&&x.trigger==='use');if(a&&t<bd){bd=t;best=a;}else if(!a&&blocking(l,P.z)&&t<wall)wall=t;}
  if(best&&bd<wall&&!(best.repeat===false&&used.has(best.line))){if(runAction(best)){if(!best.repeat)used.add(best.line);if(!best.manual)sfx('SWTCHN');}}else sfx('NOWAY');}

/* ---------- leaving a map: the tally screen, then the next map ---------- */
let interT=0,next='';
function leave(secret){const M=RULES.maps[game];let n;
  if(game==='doom2'){const k=+mapName.slice(3);n=secret&&M.secret_from[mapName]?M.secret_from[mapName]:M.after_secret[mapName]||(mapName===M.last?null:'MAP'+String(k+1).padStart(2,'0'));}
  else{const e=+mapName[1],m=+mapName[3];n=secret&&M.secret_from[mapName]?M.secret_from[mapName]:M.after_secret[mapName]||(m<8?'E'+e+'M'+(m+1):null);}
  next=n;scene='inter';interT=0;fit();song(LEVELS.music_tally[isDoom1()?'doom':'doom2'],false);}
function drawInter(){clear();pic('INTERPIC',0,0);const lv=game==='doom2'?'CWILV'+String(+mapName.slice(3)-1).padStart(2,'0'):'WILV'+(+mapName[1]-1)+(+mapName[3]-1);
  const p=A.picture(lv);if(p)pic(p,160-(p.w>>1)+p.left,2+p.top);pic('WIF',160-((A.picture('WIF')||{w:0}).w>>1),24);
  const pct=(a,b)=>b?Math.round(a*100/b):100,row=(nm,v,y)=>{pic(nm,50,y);num('WINUM',v,270,y,{pct:true,pctX:270});};
  row('WIOSTK',pct(ST.kills,ST.totals.kills),50);row('WIOSTI',pct(ST.items,ST.totals.items),66);row('WIOSTS',pct(ST.secrets,ST.totals.secrets),82);
  pic('WITIME',16,168);num('WINUM',Math.floor(ST.time),140,168);present();}   /* (ours) the time in seconds only, until minutes and seconds are laid out */

/* ---------- the status bar and the weapon in hand ---------- */
const WEAP={fist:'PUNG',pistol:'PISG',shotgun:'SHTG',supershotgun:'SHT2',chaingun:'CHGG',rocket:'MISG',plasma:'PLSG',bfg:'BFGG',chainsaw:'SAWG'};
const WAMMO={pistol:'bullets',chaingun:'bullets',shotgun:'shells',supershotgun:'shells',rocket:'rockets',plasma:'cells',bfg:'cells'};
/* ---------- the automap (Tab), the game's own map screen: lines once seen, in the game's colours ----------
   Kept in the shared automap memory (ui/automap.js), one entry per line, keyed by the map's name.
   Colours as the game's map shows them: walls red, steps (floor changes) brown, ceiling changes yellow, the player white;
   with the computer map, lines not yet seen show grey. Lines marked secret show as walls; lines marked "never on map" never show. */
const AMAP=RabAutomap.create(),AM={on:false,zoom:.0625,follow:true,x:0,y:0};
const AMC={wall:176,floor:64,ceil:231,unseen:99,player:209,thing:112};
function amKey(){return game+':'+mapName;}
/* lines are kept as squares of a grid at most 1024 wide (the shared map's limit per side) */
const AMW=1024;function amLevel(){const n=info.map.lines.length;AMAP.level(amKey(),Math.min(AMW,n),Math.ceil(n/AMW));}
const amMark=i=>AMAP.mark(amKey(),i%AMW,(i/AMW)|0),amSeen=i=>AMAP.seen(amKey(),i%AMW,(i/AMW)|0);
/* which lines the player has seen (ours: the game marks a line when it draws it; we mark lines of rooms in sight, in front, within 1600 units, through open gaps) */
function amLook(){const M=info.map;amLevel();const seen=new Set([P.sector]),q=[[P.sector,0]];const cy=Math.cos(P.yaw),sy=Math.sin(P.yaw);
  while(q.length){const [s,d]=q.shift();for(const i of level.linesOf(s)){const l=M.lines[i],a=M.vertices[l.v1],b=M.vertices[l.v2],mx=(a.x+b.x)/2-P.x,my=(a.y+b.y)/2-P.y,dist=Math.hypot(mx,my);
    if(dist>1600)continue;if(dist>64&&(mx*cy+my*sy)<dist*.5)continue;   /* in front, within about 60 degrees either way */amMark(i);
    if(l.back<0||d>=6)continue;const o=M.sides[l.front].sector===s?M.sides[l.back].sector:M.sides[l.front].sector;if(seen.has(o))continue;const h1=level.heights(s),h2=level.heights(o);
    if(Math.min(h1.ceil,h2.ceil)-Math.max(h1.floor,h2.floor)<=0)continue;seen.add(o);q.push([o,d+1]);}}}
function amLine(x0,y0,x1,y1,v){x0|=0;y0|=0;x1|=0;y1|=0;const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
  for(let n=0;n<2000;n++){if(x0>=0&&x0<SW&&y0>=0&&y0<168){scr[y0*SW+x0]=v;smask[y0*SW+x0]=1;}if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}}
function drawAutomap(){fill(0,0,SW,168,0);const M=info.map;amLevel();if(AM.follow){AM.x=P.x;AM.y=P.y;}
  const z=AM.zoom,tx=x=>160+(x-AM.x)*z,ty=y=>84-(y-AM.y)*z*1.2;   /* 1.2: the game's tall pixels keep the map square on a 4:3 screen */
  M.lines.forEach((l,i)=>{if(l.flags&128)return;const seen=amSeen(i);if(!seen&&!ST.fullmap)return;const a=M.vertices[l.v1],b=M.vertices[l.v2];let v;
    if(!seen)v=AMC.unseen;else if(l.back<0||(l.flags&32))v=AMC.wall;else{const f=M.sides[l.front].sector,k=M.sides[l.back].sector,A1=level.heights(f),B1=level.heights(k);
      if(A1.floor!==B1.floor)v=AMC.floor;else if(A1.ceil!==B1.ceil)v=AMC.ceil;else return;}
    amLine(tx(a.x),ty(a.y),tx(b.x),ty(b.y),v);});
  /* the player's arrow, pointing the way they face */
  const arrow=[[-.875,0,1,0],[1,0,.5,.25],[1,0,.5,-.25],[-.875,0,-1.125,.25],[-.875,0,-1.125,-.25],[-.625,0,-.875,.25],[-.625,0,-.875,-.25]];
  const R=16*8/8*2,c=Math.cos(P.yaw),s=Math.sin(P.yaw);for(const [x0,y0,x1,y1] of arrow){const p=(x,y)=>[P.x+(x*c-y*s)*R,P.y+(x*s+y*c)*R],[a0,a1]=p(x0,y0),[b0,b1]=p(x1,y1);amLine(tx(a0),ty(a1),tx(b0),ty(b1),AMC.player);}}
/* text in the game's small font (STCFN), capitals only, as the game prints it */
function textWidth(s){let w=0;for(const ch of String(s).toUpperCase()){const p=ch===' '?null:A.picture('STCFN'+String(ch.charCodeAt(0)).padStart(3,'0'));w+=p?p.w:4;}return w;}
function text(s,x,y){for(const ch of s.toUpperCase()){if(ch===' '){x+=4;continue;}const p=A.picture('STCFN'+String(ch.charCodeAt(0)).padStart(3,'0'));if(!p){x+=4;continue;}pic(p,x+p.left,y+p.top);x+=p.w;}}
function levelName(){const m=/^MAP(\d\d)$/.exec(mapName),e=/^E(\d)M(\d)$/.exec(mapName);if(!LEVELS)return mapName;
  if(m){const n=+m[1],L=LEVELS[game]||LEVELS.doom2,t=L&&L[n-1];return t?'level '+n+': '+t:mapName;}
  if(e){const L=LEVELS.doom&&LEVELS.doom[+e[1]-1],t=L&&L[+e[2]-1];return t?'E'+e[1]+'M'+e[2]+': '+t:mapName;}return mapName;}
/* the border round a small view: the game's border flat, tiled, with its bevel pictures along the window's edges */
function drawBorder(){const [x,y,w,h]=viewRect();if(w>=SW)return;const f=A.flat(game==='doom'?'FLOOR7_2':'GRNROCK');
  if(f)for(let j=0;j<168;j++)for(let i=0;i<SW;i++){if(i>=x&&i<x+w&&j>=y&&j<y+h)continue;scr[j*SW+i]=f.px[(j&63)*64+(i&63)];smask[j*SW+i]=1;}
  for(let i=0;i<w;i+=8){pic('BRDR_T',x+i,y-8);pic('BRDR_B',x+i,y+h);}for(let j=0;j<h;j+=8){pic('BRDR_L',x-8,y+j);pic('BRDR_R',x+w,y+j);}
  pic('BRDR_TL',x-8,y-8);pic('BRDR_TR',x+w,y-8);pic('BRDR_BL',x-8,y+h);pic('BRDR_BR',x+w,y+h);}
/* the weapon, scaled into a small view as the game scales it (sprites shrink with the window) */
function weaponPic(name,bx,by){const [x,y,w,h]=viewRect();const full=SET.screen>=11;if(w>=SW){pic(name,bx|0,((full?0:16)+by)|0,{sprite:true});return;}
  const p=A.spritePicture(name);if(!p)return;const k=w/SW,X0=x+(bx-p.left)*k,Y0=y+(16+by-p.top)*k-(16*k);
  for(let j=0;j<Math.ceil(p.h*k);j++){const sy=Math.floor(Y0+j);if(sy<y||sy>=y+h)continue;const pj=Math.min(p.h-1,Math.floor(j/k));
    for(let i=0;i<Math.ceil(p.w*k);i++){const sx=Math.floor(X0+i);if(sx<x||sx>=x+w)continue;const q=pj*p.w+Math.min(p.w-1,Math.floor(i/k));if(!p.mask[q])continue;scr[sy*SW+sx]=p.px[q];smask[sy*SW+sx]=1;}}}
function drawPlay(){clear();const B=RULES.status_bar,y0=168;drawBorder();if(msgT>0&&SET.messages&&!AM.on)text(msg,0,0);if(AM.on){drawAutomap();text(levelName(),0,168-8);}
  /* the weapon, bobbing as the player walks (ours: how far it bobs) */
  const [wl,fl,bobs]=C?C.weaponPicture():[WEAP[ST.weapon]+'A0',null,true],bx=bobs?Math.cos(P.bob)*4:0,by=bobs?Math.abs(Math.sin(P.bob))*4:0;
  if(!AM.on&&(!C||!C.dead)){weaponPic(wl,bx,by);if(fl)weaponPic(fl,bx,by);}   /* the game's weapon height, less 16 while the status bar shows */
  if(SET.screen<11){statusBar(B,y0);}
  if(menuUp())MENU.draw(skullT);present(ST.palT>0?ST.pal:0);}
function statusBar(B,y0){
  pic('STBAR',0,y0);pic('STARMS',B.arms[0],y0+B.arms[1]);
  const am=WAMMO[ST.weapon];if(am)num('STTNUM',ST.ammo[am],B.ammo[0],y0+B.ammo[1]);
  num('STTNUM',ST.health,B.health[0],y0+B.health[1],{pct:true,pctX:B.health[0]});num('STTNUM',ST.armor,B.armor[0],y0+B.armor[1],{pct:true,pctX:B.armor[0]});
  const ARMS=['pistol','shotgun','chaingun','rocket','plasma','bfg'];ARMS.forEach((k,i)=>{const has=ST.weapons.has(k)||(k==='shotgun'&&ST.weapons.has('supershotgun'));const n=(has?'STYSNUM':'STGNUM')+(i+2);const p=A.picture(n);if(p)pic(p,111+(i%3)*12+p.left,y0+4+Math.floor(i/3)*10+p.top);});
  /* the face: looks around while health holds (ours: how often), by health band */
  const band=Math.min(4,Math.floor((100-Math.min(100,ST.health))/20));if(C&&C.dead)pic('STFDEAD0',B.face[0],y0+B.face[1]);else if(ST.ouch>0)pic('STFOUCH'+band,B.face[0],y0+B.face[1]);else pic('STFST'+band+ST.face,B.face[0],y0+B.face[1]);
  [['blue','blueskull'],['yellow','yellowskull'],['red','redskull']].forEach(([c,sk],i)=>{const k=ST.keys.has(sk)?i+3:ST.keys.has(c)?i:-1;if(k>=0)pic('STKEYS'+k,B.keys[i][0],y0+B.keys[i][1]);});
  AMMO.forEach((k,i)=>{num('STYSNUM',ST.ammo[k],B.counts[i][0],y0+B.counts[i][1]);num('STYSNUM',ST.max[k],B.maxes[i][0],y0+B.maxes[i][1]);});}
/* ---------- input ----------
   Keys as the original's defaults; controllers and key changes through the shared controls (input/pad.js), which press these keys for the game */
if(window.RabPad)RabPad.setup({game:'doom',title:'Doom',menus:[],active:()=>scene==='play'&&!menuUp(),
  look:(dx)=>{if(!P||menuUp())return false;P.yaw-=dx;return true;},actions:[
  {id:'forward',label:'Move forward',key:'ArrowUp',pad:['a1-','b12']},{id:'back',label:'Move back',key:'ArrowDown',pad:['a1+','b13']},
  {id:'left',label:'Turn left',key:'ArrowLeft',pad:['b14']},{id:'right',label:'Turn right',key:'ArrowRight',pad:['b15']},
  {id:'strafeL',label:'Step left',key:'Comma',pad:['a0-']},{id:'strafeR',label:'Step right',key:'Period',pad:['a0+']},
  {id:'fire',label:'Fire',press:()=>{if(C&&scene==='play'&&!menuUp())C.trigger(true);},release:()=>{if(C)C.trigger(false);},pad:['b7']},
  {id:'use',label:'Use (open, press switches)',key:'Space',pad:['b0']},{id:'run',label:'Run',key:'ShiftLeft',pad:['b6']},
  {id:'map',label:'Map',key:'Tab',pad:['b8']},{id:'menu',label:'Menu',key:'Escape',pad:['b9']},
  {id:'w1',label:'Fist or chainsaw',key:'Digit1',pad:['b10']},{id:'w2',label:'Pistol',key:'Digit2',pad:['b2']},{id:'w3',label:'Shotgun',key:'Digit3',pad:['b3']},
  {id:'w4',label:'Chaingun',key:'Digit4',pad:['b4']},{id:'w5',label:'Rocket launcher',key:'Digit5',pad:['b5']},{id:'w6',label:'Plasma gun',key:'Digit6',pad:['b11']},{id:'w7',label:'BFG 9000',key:'Digit7',pad:['b1']}]});
/* ---------- input ---------- */
const down=new Set();
addEventListener('keydown',e=>{if(scene==='load')return;const k=e.key;down.add(e.code);
  if(scene==='title'){scene='menu';openMenu('main');e.preventDefault();return;}
  if(scene==='inter'){if(interT>1){if(next)startMap(next);else{scene='menu';openMenu('main');fit();}}e.preventDefault();return;}
  if((scene==='menu'||scene==='play')&&MENU&&(menuUp()||k==='Escape')){if(MENU.key(k==='Return'?'Enter':k,e.key)){e.preventDefault();return;}}
  if(scene==='play'&&e.code==='Tab'){AM.on=!AM.on;AM.follow=true;e.preventDefault();return;}
  if(scene==='play'&&AM.on&&/^(Equal|Minus|NumpadAdd|NumpadSubtract|Digit0|KeyF)$/.test(e.code)){if(e.code==='Equal'||e.code==='NumpadAdd')AM.zoom=Math.min(1.6,AM.zoom*1.25);else if(e.code==='Minus'||e.code==='NumpadSubtract')AM.zoom=Math.max(.02,AM.zoom/1.25);
    else if(e.code==='Digit0'){const M=info.map;const xs=M.vertices.map(v=>v.x),ys=M.vertices.map(v=>v.y);AM.follow=false;AM.x=(Math.min(...xs)+Math.max(...xs))/2;AM.y=(Math.min(...ys)+Math.max(...ys))/2;AM.zoom=Math.min(300/(Math.max(...xs)-Math.min(...xs)),150/((Math.max(...ys)-Math.min(...ys))*1.2));}
    else AM.follow=!AM.follow;e.preventDefault();return;}
  if(scene==='play'){if(false){}else if(e.code==='Space'||e.code==='KeyE'){if(C&&C.dead){restart();}else tryUse();e.preventDefault();}
    else if(/^Digit[1-7]$/.test(e.code)){const pick={Digit1:['fist','chainsaw'],Digit2:['pistol'],Digit3:['shotgun','supershotgun'],Digit4:['chaingun'],Digit5:['rocket'],Digit6:['plasma'],Digit7:['bfg']}[e.code].filter(w=>ST.weapons.has(w));if(pick.length)ST.weapon=pick[0];}}});
addEventListener('keyup',e=>{down.delete(e.code);if(/^Control/.test(e.code)&&C)C.trigger(false);});
addEventListener('keydown',e=>{if(/^Control/.test(e.code)&&C&&scene==='play'&&!menuUp()){C.trigger(true);e.preventDefault();}});
addEventListener('mousedown',e=>{if(document.pointerLockElement===V.canvas&&C&&!menuUp())C.trigger(true);});addEventListener('mouseup',()=>{if(C)C.trigger(false);});
$('wrap').addEventListener('click',()=>{if(scene==='title'){scene='menu';openMenu('main');return;}if(scene==='play'&&!menuUp()&&V.canvas.requestPointerLock)V.canvas.requestPointerLock();});
addEventListener('mousemove',e=>{if(document.pointerLockElement!==V.canvas||!P||menuUp())return;P.yaw-=e.movementX*.0025*(SET.mouse+5)/10;   /* (ours) sensitivity 5 is the speed we tuned; 0 is half that, 9 nearly half as fast again */});

/* ---------- the loop ---------- */
let looping=false;
function loop(){if(looping)return;looping=true;V.start((dt)=>frame(dt),{selfDraw:true});}
function frame(dt){dt=Math.min(.05,dt);skullT+=dt;if(noteT>0){noteT-=dt;if(noteT<=0)$('note').textContent='';}
  if(scene==='title'){tScene+=dt;drawTitle();V.render();return;}
  if(scene==='menu'){drawMenu();V.render();return;}
  if(scene==='inter'){interT+=dt;drawInter();V.render();return;}
  if(scene!=='play'||!P)return;
  if(!menuUp()&&C&&C.dead){C.tick(dt);if(!noteT)note('Press Space to try again.');}
  if(!menuUp()&&!(C&&C.dead)){ST.time+=dt;if(C)C.tick(dt);ST.ouch=Math.max(0,(ST.ouch||0)-dt);
    for(const [k,mv] of movers){const h=level.heights(mv.s),cur=mv.what==='ceil'?h.ceil:h.floor,step=mv.speed*35*dt,nx=Math.abs(mv.to-cur)<=step?mv.to:cur+Math.sign(mv.to-cur)*step;
      if(mv.reopen&&nx<cur&&mv.s===P.sector&&nx-h.floor<RULES.player.height){movers.delete(k);mv.reopen();continue;}
      level.setHeights(mv.s,mv.what==='floor'?nx:undefined,mv.what==='ceil'?nx:undefined);if(nx===mv.to){movers.delete(k);mv.then&&mv.then();}}
    const R=RULES.player,run=down.has('ShiftLeft')||down.has('ShiftRight'),sp=(run?R.run:R.walk)*dt;let fx=0,fy=0;
    if(down.has('KeyW')||down.has('ArrowUp'))fy+=1;if(down.has('KeyS')||down.has('ArrowDown'))fy-=1;if(down.has('KeyA')||down.has('Comma'))fx-=1;if(down.has('KeyD')||down.has('Period'))fx+=1;
    if(down.has('ArrowLeft'))P.yaw+=R.turn*dt*(run?1.5:1);if(down.has('ArrowRight'))P.yaw-=R.turn*dt*(run?1.5:1);
    const c=Math.cos(P.yaw),s=Math.sin(P.yaw),ox=P.x,oy=P.y;P.x+=(c*fy+s*fx)*sp;P.y+=(s*fy-c*fx)*sp;if(fx||fy)P.bob+=dt*7;
    collide();if(level.sectorAt(P.x,P.y)<0){P.x=ox;P.y=oy;}
    const fl=floorAt(P.x,P.y);if(P.z<fl)P.z=Math.min(fl,P.z+R.step*8*35*dt*.1+ (fl-P.z)*.5);if(P.z>fl){P.vz-=1225*dt;P.z=Math.max(fl,P.z+P.vz*dt);}else P.vz=0;
    for(const a of info.actions){if(a.trigger!=='walk'||(!a.repeat&&used.has(a.line)))continue;const l=info.map.lines[a.line],p=info.map.vertices[l.v1],q=info.map.vertices[l.v2];
      if(hit(ox,oy,P.x,P.y,p.x,p.y,q.x,q.y)!==null&&side(ox,oy,l)!==side(P.x,P.y,l)){if(runAction(a)&&!a.repeat)used.add(a.line);}}
    const ns=level.sectorAt(P.x,P.y);if(ns>=0&&info.sectors[ns].secret&&!used.has('s'+ns)){used.add('s'+ns);ST.secrets++;}P.sector=ns;
    for(const o of sprites)if(!o.gone&&['health','armor','ammo','weapon','key','power'].includes(o.d.kind)&&Math.abs(o.t.x-P.x)<R.radius+20&&Math.abs(o.t.y-P.y)<R.radius+20)pickup(o);
    rooms(dt);
    if(ST.palT>0)ST.palT-=dt;ST.faceT-=dt;if(ST.faceT<=0){ST.faceT=1+Math.random()*1.5;ST.face=Math.floor(Math.random()*3);}}
  for(const o of sprites)showThing(o,dt);
  for(const f of FX.slice()){f.t+=dt;const k=Math.floor(f.t/(4/35));if(k>=f.letters.length){V.scene.remove(f.sp);FX.splice(FX.indexOf(f),1);continue;}const rots=f.F.get(f.letters[k]);const T=rots&&rots[0]&&spriteTex(rots[0].lump);if(!T)continue;const S=level.scale,p=T.p;if(f.sp.material.map!==T.tex){f.sp.material.map=T.tex;f.sp.material.needsUpdate=true;}f.sp.scale.set(p.w*S,p.h*S*1.2,1);f.sp.center.set(p.left/p.w,(p.h-p.top)/p.h);f.sp.position.copy(level.toWorld(f.x,f.y,f.z-p.h/2));}
  const cam=V.camera;cam.position.copy(level.toWorld(P.x,P.y,P.z+RULES.player.eye));cam.rotation.order='YXZ';cam.rotation.set(0,P.yaw-Math.PI/2,0);
  if(skyTex)skyTex.offset.x=-(P.yaw/(Math.PI*2));level.flushLights&&level.flushLights();
  drawPlay();V.render();}

/* the Rabblings badge and menu (ui/menu.js) */
const PLACES=[0,1,2,3,4,5].map(k=>[String(k),'Place '+(k+1)]),KEEP=RabMenu.savesFor({store:()=>SAVES,slots:PLACES,menu:()=>RMENU,playing:()=>scene==='play'&&!!P,can:()=>scene==='play'&&!!P&&!(C&&C.dead),
 save(k){const r=saveGame(k,mapName);return r&&r.ok!==false?'':(r&&r.error)||'The game could not be saved.';},load(k){if(MENU&&MENU.list)MENU.close();loadGame(k);}});
const RMENU=RabMenu.create({cancel(){if(MENU&&menuUp())dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true}));},game:'doom',title:'Doom',how:HOW,fade:true,saves:KEEP.tab,leave:KEEP.leave,
 settings:[...LOOK.rows,...[['sfx','Effects'],['music','Music']].map(([k,label])=>({id:k,tab:'sound',label,type:'range',min:0,max:15,def:8,get:()=>SET[k],set:v=>{SET[k]=v;keepSettings();applySettings();}})),
  {id:'mouse',tab:'controls',label:'Mouse speed',type:'range',min:0,max:9,def:5,get:()=>SET.mouse,set:v=>{SET.mouse=v;keepSettings();}}],
 ownMenu(){if(scene==='title'||scene==='menu'||scene==='play'){if(scene==='title')scene='menu';if(!menuUp())openMenu('main');}},
 pause(){down.clear();if(C)C.trigger(false);RabClock.pause();MIX.hold(true);},resume(){down.clear();RabClock.resume();MIX.hold(false);}});
window.dlab={V,get MENU(){return MENU;},SET,saveGame,loadGame,get SAVES(){return SAVES;},MIX,AM,AMAP,runAction:a=>runAction(a),get movers(){return movers;},get effects(){return effects;},frame:dt=>frame(dt),get C(){return C;},get P(){return P;},get ST(){return ST;},get scene(){return scene;},get info(){return info;},get level(){return level;},startMap,newGame,tryUse,leave,
  setSkill:s=>skill=s,get sprites(){return sprites;},get A(){return A;}};
