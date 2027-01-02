/* World of Xeen and Swords of Xeen, the game itself: the player's files, the world and its scripts, the party, fights, magic, shops, saves and what the keys do.
   Our own code. The page (index.html) lays out the screen and loads the modules; the engine's shared pieces do the loading screen (ui/loadscreen.js), the 3D view and
   the redraw loop (render/view3d.js), sound (audio/), saves (lib/saves.js), mods (mod/mods.js), old text (lib/text.js), settings (ui/options.js) and controllers (input/pad.js).
   A classic script on purpose: its top-level names are the page's, so the test pages can reach them. All pictures, sounds and words come from the player's copy. */
'use strict';
const $=id=>document.getElementById(id);
const S=4;                 // one map square, in world units
/* Classic (Xeen's frame, looking straight ahead, square by square) shows the original's own flat pictures instead (view-classic.js) */
const classicView=()=>typeof SET!=='undefined'&&SET.screen==='c'&&SET.look==='c'&&SET.move==='c';
// ---------- three.js (view3d.js, build3d.js) ----------
const {renderer,scene,camera,ripples,resize,renderWorld,view:view3d,start:runFrames}=XeenView3D.create({parent:$('view'),onError:e=>{console.error(e);try{toast('Something went wrong: '+(e.message||e)+'. The game carries on.');}catch(x){}},get xeenLayout(){return xeenLayout;}});
addEventListener('resize',()=>resize());

// ---------- the player's files ----------
let loaded='',curIdx=0;const files={};let sides={},side=null,area=null,world=null,pal=null;
/* item names live in the game program's data file (XEEN.DAT); optional. World of Xeen and Swords each have their own list */
const LETTER=Array.from({length:256},(_,i)=>RabText.decode([i]));   /* the letters of the game's code page (lib/text.js) */
const itemNames={},programs={};   /* programs: the words and window edges of each game's own program, for Classic's screens */
function readItemNames(b){const key=[98,111,103,117,115,0];let at=-1;
 for(let i=0;i+6<b.length;i++){let ok=true;for(let j=0;j<6;j++)if(b[i+j]!==key[j]){ok=false;break;}if(ok){at=i;break;}}
 if(at<0)return;const L=[];let t='';for(let i=at;i<b.length&&L.length<400;i++){if(b[i]===0){L.push(t);t='';}else t+=LETTER[b[i]];}
 const k=L.includes('Pass to Hart')?'swords':'world';itemNames[k]=L;
 /* ordinary items sit just before: from "long sword" up to the special list (weapons, armour, jewellery, other things) */
 const start=findText(b,'long sword',Math.max(0,at-3000),at);if(start>=0){const G=[];let u='';for(let i=start;i<at;i++){if(b[i]===0){G.push(u.trim());u='';}else u+=LETTER[b[i]];}
  const cat=n=>{const a=G.indexOf(n);return a;},r=cat('robes'),j=cat('ring'),o=cat('rod');
  if(r>0&&j>r&&o>j)itemNames[k+'Items']={weapons:G.slice(0,r),armour:G.slice(r,j),jewellery:G.slice(j,o),other:G.slice(o).filter(Boolean)};}}
function findText(b,t,from,to){outer:for(let i=from;i+t.length<=to;i++){for(let j=0;j<t.length;j++)if(b[i+j]!==t.charCodeAt(j))continue outer;return i;}return -1;}
/* special items (give/take kind 0x15): number minus 81 (World of Xeen) or 87 (Swords) is the place in that list */
function specialName(v){rulesOn();const sw=side&&side.key==='swords',L=itemNames[sw?'swords':'world'],i=v-(sw?87:81);if(L)return i>0&&i<L.length?L[i]:'';
 const Q=XeenRules.data.items&&XeenRules.data.items.special_items,q=Q&&Q.find(x=>x.id===i);return q?q.name:'';}   /* the ruleset's list when XEEN.DAT can't be read as it is */
/* the quest list: the special items the party carries (Xeen's own quest screen lists these) */
async function questList(){if(classic.on()&&!game.busy&&!menuOpen()){await classicly(c=>c.hero.notes(1));return;}if(!side||game.busy)return;const P=play();const sp=[...(P.marks.get(0x15)||[])].map(v=>specialName(v)||('special item '+v));
 game.busy=true;try{await choose('Quests',sp.length?'Special items the party carries:\n'+sp.join('\n'):'The party carries no special items yet.',['Done']);}finally{game.busy=false;}}
async function takeFiles(list){evCache.clear();const oldHash={};for(const k in CURS)if(files[CURS[k]])oldHash[k]=fileHash(files[CURS[k]]);
 if(list.length)loadScreen.progress('Reading your files',null);await new Promise(r=>XeenClock.later(r,30));
 const seen=[],pickedFile={},theirs=new Map();let gotDat=false,read=0;const all=list.reduce((n,f)=>n+(/^(XEEN|DARK|SWRD|INTRO)\.CC$/i.test(f.name||'')?f.size||0:0),0)||1;
 for(const f of list){const nm=(f.name||'').toUpperCase();if(speech.add(f))continue;if(ORIGINAL.test(nm)){if(betterFile(f,theirs.get(nm)))theirs.set(nm,f);continue;}if(nm==='XEEN.DAT'){gotDat=true;try{const b=f.bytes instanceof Uint8Array?f.bytes:new Uint8Array(await f.arrayBuffer());readItemNames(b);{const T=XeenProgram.read(b),k=T.strings.includes('Pass to Hart')?'swords':'world';if(k==='swords'){const M=XeenProgram.monsterTable(b);if(M)T.monsters=XEEN.readMonsters(M);}if(T.borders||!programs[k])programs[k]=T;}}catch(e){}continue;}
  if(nm==='XEEN.EXE'||nm==='SWORDS.EXE'){try{const k=nm==='XEEN.EXE'?'film':'swordsFilm',b=f.bytes instanceof Uint8Array?f.bytes:new Uint8Array(await f.arrayBuffer()),T=XeenProgram.read(b);if(T.strings.length&&(!programs[k]||T.strings.some(x=>x.includes('Hall of Legends'))))programs[k]=T;}catch(e){}continue;}   /* the words in the films */
  if(/^(XEEN|DARK|SWRD|INTRO)\.(CC|CUR)$/.test(nm)){if(/CUR$/.test(nm)&&fileRank(f)[0]===0){const b=f.bytes instanceof Uint8Array?f.bytes:new Uint8Array(await f.arrayBuffer());(otherCurs[nm]=otherCurs[nm]||new Set()).add(fileHash(b));(otherPrints[nm]=otherPrints[nm]||new Set()).add(RabSaves.fingerprint(b));}   /* saves made on the other version are still found */
   if(seen.includes(nm)&&!betterFile(f,pickedFile[nm]))continue;pickedFile[nm]=f;loadScreen.progress('Reading '+nm,Math.min(.99,read/all));seen.push(nm);}else continue;files[nm]=f.bytes instanceof Uint8Array?f.bytes:new Uint8Array(await f.arrayBuffer());if(/CC$/.test(nm))read+=files[nm].length;}
 const oldSides=sides;sides={};const notes=[];freshStarts();await theirSaves(theirs,notes);if(!seen.length&&!gotDat&&!theirs.size&&list.length)notes.push('None of the '+list.length+' file(s) were Xeen game files.');
 for(const [key,label,cc,cur] of [['clouds','Clouds of Xeen','XEEN.CC','XEEN.CUR'],['dark','Darkside of Xeen','DARK.CC','DARK.CUR'],['swords','Swords of Xeen','SWRD.CC','SWRD.CUR']]){
  if(!files[cc]||!files[cur]){if((files[cc]||files[cur])&&!(onlySide&&key!==onlySide))notes.push(files[cc]?label+' cannot begin: this '+cc+' has no new game\'s maps in it. Add '+cur+' from the installed game.':label+' needs '+cc+' too.');continue;}
  try{try{snd.reset();}catch(e){}const C=XEEN.readCC(files[cc],cc),U=XEEN.readCC(files[cur],cur);sides[key]=Object.assign(XEEN.readSide(C,U,label),{key});}
  catch(e){notes.push(e.message);}}
 // art and the monster list can come from either archive
 const art=[];for(const k of ['XEEN.CC','DARK.CC','SWRD.CC'])if(files[k])try{art.push(XEEN.readCC(files[k],k));}catch(e){}
 for(const s of Object.values(sides)){s.art=[s.cc,...art.filter(a=>a.label!==s.cc.label)];
  const list=f=>{for(const a of s.art){const b=a.get(f);if(b)return XEEN.readMonsters(b);}return [];};
  s.ownMonsters=s.key==='clouds'?list('xeen.mon'):s.key==='dark'?list('dark.mon'):(programs.swords&&programs.swords.monsters)||list('dark.mon').concat(list('xeen.mon'));   /* (game) Swords' own monsters are in its program, XEEN.DAT. (ours) without that file: Darkside's list, whose first 95 are nearly the same, and Clouds' behind it so that nobody is missing */
  s.monsters=XeenRules.monsters(s.key,s.ownMonsters);   /* the ruleset's numbers, and any mod's, over them */}
 /* the same game files loaded again: keep the progress made so far */
 for(const k in sides)if(oldSides[k]&&oldSides[k].play&&oldHash[k]&&oldHash[k]===fileHash(files[CURS[k]]))sides[k].play=oldSides[k].play;
 if(sides.clouds&&sides.dark&&sides.clouds.play&&sides.dark.play!==sides.clouds.play&&oldSides.dark&&oldSides.dark.play===oldSides.clouds.play)sides.dark.play=sides.clouds.play;
 {const seen=new Set();for(const k in sides){const pl=sides[k].play;if(pl&&pl.edits&&!seen.has(pl)){seen.add(pl);for(const e of pl.edits)applyEdit(e);}}}   /* carried-over progress: redo its map changes on the fresh maps */
 $('status').textContent='';const n=Object.keys(sides).length;$('loadmsg').textContent=window.__startErr||notes.join(' ')||(n?'':'Add your game files to begin.');return notes;}
/* (game) 07ff:1324: a new game begins with the maps and heroes that lie inside the archive itself, whatever .CUR stands beside it: that one is somebody's game, as the original left it.
   So the archive's own start is what we play from, and a CD image that holds no .CUR is enough. own: the player's .CUR, by which his older games with us are known. onlySide: one half alone was chosen */
const own={};let onlySide='';
function freshStarts(){for(const [k,,cc,cur] of GAMES){if(onlySide&&k!==onlySide&&k!=='swords'){delete files[cur];continue;}const b=files[cc]&&XeenWox.start(files[cc],k);if(!b||files[cur]===b)continue;if(files[cur])own[cur]=files[cur];files[cur]=b;}}
const GAMES=[['clouds','Clouds of Xeen','XEEN.CC','XEEN.CUR'],['dark','Darkside of Xeen','DARK.CC','DARK.CUR'],['swords','Swords of Xeen','SWRD.CC','SWRD.CUR']];
/* the engine's loading screen (ui/loadscreen.js): the player's files, then mods. It opens zips and CD images itself. World of Xeen's CD version keeps its own XEEN.CC and
   DARK.CC on its disc (GOG's GAME1.GOG, GAME/XEEN.CC inside); the ones in the folder beside it are the floppy version's (fileRank chooses) */
let made=false,MODS=[];const modArt=new Map(),RULESET={version:null,files:XeenRules.FILES.map(f=>f+'.yaml')};
/* the Rabblings badge and menu (ui/menu.js): F10, the badge or a controller's menu button. It is made first, so that its keys come before the game's. While it is open the
   game's own clock stands still (clock.js), and with it steps, monsters, fights, films, windows that wait, and every sound */
let MODSAID=[],showUntil=0;   /* what the mod loader said; the still picture is drawn again for a moment after a change, so that the change is seen behind the menu */
const NOW='Finish what the party is doing first (a fight, a conversation, a shop); then this can be done.',seeIt=()=>{showUntil=performance.now()+2500;};
const STYLE_OF={up2:'scale2x',up4:'scale4x',smooth:'smooth'},ART_OF={scale2x:'up2',scale4x:'up4',smooth:'smooth'};   /* the picture styles of every game (render/upscale.js), by the names Xeen keeps them under */
const MENU=window.xeenMenu=RabMenu.create({game:'xeen',title:'World of Xeen',how:{opts:XeenSettings.OPTS,get set(){return settings.how.set;},choose(k,v){seeIt();return settings.how.choose(k,v);},waits:k=>settings.how.waits(k),from:k=>settings.how.from(k)},
 pause(){for(const k in keys)keys[k]=false;XeenClock.hold();speech.hold();if(xeenLayout.phone)xeenLayout.phone.release();const c=soundOut();if(c&&c.state==='running')c.suspend();},
 resume(){for(const k in keys)keys[k]=false;XeenClock.go();speech.go();const c=soundOut();if(c&&c.state==='suspended')c.resume();},
 settings:[
  {id:'diff',tab:'how',label:'Difficulty',type:'choice',def:'classic',from:()=>settings.from('diff'),options:Object.keys(XeenCombat.DIFF).map(k=>[k,XeenCombat.DIFF[k].name]),get:()=>SET.diff,set:v=>{SET.diff=v;},note:XeenSettings.WHY},
  {id:'panels',tab:'how',label:'Panels',type:'choice',def:'framed',from:()=>settings.from('panels'),options:[['framed','Framed'],['floating','Floating']],get:()=>XeenSettings.get('panels','framed'),set:v=>{XeenSettings.keep('panels',v);seeIt();xeenLayout.draw(true);},note:'With Screen layout on Panels: they stand round the view, or lie over a view that fills the window. A window that is small or higher than wide always has them float.'},
  {id:'sound',tab:'sound',label:'Sound',type:'toggle',def:true,get:()=>snd.on,set:v=>setSound(v),note:'Everything at once: effects, music and speech. N does the same.'},
  {id:'music',tab:'sound',label:'Music',type:'toggle',def:true,get:()=>SET.music!=='c',set:v=>{SET.music=v?'r':'c';applySet('music');},note:'The game\'s own songs, played on a synth made to sound like the card they were written for.'},
  {id:'speech',tab:'sound',label:'Speech',type:'toggle',def:true,get:()=>speechOn,set:v=>setSpeech(v),note:'The CD\'s spoken lines, when its MUSIC folder, or the disc\'s image with its .cue, is among your files.'},
  {id:'text',tab:'sound',label:'Speech text',type:'toggle',def:true,get:()=>!SET.quiet,set:v=>{SET.quiet=!v;},note:'The words on screen while people speak, as in the original\'s own control panel.'},
  RabUpscale.setting({id:'artMode',under:'art',get:()=>SET.art==='r'?STYLE_OF[SET.artMode]||'scale2x':'orig',
   set:v=>{seeIt();if(v!=='orig')SET.artMode=ART_OF[v];settings.how.choose('art',v==='orig'?'c':'r');applySet('art');}}),
  ...RabWeather.settings({under:'wear',layers:RabWeather.STONE,get:()=>SET.wearMix,set:(v,chosen)=>{seeIt();SET.wearMix=v;if(chosen)settings.how.choose('wear','r');applySet('wear');}})],
 cancel(){if(game.busy||menuOpen()||$('msg').style.display==='block')dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true}));},
 saves:box=>savesTab(box),
 mods:{list:()=>MODS.map(m=>(m.name||m.id)+(m.version?', version '+m.version:'')),report:()=>MODSAID,layered:()=>settings.layered(),meant:()=>{seeIt();settings.meant();}},
 ownMenu(){if(classic.on()&&!game.busy&&!menuOpen())classicPanel();else tell(game.busy||menuOpen()?NOW:'The game\'s own control panel belongs to Xeen\'s own frame: under How it plays, set Screen layout to Xeen frame.');},
 leave(){const go=()=>{location.href='../index.html';};if(saveGame(true)||!unkept){go();return null;}
  const a=advOf(side.key),t=unkept;return {why:saves.error+' Put it in a file, or what has happened since the last save is lost.',file:()=>toFile(a,t),go};},
 /* beside Xeen's frame where the window has room; where the frame fills it, the badge fades until the mouse, a finger or a key stirs */
 get fade(){return !made||noMargin();}});
const noMargin=()=>{if(xeenLayout.phone&&xeenLayout.phone.on())return false;const q=xeenLayout.rect();return SET.screen==='c'&&!!side&&innerWidth-q.x-q.w<64&&q.y<64;};
/* with no margin the top corners are taken, by the view's gem and the panel's: the badge goes to the nearest free corner, the bare stone under the arrows (row 189 of the frame's 200 and below) */
const COARSE=matchMedia('(pointer:coarse)'),seatBadge=()=>{if(xeenLayout.phone&&xeenLayout.phone.on()||xeenLayout.wide&&xeenLayout.wide.on())return;if(!made||!noMargin()){MENU.seat(null);return;}
 const q=xeenLayout.rect(),h=Math.max(COARSE.matches?44:28,innerHeight-(q.y+q.h*189/200));MENU.seat({x:innerWidth-64,y:innerHeight-h,w:64,h},Math.min(COARSE.matches?44:48,h));};
addEventListener('resize',()=>setTimeout(seatBadge,0));setInterval(()=>{seatBadge();if(made&&!noMargin())MENU.badge.classList.remove('away');},300);
const DEV=document.body.classList.contains('dev');   /* ?dev in the address: tools for making the page */
const loadScreen=RabLoad.create({box:$('loadbox'),game:'xeen',discs:true,tracks:true,rules:['xeen','xeen-swords'],
 /* the loading screen's Original / Rabblings toggle: the two ends of the menu's slider */
 how:{mode:()=>settings.how.mode(),set:v=>settings.how.all(v)},
 about:{"status": "Being tested. Clouds and Darkside load together as World of Xeen. Choose the original's screens or our own, with free movement. A program pressing a player's keys has reached all four endings (Clouds, Darkside, World, Swords) from a new game. Hardly tried on real phones yet. Tell us what you find.", "bring": "your own copy: the whole game folder, a zip of it, or the CD image. Saved games of the original in it are found too.", "buy": {"label": "Might and Magic 6-pack Limited Edition on GOG, which includes World of Xeen and Swords of Xeen", "href": "https://www.gog.com/en/game/might_and_magic_6_limited_edition"}},
 start:'Start',accept:'.cc,.cur,.dat,.exe,.ogg,.wox,.sav',ruleset:RULESET,onStart:got=>startFrom(got),titles:[
 {id:'world',name:'World of Xeen',needs:['XEEN.CC','DARK.CC'],note:'Clouds and Darkside together, as one world. Add the whole game folder if you can: XEEN.DAT gives the game its own words and screens, XEEN.EXE and INTRO.CC its films, and the MUSIC folder, or a disc image with its .cue, lets people speak.'},
 {id:'clouds',name:'Clouds of Xeen alone',needs:['XEEN.CC']},{id:'dark',name:'Darkside of Xeen alone',needs:['DARK.CC']},
 {id:'swords',name:'Swords of Xeen',needs:['SWRD.CC'],note:'Add its XEEN.DAT too, for its own words, items and screens.'}]});
{const [dir,some]=loadScreen.element.querySelectorAll('.rl-d1 input'),go=loadScreen.element.querySelector('.rl-go');dir.id='folder';some.id='files';go.id='enter';}   /* names the test pages know them by */
let starting=false;
async function startFrom({title,all,mods,report}){if(starting)return;starting=true;try{await rulesReady;MODS=mods||[];const said=MODSAID=[...(report||[]),...XeenRules.lay(MODS)];
  {const mine=MODS.filter(m=>!m.meta||m.meta.game==null||String(m.meta.game)===(title.id==='swords'?'xeen-swords':'xeen')),W=RabMods.settings(mine,{options:XeenSettings.ALL,never:XeenSettings.NEVER,sliders:XeenSettings.OPTS.map(o=>o.k).filter(k=>k in XeenSettings.ALL)});settings.mods(W,mine.map(m=>m.id).join('|'));said.push(...W.report);
   if(settings.layered())said.push('Settings from your mods: '+Object.keys(W.values).join(', ')+'. They are marked M in this menu, and yours come back when the mods are gone.');}
  modArt.clear();for(const m of MODS)for(const [path,f] of m.resources){const k=/^art\/([^\/]+)$/.exec(path);if(k)try{modArt.set(k[1],await f.read());}catch(e){said.push(m.name+'/'+path+' could not be read.');}}
  const other={clouds:'DARK.CUR',dark:'XEEN.CUR'}[title.id];onlySide=other?title.id:'';if(other){all=all.filter(x=>x.file.name.toUpperCase()!==other);delete files[other];}   /* one side alone: the other's archive still lends its pictures */
  const notes=await takeFiles(all.map(x=>{try{x.file.relPath=x.path;}catch(e){}return x.file;}));if(MODS.length&&said.length)console.info(said.join('\n'));
  const want=title.id==='world'?'clouds':title.id;if(!Object.keys(sides).length)return;enter(sides[want]?want:null);if(notes.length)tell(notes.join(' '));else if(MODS.length&&said[0])tell(said[0]+(said.length>1?' '+(said.length-1)+' more about your mods in the Rabblings menu (the badge, or F10), under Mods.':''));}
 catch(e){console.error(e);$('loadmsg').textContent='The files could not be read: '+(e.message||e);}finally{starting=false;loadScreen.done();}}
function enter(want){const keys=Object.keys(sides);if(!keys.length)return;$('load').style.display='none';buildMenu();
 const found=keys.map(k=>sides[k].label+': '+sides[k].mazes.size+' maps').join(', ');loaded='Loaded '+found+'.';
 const k=want&&!(side&&sides[side.key]&&advOf(side.key)===advOf(want))?want:side&&sides[side.key]?side.key:keys[0],same=k===(side&&side.key)&&sides[k]===side;if(same){$('status').textContent=loaded;return;}
 const keep=k===(side&&side.key)?{...player}:null;pickSide(k,keep?curIdx:0);if(keep){Object.assign(player,keep);game.lastSq=Math.floor(player.x/S)+','+Math.floor(-player.z/S);game.lastKey=game.lastSq+':'+facing();}else beginGame();}
/* the beginning. Classic: the companies' signs and the opening film, then the title and its menus. Everything else: straight in, or on with the saved game */
const filmsOn=()=>SET.screen==='c'&&SET.films!=='r'&&classic.on();
/* (ours) World of Xeen always begins in Vertigo, and so it does in Classic. Elsewhere a new game may begin on the Darkside: where its Town Portal comes out in Castleview */
async function whereToBegin(){const P=play();if(SET.screen==='c'||!sides.clouds||!sides.dark||advOf(side.key)!=='world'||!P.party||!sides.dark.mazes.has(29))return;const g=game.gen,was=game.busy;game.busy=true;let r;
 try{r=await whileAsking(()=>choose('A new game','Where does the journey begin?',['Vertigo, on the Clouds side','Castleview, on the Darkside'],true));}finally{if(g===game.gen)game.busy=was;}
 if(g!==game.gen||r!==1)return;Object.assign(P.party,CASTLEVIEW);P.home='dark';P.started=false;startParty(true);}
async function beginGame(){if(!filmsOn()){startParty(true);offerContinue();return;}
 const a=advOf(side.key);offered.add(a);const d=await keptGame(a);
 if(d&&d.plays){startParty(true);game.busy=true;asking++;let r;const g=game.gen;try{r=await choose('Welcome back','A saved game from '+new Date(d.at).toLocaleString()+' is kept in this browser. Carry on from there?',['Continue','Title screen']);}finally{asking--;if(g===game.gen)game.busy=false;}   /* (ours): the original keeps no game of its own accord */
  if(g!==game.gen)return;if(r!==1){if(r===0)await loadSave(d,a);return;}}
 if(side.key!=='swords'){game.busy=true;try{await whileAsking(()=>opening.film('dark',{later:!!opening.seen.opening}));}finally{game.busy=false;}}await titleScreen();}
/* the title screen, until a game is begun or loaded */
async function titleScreen(){const a=advOf(side.key);stopEvents();let r;
 for(;;){game.busy=true;try{r=await whileAsking(()=>opening.title());if(r&&r.go==='start'&&!await whileAsking(()=>wayClear(a)))continue;}finally{game.busy=false;}
  if(!r){startParty(true);return;}if(r.go!=='load')break;if(await loadKept(r.slot)){musicHere();return;}}
 await freshGame();if(sides.clouds&&side.key!=='clouds'&&a==='world')pickSide('clouds');const P=play();P.war=r.war;P.playedMs=0;startParty(true);saveToSlot(r.i,r.name);musicHere();}
/* everything as it was in the game's files */
async function freshGame(){const a=advOf(side.key);for(const k of advSides(a))sides[k].play=null;for(const x of [...game.done])if(advSides(a).includes(x.split(':')[0]))game.done.delete(x);game.altCache=null;
 await takeFiles([]);side=sides[side.key]||Object.values(sides)[0];$('load').style.display='none';pickSide(side.key);}
/* fresh: a new game, where the first square's own script runs too (Swords of Xeen opens with one: the Pharaoh's servant and his purse) */
function startParty(fresh){unmoved='new';const P=play();if(P.started||!P.party)return;P.started=true;
 if(P.home&&side.key!==P.home&&sides[P.home]){const yaw=player.yaw;pickSide(P.home);player.yaw=yaw;}   /* back to the side the party started on */
 const pp=XeenScript.beginsAt(side.key,P.party);if(side.mazes.has(pp.map)){teleport(pp.map,pp.x,pp.y);player.yaw=-pp.dir*Math.PI/2;if(fresh)game.lastSq=game.lastKey='';else game.lastKey=game.lastSq+':'+facing();}}
function buildMenu(){ // every loaded game in one list, grouped
 const world=sides.clouds&&sides.dark;
 $('area').innerHTML=GAMES.filter(g=>sides[g[0]]).map(([k])=>{const sd=sides[k];
  const head=world&&(k==='clouds'||k==='dark')?'World of Xeen: '+(k==='clouds'?'Clouds side':'Darkside'):sd.label;
  return `<optgroup label="${esc(head)}">`+sd.areas.map((a,i)=>`<option value="${k}:${i}">${a.outdoors?'Outdoors':esc(mapName(a.id,sd)||'')||'Map '+a.id+' ('+styleName(a.style)+')'}${a.outdoors&&i?' '+(i+1):''} · ${a.w/16}x${a.h/16}</option>`).join('')+'</optgroup>';}).join('');}
/* GOG folders hold several copies of some files; always pick the same one: not a save copy, then World of Xeen's CD version (the WORLD folder:
   its DARK.CUR is a clean start, while the floppy one beside it is somebody's half-played game), then the shallowest, then by name */
const pathOf=f=>String(f.relPath||f.webkitRelativePath||f.name||'').toLowerCase();
const fileRank=f=>{const p=pathOf(f);return [/(^|\/)(save|saves|__support|backup)(\/|$)/.test(p)?1:0,/(^|\/)world\/[^\/]*$|^game\/(xeen|dark|intro)\.cc$/.test(p)?0:1,p.split('/').length,p];};
const betterFile=(a,b)=>{if(!b)return true;const x=fileRank(a),y=fileRank(b);for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]<y[i];return false;};
const missingArt=new Set();   // picture files a map asks for that the player's files do not have (shown in tests)
/* (game) 09cc:02b4: the towers and old dungeons on maps 113 to 120 and 124 to 128 of the Darkside are furnished from Clouds: which kinds of picture come from there */
const LENT={113:'t',114:'t',115:'t',116:'t',128:'t',117:'tm',118:'tm',119:'tm',120:'tm',124:'tm',125:'tpw',126:'tpw',127:'tpw'};
const lent=k=>!!side&&side.key==='dark'&&!!area&&!!sides.clouds&&(LENT[area.id]||'').includes(k);
const lentKind=n=>/\.[o0]bj$/.test(n)?'t':/\.(mon|att)$/.test(n)?'m':/\.pic$/.test(n)?'p':/\.(gnd|til|srf|fwl|swl)$|^(town|cave|towr|cstl|dung|scfi)\.sky$/.test(n)?'w':'-';
const monsterList=()=>lent('m')?sides.clouds.monsters:side.monsters;
function getArt(name){if(!side)return null;{const m=modArt.get(name);if(m)return m;}   /* a mod's own file of that name */if(lent(lentKind(name)))for(const a of sides.clouds.art)if(a.label==='XEEN.CC'){const b=a.get(name);if(b)return b;}for(const a of side.art){const b=name[0]==='#'?a.getId(parseInt(name.slice(1),16)):a.get(name);   /* '#659': a file whose name we don't know, by its archive number */if(b)return b;}missingArt.add(side.key+':'+name);return null;}
function pickSide(k,i=0){stopEvents();side=sides[k];classic.setProgram(programs[k==='swords'?'swords':'world']||programs.world||programs.swords);classic.reset();
 let pb=getArt('mm4.pal');pal=XEEN.readPalette(pb||new Uint8Array(768));if(typeof flat!=="undefined")flat.forget();if(window.xeenLayout)xeenLayout.reset();   /* after the palette: the Classic frame draws at once */
 pickArea(i);}
function styleName(s){return {town:'town',cave:'cave',towr:'tower',cstl:'castle',dung:'dungeon',scfi:'sci-fi'}[s]||s;}

// ---------- pictures to textures, with the art option ----------
let artMode='orig',wear=null;   /* wear: the player's overlays, or none */
const build3d=XeenBuild3D.create({S,modernLooks:()=>{try{return !!(LOOKS&&LOOKS.on);}catch(e){return false;}},lookOf:sp=>{const u=sp.userData;return u.anim&&(u.glow||u.stats&&u.stats.look)?monsterLook(u,u.anim,Math.floor(XeenClock.now()/110),XeenClock.now()):0;},swingOf:id=>{const b=getArt(side.key==='clouds'||lent('p')?'xeenpic.dat':'darkpic.dat');return b?b[id]|0:0;},get getArt(){return getArt;},get pal(){return pal;},get side(){return side;},get artMode(){return artMode;},get wear(){return wear;},get renderer(){return renderer;},get world(){return world;},get scene(){return scene;},get area(){return area;},get classicView(){return classicView;},get drawMiniBase(){return drawMiniBase;},get placePlayer(){return placePlayer;},get $(){return $;},get loaded(){return loaded;},get combat(){return combat;},get cellAt(){return cellAt;},get player(){return player;},get play(){return play;},get hereMaze(){return hereMaze;},get monsterList(){return monsterList;},get SET(){return SET;},get inTheDark(){return inTheDark;},set world(w){world=w;}}),{buildWorld,frameTotal,darken,placeMonster,sceneryOf,groundY,lightUp,passable,MOUNTAIN,applyLight,turnSky,roofOrSky,updateFacing,updateAnim,objFile,skyFile,upscale2x}=build3d;

// ---------- building an area ----------
function pickArea(i){if(area)keepSeen();if(!side.areas.length){const w=side.label+': no maps could be read from these files.';$('status').textContent=w;tell(w);return;}curIdx=+i;area=side.areas[+i];if(typeof flat!=='undefined')flat.forget();$('area').value=side.key+':'+i;buildWorld();}
function cellAt(x,y){ // area-wide square -> {maze,lx,ly,sq}
 if(!world||x<0||y<0||x>=area.w||y>=area.h)return null;
 const mz=world.grid[(y>>4)*(area.w>>4)+(x>>4)];if(!mz)return null;
 return {maze:mz,lx:x&15,ly:y&15,sq:XEEN.square(mz,x&15,y&15)};}
/* a monster swings: play its NNN.att frames once */
/* the game's own sound effects (xeen/sound.js), from whichever side's files hold them */
/* the CD's spoken lines (speech.js), when the player has added the MUSIC folder */
let speechOn=XeenSettings.get('speech')!=='off';
const speech=XeenSpeech.create({on:()=>speechOn&&snd.on});
const MIX=RabMixer.create({volume:.7}),wakeSound=MIX.unlock;MIX.unlock=()=>{if(!XeenClock.held)wakeSound();};let heard=null;const context=MIX.context,soundOut=()=>heard;MIX.context=()=>heard=context();   /* soundOut: the page's sound, once there is any */
const snd=XeenSound.create({mixer:MIX,on:XeenSettings.get('sound')!=='off',
 get:n=>{if(side&&side.cc){const b=side.cc.get(n);if(b)return b;}for(const k in sides){const b=sides[k].cc&&sides[k].cc.get(n);if(b)return b;}return null;}});
/* music: the game's own songs, chosen as the game chooses them (Clouds: one per kind of place; Darkside: one of seven at random) */
const music=XeenMusic.create({mixer:MIX});
/* the AdLib effects: footsteps, doors, blows on the party, spells (effects.js) */
const adlib=XeenEffects.create({music,on:()=>snd.on&&!!side,driver:()=>{for(const l of side.key==='swords'?['SWRD.CC','INTRO.CC']:['INTRO.CC','XEEN.CC','SWRD.CC']){const a=archive(l),b=a&&a.get('promus');if(b)return b;}return null;}});
for(const ev of ['pointerdown','keydown','touchstart'])addEventListener(ev,()=>music.unlock(),{capture:true,passive:true});
const MUSIC_PLACES=['outdoors.m','town.m','cavern.m','dungeon.m','castle.m'];
const MUSIC_DARK=[['outday1.m','outday2.m','outday4.m','outnght1.m','outnght2.m','outnght4.m','daydesrt.m'],['townday1.m','twnwlk.m','newbrigh.m','twnnitea.m','twnniteb.m','twnwlk.m','townday1.m'],
 ['cavern1.m','cavern2.m','cavern3a.m','cavern1.m','cavern2.m','cavern3a.m','cavern1.m'],['dngon1.m','dngon2.m','dngon3.m','dngon1.m','dngon2.m','dngon3.m','dngon1.m'],
 ['cstl1rev.m','cstl2rev.m','cstl3rev.m','cstl1rev.m','cstl2rev.m','cstl3rev.m','cstl1rev.m'],['sf05.m','sf05.m','sf05.m','sf05.m','sf05.m','sf05.m','sf05.m']];
const MUSIC_SHOPS={clouds:['bank.m','smith.m','guild.m','tavern.m','temple.m','grounds.m'],dark:['bank.m','sf09.m','guild.m','tavern.m','temple.m','smith.m']};
const songBytes=n=>(side&&side.cc&&side.cc.get(n))||null;
function musicWanted(){return snd.on&&SET.music!=='c';}
function musicHere(){if(!side||!musicWanted()){music.stop();return;}const mz=hereMaze();if(!mz)return;const k=mz.wallKind|0;let n;
 if(side.key==='dark'){const i=mz.outdoors?Math.min(5,k):[1,2,3,4,3,5][k]||1;const key='dark:'+mz.id;if(game.songFor!==key){game.songFor=key;game.song=MUSIC_DARK[i][Math.floor(Math.random()*7)];}n=game.song;}
 else n=mz.outdoors?'outdoors.m':MUSIC_PLACES[Math.min(4,[1,2,3,4,3,5][k]||1)];
 music.play(n,songBytes(n));}
function musicShop(id){if(!musicWanted())return;const n=(MUSIC_SHOPS[side.key==='dark'?'dark':'clouds']||[])[id];if(n&&songBytes(n))music.play('shop:'+n,songBytes(n));}
function setSound(on){snd.setOn(on);if(on)XeenClock.later(musicHere,0);else music.stop();XeenSettings.keep('sound',on?'on':'off');}
function setSpeech(on){speechOn=on;if(!on)speech.stop();XeenSettings.keep('speech',on?'on':'off');}
function playAttack(sp,quiet){if(!quiet&&sp.userData.stats&&sp.userData.stats.voc)snd.play(sp.userData.stats.voc,.8);const A=sp.userData.anim;if(!A)return;const f=A.file.replace(/\.mon$/,'.att'),n=side.art.some(x=>x.get(f))?frameTotal(f):0;if(!side.art.some(x=>x.get(f))||n<1)return;
 const now=XeenClock.now();A.att={file:f,n,from:now,until:now+110*n+60};A.cur='x';}
/* a hero's full hit and spell points, from level, class, race and stats (heroes.js) */
const statGift=m=>k=>XeenRules.statBonus(statNow(m,k));
function setMax(m){const o={gear:a=>rulesOn()?gearAttr(m,a):0};m.maxHp=XeenHeroes.maxHp(m,statGift(m),o);m.maxSp=XeenHeroes.maxSp(m,statGift(m),o);}
/* full hit and spell points follow the statistics, skills, conditions and things worn: worked out again whenever those may have changed */
function refreshHeroes(){for(const m of (((side&&side.play)||{}).party||{members:[]}).members)setMax(m);}

// ---------- map events: signs, people, doorways (stage 2) ----------
// what we know of the commands is in FORMATS.md; anything not handled yet is skipped
const game={gen:0,closeMsg:null,run:false,done:new Set(),answer:1,busy:false,lastSq:'',lastKey:'',seenTown:new Set()};
const evCache=new Map();
function mazeEvents(id){const k=side.key+':'+id;if(evCache.has(k))return evCache.get(k);
 const nm=XEEN.mazeName(id),b=side.cur.get(nm+'.evt')||side.cc.get(nm+'.evt'),tb=side.cc.get(XEEN.textName(id))||side.cur.get(XEEN.textName(id));
 const v={lines:XEEN.readEvents(b),texts:XEEN.readTexts(tb),raw:XEEN.readRaw(tb)};evCache.set(k,v);return v;}
function areaEvents(){const map=new Map();
 for(const a of area.mazes){const ev=mazeEvents(a.id),s8=v=>v>127?v-256:v,calls=new Set(ev.lines.filter(l=>l.op===25).map(l=>s8(l.p[0])+','+s8(l.p[1])));
  for(const l of ev.lines){if(calls.has(l.x+','+l.y))continue;   /* squares reached only by a subroutine call */const key=(a.gx*16+l.x)+','+(a.gy*16+l.y);if(!map.has(key))map.set(key,{maze:a,ev,x:l.x,y:l.y,lines:[]});map.get(key).lines.push(l);}}
 return map;}
const facing=()=>((Math.round(-player.yaw/(Math.PI/2))%4)+4)%4;   // 0 north, 1 east, 2 south, 3 west
let toastT=0,toastAt=0,told=[];
/* a word in passing. In Classic the original's silence is kept: only what it says itself (in its own windows) and what is wrong with files or saves (tell) shows */
function toast(t){if(t&&!classic.on())tell(t);}
function tell(t){if(!t)return;const e=$('toast');const now=XeenClock.now();
 told=now-toastAt<1500&&e.style.display==='block'&&told.join(' · ').length<200?[...told,t]:[t];toastAt=now;e.style.display='block';fitToast();XeenClock.cancel(toastT);toastT=XeenClock.later(()=>e.style.display='none',3500);}
/* Of several pieces of news the newest is always wholly there to read: the oldest make room first, each as a whole, and one too long for its place alone gets smaller letters and more lines.
   put(i) writes the news from number i on into el; box: what el may not leave, if that is more than itself */
function fitNews(el,n,put,box){const r=document.createRange(),ok=()=>{r.selectNodeContents(el);const q=r.getBoundingClientRect();if(el.scrollWidth>el.clientWidth+1||q.width>el.clientWidth+1||q.height>el.clientHeight+1)return false;
  if(!box)return true;const b=box.getBoundingClientRect();return [...box.children].every(c=>{const k=c.getBoundingClientRect();return !k.height||k.top>=b.top-1&&k.bottom<=b.bottom+1;});};
 el.style.fontSize=el.style.whiteSpace='';if(n<1){put(0);return;}for(let i=0;i<n;i++){put(i);if(!el.clientWidth||ok())return;}
 el.style.whiteSpace='normal';for(let f=parseFloat(getComputedStyle(el).fontSize);!ok()&&f>10;)el.style.fontSize=(f=Math.max(10,f-1))+'px';}
const newsFrom=i=>told.slice(i).join(' · '),/* (and where even that is not enough, the line of a phone grows upwards) */fitToast=()=>{const e=$('toast');if(e.style.display==='block'){e.style.height=e.style.marginTop='';fitNews(e,told.length,i=>{e.textContent=newsFrom(i);});
 const r=document.createRange();r.selectNodeContents(e);const more=Math.ceil(r.getBoundingClientRect().height-e.clientHeight);if(more>1&&document.body.classList.contains('phone')){e.style.height=e.offsetHeight+more+'px';e.style.marginTop=-more+'px';}}};addEventListener('resize',()=>setTimeout(fitToast,150));
/* a key still held from before answers nothing */
const heldOn=e=>{if(RabPad.withMod(e))return true;if(!e.repeat)return false;e.preventDefault();e.stopImmediatePropagation();return true;};
/* the face of whoever speaks, from the player's files, beside the words; the mouth moves while the line is spoken, or about as long as it takes to read */
function faceOn(n,text){const m=$('msg'),old=m.querySelector('.face');if(old)old.remove();m.classList.remove('fight');if(n==null)return;const f='face'+String(n).padStart(2,'0')+'.fac',p=xeenLayout.pic(f,0);if(!p)return;
 const box=document.createElement('div'),c=document.createElement('canvas');box.className='face';c.width=p.width;c.height=p.height;box.appendChild(c);m.insertBefore(box,m.firstChild);const until=XeenClock.now()+Math.min(6000,(text||'').length*45);
 const show=()=>{if(!box.isConnected)return;const talks=speech.speaking()||XeenClock.now()<until,q=talks&&xeenLayout.pic(f,smithRnd(0,3))||p,g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.drawImage(q,0,0);if(m.style.display!=='none')XeenClock.later(show,165);};show();}
function say(title,text,ask,face){return new Promise(res=>{const m=$('msg');faceOn(face,text);m.querySelector('h3').textContent=title||'';m.querySelector('h3').style.display=title?'':'none';
 m.querySelector('.t').textContent=text||'';const bb=m.querySelector('.b');bb.innerHTML='';m.style.display='block';m.classList.add('open');
 if(document.exitPointerLock)document.exitPointerLock();
 const done=v=>{removeEventListener('keydown',kh,true);m.style.display='none';m.classList.remove('open');game.closeMsg=null;res(v);};game.closeMsg=done;
 const btn=(l,v)=>{const b=document.createElement('button');b.textContent=l;b.onclick=()=>done(v);bb.appendChild(b);};
 if(ask){btn('Yes',0);btn('No',1);}else btn('Continue',1);layoutButtons(bb,ask?2:1);
 /* a key that closes the box stops there, so Enter doesn't also attack and Esc doesn't also leave turn-based */
 const kh=e=>{if(heldOn(e))return;const stop=v=>{e.preventDefault();e.stopImmediatePropagation();done(v);};if(ask&&e.code==='KeyY')stop(0);else if(ask&&(e.code==='KeyN'||e.code==='Escape'))stop(1);
  else if(!ask&&(e.code==='Space'||e.code==='Enter'||e.code==='Escape'))stop(1);};
 addEventListener('keydown',kh,true);for(const k in keys)keys[k]=false;});}
// widths of the values in give/take commands (gold and experience use 4 bytes)
const width=t=>XeenScript.valueWidth(t);
/* a give-and-take: what goes, what comes, each a kind and a value of the size that kind has */
function giveTake(p){const val=o=>{const n=width(p[o]);let v=0;for(let i=n;i>=1;i--)v=v*256+(p[o+i]||0);return [p[o],v,o+1+n];},a=val(0),b=val(a[2]);return {take:[a[0],a[1]],give:[b[0],b[1]]};}
/* what the party has: gold and gems as numbers; everything else (quest flags, keys, awards, skills) as marks by kind */
/* ---------- saving: kept in this browser on this device only (localStorage), one save per set of game files ---------- */
const hashCache=new WeakMap();
function fileHash(b){if(!b)return '';if(!hashCache.has(b)){let h=b.length>>>0,g=0x9e3779b9;for(let i=0;i<b.length;i++){h=Math.imul(h^b[i],16777619)>>>0;g=(g+h)>>>0;}hashCache.set(b,h.toString(36)+g.toString(36));}return hashCache.get(b);}
const CURS={clouds:'XEEN.CUR',dark:'DARK.CUR',swords:'SWRD.CUR'};
const otherCurs={},otherPrints={};   /* every version of each .CUR the player has loaded (GOG has two of World of Xeen's), by its hash */
/* one save per adventure (World of Xeen = Clouds + Darkside, or Swords), so loading another game alongside does not lose it */
const advOf=k=>k==='swords'?'swords':'world';
const advSides=a=>Object.keys(sides).filter(k=>advOf(k)===a);
const keyFile=k=>own[CURS[k]]||files[CURS[k]];   /* the file a player's copy is known by: his own .CUR where he has one */
function advKeys(a){const out=[];for(const k of (a==='swords'?['swords']:['clouds','dark']))if(sides[k]&&files[CURS[k]])out.push('xeenlab-save:'+a+':'+fileHash(keyFile(k)));return out;}
function otherKeys(a){const out=[];for(const k of (a==='swords'?['swords']:['clouds','dark']))for(const h of otherCurs[CURS[k]]||[])out.push('xeenlab-save:'+a+':'+h);return out;}
function legacyKey(){let sig='';for(const k of Object.keys(sides).sort()){const b=keyFile(k);if(b)sig+=k+fileHash(b);}return 'xeenlab-save:'+sig;}   /* saves made before December 2026 */
const curOf=a=>{for(const k of (a==='swords'?['swords']:['clouds','dark']))if(sides[k]&&files[CURS[k]])return keyFile(k);return null;};
/* the shared saves (saves.js, lib/saves.js): an automatic game and ten named places for each adventure */
const SAVEHOW={copy:curOf,same:a=>(a==='swords'?['swords']:['clouds','dark']).flatMap(k=>[...(otherPrints[CURS[k]]||[]),...[own[CURS[k]],files[CURS[k]]].filter(Boolean).map(b=>RabSaves.fingerprint(b))]),
 old:a=>[...advKeys(a),...otherKeys(a)],whole:legacyKey,ruleset:a=>XeenRules.version(a),mods:()=>MODS.map(m=>({id:m.id,name:m.name,version:m.version}))},saves=XeenSaves.create(SAVEHOW),slotList=()=>saves.list(advOf(side.key));
const pack=(k,v)=>v instanceof Set?{__set:[...v]}:v instanceof Map?{__map:[...v]}:v;
const unpack=(k,v)=>v&&v.__set?new Set(v.__set):v&&v.__map?new Map(v.__map):v;
let lastSave=0,safePos=null;
setInterval(()=>{if(!XeenClock.held&&side&&side.play&&document.visibilityState==='visible'&&$('load').style.display==='none'&&!(window.xeenOpening&&xeenOpening.player.on))side.play.playedMs=(side.play.playedMs||0)+1000;},1000);   /* how long this game has been played, for the final score */
/* where the party stands, kept only while walking normally: not mid-dialog, not flying through rock */
/* sure: the party stands on solid ground though something is going on (a fight, a square's own script) */
function notePos(sure){if(!side||!world||(game.busy&&sure!==true)||player.fly||sides[side.key]!==side)return;
 const gx=Math.floor(player.x/S),gy=Math.floor(-player.z/S),c=cellAt(gx,gy);if(!c)return;const at=area.mazes.find(m=>m.maze===c.maze)||{gx:0,gy:0};
 safePos={side:side.key,map:c.maze.id,lx:gx-at.gx*16,ly:gy-at.gy*16,yaw:player.yaw};}
/* the whole game as it stands, as text */
function saveText(a){const plays={};for(const k of advSides(a))if(sides[k].play&&!(k==='dark'&&sides.clouds&&sides[k].play===sides.clouds.play))plays[k]=Object.assign({},sides[k].play,{found:undefined});   /* found: what a script still has in its hands */
 const mine=advSides(a),done=[...game.done].filter(d=>mine.includes(d.split(':')[0]));
 return JSON.stringify(Object.assign({v:2,doneV:2,at:Date.now(),gid:side.play.gid},safePos,{plays,done}),pack);}
/* one game under two marks? Games from before there were marks have only the time they were saved, which says nothing */
const sameGame=(x,y)=>x===y||/^old/.test(x||'old')&&/^old/.test(y||'old');
/* asking: a question about which game to play is open (the title, Welcome back): what stands behind it is not the player's game yet */
let asking=0,toldFull='',unkept='';   /* unkept: the game that the last try could not keep */
const whileAsking=async f=>{asking++;try{return await f();}finally{asking--;}};
/* why the game is not being kept, said once and again only when the reason changes */
function notKept(){if(saves.error&&saves.error!==toldFull){toldFull=saves.error;tell(saves.error+' The Rabblings menu (the badge, or F10), under Saves, can put your games in files.');}return false;}
/* leaving: the page is being left, or a copy asked for, whatever is going on */
function saveGame(leaving){unkept='';if(!side||!world||sides[side.key]!==side||!side.play||asking)return false;{const p=side.play.party;if(!p||!p.members.length||!anyUp(p.members))return false;}   /* never save an empty or a fallen party over a living one */notePos();keepSeen();
 const a=advOf(side.key);if(!curOf(a)||!safePos||advOf(safePos.side)!==a)return false;
 const within=midway&&midway.gen===game.gen&&midway.a===a?midway:null,text=leaving&&within?within.text:saveText(a);if(within&&!leaving)within.text=text;
 if(!saves.putAuto(a,text)){unkept=text;return notKept();}toldFull='';if(saves.said)tell(saves.said);lastSave=XeenClock.now();return true;}
function readSave(a=advOf(side.key)){const t=saves.auto(a);return t?JSON.parse(t,unpack):null;}
setInterval(notePos,1500);
/* named saved games (saves.js): the control panel's Save keeps the game in the place it was last saved to, Save as and Load pick one of ten */
function slotName(){const i=play().slot;const L=i==null?null:slotList()[i];return L?L.name:'Automatic';}
function saveToSlot(i,name){play().slot=i;if(!saveGame())return false;const ms=scriptHeroesAll(),ok=saves.put(advOf(side.key),i,name,saveText(advOf(side.key)),{war:play().war?1:0,lvl:Math.max(1,...ms.map(m=>m.level|0))});(ok?toast:tell)(ok?'Saved as '+name+'.':'This browser would not keep the save.');return ok;}
function saveSlotNow(){let i=play().slot,L=i==null?null:slotList()[i];if(L&&!sameGame(L.gid,play().gid))L=null;   /* the place has gone to another game since */
 if(!L&&classic.on()){const free=[...Array(10).keys()].find(k=>!slotList()[k]);if(free!==undefined)return saveToSlot(free,'Automatic');}   /* a game begun without the title's menus has no place yet: it gets the first empty one, so that Load can find it */
 return L?saveToSlot(i,L.name):saveGame();}
const loadSlot=i=>loadKept('place'+(i+1));
/* ---------- the original's own saved games (wox.js): those in the player's folder, zip or beside his CD image stand in the Load menu with ours; any other is brought in under Saves.
   They are read and never kept: what one becomes is a game of ours, in the browser like the rest */
const ORIGINAL=/^(XEEN|DARK|SWRD)(\d\d)\.(WOX|SAV)$/i,HALF={XEEN:'clouds',DARK:'dark',SWRD:'swords'},OLD_ONES=new Map(),bytesOf=async f=>f.bytes instanceof Uint8Array?f.bytes:new Uint8Array(await f.arrayBuffer());
/* found with the game: a list for each adventure of {slot, number, ext, files:{half: file}, look}. What cannot be read is said, and left alone */
async function theirSaves(found,notes){for(const [nm,f] of found){const [,w,no,ext]=ORIGINAL.exec(nm),k=HALF[w.toUpperCase()],slot='original:'+(k==='swords'?'S':'')+ext.toUpperCase()+no;let q;
  if(f.size>4<<20){notes.push(nm+' is too large to be a saved game of Xeen.');continue;}try{q=XeenWox.look(await bytesOf(f),nm);}catch(e){q={error:nm+' could not be read.'};}if(!q.error&&q.which!==k)q={error:nm+' is not what its name says: it is a save of '+{clouds:'the Clouds side',dark:'the Darkside',swords:'Swords of Xeen'}[q.which]+'.'};if(q.error){notes.push(q.error);continue;}
  let g=OLD_ONES.get(slot);if(!g)OLD_ONES.set(slot,g={slot,number:+no,ext:ext.toUpperCase(),files:{},looks:{}});g.files[k]=f;g.looks[k]=q;}}
const theirList=a=>[...OLD_ONES.values()].filter(g=>!!g.files.swords===(a==='swords')&&Object.keys(g.files).some(k=>sides[k])).map(g=>{const k=g.files.swords?'swords':g.files.dark?'dark':'clouds',q=g.looks[k],f=g.files[k];return {slot:g.slot,number:g.number,file:(f.name||'').toUpperCase(),name:q.name||'Unnamed',war:q.war,lvl:q.level||1,at:f.lastModified||0,original:true};}).sort((x,y)=>x.number-y.number||(x.slot<y.slot?-1:1));
const SCHOOL_NAMES=c=>{const D=rulesOn()&&XeenRules.data.spells,k=SCHOOL_OF[c];return D&&k&&D.schools[k]?D.schools[k].map(i=>(XeenRules.spell(i)||{}).name):[];};
const baseOf=a=>Object.fromEntries((a==='swords'?['swords']:['clouds','dark']).filter(k=>sides[k]&&files[CURS[k]]).map(k=>[k,files[CURS[k]]]));
/* files of one save, by their halves, into a game of ours: {text, notes, name, war, level} or {error} */
async function bringIn(a,parts,number,ext){const got={},names={};let at=0;for(const [k,f] of Object.entries(parts)){got[k]=await bytesOf(f);names[k]=(f.name||'').toUpperCase();at=Math.max(at,f.lastModified||0);}
 if(side)XeenRules.use(a==='swords'?'swords':'world');const r=XeenWox.bring(got,baseOf(a),{names,number,ext,at:at||Date.now(),have:Object.keys(baseOf(a)),school:SCHOOL_NAMES});if(r.error)return r;r.text=JSON.stringify(r.game,pack);const bad=XeenSaves.problem(JSON.parse(r.text));return bad?{error:bad}:r;}
async function theirText(a,slot){const g=OLD_ONES.get(slot);if(!g)return {error:'That saved game is no longer among your files.'};const P=Object.fromEntries(Object.entries(g.files).filter(([k])=>k==='swords'||sides[k]));return bringIn(a,P,g.number,g.ext);}
/* any kept game into play: a place, the automatic one, or one put aside. False when it cannot be read (the game being played stays as it is) */
async function loadKept(slot){const a=advOf(side.key),O=/^original:/.test(slot)?await theirText(a,slot):null;if(O&&O.error){tell(O.error);return false;}const t=O?O.text:saves.data(a,slot),says=O?O.notes:saves.notes;if(!t){tell(saves.error||'There is no saved game there.');return false;}const d=JSON.parse(t,unpack);stopEvents();await loadSave(d,a);const k=/^place(\d+)$/.exec(slot);if(k)play().slot=k[1]-1;saveGame();if(window.xeenLayout)xeenLayout.draw(true);if(says.length)tell(says.join(' '));return true;}
/* before a new game: the one kept automatically goes aside. Where the browser has no room, the player puts it in a file first or stays */
async function wayClear(a){const d=readSave(a);if(!d)return true;const r=saves.away(a,JSON.stringify(d,pack));if(r.ok){if(r.dropped)tell('All the places for games put aside are taken: the least of them, from '+new Date(r.dropped.at).toLocaleString()+', is gone.');return true;}
 if(await choose('No room for another game','The game kept in this browser cannot be put aside: '+r.error+' It can go into a file instead.',['Save it to a file and start','Go back'])!==0)return false;exportSave('auto',true);saves.forget(a);return true;}
const offered=new Set();
/* the game kept for this adventure. One made with another copy of the game, which this page cannot know to be the same player's, is asked about first */
async function keptGame(a){let d=readSave(a);if(saves.error)tell('The automatic save could not be read: '+saves.error);if(d)return d;const F=saves.foreign(a);if(!F)return null;
 const was=game.busy;game.busy=true;let r;try{r=await choose('A game from another copy','There is a saved game here from another copy or version of this game, from '+new Date(F.saved).toLocaleString()+'. Use it with these files?',['Use it','No']);}finally{game.busy=was;}
 if(r!==0||!saves.adopt(a,F.id))return null;return readSave(a);}
/* a game as a file of the player's own: out, and in again */
async function exportSave(slot,asIs){const a=advOf(side.key);if(/^original:/.test(slot)){const O=await theirText(a,slot);if(O.error)tell(O.error);else toFile(a,O.text);return;}if(slot==='auto'&&!asIs){saveGame(true);if(unkept){toFile(a,unkept);return;}}const t=saves.exportText(a,slot);if(!t){tell('There is no saved game there yet.');return;}asFile(t,saves.exportName(a,slot));}
/* a game this browser had no room for, straight into a file: made by a store that lives in memory */
function toFile(a,text){const M=new Map(),st={getItem:k=>M.has(k)?M.get(k):null,setItem:(k,v)=>{M.set(k,String(v));},removeItem:k=>{M.delete(k);},key:i=>[...M.keys()][i]===undefined?null:[...M.keys()][i],get length(){return M.size;}},s=XeenSaves.create(Object.assign({},SAVEHOW,{storage:st}));if(!s.putAuto(a,text)){tell(s.error||'The game could not be put in a file.');return false;}asFile(s.exportText(a,'auto'),s.exportName(a,'auto'));return true;}
const asFile=(t,name)=>fileOut(t,name,'application/json');
function fileOut(t,name,type){const u=URL.createObjectURL(new Blob([t],{type:type||'application/octet-stream'})),l=document.createElement('a');l.href=u;l.download=name;l.click();setTimeout(()=>URL.revokeObjectURL(u),10000);}
async function importSave(L){L=[...L];const a=advOf(side.key),f=L[0],say=t=>{$('savemsg').textContent=t;};let t;if(L.some(f=>/\.(wox|sav|zip)$/i.test(f.name||'')))return bringFiles(L);if(f.size>8*1024*1024){say('That file is larger than a saved game can be (8 MB).');return;}try{t=await f.text();}catch(e){say('That file could not be read.');return;}const r=saves.importText(a,t);if(!r.ok){say(r.error);return;}
 const n=slotList()[r.place].name;say('Kept in place '+(r.place+1)+' as '+n+'.');drawSaves();}
/* the original's files as the player gives them: one or both halves, of one game or of several, or a zip of them. Each game goes into an empty place */
async function bringFiles(L){const a=advOf(side.key),said=[],G=new Map();let all=[];
 for(const f of L){if(!/\.zip$/i.test(f.name||'')){all.push(f);continue;}try{const Z=await RabZip.open(f);for(const e of Z.entries)if(!e.dir&&ORIGINAL.test(e.path.split('/').pop()))all.push({name:e.path.split('/').pop(),size:e.size,bytes:await e.read()});}catch(e){said.push(f.name+' could not be opened: '+e.message+'.');}}
 for(const f of all){const nm=(f.name||'That file').toUpperCase();if(f.size>4<<20){said.push(nm+' is too large to be a saved game of Xeen.');continue;}let q;try{q=XeenWox.look(await bytesOf(f),nm);}catch(e){q={error:nm+' could not be read.'};}if(q.error){said.push(q.error);continue;}
  const no=(/(\d\d?)\D*$/.exec(nm.replace(/\.[^.]*$/,''))||[])[1]||0,ext=/\.SAV$/i.test(nm)?'SAV':'WOX',key=q.which==='swords'?'S'+no:ext+no;if(!G.has(key))G.set(key,{number:+no,ext,parts:{}});G.get(key).parts[q.which]=f;}
 if(G.size===2&&[...G.values()].every(g=>Object.keys(g.parts).length===1)){const [x,y]=[...G.values()],P=Object.assign({},x.parts,y.parts);if(P.clouds&&P.dark)G.clear(),G.set('pair',Object.assign({},x,{parts:P}));}   /* two halves the player has given other names: whether they belong together shows from their marks */
 for(const g of G.values()){const q=Object.values(g.parts)[0],nm=Object.values(g.parts).map(f=>(f.name||'').toUpperCase()).join(' and ');if(!!g.parts.swords!==(a==='swords')){said.push(nm+(q?' is a save of ':'')+(g.parts.swords?'Swords of Xeen':'World of Xeen')+', which is not the game being played. Change to it first.');continue;}
  const r=await bringIn(a,g.parts,g.number,g.ext);if(r.error){said.push(r.error);continue;}const i=slotList().findIndex(x=>!x);if(i<0){said.push('All ten places are full, so '+nm+' was not brought in. Save over one of them first.');continue;}
  const ok=saves.put(a,i,r.name||'Original',r.text,{war:r.war,lvl:r.level});said.push(ok?nm+': kept in place '+(i+1)+' as '+(r.name||'Original')+'.'+(r.notes.length?' '+r.notes.join(' '):''):saves.error||'This browser would not keep it.');}
 if(!all.length&&!said.length)said.push('There is no saved game of the original among those files.');$('savemsg').textContent=said.join(' ');drawSaves();}
/* a game of ours as the original's files. Nothing is written before the player has seen what has to stay behind */
async function forOriginal(slot,number){const a=advOf(side.key);let t,name=null;if(/^original:/.test(slot)){const O=await theirText(a,slot);if(O.error)return O;t=O.text;}else if(slot==='auto'){const within=midway&&midway.gen===game.gen&&midway.a===a?midway:null;saveGame(true);if(!side.play||!safePos||!side.play.party||!anyUp(side.play.party.members))return {error:'There is no party on its feet to put in a file.'};t=within?within.text:saveText(a);}else t=saves.data(a,slot);
 if(!t)return {error:saves.error||'There is no saved game there yet.'};const d=JSON.parse(t,unpack),m=/^place(\d+)$/.exec(slot),L=m&&slotList()[m[1]-1];if(L)name=L.name;XeenRules.use(a==='swords'?'swords':'world');
 const W=programs.world,ext=a==='swords'?'SAV':W&&W.strings.some(x=>/%s\.cur|\.wox/i.test(x))&&!W.strings.some(x=>/\.wox/i.test(x))?'SAV':'WOX',I=itemList(),P=Object.values(d.plays)[0];
 try{const r=XeenWox.write(d,baseOf(a),{school:SCHOOL_NAMES,number,name:name||undefined,ext:P&&P.orig&&P.orig.ext||ext,rnd:smithRnd,nameOf:g=>gearName(g),items:I?{weapons:I.weapons.length,armour:I.armour.length,jewellery:I.jewellery.length,other:I.other.length}:null});
  if(r.files&&SET.diff!=='classic')r.stays.push('The difficulty: the original has Adventurer and Warrior, which goes along.');return r;}catch(e){console.error(e);return {error:'That game could not be written for the original: '+e.message+'.'};}}
function drawSaves(){const L=side?slotList():[],q=$('saveslot'),was=q.value;q.innerHTML='<option value="auto">The game being played</option>'+L.map((x,i)=>x?'<option value="place'+(i+1)+'">'+(i+1)+': '+x.name.replace(/[&<>"]/g,'')+'</option>':'').join('')+(side?saves.asides(advOf(side.key)):[]).map(x=>'<option value="'+x.slot+'">Put aside: '+XeenSettings.esc(new Date(x.at).toLocaleString()+', level '+x.lvl)+'</option>').join('')+(side?theirList(advOf(side.key)):[]).map(x=>'<option value="'+x.slot+'">'+XeenSettings.esc(x.file+': '+x.name)+'</option>').join('');if([...q.options].some(o=>o.value===was))q.value=was;}
/* from Settings: play a kept game. The one being played goes aside first */
async function playKept(slot){const a=advOf(side.key);if(slot==='auto')return;if(game.busy)return;saveGame();const p=side.play&&side.play.party,r=p&&p.members.length&&anyUp(p.members)?saves.away(a,saveText(a)):null;if(r&&!r.ok&&await choose('No room for another game','The game being played cannot be put aside: '+r.error,['Load anyway','Go back'])!==0)return;await loadKept(slot);}
async function offerContinue(){const a=advOf(side.key);offered.add(a);const d=await keptGame(a);if(!d||!d.plays||!Object.keys(d.plays).some(k=>sides[k]&&advOf(k)===a)){await whereToBegin();return;}
 const g=game.gen,gone=()=>game.gen!==g;   /* the player moved on (another game picked, files reloaded): leave the save alone and ask again next time */
 game.busy=true;asking++;let r;
 try{r=await choose('Welcome back','A saved game from '+new Date(d.at).toLocaleString()+' is kept in this browser. Carry on from there?',['Continue','New game']);
  if(!gone()&&r===1){const y=await choose('Start over?','The saved game will be put aside, and this new game kept in its place. The Rabblings menu (the badge, or F10) has it under Saves whenever you want it back.',['Start a new game','Go back']);
   if(!gone()){if(y!==0||!await wayClear(a))r=0;}}}finally{asking--;if(!gone())game.busy=false;}
 if(gone()){offered.delete(a);return;}
 if(r!==0){await whereToBegin();return;}
 await loadSave(d,a);}
/* put a saved game into play */
async function loadSave(d,a){unmoved='new';
 for(const k of Object.keys(d.plays))if(sides[k]&&advOf(k)===a){const P=sides[k].play=d.plays[k];P.gid=XeenSaves.gidOf(d);if(P.slot!=null){const L=slotList()[P.slot];if(!L||!sameGame(L.gid,P.gid))P.slot=null;}if(!P.marks)P.marks=new Map();fights.owed(P);P.found=null;}   /* its place may have gone to another game since */
 if(sides.clouds&&sides.dark&&d.plays.clouds)sides.dark.play=sides.clouds.play;
 /* saves from before levels followed the game's tables: put full hit and spell points right */
 for(const pl of new Set(Object.values(sides).map(x=>x.play)))if(pl&&pl.party&&pl.brought)for(const m of [...pl.party.members,...(pl.roster||[])])if(m.maxHp==null)setMax(m);   /* a save of the original's: the full points are never in the file */
 for(const pl of new Set(Object.values(sides).map(x=>x.play)))if(pl&&pl.party&&!pl.tables){pl.tables=1;for(const m of [...pl.party.members,...(pl.roster||[])]){setMax(m);m.hp=Math.min(m.hp,m.maxHp);m.sp=Math.min(m.sp,m.maxSp);}}
 /* saves made before belongings were read: fill them in from the game files */
 for(const k of Object.keys(sides)){const pl=sides[k].play;if(!pl||!pl.party)continue;const fresh=XEEN.readParty(sides[k].cur.get('maze.chr'),sides[k].cur.get('maze.pty'));
  if(fresh)for(const m of pl.party.members){const f=fresh.members.find(x=>x.slot===m.slot);if(f&&!m.res){m.res=Object.assign({},f.res);m.bornDay=f.bornDay;if(m.born==null)m.born=f.born;}if(f&&!m.skills){m.skills=f.skills.slice();m.awards=f.awards;if(m.exp==null)m.exp=f.exp;
    const sk=pl.marks&&pl.marks.get(0x0d);if(sk)for(const v of sk)m.skills[v]=1;}   /* skills learned in older saves were kept as marks */if(!m.gear){if(f)m.gear=f.gear;continue;}
   /* saves from before the v mark: gear that came from the game's own files is the game's (its bonus byte is a slayer or a flag, not a +bonus) */
   if(f)for(const g of m.gear)if(!g.v&&f.gear.some(x=>x.cat===g.cat&&x.mat===g.mat&&x.id===g.id&&x.bonus===g.bonus))g.v=2;}
  if(fresh){const all=fresh.members.flatMap(x=>x.gear||[]);for(const g of [...pl.party.members.flatMap(m=>m.gear||[]),...(pl.pack||[]).map(i=>i.g).filter(Boolean)])if(!g.v&&g.bonus&&all.some(x=>x.cat===g.cat&&x.mat===g.mat&&x.id===g.id&&x.bonus===g.bonus))g.v=2;}}   /* moved to the pack or another hero */
 game.altCache=null;
 {const mine=advSides(a);game.done=new Set([...game.done].filter(x=>!mine.includes(x.split(':')[0])).concat((d.done||[]).filter(x=>mine.includes(x.split(':')[0]))));}
 if(sides.swords&&sides.swords.play&&d.plays.swords&&XeenOldSaves.elder(sides.swords.play,game.done,m=>{setMax(m);m.hp=Math.min(m.hp,m.maxHp);m.sp=Math.min(m.sp,m.maxSp);},gearName))tell('An older version gave armour in place of the Elder weapons. They are weapons now.');
 {const seen=new Set();for(const k of Object.keys(sides)){const pl=sides[k].play;if(pl&&pl.edits&&!seen.has(pl)){seen.add(pl);for(const e of pl.edits)applyEdit(e);}}}
 if(!d.doneV){const mine=advSides(a);for(const k of [...game.done])if(mine.includes(k.split(':')[0])&&!k.includes('#')&&!k.endsWith('~old')){game.done.delete(k);game.done.add(k+'~old');}}   /* older saves quietened a whole square where the game changed one line: put right as each square comes up */
 if(!sides[d.side]||advOf(d.side)!==a){startParty();toast('Welcome back.');return;}   /* an old save that ended in the other adventure: keep the progress, start at the party's spot */
 stopEvents();pickSide(d.side);const i=side.areas.findIndex(a=>a.mazes.some(m=>m.id===d.map));if(i>=0){pickArea(i);const g=XeenScript.GATE,out=side.key==='swords'&&d.map===g.map&&!landsOK(d.map,d.lx,d.ly);   /* saves of a party that woke outside Greyhaven's walls (until 2 January 2027) */
  teleport(d.map,out?g.x:d.lx,out?g.y:d.ly);player.yaw=out?0:d.yaw||0;game.lastKey=game.lastSq+':'+facing();}
 toast('Welcome back.');}
setInterval(()=>{if(document.visibilityState==='visible'&&!game.busy)saveGame();},20000);   /* timed saves wait for scripts and fights to finish; leaving the page still saves */
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveGame(true);});addEventListener('pagehide',()=>saveGame(true));
const CASTLEVIEW={map:29,x:14,y:11,dir:2};   /* where the Darkside's Town Portal comes out in Castleview */
function makePlay(sd){const P=XEEN.readParty(sd.cur.get('maze.chr'),sd.cur.get('maze.pty'));
 /* (ours) the CD's DARK.CUR says Vertigo, which is on the Clouds side: with the Darkside alone that is a place off the edge of a sea */
 {const m=P&&sd.key==='dark'&&sd.mazes.get(P.map);if(m&&m.outdoors&&(P.x>15||P.y>15)&&sd.mazes.has(29))Object.assign(P,CASTLEVIEW);}
 if(P)for(const m of P.members){setMax(m);if(m.hp>m.maxHp)m.maxHp=m.hp;if(m.sp>m.maxSp)m.maxSp=m.sp;}
 return {gid:Date.now().toString(36)+Math.random().toString(36).slice(2,8),home:sd.key,tables:1,elder:1,food:P?P.food:0,day:P?P.day:1,year:P?P.year:0,minutes:P?P.minutes:480,party:P,gold:P?P.gold:0,gems:P?P.gems:0,marks:new Map(),items:0,started:false};}
/* World of Xeen is one adventure: with both sides loaded, Clouds and Darkside share one party, purse and pack */
function play(){if(!side.play){if(sides.clouds&&sides.dark&&(side.key==='clouds'||side.key==='dark')){const c=sides.clouds;if(!c.play)c.play=makePlay(c);sides.dark.play=c.play;}
  else side.play=makePlay(side);}return side.play;}
/* Clouds and Darkside keep their own game flags (the game's: Darkside's are 256 on) and quest flags (30 on) */
function sideFlag(k,v){return k===0x14&&side&&side.key==='dark'?v+256:k===0x68&&side&&side.key==='dark'?v+30:v;}
function flagsMigrated(P){if(P.flagSides)return;P.flagSides=1;for(const k of [0x14,0x68]){const m=P.marks.get(k);if(m)for(const v of [...m])if(v<(k===0x14?256:30))m.add(v+(k===0x14?256:30));}}   /* older saves: their flags count on both sides */
/* the game's clock: minutes since midnight, the day (1 to 100) and the year */
/* days: a script lets whole days go by (1b98:5373 alone): the hours take no toll of their own, but the party is tired after it.
   the hours take their toll (health.js) at midnight, 8 and 4; at 5 in the morning every spell on the party ends, and whoever has not rested since
   the day before grows weak; on days ending in 1 the smiths have new goods and the bank adds one part in a hundred */
const hoursOf=()=>({stat:(m,i)=>statNow(m,i),save:luckSave,rnd:(a,b)=>a+Math.floor(Math.random()*(b-a+1))});
function passTime(min,days){const P=play();if(P.minutes==null){P.minutes=480;P.day=1;}const ms=(P.party||{members:[]}).members,day=P.day;
 if(!days&&rulesOn()&&Math.floor((P.minutes+min)/480)!==Math.floor(P.minutes/480)&&XeenHealth.eightHours(ms,hoursOf())&&window.xeenLayout)xeenLayout.draw(true);
 P.minutes+=min;while(P.minutes>=1440){P.minutes-=1440;P.day=(P.day|0)+1;if(P.day>=100){P.day-=100;P.year=(P.year|0)+1;}}
 if(P.day!==day){P.newDay=true;if(XeenGoods.restocks(P.day,min)){P.smiths=null;for(const k in (P.stocks||{}))delete P.stocks[k];P.bank=Math.floor((P.bank||0)*1.01);P.bankGems=Math.floor((P.bankGems||0)*1.01);}}
 if(P.newDay&&P.minutes>=300&&rulesOn()){P.newDay=false;endSpells();if(!P.rested&&(days||min<1440)){for(const m of ms){m.cond=m.cond||{};m.cond.weak=Math.min(255,Number(m.cond.weak||0)+1);}if(classic.on())game.tired=true;else toast('Everyone is tired out.');if(window.xeenLayout)xeenLayout.draw(true);}P.rested=false;}
 if(rulesOn()){XeenHealth.aWhile(ms,hoursOf());refreshHeroes();}}
/* every spell on the party, and every passing change to its heroes, is over */
function endSpells(){const P=play();P.buffs={};P.eye=0;P.wizardEye=0;for(const m of (P.party||{members:[]}).members){m.tmp={};m.levelTemp=0;m.acTemp=0;m.ageAdd=0;if(m.res)for(let k=58;k<=63;k++)delete m.res[k];}darken();}
function has(k,v){const P=play();flagsMigrated(P);const m=P.marks.get(k);return !!(m&&m.has(sideFlag(k,v)));}
/* can this be taken? (gold, gems and the game's things must be there; the game ends the script when they are not) */
function canTake(k,v){const P=play();if(!k)return true;if(k===0x22)return (P.gold|0)>=v;if(k===0x23)return (P.gems|0)>=v;if(k===65)return (P.food|0)>=v;if(k===0x15)return v>=82+itemOff()||scriptHeroes().some(m=>carries(m,v));return true;}   /* the game never refuses a quest item */
function itemOff(){return side&&side.key==='swords'?6:0;}   /* Swords of Xeen numbers its items 6 further on */
/* an item number as a real item: weapons, armour and accessories (the game's other things and quest items stay marks) */
function itemFromNo(n){const o=itemOff();if(n<35+o)return {cat:'weapons',id:n,mat:0,bonus:0,worn:0,v:2};if(n<49+o)return {cat:'armour',id:n-35-o,mat:0,bonus:0,worn:0,v:2};if(n<60+o)return {cat:'jewellery',id:n-49-o,mat:0,bonus:0,worn:0,v:2};return null;}
/* what a script means by a thing's number, with its material and marks: weapons, armour, jewellery, other things; null: a quest item. Swords has six more weapons (the Elder ones), so all behind them is 6 further on */
function namedThing(n,mat,bonus,o){if(n<35+o)return {cat:'weapons',id:n,mat,bonus};if(n<49+o)return {cat:'armour',id:n-35-o,mat,bonus};if(n<60+o)return {cat:'jewellery',id:n-49-o,mat,bonus};
 if(n<82+o){const k=n-60-o;return {cat:'other',mat:k,id:mat,bonus:k===10||k===11?1:3+Math.floor(Math.random()*8)};}return null;}
function dropItemNo(n){const P=play(),o=itemOff(),is=g=>n<35+o?g.cat==='weapons'&&g.id===n:n<49+o?g.cat==='armour'&&g.id===n-35-o:n<60+o?g.cat==='jewellery'&&g.id===n-49-o:g.cat==='other'&&g.mat===n-60-o;
 const i=(P.pack||[]).findIndex(x=>x.g&&is(x.g));if(i>=0){P.pack.splice(i,1);return;}for(const m of [...scriptHeroes(),...scriptHeroesAll()]){const j=(m.gear||[]).findIndex(is);if(j>=0){m.gear.splice(j,1);return;}}}
/* where the program keeps the numbers a script tests, sets, adds to and takes from (1b98:05ee, 2905, 0fcc): [the present value, put another]. null: none of these */
function numberAt(k,m){const P=play(),at=(o,n)=>[Number(o[n])||0,v=>{o[n]=v;}],B=()=>P.buffs||(P.buffs={});
 if(k>=37&&k<=43)return at(m.tmp||(m.tmp={}),k-37);if(k>=45&&k<=51)return m.stats[k-45]?at(m.stats[k-45],'value'):null;if(k>=52&&k<=63)return at(m.res||(m.res={}),k);
 switch(k){case 8:return at(m,'hp');case 9:return at(m,'sp');case 10:case 77:return at(m,'acTemp');case 11:return at(m,'levelTemp');case 12:return at(m,'ageAdd');case 16:return at(m,'exp');case 64:return at(m,'level');
  case 34:return at(P,'gold');case 35:return at(P,'gems');case 65:return at(P,'food');case 70:return at(P,'light');case 76:return at(P,'day');case 85:return at(P,'year');
  case 17:return at(B(),'poison');case 69:return at(B(),'levitate');case 71:return at(B(),'fire');case 72:return at(B(),'electricity');case 73:return at(B(),'cold');}return null;}
const SPELL_VALUES=[69,70,71,72,73,17],PARTY_VALUE=k=>k===17||k===34||k===35||k>=65&&k!==77,BYTES=k=>k>=37&&k<=64;   /* 74 stands for all of the first; the others are single bytes in the program, and stop at 255 */
/* a condition by the script's number: 16 takes them all away, love is only on or off, death and the like take the last hit point */
function condition(m,v){const c=XeenScript.ENGINE_CONDITION[v];m.cond=m.cond||{};if(v===16)m.cond={};else if(v===6)m.cond.inlove=1;else if(c)m.cond[c]=Number(m.cond[c]||0)+1;if(v>=13&&v<=15&&m.hp>0)m.hp=0;}
const learns=(m,sp)=>!!sp&&!!knownSpells(m)&&(schoolList(m)||[]).includes(sp.name);   /* only what the hero's own school teaches */
/* what a script takes, from the heroes it means (1b98:0fcc, first half). Whether it can be taken is asked before (canTake) */
function take(k,v){if(!k)return;const P=play(),H=scriptHeroes();flagsMigrated(P);v=sideFlag(k,v);
 if(k===8){harmWhom(v,game.harmKind);return;}
 if(k===0x15){if(v<82+itemOff()&&!has(0x15,v)){dropItemNo(v);return;}if(P.qcount&&P.qcount[v]>1){P.qcount[v]--;return;}if(P.qcount)P.qcount[v]=0;}   /* a counted quest item (Megacredits): the mark goes with the last one */
 if(k===0x0d){for(const m of H)if(m.skills)m.skills[v]=0;}
 if(k===0x0f)for(const m of H)if(m.awards)m.awards=m.awards.filter(a=>a!==v);
 if(k===0x12){const c=XeenScript.ENGINE_CONDITION[v];if(c)for(const m of H)if(m.cond){delete m.cond[c];if(v===12&&m.hp<1)m.hp=1;}return;}
 if(k===0x13){const sp=XeenRules.spell&&XeenRules.spell(v);for(const m of H)if(learns(m,sp)&&m.spells)m.spells.delete(sp.name);return;}
 if(k===107){for(const m of H)if(m.flags)m.flags=m.flags.filter(f=>f!==v);return;}
 if(k===25){passTime(v);return;}if(k===79){P.wizardEye=0;return;}if(k===94){if(P.buffs)P.buffs.water=0;return;}
 if(k===74){for(const n of SPELL_VALUES){const [x,put]=numberAt(n);put(Math.max(0,x-v));}P.buffs.water=0;darken();return;}
 if(numberAt(k,H[0]||{stats:[]})){for(const m of H){const [x,put]=numberAt(k,m);if(k!==9||x>0)put(Math.max([10,11,12,77].includes(k)?-255:0,x-v));if(PARTY_VALUE(k))break;}return;}
 const m=P.marks.get(k);if(m)m.delete(v);}
/* what a script gives, to the heroes it means (1b98:0fcc, second half). Gives back what to say of it */
function give(k,v){if(!k)return '';const P=play(),H=scriptHeroes();flagsMigrated(P);v=sideFlag(k,v);const one=H.length===1&&!game.each?H[0].name:'';
 if(k===0x12){for(const m of H)condition(m,v);return '';}
 if(k===0x13){const sp=XeenRules.spell&&XeenRules.spell(v),L=H.filter(m=>learns(m,sp));for(const m of L)m.spells.add(sp.name);return L.length?'A spell is learned: '+sp.name:'';}
 if(k===0x0d){for(const m of H){m.skills=m.skills||[];m.skills[v]=1;}return 'A new skill is learned: '+(XeenScript.SKILLS[v]||'a skill');}
 if(k===0x0f){for(const m of H){m.awards=m.awards||[];if(!m.awards.includes(v))m.awards.push(v);}return '';}   /* an award belongs to the hero it was given to (guild membership is one) */
 if(k===107){for(const m of H){m.flags=m.flags||[];if(!m.flags.includes(v))m.flags.push(v);}return '';}
 if(k===78){for(const m of H){setMax(m);m.hp=m.maxHp;}return 'Full health';}if(k===81){for(const m of H){setMax(m);m.sp=m.maxSp;}return 'Full spell points';}
 if(k===82){harmWhom(v,game.harmKind);return '';}
 if(k===76){passTime(v*1440,true);return v+' day'+(v>1?'s':'')+' go by';}
 if(k===79){P.wizardEye=1;return '';}if(k===94){(P.buffs=P.buffs||{}).water=1;return '';}
 if(k===74){for(const n of SPELL_VALUES){const [x,put]=numberAt(n);put(x+v);}P.buffs.water=1;darken();return '';}
 if(k===85){P.year=(P.year|0)+v;for(const f of [55,155,222,231]){const m=P.marks.get(0x14);if(m)m.delete(f);}endSpells();P.rested=true;return '';}   /* (1b98:225c) what comes round every year on Clouds is there again */
 if(k===0x64||k===0x65||k===0x6a){v=smithRnd(1,Math.max(1,v));k=k===0x64?34:k===0x65?35:65;}   /* a throw of the dice: gold, gems, food */
 if(numberAt(k,H[0]||{stats:[]})){for(const m of H){const [x,put]=numberAt(k,m);put(BYTES(k)?Math.min(255,x+v):x+v);if(PARTY_VALUE(k))break;}if(k===70)darken();if(k===16)P.exp=(P.exp||0)+v;
  const a=one?one+': ':'';return k===34?'+'+v+' gold':k===35?'+'+v+' gems':k===65?'+'+v+' food':k===16?'+'+v+' experience':k===8?'+'+v+' hit points':k===9?'+'+v+' spell points':k===64?(one?one+' gains ':'')+v+' level'+(v>1?'s':''):k>=45&&k<=51?a+'+'+v+' '+((XEEN.STATS||[])[k-45]||'to a stat').toLowerCase():'';}
 if(k===0x15&&v<82+itemOff()){const g=itemFromNo(v);if(g){if(lootOn()&&game.busy){loot().items.push(g);return '';}P.pack=P.pack||[];const it={name:gearName(g),g,level:1};P.pack.push(it);return 'You receive: '+it.name;}}
 if(k===0x15){P.qcount=P.qcount||{};P.qcount[v]=(P.qcount[v]|0)+1;}
 if(k===0x42){if(lootOn()&&game.busy){const g=madeThing(v);if(g)loot().items.push(g);return '';}return 'You find: '+randomItem(v);}              /* a random item; the number is how good it is */
 if(k===25){passTime(v);return '';}
 if(!P.marks.has(k))P.marks.set(k,new Set());P.marks.get(k).add(v);
 if(k===0x15){const n=specialName(v);if(lootOn()&&game.busy&&n)loot().special.push(n);return n?'You receive: '+n:'You receive a special item';}return '';}
/* a thing made on the spot. After command 45 it is the one the script named, with a material and marks of its own (1b98:4c68) */
function madeThing(level){const n=game.itemType|0,o=itemOff(),want=n?namedThing(n,0,0,o):null;return XeenGoods.make(Math.max(1,level|0),0,smithRnd,want&&{cat:want.cat,id:want.cat==='other'?want.mat:want.id});}
/* item names: from XEEN.DAT when it can be read as it is, otherwise from the vanilla ruleset (the names it took from the game) */
function itemList(){const k=(side&&side.key==='swords'?'swords':'world')+'Items';if(itemNames[k])return itemNames[k];
 const I=(rulesOn(),XeenRules.data.items);if(I){const nm=a=>(a||[]).map(x=>x.name);itemNames[k]={weapons:nm(I.weapons),armour:nm(I.armour),jewellery:nm(I.accessories),other:nm(I.other)};return itemNames[k];}
 return null;}
const cap=t=>t?t[0].toUpperCase()+t.slice(1):t;
/* (ours) a plain roll of treasure, only when the ruleset will not load; with it things are made as the game makes them (goods.js) */
/* (ours) the odds of a material, and for weapons now and then a slayer: for Enchant Item, and for treasure when the ruleset will not load; the deeper the better */
function rollMaterial(cat,lv,sure){const pickIn=(a,z)=>a+Math.min(z-a,Math.floor(Math.random()*(1+lv/2)));let mat=0,b=0;
 const ATTR=[[59,68],[69,76],[77,84],[85,92],[93,98],[99,104],[105,109],[110,115],[116,120],[121,130]],ELEM=[[1,8],[9,15],[16,20],[21,25],[26,33],[34,36]];
 if(cat==='jewellery'){if(sure||Math.random()<.7){const r=ATTR[Math.floor(Math.random()*ATTR.length)];mat=pickIn(r[0],r[1]);}}
 else{const r=Math.random()*(sure?.7:1);if(r<.45)mat=sure?41+Math.min(17,Math.floor(Math.random()*(1+lv*2))):37+Math.min(21,Math.floor(Math.random()*(3+lv*2)));else if(cat==='weapons'&&r<.7){const e=ELEM[Math.floor(Math.random()*ELEM.length)];mat=pickIn(e[0],e[1]);}
  else if(sure)mat=41+Math.min(17,Math.floor(Math.random()*(1+lv*2)));   /* Enchant: iron and better, never worse than plain */
  if(cat==='weapons'&&Math.random()<.12)b=1+Math.floor(Math.random()*6);}
 return {mat,bonus:b};}
function randomItem(level){const P=play(),I=itemList();if(!P.pack)P.pack=[];
 if(I&&rulesOn()){const g=madeThing(level);if(g){const it={name:gearName(g),g,level};P.pack.push(it);return it.name;}}   /* the game's own way of making things (goods.js) */
 const bonus=Math.max(0,Math.floor((level||1)/2)+Math.floor(Math.random()*2)-1);
 if(!I){const it={name:'an item',level:level||1};P.pack.push(it);return it.name;}
 const cats=['weapons','armour','jewellery','other'],cat=cats[Math.floor(Math.random()*4)],ids=I[cat].map((n,i)=>i+1).filter(i=>I[cat][i-1]&&!/Xeen Slayer|Elder/.test(I[cat][i-1]));
 /* other things carry a power and 1-8 charges (the game's); (ours): the deeper the treasure, the stronger the power can be */
 if(cat==='other'&&rulesOn()&&XeenRules.data.items.item_powers){const kinds=ids.filter(i=>!/bogus/.test(I.other[i-1])),top=Math.min(73,4+(level||1)*6);
  const g={cat,mat:kinds[Math.floor(Math.random()*kinds.length)]||10,id:(()=>{const ok=XeenRules.data.items.item_powers.filter(p=>p.id<=top&&p.spell<76&&SPELLS[(XeenRules.spell(p.spell)||{}).name]);return ok.length?ok[Math.floor(Math.random()*ok.length)].id:1;})(),bonus:1+Math.floor(Math.random()*8),worn:0};const it={name:gearName(g),g,level:level||1};P.pack.push(it);return it.name;}
 /* with the game's rules, a material instead of a +bonus ((ours) the odds; the deeper, the better the material can be): weapons and armour a metal
   or (weapons) an element, now and then a slayer; jewellery an attribute (might, luck ...) */
 if(rulesOn()&&cat!=='other'){const lv=level||1,r=rollMaterial(cat,lv);
  const g={cat,mat:r.mat,id:ids[Math.floor(Math.random()*ids.length)]||1,bonus:r.bonus,worn:0,v:2};const it={name:gearName(g),g,level:lv};P.pack.push(it);return it.name;}
 const g={cat,mat:0,id:ids[Math.floor(Math.random()*ids.length)]||1,bonus,worn:0};const it={name:gearName(g),g,level:level||1};P.pack.push(it);return it.name;}
/* where an item is worn ((ours) the numbers of the places; the game keeps the same list its own way): hand weapon 1, bow 4, body 3, shield 2, helm 5, gauntlets 6, ring 8, boots 9, cloak 10, belt 12, other jewellery 11 */
function slotFor(g){if(g.cat==='weapons')return g.id>=30&&g.id<=33?4:1;
 if(g.cat==='armour')return g.id<=7?3:({8:2,9:5,10:9,11:10,12:10,13:6})[g.id]||7;
 if(g.cat==='jewellery')return g.id===2?12:8;return 0;}
async function gearMenu(m){const P=play();if(!P.pack)P.pack=[];if(!m.gear)m.gear=[];game.busy=true;const gen=game.gen;
 try{for(;;){if(gen!==game.gen)return;const worn=m.gear.filter(g=>g.worn),can=P.pack.filter(it=>it.g&&slotFor(it.g));
  const r=await choose(m.name+': gear','Wearing: '+(worn.map(gearName).join(', ')||'nothing')+'\nAC '+armourClass(m),[...(can.length?['Put on from the pack']:[]),...(worn.length?['Take something off']:[]),...(powerItems(m).length?['Use an item']:[]),'Done']);
  const pick=[...(can.length?['on']:[]),...(worn.length?['off']:[]),...(powerItems(m).length?['use']:[]),'done'][r];if(pick==='done'||pick===undefined)return;
  if(pick==='use'){game.busy=false;try{await useItem(m);}finally{game.busy=true;}continue;}
  if(pick==='on'){const c=await choose(m.name+': put on','',[...can.map(it=>it.name),'Back']);if(c>=can.length)continue;const it=can[c],slot=slotFor(it.g);
   if(rulesOn()&&!XeenGoods.mayUse(m.cls,it.g)){toast(m.cls+'s can\'t use that.');continue;}   /* the game's own class limits (goods.js) */
   /* rings: two may be worn; any other piece replaces what is already worn in its place (jewellery: the same kind) */
   const isRing=x=>x.cat==='jewellery'&&x.id===1,ng=it.g;
   const out=slot===8?(isRing(ng)?(m.gear.filter(x=>x.worn===8&&isRing(x)).length>=2?m.gear.find(x=>x.worn===8&&isRing(x)):null):m.gear.find(x=>x.worn===8&&x.cat===ng.cat&&x.id===ng.id)):m.gear.find(x=>x.worn===slot);
   if(out&&out.v&&(out.bonus&64)&&out.cat!=='other'){toast(gearName(out)+' won\'t come off.');continue;}
   if(out){m.gear.splice(m.gear.indexOf(out),1);P.pack.push({name:gearName(out),g:Object.assign({},out,{worn:0})});}
   P.pack.splice(P.pack.indexOf(it),1);m.gear.push(Object.assign({},it.g,{worn:slot}));toast(m.name+' puts on '+it.name+'.');}
  else{const c=await choose(m.name+': take off','',[...worn.map(gearName),'Back']);if(c>=worn.length)continue;const g=worn[c];if(g.v&&(g.bonus&64)&&g.cat!=='other'){toast(gearName(g)+' won\'t come off. A temple can lift the curse.');continue;}m.gear.splice(m.gear.indexOf(g),1);P.pack.push({name:gearName(g),g:Object.assign({},g,{worn:0})});toast(m.name+' takes off '+gearName(g)+'.');}}}
 finally{game.busy=false;}}
const esc=XeenSettings.esc;
function gem(m){const r=m.maxHp?m.hp/m.maxHp:0;return r<=0?'⬤ down':r<.34?'🔴 badly hurt':r<.75?'🟡 hurt':'🟢 healthy';}
/* the heroes' page: the original's own in Xeen's frame, else the bronze one the screens share. Without the game's letters (fnt) the frame cannot draw its own, and has the bronze one too */
let barePage=null;function showParty(who){if(!side||game.busy||menuOpen())return;if(classic.on()){actOn('party');return;}const i=typeof who==='number'?who:0,S=[xeenLayout.wide,xeenLayout.phone].find(s=>s&&s.on());if(document.exitPointerLock)document.exitPointerLock();sharePack();
 if(S){S.heroes(i);return;}if(!barePage)barePage=RabBronze.page(Object.assign({party:()=>play().party,face:m=>xeenLayout.face(m),act:a=>actOn(a)},PHONE),()=>{});barePage.open(i);}
/* the order of the party, outside Classic's own Exchange (screens-hero.js). It counts: a script that names nobody means the first hero, and the first ones on their feet bash and walk into traps */
const SWAP_TIP='Changes places with another hero. The first hero is the one people and places judge.';
/* gives back where the hero stands afterwards */
async function swapMenu(i){const L=play().party.members,rest=L.map((m,j)=>j).filter(j=>j!==i);if(!L[i]||!rest.length||game.busy)return i;
 const gen=game.gen;let c;game.busy=true;try{if(combat.style()==='mm6'&&combat.turnOn){await choose('Not in a fight','The order stays until the turns are over.',['Back']);return i;}
  c=await choose('Swap '+L[i].name,'With whom? The first hero is the one people and places judge.',[...rest.map(j=>L[j].name),'Back']);}finally{game.busy=false;}
 if(gen!==game.gen||c==null||c>=rest.length)return i;const to=rest[c];classic.H.swap(i,to);saveGame();if(window.xeenLayout)xeenLayout.draw(true);return to;}
/* a tap menu: returns the number of the option picked; keys 1-9 pick too, Escape picks the last (Leave) */
/* buttons in even rows: at most 3 across (2 on narrow screens), the same number in every full row (4 buttons = 2 x 2) */
function layoutButtons(bb,n){const max=innerWidth<520?2:3;let cols;
 if(n%2===1&&n>1&&n%3!==0)cols=n<=5||max===2?2:3;   /* odd: rows of two (or three), the last button double wide across the bottom */
 else{const rows=Math.ceil(n/max);cols=Math.ceil(n/rows);}
 if(n>1&&n%cols>1)cols=2;
 bb.style.gridTemplateColumns=n===1?'minmax(0,max-content)':'repeat('+cols+',minmax(0,1fr))';bb.style.justifyContent=n===1?'end':'';
 if(n>1&&n%cols===1&&bb.lastElementChild)bb.lastElementChild.style.gridColumn='1 / -1';}
function choose(title,text,opts,noEsc){return new Promise(res=>{const m=$('msg');m.querySelector('h3').textContent=title||'';m.querySelector('h3').dataset.w='';m.querySelector('h3').style.display=title?'':'none';
 m.querySelector('.t').textContent=text||'';const bb=m.querySelector('.b');bb.innerHTML='';m.style.display='block';m.classList.add('open');if(document.exitPointerLock)document.exitPointerLock();
 const done=v=>{removeEventListener('keydown',kh,true);m.style.display='none';m.classList.remove('open');game.closeMsg=null;res(v);};game.closeMsg=()=>done(opts.length-1);
 opts.forEach((o,i)=>{const b=document.createElement('button');b.textContent=o;b.onclick=()=>done(i);if(FIGHT_SIGN[o]){const s=RabSkin.img(...FIGHT_SIGN[o].split('/'),'');s.className='';b.textContent=o;b.prepend(s);}bb.appendChild(b);});layoutButtons(bb,opts.length);faceOn(null);{const F=opts[0]==='Fight';m.classList.toggle('fight',F);game.fightsNow=!F||opts.length<2?null:title.replace(/ \(.*/,'');}
 const kh=e=>{if(heldOn(e))return;const n=+e.key;if(n>=1&&n<=opts.length){e.preventDefault();e.stopImmediatePropagation();done(n-1);}else if(e.code==='Escape'&&!noEsc){e.preventDefault();e.stopImmediatePropagation();done(opts.length-1);}};
 addEventListener('keydown',kh,true);for(const k in keys)keys[k]=false;});}
/* a line of text from the player (a name): Enter keeps it, Esc goes back */
function askText(title,text,def,max){return new Promise(res=>{const m=$('msg');m.querySelector('h3').textContent=title||'';m.querySelector('h3').style.display=title?'':'none';
 m.querySelector('.t').textContent=text||'';const bb=m.querySelector('.b');bb.innerHTML='';bb.style.cssText='grid-template-columns:repeat(2,minmax(0,1fr))';m.style.display='block';m.classList.add('open');if(document.exitPointerLock)document.exitPointerLock();
 const inp=document.createElement('input');inp.type='text';inp.maxLength=max||15;inp.value=def||'';inp.style.cssText='width:100%;font-size:18px;padding:6px;margin:4px 0 0;box-sizing:border-box;grid-column:1/-1;color:#2c1d0c;background:#fbf0d6;border:1px solid #8a6a3a';bb.appendChild(inp);
 const done=v=>{removeEventListener('keydown',kh,true);m.style.display='none';m.classList.remove('open');game.closeMsg=null;res(v);};game.closeMsg=()=>done(null);
 const ok=document.createElement('button');ok.textContent='OK';ok.onclick=()=>done(inp.value.trim()||null);const no=document.createElement('button');no.textContent='Back';no.onclick=()=>done(null);bb.append(ok,no);
 const kh=e=>{if(/^(Enter|NumpadEnter|Escape)$/.test(e.code)&&heldOn(e))return;if(e.code==='Enter'){e.preventDefault();e.stopImmediatePropagation();done(inp.value.trim()||null);}else if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();done(null);}};
 addEventListener('keydown',kh,true);for(const k in keys)keys[k]=false;XeenClock.later(()=>{inp.focus();inp.select();},0);});}
/* a face from the game's portraits (charNN.fac): a grid of pictures to tap */
function pickFace(title){return new Promise(res=>{const m=$('msg');m.querySelector('h3').textContent=title;m.querySelector('h3').style.display='';m.querySelector('.t').textContent='Choose a face.';
 const bb=m.querySelector('.b');bb.innerHTML='';m.style.display='block';m.classList.add('open');
 const done=v=>{removeEventListener('keydown',kh,true);m.style.display='none';m.classList.remove('open');game.closeMsg=null;bb.style.cssText='';res(v);};game.closeMsg=()=>done(null);
 bb.style.cssText='display:grid;grid-template-columns:repeat(6,1fr);gap:6px';
 for(let k=0;k<24;k++){const c=window.xeenLayout&&xeenLayout.face({slot:k});const b=document.createElement('button');b.title='Face '+(k+1);b.style.padding='4px';
  if(c){c.style.cssText='width:100%;image-rendering:pixelated;display:block';b.appendChild(c);}else b.textContent='Face '+(k+1);b.onclick=()=>done(k);bb.appendChild(b);}
 const no=document.createElement('button');no.textContent='Back';no.style.gridColumn='1/-1';no.onclick=()=>done(null);bb.appendChild(no);
 const kh=e=>{if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();done(null);}};addEventListener('keydown',kh,true);for(const k in keys)keys[k]=false;});}
/* ---------- characters: making new ones, and hiring and dismissing at a tavern ----------
   Stats are rolled 3 to 18 (re-roll as often as you like); a class needs the stats the game's manual asks for. */
const CLASS_NEEDS={Knight:{Might:15},Paladin:{Might:13,Personality:13,Endurance:13},Archer:{Intellect:13,Accuracy:13},Cleric:{Personality:13},
 Sorcerer:{Intellect:13},Robber:{Luck:13},Ninja:{Speed:13,Accuracy:13},Barbarian:{Endurance:15},Druid:{Intellect:15,Personality:15},Ranger:{Intellect:12,Personality:12,Endurance:12,Speed:12}};
const STARTING_GEAR={Knight:[['weapons',2],['armour',2]],Paladin:[['weapons',2],['armour',2]],Barbarian:[['weapons',8],['armour',2]],Archer:[['weapons',2],['weapons',30]],
 Ranger:[['weapons',8],['weapons',30]],Ninja:[['weapons',12]],Robber:[['weapons',12]],Cleric:[['weapons',15],['armour',1]],Druid:[['weapons',15],['armour',1]],Sorcerer:[['weapons',7],['armour',1]]};
async function createCharacter(){const XN=XEEN,st=()=>XN.STATS.map(n=>({name:n,value:3+roll(6)+roll(6)+roll(6)-3}));let stats=st();
 for(;;){const r=await choose('New character',stats.map(s=>s.name+' '+s.value).join('   ')+'\nClasses open to these: '+(classesFor(stats).join(', ')||'none'),['Keep these','Roll again','Back']);
  if(r===2||r===undefined)return null;if(r===1){stats=st();continue;}if(!classesFor(stats).length){toast('No class can take these. Roll again.');continue;}break;}
 const cs=classesFor(stats),c=await choose('Class','',[...cs,'Back']);if(c>=cs.length)return null;const cls=cs[c];
 const rr=await choose('Race','',[...XN.RACES,'Back']);if(rr>=XN.RACES.length)return null;
 const sx=await choose('Sex','',['Male','Female','Back']);if(sx===2)return null;
 const face=await pickFace('Face');if(face==null)return null;
 const name=await askText('Name','Up to 15 letters.','',15);if(!name)return null;
 const skills=Array(18).fill(0);for(const k of [XeenHeroes.CLASS_SKILL[cls],XeenHeroes.RACE_SKILL[XN.RACES[rr]]])if(k!==undefined)skills[k]=1;   /* what the manual says each class and race starts with */
 const gear=(STARTING_GEAR[cls]||[]).map(([cat,id])=>({cat,mat:0,id,bonus:0,worn:0}));for(const g of gear)g.worn=slotFor(g);
 const m={slot:face,name,female:sx===1,race:XN.RACES[rr],cls,stats,skills,awards:[],level:1,gear,exp:0,made:true};setMax(m);m.hp=m.maxHp;m.sp=m.maxSp;return m;}
function classesFor(stats){const v=n=>(stats.find(s=>s.name===n)||{value:0}).value;return XEEN.CLASSES.filter(c=>Object.entries(CLASS_NEEDS[c]||{}).every(([k,need])=>v(k)>=need));}
/* everyone who is not in the party waits at the inns */
function rosterOf(P){if(!P.roster){const sd=sides[P.home]||side;P.roster=XEEN.readRoster(sd.cur&&sd.cur.get('maze.chr')).filter(c=>!P.party.members.some(m=>m.slot===c.slot&&m.name===c.name));
  for(const c of P.roster){setMax(c);c.hp=c.maxHp;c.sp=c.maxSp;}}return P.roster;}
async function tavernParty(P){if(!P.party)return;rosterOf(P);
 for(;;){const ms=P.party.members;const r=await choose('The party','In the party: '+ms.map(m=>m.name).join(', ')+'\nWaiting here: '+(P.roster.map(m=>m.name).join(', ')||'no one'),['Hire','Dismiss','Make a new character','Back']);
  if(r===0){if(ms.length>=6){toast('The party is full (six).');continue;}if(!P.roster.length){toast('No one is waiting here.');continue;}
   const c=await choose('Hire','',[...P.roster.map(m=>m.name+' (level '+m.level+' '+m.race+' '+m.cls+')'),'Back']);if(c>=P.roster.length)continue;ms.push(P.roster.splice(c,1)[0]);toast('Welcome aboard.');}
  else if(r===1){if(ms.length<=1){toast('Someone has to stay in the party.');continue;}const c=await choose('Dismiss','They wait at the tavern; their belongings go with them.',[...ms.map(m=>m.name),'Back']);if(c>=ms.length)continue;P.roster.push(ms.splice(c,1)[0]);toast('They will wait here.');}
  else if(r===2){const n=await createCharacter();if(!n)continue;if(ms.length<6){ms.push(n);toast(n.name+' joins the party!');}else{P.roster.push(n);toast(n.name+' waits here: the party is full.');}}
  else{saveGame();try{combat.reset();}catch(e){}if(window.xeenLayout)xeenLayout.draw(true);return;}}}
/* town services: the number is the building (0 bank, 1 blacksmith, 2 guild, 3 tavern, 4 temple, 5 training, matching the game's town music list).
   (ours) These pages are for the bronze screens; Classic has the game's own (screens-town.js), with the same prices and rules. */
const SERVICES=['Bank','Blacksmith','Guild','Tavern','Temple','Training Grounds'];
/* shops: the blacksmith everywhere, and Swords of Xeen's own shops by their signs (game: 32c6:09c8 in its XEEN.DAT: 14 weapons, 15 armour, 16 accessories, 17 miscellaneous). The stock is the town smith's, of that one kind */
const SHOPS={1:{title:'Blacksmith',cats:[['weapons',3],['armour',2]]}};
const SWORDS_SHOPS={14:{title:'Weapon Smith',cats:[['weapons',5]]},15:{title:'Shield Smith',cats:[['armour',5]]},16:{title:'Exotica',cats:[['jewellery',5]]},17:{title:'Magic Shop',cats:[['other',5]]}};
/* the ways in that the game program itself knows (places.js): town gates, towers, mines, tombs, and the pyramids that join the two sides.
   'moved' when the party went in, true when it was turned away, false when this is no such place */
async function enterPlace(id,sq){const pl=XeenPlaces.find(side.key,sq.maze.id,sq.x,sq.y,id);if(!pl)return false;
 /* Classic: the game's own film there tells whether the party may go in */
 const film=async ok=>filmsOn()&&side.key!=='swords'&&opening.way(id,side.key==='dark'?1:0,ok,play().minutes<300||play().minutes>=1260);if(pl.shut){await choose('A gate','You are not let in.',['Leave']);return true;}
 const item=81+itemOff()+(pl.key||0);if(pl.key&&!has(0x15,item)){if(await film(false))return true;await choose(placeName(pl.to),'You are not let in without the '+(specialName(item)||'right key')+'.',['Leave']);return true;}
 const [to,map,x,y,dir]=pl.to;if(!sides[to]){await choose(placeName(pl.to),'This leads to the other half of World of Xeen. Load its files too to go in.',['Leave']);return true;}
 await film(true);
 if(to!==side.key){stopEvents();pickSide(to);}
 if(!goToMaze(map,x,y,dir)){tell('That place is not in these files.');return true;}
 toast(mapName(map));return 'moved';}
/* a map's own name (Vertigo, Dwarf Mine 1 ...), which the games keep in small text files */
function mapName(id,sd=side){const n=(id>99?'x':'0')+String(id).padStart(3,'0')+'.txt',P=sd.key==='clouds'?['xeen']:['dark'];
 for(const p of P)for(const a of sd.art){const b=a.get(p+n);if(b){const t=RabText.cstr(b).trim();if(t&&t.length<40)return t;}}return '';}
const placeName=to=>(sides[to[0]]&&mapName(to[1],sides[to[0]]))||'A way in';
/* the shopkeepers' own voices: a greeting as you come in, a goodbye as you leave (Clouds name, Darkside name) */
const SHOP_HELLO={0:['banker','bank1'],1:['whaddayo','see2'],2:['guild10','parrot1'],3:['hello','hello1'],4:['maywe2','help2'],5:['training','youtrn1']};
const voice=(a,b)=>{const first=side&&side.key!=='clouds'?b:a,other=first===a?b:a;if(!snd.play(first))snd.play(other);};
async function townService(id,sq){const h=!classic.on()&&SHOP_HELLO[id]&&(SERVICES[id]||id===1)?SHOP_HELLO[id]:null;if(h)voice(h[0],h[1]);musicShop(id);
 try{return await townServiceIn(id,sq);}finally{if(h)voice('goodbye','gdluck1');musicHere();}}
/* the Warzone (warzone.js): its monsters are set loose for as long as the party stays on the map */
let arena=null;
async function warzone(sq){const a=sq.maze,mz=a.maze,talk=classic.on()?classic.talk:null,T=talk?sq.ev.raw:sq.ev.texts,mons=()=>world&&world.mons?[...world.mons.values()].filter(sp=>!sp.userData.dead&&(sp.visible||sp.userData.waits)&&sp.userData.key.startsWith(side.key+':'+a.id+':')):[];
 return XeenWarzone.visit({word:talk?(k,o)=>classic.H.word(k,o):null,texts:T,rnd:smithRnd,party:scriptHeroesAll(),begun:()=>arena===mz,alive:()=>mons().length>0,end:()=>{arena=null;},
  say:(n,t,f,ask)=>talk?talk.person(n,t,f,ask):say(n.split('\n')[0],t,ask).then(r=>ask?r===0:false),number:async(n,t,f)=>talk?talk.personNumber(n,t,f):Number(await askText(t.trim(),'','',2))||0,
  begin:(kinds,list)=>{arena=mz;const P=play();for(const k of [...(P.killed||[])])if(k.startsWith(side.key+':'+a.id+':'))P.killed.delete(k);if(world.mons)for(const [k,sp] of [...world.mons])if(k.startsWith(a.id+':')){sp.visible=false;sp.userData.dead=true;sp.parent&&sp.parent.remove(sp);world.mons.delete(k);}
   mz.mob.monsterTypes=kinds;mz.mob.monsters=list.map(m=>({x:-128,y:-128,i:m.i,dir:0}));list.forEach((m,i)=>placeMonster(a,i,m.x,m.y));for(const sp of mons())sp.userData.awake=true;player.yaw=-Math.PI/2;monAt='';},
  leave:(id,x,y,d)=>{goToMaze(id,x,y,d);if(!landsOK(id,x,y))goToMaze(28,18,4,d);return 'moved';}});}
async function townServiceIn(id,sq){const P=play(),gen=game.gen;if(id===6&&sq&&rulesOn())return warzone(sq);if(classic.on()&&(id<6||(side.key==='swords'&&SWORDS_SHOPS[id]))){refreshHeroes();sharePack();const r=await classic.town.visit(id);if(r){if(window.xeenLayout)xeenLayout.draw(true);saveGame();return r==='moved'?'moved':undefined;}}
 if(P.bank===undefined){P.bank=0;P.bankGems=0;}
 const money=()=>'You have '+P.gold+' gold and '+P.gems+' gems.';
 const name=SERVICES[id]||(side.key==='swords'&&SWORDS_SHOPS[id]?SWORDS_SHOPS[id].title:'');const shop=id===1?SHOPS[1]:side.key==='swords'?SWORDS_SHOPS[id]:null;
 if(!name){const r=await enterPlace(id,sq);if(r)return r;await choose('A special place','What happens here is not in yet.',['Leave']);return;}
 while(gen===game.gen){let r;
  if(id===0){r=await choose('Bank of Xeen',money()+'\nIn the bank: '+P.bank+' gold and '+P.bankGems+' gems.',['Deposit all gold','Withdraw all gold','Deposit all gems','Withdraw all gems','Leave']);
   if(r<4)snd.play('coina');if(r===0){P.bank+=P.gold;P.gold=0;}else if(r===1){P.gold+=P.bank;P.bank=0;}else if(r===2){P.bankGems+=P.gems;P.gems=0;}else if(r===3){P.gems+=P.bankGems;P.bankGems=0;}else return;}
  else if(id===3){const ms=P.party?P.party.members.length:1,[days,fee]=(XeenHeroes.TAVERNS[side.key]||{})[area.id]||[5,10],full=days*3*ms,left=Math.floor((P.food||0)/(3*ms));
   r=await choose('Tavern',money()+'\nFood for '+left+' day'+(left===1?'':'s')+'.',['Drink (1 gold)','Fill your packs: '+days+' days of food ('+fee+' gold)','Hire, dismiss or make characters','Leave']);
   if(r===2){await tavernParty(P);continue;}if(r===3)return;
   if(r===0){if(P.gold<1){toast('Not enough gold.');continue;}P.gold-=1;snd.play('gulp');toast('That goes down well.');}else if(r===1){if((P.food||0)>=full){toast('You can carry no more food.');continue;}if(P.gold<fee){toast('Not enough gold.');continue;}P.gold-=fee;P.food=full;voice('thankyou','thanks2');toast('Your packs hold '+days+' days of food.');}else return;}
  else if(id===4){const T=XeenHeroes.temple(side.key,area.id),ms=P.party?P.party.members:[],gift=T[0];
   const ill=m=>Object.keys(m.cond||{}).filter(k=>m.cond[k]&&k!=='cursed'&&k!=='stone').length,heal=m=>XeenHeroes.healCost(T,m.level||1,m.hp<m.maxHp,ill(m),m.cond&&m.cond.stone),lift=m=>m.cond&&m.cond.cursed?XeenHeroes.curseCost(T,m.level||1):0;
   const jobs=[];for(const m of ms){const h=heal(m),c=lift(m);if(h)jobs.push([m,'heal',h]);if(c)jobs.push([m,'curse',c]);}
   r=await choose('Temple',money()+(jobs.length?'':'\nEveryone is in good health.'),[...jobs.map(([m,j,c])=>(j==='heal'?'Heal ':'Uncurse ')+m.name+' ('+c+' gold)'),...(gift?['Donate '+gift+' gold']:[]),'Leave']);
   if(r<jobs.length){const [m,j,c]=jobs[r];if(P.gold<c){toast('Not enough gold.');continue;}P.gold-=c;if(j==='heal'){const cursed=m.cond&&m.cond.cursed;m.cond=cursed?{cursed}:{};m.hp=Math.max(m.hp,m.maxHp);}else delete m.cond.cursed;snd.play('ahh');toast(m.name+(j==='heal'?' is healed.':' is free of the curse.'));if(window.xeenLayout)xeenLayout.draw(true);}
   else if(gift&&r===jobs.length){if(P.gold<gift){toast('Not enough gold.');continue;}P.gold-=gift;P.donations=(P.donations||0)+1;toast('The priests thank you.');}
   else return;}
  else if(shop){const I=itemList(),SH=shop;if(!P.pack)P.pack=[];if(!P.stocks){P.stocks={};if(P.stock){P.stocks[1]=P.stock;delete P.stock;}}for(const k in P.stocks)if(P.stocks[k].some(x=>!x.g))delete P.stocks[k];   /* stock from before items had their details: made again */
   if(!I){await choose(SH.title,money()+'\nAdd the game\'s XEEN.DAT to see what is for sale.',['Leave']);return;}
   const sk=rulesOn()&&id===1?'smith:'+side.key+':'+((hereMaze()||{}).id|0):id;   /* each town's smith keeps its own goods */
   P.stockMade=P.stockMade||{};
   if(!P.stocks[sk]&&rulesOn()){const G=classic.H.stock();P.stocks[sk]=Object.entries(G).filter(([c])=>id===1||SH.cats[0][0]===c).flatMap(([,L])=>L.map(g=>({name:gearName(g),g,price:30})));}   /* the game's own goods and rhythm (goods.js) */
   if(!P.stocks[sk]){const pick=(a,n)=>a.filter(x=>!/Xeen Slayer|Elder/.test(x)).sort(()=>Math.random()-0.5).slice(0,n);
    /* stock: the shop's kinds of goods, some made of a metal (wooden to silver in most towns, rarer ones now and then) */
    const metal=c=>c==='weapons'||c==='armour'?(Math.random()<.55?0:[37,38,39,40,41,42,43][Math.floor(Math.random()*7)]+(Math.random()<.08?4:0)):0;
    P.stocks[sk]=SH.cats.flatMap(([c,k])=>pick(I[c]||[],k).map(n=>({cat:c,n}))).map(x=>{const g={cat:x.cat,mat:metal(x.cat),id:I[x.cat].indexOf(x.n)+1,bonus:0,worn:0,v:2};
     return {name:gearName(g),g,price:30};});}
   const stock=P.stocks[sk],sellable=P.pack;
   const merchant=(P.party?P.party.members:[]).some(m=>m.skills&&m.skills[8]);   /* the game's: a Merchant sells at full price, anyone else at half */
   const cost=x=>rulesOn()&&x.g?XeenRules.price(x.g):x.price||30,worth=it=>Math.max(1,Math.floor(cost(it)/(merchant?1:2)));
   const smith=rulesOn()&&id===1&&SH===SHOPS[1],every=smith?[...(P.party?P.party.members:[]).flatMap(m=>(m.gear||[]).map(g=>({g,at:m.name}))),...(P.pack||[]).filter(it=>it.g).map(it=>({g:it.g,it,at:'pack'}))]:[],broken=every.filter(x=>x.g.v&&(x.g.bonus&128));
   r=await choose(SH.title,money(),['Buy','Sell'+(sellable.length?'':' (nothing to sell)'),...(smith?['Repair'+(broken.length?'':' (nothing broken)'),'Identify']:[]),'Leave']);
   if(smith&&(r===2||r===3)){const fix=r===2,L=fix?broken:every,what=fix?'fix':'identify',pr=x=>XeenGoods.cost(XeenRules.price(x.g),what);if(!L.length){toast(fix?'Nothing is broken.':'There is nothing to look at.');continue;}
    const c=await choose(SH.title+(fix?': repair':': identify'),money(),[...L.map(x=>gearName(x.g)+' · '+x.at+' ('+pr(x)+' gold)'),'Back']);if(c>=L.length)continue;const x=L[c],v=pr(x);if(P.gold<v){toast('Not enough gold.');continue;}P.gold-=v;snd.play('coina');
    if(fix){x.g.bonus&=~128;if(x.it)x.it.name=gearName(x.g);refreshHeroes();toast(gearName(x.g)+' is as good as new.');}
    else{const W=['Who can use it','To hit','Damage','Of an element','Resistance','Armour','Attribute','Power'],V=classic.H.whatItDoes(x.g);await say(gearName(x.g),W.map((w,i)=>V[i]&&V[i]!=='None'?w+': '+V[i]:'').filter(Boolean).join('\n'),false);}continue;}
   if(r===0){const c=await choose(SH.title+': buy',money(),[...stock.map(x=>x.name+' ('+cost(x)+' gold)'),'Back']);if(c>=stock.length)continue;
    const x=stock[c],pr=cost(x);if(P.gold<pr){toast('Not enough gold.');continue;}P.gold-=pr;stock.splice(c,1);snd.play('coina');
    P.pack.push({name:x.name,g:Object.assign({},x.g),level:1});toast('Bought: '+x.name+'. Use Gear on the party screen to put it on.');}
   else if(r===1){if(!sellable.length){toast('Your pack has nothing the smith will buy.');continue;}
    const c=await choose(SH.title+': sell',money(),[...sellable.map(it=>it.name+' ('+worth(it)+' gold)'),'Back']);if(c>=sellable.length)continue;
    const it=sellable[c],v=worth(it);P.pack.splice(P.pack.indexOf(it),1);P.gold+=v;snd.play('coina');toast('Sold '+it.name+' for '+v+' gold.');}
   else return;}
  else if(id===5){const ms=P.party?P.party.members:[],most=(XeenHeroes.TEACHES[side.key]||{})[area.id]||Infinity;
   const need=m=>XeenHeroes.expNeeded(m.cls,m.level),fee=m=>XeenHeroes.trainingCost(m.level),full=m=>m.level>=most;
   const line=m=>m.name+(full(m)?' has nothing more to learn here.':(m.exp||0)<need(m)?': '+(need(m)-(m.exp||0))+' more experience before level '+(m.level+1)+'.':' may rise to level '+(m.level+1)+' for '+fee(m)+' gold.');
   r=await choose('Training Grounds',money()+'\n'+ms.map(line).join('\n'),[...ms.map(m=>'Train '+m.name),'Leave']);
   if(r>=ms.length)return;const m=ms[r],cost=fee(m);
   if(full(m)||(m.exp||0)<need(m)){toast(line(m));continue;}if(P.gold<cost){toast('Not enough gold.');continue;}
   P.gold-=cost;m.exp-=need(m);voice('trainin2','prtygd');m.level++;const was=m.maxHp;setMax(m);m.hp=m.maxHp;m.sp=m.maxSp;
   toast(m.name+' is now level '+m.level+'! +'+(m.maxHp-was)+' hit points.');if(window.xeenLayout)xeenLayout.draw(true);}
  else if(id===2){const ms=P.party?P.party.members.filter(m=>SCHOOLS[m.cls]):[];if(!ms.length){await choose('Guild',money()+'\nNo one in your party can cast spells.',['Leave']);return;}
   const w=await choose('Guild',money()+'\nWho wants to learn?',[...ms.map(m=>m.name+' ('+m.cls+', level '+m.level+')'),'Leave']);if(w>=ms.length)return;const m=ms[w];if(!guildMember(m)){toast(m.name+' is not a member of this guild.');continue;}knownSpells(m);
   const order=schoolList(m),place=n=>order.indexOf(n),g=guildOffer(m);
   const list=(g||order.filter((n,i)=>i<=2+m.level*3)).filter(n=>order.includes(n)&&!m.spells.has(n));   /* without the ruleset: about three new spells per level */
   const price=n=>guildPrice(n,m)||25+place(n)*place(n)*5;
   if(!list.length){toast(m.name+' knows every spell open to them at this level.');continue;}
   const c=await choose('Guild: '+m.name,money()+'\nSpells for sale:',[...list.map(n=>n+' - '+price(n)+' gold ('+costText(n,m)+(SPELLS[n]?'':', effect not in yet')+')'),'Back']);if(c>=list.length)continue;
   const n=list[c],cost=price(n);if(P.gold<cost){toast('Not enough gold.');continue;}P.gold-=cost;m.spells.add(n);toast(m.name+' learns '+n+'!');}
  else{const what={}[id];
   await choose(name,money()+'\n'+what,['Leave']);return;}}}
/* ---------- combat for the bronze screens (ours); monster numbers come from the game's monster list, Classic's fights from fight-world.js ---------- */
const roll=n=>1+Math.floor(Math.random()*Math.max(1,n));
let monTick=0,monAt='';
/* (ours) where monsters walk by the clock they still wait for the party's first step or turn after a game begins or is loaded, as nobody in the original moves before the party does */
let unmoved='new';const standing=()=>{if(!unmoved)return false;const at=[player.x.toFixed(2),player.z.toFixed(2),player.yaw.toFixed(3)].join();if(unmoved==='new')unmoved=at;if(unmoved===at)return true;unmoved='';return false;};
/* (ours) monsters that can see you come one square closer about every 0.8 s; when one is next to you, a fight starts */
/* spells: names are the game's (spells.xen); costs and effects here are (ours), used only for what the ruleset does not say */
const SPELLS={
 'First Aid':{school:'c',lvl:1,sp:1,heal:[1,8,2]},'Cure Wounds':{school:'c',lvl:3,sp:3,heal:[3,8,0]},'Power Cure':{school:'c',lvl:7,sp:8,heal:[6,10,0]},
 'Revitalize':{school:'c',lvl:4,sp:5,revive:true},'Moon Ray':{school:'c',lvl:6,sp:7,all:[2,10]},'Holy Word':{school:'c',lvl:10,sp:15,all:[5,10]},
 'Magic Arrow':{school:'s',lvl:1,sp:1,one:[2,6]},'Sparks':{school:'s',lvl:2,sp:2,all:[1,6]},'Lightning Bolt':{school:'s',lvl:3,sp:4,one:[4,6]},
 'Fire Ball':{school:'s',lvl:5,sp:6,all:[3,8]},'Cold Ray':{school:'s',lvl:8,sp:10,all:[4,10]},'Implosion':{school:'s',lvl:12,sp:20,one:[10,10]}};
/* more spells, by the game's names. Costs (spell points, gems) and who may learn what come from the vanilla ruleset;
   the dice below are (ours), used only when the ruleset will not load: a fight spell's damage dice, a healing amount, or a job done in the world (do:) */
Object.assign(SPELLS,{
 'Energy Blast':{school:'s',lvl:2,sp:1,one:[2,8]},'Flying Fist':{school:'c',lvl:2,sp:2,one:[3,6]},'Acid Spray':{school:'c',lvl:5,sp:8,all:[2,8]},
 'Frost Bite':{school:'c',lvl:3,sp:7,one:[4,6]},'Toxic Cloud':{school:'s',lvl:4,sp:4,all:[2,10]},'Shrapmetal':{school:'s',lvl:4,sp:1,all:[2,6]},
 'Fiery Flail':{school:'c',lvl:8,sp:25,one:[10,10]},'Poison Volley':{school:'s',lvl:6,sp:25,all:[4,8]},'Incinerate':{school:'s',lvl:9,sp:35,one:[12,10]},
 'Mega Volts':{school:'s',lvl:9,sp:40,one:[10,12]},'Inferno':{school:'s',lvl:10,sp:75,all:[8,10]},'Star Burst':{school:'s',lvl:12,sp:200,all:[12,12]},
 'Sun Ray':{school:'c',lvl:12,sp:150,all:[10,12]},'Prismatic Light':{school:'s',lvl:11,sp:60,all:[8,12]},'Finger of Death':{school:'s',lvl:10,sp:10,one:[20,10]},
 'Elemental Storm':{school:'s',lvl:11,sp:100,all:[10,10]},'Deadly Swarm':{school:'c',lvl:7,sp:12,all:[4,10]},'Dancing Sword':{school:'s',lvl:7,sp:3,all:[6,8]},
 'Mass Distortion':{school:'c',lvl:11,sp:75,all:[8,10]},'Insect Spray':{school:'s',lvl:3,sp:5,all:[2,6]},
 "Nature's Cure":{school:'c',lvl:5,sp:6,heal:[4,10,0]},'Raise Dead':{school:'c',lvl:9,sp:50,revive:true},'Resurrect':{school:'c',lvl:12,sp:125,revive:true,full:true},
 'Create Food':{school:'c',lvl:4,sp:20,do:'food'},'Light':{school:'c',lvl:1,sp:1,do:'light'},'Jump':{school:'s',lvl:2,sp:4,do:'jump'},
 'Detect Monster':{school:'c',lvl:2,sp:6,do:'detect'},'Identify Monster':{school:'s',lvl:3,sp:5,do:'identify'},"Lloyd's Beacon":{school:'s',lvl:5,sp:6,do:'beacon'},
 'Wizard Eye':{school:'s',lvl:4,sp:5,do:'eye'},'Clairvoyance':{school:'s',lvl:3,sp:5,do:'eye'},
 'Bless':{school:'c',lvl:2,sp:2,buff:'bless'},'Heroism':{school:'c',lvl:5,sp:2,buff:'hero'},'Holy Bonus':{school:'c',lvl:5,sp:2,buff:'holy'},'Power Shield':{school:'s',lvl:6,sp:2,buff:'shield'},
 'Day of Protection':{school:'c',lvl:11,sp:75,do:'protection'},'Day of Sorcery':{school:'s',lvl:10,sp:40,do:'sorcery'},
 'Levitate':{school:'s',lvl:3,sp:5,buff:'levitate'},'Walk on Water':{school:'c',lvl:5,sp:7,buff:'water'},'Town Portal':{school:'c',lvl:10,sp:30,do:'portal'},
 'Teleport':{school:'s',lvl:7,sp:10,do:'teleport'},'Time Distortion':{school:'s',lvl:8,sp:8,do:'timewarp'},'Etherealize':{school:'s',lvl:9,sp:30,do:'ether'},
 'Super Shelter':{school:'s',lvl:8,sp:15,do:'shelter'},'Divine Intervention':{school:'c',lvl:12,sp:200,do:'divine'},'Enchant Item':{school:'s',lvl:10,sp:30,do:'enchant'},'Recharge Item':{school:'s',lvl:9,sp:15,do:'recharge'},'Prot. from Elements':{school:'c',lvl:6,sp:1,buff:'shield'},'Item to Gold':{school:'s',lvl:6,sp:20,do:'gold'}});
/* ---------- conditions ----------
   Which monsters cause what comes from their own record (its special attack: snakes and spiders poison, zombies and
   mummies carry disease, witches curse, ghouls paralyse, gorgons turn to stone); how often and how hard is (ours) here, for the bronze screens; Classic follows the game (fight-rules.js). */
const CONDS=XeenHealth.WORDS;
/* a hero is hurt: down, and past that dead (health.js) */
function hurtHero(m,dmg){const end=XeenHealth.wound(m,dmg,m.maxHp);if(end){if(classic.on())adlib.play(adlib.N.fell);else snd.play('unnh');}if(window.xeenLayout)xeenLayout.draw(true);return end;}
/* harm of a kind (1 magic, 2 fire, 3 electricity, 4 cold, 5 poison, 6 energy; 0 plain): spells that guard the party take their part off,
   each saving throw halves what is left, Power Shield takes off its own (the game's: 1b98:2d0d) */
const HARM_BUFF=[null,null,'fire','electricity','cold','poison'];
function harm(ms,amount,kind){adlib.blow(kind);game.struck=[];for(const m of ms){if(XeenHealth.gone(m))continue;game.struck.push([m,kind|0]);let d=amount-(HARM_BUFF[kind]?buff(HARM_BUFF[kind]):0);while(kind&&d>0&&luckSave(m,kind))d>>=1;d=Math.max(0,d-buff('shield'));if(kind===7){d=Math.max(0,m.hp);(m.cond=m.cond||{}).dead=1;}hurtHero(m,d);}}
/* whom a script hurts goes by the word command 15 set, not by the hero chosen (1b98:2d0d): 0 everyone, 2 the first two on their feet, otherwise the hero chosen (at first the first of the party) */
const scriptHurt=()=>{const all=scriptHeroesAll();return !game.target?all:game.target===2?all.filter(canAct).slice(0,2):[all[Math.max(0,(game.who|0)-1)]].filter(Boolean);};
function harmWhom(v,kind){harm(scriptHurt(),v,kind|0);}
/* Classic: the splash over the faces just hurt */
async function splash(){const L=game.struck||[];game.struck=[];if(classic.on()&&classic.fight&&L.length)await classic.fight.splash(L);}
/* resistance: 11 fire, 12 electricity, 13 cold, 14 poison, 15 energy, 16 magic: the hero's own, for now, and what is worn */
const RES_ELEMENT={11:'fire',12:'electricity',13:'cold',14:'poison',15:'energy',16:'magic'};
function resistNow(m,k){let t=((m.res||{})[k+41]|0)+((m.res||{})[k+47]|0);for(const g of (m.gear||[]))if(g.worn&&(g.cat==='armour'||g.cat==='jewellery')&&!(g.v&&(g.bonus&192))){const mt=XeenRules.material(g.mat);if(mt&&mt.element===RES_ELEMENT[k])t+=XeenGoods.GUARD[g.mat]|0;}return t;}
const luckSave=(m,kind)=>XeenHealth.save(kind|0,rulesOn()?XeenRules.statBonus(2*statNow(m,6)):Math.floor((statNow(m,6)-10)/2),(m.level|0)+(m.levelTemp|0),kind?resistNow(m,[0,16,11,12,13,14,15][kind]):0,(a,b)=>a+Math.floor(Math.random()*(b-a+1)));
const SPECIAL_COND={5:'poisoned',7:'diseased',8:'confused',10:'cursed',13:'cursed',14:'paralysed',16:'confused',22:'stone'};
function afflict(m,special){const c=SPECIAL_COND[special];if(!c||m.hp<=0||(m.cond&&m.cond[c]))return;
 const luck=statNow(m,6);
 if(rulesOn()){const v=XeenRules.statBonus(luck)+levelOf(m);if(v>0&&1+Math.floor(Math.random()*(v+20))<=v)return;}   /* the game's saving throw: luck and level */
 else if(Math.random()*100>=Math.max(5,25-(luck-10)))return;   /* luck helps shake it off */
 (m.cond||(m.cond={}))[c]=true;toast(m.name+' is '+CONDS[c]+'!');if(window.xeenLayout)xeenLayout.draw(true);}
const canAct=m=>m.hp>0&&XeenHealth.able(m);
/* (game) 1b98 (1a90:3d00 in Swords' program): a party goes on while one hero is not paralysed, down, dead, stone or gone for good, whatever the hit points say */
const anyUp=L=>L.some(m=>{const w=XeenHealth.worst(m);return m.hp>0&&(w<11||w>15);});
const condList=m=>Object.keys(m.cond||{}).filter(k=>m.cond[k]).map(k=>CONDS[k]);
function cure(m,c){if(!m.cond||!m.cond[c])return false;delete m.cond[c];return true;}
Object.assign(SPELLS,{'Cure Poison':{school:'c',lvl:3,sp:8,cure:'poisoned'},'Cure Disease':{school:'c',lvl:5,sp:10,cure:'diseased'},'Cure Paralysis':{school:'c',lvl:4,sp:12,cure:'paralysed'},
 'Stone to Flesh':{school:'c',lvl:8,sp:35,cure:'stone'},'Awaken':{school:'c',lvl:1,sp:1,cure:'confused'},'Suppress Poison':{school:'c',lvl:2,sp:4,cure:'poisoned'},'Suppress Disease':{school:'c',lvl:3,sp:5,cure:'diseased'}});
/* what this town's guild teaches (the game's own lists: each Clouds guild its own, each Darkside guild a stretch of the
   school's learning order) and what it charges (spell points x 100, or 500 per point for per-level spells; hybrids pay double) */
function guildOffer(m){const D=rulesOn()&&XeenRules.data.spells,G=D&&D.guilds;if(!G||!area)return null;const id=area.id;
 if(side.key!=='swords'&&(id===49||id===37))return D.spells.slice().sort((a,b)=>a.id-b.id).map(x=>x.name);   /* (game) 2e24:09ff: Shangri-La and Olympus teach everything a hero's class can learn */
 if(side.key==='clouds'){const l=G.clouds&&G.clouds['map_'+id];return l?l.map(i=>XeenRules.spell(i).name):null;}
 const T=side.key==='dark'?G.dark:side.key==='swords'?G.swords:null;if(T){const k=SCHOOL_OF[m.cls],e=k&&T[k],gi=(side.key==='swords'?[49,53,63,92]:[29,31,33,35]).indexOf(id);if(!e||gi<0)return null;const [a,b]=e.stretches[gi];return e.order.slice(a,b).map(i=>XeenRules.spell(i).name);}
 return null;}
/* a guild sells only to its members: membership is an award someone in the town hands out (its number, by the guild's map; from the towns' own scripts) */
const GUILD_AWARD={clouds:{28:0,29:1,30:2,31:3,32:4,49:5},dark:{29:83,31:84,33:85,35:86,37:87},swords:{53:83,92:84,63:85}};   /* (game) 1454:016f; Swords' first town takes everyone */
function guildMember(m){const a=rulesOn()?(GUILD_AWARD[side.key]||{})[area.id]:undefined;return a===undefined||has(0x0f,a)||(m.awards||[]).includes(a);}
function guildPrice(n,m){const D=rulesOn()&&XeenRules.data.spells,r=rulesSpell(n);if(!D||!r||!D.guild_price)return 0;const P=D.guild_price;
 const base=r.spell_points!=null?r.spell_points*P.per_point:(r.spell_points_per_level||0)*P.per_level_point;return base*(['Paladin','Archer','Ranger'].includes(m.cls)?P.hybrid_factor:1);}
/* the game's own costs; spells whose cost grows with the caster's level take level into account */
const rulesSpell=n=>rulesOn()?XeenRules.spell(n):null;
function spCost(n,m){if(freeCast)return 0;const r=rulesSpell(n);return r?XeenRules.spellCost(r,m&&m.level):(SPELLS[n]?SPELLS[n].sp:1);}
function gemCost(n){if(freeCast)return 0;const r=rulesSpell(n);return r?r.gems||0:0;}
function costText(n,m){const g=gemCost(n);return spCost(n,m)+' SP'+(g?', '+g+' gem'+(g>1?'s':''):'');}
/* pay for a spell: false (with a message) when the caster can't */
let freeCast=0,freePaid=0;   /* an item's power casts free: payFor only notes that the spell went off */
function payFor(m,n){const ok=paid(m,n);if(ok&&XeenSpells.ALSO[n]){XeenSpells.ALSO[n](play().party.members,casterNow(m));if(window.xeenLayout)xeenLayout.draw(true);}return ok;}
function paid(m,n){if(freeCast){freePaid++;if(classic.on())game.sent=adlib.spell(n);return true;}const P=play(),sp=spCost(n,m),g=gemCost(n);if(m.sp<sp){toast(m.name+' hasn\'t the spell points for '+n+' ('+sp+').');return false;}
 if((P.gems||0)<g){toast(n+' needs '+g+' gem'+(g>1?'s':'')+'.');return false;}m.sp-=sp;P.gems-=g;if(classic.on())game.sent=adlib.spell(n);return true;}
/* spells that do a job in the world (or a buff), cast from the party screen (K outside a fight) or in a fight */
const NOT_IN_FIGHTS=['jump','beacon','eye','gold','portal','teleport','ether','enchant','recharge'];
/* places that forbid a spell: the map's own flags (the game's) */
const NO_SPELL_HERE={portal:0x100,shelter:0x200,timewarp:0x400,beacon:0x800,teleport:0x1000,ether:0x40};
/* the map the game counts the party as being on: outdoors the one underfoot; a town or dungeon is one map (the lowest number) however many
   pieces it is made of, and that piece holds its locks, its run spot, its shops' levels and its music */
function mainMaze(cell){if(!area||area.outdoors)return cell&&cell.maze;return area.mazes.reduce((a,b)=>b.id<a.id?b:a).maze;}
function hereMaze(){return mainMaze(cellAt(Math.floor(player.x/S),Math.floor(-player.z/S)));}
/* outdoors, water, mountains and thick forest stop a party without the skill or spell for them (the rules are in ground.js) */
const deepAt=(x,y)=>{const c=area&&area.outdoors&&cellAt(x,y);return !!c&&XEEN.SURFACES[c.maze.surfaceTypes[c.sq.surface]]==='dwater';};
const groundAt=(x,y)=>{const c=cellAt(x,y);return c&&{surface:XEEN.SURFACES[c.maze.surfaceTypes[c.sq.surface]]||'dirt',scenery:sceneryOf(c)};};
const partyGround=()=>XeenGround.skillsOf((play().party||{}).members,buff('water'));
/* what keeps the party off an outdoor square beside it ('' when nothing does), and the words for it */
function groundStops(bx,by){if(!area||!area.outdoors)return '';const px=Math.floor(player.x/S),py=Math.floor(-player.z/S),here=groundAt(px,py),there=groundAt(bx,by);if(!here||!there)return '';
 return XeenGround.step(here,there,partyGround(),()=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>groundAt(px+dx,py+dy)));}
function sayStopped(why){if(!game.waterSaid||XeenClock.now()-game.waterSaid>4000){game.waterSaid=XeenClock.now();toast(XeenGround.WORDS[why]);}}
/* may the party land here (a jump, a teleport, running away)? */
const canStand=(x,y)=>{if(!cellAt(x,y))return false;if(!area.outdoors)return !world.blocked[y*area.w+x];const g=groundAt(x,y);return !XeenGround.stops(g.surface,g.scenery,partyGround());};
/* Town Portal: the towns of the side you are on, and where each puts you (Clouds: the town's own arrival square; Darkside and Swords: the game's squares) */
const PORTAL_TOWNS={clouds:[['Vertigo',28],['Nightshadow',29],['Rivercity',30],['Asp',31],['Winterkill',32]],
 dark:[['Castleview',29,14,11,2],['Sandcaster',31,5,12,3],['Lakeside',33,2,15,1],['Necropolis',35,8,11,0],['Olympus',37,2,6,0]],
 swords:[['First town',53,8,3,0],['Second town',92,8,3,0],['Third town',63,8,3,0]]};
function goToMaze(id,x,y,dir,exact){const i=side.areas.findIndex(a=>a.mazes.some(m=>m.id===id));if(i<0)return false;const back={i:curIdx,x:player.x,z:player.z,yaw:player.yaw};pickArea(i);if(!landsOK(id,x,y)&&!(exact&&inMaze(id,x,y))){let f=null;for(let yy=0;yy<16&&!f;yy++)for(let xx=0;xx<16&&!f;xx++)if(landsOK(id,xx,yy))f=[xx,yy];
  if(!f){if(curIdx!==back.i)pickArea(back.i);player.x=back.x;player.z=back.z;player.yaw=back.yaw;player.y=groundY(player.x,player.z)+build3d.eye;game.lastSq='';return false;}[x,y]=f;}teleport(id,x,y);player.yaw=-dir*Math.PI/2;game.lastKey=game.lastSq+':'+facing();if(SET.move==='c')snapToSquare();return true;}
/* (game) 070d:02d0: whoever falls stays on the square he fell to, a mountain or a wall though it be, and walks out of it: only the square ahead is looked at (06de) */
function inMaze(id,x,y){const a=area.mazes.find(m=>m.id===id);return !!a&&!!cellAt(a.gx*16+x,a.gy*16+y);}
/* a map's run square may lie past its edge, in a neighbouring map (the game's way); only a square that exists here will do */
function landsOK(id,x,y){const a=area.mazes.find(m=>m.id===id);if(!a)return false;const ax=a.gx*16+x,ay=a.gy*16+y;return !!cellAt(ax,ay)&&!world.blocked[ay*area.w+ax]&&!deepAt(ax,ay);}
function runSpot(){const mz=hereMaze();if(!mz||!mz.run)return null;return landsOK(mz.id,mz.run[0],mz.run[1])?{id:mz.id,x:mz.run[0],y:mz.run[1]}:null;}
/* what a monster's blow brings with it, by number (the game's list, data 27be) */
const SPECIAL_WORD=['None','Magic','Fire','Elec','Cold','Poison','Energy','Disease','Insane','Asleep','CurseItm','InLove','DrnSPts','Curse','Paralys','Uncons','Confuse','BrkWpn','Weak','Erad','Age+5','Dead','Stone'];
const WORLD_WORDS={Bless:'better armour',Heroism:'surer blows','Holy Bonus':'harder blows','Power Shield':'softer wounds',Light:'the way ahead brightens',Levitate:'the party floats a little above the ground','Walk on Water':'the party can walk across deep water','Create Food':'food for everyone','Divine Intervention':'the party is made whole',Clairvoyance:'the stone heads on the frame know yes from no'};
/* (game) 2b95:0b9e to 0f8f: what Recharge Item, Enchant Item and Item to Gold do to a thing. Words when it fails */
const enchantable=g=>(g.cat==='weapons'||g.cat==='armour')&&!g.mat&&!g.bonus&&!(g.cat==='weapons'&&g.id===34),rechargeable=g=>g.cat==='other'&&!!XeenRules.power(g)&&(g.mat||0)<=9&&g.id!==53&&!!g.id;
function spellThing(d,g,m,drop){const P=play(),A=adlib.N,failed=(a,b)=>{adlib.play(A.wrong);return XeenProgram.fmt(classic.H.word(a,b),classic.H.word('Spell Failed!','Spell Failed!'));};
 if(d==='recharge'){if(!rechargeable(g))return failed('Not Rechargeable','\x0b012\x03c\x0cdNot Rechargeable.  %s');const c=((g.bonus||0)&63)+rollTo(6);g.bonus=((g.bonus||0)&~63)|Math.min(63,c);adlib.play(A.charge);return '';}
 if(d==='enchant'){if(!enchantable(g))return failed('Not Enchantable','\x0b012\t000\x03cNot Enchantable.  %s');
  const strength=Math.min(5,rollTo(Math.floor(casterNow(m).level/5)+1)),q=XeenGoods.make(strength,g.cat==='weapons'?1:2,smithRnd);g.mat=q.mat;g.bonus=q.bonus;g.v=2;adlib.play(A.enchant);return '';}   /* at a strength of 1 the maker makes plain things, so the spell can leave a thing as it was */
 if(g.cat==='weapons'&&g.id===34){adlib.play(A.wrong);return '\x0b012\t000\x03c'+classic.H.word('Spell Failed!','Spell Failed!');}
 adlib.play(A.charge);P.gold+=rulesOn()?XeenRules.price(g):30;drop();return '';}
async function castWorld(m,n,inFight){const sp=SPELLS[n]||{},P=play(),pay=()=>payFor(m,n);
 if(inFight&&NOT_IN_FIGHTS.includes(sp.do)){toast(n+' can\'t be cast in a fight.');return false;}
 if(sp.do==='shelter'&&inFight&&(combat.turnOn||combat.style()!=='mm6')){toast(n+' can\'t be cast in the middle of a fight.');return false;}   /* real time: rest with monsters about */
 const CHOOSE_FIRST=['beacon','gold','portal','teleport','enchant','recharge'];   /* these pay once a choice is made. None of them is in XeenSpells.ON_ALL, which asks nothing and is paid for before it begins */
 if(!CHOOSE_FIRST.includes(sp.do)&&!pay())return false;
 const mz=hereMaze();if(sp.do&&NO_SPELL_HERE[sp.do]&&mz&&(mz.flags&NO_SPELL_HERE[sp.do])){if(CHOOSE_FIRST.includes(sp.do)&&!pay())return false;toast(n+' fails: something here stops it.');saveGame();return true;}   /* the game takes the spell points all the same */
 if(XeenSpells.ON_ALL[n]){XeenSpells.ON_ALL[n](P,P.party.members,casterNow(m),m);refreshHeroes();if(P.light)lightUp();if(P.wizardEye)bigMap=!classic.on()&&!fightOn();toast(n+(WORLD_WORDS[n]?': '+WORLD_WORDS[n]:'')+'.');if(window.xeenLayout)xeenLayout.draw(true);saveGame();return true;}
 if(n==='Prot. from Elements'){let k;if(classic.on())k=await classic.magic.element();else k=['fire','electricity','cold','poison'][await choose(n,'Which element?',['Fire','Electricity','Cold','Acid'])];if(k){XeenSpells.element(P,k,casterNow(m).level);toast('The party is guarded against '+k+'.');saveGame();}return true;}
 const d=sp.do;
 if(d==='food'){P.food=(P.food||0)+(P.party?P.party.members.length:6);toast(n+': food for everyone.');}
 else if(d==='light'){P.light=1;toast('The way ahead brightens until the party rests.');lightUp();}
 else if(d==='jump'){const f=facing(),[x,y]=[Math.floor(player.x/S),Math.floor(-player.z/S)],dx=[0,1,0,-1][f],dy=[1,0,-1,0][f];
  if(!wallBetween(x,y,x+dx,y+dy)&&!wallBetween(x+dx,y+dy,x+2*dx,y+2*dy)&&canStand(x+2*dx,y+2*dy)){player.x=(x+2*dx+.5)*S;player.z=-(y+2*dy+.5)*S;toast('The party jumps two squares.');}else toast('Something is in the way.');}
 else if(d==='detect'){const n2=world&&world.mons?[...world.mons.values()].filter(s=>s.userData.stats&&!s.userData.dead&&Math.hypot(s.position.x-player.x,s.position.z-player.z)<S*8).length:0;toast(n2?n2+' monster'+(n2>1?'s':'')+' close by.':'No monsters close by.');}
 else if(d==='identify'&&classic.on()){const F=fights.facing().slice(0,3);await classic.magic.monsters(F.map(f=>[f.name,f.hp>9999?Math.floor(f.hp/1000)+'k':String(f.hp),f.st.ac,f.st.attacks,SPECIAL_WORD[f.st.special]||'None']));}
 else if(d==='identify'){const t=combat.target&&combat.target();const st=t&&t.userData.stats;toast(st?st.name+': '+(t.userData.hp!=null?t.userData.hp:st.hp)+' hit points, armour '+st.ac+', speed '+st.speed:'Point at a monster first.');}
 else if(d==='beacon'){const here={key:side.key,area:curIdx,x:player.x,z:player.z};if(P.beacon&&!m.beacon)m.beacon=P.beacon;   /* every caster has a beacon of their own; an older save's belongs to whoever casts first */
  if(classic.on()){const B=m.beacon&&m.beacon.map?m.beacon:{key:side.key==='dark'?'dark':side.key,...(side.key==='clouds'?{map:28,x:18,y:4}:side.key==='dark'?{map:29,x:25,y:21}:{map:49,x:7,y:0})},c=await classic.magic.beacon(mapName(B.map,sides[B.key]||side),B.x,B.y);
   if(!c||!pay())return false;if(c==='S'){const q=cellAt(Math.floor(player.x/S),Math.floor(-player.z/S));m.beacon={key:side.key,map:q.maze.id,x:q.lx,y:q.ly};toast('Beacon set.');}else{if(B.key!==side.key&&sides[B.key]){stopEvents();pickSide(B.key);}goToMaze(B.map,B.x,B.y,facing());}saveGame();return true;}
  if(m.beacon&&m.beacon.map)P.beacon=null;const r=await choose(n,P.beacon?'A beacon is set.':'No beacon yet.',[...(P.beacon?['Return to the beacon']:[]),'Set the beacon here','Back']);
  const pick=[...(P.beacon?['go']:[]),'set','back'][r];if(pick!=='back'&&pick!==undefined&&!pay())return false;if(pick==='set'){P.beacon=here;toast('Beacon set.');}else if(pick==='go'&&P.beacon.key===side.key){const b=P.beacon;pickArea(b.area);player.x=b.x;player.z=b.z;game.lastSq='';toast('The party returns to the beacon.');}else if(pick==='go')toast('The beacon is in the other world.');else return false;}
 else if(d==='eye'){toast('You see the land around you.');bigMap=!fightOn();}
 else if(d==='protection'||d==='sorcery'){if(!P.buffs)P.buffs={};const lv=levelOf(m),set=(k,v)=>P.buffs[k]=Math.max(P.buffs[k]||0,v);
  if(d==='protection'){set('bless',lv);set('hero',lv);set('holy',lv);set('water',1);toast(n+': blessed, heroic, holy and walking on water until the party rests.');}
  else{set('shield',lv);set('levitate',1);P.light=1;lightUp();bigMap=!fightOn();toast(n+': shielded, floating, with light and the land in view until the party rests.');}}
 else if(d==='portal'){const T=PORTAL_TOWNS[side.key]||[];const r=classic.on()?(await classic.magic.portal(T.map(t=>mapName(t[1])||t[0])))-1:await choose(n,'To which town?',[...T.map(t=>t[0]),'Back']);if(r<0||r>=T.length)return false;const t=T[r];
  if(!side.areas.some(a=>a.mazes.some(x=>x.id===t[1]))){tell('That town is not in these files.');return false;}if(!pay())return false;
  let ok;if(t.length>2)ok=goToMaze(t[1],t[2],t[3],t[4]);else{const i=side.areas.findIndex(a=>a.mazes.some(x=>x.id===t[1]));const e=i>=0&&side.areas[i].mazes.find(x=>x.id===t[1]),run=e&&e.maze&&e.maze.run;ok=!!e&&goToMaze(t[1],run?run[0]:8,run?run[1]:8,0);}
  (ok?toast:tell)(ok?'The party steps out in '+t[0]+'.':'That town is not in these files.');}
 else if(d==='teleport'){const r=classic.on()?(await classic.magic.teleport(['North','East','South','West'][facing()]))-1:await choose(n,'How many squares '+['north','east','south','west'][facing()]+'?',['1','2','3','4','5','6','7','8','9','Back']);if(r<0||r>=9)return false;
  const k=r+1,f=facing(),[x,y]=[Math.floor(player.x/S),Math.floor(-player.z/S)],tx=x+[0,1,0,-1][f]*k,ty=y+[1,0,-1,0][f]*k,c=cellAt(tx,ty);if(!pay())return false;
  if(!c||!canStand(tx,ty)){toast(n+' fails: nowhere to land there.');saveGame();return true;}
  player.x=(tx+.5)*S;player.z=-(ty+.5)*S;player.y=groundY(player.x,player.z)+build3d.eye;game.lastSq='';toast('The party moves '+k+' square'+(k>1?'s':'')+'.');}
 else if(d==='ether'){const f=facing(),[x,y]=[Math.floor(player.x/S),Math.floor(-player.z/S)],tx=x+[0,1,0,-1][f],ty=y+[1,0,-1,0][f],c=cellAt(tx,ty);
  if(!c||!canStand(tx,ty)){toast(n+' fails.');saveGame();return true;}player.x=(tx+.5)*S;player.z=-(ty+.5)*S;game.lastSq='';toast('The party passes through.');}
 else if(d==='timewarp'){const r=runSpot();if(!r){toast(n+' fails.');saveGame();return true;}teleport(r.id,r.x,r.y);if(SET.move==='c')snapToSquare();if(inFight&&combat.escape)combat.escape();toast('Time bends, and the party finds itself back where it came in.');}
 else if(d==='shelter'){toast('The party is sheltered.');await rest(true,true);}
 else if(d==='divine'){if(!pay())return false;for(const x of P.party.members){x.cond={};x.hp=x.maxHp;}m.ageAdd=(m.ageAdd||0)+5;toast('The party is made whole. '+m.name+' is five years older for it.');}
 else if((d==='enchant'||d==='recharge'||d==='gold')&&classic.on()){const w=await classic.magic.onWhom();if(w<0||!pay())return false;   /* (game) 2964:1b85, 1e03, 2253: on whom, then that hero's belongings; leaving them again gives no spell points back */
  await classic.hero.items(w,{enchant:'enchant',recharge:'charge',gold:'gold'}[d],null,{who:P.party.members.indexOf(m),then:async(g,who)=>{const h=P.party.members[who],said=spellThing(d,g,m,()=>h.gear.splice(h.gear.indexOf(g),1));if(said)await classic.town.note(said);}});}
 else if(d==='enchant'||d==='recharge'||d==='gold'){const fit=g=>d==='enchant'?enchantable(g):d==='recharge'?rechargeable(g):!(g.cat==='weapons'&&g.id===34),L=[];
  if(d!=='gold')for(const x of P.party.members)for(const g of (x.gear||[]))if(fit(g))L.push({g,who:x});
  for(const it of (P.pack||[]))if(it.g&&fit(it.g))L.push({g:it.g,pack:it});
  if(!L.length){toast({enchant:'Nothing plain enough to enchant.',recharge:'Nothing that can be recharged.',gold:'Nothing in the pack to turn to gold.'}[d]);return false;}
  const c=await choose(n,{enchant:'Enchant which item?',recharge:'Recharge which item?',gold:'Which item?'}[d],[...L.map(x=>gearName(x.g)+(x.who?' ('+x.who.name+')':' (pack)')),'Back']);if(c>=L.length||!pay())return false;
  const x=L[c],name=gearName(x.g),was=P.gold;spellThing(d,x.g,m,()=>P.pack.splice(P.pack.indexOf(x.pack),1));if(x.pack)x.pack.name=gearName(x.g);
  toast(d==='gold'?name+' turns into '+(P.gold-was)+' gold.':d==='recharge'?gearName(x.g)+': recharged.':'It is now '+gearName(x.g)+'.');}
 saveGame();return true;}
/* U, or Use in the gear menu: a hero uses an item's power (a wand, a potion, a scroll ...). It casts the spell free at the
   hero's level and takes a charge; the item is gone when the last charge is used (the game's way). In a Day of the Destroyer
   fight the hero who is up uses it, at the monster targeted; outside fights any hero who can act */
function powerItems(m){const P=play(),out=[];for(const g of (m.gear||[]))if(rulesOn()&&XeenRules.power(g))out.push({g,own:m});
 for(const it of (P.pack||[]))if(it.g&&rulesOn()&&XeenRules.power(it.g))out.push({g:it.g,pack:it});return out.filter(x=>XeenRules.power(x.g).charges>0);}
function spendCharge(x,m){const g=x.g,c=((g.bonus||0)&63)-1;g.bonus=((g.bonus||0)&~63)|Math.max(0,c);
 if(c<=0){toast('The '+gearName(Object.assign({},g,{bonus:1})).replace(/ \(\d+\)$/,'')+' crumbles away.');if(x.pack){const P=play();P.pack.splice(P.pack.indexOf(x.pack),1);}else m.gear.splice(m.gear.indexOf(g),1);}
 else if(x.pack)x.pack.name=gearName(g);saveGame();}
async function useItem(m){const P=play();if(!P.party||game.busy)return;const aimAt=combat.target&&combat.target();   /* the monster targeted before the menus open */
 const fight=combat.style()==='mm6'&&combat.inFight&&combat.inFight();
 if(!m){const ms=fight?[combat.who&&combat.who()].filter(Boolean):P.party.members.filter(x=>canAct(x)&&powerItems(x).length);
  if(!ms.length){toast(fight?'Wait for a hero who is ready.':'No one has an item to use.');return;}
  if(ms.length>1){game.busy=true;let w;try{w=await choose('Use an item','Who uses it?',[...ms.map(x=>x.name),'Back']);}finally{game.busy=false;}if(w>=ms.length)return;m=ms[w];}else m=ms[0];}
 if(!canAct(m)){toast(m.name+' can\'t do anything just now.');return;}
 const L=powerItems(m);if(!L.length){toast(m.name+' has nothing to use.');return;}
 game.busy=true;let r;try{r=await choose(m.name+': use','',[...L.map(x=>gearName(x.g)+(x.pack?' (pack)':'')),'Back']);}finally{game.busy=false;}if(r>=L.length)return;
 const x=L[r],n=XeenRules.power(x.g).spell;if(!n||!SPELLS[n]){toast('The power of the '+gearName(x.g)+' is not in yet.');return;}
 freeCast=1;freePaid=0;   /* free until the spell is done (choosing whom to heal included); the menus keep everyone else waiting */
 try{if(fight)await combat.quick(aimAt&&!aimAt.userData.dead?aimAt:null,n,m);else{game.busy=true;await castOn(m,n);}}finally{freeCast=0;if(!fight)game.busy=false;}
 if(freePaid)spendCharge(x,m);if(window.xeenLayout)xeenLayout.draw(true);}
/* Classic: a thing of the hero's own is used from the hero's own screens. how(spell): what casting means just then */
async function freely(m,g,how){const n=(XeenRules.power(g)||{}).spell;if(!n||!SPELLS[n]){toast('Nothing happens.');return false;}freeCast=1;freePaid=0;let r;try{r=await how(n);}finally{freeCast=0;}if(freePaid)spendCharge({g,own:m},m);if(window.xeenLayout)xeenLayout.draw(true);return r;}
async function useThing(m,g){const was=game.busy;game.busy=true;try{await freely(m,g,n=>castOn(m,n));}finally{game.busy=was;}}
/* K outside a fight: a caster and a spell (healing, buffs and spells that do a job) */
async function castMenu(){if(classic.on()&&!game.busy&&!menuOpen()){const r=await classicly(c=>c.magic.cast(null));if(!r)return;const m=play().party.members[r.who];game.busy=true;try{await castOn(m,r.spell);}finally{game.busy=false;}refreshHeroes();if(window.xeenLayout)xeenLayout.draw(true);saveGame();return;}const P=play();if(!P.party||game.busy)return;const ms=P.party.members.filter(m=>canAct(m)&&knownSpells(m).length);if(!ms.length){toast('No one can cast.');return;}
 game.busy=true;try{const w=ms.length>1?await choose('Cast a spell','Who casts?',[...ms.map(m=>m.name+' (SP '+m.sp+'/'+m.maxSp+')'),'Back']):0;if(w>=ms.length)return;const m=ms[w];
  const ks=knownSpells(m).filter(n=>XeenSpells.ON_ONE[n]||XeenSpells.ON_ALL[n]||SPELLS[n]&&(SPELLS[n].do||SPELLS[n].buff||SPELLS[n].heal||SPELLS[n].revive||SPELLS[n].cure));if(!ks.length){toast(m.name+' knows no spells to cast outside a fight.');return;}
  const r=await choose(m.name+': cast','SP '+m.sp+'/'+m.maxSp+' · gems '+(P.gems||0),[...ks.map(n=>n+' ('+costText(n,m)+')'),'Back']);if(r>=ks.length)return;await castOn(m,ks[r]);}finally{game.busy=false;}}
/* one hero casts one spell outside a fight (from K, or an item's power) */
async function castOn(m,n){const P=play(),sp=SPELLS[n];if(!sp){toast('The effect of '+n+' is not in yet.');return;}
 if(XeenSpells.ON_ONE[n]){await castOnOne(m,n);return;}
 if(XeenSpells.ON_ALL[n]||sp.do||sp.buff){await castWorld(m,n);return;}
 /* a spell for fights: outside one it flies ahead at whatever stands in the way */
 if(classicFights()){await fights.shootSpell(m,n);return;}toast(n+' needs a monster to cast it at.');}
const casterNow=m=>({level:Math.max(1,(m.level|0)+(m.levelTemp|0)),rnd:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),max:x=>x.maxHp});
/* on whom? (in any layout) */
async function whomFor(n){const ms=play().party.members;if(classic.on())return await classic.magic.onWhom();const c=await choose(n+' on whom?','',[...ms.map(x=>x.name+' ('+Math.max(0,x.hp)+'/'+x.maxHp+(condList(x).length?', '+condList(x).join(', '):'')+')'),'Back']);return c<ms.length?c:-1;}
async function castOnOne(m,n,gen){const c=await whomFor(n);if(c<0||(gen!=null&&gen!==game.gen)||!payFor(m,n))return false;const t=play().party.members[c],r=XeenSpells.ON_ONE[n](t,t.maxHp,casterNow(m));
 refreshHeroes();toast(r||n+' does nothing for '+t.name+'.');if(window.xeenLayout)xeenLayout.draw(true);return true;}
/* buffs last until the party rests: bless (+hitting), heroism and holy bonus (+damage), shields (monsters hit less hard) */
function buff(k){const B=(play().buffs||{});return B[k]||0;}
const SCHOOLS={Cleric:'c',Paladin:'c',Sorcerer:'s',Archer:'s',Druid:'cs',Ranger:'cs'};
function spellNames(){for(const a of (side?side.art:[])){const b=a.get('spells.xen');if(b){let t='',L=[];for(const v of b){if(v===0){L.push(t);t='';}else t+=LETTER[v];}return L;}}return null;}
const SCHOOL_OF={Cleric:'cleric',Paladin:'cleric',Sorcerer:'sorcerer',Archer:'sorcerer',Druid:'druid',Ranger:'druid'};
/* a school's spells in the order its guilds teach them (the ruleset), or (ours) a short list without it */
function schoolList(m){const D=rulesOn()&&XeenRules.data.spells,k=SCHOOL_OF[m.cls];if(D&&k&&D.schools[k])return D.schools[k].map(i=>XeenRules.spell(i).name);
 const sc=SCHOOLS[m.cls]||'',names=spellNames();if(!sc)return [];return Object.keys(SPELLS).filter(n=>SPELLS[n].school&&sc.includes(SPELLS[n].school)&&(!names||names.includes(n)));}
function canLearn(m,n){return schoolList(m).includes(n);}
/* the spells in a hero's own record: 39 flags, in the order of their school's list */
function recordSpells(m){const D=rulesOn()&&XeenRules.data.spells,L=D&&D.schools[SCHOOL_OF[m.cls]];return L&&m.book?m.book.map((v,i)=>v&&L[i]!==undefined?(XeenRules.spell(L[i])||{}).name:null).filter(Boolean):null;}
function knownSpells(m){if(!m.spells){const own=recordSpells(m);if(own){m.spells=new Set(own);return own;}m.spells=new Set();if((SCHOOLS[m.cls]||'').includes('c')&&canLearn(m,'First Aid'))m.spells.add('First Aid');if((SCHOOLS[m.cls]||'').includes('s')&&canLearn(m,'Magic Arrow'))m.spells.add('Magic Arrow');}
 return [...m.spells];}
const dice=([n,d,b])=>{let t=b||0;for(let i=0;i<n;i++)t+=roll(d);return t;};
function hurtFoe(f,dmg,who,P){f.hp-=dmg;toast(who+' '+f.name+' for '+dmg+(f.hp<=0?' and kills it!':''));if(f.hp<=0)fights.fell(f);}   /* what a fall is worth and what it changes: one place for every way of fighting (fight-world.js) */
/* a monster is gone for good (called by fights.fell alone) */
function removeFoe(f){const P=play();{f.sp.userData.dead=true;f.sp.visible=false;if(!P.killed)P.killed=new Set();P.killed.add(f.sp.userData.key);}}
async function castInFight(m,foes,P,gen){const ks=knownSpells(m);
 const r=await choose(m.name+': cast which spell?','SP '+m.sp+'/'+m.maxSp,[...ks.map(n=>n+' ('+costText(n,m)+')'),'Back']);if(gen!==game.gen||r>=ks.length)return false;
 const n=ks[r],sp=SPELLS[n];m.quick=n;if(!sp){toast('The effect of '+n+' is not in yet.');return false;}
 if(XeenSpells.ON_ALL[n]||sp.do||sp.buff)return await castWorld(m,n,true);
 if(XeenSpells.ON_ONE[n])return await castOnOne(m,n,gen);
 if(m.sp<spCost(n,m)){toast('Not enough spell points.');return false;}
 const live=foes.filter(x=>x.hp>0);if(!live.length)return false;
 const at=spellAttack(n,m);
 const zap=f=>{const h=at.hit(f.st,f);if(h.held){f.sp.userData.held=h.held;f.sp.userData.asleep=h.asleep;f.sp.userData.deep=h.deep;f.sp.userData.next=XeenClock.now()+1500;}if(h.dmg){if(f.sp.userData.asleep){f.sp.userData.held=0;f.sp.userData.asleep=false;}hurtFoe(f,h.dmg,n+' hits',P);}else toast(f.name+' '+(h.text||'is unharmed')+'.');};
 if(at.all){if(!payFor(m,n))return false;for(const f of live)zap(f);return true;}
 let f=live[0];if(live.length>1){const tr=await choose(n+' at which?','',[...live.map(x=>x.name+' ('+x.hp+' HP)'),'Back']);if(gen!==game.gen||tr>=live.length)return false;f=live[tr];}
 if(!payFor(m,n))return false;zap(f);return true;}
/* resting: spell points come back; hit points too if there is food (one per member) */
async function rest(sheltered,fromSpell){if(!side)return;if(classicFights()){if(!fromSpell&&game.busy)return;const was=game.busy;game.busy=true;try{await resting.rest(!!sheltered);}finally{game.busy=was;}if(!anyUp(play().party.members)){game.busy=true;await partyFalls(game.gen);}saveGame();return;}if(!fromSpell&&(game.busy))return;const wasBusy=game.busy;if(!sheltered&&world&&world.mons&&combat.threat()){toast('You can\'t rest with monsters nearby.');return;}   /* Super Shelter: rest anywhere */const P=play();if(!P.party)return;
 const ms=P.party.members,up=ms.length,food=(P.food||0)>=ms.filter(m=>!XeenHealth.gone(m)).length;game.busy=true;
 try{const r=food&&SET.move==='c'?0:await choose('Rest',food?'Rest for 8 hours? This uses '+up+' food (you have '+P.food+').':'You have no food: resting will not bring back any hit points or spell points.',['Rest','Leave']);if(r!==0)return;   /* with food and no monsters about, the original rests at once */
  /* as the original: with food everyone is whole again, the unconscious too, and paralysis wears off; poison, disease and curses stay. Without food, nothing comes back */
   /* (1813:0d05: a rest takes 470 minutes indoors and 380 outdoors besides the ten turns it lasts; one food for everyone it helps; not the dead, stone or eradicated) */
   for(const m of ms)if(m.cond)delete m.cond.asleep;endSpells();P.rests=(P.rests|0)+1;P.rested=true;passTime(sheltered?480:480);P.rested=true;let fed=0;
   for(const m of ms){if((P.food||0)<1)break;if(XeenHealth.gone(m))continue;P.food--;fed++;setMax(m);XeenHealth.heal(m,m.maxHp);m.sp=m.maxSp;}
   toast(food?'Eight hours of sleep. Everyone is whole again. '+fed+' food eaten.':'Eight hours of sleep, but there is nothing to eat!');if(window.xeenLayout)xeenLayout.draw(true);if(!anyUp(ms))await partyFalls(game.gen);}finally{game.busy=fromSpell?wasBusy:false;}saveGame();}
/* belongings: names from XEEN.DAT, materials from the game's list (entry 0x3348 in DARK.CC / SWRD.CC); damage and armour numbers below are (ours), used only when the ruleset will not load */
function matNames(){if(side&&side.matNames!==undefined)return side.matNames;let L=null;for(const a of (side?side.art:[])){const b=a.getId&&a.getId(0x3348);if(b){L=[];let t='';for(const v of b){if(v===0){L.push(t);t='';}else t+=LETTER[v];}break;}}
 if(side)side.matNames=L;return L;}
/* spoiled: cursed things can't be taken off, broken ones do nothing until a smith mends them */
const spoiled=g=>g&&g.v&&g.cat!=='other'?(g.bonus&64?' (cursed)':'')+(g.bonus&128?' (broken)':''):'';
function gearName(g){return gearWords(g)+spoiled(g);}
function gearWords(g){const I=itemList(),M=matNames();const pw=rulesOn()&&XeenRules.power(g);
 if(pw&&I&&I.other[g.mat-1])return cap(I.other[g.mat-1])+' of '+pw.name+' ('+pw.charges+')';   /* "Wand of fireballs (5)": charges left */const base=I&&I[g.cat]?I[g.cat][g.id-1]:null;if(!base)return g.cat==='weapons'?'a weapon':'an item';
 const mat=M&&g.mat&&M[g.mat]?M[g.mat]:'';
 if(rulesOn()&&g.cat!=='other'&&g.v){const sl=XeenRules.slayer(g);return cap(mat+base)+(sl?' '+sl.name:'');}   /* the game's items carry no +bonus; a weapon may be a slayer */
 return cap(mat+base)+(g.bonus?' +'+g.bonus:'');}
const WEAPON_DIE=[8,6,10,8,7,8,6,6,10,6,8,4,8,10,6,12,9,12,12,14,12,14,12,6,10,12,14,16,16,6,8,10,4,30,20,10,12,14,10,16];   /* (ours) a die for each weapon, only when the ruleset will not load */
const ARMOUR_AC=[1,3,4,5,6,7,9,3,2,1,1,1,2];   /* (ours) tuned so Arturius comes out at his real-game AC of 13 */
/* with the vanilla ruleset loaded (rulesets/xeen), damage and armour are the game's own: dice x sides, metals add or take away */
/* World of Xeen's ruleset, or Swords of Xeen's (the same numbers with its own additions); without one, our stand-ins */
const rulesOn=()=>{XeenRules.use(side&&side.key);return XeenRules.data.loaded;};
const heldWeapon=m=>{const ws=(m.gear||[]).filter(g=>g.cat==='weapons'&&g.worn);return ws.find(g=>g.worn!==4)||ws[0]||null;};
function weaponDie(m){const w=heldWeapon(m),d=w&&rulesOn()&&XeenRules.weaponDamage(w);if(d)return d.dice*d.sides+d.bonus;return w?(WEAPON_DIE[w.id-1]||6)+(w.bonus||0):3;}
/* one blow's damage from the weapon alone (fists: 1 to 2) */
/* a hero's blow by the game's rule: accuracy bonus + the metal's to-hit + level / the class's divisor - the curse's count (every curse adds one) + 1-20 (a 20 rolls again;
   a held monster +20) against the monster's armour class + 10. Damage: might bonus + the weapon's dice + the metal's damage (at least 1),
   and an elemental material adds its own damage, which the monster's resistance to that element cuts */
const HIT_DIVISOR={Knight:1,Barbarian:1,Paladin:2,Archer:2,Robber:2,Ninja:2,Ranger:2,Cleric:3,Druid:3,Sorcerer:4};
const ELEMENT_KIND={fire:2,electricity:3,cold:4,poison:5,energy:6,magic:1};
/* what worn items made of an attribute material (might, speedy ...) add, as the game's item scan does */
const ATTR_STAT={might:0,intellect:1,personality:2,speed:4,accuracy:5,luck:6};
function gearAttr(m,a){let t=0;for(const g of (m.gear||[]))if(g.worn&&g.cat!=='other'&&!(g.v&&(g.bonus&192))){const mt=XeenRules.material(g.mat);if(mt&&mt.attribute===a)t+=mt.bonus|0;}return t;}
/* base: without what is only for now (spells, potions, conditions) */
function heroAge(m,natural){const P=(side&&side.play)||{},b=m.born&&P.year?Math.min(254,Math.max(0,(P.year|0)-m.born)):18;return natural?b:b+(m.ageAdd|0);}
function statNow(m,n,base){let v=((m.stats[n]||{}).value)|0;if(!rulesOn())return v;const a=Object.keys(ATTR_STAT).find(k=>ATTR_STAT[k]===n);v+=(a?gearAttr(m,a):0)+XeenHealth.ageChange(heroAge(m),n);
 if(!base)v+=XeenHealth.statChange(m,n)+(((m.tmp||{})[n])|0);return Math.max(0,v);}
/* how many blows a hero lands in a round (the game's): level / the class's divisor + 1; a bow shoots once */
const ATTACK_DIVISOR={Barbarian:4,Knight:5,Ninja:5,Paladin:6,Archer:6,Robber:6,Ranger:6,Cleric:7,Druid:7,Sorcerer:8};
/* a hero's level as it is now, with what a well or shrine has lent for the day: blows, spells and saving throws go by it (1b98:0f89) */
function levelOf(m){return Math.max(1,(m.level|0)+(m.levelTemp|0));}
/* (game) 2667:21a8: does one blow or arrow of a hero find its mark? w: the weapon */
function finds(m,st,held,w){const mt=w&&XeenRules.material(w.mat);let v,chance=XeenRules.statBonus(statNow(m,5))+(mt&&mt.metal?mt.to_hit|0:0)+(w?buff('hero'):0)+Math.floor(levelOf(m)/(HIT_DIVISOR[m.cls]||1))-Number((m.cond||{}).cursed||0);
 do{v=1+Math.floor(Math.random()*20);chance+=v;}while(v===20);if(held)chance+=20;if(play().war===0)chance+=5;return chance>=(st.ac|0)+10;}
/* (game) 1813:00a9, 2667:0de2: Poison Volley is an arrow from every hero. Each has to find its mark, by that hero's own aim and bow; one that misses goes on to the next monster, and to the
   squares beyond. 10 each, halved by a saving throw, with what the bow's own element adds; no resistance but that element's has a say */
function volley(harm){const A={all:true,far:true,left:((play().party||{}).members||[]).slice(0,6).map((m,i)=>[m,i]),roll:()=>harm*A.left.length,
  hit(st,f){st=st||{};const hp=f&&f.hp>0?f.hp:1/0,held=!!(f&&f.sp&&f.sp.userData.held>0);let sum=0,n=0;A.left=A.left.filter(([m])=>{if(sum>=hp)return true;const bow=(m.gear||[]).find(g=>g.cat==='weapons'&&g.worn===4);if(!finds(m,st,held,bow))return true;
    const d=bow&&XeenRules.weaponDamage(bow);let x=harm+(d&&d.element?resisted(st,ELEMENT_KIND[d.element.kind],d.element.amount|0):0);if(monSave(st))x=Math.floor(x/2);sum+=x;n++;return false;});return sum?{dmg:sum,n}:{dmg:0,text:'is missed',short:'missed'};}};return A;}
function heroBlow(m,st,held,w){const bow=!!w;w=w||heldWeapon(m);const d=w&&XeenRules.weaponDamage(w),mt=w&&XeenRules.material(w.mat),SB=n=>XeenRules.statBonus(statNow(m,n));
 const n=bow?1:Math.floor(levelOf(m)/(ATTACK_DIVISOR[m.cls]||8))+1;let dmg=0;const easy=play().war===0;   /* an Adventurer's game: +5 to hit, and the weapon's part three times over (2667:241c) */
 for(let a=0;a<n;a++){if(!finds(m,st,held,w))continue;
  let b=0;if(d){b=d.bonus;for(let i=0;i<d.dice;i++)b+=roll(d.sides);}else if(w)b=roll(w.worn===4?(WEAPON_DIE[w.id-1]||6):weaponDie(m));   /* no weapon: nothing but might */
  dmg+=Math.max(0,SB(0)+Math.max(0,b+(w?buff('holy'):0))*(easy?3:1));}
 if(!dmg)return 0;
 const sl=XeenRules.slayer(w);if(sl&&st.kind!=null&&st.kind===sl.monster_kind)dmg*=sl.damage_times||3;   /* a slayer: three times against its kind */
 const slays=!!w&&w.cat==='weapons'&&w.id>=34;if(XeenFightRules.sourceGuard(side.key,st.index))dmg=XeenFightRules.onGuard(dmg,w?w.id:0,bow);if(side.key==='clouds'&&st.index===89)dmg=slays?dmg+100:dmg;   /* Lord Xeen: only the Xeen Slayer Sword goes through */
 if(!slays)dmg=resisted(st,0,dmg);   /* physical resistance cuts the weapon's part; the Slayer and the Elder weapons go through it */
 if(d&&d.element)dmg+=resisted(st,ELEMENT_KIND[d.element.kind],d.element.amount|0);
 return dmg;}
function weaponRoll(m){const w=heldWeapon(m),d=w&&rulesOn()&&XeenRules.weaponDamage(w);if(!d)return roll(weaponDie(m));let t=d.bonus;for(let i=0;i<d.dice;i++)t+=roll(d.sides);return Math.max(1,t);}
function armourClass(m,base){let ac=0;for(const g of (m.gear||[]))if(g.cat==='armour'&&g.worn&&!(g.v&&(g.bonus&192))){const v=rulesOn()?XeenRules.armourValue(g):null;ac+=v!=null?v:(ARMOUR_AC[g.id-1]||1)+(g.bonus||0);}
 if(rulesOn())return Math.max(0,ac+XeenRules.statBonus(statNow(m,4))+gearAttr(m,'armour_class')+(base?0:buff('bless')+(m.acTemp|0)));   /* the game's: speed bonus, items, Bless; never below 0 */
 return ac+Math.max(0,Math.floor((((m.stats[4]||{}).value||12)-10)/2));}   /* (ours) speed adds a little */
/* one step for a monster towards the party. Walls, blocked squares and (game) a square where three already stand stop it: then it tries its other way, or waits its turn */
function chase(sp,px,py){const u=sp.userData,dx=px-u.gx,dy=py-u.gy;
 const steps=Math.abs(dx)>=Math.abs(dy)?[[Math.sign(dx),0],[0,Math.sign(dy)]]:[[0,Math.sign(dy)],[Math.sign(dx),0]];
 for(const [sx,sy] of steps){if(!sx&&!sy)continue;const nx=u.gx+sx,ny=u.gy+sy;if(nx===px&&ny===py)continue;if(nx<0||ny<0||nx>=area.w||ny>=area.h||world.blocked[ny*area.w+nx]||wallBetween(u.gx,u.gy,nx,ny)||build3d.full(sp,nx+','+ny))continue;
  moveMonster(sp,nx,ny);return true;}return false;}
/* Classic, square by square, in Xeen's own frame: the original's fights (fight-world.js, screens-fight.js) */
const classicFights=()=>classic.on()&&!!classic.fight&&SET.fight==='c'&&SET.move==='c'&&rulesOn();
function updateMonsters(t){if(!world||game.busy||player.fly)return;
 if(!classicFights()){fights.show();if(fights.lying())tell(fights.collect());}else{if(!world.mons||stepAnim)return;const at=side.key+':'+curIdx+':'+Math.floor(player.x/S)+','+Math.floor(-player.z/S),same=monAt===at,first=!monAt||!monAt.startsWith(side.key+':'+curIdx+':');monAt=at;
  if(same||first){fights.look();if(fights.here().length)fights.fight();else if(fights.lying()&&!same)fights.spoils();}else fights.moment();return;}
 if(combat.tick(t)||!world.mons||SET.move!=='c'&&standing())return;   /* turn-by-turn and real-time fights move the monsters themselves (combat.js) */
 const px=Math.floor(player.x/S),py=Math.floor(-player.z/S);let near=[];
 /* moving square by square, the monsters take a turn when the party takes a step and wait while it stands still or turns (seen in the original) */
 if(SET.move==='c'&&!player.fly){const at=side.key+':'+curIdx+':'+px+','+py;if(monAt===at)return;const first=!monAt||!monAt.startsWith(side.key+':'+curIdx+':');monAt=at;if(first)return;}
 else{if(t-monTick<800)return;monTick=t;}
 for(const sp of world.mons.values()){const u=sp.userData;if(!u.stats||u.dead||!sp.visible)continue;const dx=px-u.gx,dy=py-u.gy,d=Math.max(Math.abs(dx),Math.abs(dy));
  if(d>5)continue;
  if(Math.abs(dx)+Math.abs(dy)<=1&&(d===0||!wallBetween(u.gx,u.gy,px,py))){near.push(sp);continue;}
  chase(sp,px,py);}
 if(near.length)combat.start(near);}
function moveMonster(sp,nx,ny){const u=sp.userData;u.gx=nx;u.gy=ny;u.sq=nx+','+ny;u.shut=false;if(!u.waits)u.slot=build3d.freeSlot(sp,u.sq);
 const wx=(nx+0.5+(u.waits?0:build3d.PLACES[u.slot]))*S,wz=-(ny+0.5)*S;sp.position.x=wx;sp.position.z=wz;u.anim.base=groundY(wx,wz);sp.position.y=u.anim.base+sp.scale.y/2;}
/* fights live in combat.js: the Classic menu, turn by turn in the world, or real time (Settings) */
function startFight(sprites){return combat.classic(sprites);}
/* screen layouts live in layout.js: Xeen's own frame, or the bronze panels (Settings) */
/* what the phone screens (phone.js) ask of the page */
const FACING=['North','East','South','West'],ILL={cursed:'cursed',weak:'weakened',poisoned:'poisoned',diseased:'diseased',insane:'confused',drunk:'drunk',asleep:'asleep',confused:'confused',paralysed:'paralysed',unconscious:'unconscious',dead:'dead',stone:'paralysed',eradicated:'dead'};
const stands=()=>{const p=side&&play().party;return !!p&&anyUp(p.members);},fighting=()=>combat.style()==='mm6'&&(combat.turnOn||combat.threat())&&stands(),fightOn=()=>!!combat.menuOn||fighting();
const shutAheadNow=()=>{const w=world&&!fighting()&&wallAhead();return !!(w&&w.shut);};
/* the key that does it, for the hover text: as the player has set it */
const keyTip=(id,t)=>{const k=((RabPad.keys||{})[id]||[])[0];return (t||'')+(k?(t?' ':'')+'('+RabPad.keyName(k)+')':'');};
const FIGHT_ACTS=()=>[{id:'block',icon:'actions/guard',word:'Block',tip:keyTip('block','Shield up until this hero\'s next go')},{id:'flee',icon:'actions/flee',word:'Flee',tip:keyTip('flee','One time in two the party gets away')}];
const PHONE={
 badge:(r,n)=>r||xeenLayout.phone.on()?MENU.seat(r,n):seatBadge(),   /* a phone gives it a box of its own; without one, the rule for larger screens */
 windowed:()=>classic.on()&&(classic.screen.on||!!(classic.talk&&classic.talk.up)),windowButtons:()=>{const s=opening.player.on?opening.player.screen:classic.screen;return s.on?s.buttons:[];},windowHow:()=>{const s=opening.player.on?opening.player.screen:classic.screen;return s.on?s.how:'';},windowCanvas:()=>{const s=opening.player.on?opening.player.screen:classic.screen;return s.on?s.canvas:null;},
 key:k=>{if(opening.player.on)opening.player.screen.send(k);else if(classic.screen.on)classic.screen.send(k);else if(classic.talk)classic.talk.quiet();},
 where:()=>{const m=side&&area&&hereMaze();return m?(mapName(m.id)||'')+' · '+FACING[facing()]:'';},
 words:()=>{if(!side||!world||classic.on())return '';if(fighting())return combat.turnOn?(combat.who()?combat.who().name+'\'s turn':'The monsters act'):'Real time · tap a monster';const P=play(),t=P.minutes==null?480:P.minutes;return 'Day '+(P.day||1)+' · '+((Math.floor(t/60)+11)%12+1)+':'+String(t%60).padStart(2,'0')+(t<720?' am':' pm');},
 ill:m=>ILL[XeenHealth.NAMES[XeenHealth.worst(m)]]||'',numbers:()=>SET.health==='r',
 actions:()=>fighting()?{spare:[{id:'attack',word:'Attack',icon:'actions/attack'},{id:'cast',word:'Cast',icon:'actions/cast'}],list:[{id:'spell',icon:'icons/spells',word:'Spell'},{id:'item',icon:'actions/item',word:'Item'},{id:'turns',icon:'actions/end-turn',word:'Turns',on:!!combat.turnOn},FIGHT_ACTS()[0],FIGHT_ACTS()[1],
   /* one place for two: by turns the go can be passed; in real time there is nothing to pass, but someone may strike from behind, where no tap reaches */
   combat.turnOn?{id:'wait',icon:'actions/wait',word:'Wait'}:{id:'face',icon:'touch/face',word:'Face',tip:keyTip('face','Turn to whoever struck last')}]}
  :{spare:[{id:'run',word:'Run',icon:'actions/move',on:!!game.run},{id:'map',word:'Map',icon:'icons/map',on:bigMap}],list:[{id:'cast',icon:'actions/cast',word:'Cast'},shutAheadNow()?{id:'bash',word:'Bash',tip:'Break it open'}:{id:'rest',icon:'icons/rest',word:'Rest'},{id:'item',icon:'actions/item',word:'Item'},{id:'party',icon:'icons/party',word:'Heroes'},{id:'quests',icon:'icons/journal',word:'Quests'},{id:'wait',icon:'actions/wait',word:'Wait'}]},info:()=>actOn('info'),
 hero:i=>{const m=play().party.members[i];if(fighting()&&combat.isReady(m)&&m!==combat.who()){combat.pick(m);return;}   /* in a fight a tap lets a ready hero act next; on whoever acts next already, or is not ready, it opens his page */
 if(classic.on())actOn('hero'+i);else showParty(i);},
 opened:v=>{game.busy=v;if(!v&&window.xeenLayout)xeenLayout.draw(true);},gear:async i=>{await gearMenu(play().party.members[i]);showParty(i);},swap:async i=>showParty(await swapMenu(i)),swapTip:SWAP_TIP,overview:()=>overview(),dismissTip:()=>keyTip('dismiss','Waits at the tavern'),dismissKey:c=>((RabPad.keys||{}).dismiss||[]).includes(c),
 dismiss:async i=>{const P=play(),m=P.party.members[i];if(!m)return;if(P.party.members.length<2){toast('Someone has to stay.');showParty(i);return;}game.busy=true;let c;try{c=await choose('Dismiss '+m.name+'?','He or she waits at the tavern, belongings and all.',['Dismiss','Back']);}finally{game.busy=false;}if(c===0){rosterOf(P).push(P.party.members.splice(P.party.members.indexOf(m),1)[0]);saveGame();i=0;}showParty(i);},
 /* all that the original's own sheet and its lines tell of a hero */
 sheet:m=>{const H=classic.H,P=play(),n=v=>Number(v||0),need=XeenHeroes.expNeeded(m.cls,m.level)-n(m.exp),gear=m.gear||[],named=g=>gearName(g),buffs=[['bless','Blessed'],['shield','Power Shield'],['holy','Holy Bonus'],['hero','Heroism']].filter(([k])=>buff(k)).map(([k,w])=>w+' +'+buff(k)),days=Math.floor((P.food|0)/Math.max(1,P.party.members.length)/3);
  return {name:m.name,who:'Level '+(m.level+(m.levelTemp|0))+' '+m.race+' '+m.cls+', '+(m.female?'female':'male'),ill:condList(m).length?condList(m):m.hp<1?['Unconscious']:[],gifts:buffs,
   main:[['Hit points',m.hp,m.maxHp],['Spell points',m.sp,m.maxSp],['Armour class',armourClass(m),armourClass(m,true)],['Level',m.level+(m.levelTemp|0),m.level],['Attacks a round',H.attacks(m)],['Age',heroAge(m),heroAge(m,true)],['Experience',n(m.exp)],['Next level',need>0?need:'Ready to train']],
   stats:XEEN.STATS.slice(0,7).map((s,i)=>[s,statNow(m,i),statNow(m,i,true)]),resist:[[11,'Fire'],[13,'Cold'],[12,'Electricity'],[14,'Poison'],[15,'Energy'],[16,'Magic']].map(([k,w])=>[w,resistNow(m,k)]),
   skills:H.skills(m).map(k=>k===0?'Thievery '+H.thievery(m):H.skillName(k)),worn:gear.filter(g=>g.worn).map(named),carried:gear.filter(g=>!g.worn).map(named),caster:H.caster(m),spells:knownSpells(m).slice().sort(),awards:H.awardLines(m).map(t=>XeenProgram.plain?XeenProgram.plain(t):t.replace(/\x0c(\d\d|d)|\x03.|[\x09\x0b]\d\d\d|[\x00-\x1f]/g,'').trim()).filter(Boolean),
   party:[['Gold',P.gold|0],['In the bank',n(P.bank)],['Gems',n(P.gems)],['Gems, bank',n(P.bankGems)],['Food',P.food|0],['Days of food',days]]};}};
/* what the computer's and the tablet's layout (wide.js) asks beyond that */
const clockText=()=>{const P=play(),t=P.minutes==null?480:P.minutes;return 'Day '+(P.day||1)+' · '+((Math.floor(t/60)+11)%12+1)+':'+String(t%60).padStart(2,'0')+(t<720?' am':' pm');};
const lately=()=>$('toast').style.display==='block'?newsFrom(0):'';
/* the page behind Info: the original's quick reference and its information window in one */
function overview(){const P=play(),n=v=>Number(v||0),S=(k,w)=>buff(k)?[[w,buff(k)===true?'':buff(k)]]:[],days=Math.floor((P.food|0)/Math.max(1,P.party.members.length)/3);
 return {title:mapName(hereMaze().id)||'Quick reference',when:clockText()+' · year '+(P.year||0),head:['','Class','Level','Life','Spells','Armour','Condition'],
  rows:P.party.members.map(m=>[m.name,m.cls,m.level+(m.levelTemp|0),Math.max(0,m.hp)+'/'+m.maxHp,m.maxSp?m.sp+'/'+m.maxSp:'',armourClass(m),condList(m).join(', ')||(m.hp<1?'Unconscious':'Good')]),
  lists:[['Party',[['Gold',P.gold|0],['Gems',n(P.gems)],['Food',P.food|0],['Days of food',days]]],['Spells at work',[...(P.light?[['Light','']]:[]),...S('fire','Fire'),...S('electricity','Electricity'),...S('cold','Cold'),...S('poison','Poison'),...S('levitate','Levitate'),...S('water','Walk on Water'),...S('bless','Blessed'),...S('shield','Power Shield'),...S('holy','Holy Bonus'),...S('hero','Heroism'),...(P.eye?[['Clairvoyance','']]:[]),...(P.wizardEye?[['Wizard Eye','']]:[])]]]};}
const WIDE=Object.assign({},PHONE,{info:null,badge:(q,n)=>MENU.seat(q,n),floating:()=>XeenSettings.get('panels','framed')==='floating',place:()=>{const m=side&&area&&hereMaze();return m?mapName(m.id)||'':'';},way:()=>FACING[facing()],when:()=>side?clockText():'',about:m=>m.race+' '+m.cls,last:()=>newsFrom(0),told:()=>told.length,newsFrom,fitNews,fresh:()=>!!lately(),
 menuWords:(w,n,put)=>{const h=$('msg').querySelector('h3');if($('msg').classList.contains('fight')&&w&&h.dataset.w!==w){h.dataset.w=w;fitNews(h,n,i=>{h.innerHTML=put(i);},$('msg'));}},
 buttons:()=>{return [shutAheadNow()?{id:'bash',word:'Bash',tip:'Break it open'}:{id:'attack',icon:'actions/attack',word:'Attack'},{id:'cast',icon:'actions/cast',word:'Cast'},{id:'use',icon:'touch/use',word:'Use',tip:'Open, read or take what is here'},{id:'rest',icon:'icons/rest',word:'Rest'},{id:'item',icon:'actions/item',word:'Items'},{id:'party',icon:'icons/party',word:'Heroes'},
  {id:'quests',icon:'icons/journal',word:'Quests'},{id:'map',icon:'icons/map',word:'Map',on:bigMap},{id:'wait',icon:'actions/wait',word:'Wait'},{id:'run',icon:'actions/move',word:'Run',on:!!game.run},{id:'info',icon:'actions/inspect',word:'Info',tip:keyTip('info','Quick reference')},{id:'settings',icon:'icons/settings',word:'Menu'}];},
 /* a fight: whose turn, the choices, and the enemy whose life shows on top */
 fight:()=>{if(!side||!world||!stands())return null;const menu=combat.menuOn,real=!menu&&fighting();if(!menu&&!real)return null;const f=menu?(combat.foes||[]).find(x=>x.hp>0):combat.target()&&{name:combat.target().userData.stats.name,sp:combat.target()},who=menu?play().party.members.find(m=>m.name===game.fightsNow):combat.who();
  const u=f&&f.sp.userData,foe=f?{name:u.stats.name,hp:u.hp===undefined?u.stats.hp:u.hp,max:Math.max(1,u.stats.hp)}:null,turn=who?who.name+' to act':combat.turnOn?'The monsters act':'';
  return {menu,who,foe,words:[lately(),turn],list:[{id:'attack',icon:'actions/attack',word:'Fight'},{id:'cast',icon:'actions/cast',word:'Cast'},...FIGHT_ACTS()]};}});
const xeenLayout=window.xeenLayout=XeenLayout.create({getArt,logo:()=>side&&side.key==='swords'?'#659':null,pal:()=>pal,facing,extras:g=>classic.extras(g),extrasSig:()=>classic.extrasSig(),faceOf:m=>classic.H.faceOf(m),say:t=>toast(t),ready:m=>combat.style()==='mm6'&&combat.isReady(m),pick:m=>combat.pick(m),resized:()=>resize(),
 shown:()=>$('load').style.display==='none'&&!!side,
 party:()=>{try{return side?play().party:null;}catch(e){return null;}},
 purse:()=>{if(!side)return {gold:0,gems:0,food:0};const P=play();return {gold:P.gold||0,gems:P.gems||0,food:P.food||0};},   /* nothing to count before the files are in */
 press:(k,on)=>{const c='T'+k;if(on){goDown(c);keys[c]=true;drop.delete(c);fresh.add(c);}else letGo(c);},   /* the quickest tap still counts as a step */
 act:a=>actOn(a),film:()=>!!(window.xeenOpening&&xeenOpening.player.on),phone:PHONE,wide:WIDE});
function actOn(a){if(classic.on()&&!game.busy&&!menuOpen()){if(a==='party'){sharePack();classicly(c=>c.hero.sheet(0));return;}if(/^hero\d$/.test(a)){const i=+a[4];if(i<play().party.members.length){sharePack();classicly(c=>c.hero.sheet(i));}return;}
  if(a==='quests'){classicly(c=>c.hero.notes(0));return;}if(a==='info'){classicly(c=>c.hero.info());return;}if(a==='settings'){classicPanel();return;}if(a==='dismiss'){dismissHero();return;}if(a==='quick'){classicly(c=>c.hero.quick());return;}}
 if(a==='wait'){if(combat.turnOn)combat.wait();else waitHere();return;}if(a==='use'){useHere();return;}if(a==='item'){useItem();return;}if(a==='spell'){combat.quick();return;}if(a==='face'){combat.faceKey();return;}if(a==='turns'){combat.toggleTurns();return;}if(a==='run'){game.run=!game.run;return;}
 if(a==='shoot'){combat.attack();return;}if(a==='block'){combat.block();return;}if(a==='flee'){combat.flee();return;}
 if(/^hero\d$/.test(a))a='party';if(a==='attack')combat.attack();else if(a==='cast'){if(combat.style()==='mm6'&&(combat.threat()||combat.turnOn))combat.cast();else if(game.busy)combat.attack();else castMenu();}
  else if(a==='rest')rest();else if(a==='map')toggleMap();else if(a==='panel'){if(!mapKnown()&&!classic.on())toast('No one in the party is a Cartographer.');else{const P=play();P.corner=!P.corner;if(!classic.on())P.wizardEye=0;else xeenLayout.draw(false);}   /* (game) 070d:0d50: asked for or not, whatever the party knows; Wizard Eye goes on meanwhile */}else if(a==='party')showParty();else if(a==='settings')MENU.open('how');
   else if(a==='info'){const S=[xeenLayout.wide,xeenLayout.phone].find(s=>s&&s.on());if(S&&!classic.on()){if(!game.busy&&!menuOpen())S.info();}else infoText();}
  else if(a==='dismiss')dismissWhom();else if(a==='quests')questList();else if(a==='bash')bashAhead();}
async function dismissWhom(){if(!side||game.busy||menuOpen())return;const L=play().party.members;game.busy=true;let i;try{i=await choose('Dismiss','Who goes to the tavern?',[...L.map(m=>m.name),'Back']);}finally{game.busy=false;}if(i<L.length)PHONE.dismiss(i);}
/* where the party stands after signing out of a tavern's book: map: x, y, facing ((game) 2e1c and 153c:0c3a; Swords 1454:0d0a) */
const INN_DOOR={clouds:{28:[18,4,3],30:[19,16,3],49:[11,12,3]},dark:{29:[17,24,3],31:[14,13,1],37:[9,4,2]},swords:{49:[9,2,3],53:[13,1,1],63:[13,1,2],92:[10,1,1]}};
/* ---------- Classic's own screens (classic.js and the screens-*.js files); used while Xeen's frame is on ---------- */
const NEXT_SONG=()=>musicHere();
/* the painted windows ask for a name or a sum: a phone and a tablet get the page's own box, which brings up their keyboard */
const boxUp=()=>$('msg').style.display==='block',typeIn=o=>askText(o.digits?'How many?':o.names?'Name':'Type here','',o.start||'',o.max||20);
const classic=window.xeenClassic=XeenClassic.create({art:getArt,artDark:n=>{for(const a of (side?side.art:[]))if(a.label!=='XEEN.CC'){const b=a.get(n);if(b)return b;}return getArt(n);},pal:()=>pal,rect:()=>xeenLayout.rect(),corner:()=>mapCorner(),
 framed:()=>SET.screen==='c'&&!!side&&$('load').style.display==='none',side:()=>side?side.key:'clouds',map:()=>{const c=hereMaze();return c?c.id:area?area.id:0;},play:()=>play(),
 facing,secret:()=>{const w=hasSkill(16)&&wallAhead();return !!w&&(w.t===5||w.t===8);},danger:()=>hasSkill(17)&&!!world&&!!world.mons&&[...world.mons.values()].some(sp=>{const u=sp.userData;return !u.dead&&sp.visible&&Math.max(Math.abs(u.gx-Math.floor(player.x/S)),Math.abs(u.gy-Math.floor(-player.z/S)))<=3;}),sound:n=>{snd.play(n);return snd.seconds(n);},fx:n=>adlib.play(n),passTime,lightUp,setMax,stat:(m,i,base)=>statNow(m,i,base),ac:(m,base)=>armourClass(m,base),age:heroAge,resist:resistNow,buff:k=>buff(k),
 thievery:m=>XeenDoors.thievery(m,gearAttr(m,'thievery')),attacks:m=>Math.floor(((m.level|0)+(m.levelTemp|0))/(ATTACK_DIVISOR[m.cls]||8))+1,
 guildMember,signIn:signInScreen,
 /* the tavern's book: everyone staying in this town, the party's own first in the order of their numbers */
 inn:{start:()=>{const id=hereMaze().id;rosterOf(play());for(const m of play().party.members){m.town=id;m.townSide=side.key==='swords'?m.townSide:side.key;}},here:()=>{const P=play(),id=hereMaze().id;return [...P.party.members,...rosterOf(P)].filter(m=>P.party.members.includes(m)||(m.town===id&&(side.key==='swords'||!m.townSide||m.townSide===side.key))||m.town==null).sort((a,b)=>a.slot-b.slot);},
  inParty:m=>play().party.members.includes(m),join:m=>{const P=play();P.roster.splice(P.roster.indexOf(m),1);P.party.members.push(m);refreshHeroes();},leave:m=>{const P=play(),i=P.party.members.indexOf(m);if(i>=0)P.roster.push(P.party.members.splice(i,1)[0]);},
  drop:m=>{const P=play();for(const L of [P.party.members,P.roster]){const i=L.indexOf(m);if(i>=0)L.splice(i,1);}},free:()=>{const P=play(),used=new Set([...P.party.members,...rosterOf(P)].map(m=>m.slot));return Array.from({length:24},(_,i)=>i).filter(i=>!used.has(i));},
  add:m=>{const P=play();m.town=hereMaze().id;m.townSide=side.key==='dark'?'dark':'clouds';m.born=(P.year||610)-18;m.bornDay=P.day||1;setMax(m);m.hp=m.maxHp;m.sp=m.maxSp;rosterOf(P).push(m);},end:()=>{const a=hereMaze().id,o=INN_DOOR[side.key]||{};passTime(1440);if(o[a])goToMaze(a,...o[a]);saveGame();try{combat.reset();}catch(e){}if(window.xeenLayout)xeenLayout.draw(true);}},inFight:()=>!!(classic.fight&&classic.fight.on),rawName:goodsWords,baseName:g=>{const I=itemList(),L=I&&I[g.cat];return ((L&&L[(g.cat==='other'?g.mat:g.id)-1])||'item').replace(/^long sword $/,'long sword');},
 gearChanged:()=>{refreshHeroes();if(window.xeenLayout)xeenLayout.draw(true);saveGame();},useThing:(m,g)=>useThing(m,g),
 stock:()=>{const P=play(),k=side.key==='clouds'?'clouds':'dark';if(!P.smiths||!P.smiths[k])P.smiths={clouds:[0,1,2,3].map(i=>XeenGoods.stock('clouds',i,smithRnd)),dark:[0,1,2,3].map(i=>XeenGoods.stock('dark',i,smithRnd))};
  return P.smiths[k][XeenGoods.smithOf(side.key,hereMaze().id)];}   /* Swords' towns are not in the list, so all of them sell the first smith's goods, as the program does (2a10:194e) */,
 element:k=>({fire:'Fire',electricity:'Electricity',cold:'Cold',poison:'Acid/Poison',energy:'Energy',magic:'Magic'})[k]||k,attribute:k=>({armour_class:'Armor Class',hit_points:'Hit Points',spell_points:'Spell Points'})[k]||k.slice(0,1).toUpperCase()+k.slice(1),guard:mt=>XeenGoods.GUARD[mt.id]|0,
 firstReady:m=>{const L=schoolList(m);return m.ready!=null&&m.ready!==255?L[m.ready]:null;},maxSpells:m=>!!SCHOOL_OF[m.cls]&&(m.spells?m.spells.size>0:!!(m.book||[]).some(Boolean))||m.maxSp>0,spellsOf:m=>knownSpells(m).slice().sort().map(n=>({name:n,id:(rulesSpell(n)||{}).id,sp:spCost(n,m),gems:gemCost(n)})),
 guildSpells:(m,all)=>{knownSpells(m);const o=schoolList(m);return (guildOffer(m)||[]).filter(n=>o.includes(n)&&(all||!m.spells.has(n))).map(n=>({name:n,id:(rulesSpell(n)||{}).id,price:guildPrice(n,m)}));},learn:(m,n)=>{knownSpells(m);m.spells.add(n);},
 cannotPay:(m,n)=>m.sp<spCost(n,m)?'Spell Points':(play().gems||0)<gemCost(n)?'Gems':'',
 itemOff,questCount:v=>has(0x15,v)?Math.max(1,((play().qcount||{})[v]|0)):0,specialName:v=>specialName(v)||'',questFlag:n=>{flagsMigrated(play());const m=play().marks.get(0x68);return !!(m&&m.has(n));},noteFlag:n=>{const m=play().marks.get(0x67);return !!(m&&m.has(n));},
 changed:()=>{if(window.xeenLayout)xeenLayout.draw(true);saveGame();},
 answers:headAnswers,boxUp:boxUp,typeIn:typeIn,spoken:()=>speech.speaking(),hushSpeech:()=>speech.stop(),repaint:()=>{if(window.xeenLayout)xeenLayout.draw(true);},gameName:()=>side.key==='swords'?'Swords':sides.clouds&&sides.dark?'World':side.key==='dark'?'Darkside':'Clouds',
 options:()=>({effects:snd.on,music:SET.music!=='c',text:!SET.quiet,speech:speechOn}),setOption:k=>{if(k==='effects')setSound(!snd.on);else if(k==='speech')setSpeech(!speechOn);else if(k==='music'){SET.music=SET.music==='c'?'r':'c';saveSet();musicHere();}else{SET.quiet=!SET.quiet;saveSet();}},
 save:()=>saveSlotNow(),saveName:()=>slotName(),slots:()=>slotList()});
const ccCache=new Map(),archive=n=>{if(!files[n])return null;const c=ccCache.get(n);if(c&&c[0]===files[n])return c[1];let r=null;try{r=XEEN.readCC(files[n],n);}catch(e){}ccCache.set(n,[files[n],r]);return r;};
const opening=window.xeenOpening=XeenOpening.create({rabblings:()=>MENU.open('how'),boxUp,typeIn,classic:()=>filmsOn(),archive,words:()=>programs.film||XeenProgram.read(null),text:()=>classic.program,word:(a,b)=>classic.H.word(a,b),rect:()=>xeenLayout.rect(),effects:()=>snd.on,songs:()=>musicWanted(),snd,music,fx:n=>adlib.play(n),
 swords:()=>side.key==='swords',titleSong:()=>{const c=archive(side.key==='swords'?'SWRD.CC':'DARK.CC'),b=c&&c.get('newbrigh.m');if(b&&musicWanted())music.play('title',b);},world:()=>!!(sides.clouds&&sides.dark),places:()=>slotList(),loads:()=>saves.loads(advOf(side.key),{also:theirList(advOf(side.key))}),voices:()=>{const s=sides.clouds;return s?s.monsters.map(m=>m&&m.voc):[];}});
const smithRnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
/* a thing's name the way the game writes it: small letters, the slayer or power after it, and only its bare name while it is cursed or broken */
function goodsName(g,plain){const t=goodsWords(g,plain);return t.slice(0,1).toUpperCase()+t.slice(1);}
function goodsWords(g,plain){const I=itemList(),M=matNames();if(g.cat==='other'){const k=((I&&I.other[g.mat-1])||'thing').trim(),p=rulesOn()&&XeenRules.data.items.item_powers.find(x=>x.id===g.id);return plain||!p?k:k+' of '+p.name;}
 const base=((I&&I[g.cat]&&I[g.cat][g.id-1])||'item').trim();if(plain)return base;const sl=rulesOn()&&XeenRules.slayer(g);return ((M&&g.mat&&M[g.mat])||'')+base+(sl?' '+sl.name:'')+(!g.v&&g.bonus?' +'+g.bonus:'');}
/* one of Classic's screens, with the world waiting behind it */
async function classicly(f){if(game.busy)return;game.busy=true;try{return await f(classic);}finally{game.busy=false;if(window.xeenLayout)xeenLayout.draw(true);}}
/* what lay in the shared pack goes to the heroes' own, as far as they have room (nine of each kind) */
function sharePack(){const P=play(),ms=(P.party||{members:[]}).members;for(const it of [...(P.pack||[])]){if(!it.g)continue;const m=ms.find(x=>(x.gear||[]).filter(g=>g.cat===it.g.cat).length<9);if(!m)continue;m.gear=m.gear||[];m.gear.push(Object.assign(it.g,{worn:0}));P.pack.splice(P.pack.indexOf(it),1);}}
async function classicPanel(){await panelSays(await classicly(c=>c.hero.panel()));}
async function panelSays(r){if(r==='saveas'||r==='load')await classicSlots(r==='load');else if(r==='quit'){saveGame();if(filmsOn())titleScreen();else location.reload();}else if(r==='wizard')wizardHelp();else if(r==='rabblings')MENU.open('how');}
/* the wizard's help: out to the first town, for all the party's gems */
function wizardHelp(){const P=play();P.gems=0;if(side.key==='clouds')goToMaze(28,18,4,1);else if(side.key==='dark')goToMaze(29,25,21,2);else goToMaze(49,7,0,0);saveGame();}
async function classicSlots(load){const r=await classicly(async c=>{c.screen.start();try{return await opening.start.gameMenu(c.screen,load?'load':'save',load?saves.loads(advOf(side.key),{auto:false,also:theirList(advOf(side.key))}):slotList(),0);}finally{c.screen.stop();}});if(!r)return;if(load)await loadKept(r.slot);else{saveToSlot(r.i,r.name);}}
/* the frame's Dismiss: whom? */
async function dismissHero(){const P=play();await classicly(async c=>{c.screen.start();const i=await c.hero.pick(c.H.word('Dismiss whom',XeenOurs.whoLeaves));if(i>=0){if(P.party.members.length<2)await c.town.note(c.H.word('dismiss your last character',XeenOurs.lastHero));else rosterOf(P).push(P.party.members.splice(i,1)[0]);}c.screen.stop();});saveGame();}
async function signInScreen(){await tavernParty(play());}
/* ---------- scripts that change the map: walls (19), objects (11); remembered in the save ---------- */
const {DIR_STEP}=XeenEdits;
function applyEdit(e){const sd=sides[e.side];if(sd)XeenEdits.apply(sd.mazes,e);}   /* edits.js */
function addEdit(e){const P=play();if(!P.edits)P.edits=[];P.edits=P.edits.filter(x=>!XeenEdits.same(x,e));P.edits.push(e);applyEdit(e);if(world)world.dirty=true;}
function rebuildKeep(){const st={x:player.x,z:player.z,y:player.y,yaw:player.yaw,pitch:player.pitch};const pos=new Map();if(world&&world.mons)for(const [k,sp] of world.mons)pos.set(k,[sp.userData.gx,sp.userData.gy]);
 buildWorld();Object.assign(player,st);if(world.mons)for(const [k,sp] of world.mons){const q=pos.get(k);if(q&&(q[0]!==sp.userData.gx||q[1]!==sp.userData.gy))moveMonster(sp,q[0],q[1]);}
 game.lastSq=Math.floor(player.x/S)+','+Math.floor(-player.z/S);game.lastKey=game.lastSq+':'+facing();}
/* W: a turn goes by where the party stands: time, the monsters, and the square's own script */
function waitHere(){if(game.busy||player.fly||!world)return;passTime(area.outdoors?10:1);if(classicFights()){monAt=side.key+':'+curIdx+':'+Math.floor(player.x/S)+','+Math.floor(-player.z/S);fights.moment().then(()=>{if(!game.busy&&world){game.lastKey='';checkEvents(true);}});return;}monAt='';game.lastKey='';checkEvents(true);}
/* I: the time, day and year, and what is active (the original's Game Information) */
function infoText(){if(classic.on()&&!game.busy&&!menuOpen()){classicly(c=>c.hero.info());return;}const P=play(),m=P.minutes==null?480:P.minutes,h=Math.floor(m/60),B=P.buffs||{};
 const on=[P.light&&'Light',B.levitate&&'Levitate',B.water&&'Walk on Water',B.bless&&'Bless',B.hero&&'Heroism',B.holy&&'Holy Bonus',B.shield&&'Power Shield'].filter(Boolean);
 toast((h%12||12)+':'+String(m%60).padStart(2,'0')+(h<12?'a':'p')+' · day '+(P.day||1)+' · year '+(P.year||0)+' · '+P.gold+' gold · '+P.gems+' gems · '+(P.food||0)+' food'+(on.length?' · '+on.join(', '):''));}
const thingAt=()=>{const c=cellAt(Math.floor(player.x/S),Math.floor(-player.z/S));return !!c&&!!c.maze.mob&&c.maze.mob.objects.some(o=>o.x===c.lx&&o.y===c.ly);};
const thingOn=sq=>{const mz=sq.maze.maze||sq.maze,o=mz.mob&&mz.mob.objects.find(o=>o.x===sq.x&&o.y===sq.y);return o?mz.mob.objectSprites[o.i]:0;};
/* a chest (by its picture) on the square: locked until someone has picked it, and sometimes trapped (rules in doors.js, read from the program at 1b98:254e) */
function chestHere(sq){const mz=sq.maze.maze||sq.maze,mob=mz.mob;if(!mob)return null;const o=mob.objects.find(o=>o.x===sq.x&&o.y===sq.y),id=o&&mob.objectSprites[o.i];return o&&(XeenDoors.CHESTS[side.key]||[]).includes(id)?{key:side.key+':'+sq.maze.id+':'+o.x+','+o.y,L:mainMaze({maze:mz}).locks||{}}:null;}
async function openChest(c,sq,m){const P=play();P.picked=P.picked||new Set();if(P.picked.has(c.key)||!m)return true;
 const r=XeenDoors.picks(XeenDoors.thievery(m,gearAttr(m,'thievery')),c.L.chest|0,rollTo);if(r.trap&&c.L.trap){harm([m],c.L.trap,Math.floor(Math.random()*7));await splash();if(!classic.on())toast('A trap! '+m.name+' is hurt.');}
 if(window.xeenLayout)xeenLayout.draw(true);const tell=async(a,b)=>{const t=classic.H.word(a,b).replace('%s',m.name);if(classic.on())await classicNote(t);else toast(t.replace(/[\x00-\x1f]\d*/g,' ').replace(/Press any key\./,'').trim());};
 if(!r.open){adlib.play(adlib.N.no);await tell('unable to pick the',XeenOurs.lockHolds);return false;}
 P.picked.add(c.key);{const k=side.key==='clouds'?{16:62,73:119}:{15:57,73:119},id=thingOn(sq);if(k[id])game.chest={id,from:null,gen:game.gen,e:{side:side.key,maze:sq.maze.id,kind:'look',x:sq.x,y:sq.y,val:k[id]}};}   /* it glitters until the script is over, then stands open (chestEmpty) */
 const e=XeenDoors.pickExp(c.L.chest|0,(m.level|0)+(m.levelTemp|0));m.exp=(m.exp||0)+e;adlib.play(adlib.N.door);await tell('picks the lock',XeenOurs.lockGives);return true;}
/* resting as the original does (rest.js) */
const resting=XeenRest.create({word:(a,b)=>classic.H.word(a,b),note:t=>classicNote(t),ask:t=>classicAsk(t),party:()=>play().party.members,play,stat:statNow,rnd:smithRnd,outdoors:()=>!!area.outdoors,pass:passTime,dream:()=>filmsOn()&&side.key!=='swords'?opening.dream():null,wake:m=>{setMax(m);XeenHealth.heal(m,m.maxHp);m.sp=m.maxSp;},begin:()=>{},end:()=>{play().rests=(play().rests|0)+1;},
 danger:()=>{const c=cellAt(Math.floor(player.x/S),Math.floor(-player.z/S)),m=hereMaze();return !!(c&&c.sq.flags&0x40)||!!(m&&m.flags&0x4000);},draw:()=>{if(window.xeenLayout)xeenLayout.draw(true);},beat:()=>new Promise(r=>XeenClock.later(r,110)),
 moment:async()=>{const g=game.gen,n=game.fought|0;game.busy=false;try{await fights.moment();}finally{game.busy=true;}return g!==game.gen||(game.fought|0)!==n;}});
const classicNote=async t=>{classic.screen.start();try{await classic.town.note(t);}finally{classic.screen.stop();}};
const classicAsk=async t=>{classic.screen.start();try{return await classic.town.ask(t);}finally{classic.screen.stop();}};
/* what lies there: gold, gems and food (some of them a throw of the dice), things made on the spot, and gifts of every other kind */
async function treasure(p,by){const P=play(),L={gold:0,gems:0,items:[]},got=[];let food=0;for(let i=0,n=0;n<3&&i<p.length;n++){const k=p[i];if(!k){i+=2;continue;}const w=width(k);let v=0;for(let j=w;j>=1;j--)v=v*256+(p[i+j]||0);i+=1+w;const any=()=>smithRnd(1,Math.max(1,v));
  if(k===0x64)L.gold+=any();else if(k===0x65)L.gems+=any();else if(k===0x6a)food+=any();else if(k===0x22)L.gold+=v;else if(k===0x23)L.gems+=v;else if(k===0x42){const g=madeThing(v);if(g)L.items.push(g);}else{const t=give(k,v);if(t)got.push(t);}}
 P.food=(P.food||0)+food;if(lootOn()){const Q=loot();Q.gold+=L.gold;Q.gems+=L.gems;Q.items.push(...L.items);if(by)Q.by=scriptHeroesAll().indexOf(by);}
 else{P.gold+=L.gold;P.gems=(P.gems||0)+L.gems;P.pack=P.pack||[];for(const g of L.items){const it={name:gearName(g),g};P.pack.push(it);got.push('You find: '+it.name);}if(food)got.unshift('+'+food+' food');if(L.gems)got.unshift('+'+L.gems+' gems');if(L.gold)got.unshift('+'+L.gold+' gold');toast(got.join(', ')||'You find treasure.');}
 if(window.xeenLayout)xeenLayout.draw(true);return true;}
/* a shut door, grate or thin wall ahead: pick its lock, or bash it in (rules in doors.js). Opened ones stay open, and are kept with the save */
const wallAhead=()=>{if(!world||!area||area.outdoors)return null;const f=facing(),x=Math.floor(player.x/S),y=Math.floor(-player.z/S),c=cellAt(x,y);if(!c)return null;
 const [dx,dy]=DIR_STEP[f],n=cellAt(x+dx,y+dy),K=['north','east','south','west'],t=c.sq[K[f]]||(n?n.sq[K[(f+2)&3]]:0);return {t,beyond:n?n.sq.raw:null,shut:XeenDoors.SHUT[t]||null,maze:c.maze,lx:c.lx,ly:c.ly,dir:f};};
/* (game) 070d:0004: a grate or door once opened can be shut and opened again with the space bar, and needs no lock picked then */
const doorKeys=w=>{const [dx,dy]=DIR_STEP[w.dir];return [w.lx+','+w.ly,(w.lx+dx)+','+(w.ly+dy)].map(q=>side.key+':'+w.maze.id+':'+q);};
const wasOpened=w=>{const O=play().opened;return !!O&&O.has(doorKeys(w)[0]);};
function doorAgain(w){if(!w||!classic.on())return false;if(w.t===1&&wasOpened(w)){openWall(w,13);return true;}if(w.t===6&&!(side.key!=='clouds'&&(hereMaze()||{}).wallKind===2)){openWall(w,9);return true;}if((w.t===9||w.t===13)&&wasOpened(w)){openWall(w,w.t===9?6:1);return true;}return false;}
function openWall(w,val){adlib.play(adlib.N.door);if(val===1||val===6){const P=play();P.opened=P.opened||new Set();for(const k of doorKeys(w))P.opened.add(k);}addEdit({side:side.key,maze:w.maze.id,kind:'wall',x:w.lx,y:w.ly,dir:w.dir,val});if(world){world.dirty=false;rebuildKeep();}saveGame();}
const rollTo=n=>1+Math.floor(Math.random()*n);
async function pickLock(){const w=wallAhead();if(!w||!w.shut||!w.shut.picked||game.busy)return false;const ms=scriptHeroesAll().filter(canAct);if(!ms.length)return true;const L=mainMaze(w).locks||{};game.busy=true;
 try{const all=scriptHeroesAll(),pick=classic.on()&&classic.talk?await classic.talk.who(classic.H.word(w.t===9?'Open Grate':'Open Door',w.t===9?'Open Grate':'Open Door'),XS.WHO_ACTIONS[13])-1:ms.length>1?all.indexOf(ms[await choose('Open '+w.shut.name,'Who will try?',[...ms.map(m=>m.name),'Nobody'])]):all.indexOf(ms[0]);if(pick<0)return true;const m=all[pick],p=XeenDoors.picks(XeenDoors.thievery(m,rulesOn()?gearAttr(m,'thievery'):0),L.pick|0,rollTo);
  if(p.trap&&L.trap){harm([m],L.trap,Math.floor(Math.random()*7));await splash();toast('A trap! '+m.name+' is hurt.');}
  /* (game) 070d:007d: the try goes on though the trap felled him */
  if(p.open){const e=XeenDoors.pickExp(L.pick|0,m.level);m.exp=(m.exp||0)+e;toast(m.name+' opens the '+w.shut.name+'.'+(e?' +'+e+' experience.':''));openWall(w,w.shut.picked);}
  else toast(m.name+' can\'t open the '+w.shut.name+'.');if(window.xeenLayout)xeenLayout.draw(true);}
 finally{game.busy=false;}
 if(!anyUp(scriptHeroesAll())){game.busy=true;await partyFalls(game.gen);}return true;}
/* the first two heroes on their feet put their might together; each is hurt a little every time */
async function bashAhead(){const w=wallAhead();if(game.busy||!w)return;if(!XeenDoors.stops(w.t,mainMaze(w))){if(classic.on()){goDown('Tfwd');keys.Tfwd=true;drop.delete('Tfwd');fresh.add('Tfwd');letGo('Tfwd');}else toast('There is nothing here to bash.');return;}   /* (game) 070d:0d86: with nothing in the way the party walks on */
 const name=(w.shut||{name:'wall'}).name,two=scriptHeroesAll().filter(canAct).slice(0,2),L=mainMaze(w).locks||{};
 const might=two.reduce((t,m)=>t+statNow(m,0),0);for(const m of two)hurtHero(m,2);if(classic.on())adlib.play(31);else snd.play('pow2');if(window.xeenLayout)xeenLayout.draw(true);
 if(XeenDoors.breaks(w.t,mainMaze(w),w.beyond)&&XeenDoors.bashes(might,XeenDoors.strength(w.t,L),rollTo)){toast('The '+name+' gives way!');openWall(w,XeenDoors.SMASHED);}else toast('The '+name+' holds.');
 if(!anyUp(scriptHeroesAll())){game.busy=true;await partyFalls(game.gen);}}
/* walking freely (and on phones): walking into something shut asks what to do about it */
let shutAsk=0;async function shutAhead(){const w=wallAhead(),n=XeenClock.now();if(!w||!w.shut||game.busy||n-shutAsk<1500)return;shutAsk=n;const opts=[...(w.shut.picked?['Pick the lock']:[]),'Bash it','Leave it'];
 game.busy=true;let r;try{r=await choose(w.shut.picked?'A locked '+w.shut.name:'A thin wall','',opts);}finally{game.busy=false;}shutAsk=XeenClock.now();if(opts[r]==='Pick the lock')await pickLock();else if(opts[r]==='Bash it')await bashAhead();}
/* everyone is down. Classic (the fight menu): the game is over, as in the original, and goes on from the last save. Otherwise (ours) a gentler
   way: wake up at the start with half the gold */
/* (game) looked at after every step and every script: sickness and hunger can finish a party without a fight */
async function allFallen(){const P=side&&play();if(!P||!P.party||!P.party.members.length||game.busy||anyUp(P.party.members))return false;game.busy=true;await partyFalls(game.gen);return true;}
async function partyFalls(gen){const P=play();
 if(filmsOn()){await opening.film(side.key==='swords'?'swordsLost':side.key==='dark'?'lostDark':'lostClouds');game.busy=false;if(gen!==game.gen)return;if(SET.fight==='c'&&SET.move==='c'){await titleScreen();return;}}
 if(SET.fight==='c'&&SET.move==='c'){const a=advOf(side.key),d=readSave(a);let r;do{r=await whileAsking(()=>choose('The party has fallen','Your adventure ends here.',[...(d&&d.plays?['Load the saved game']:[]),'Start a new game'],true));if(gen!==game.gen){game.busy=false;return;}}while(!(d&&d.plays&&r===0)&&!await wayClear(a));
  await freshGame();game.busy=false;if(d&&d.plays&&r===0)await loadSave(d,a);else{startParty(true);await whereToBegin();}return;}
await choose('The party has fallen','Your party wakes up later where the journey began, with half its gold gone.',['Carry on']);if(gen!==game.gen){game.busy=false;return;}
 P.gold=Math.floor(P.gold/2);P.party.members.forEach(m=>{m.hp=Math.max(1,Math.floor(m.maxHp/2));for(const k of ['paralysed','unconscious','dead','stone','eradicated'])if(m.cond)delete m.cond[k];});P.started=false;game.busy=false;startParty();try{combat.reset();}catch(e){}monTick=XeenClock.now()+3000;}
function stopEvents(){game.gen++;try{combat.reset();}catch(e){}if(game.closeMsg)game.closeMsg(1);game.lastSq='';game.lastKey='';}
/* ---------- map scripts: who a line speaks to, what it tests and sets (the game's rules; tables in script-data.js) ----------
   Read whole against the CD's program on 24 December 2026, command by command and value by value: 210b:0004 (the commands), 1b98:05ee (tests), 0fcc (give and take),
   2905 (set), 254e (finds) and 2d0d (harm); Swords' own (1fac:0009, 1a90:05f3, 0fa5, 28b5, 24ff, 2cbe) are the same for the commands its scripts use, but for its endings
   and two things: the item numbers, and command 24 (no rule about the line after a spoken one). Its commands 47 and 60 differ too, and no script of it has them. What was wrong was written again from there.
   Left out, because no script uses them: sex, race and class as gifts (3, 4, 5), "how much?" for a price of nothing, and the random part of a thing both taken and given */
const XS=XeenScript;
/* what the two stone heads know about the square a script belongs to: two bytes for each (0 no, 1 yes, 2 nothing) in the map's .hed file, or what command 36 put there */
function headAnswers(){const sq=game.topSq;if(!game.busy||!play().eye||!sq)return {};let h=game.heads;if(!h){const b=side.cc.get(XEEN.textName(sq.maze.id).replace('.txt','.hed')),i=(sq.y*32+sq.x)*2;h=b&&sq.x>=0&&sq.x<32&&sq.y>=0&&i+1<b.length?[b[i],b[i+1]]:null;}return h?{left:h[0],right:h[1]}:{};}
const scriptHeroesAll=()=>((play().party||{}).members||[]);
function scriptHeroes(){const ms=scriptHeroesAll();const w=game.who|0;if(w>=1&&w<=ms.length)return [ms[w-1]];if(w===8)return ms.filter((m,i)=>i!==(game.target|0)-1);return ms;}
/* one of the heroes a line means, by himself */
function forHero(m,f){const w=game.who,e=game.each;game.each=!w||w===8;game.who=scriptHeroesAll().indexOf(m)+1;try{return f();}finally{game.who=w;game.each=e;}}
function readModeVal(p,i){const mode=p[i],w=XS.valueWidth(mode);let v=0;for(let j=w;j>=1;j--)v=v*256+(p[i+j]||0);return [mode,v,i+1+w];}
/* "Who will search?": pick a hero (0: nobody, the script stops); with one hero there is nothing to ask */
async function whoWill(title,text){const ms=scriptHeroesAll();if(ms.length<=1)return ms.length;
 const r=await choose(title,text,[...ms.map(m=>m.name),'Nobody']);return r<ms.length?r+1:0;}
/* does a hero carry item number n? (weapons 1-34, armour 35-48, accessories 49-59, other things 60-81 by power; 82 on: quest items) */
function carries(m,n){const o=itemOff();if(n>=82+o)return has(0x15,n);const P=play(),all=[...(m.gear||[]),...(P.pack||[]).map(i=>i.g).filter(Boolean)];
 return has(0x15,n)||all.some(g=>n<35+o?g.cat==='weapons'&&g.id===n:n<49+o?g.cat==='armour'&&g.id===n-35-o:n<60+o?g.cat==='jewellery'&&g.id===n-49-o:g.cat==='other'&&g.mat===n-60-o);}
/* the value a script tests (the game's numbering); null when the engine keeps no such thing */
function scriptValue(mode,val,m){const P=play(),st=i=>((m.stats[i]||{}).value)|0,NO=4294967295;   /* the game's 'not there': all bits set (0 for skills, awards, spells) */
 switch(mode){
  case 3:return m.female?1:0;case 4:return XEEN.RACES.indexOf(m.race);case 5:return XEEN.CLASSES.indexOf(m.cls);
  case 8:return m.hp|0;case 9:return m.sp|0;case 10:return armourClass(m);case 11:return m.levelTemp|0;case 12:return heroAge(m);
  case 13:return m.skills&&m.skills[val]?val:0;case 15:return has(0x0f,val)||(m.awards||[]).includes(val)?val:0;case 17:return buff('poison');
  case 16:return m.exp|0;
  case 18:{if(val===16)return 16;   /* "healthy" is always answered with yes (06d4) */const c=XS.ENGINE_CONDITION[val];return (c&&m.cond&&m.cond[c])||(val===12&&m.hp<=0)?val:NO;}
  case 19:{const sp=XeenRules.spell&&XeenRules.spell(val);return sp&&knownSpells(m).includes(sp.name)?val:0;}
  case 20:return has(0x14,val)?val:NO;case 21:return carries(m,val)?val:NO;
  case 25:return P.minutes==null?480:P.minutes;case 34:return P.gold|0;case 35:return P.gems|0;
  case 37:case 38:case 39:case 40:case 41:case 42:case 43:return ((m.tmp||{})[mode-37])|0;
  case 45:case 46:case 47:case 48:case 49:case 50:case 51:return st(mode-45);
  case 52:case 53:case 54:case 55:case 56:case 57:case 58:case 59:case 60:case 61:case 62:case 63:return ((m.res||{})[mode])|0;case 71:return buff('fire');case 72:return buff('electricity');case 73:return buff('cold');
  case 64:return m.level|0;case 65:return P.food|0;case 69:return buff('levitate')?1:0;case 70:return P.light?1:0;
  case 76:return P.day|0;case 77:return m.acTemp|0;case 78:return m.hp<=m.maxHp?1:0;case 79:return P.wizardEye?1:0;case 81:return m.sp<=m.maxSp?1:0;
  case 84:return facing();case 85:return P.year|0;case 86:case 87:case 88:case 89:case 90:case 91:case 92:return statNow(m,mode-86);
  case 93:return (P.day|0)%10;case 94:return buff('water')?1:0;
  case 99:return scriptHeroesAll().some(x=>x.skills&&x.skills[val])?val:NO;
  case 102:return m.skills&&m.skills[0]?(m.level|0)*2+(m.cls==='Ninja'?15:m.cls==='Robber'?30:0)+gearAttr(m,'thievery'):0;   /* thievery (the game's, less its race part): only with the skill */
  case 103:return has(0x67,val)?val:NO;case 104:return has(0x68,val)?val:NO;case 105:return ((P.qcount||{})[82+26+itemOff()]|0)||(has(0x15,82+26+itemOff())?1:0);case 107:return (m.flags||[]).includes(val)?val:NO;
  default:return 0;}}
function scriptTest(mode,val,cmp,m){let v=scriptValue(mode,val,m);if(v<0)v+=4294967296;   /* the program compares without a sign: hit points below nothing are more than any number */
 return cmp===0?v>=val:cmp===1?v===val:v<=val;}
/* set one of those values (1b98:2905) */
function setScriptValue(mode,v,m){const P=play();
 if(mode===18)condition(m,v);else if(mode===25)P.minutes=v;else if(mode===79)P.wizardEye=1;   /* 79 switches the eye on whatever the number */
 else if(mode===83)game.harmKind=v;else if(mode===84){player.yaw=-(v&3)*Math.PI/2;game.lastKey=game.lastSq+':'+facing();}else if(mode===94)(P.buffs=P.buffs||{}).water=v?1:0;
 else if(mode===74){for(const n of SPELL_VALUES)numberAt(n)[1](v);P.buffs.water=v?1:0;P.wizardEye=v?1:0;darken();}
 else{const n=numberAt(mode,m);if(n)n[1](v);if(mode===70)darken();}}
/* a line changed by AlterEvent: kept with the used-up squares, as "square#dir#line=op" */
function altKey(sq,l){return side.key+':'+sq.maze.id+':'+sq.x+','+sq.y+'#'+l.dir+'#'+l.line;}
function altOp(sq,l){if(!game.altCache||game.altCache.n!==game.done.size){const m=new Map();for(const d of game.done){const i=d.lastIndexOf('=');if(d.includes('#')&&i>0)m.set(d.slice(0,i),+d.slice(i+1));}game.altCache={n:game.done.size,m};}
 const v=game.altCache.m.get(altKey(sq,l));return v===undefined?l.op:v;}
/* (210b:1a19) on Clouds and Darkside the line after a spoken one goes with it: the person who said it does not come back without a voice */
function alterLine(sq,line,op){const f=facing(),put=l=>{const k=altKey(sq,l);for(const d of [...game.done])if(d.startsWith(k+'='))game.done.delete(d);game.done.add(k+'='+op);};
 sq.lines.forEach((l,i)=>{if(l.line!==line||(l.dir!==4&&l.dir!==f))return;const next=side.key!=='swords'&&altOp(sq,l)===60&&sq.lines[i+1];if(next)put(next);put(l);game.altCache=null;});}
/* a fall: to the map below (or the one a script names), hurting everyone */
async function fallTo(maze,x,y,dmg,dir,sideKey){const P=play();
 if(sideKey&&sideKey!==side.key&&sides[sideKey]){stopEvents();pickSide(sideKey);}
 if(!goToMaze(maze,x,y,dir>=0?dir:facing(),true))tell('The fall leads somewhere not in these files.');
 harm(P.party?P.party.members:[],dmg,0);await splash();
 toast('The party falls!'+(dmg?' Everyone takes '+dmg+' damage.':''));saveGame();
 if(P.party&&!anyUp(P.party.members))await partyFalls(game.gen);}
/* what the ground does to a party that steps on it (the game's): lava burns, open sky and (without Levitate) cloud drop you */
async function stepSurface(){if(player.fly||!world)return false;const x=Math.floor(player.x/S),y=Math.floor(-player.z/S),c=cellAt(x,y);if(!c)return false;
 const t=XEEN.SURFACES[c.maze.surfaceTypes[area.outdoors?c.sq.surface:(c.sq.flags&7)]];const P=play();if(!P.party)return false;
 if(t==='lava'){harm(P.party.members,100,2);await splash();toast('The lava burns!');if(!anyUp(P.party.members)){game.busy=true;try{await partyFalls(game.gen);}finally{game.busy=false;}}return false;}
 if(t==='sky'||(t==='cloud'&&!buff('levitate'))){if(side.key==='dark'&&has(0x14,118))return false;   /* Darkside: a quest makes its sky safe */
  const f=XS.fallTarget(side.key,c.maze.id,c.lx,c.ly);game.busy=true;try{await fallTo(f[0],f[1],f[2],100,f[3],f[4]);}finally{game.busy=false;}return true;}
 return false;}
/* the endings: the party is put down and the win kept, as the game does it (210b:23ed to 210b:25b9); then the film with the score, and the title.
   notePos: the script is still running, but the save is to stand where the party was put down */
async function gameEnding(which,gen){const P=play();P.won=P.won||{};P.won[which]=true;const score=XeenHeroes.score(scriptHeroesAll(),Math.floor((P.playedMs||0)/1000));P.score=score;
 if(which==='clouds'){if(!P.marks.has(0x14))P.marks.set(0x14,new Set());P.marks.get(0x14).add(75);if(side.key==='clouds')goToMaze(28,18,4,0);}
 else if(which==='dark'){give(0x15,82+53);if(side.key==='dark')goToMaze(29,25,21,0);}
 notePos(true);saveSlotNow();const k={clouds:'cloudsEnd',dark:'darkEnd',world:'worldEnd',swords:'swordsEnd'}[which];let shown=false;
 if(k&&SET.films!=='r'&&opening.has(k)){const b=game.busy;game.busy=true;try{await opening.film(k,{score});shown=true;}finally{game.busy=b;}}
 if(!shown)await choose('Victory!','You have won '+{clouds:'Clouds of Xeen',dark:'Darkside of Xeen',world:'World of Xeen',swords:'Swords of Xeen'}[which]+'! Your score is '+score+'.'+(k&&SET.films!=='r'?' (The ending film needs INTRO.CC and the game files.)':''),['Carry on']);
 if(gen!==game.gen)return;if(filmsOn()&&shown){XeenClock.later(titleScreen,0);return;}musicHere();}
function mirrorList(){const k=side.key==='dark'?'darkmirr.txt':'xeenmirr.txt';if(!game.mirrors)game.mirrors={};if(game.mirrors[k])return game.mirrors[k];
 let b=null;for(const sd of Object.values(sides)){b=(sd.cc&&sd.cc.get(k))||(sd.cur&&sd.cur.get(k));if(b)break;}return game.mirrors[k]=XS.readMirrors(b);}
/* (game) 210b:262c: once its script is over an opened chest stands open for good */
/* emptied: it stands open and empty from here on, in the saved game too. It goes on glittering until the finds have been read, as in the original (seen side by side, Dwarf Mine 1) */
function chestEmpty(){const c=game.chest;if(c&&!c.empty){if(c.gen!==game.gen){game.chest=null;return;}c.empty=true;addEdit(c.e);}}
function chestDone(){if(game.chest){game.chest=null;flat.again();}}
/* a script is one thing to a saved game: until it is over, leaving the page keeps the game as it stood when the script began, with nothing given, taken or used up.
   So a find can be neither lost nor had twice, however the script marks its place (or does not). What is saved on purpose inside a script (a shop, an ending) counts from there on */
let midway=null;const begun=()=>{const a=advOf(side.key);return safePos&&advOf(safePos.side)===a?{a,gen:game.gen,text:saveText(a)}:null;};
async function runScript(sq,start,depth=0){let mine=null;if(!depth){play().found=null;mine=midway=begun();}try{return await runLines(sq,start,depth);}finally{if(!depth){if(midway===mine)midway=null;if(classic.talk)classic.talk.done();chestEmpty();
  try{const P=play(),L=P.found;P.found=null;if(L){P.gold+=L.gold;P.gems=(P.gems||0)+L.gems;const shown=classic.fight.found(L,L.by==null?-1:L.by);saveGame();await shown;if(window.xeenLayout)xeenLayout.draw(true);}}finally{chestDone();}}}}
/* Classic: what a script finds is shown together when it ends ((game) 210b:25fb) */
const lootOn=()=>classic.on()&&!!classic.fight,loot=()=>{const P=play();return P.found||(P.found={gold:0,gems:0,items:[],special:[]});};
async function runLines(sq,start,depth){
 const byLine=new Map(),f=facing();for(const l of start){const o=byLine.get(l.line);if(!o||(o.dir!==f&&l.dir===f))byLine.set(l.line,l);}
 const T=sq.ev.texts,tx=i=>T[i]||'',raw=i=>(sq.ev.raw||T)[i]||'',talk=classic.on()?classic.talk:null;   /* talk: Classic's own windows (screens-talk.js) */
 if(!depth)game.topSq=sq;const top=depth?game.topSq||sq:sq;const doneKey=side.key+':'+top.maze.id+':'+top.x+','+top.y;   /* a called script changes the party's own square, as the game does */
 /* the game itself never counts a script's steps (Lilith's pool goes some 600 over its thirty gems); ours stops only one that would never end */
 let pc=Math.min(...byLine.keys()),steps=0,shownLoot=false;const gen=game.gen,P0=play();
 if(!depth){game.who=1;game.target=1;game.each=false;game.itemType=0;game.harmKind=game.harmKind|0;game.heads=null;game.flip=null;game.asked=false;game.lastText='';}
 while(byLine.has(pc)&&steps++<20000&&gen===game.gen){const l=byLine.get(pc),p=l.p;let next=pc+1;game.msg=tx(p[0]);
  switch(altOp(sq,l)){
   case 6:adlib.play(p[0]);break;                                      // a sound effect
   case 0:case 13:case 47:break;                                       // nothing
   case 36:game.heads=[p[0],p[1]];break;                               // what the stone heads answer here from now on (Clairvoyance)
   case 40:snd.play(XS.SOUNDS[p[0]]);break;                            // one of six recorded sounds (1fb4)
   case 39:if(talk){talk.sign(39,raw(p[0]));break;}toast(tx(p[0]));break;                                     // a small sign
   case 49:if(talk){await talk.pages(12,'\t000\x0b007'+raw(p[0])+'\n\n'+raw(p[1]));return 'exit';}await say('',tx(p[1]),false);return 'exit';                       // two lines at the bottom, then the script ends
   case 50:{const nm='aaze2'+String(sq.maze.id).padStart(3,'0')+'.txt',b=(side.cur&&side.cur.get(nm))||side.cc.get(nm);
    const t=b?(RabText.decode(b).split('\0')[p[0]]||''):'';if(t&&talk){await talk.pages(11,t);break;}if(t){game.msg=XEEN.cleanText?XEEN.cleanText(t):t;await say('',game.msg,false);}break;}   // a long text
   case 15:{const c=p[0];if(!c)game.who=game.target=0;else if(c<7)game.target=c;else{if(c===7)game.who=1+Math.floor(Math.random()*Math.max(1,scriptHeroesAll().length));else{const w=talk?await talk.who('',''):await whoWill('','Who will?');if(!w)return 'exit';game.who=w;}game.target=1;}break;}   /* everyone; only whom a trap hurts; a hero by chance; a hero asked for */
   case 32:{const w=talk?await talk.who(raw(p[1]),XS.WHO_ACTIONS[p[0]]||'try'):await whoWill(tx(p[1]),'Who will '+(XS.WHO_ACTIONS[p[0]]||'try')+'?');if(!w)return 'exit';game.who=w;break;}   // "Who will search?"
   case 43:game.who=1+Math.floor(Math.random()*Math.max(1,scriptHeroesAll().length));break;   // a hero picked at random
   case 23:if(1+Math.floor(Math.random()*Math.max(1,p[0]))===p[1])next=p[2];break;            // a chance
   case 56:next=p[1+Math.floor(Math.random()*Math.max(1,p[0]))];break;                         // one of several lines, at random
   case 54:{const c=cellAt(Math.floor(player.x/S),Math.floor(-player.z/S));const g=c?(area.outdoors?c.sq.surface:(c.sq.flags&7)):-1;if(g===p[0])next=p[1];break;}   // by the ground here
   case 48:{const n=Math.max(1,Math.min(7,p[0]));if(talk){const c=await talk.number(n);if(gen!==game.gen)return;if(c&&c<n)next=p[c];break;}const r=await choose('',game.lastText||'Choose:',[...Array.from({length:n},(_,i)=>String(i+1)),'Never mind']);if(gen!==game.gen)return;if(r===n)return 'exit';if(r<n-1)next=p[r+1];break;}   /* (game) 210b:2279, 1b98:3e52: the script names a line for every answer but the last, which goes on at the next line. Up to seven answers (Swords, map 14) */
   case 27:{const [mode,v]=readModeVal(p,0);for(const m of scriptHeroes())setScriptValue(mode,v,m);break;}   // set a value (facing, a stat, hit points ...)
   case 28:case 29:case 38:{const [m1,v1,i1]=readModeVal(p,0),[m2,v2,i2]=readModeVal(p,i1),v3=l.op===29?readModeVal(p,i2)[1]:0;   // give only to those who pass a test
    const got=[];for(const m of scriptHeroes()){const ok=l.op===29?scriptTest(m1,v1,1,m)&&scriptTest(m2,v2,1,m):scriptTest(m1,v1,l.op===38?2:1,m),k=l.op===29?i2:i1,gk=p[k],gv=l.op===29?v3:v2;
     if(ok){const t=forHero(m,()=>give(gk,gv));if(t)got.push(t);if(gk===82)break;}}
    if(game.struck&&game.struck.length)await splash();
    if(got.length)toast([...new Set(got)].join(', '));break;}
   case 22:case 33:{const v=l.op===22?p[0]|p[1]<<8:1+Math.floor(Math.random()*Math.max(1,p[1])),L=scriptHurt();harmWhom(v,l.op===22?p[2]:p[0]);await splash();   // a trap or a hurt; 33: up to so much
    if(!talk)toast((game.target?L.map(m=>m.name).join(' and ')+(L.length>1?' take ':' takes '):'The party takes ')+((l.op===22?p[2]:p[0])?'up to ':'')+v+' damage!');if(P0.party&&!anyUp(P0.party.members)){await partyFalls(gen);return 'moved';}break;}
   case 34:addEdit({side:side.key,maze:sq.maze.id,kind:'wobj',i:p[0],x:p[1]>127?p[1]-256:p[1],y:p[2]>127?p[2]-256:p[2]});break;   // a wall picture moves
   case 35:addEdit({side:side.key,maze:sq.maze.id,kind:'surf',x:p[0]>127?p[0]-256:p[0],y:p[1]>127?p[1]-256:p[1],val:p[2]});break;   // the ground of a square changes
   case 42:{const mob=sq.maze.maze?sq.maze.maze.mob:sq.maze.mob,P=play(),id=side.key+':'+sq.maze.id+':',out=v=>v<0||v>31;   /* (game) 210b:1ff5: a monster counts while it stands inside the map, 0 to 31 both ways; one that is beaten, or that a script has put at 100,100, is gone. Whether it can be seen has nothing to do with it */
    const alive=i=>{if(P.killed&&P.killed.has(id+i))return false;const q=(P.spawned&&P.spawned.get(id+i))||(mob&&mob.monsters[i]);return !!q&&!out(q.x)&&!out(q.y);};
    const any=p[0]===255?(mob?mob.monsters.some((x,i)=>alive(i)):false):alive(p[0]);if(!any)next=p[1];break;}   // go on only while the monster(s) live
   case 44:{const P=play();if(!P.pack)P.pack=[];const g=namedThing(p[0],p[1],p[2],itemOff());   // a particular item (the game's numbering)
    if(!g){const t=give(0x15,p[0]);if(t)toast(t);break;}
    g.worn=0;g.v=2;if(lootOn()){loot().items.push(g);break;}const it={name:gearName(g),g,level:1};P.pack.push(it);toast('You find: '+it.name);break;}
   case 45:game.itemType=p[0];break;
   case 46:game.done.add(doneKey);return 'exit';                             // nothing more happens here
   case 14:{const mob=sq.maze.maze?sq.maze.maze.mob:sq.maze.mob;if(mob)mob.objects.forEach((o,i)=>{if(o.x===sq.x&&o.y===sq.y)addEdit({side:side.key,maze:sq.maze.id,kind:'obj',i,x:-128,y:-128});});game.done.add(doneKey);return 'exit';}   // the thing here goes
   case 51:{const mob=sq.maze.maze?sq.maze.maze.mob:sq.maze.mob,a=mob&&mob.objects[p[0]],b=mob&&mob.objects[p[1]];if(a&&b){const ax=a.x,ay=a.y,bx=b.x,by=b.y;addEdit({side:side.key,maze:sq.maze.id,kind:'obj',i:p[0],x:bx,y:by});addEdit({side:side.key,maze:sq.maze.id,kind:'obj',i:p[1],x:ax,y:ay});}break;}   // two things swap places
   case 52:{const s8=v=>v>127?v-256:v;if(side.key==='dark'&&has(0x14,118))break;game.busy=true;
    if(!p[0]){const c=cellAt(Math.floor(player.x/S),Math.floor(-player.z/S)),f=c?XS.fallTarget(side.key,c.maze.id,c.lx,c.ly):null;if(f)await fallTo(f[0],f[1],f[2],p[3]|0,f[3],f[4]);return 'moved';}
    await fallTo(p[0],s8(p[1]),s8(p[2]),p[3]|0,-1,game.flip===1?'dark':game.flip===0?'clouds':null);return 'moved';}   // a fall a script makes
   case 59:game.flip=p[0];break;                                      // the next teleport goes to the other side (0 Clouds, 1 Darkside)
   case 30:{const end=XS.endingFor(side.key,sq.maze.id);if(!end)break;await gameEnding(end,gen);return 'moved';}
   case 57:await gameEnding('dark',gen);return 'moved';
   case 58:await gameEnding('world',gen);return 'moved';
   case 60:speech.line(side.key,p,(hereMaze()||{}).id);break;                              // a spoken line: the CD's track, from when to when
   case 21:case 55:{const typ=p[0],msg=tx(p[0]),exp=p[2]?tx(p[2]):msg,title=l.op===55?'':(p[3]?tx(p[3]):typ?'What\'s the password?':'Where to?');   // a password, a riddle, or a magic mirror
    const ans=talk?await talk.password(title):await askText(title,'','',30);if(gen!==game.gen)return;if(ans==null){break;}const a=ans.trim().toLowerCase();let res=0;
    if(typ){if(a&&a===msg.trim().toLowerCase())res=1;else if(a&&a===exp.trim().toLowerCase())res=l.op===55?-1:1;}
    else{const L=mirrorList(),i=L.findIndex(e=>e.name.toLowerCase()===a);if(i>=0){game.mirror=L[i];res=i+1;const end=side.key==='swords'?null:(XS.MIRROR_ENDINGS[side.key==='dark'?'dark':'clouds']||{})[res];if(end){await gameEnding(end,gen);return 'moved';}
     if(res===59&&side.key==='clouds'){const P=play();if(!P.pack)P.pack=[];const g={cat:'weapons',id:34,mat:0,bonus:0,worn:0,v:2};if(lootOn()){loot().items.push(g);return 'exit';}P.pack.push({name:gearName(g),g,level:1});toast('You find: '+gearName(g));return 'exit';}}}
    if(res)next=res===-1?p[3]:p[1];else toast(typ?'Nothing happens.':'The mirror stays dark.');break;}

   case 1:case 41:case 53:{   // text; a yes/no question when the next line tests the answer for 'yes'
    if(talk){if(l.op===1)talk.message(raw(p[0]));else await talk.pages(l.op===41?12:11,raw(p[0]));if(gen!==game.gen)return;game.lastText=tx(p[0]);break;}
    const t=tx(p[0]),n=byLine.get(pc+1),q=!!(n&&n.op===9&&n.p[0]===0x2c&&n.p[1]===0);game.lastText=t;game.answer=t?await say('',t,q):1;game.asked=q;break;}
   case 2:case 3:case 4:if(talk){talk.sign(l.op,raw(p[0]));break;}toast(tx(p[0]));break;                       // door and sign text
   case 5:{const ask=!p[3];if(talk){const r=await talk.person(raw(p[0]),raw(p[1]),p[2],ask,p[3]===2);if(gen!==game.gen)return;if(ask&&r)next=p[4];break;}game.lastText=tx(p[1]);if(p[3]===2)toast(tx(p[1]));else{game.answer=await say(tx(p[0]),tx(p[1]),ask,p[2]);speech.stop();game.asked=ask;}if(ask&&game.answer===0)next=p[4];break;}   // a person speaks; 0: asks, and Yes goes on at another line
   case 7:case 31:{if(gen!==game.gen)return;const s8=v=>v>127?v-256:v;let id=p[0],x=s8(p[1]),y=s8(p[2]),dir=-1,run=false;
    if(!id){const e=game.mirror;if(!e)break;adlib.play(adlib.N.away);id=e.map;x=e.x;y=e.y;dir=e.dir;run=!e.x&&!e.y;if(e.name==='dragon tower'&&side.key==='clouds'){id=13;x=10;y=5;dir=2;run=false;}}   /* a mirror's place (0,0: the map's own arrival square) */
    const to=game.flip===1?'dark':game.flip===0?'clouds':null;
    if(id!==sq.maze.id&&p[0]){const o=thingOn(sq);if(o===47)adlib.play(adlib.N.gate);else if(o===48)adlib.play(adlib.N.stairs);}   /* (game) 210b:0951: only from squares with these two things on them */
    if(to&&to!==side.key&&sides[to]){stopEvents();pickSide(to);}
    if(run){const i=side.areas.findIndex(a=>a.mazes.some(m=>m.id===id));const e=i>=0&&side.areas[i].mazes.find(m=>m.id===id);const r=e&&e.maze&&e.maze.run;x=r?r[0]:8;y=r?r[1]:8;}
    if(to||dir>=0||run||!area.mazes.some(m=>m.id===id))goToMaze(id,x,y,dir>=0?dir:facing());else teleport(id,x,y);
    if(l.op===31){game.lastSq='';game.lastKey='';}return 'moved';}   /* 31: the script of the square arrived on runs too */
   case 8:case 9:case 10:{const c=p[0],to=p[p.length-1];let v=0;for(let i=p.length-2;i>=1;i--)v=v*256+p[i];let yes=false;
    if(c===0x2c){if(talk){if(v===1){await talk.anyKey();yes=true;}else yes=await talk.yesNo();if(gen!==game.gen)return;}else if(v===1)yes=true;else{if(!game.asked){game.answer=await say('',game.lastText||'Yes or no?',true);}game.asked=false;yes=game.answer===0;}}   /* yes/no: the game's 1 means wait and go on; 0 asks (unless just asked) and goes on with Yes */
    else{const ms=scriptHeroes();yes=ms.some(m=>scriptTest(c,v,l.op-8,m));}   /* the game's tests: 8 at least, 9 equal, 10 at most; any hero will do unless one was chosen */
    if(yes)next=to;break;}
   case 12:{const g=giveTake(p),[tk,tv]=g.take,[gk,gv]=g.give,got=[],all=!game.who||game.who===8,one=m=>forHero(m,()=>{if(!canTake(tk,tv))return false;take(tk,tv);const t=give(gk,gv);if(t)got.push(t);return true;});let refused=false;
    /* (210b:1089) for everyone it goes from hero to hero: what the party pays is paid once, and refused it ends the script; a thing is taken from the first who has it, and when nobody has it the script goes on; money, food, things and harm are given once, the rest to each */
    for(const m of scriptHeroes()){const ok=one(m);if(!all){refused=!ok;break;}if([34,35,65,100,101,106].includes(tk)){refused=!ok;break;}if(ok&&([8,21,66].includes(tk)||[21,34,35,65,66,82,100,101,106].includes(gk)))break;}
    if(refused){if(classic.on()&&(tk===0x22||tk===0x23)){adlib.play(adlib.N.no);await classicNote(XeenProgram.fmt(classic.H.word('Not enough %s in the',XeenOurs.tooPoor),tk===0x22?'Gold':'Gems','Party'));return 'exit';}if(!talk)toast(tk===0x22?'Not enough gold.':tk===0x23?'Not enough gems.':'You don\'t have what is needed.');return 'exit';}
    if(game.struck&&game.struck.length)await splash();if(P0.party&&!anyUp(P0.party.members)){await partyFalls(gen);return 'moved';}if(got.length)toast([...new Set(got)].join(', '));break;}
   case 20:{const by=game.who>=1&&game.who<9?scriptHeroes()[0]:null,box=rulesOn()&&chestHere(sq);if(box){const r=await openChest(box,sq,by||scriptHeroesAll()[0]);if(!r)return anyUp(scriptHeroesAll())?'exit':(await partyFalls(gen),'moved');}
    if(rulesOn()&&await treasure(p,by))break;
    const got=[];for(let i=0;i<p.length;){const k=p[i];if(!k){i+=2;continue;}const w=width(k);
     let v=0;for(let j=w;j>=1;j--)v=v*256+(p[i+j]||0);i+=1+w;const t=give(k,v);if(t)got.push(t);}
    toast(got.length?got.join(', ').replace(/(, )You find: /g,'$1'):'You find treasure.');break;}
   case 17:{/* what is done in a shop counts at once, even when the page is left while still inside; the kept text (midway) is renewed on the way out */
     const kept=midway;midway=null;let r;try{r=await townService(p[0],sq);}finally{if(kept&&kept.gen===game.gen&&!midway){const now=begun();if(now&&now.a===kept.a){kept.text=now.text;midway=kept;}}}
     if(r==='moved')return 'moved';break;}
   case 18:return 'exit';
   case 24:alterLine(top,p[0],p[1]);break;     // a line of this square's script changes (0: it does nothing any more)
   case 25:{const cx=p[0]>127?p[0]-256:p[0],cy=p[1]>127?p[1]-256:p[1],sub=sq.ev.lines.filter(x=>x.x===cx&&x.y===cy&&x.line>=p[2]&&(x.dir===4||x.dir===facing()));
    const r=sub.length&&depth<8?await runScript({...sq,x:cx,y:cy},sub,depth+1):'exit';if(r!=='back')return r||'exit';break;}   /* (game) 210b:1c05, 1c56, 25d1: only command 26 comes back to the caller; a called piece that runs out of lines ends the whole script ("The chest is empty.") */
   case 16:{const x=p[1]>127?p[1]-256:p[1],y=p[2]>127?p[2]-256:p[2],P=play();if(!P.spawned)P.spawned=new Map();P.spawned.set(side.key+':'+sq.maze.id+':'+p[0],{id:sq.maze.id,i:p[0],x,y});placeMonster(sq.maze,p[0],x,y);break;}   /* a monster arrives */
   case 19:{const x=p[0]>127?p[0]-256:p[0],y=p[1]>127?p[1]-256:p[1];for(const d of (p[2]===4?[0,1,2,3]:[p[2]&3]))addEdit({side:side.key,maze:sq.maze.id,kind:'wall',x,y,dir:d,val:p[3]});}break;   /* a wall changes: levers, secret doors (4: every side) */
   case 11:{const x=p[1]===0x80?-128:(p[1]>127?p[1]-256:p[1]),y=p[2]===0x80?-128:(p[2]>127?p[2]-256:p[2]);addEdit({side:side.key,maze:sq.maze.id,kind:'obj',i:p[0],x,y});break;}   /* an object moves or goes */
   case 26:return 'back';
  }
  pc=next;}}
function teleport(id,x,y){
 let a=area.mazes.find(m=>m.id===id);
 if(!a){const i=side.areas.findIndex(ar=>ar.mazes.some(m=>m.id===id));if(i<0){tell('That way leads somewhere not built yet (map '+id+').');return;}
  const yaw=player.yaw;pickArea(i);player.yaw=yaw;a=area.mazes.find(m=>m.id===id);}
 player.x=(a.gx*16+x+0.5)*S;player.z=-(a.gy*16+y+0.5)*S;player.y=groundY(player.x,player.z)+build3d.eye;
 game.lastSq=Math.floor(player.x/S)+','+Math.floor(-player.z/S);game.lastKey=game.lastSq+':'+facing();}
// run the event on the square you stand on: when you arrive, or turn to face a sign
/* Classic: a square acts by itself only when its flag 16 says so (signs, meetings); the rest (shops, chests, gates, levers) wait for the
   space bar or a tap on the view, as in the original. Walking freely, everything acts as you arrive. use: the player asked */
const actsAlone=()=>{if(SET.move!=='c')return true;const c=cellAt(Math.floor(player.x/S),Math.floor(-player.z/S));return !!(c&&c.sq.flags&16);};
async function useHere(){if(game.busy||player.fly||!world||menuOpen())return;const w=wallAhead();game.lastKey='';if(doorAgain(w)){game.lastKey=game.lastSq+':'+facing();return;}
 if(w&&w.shut&&w.shut.picked&&(classic.on()||!eventHere())){game.lastKey=game.lastSq+':'+facing();await pickLock();return;}if(classicFights()){waitHere();return;}checkEvents(true);}   /* the original's space bar is a wait: a moment goes by, monsters included, then the square acts */
/* is there a script on this square for the way the party faces? */
function eventHere(){if(!world.events)world.events=areaEvents();const sq=world.events.get(Math.floor(player.x/S)+','+Math.floor(-player.z/S)),f=facing();return !!sq&&!game.done.has(side.key+':'+sq.maze.id+':'+sq.x+','+sq.y)&&sq.lines.some(l=>l.line===0&&(l.dir===f||l.dir===4)&&altOp(sq,l)!==0);}
async function checkEvents(use){
 if(classicFights()&&fights.here().length)return;   /* the square waits until the fight is over */
 if(game.busy||!world||player.fly)return;
 const sqk=Math.floor(player.x/S)+','+Math.floor(-player.z/S),f=facing(),key=sqk+':'+f;
 if(key===game.lastKey)return;const arrived=sqk!==game.lastSq||use===true;const stepped=sqk!==game.lastSq;if(stepped&&game.lastSq){passTime(area.outdoors?10:1);}game.lastSq=sqk;   /* a step takes ten minutes outdoors and one indoors (timed in the original) */
 game.lastKey=key;if(classic.talk)classic.talk.quiet();if(stepped)notePos(true);   /* a save made while something goes on here keeps this step */
 if(stepped)musicHere();
 if(stepped&&rulesOn()&&await stepSurface())return;   /* lava, open sky, cloud */
 if(await allFallen())return;
 if(!world.events)world.events=areaEvents();const sq=world.events.get(sqk);const idle=async()=>{if(use&&classic.on()&&thingAt()){game.busy=true;try{await classicNote(classic.H.word('Nothing here',XeenOurs.nothingThere));}finally{game.busy=false;}}};if(!sq)return idle();
 {const k=side.key+':'+sq.maze.id+':'+sq.x+','+sq.y;if(game.done.has(k+'~old')){game.done.delete(k+'~old');   /* an older save: undo the whole-square silence, keep the lines the game changed */
   for(const l of sq.lines)if(l.op===24)for(const t of sq.lines)if(t.line===l.p[0]&&(t.dir===l.dir||t.dir===4||l.dir===4))game.done.add(altKey(sq,t)+'='+l.p[1]);game.altCache=null;}}
 if(game.done.has(side.key+':'+sq.maze.id+':'+sq.x+','+sq.y))return idle();
 const lines=sq.lines.filter(l=>l.dir===f||l.dir===4);const first=lines.find(l=>l.line===0);if(!first)return idle();
 if(!use&&!actsAlone())return;
 if(first.dir===4&&!arrived)return;   // events for any direction only run as you step on
 game.busy=true;try{await runScript(sq,lines.filter(l=>l.dir===first.dir||l.dir===4||l.dir===f).sort((a,b)=>a.line-b.line));}catch(e){console.error(e);}finally{game.busy=false;if(world&&world.dirty){world.dirty=false;rebuildKeep();}}await allFallen();}

// ---------- the player ----------
const player={x:0,z:0,y:build3d.eye,yaw:0,pitch:0,fly:false};
function placePlayer(){
 // start near the middle, on a square you can stand on
 const cx=area.w/2,cy=area.h/2;let best=null,bd=1e9;
 for(let y=0;y<area.h;y++)for(let x=0;x<area.w;x++){const cl=cellAt(x,y);if(world.blocked[y*area.w+x]||!cl)continue;if(area.outdoors&&/water/.test(XEEN.SURFACES[cl.maze.surfaceTypes[cl.sq.surface]]||''))continue;const d=(x-cx)**2+(y-cy)**2;if(d<bd){bd=d;best=[x,y];}}
 if(!best)best=[0,0];player.x=(best[0]+0.5)*S;player.z=-(best[1]+0.5)*S;player.yaw=0;player.pitch=0;player.y=groundY(player.x,player.z)+build3d.eye;
 game.lastSq=best[0]+','+best[1];game.lastKey=game.lastSq+':0';if(SET.move==='c')snapToSquare();}
function wallBetween(ax,ay,bx,by){ // can you step from square a to neighbouring square b?
 const b=cellAt(bx,by);if(!b)return true;if(world.blocked[by*area.w+bx]&&!(area.outdoors&&canStand(bx,by)))return true;   /* outdoors only mountains block, and two Mountaineers can climb them */
 if(area.outdoors)return false;const a=cellAt(ax,ay);if(!a)return true;
 const t=bx>ax?a.sq.east:bx<ax?a.sq.west:by>ay?a.sq.north:a.sq.south;
 const t2=bx>ax?b.sq.west:bx<ax?b.sq.east:by>ay?b.sq.south:b.sq.north;
 return !passable(t)||!passable(t2)||t>5&&XeenDoors.stops(t,mainMaze(a))||t2>5&&XeenDoors.stops(t2,mainMaze(b));}
/* a doorway with an event on it (Leave the tower?) is taken through its event, never walked through; walking into it asks again */
let edgeAsk=0;
function wayOut(ax,ay,bx,by){if(!world||area.outdoors)return false;const a=cellAt(ax,ay);if(!a)return false;
 const t=bx>ax?a.sq.east:bx<ax?a.sq.west:by>ay?a.sq.north:a.sq.south;if(!t||!passable(t))return false;
 const d=by>ay?0:bx>ax?1:by<ay?2:3;if(!world.events)world.events=areaEvents();const sq=world.events.get(ax+','+ay);
 /* only doorways whose event takes you somewhere (a way out, a shop): sign text on a door doesn't stop you */
 if(!sq||game.done.has(side.key+':'+sq.maze.id+':'+sq.x+','+sq.y)||!sq.lines.some(l=>l.dir===d&&l.line===0)||!sq.lines.some(l=>(l.dir===d||l.dir===4)&&[7,17,31].includes(altOp(sq,l))))return false;
 return true;}
function eventEdge(ax,ay,bx,by){if(!wayOut(ax,ay,bx,by))return false;const d=by>ay?0:bx>ax?1:by<ay?2:3,n=XeenClock.now();if(!game.busy&&facing()===d&&n-edgeAsk>2500){edgeAsk=n;game.lastKey='';}return true;}
function tryMove(dx,dz){
 if(player.fly){player.x+=dx;player.z+=dz;return;}
 const R=0.35,sq=(wx,wz)=>[Math.floor(wx/S),Math.floor(-wz/S)];
 for(const [mx,mz] of [[dx,0],[0,dz]]){const nx=player.x+mx,nz=player.z+mz,[ax,ay]=sq(player.x,player.z);let ok=true;
  for(const [ox,oz] of [[R,R],[R,-R],[-R,R],[-R,-R]]){const [bx,by]=sq(nx+ox,nz+oz),[wx,wy]=sq(player.x+ox,player.z+oz),fresh=bx!==wx||by!==wy;   /* fresh: this corner enters a new square. One still trailing in the square being left must not hold the party there */
   if(area.outdoors&&fresh&&(bx!==ax||by!==ay)){const why=groundStops(bx,by);if(why==='mountain'){ok=false;sayStopped(why);break;}}   /* say why, not just stop */
   if(bx!==ax&&by!==ay){if(eventEdge(ax,ay,bx,ay)||eventEdge(ax,ay,ax,by)){ok=false;break;}if(wallBetween(ax,ay,bx,ay)&&wallBetween(ax,ay,ax,by)){ok=false;break;}if(wallBetween(ax,ay,bx,ay)||wallBetween(bx,ay,bx,by)){ok=false;break;}}
   else if((bx!==ax||by!==ay)&&(wallBetween(ax,ay,bx,by)||eventEdge(ax,ay,bx,by))){ok=false;break;}
   if(fresh&&(bx!==ax||by!==ay)){const why=groundStops(bx,by);if(why){ok=false;sayStopped(why);break;}}}
  if(ok){player.x=nx;player.z=nz;}else if(!area.outdoors&&!game.busy)shutAhead();}}
const keys={};
/* Day of the Destroyer keys: each key is turned into the Xeen key that does the same thing, so one handler serves both */
const DOTD_KEYS={Enter:'KeyB',NumpadEnter:'KeyB',KeyA:'Enter',KeyS:'KeyZ',KeyC:'KeyK',KeyQ:'KeyJ',KeyW:'',KeyD:'',KeyE:'',PageUp:'Space',Insert:'KeyC'};   /* Page Up and Insert fly up and down, as in MM6 */
/* not while a menu, the party screen or Settings is open (Enter there presses the button), and never a controller's keys (they are Xeen keys already) */
const menuOpen=()=>$('msg').style.display==='block';
function keyOf(e){if(e.rabpad||$('msg').style.display==='block')return e.code;if(menuOpen())return e.code in DOTD_KEYS||['KeyB','KeyZ','KeyX','KeyK'].includes(e.code)?'':e.code;if(SET.keys!=='r')return e.code;   /* the party screen and Settings: no fight keys behind them (Escape, P and the rest still work) */if(e.ctrlKey&&e.code==='ArrowLeft')return 'Tleft';if(e.ctrlKey&&e.code==='ArrowRight')return 'Tright';
 return e.code in DOTD_KEYS?DOTD_KEYS[e.code]:e.code;}
addEventListener('keydown',e=>{if($('load').style.display!=='none'||RabPad.withMod(e))return;   /* Ctrl+F is the browser's */
 if(e.target&&/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName))return;
 if(SET.keys==='r'&&e.code==='Tab'&&!menuOpen()){e.preventDefault();if(game.busy||!combat.inFight())return;if(!e.repeat)combat.nextHero();return;}   /* Tab: the next ready hero acts */
 const c=keyOf(e);if(!c)return;if(c!==e.code)e.preventDefault();e={code:c,repeat:e.repeat,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,preventDefault:()=>{},stopPropagation:()=>{}};if(!e.repeat)goDown(c);keys[c]=true;drop.delete(c);if(!e.repeat)fresh.add(c);if(e.code==='KeyY'&&DEV)toggleFly();if(e.code==='Space'&&!e.repeat&&SET.move==='c')useHere();if(e.code==='KeyU'&&!e.repeat&&!menuOpen())useItem();if(e.code==='KeyM')toggleMap();if(e.code==='KeyP'&&!game.busy&&!e.repeat)showParty();if(e.code==='KeyR'&&!e.repeat)rest();if(e.code==='KeyN'&&!e.repeat)setSound(!snd.on);if(e.code==='KeyJ'&&!e.repeat)questList();if(!e.repeat&&!menuOpen()){if(e.code==='KeyI')actOn('info');if(e.code==='KeyL')actOn('dismiss');if(fighting()&&e.code==='KeyG')combat.block();if(fighting()&&e.code==='KeyF')combat.flee();}if(!e.repeat&&(e.code==='Enter'||e.code==='NumpadEnter'))combat.attack();if(e.code==='KeyT'&&!e.repeat)combat.faceKey();if(e.code==='KeyK'&&!e.repeat){if(combat.style()==='mm6'&&(combat.threat()||combat.turnOn))combat.cast();else if(!combat.turnOn)castMenu();}if(e.code==='KeyB'&&!e.repeat){if(SET.fight==='c'&&!menuOpen())bashAhead();else combat.toggleTurns();}if(e.code==='Escape'&&!e.repeat&&combat.turnOn&&!menuOpen())combat.toggleTurns();if(e.code==='KeyX'&&!e.repeat)combat.wait();if(e.code==='KeyZ'&&!e.repeat)combat.quick();});
addEventListener('keyup',e=>{letGo(e.code);if(e.rabpad)return;const c=SET.keys==='r'&&e.code in DOTD_KEYS?DOTD_KEYS[e.code]:keyOf(e);if(c)letGo(c);if(e.code==='ArrowLeft'||e.code.startsWith('Control'))keys.Tleft=false;if(e.code==='ArrowRight'||e.code.startsWith('Control'))keys.Tright=false;});
/* a click looks around (mouse look); once looking, a click attacks in a Day of the Destroyer fight */
/* Day of the Destroyer style: with a free pointer, click (or tap) a monster to attack it and right-click to cast the
   ready hero's Quick Spell at it; click anywhere else to look around with the mouse, where clicks attack what's under the crosshair */
const cvs=renderer.domElement,looking=()=>document.pointerLockElement===cvs;
cvs.addEventListener('click',e=>{if(SET.move==='c'&&!player.fly&&!(combat.inFight&&combat.inFight())){useHere();return;}if(combat.style()==='mm6'){if(looking()){combat.attack(null,true);return;}const sp=combat.pickAt(e.clientX,e.clientY);if(sp){combat.attack(sp);return;}}
 if(cvs.requestPointerLock){const pl=cvs.requestPointerLock();if(pl&&pl.catch)pl.catch(()=>{});}});   /* a refused pointer lock (clicked too soon after Esc) is no error */
cvs.addEventListener('contextmenu',e=>{if(combat.style()!=='mm6'||game.busy||menuOpen())return;   /* with a question up it goes back, as everywhere (ui/menu.js) */
 e.preventDefault();combat.quick(looking()?null:combat.pickAt(e.clientX,e.clientY));});
let hoverAt=0;cvs.addEventListener('mousemove',e=>{if(combat.style()!=='mm6'||looking()){combat.hover(null);return;}const t=XeenClock.now();if(t-hoverAt<60)return;hoverAt=t;
 const sp=combat.pickAt(e.clientX,e.clientY);combat.hover(sp);cvs.style.cursor=sp?'crosshair':'';});
addEventListener('mousemove',e=>{if(document.pointerLockElement!==renderer.domElement)return;if(SET.move==='c'&&!player.fly){if(SET.look==='r')player.pitch=Math.max(-1.3,Math.min(1.3,player.pitch-e.movementY*0.0025));return;}player.yaw-=e.movementX*0.0025;player.pitch=Math.max(-1.3,Math.min(1.3,player.pitch-e.movementY*0.0025));});
let drag=null;renderer.domElement.addEventListener('touchstart',e=>{const t=e.changedTouches[0];drag=[t.clientX,t.clientY,t.identifier];},{passive:true});
renderer.domElement.addEventListener('touchend',e=>{if(drag&&[...e.changedTouches].some(t=>t.identifier===drag[2]))drag=null;},{passive:true});
renderer.domElement.addEventListener('touchmove',e=>{if(!drag)return;const t=[...e.touches].find(t=>t.identifier===drag[2]);if(!t)return;if(SET.move==='c'&&!player.fly){const dxs=t.clientX-drag[0];if(SET.look==='r'){player.pitch=Math.max(-1.3,Math.min(1.3,player.pitch-(t.clientY-drag[1])*0.005));drag=[drag[0],t.clientY,t.identifier];}if(Math.abs(dxs)>60&&!stepAnim&&!game.busy){stepAnim={y0:player.yaw,yaw:player.yaw+(dxs<0?-1:1)*-Math.PI/2,t:0,d:.18};drag=[t.clientX,t.clientY,t.identifier];}return;}player.yaw-=(t.clientX-drag[0])*0.005;player.pitch=Math.max(-1.3,Math.min(1.3,player.pitch-(t.clientY-drag[1])*0.005));drag=[t.clientX,t.clientY,t.identifier];},{passive:true});
const FIGHT_SIGN={Fight:'actions/attack',Cast:'actions/cast',Block:'actions/guard',Flee:'actions/flee',Attack:'actions/attack'};
function toggleFly(){player.fly=!player.fly;$('fly').textContent='Fly: '+(player.fly?'on':'off');if(!player.fly)player.y=groundY(player.x,player.z)+build3d.eye;}
$('fly').onclick=toggleFly;

// ---------- minimap ----------
let bigMap=false;const mini=$('mini'),mg=mini.getContext('2d');let miniBase=null;
const SURF_COL={water:'#2a5db0',dwater:'#1b3d80',dirt:'#8a6a40',grass:'#4c8c34',snow:'#e8eef4',swamp:'#4f5b2a',lava:'#d0441a',desert:'#d6b46a',road:'#9a8a70',tflr:'#776655',sky:'#8fb8e8',croad:'#8a8a8a',sewer:'#4b5040',cloud:'#dfe8f4',scortch:'#5a3020',space:'#05050a'};
function drawMiniBase(){const W=area.w,H=area.h,c=document.createElement('canvas');c.width=W*4;c.height=H*4;const g=c.getContext('2d');
 g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);const K=['#1c1915','#4d6166','#393229','#e08a3c','#e6d6a8'];   /* rock, floor, ground, door, wall */
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const cl=cellAt(x,y);if(!cl)continue;const px=x*4,py=(H-1-y)*4,q=cl.sq;
  if(area.outdoors){const s=XEEN.SURFACES[cl.maze.surfaceTypes[q.surface]];g.fillStyle=SURF_COL[s]||'#555';g.fillRect(px,py,4,4);
   const e=sceneryOf(cl);if(e){g.fillStyle=MOUNTAIN.test(e)?'#6b4a30':'#1f5a1f';g.fillRect(px+1,py+1,2,2);}
   if(q.feature){g.fillStyle='#ffd23f';g.fillRect(px+1,py+1,2,2);}}
  else{if(world.blocked[y*W+x]){g.fillStyle=K[0];g.fillRect(px,py,4,4);continue;}
   g.fillStyle=q.floor?K[1]:K[2];g.fillRect(px,py,4,4);
   const line=(t,x0,y0,x1,y1)=>{if(!t)return;g.fillStyle=passable(t)?K[3]:K[4];g.fillRect(px+x0,py+y0,x1,y1);};
   line(q.north,0,0,4,1);line(q.south,0,3,4,1);line(q.west,0,0,1,4);line(q.east,3,0,1,4);}}
 miniBase=c;}
let cornerAt='';
/* the large map over the view is put away when a fight begins, which it would hide. (game) In the original it is a window that waits for a key, and no fight can begin under it */
let wasFight=false;
function drawMini(){{const f=fightOn();if(f&&!wasFight)bigMap=false;wasFight=f;}if(!miniBase)return;{const P=play(),drawn=!bigMap&&inCorner(),shut=drawn||!bigMap&&SET.map==='c'&&!P.wizardEye&&(!mapKnown()||(SET.screen==='c'&&!P.corner));
  if(drawn&&(P.corner||P.wizardEye)){const k=[area.id,Math.floor(player.x/S),Math.floor(-player.z/S),facing()].join();if(k!==cornerAt){cornerAt=k;xeenLayout.draw(false);}}   /* in Xeen's own frame it is part of the frame, and turns with the party */
    /* (game) 0da2:0a6e: the corner shows the map when it was asked for, which the saved game remembers, or while Wizard Eye lasts */if(mini.dataset.shut!==String(shut)){mini.dataset.shut=String(shut);document.body.classList.toggle('map-shut',shut);}document.body.classList.toggle('map-big',bigMap);if(shut)return;}
 const full=bigMap?Math.min(innerWidth,innerHeight)-80:(matchMedia('(pointer:coarse)').matches?130:220),[sw,sh]=(xeenLayout.phone&&xeenLayout.phone.on()?xeenLayout.phone.mapSize(bigMap):xeenLayout.wide&&xeenLayout.wide.on()&&xeenLayout.wide.mapSize(bigMap))||[full,full],size=Math.min(sw,sh);
 if(mini.width!==sw||mini.height!==sh){mini.width=sw;mini.height=sh;mini.style.width=sw+'px';mini.style.height=sh+'px';}
 const W=area.w,H=area.h,pxs=bigMap?size/Math.max(W,H):Math.max(6,sw/W,sh/H),px=player.x/S,py=H-(-player.z/S);
 mg.imageSmoothingEnabled=false;mg.fillStyle='#000';mg.fillRect(0,0,sw,sh);
 /* the small one fills its panel: a small map is drawn larger, and at an edge the party leaves the middle rather than the map its frame (as in the original's M window) */
 const edge=(v,all,view)=>Math.min(0,Math.max(view-all,v)),ox=bigMap?(sw-W*pxs)/2:edge(sw/2-px*pxs,W*pxs,sw),oy=bigMap?(sh-H*pxs)/2:edge(sh/2-py*pxs,H*pxs,sh);
 mg.drawImage(miniBase,ox,oy,W*pxs,H*pxs);
 if(SET.map==='c'&&!play().wizardEye)mg.drawImage(seenEntry().cv,ox,oy,W*pxs,H*pxs);   /* black over the squares not yet seen */
 const cx=ox+px*pxs,cy=oy+py*pxs;mg.save();mg.translate(cx,cy);mg.rotate(-player.yaw);mg.fillStyle='#ff5050';
 mg.beginPath();mg.moveTo(0,-7);mg.lineTo(5,5);mg.lineTo(-5,5);mg.closePath();mg.fill();mg.restore();}

// ---------- how it plays: Classic to full Rabblings Engine ----------
/* the options themselves, and how they are kept, are in settings.js; the player changes them in the Rabblings menu (ui/menu.js, MENU above) */
const TOUCH=matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;   /* phones and tablets start with the fight menu, PCs with the Day of the Destroyer style */
let artPending=false,wearPending=false;
const settings=XeenSettings.create({levels:XeenCombat.DIFF,touch:TOUCH,apply:k=>{applySet(k);if(k==='panels'&&window.xeenLayout&&world)xeenLayout.draw(true);},busy:()=>game.busy||menuOpen()}),SET=settings.set;
const saveSet=()=>{};   /* SET keeps itself */
function applySet(o){/* put one option into effect now */
 if((!o||o==='looks')&&LOOKS&&LOOKS.on!==(SET.looks==='r'))LOOKS.choose(SET.looks==='r');
 if(!o||o==='art'){const want=SET.art==='r'?(SET.artMode&&SET.artMode!=='orig'?SET.artMode:'up2'):'orig';if(artMode===want)artPending=false;else{if(game.busy){artPending=true;}else{artPending=false;artMode=want;if(area)rebuildKeep();}}}
 if(!o||o==='wear'){const want=SET.wear==='r'?SET.wearMix||{}:null;if(JSON.stringify(want)===JSON.stringify(wear))wearPending=false;else if(game.busy)wearPending=true;else{wearPending=false;wear=want;if(area)rebuildKeep();}}
 if(!o||o==='look'){if(SET.look==='c')player.pitch=0;}
 if(!o||o==='move'){if(SET.move==='c'&&world&&!player.fly)snapToSquare();}
 if((!o||o==='screen'||o==='look'||o==='move')&&world&&world.classic!==classicView()&&!game.busy){resize();rebuildKeep();player.y=groundY(player.x,player.z)+build3d.eye;}
 if(!o||o==='light'){applyLight(0);}
 if(!o||o==='fight'){combat.reset();}
 if(!o||o==='screen'){xeenLayout.set(SET.screen==='c'?'classic':'wide');}
 if(!o||o==='music'){if(SET.music==='c')music.stop();else if(o)musicHere();}}
/* the Saves tab of the menu, with the way back to the game's files */
function gameFiles(){$('loadmsg').textContent='';$('load').style.display='flex';$('backin').hidden=!world;}
function savesTab(box){box.innerHTML='<p class="rab-mnote">Kept in this browser. A file keeps a game safe, or takes it to another device; it holds only your progress.</p>'+
  '<div class="rab-mrow"><b>Saved game</b><select id="saveslot" aria-label="Which game" style="font:inherit;color:inherit;background:#33261a;border:1px solid #8a6a3a;border-radius:6px;min-height:44px;padding:0 8px;max-width:100%"></select></div><div class="rab-mrow"><button id="saveplay">Play</button><button id="saveout">Export</button><button id="savepick" title="Add a saved game from a file (.rabsave)">Import</button><input type="file" id="savein" accept=".rabsave,.json,.wox,.sav,.zip" multiple hidden></div>'+
  '<div class="rab-mrow"><b>Original game</b><button id="origin" title="Bring in saved games of the original: XEENnn.WOX with DARKnn.WOX, or SWRDnn.SAV">Original</button><input type="file" id="originfiles" accept=".wox,.sav,.zip" multiple hidden><button id="origout" title="Write the chosen game as the original\'s own files">For original</button></div><div id="origbox" hidden></div><p class="rab-mnote" id="savemsg" role="status"></p><div class="rab-mrow"><b>Game files</b><button id="filesback" title="Add or change the game files">Change</button></div>';
 $('filesback').onclick=()=>{MENU.close();if(!MENU.isOpen())gameFiles();};
 if(!side){$('savemsg').textContent='Load your game files first; then your saved games are listed here.';for(const b of box.querySelectorAll('button:not(#filesback),select'))b.disabled=true;return;}drawSaves();
 $('saveplay').onclick=()=>{const slot=$('saveslot').value;if(slot==='auto'){$('savemsg').textContent='That is the game being played now.';return;}if(game.busy||menuOpen()){$('savemsg').textContent=NOW;return;}MENU.close();if(!MENU.isOpen())playKept(slot);};
 $('saveout').onclick=()=>exportSave($('saveslot').value);$('savepick').onclick=()=>$('savein').click();$('savein').onchange=e=>{if(e.target.files[0])importSave(e.target.files);e.target.value='';};
 $('origin').onclick=()=>$('originfiles').click();$('originfiles').onchange=e=>{if(e.target.files[0])bringFiles(e.target.files);e.target.value='';};
 $('saveslot').onchange=()=>{$('origbox').hidden=true;};$('origout').onclick=()=>originalBox();}
/* for the original: in which of its ten places, a button for each file, and what has to stay behind (pointed at or tapped) before any of it is written */
async function originalBox(number){const box=$('origbox'),slot=$('saveslot').value,m=/(\d+)$/.exec(slot);if(slot==='auto'&&(game.busy||menuOpen())&&!midway){$('savemsg').textContent=NOW;return;}number=number||(m&&+m[1]>=1&&+m[1]<=10&&!/^aside/.test(slot)?+m[1]:slot!=='auto'?1:play().orig&&play().orig.number>=1&&play().orig.number<=10?play().orig.number:play().slot!=null?play().slot+1:1);
 const r=await forOriginal(slot,number);box.textContent='';$('savemsg').textContent='';if(r.error){box.hidden=true;$('savemsg').textContent=r.error;return;}
 const el=(t,x,title)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(title)e.title=title;return e;},row=el('div');row.className='rab-mrow';const pick=el('select',null,'Which of the original\'s ten places. A file of the same name there is written over');pick.id='origplace';pick.setAttribute('aria-label','Place');pick.style.cssText=$('saveslot').style.cssText;
 for(let i=1;i<=10;i++){const o=el('option','Place '+i);o.value=i;if(i===number)o.selected=true;pick.appendChild(o);}pick.onchange=()=>originalBox(+pick.value);row.appendChild(pick);
 const where=advOf(side.key)==='swords'?'Put it in the folder of Swords of Xeen':r.files.length>1?'Put both files in the folder the original plays from (WORLD in GOG\'s copy); they belong together':'Put it in the folder the original plays from';
 for(const f of r.files){const b=el('button',f.name,where);b.className='origfile';b.onclick=()=>{fileOut(f.bytes,f.name);b.textContent=f.name+' \u2713';};row.appendChild(b);}box.appendChild(row);
 if(r.stays.length){const b=el('button',r.stays.length+(r.stays.length===1?' thing stays':' things stay'),'What the original\'s file cannot hold:\n'+r.stays.join('\n')),ul=el('ul');b.id='origstays';ul.className='rab-mnote';ul.hidden=true;for(const t of r.stays)ul.appendChild(el('li',t));b.onclick=()=>{ul.hidden=!ul.hidden;};row.appendChild(b);box.appendChild(ul);}
 box.hidden=false;}
/* game controllers (Bluetooth or USB) and key changes: see input/pad.js */
RabPad.setup({plain:true,game:'xeen',title:'World of Xeen',longest:.1,type:true,menus:['#load','.xhot.pad','#heroes.open','#rab-book','#msg','.rab-menu'],touch:{sel:'.no-pad-of-its-own'},active:()=>$('load').style.display==='none',
 actions:[{id:'fwd',label:'Move forward',key:'KeyW',pad:['a1-','b12']},{id:'back2',label:'Move back',key:'KeyS',pad:['a1+','b13']},
 {id:'left',label:'Step left',key:'KeyA',pad:['a0-']},{id:'right',label:'Step right',key:'KeyD',pad:['a0+']},
 {id:'turnL',label:'Turn left',key:'ArrowLeft',pad:['b14']},{id:'turnR',label:'Turn right',key:'ArrowRight',pad:['b15']},
 {id:'run',label:'Run',key:'ShiftLeft',pad:['b10']},{id:'map',label:'Big map',key:'KeyM',pad:['b3']},{id:'party',label:'Your party',key:'KeyP',pad:['b2']},
 {id:'rest',label:'Rest',key:'KeyR',pad:['b6']},{id:'use',label:'Use / wait',key:'Space',pad:['b5']},...(DEV?[{id:'fly',label:'Fly on or off (a tool)',key:'KeyY',pad:['b11']},{id:'down',label:'Fly down (a tool)',key:'KeyC',pad:['b4']}]:[]),
 {id:'attack',label:'Attack / act in a fight',key:'Enter',pad:['b0']},{id:'face',label:'Face the attacker',key:'KeyT',pad:['b1']},{id:'cast',label:'Cast a spell',key:'KeyK',pad:['b7']},{id:'turns',label:'Turn-based on or off (Alt-combat system)',key:'KeyB',pad:[]},{id:'wait',label:'Wait: let the go pass (turn-based)',key:'KeyX',pad:[]},{id:'quick',label:'Quick Spell',key:'KeyZ',pad:[]},{id:'sound',label:'Sound on or off',key:'KeyN',pad:[]},{id:'quests',label:'Quest list',key:'KeyJ',pad:[]},{id:'info',label:'Quick reference',key:'KeyI',late:true,pad:[]},{id:'block',label:'Block (Alt-combat system)',key:'KeyG',late:true,pad:[]},{id:'flee',label:'Flee (Alt-combat system)',key:'KeyF',late:true,pad:[]},{id:'dismiss',label:'Dismiss a hero',key:'KeyL',late:true,pad:[]},{id:'settings',label:'Rabblings menu',press:()=>MENU.isOpen()?MENU.close():MENU.open(),always:true,pad:['b9']}],
 /* free look only where the settings allow it: in square-by-square moving the look stick turns a quarter at a time */
 look:(dx,dy)=>{if(game.busy)return true;const clamp=v=>Math.max(-1.3,Math.min(1.3,v));
  if(SET.move==='c'&&!player.fly){if(SET.look==='r')player.pitch=clamp(player.pitch-dy);return false;}
  player.yaw-=dx;player.pitch=clamp(player.pitch-dy);return true;}});
/* in Xeen's own frame, moving square by square, the letters are the original's: B bash, C cast, D dismiss, I information, M map, Q quick reference, R rest,
   S shoot, V quests and notes, W wait, = the corner map, F1 to F6 the heroes, Tab the control panel. The arrows walk (with Ctrl: step sideways) */
const FRAME_KEYS={KeyB:'bash',KeyC:'cast',KeyD:'dismiss',KeyI:'info',KeyM:'map',KeyQ:'quick',KeyR:'rest',KeyS:'shoot',KeyV:'quests',KeyW:'wait',Equal:'panel',Tab:'settings',F1:'hero0',F2:'hero1',F3:'hero2',F4:'hero3',F5:'hero4',F6:'hero5'};
const frameKeys=()=>SET.keys==='c'&&SET.move==='c'&&classic.on();
addEventListener('keydown',e=>{if(!frameKeys()||game.busy||menuOpen()||e.rabpad||e.altKey||e.metaKey||(e.target&&/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)))return;
 if(e.ctrlKey){const k={ArrowLeft:'left',ArrowRight:'right'}[e.code];if(k&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();keys['T'+k]=true;XeenClock.later(()=>{keys['T'+k]=false;},120);}return;}
 const a=FRAME_KEYS[e.code];if(!a)return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)actOn(a);},true);
/* square-by-square moving: one square or a quarter turn at a time, animated */
let stepAnim=null;
/* the painted view goes a square at a time, as the original does: the party is there at once, and the next step waits a moment ((game) two ticks a picture) */
function begin(a){adlib.step();if(a.yaw!==undefined)game.turns=(game.turns|0)+1;else game.steps=(game.steps|0)+1;if(typeof flat!=='undefined'&&flat.on()){if(a.yaw!==undefined)a.y0=player.yaw=a.yaw;else{player.x=a.x0=a.x1;player.z=a.z0=a.z1;}a.d=.11;}stepAnim=a;}
function snapToSquare(){player.x=(Math.floor(player.x/S)+.5)*S;player.z=-(Math.floor(-player.z/S)+.5)*S;player.yaw=Math.round(player.yaw/(Math.PI/2))*(Math.PI/2);stepAnim=null;}
function offGrid(){const q=Math.PI/2,cx=(Math.floor(player.x/S)+.5)*S,cz=-(Math.floor(-player.z/S)+.5)*S;return Math.abs(player.x-cx)>.01||Math.abs(player.z-cz)>.01||Math.abs(player.yaw-Math.round(player.yaw/q)*q)>.001;}
function stepMove(dt,canStart){if(stepAnim&&stepAnim.lx!==undefined&&(Math.abs(player.x-stepAnim.lx)>.01||Math.abs(player.z-stepAnim.lz)>.01))stepAnim=null;   /* something else moved the party (a teleport): drop the step */
 if(stepAnim){stepAnim.t=Math.min(1,stepAnim.t+dt/stepAnim.d);const e=stepAnim.t<.5?2*stepAnim.t*stepAnim.t:1-2*(1-stepAnim.t)**2;
  if(stepAnim.yaw!==undefined)player.yaw=stepAnim.y0+(stepAnim.yaw-stepAnim.y0)*e;else{player.x=stepAnim.x0+(stepAnim.x1-stepAnim.x0)*e;player.z=stepAnim.z0+(stepAnim.z1-stepAnim.z0)*e;}
  stepAnim.lx=player.x;stepAnim.lz=player.z;if(stepAnim.t>=1)stepAnim=null;return;}
 if(!canStart){doorway=null;return;}if(doorway){if(XeenClock.now()<doorway.until)return;const d=doorway;doorway=null;begin(d.step);return;}if(offGrid()){snapToSquare();return;}   /* after flying, a load, a teleport or a redraw: back to the middle of the square, facing straight */
 const quarter=Math.PI/2;
 if(keys.ArrowLeft||keys.KeyQ||keys.Ttl){begin({y0:player.yaw,yaw:player.yaw+quarter,t:0,d:.18});return;}
 if(keys.ArrowRight||keys.KeyE||keys.Ttr){begin({y0:player.yaw,yaw:player.yaw-quarter,t:0,d:.18});return;}
 let f=0,sd=0;if(keys.KeyW||keys.ArrowUp||keys.Tfwd)f=1;else if(keys.KeyS||keys.ArrowDown||keys.Tback)f=-1;else if(keys.KeyA||keys.Tleft)sd=-1;else if(keys.KeyD||keys.Tright)sd=1;
 if(!f&&!sd)return;const sn=Math.round(Math.sin(player.yaw)),cs=Math.round(Math.cos(player.yaw));if(Math.abs(sn)+Math.abs(cs)!==1){snapToSquare();return;}
 const dx=-sn*f+cs*sd,dy=cs*f+sn*sd;   /* squares: x east, y north */
 const ax=Math.floor(player.x/S),ay=Math.floor(-player.z/S),bx=ax+dx,by=ay+dy;
 {const why=groundStops(bx,by);if(why){if(classic.on())bump();else sayStopped(why);return;}}
 if(wallBetween(ax,ay,bx,by)||eventEdge(ax,ay,bx,by)){if(!stepAnim){if(f===1&&!classic.on()&&xeenLayout.phone&&xeenLayout.phone.on()&&(wallAhead()||{}).shut)shutAhead();else bump();}return;}   /* a phone has no key for Bash outside Xeen's frame: what is shut asks */
 const step={x0:player.x,z0:player.z,x1:(bx+.5)*S,z1:-(by+.5)*S,t:0,d:game.run||keys.ShiftLeft?.16:.26};
 if(f===1&&flat.on()&&(wallAhead()||{}).t===4){adlib.play(adlib.N.open);doorway={step,until:XeenClock.now()+110};flat.again();return;}   /* (game) 070d:0803: a door is seen to open before the party goes through */
 begin(step);}
let doorway=null;
let bumpT=0;function bump(){const n=XeenClock.now();if(n-bumpT>400){bumpT=n;adlib.play(area&&area.outdoors?adlib.N.no:adlib.N.wall);if(!classic.on())toast('The way is blocked.');}}
/* modern looks (render/gamelooks.js; off unless chosen): fires, orbs and crystals by their picture numbers in each half of the world */
const GLOW={clouds:{90:'candle',56:'chandelier',8:'fire_crystal',18:'crystal_purple',21:'orb_red',22:'orb_blue',24:'orb_teal',120:'orb_teal',36:'crystals',55:'portal',93:'book_green',32:'cauldron',87:'lightning',88:'lightning'},dark:{8:'cauldron_green',14:'chandelier'}};
const LOOKS=window.RabGameLooks?RabGameLooks.start({V:view3d,rules:'../rulesets/xeen/looks.yaml',store:{get:()=>SET.looks==='r',set(){}},unit:1.6,ownLight:()=>applyLight(XeenClock.now()),
 place:()=>!area?'dungeon':area.outdoors?'outdoor':skyFile&&scene.background&&!(scene.background.getHex&&scene.background.getHex()===0)?'town':hereMaze()&&hereMaze().dark?'cave':'dungeon',
 lamps(){const L=[],T=side?GLOW[side.key]||{}:{};if(!world||!side)return L;for(const o of world.root.children){const f=o.userData&&o.userData.file;if(!f||!/bj$/.test(f)||!o.visible)continue;const k=T[parseInt(f,10)];if(!k)continue;if(Math.hypot(o.position.x-camera.position.x,o.position.z-camera.position.z)>44)continue;L.push({key:o.uuid,kind:k,x:o.position.x,y:o.position.y-o.scale.y/2,z:o.position.z});}return L;}}):null;
const inTheDark=()=>{if(!area||area.outdoors||play().light)return false;const m=hereMaze();return !!(m&&m.dark);};
const hasSkill=k=>((play().party||{}).members||[]).some(m=>m.skills&&m.skills[k]);
/* Classic: may the party look at a map at all? */
const mapKnown=()=>SET.map!=='c'||hasSkill(4);
/* Classic: the original's own map window (screens-map.js) */
function mapPage(){const base=area.outdoors?null:area.mazes.reduce((a,b)=>b.id<a.id?b:a),x=Math.floor(player.x/S),y=Math.floor(-player.z/S),here=cellAt(x,y),m=base?base.maze:here&&here.maze,mz=base||area.mazes.find(q=>q.maze===m)||{gx:0,gy:0},set=seenSet();
 return {w:area.w,h:area.h,x,y,facing:facing(),outdoors:!!area.outdoors,name:mapName(m.id),X:x-mz.gx*16,Y:y-mz.gy*16,kind:m.wallKind|0,seen:(a,b)=>{if(set.has(a+','+b))return true;const c=cellAt(a,b);if(!c)return false;const t=(area.outdoors?c.maze:m).surfaceTypes[area.outdoors?c.sq.surface:c.sq.floor];return t===10||t===15;},   /* (game) 09cc:2b10: open sky and space are on the map from the start */
  west:mz.gx===0,east:mz.gx*16+16>=area.w,south:mz.gy===0,north:mz.gy*16+16>=area.h,
  cell:(a,b)=>{const c=cellAt(a,b);if(!c||(base&&c.sq.raw===0x8888))return null;const q=c.sq,T=area.outdoors?c.maze:m;return {north:q.north,west:q.west,ground:q.floor,surface:T.surfaceTypes[area.outdoors?q.surface:q.floor],scenery:T.wallTypes[q.env]|0,top:q.raw>>8&255};}};}
/* the corner of Xeen's frame (screens-map.js) */
const inCorner=()=>xeenLayout.mode==='classic'&&!!classic.corner();
function mapCorner(){if(!world||!area||!side||!cellAt(Math.floor(player.x/S),Math.floor(-player.z/S)))return null;const P=play(),o=mapPage();o.asked=!!P.corner;o.eye=!!P.wizardEye;if(SET.map!=='c'){o.asked=false;o.eye=true;}
 /* (game) 09cc:2a57, 2b6b: past the edge of the world every part of a square is 15, by the lists of the map it was left from */
 o.beyond=(x,y)=>{const m=(cellAt(o.x,y)||cellAt(o.x,o.y)||{}).maze;return m?{surface:m.surfaceTypes[15],scenery:m.wallTypes[15]|0,top:15}:null;};
 o.has=(x,y)=>!!cellAt(x,y);return o;}
function toggleMap(){if(classic.on()&&classic.map){if(!game.busy&&!menuOpen())classicly(c=>c.map.map(mapPage));return;}if(!mapKnown()){toast('No one in the party is a Cartographer.');return;}bigMap=!bigMap;}
/* explored squares for the classic map, per map */
const seen=new Map();   /* drawn from the squares kept with the save (play().seen), by side and first map of the area */
const seenId=()=>side.key+':'+area.id;
function seenKey(){return seenId();}
function seenEntry(){const k=seenKey();if(!seen.has(k)||seen.get(k).of!==play()){   /* a loaded or new game brings its own */
  lastSeenSq='';const cv=document.createElement('canvas');cv.width=area.w;cv.height=area.h;const g=cv.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,cv.width,cv.height);const P=play();P.seen=P.seen||{};const had=P.seen[k];const e={set:new Set(),cv,g,of:P};seen.set(k,e);
  if(had){const bits=atob(had);for(let i=0;i<area.w*area.h;i++)if(bits.charCodeAt(i>>3)>>(i&7)&1){const x=i%area.w,y=Math.floor(i/area.w);e.set.add(x+','+y);g.clearRect(x,area.h-1-y,1,1);}}}
 return seen.get(k);}
/* the explored squares of this area, one bit each, for the save */
/* (game) 1b98:55b4: when a map is put away, and when the game is saved, its monsters are written down where they stand, and that is where they are met again */
function keepStood(){if(!world||!world.mons||!area||arena)return;for(const sp of world.mons.values()){const u=sp.userData;if(u.dead||!u.key)continue;const [k,id,i]=u.key.split(':'),P=(sides[k]||{}).play,a=area.mazes.find(m=>m.id===+id),m=a&&a.maze.mob&&a.maze.mob.monsters[+i];if(!P||P!==world.of||!m)continue;
  const x=u.gx-a.gx*16,y=u.gy-a.gy*16,was=P.spawned&&P.spawned.get(u.key)||m;if(was.x!==x||was.y!==y)(P.spawned=P.spawned||new Map()).set(u.key,{id:+id,i:+i,x,y});}}
function keepSeen(){keepStood();if(!side||!area)return;const e=seen.get(seenId()),P=play();if(!e||e.of!==P)return;const b=new Uint8Array(Math.ceil(area.w*area.h/8));for(const q of e.set){const [x,y]=q.split(',').map(Number),i=y*area.w+x;b[i>>3]|=1<<(i&7);}
 let t='';for(const v of b)t+=String.fromCharCode(v);P.seen=P.seen||{};P.seen[seenId()]=btoa(t);}
function seenSet(){return seenEntry().set;}
let lastSeenSq='';function markSeen(){if(!area)return;const gx=Math.floor(player.x/S),gy=Math.floor(-player.z/S),k=seenKey()+':'+gx+','+gy;if(k===lastSeenSq)return;lastSeenSq=k;const e=seenEntry();
 const r=SET.map==='c'?0:1;if(SET.map==='c'&&!mapKnown())return;   /* Classic: only the squares stood on, and only with a Cartographer */
 for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const x=gx+dx,y=gy+dy;if(x<0||y<0||x>=area.w||y>=area.h)continue;e.set.add(x+','+y);e.g.clearRect(x,area.h-1-y,1,1);}}
const rulesReady=XeenRules.load('../rulesets/xeen/').then(bad=>{RULESET.version=Math.max(XeenRules.version('world'),XeenRules.version('swords'));if(bad.length){console.warn(bad.join(' '));$('loadmsg').textContent=bad.join(' ')+' The game uses simpler numbers of ours where they are missing.';}   /* the vanilla ruleset: the game's own numbers */
 /* every attack spell the game has, with the game's own damage (spells we had no entry for become castable too) */
 const D=XeenRules.data.spells;if(!D)return;for(const r of D.spells){const a=r.attack;if(!a||SPELLS[r.name])continue;
  SPELLS[r.name]={school:'',lvl:1,sp:1,[a.targets?'all':'one']:[1,1]};}});
/* a spell's blow: the game's own damage when the ruleset has it (fixed, or a..b per level of the caster; Elemental Storm and
   Prismatic Light pick their kind at random), otherwise dice of ours (ours). kind < 7 are plain damage; higher kinds are special
   (sleep, death, undead, distortion), done our way (ours). */
/* ---------- how monsters take spells and blows, by the game's rules ----------
   each monster has resistances (fire, electricity, cold, poison, energy, magic, physical; 100 = immune) and a place in the game's list:
   the later in the list, the likelier its saving throw (a roll of 1..50+place at or under its place). kinds: 1 animal, 2 insect, 3 humanoid, 4 undead, 5 golem, 6 dragon */
const RES_OF={2:0,3:1,4:2,5:3,6:4,1:5,0:6};   /* damage kind -> place in the resist list */
function resisted(st,kind,dmg){const i=RES_OF[kind],r=i===undefined||!st||!st.resist?0:st.resist[i]|0;return r>=100?0:Math.floor(dmg*(100-r)/100);}
const monSave=st=>{const k=st&&st.index|0;return 1+Math.floor(Math.random()*(50+k))<=k;};
const LIVING=st=>st.kind===1||st.kind===3;
/* the special spells (kinds 7 and up): who they work on and what they do. hold: the monster loses its goes until it makes a saving throw (sleep also ends with a blow) */
const SPECIAL_KIND={7:{on:LIVING,save:1,hold:1,asleep:1,text:'falls asleep',short:'asleep'},          // Sleep
 8:{on:LIVING,dmg:st=>50,text:'is struck by death'},                                       // Finger of Death (up to 50)
 9:{on:st=>st.kind===4,dmg:(st,f)=>f.hp,text:'is banished'},                                     // Holy Word: the undead
 10:{on:()=>true,dmg:(st,f)=>Math.max(1,Math.floor(f.hp/2)),text:'is crushed by the distortion'},  // Mass Distortion: half its hit points
 11:{on:st=>st.kind===4,dmg:()=>25,text:'is seared'},                                             // Turn Undead
 12:{on:LIVING,save:1,hold:1,text:'is tamed',short:'tamed'},                                      // Beast Master
 13:{on:st=>st.kind===6,save:1,hold:1,asleep:1,deep:1,text:'falls asleep',short:'asleep'},               // Dragon Sleep
 14:{on:st=>st.kind===5,dmg:()=>100,text:'grinds to a halt'},                                     // Golem Stopper
 15:{on:LIVING,save:1,hold:1,text:'is hypnotized',short:'hypnotized'},                            // Hypnotize
 16:{on:st=>st.kind===2,dmg:()=>25,text:'chokes on the spray'},                                   // Insect Spray
 17:{kind:5,dmg:()=>10},                                                                          // Poison Volley: poison arrows
 18:{kind:1,dmg:()=>8}};                                                                          // Magic Arrow: 8, magic
function spellAttack(n,m){const sp=SPELLS[n]||{},r=rulesSpell(n),a=r&&r.attack,lv=m?levelOf(m):1;
 if(!a){const roll=()=>dice(sp.all||sp.one||[1,6]);return {all:!!sp.all,roll,hit:()=>({dmg:roll()})};}
 const hitBy=h=>(st,f)=>{const r=h(st,f);return r.dmg&&st&&XeenFightRules.sourceGuard(side.key,st.index)?{dmg:0,text:'is unharmed',short:'immune'}:r;};if(a.kind===17&&rulesOn()){const V=volley(a.damage||10),h=V.hit;V.hit=hitBy(h);return V;}
 const roll=()=>a.per_level?(a.per_level[0]+Math.floor(Math.random()*(a.per_level[1]-a.per_level[0]+1)))*lv:(a.damage||0);
 /* hit(st, foe): what the spell does to one monster: {dmg, held, asleep, text, short} */
 const hit=(st,f)=>{st=st||{};const res=st.resist||[];f=f||{hp:st.hp||1};
  if(res[5]&&res[5]>Math.floor(Math.random()*(100+lv))+1)return {dmg:0,text:'shrugs off the spell',short:'resists'};   /* magic resistance turns the whole spell */
  let kind=a.kind;if(kind<0&&a.kind_random)kind=a.kind_random[0]+Math.floor(Math.random()*(a.kind_random[1]-a.kind_random[0]+1));
  const X=SPECIAL_KIND[kind];
  if(X&&!X.kind){if(!X.on(st)||(X.save&&monSave(st)))return {dmg:0,text:'is unaffected',short:'no effect'};
   if(X.hold)return {dmg:0,held:20,asleep:!!X.asleep,deep:!!X.deep,text:X.text,short:X.short};
   let d=X.dmg(st,f);if(kind===8)d=Math.min(f.hp,d);if(monSave(st))d=(kind===8||kind===10)?5:d;return {dmg:Math.max(0,d),text:X.text};}
  let d=X?X.dmg():roll();if(X)kind=X.kind;
  if(monSave(st))d=Math.floor(d/2);d=resisted(st,kind,d);   /* a saving throw halves it; resistance takes its share */
  return d>0?{dmg:d}:{dmg:0,text:'is unharmed',short:'immune'};};
 return {all:a.targets>0,far:a.targets>1,roll,hit:hitBy(hit)};}
/* what a monster's attack does to a hero, by the game's rule (fight-rules.js) */
const shieldOf=(m,blocking,scale)=>({rnd:smithRnd,ac:armourClass(m),level:(m.level|0)+(m.levelTemp|0),luck:()=>luckSave(m,0),resists:k=>luckSave(m,k),guard:k=>buff(k),shield:buff('shield'),blocking,scale});
function monsterStrike(st,m,blocking,scale){let d=0;for(const b of XeenFightRules.strike(st,m,shieldOf(m,blocking,scale))){d+=b.dmg;if(b.special){const t=XeenFightRules.brings(m,b.special);if(t&&CONDS[t])toast(m.name+' is '+CONDS[t]+'!');}}return d;}
/* which kind of harm a spell does, 0 to 18 */
const harmOf=n=>{const a=(rulesSpell(n)||{}).attack;return a&&a.kind>=0&&a.kind<19?a.kind:1;};
const combat=XeenCombat.create({heroesShown:()=>!!(xeenLayout.phone&&xeenLayout.phone.on()),standing,harmOf,monsterStrike,noteFight:()=>notePos(true),onOne:XeenSpells.ON_ONE,onAll:XeenSpells.ON_ALL,gone:XeenHealth.gone,casterNow,hurtHero,S,player,game,play,choose,toast,roll,knownSpells,castInFight,hurtFoe,playAttack,partyFalls,weaponDie,weaponRoll,armourClass,spCost,payFor,castWorld,buff,afflict,canAct,spellAttack,resisted,monSave,heroBlow:(m,f,w)=>heroBlow(m,f.st,f.sp&&f.sp.userData.held>0,w),gameRules:()=>rulesOn(),rand:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),wallBetween,groundY,chase,camera,scene,
 viewRect:()=>window.xeenLayout?xeenLayout.viewRect():{x:0,y:0,w:innerWidth,h:innerHeight},shown:()=>$('load').style.display==='none'&&!!world,
 spells:()=>SPELLS,dice,sound:(n,v)=>snd.play(n,v),faceOf:m=>window.xeenLayout?xeenLayout.face(m):null,heroHurt:(m,d)=>{if(window.xeenLayout)xeenLayout.hurt(m,d);},
 bowDie:m=>{const b=(m.gear||[]).find(g=>g.cat==='weapons'&&g.worn===4);return b?(WEAPON_DIE[b.id-1]||6)+(b.bonus||0):0;},
 get world(){return world;},get area(){return area;},set:k=>SET[k],stepping:()=>SET.move==='c'&&!player.fly,cancelStep:()=>{if(stepAnim&&stepAnim.yaw!==undefined)stepAnim=null;},moving:()=>!!(stepAnim||keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||keys.KeyQ||keys.KeyE||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||keys.Tfwd||keys.Tback||keys.Tleft||keys.Tright||keys.Ttl||keys.Ttr),
 halfFov:()=>Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect),marker:$('hit'),hud:$('cbt'),
 /* running away: one square straight away from one of the monsters upon the party, walked like any other step. From a monster at a corner it is a step across,
    and one of the two ways round has to be open all the way. Null when there is nowhere to go */
 runWay:list=>{const px=Math.floor(player.x/S),py=Math.floor(-player.z/S),free=(x,y)=>canStand(x,y)&&![...world.mons.values()].some(q=>q.visible&&!q.userData.dead&&q.userData.gx===x&&q.userData.gy===y),step=(ax,ay,bx,by)=>!wallBetween(ax,ay,bx,by)&&!wayOut(ax,ay,bx,by)&&free(bx,by);
  for(const sp of list){let dx=Math.sign(px-sp.userData.gx),dy=Math.sign(py-sp.userData.gy);if(!dx&&!dy)[dx,dy]=[[0,-1],[-1,0],[0,1],[1,0]][facing()];const x=px+dx,y=py+dy;if(!free(x,y))continue;
   if(!dx||!dy?step(px,py,x,y):(step(px,py,x,py)&&step(x,py,x,y))||(step(px,py,px,y)&&step(px,y,x,y)))return [x,y];}return null;},
 runTo:([x,y])=>{player.x=(x+.5)*S;player.z=-(y+.5)*S;player.y=groundY(player.x,player.z)+build3d.eye;monTick=XeenClock.now()+2500;}});
const fights=XeenFightWorld.create({spots:()=>XeenClassicView.spots({x:Math.floor(player.x/S),y:Math.floor(-player.z/S),facing:facing(),outdoors:!!area.outdoors,square:(a,b)=>{const c=cellAt(a,b);return c?c.sq:null;}}),fx:adlib,fly:async L=>{game.flying=L;flat.again();if(L)await new Promise(r=>XeenClock.later(r,110));},S,player,game,play,world:()=>world,facing,side:()=>side.key,mapId:()=>{const c=hereMaze();return c?c.id:0;},screen:()=>classic.fight,wallBetween,moveMonster,monSave,remove:removeFoe,lies:classicFights,flags:flagsMigrated,keep:g=>{const P=play(),it={name:gearName(g),g,level:1};(P.pack=P.pack||[]).push(it);return it.name;},heroBlow,weaponDie,shieldOf,hurtHero,spellAttack,castOnOne,castWorld,payFor,onOne:XeenSpells.ON_ONE,onAll:XeenSpells.ON_ALL,spells:()=>SPELLS,
 free:freely,has:n=>!!getArt(n),kindOf:n=>{const a=(rulesSpell(n)||{}).attack;return a&&a.kind>=0&&a.kind<7?[0,6,1,2,3,4,5][a.kind]:6;},harmOf,lookOf:sp=>{const u=sp.userData;return u.anim?monsterLook(u,u.anim,flat.beat,XeenClock.now()):0;},behind:()=>flat.px,sound:n=>{if(n)snd.play(n);},toast,passTime,partyFalls,save:saveGame,noteFight:()=>notePos(true),draw:()=>{if(window.xeenLayout)xeenLayout.draw(true);},panelSays,after:()=>{if(!game.busy){game.lastKey='';checkEvents();}},
 receive:v=>{const b=game.busy;game.busy=false;try{return give(0x15,v);}finally{game.busy=b;}},   /* into the party's hands, not among a script's finds */
 specialName:v=>specialName(v)||'',
 runChance:()=>{const c=hereMaze();return c&&c.locks?c.locks.run|0:0;},turnBy:d=>{player.yaw-=d*Math.PI/2;snapToSquare();game.lastKey=game.lastSq+':'+facing();},flee:()=>{const r=runSpot();if(r){teleport(r.id,r.x,r.y);snapToSquare();}monAt='';}});
{const mm=combat.attack;combat.attack=(...a)=>classicFights()?fights.shoot():mm(...a);const esc0=combat.escape;combat.escape=()=>{fights.escape();esc0();};}
// ---------- each frame ----------
let last=XeenClock.now();
/* a key tapped and let go between two frames still counts, however slow the device: it stays down for the next one */
const fresh=new Set(),late=new Set(),drop=new Set();function letGo(c){if(keys[c])part[c]=(part[c]||0)+Math.max(0,when()-Math.max(last,since[c]===undefined?last:since[c]));delete since[c];if(fresh.has(c))late.add(c);else keys[c]=false;}
/* how long each key was really down within the frame now being made, in ms, by the time of the press itself: a slow device sees keys late, and a short press must
   not become a long one. A press shorter than that still counts for a moment */
const since={};let part={};const when=()=>{const e=window.event;return e&&e.timeStamp>0&&!e.rabpad?XeenClock.at(e.timeStamp):XeenClock.now();};
function goDown(c){since[c]=when();delete part[c];}
function downFor(c,t,ms){if(part[c]!==undefined&&(drop.has(c)||!keys[c]))return Math.min(ms,Math.max(16,part[c]));return keys[c]?Math.min(ms,since[c]===undefined?ms:Math.max(16,t-since[c])):0;}
/* one frame is at most a tenth of a second of game time (clock.js), for the party and for all that is against it: down to ten pictures a second everything goes at its
   full speed, and below that the whole world slows down together. The party's way is walked in steps of a twentieth, so that it meets every wall, shore and square.
   A new square ends the frame's walk, for what lies there comes first: what is left of the way is walked in the next one */
const STEP=.05,MOST=.1;let owed=[];
const spot=()=>Math.floor(player.x/S)+','+Math.floor(player.z/S);
function walk(el,t){const ms=el*1000,down=(...k)=>Math.max(...k.map(c=>downFor(c,t,ms)))/ms;
 owed.push({T:el,run:keys.ShiftLeft||game.run?9:5,f:down('KeyW','ArrowUp','Tfwd')-down('KeyS','ArrowDown','Tback'),s:down('KeyD','Tright')-down('KeyA','Tleft'),turn:down('ArrowLeft','KeyQ','Ttl')-down('ArrowRight','KeyE','Ttr')});
 while(owed.reduce((n,o)=>n+o.T,0)>MOST*1.5)owed.shift();const at=spot(),w=world;
 while(owed.length){const o=owed[0];if(!(o.f||o.s||o.turn)){owed.shift();continue;}const n=Math.ceil(o.T/STEP-1e-6),h=o.T/n;o.T-=h;if(o.T<1e-6)owed.shift();
  player.yaw+=2.2*h*o.turn;if(o.f||o.s){const sn=Math.sin(player.yaw),cs=Math.cos(player.yaw),sp=o.run*(player.fly?2:1)*h;tryMove((-sn*o.f+cs*o.s)*sp,(-cs*o.f-sn*o.s)*sp);}
  if(game.busy||world!==w){owed=[];break;}if(spot()!==at)break;}}
let owedStep=0;
function stepWalk(el,free){el=Math.min(MOST*1.5,el+owedStep);owedStep=0;const untap=()=>{for(const c of drop)keys[c]=false;};if(el<=.025){stepMove(el,free);untap();return;}
 /* a long frame: each step to its very end, and a sixtieth of a second between two, as on a quick device. A tap is one step, however long the frame */
 const at=spot();while(el>1e-6){const a=stepAnim,h=a?Math.min(STEP,el,(1-a.t)*a.d+1e-6):Math.min(el,1/60);stepMove(h,free&&!game.busy);el-=h;untap();if(!a&&!stepAnim)break;if(spot()!==at){owedStep=el;break;}}}
function taps(){for(const c of drop)keys[c]=false;drop.clear();for(const c of late)drop.add(c);late.clear();fresh.clear();}
function frame(){XeenClock.frame(world&&!opening.player.on?MOST*1000:0);const t=XeenClock.now();
 if(XeenClock.held){last=t;part={};owed=[];owedStep=0;if(performance.now()<showUntil&&world&&!opening.player.on){camera.position.set(player.x,player.y,player.z);camera.rotation.set(player.pitch,player.yaw,0,'YXZ');applyLight(t);if(!flat.frame())renderWorld(0);drawMini();}return;}   /* the Rabblings menu is open: nothing moves */
 if(!game.busy&&!menuOpen())settings.settle();taps();if(opening.player.on){last=t;return;}   /* a film covers the world */
 const dt=Math.max(1e-4,Math.min(MOST,(t-last)/1000));last=t;if(!world){ripples.length=0;renderWorld(0);return;}
 if(game.busy){for(const k in keys)keys[k]=false;part={};owed=[];owedStep=0;}
 const stepping=SET.move==='c'&&!player.fly;
 if(combat.frame(dt)){}else if(stepping){owed=[];stepWalk(dt,!game.busy);}else walk(dt,t);part={};
 if(SET.look==='c')player.pitch=0;turnSky();roofOrSky();applyLight(t);markSeen();if(artPending&&!game.busy)applySet('art');if(wearPending&&!game.busy)applySet('wear');
 if(player.fly){const sp=(keys.ShiftLeft||game.run?18:10)*dt;if(keys.Space)player.y+=sp;if(keys.KeyC)player.y-=sp;}
 else{const gy=groundY(player.x,player.z)+build3d.eye;player.y+=(gy-player.y)*Math.min(1,dt*12);}
 camera.position.set(player.x,player.y,player.z);camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
 if(game.tired&&!game.busy&&classic.on()&&!menuOpen()){game.tired=false;game.busy=true;classicNote(classic.H.word('The Party needs rest',XeenOurs.tired)).finally(()=>{game.busy=false;});}
 updateFacing();updateAnim(t);build3d.standUp();updateMonsters(t);if(!flat.frame())renderWorld(dt);drawMini();checkEvents();
 const gx=Math.floor(player.x/S),gy=Math.floor(-player.z/S),c=cellAt(gx,gy);
 $('info').textContent=c?`map ${c.maze.id}  square ${c.lx},${c.ly}  walls N${c.sq.north} E${c.sq.east} S${c.sq.south} W${c.sq.west}  flags ${c.sq.flags}`:'outside the map';}
runFrames(frame);
/* Classic's window on the world, painted as the original does (view-classic.js): what stands where, for the page's world */
/* a special monster's colours, or for a moment a spell's (view-classic.js) */
function monsterLook(u,A,beat,t){const C=XeenClassicView,g=u.glow;if(g){const k=Math.floor((t-g.from)/110);if(k<8)return C.lookOf(C.STRUCK[g.kind]||0,k,true);u.glow=null;}return u.stats.look?C.lookOf(u.stats.look,Math.floor(beat+A.phase)):0;}
/* (game) 09cc:18fa: while a chest is being emptied its pictures 1 to 4 go round, one a beat */
const chestFrame=beat=>{const c=game.chest;if(c.from===null)c.from=beat;return 1+((beat-c.from)&3);};
XeenWays.create({screen:()=>{if($('load').style.display!=='none')return null;const s=opening.player.on?opening.player.screen:classic.screen;return s.on?s:null;},film:()=>opening.player.on,busy:()=>boxUp()||!!document.querySelector('.rab-menu:not([hidden])')});   /* a way on and back by hand, for windows the original leaves by a key alone */
const flatScene=beat=>{const m=hereMaze()||{id:0,style:'town',wallTypes:[],surfaceTypes:[]},x=Math.floor(player.x/S),y=Math.floor(-player.z/S),clouds=side.key==='clouds',id=m.id,mine=area.outdoors?area.mazes.filter(a=>a.maze===m):area.mazes;
 const odd=!clouds&&(id>=53&&id<=88&&id!==73||id>=113&&id<=120||[125,126,128,129].includes(id)),out=area.outdoors?15:clouds?(id>=25&&id<=27?7:0):odd?6:0,things=[],hung=[],monsters=[];
 for(const a of mine){const mob=a.maze.mob;if(!mob)continue;const X=a.gx*16,Y=a.gy*16;
  for(const o of mob.objects){let n=mob.objectSprites[o.i];const c=game.chest,lit=!!c&&(n===c.id||(c.empty&&n===c.e.val))&&X+o.x===x&&Y+o.y===y;if(lit)n=c.id;if(n!==undefined&&o.x>-100)things.push({x:X+o.x,y:Y+o.y,id:n,file:objFile(n),dir:o.dir&3,frame:lit?chestFrame(beat):undefined});}
  for(const o of mob.wallItems){const n=mob.wallSprites[o.i];if(n!==undefined)hung.push({x:X+o.x,y:Y+o.y,dir:o.dir&3,id:n,file:String(n).padStart(3,'0')+'.pic'});}}
 const t=XeenClock.now();for(const sp of world.mons?[...world.mons.values()].sort((a,b)=>a.userData.n-b.userData.n):[]){const u=sp.userData,A=u.anim;if(!(sp.visible||u.waits)||u.dead||!A)continue;const att=A.att&&t<A.att.until,hurt=!att&&u.hurtUntil>t&&side.art.some(x=>x.get(A.file.replace(/\.mon$/,'.att')));
  monsters.push({x:u.gx,y:u.gy,bobs:u.stats.flying,file:att?A.att.file:hurt?A.file.replace(/\.mon$/,'.att'):A.file,frame:hurt?3:att?Math.min(A.att.n-1,Math.floor((t-A.att.from)/110)):XeenFightRules.picture(A.n,XeenFightRules.stands(u,Math.floor(beat+A.phase)),u.stats.sways),look:monsterLook(u,A,beat,t)});}
 return {x,y,facing:facing(),side:side.key,tick:beat,odd:(game.steps|0)+(game.turns|0),spun:game.turns|0,dark:SET.light==='c'&&inTheDark(),sky:skyFile(),own:!classicFights(),open:!!doorway,beyond:()=>out,things,hung,monsters,flying:game.flying,moves:clouds||lent('t')?'clouds.dat':'dark.dat',swings:clouds||lent('p')?'xeenpic.dat':'darkpic.dat',
  noHorizon:side.key==='swords'||(clouds?id>=25&&id<=27:id>=89&&id<=112||id===128||id===129),map:{id,style:m.style,outdoors:!!area.outdoors,walls:m.wallTypes,ground:m.surfaceTypes},square:(a,b)=>{const c=cellAt(a,b);return c?c.sq:null;}};};
const flat=XeenClassicView.stage({host:$('view'),rect:()=>xeenLayout.viewRect(),on:()=>!!world&&!!side&&world.classic&&classicView()&&!player.fly&&$('load').style.display==='none',scene:flatScene,pal:()=>pal,art:getArt,
 key:()=>[area.id,artMode,swinging()].join(':'),grow:c=>artMode==='orig'?c:artMode==='up4'?upscale2x(upscale2x(c)):upscale2x(c)});
/* monsters in the middle of a blow: their pictures change between two beats */
function swinging(){let n=0;for(const sp of world.mons?world.mons.values():[])if(sp.userData.anim&&sp.userData.anim.att)n++;return n;}

// ---------- controls ----------
$('area').onchange=e=>{const [k,i]=e.target.value.split(':');const from=side&&advOf(side.key);if(from&&from!==advOf(k))saveGame();stopEvents();if(side&&side.key===k)pickArea(+i);else pickSide(k,+i);
 if(from&&from!==advOf(k)){startParty();if(!offered.has(advOf(k)))offerContinue();}};
try{xeenLayout.set(SET.screen==='c'?'classic':'wide');}catch(e){console.error(e);}   /* odd saved settings must not stop the game starting */
artMode=SET.art==='c'?'orig':(SET.artMode&&SET.artMode!=='orig'?SET.artMode:'up2');wear=SET.wear==='r'?SET.wearMix||{}:null;made=true;$('backin').onclick=()=>{$('load').style.display='none';};

RabSkin.apply();
window.lab={flat,music,adlib,goToMaze,fights,moveMonster,seenSet,mapName,rulesOn,useHere,guildOffer,guildPrice,armourClass,get side(){return side;},combat,townService,saveGame,readSave,offerContinue,choose,rest,knownSpells,SPELLS,startFight,updateMonsters,play,showParty,startParty,stopEvents,game,teleport,mazeEvents,checkEvents,facing,tryMove,missingArt,setFov:f=>{camera.fov=f;camera.updateProjectionMatrix();},camera,enter,takeFiles,get sides(){return sides;},get area(){return area;},get world(){return world;},player,pickArea,pickSide,setArt:v=>{SET.art=v==='orig'?'c':'r';if(v!=='orig')SET.artMode=v;applySet('art');},
 stats:()=>({meshes:world?world.root.children.length:0,things:world?world.things:0,tris:(()=>{let n=0;world&&world.root.traverse(o=>{if(o.geometry&&o.geometry.attributes.position)n+=o.geometry.attributes.position.count/3;});return n;})()})};
