// ---------- the lab's front page: title, music, intro, making heroes, choosing the party ----------
'use strict';
const GN=ROA1GEN,IN=ROA1INTRO;
const KEEP=/^(DSAGEN\.DAT|INTRODAT\.(DIR|VOL)|SAMPLE\.AD|[A-Z]+\.XMI|GEN\.EXE|SPEECH\.DAT)$/;   // SPEECH.DAT: Star Trail's, for the spoken spells option      // read by openFiles() into G.extra
let genTables,genFiles,genWords;
function generator(){if(genTables!==undefined)return genTables;genTables=null;try{const x=G.extra||{};if(x['GEN.EXE']&&x['DSAGEN.DAT']){genFiles=GN.openFiles(x['DSAGEN.DAT']);genWords=R.readTexts(genFiles.get('E_GENTXT')).map(s=>pretty(s));genTables=GN.findGen(x['GEN.EXE']);}}catch(e){$('err').textContent='The hero generator could not be read: '+e.message;}return genTables;}

// ---------- music ----------
const jukebox={name:null,ctx:null,gain:null,stop:null,sounds:null};
const musicOn=()=>$('music').checked;
const songFile=n=>{const x=G.extra||{};if(n==='GEN.XMI'){generator();return genFiles&&genFiles.get(n);}return x[n]||G.arc&&G.arc.get(n)||null;};
// Plays a song from the start and again and again (or once); the same song goes on undisturbed. The shared Rabblings
// sound (audio/opl.js, audio/miles.js, audio/mixer.js) plays it, the same chip and driver as Star Trail's.
const MIX=RabMixer.create();addEventListener('pointerdown',()=>MIX.unlock(),{capture:true});addEventListener('keydown',()=>MIX.unlock(),{capture:true});
let bankSet=false;
function playSong(name,{once=false}={}){if(jukebox.name===name)return;stopSong();jukebox.name=name;if(!musicOn())return;
  try{const b=songFile(name);if(!b||!b.length)return;
    if(!bankSet){const ad=(G.extra||{})['SAMPLE.AD']||G.arc.get('SAMPLE.AD');MIX.setBank(RabMiles.readBank(ad));bankSet=true;}
    MIX.setVolume(+$('volume').value/100);MIX.unlock();MIX.music(name,b,true,once);}catch(e){console.warn('music',e);}}
function stopSong(){MIX.stopMusic();jukebox.name=null;}
$('music').onchange=()=>{const n=jukebox.name;stopSong();if(musicOn())playSong(n||songHere());else jukebox.name=null;};
$('volume').oninput=()=>MIX.setVolume(+$('volume').value/100);
// Browsers let a page play only after a click or a key
// What belongs to the place the party is in
const HOUSE_SONGS={temple:'TEMPLE.XMI',inn:'INN.XMI',tavern:'TERMS.XMI',shop:'TERMS.XMI',healer:'HEALER.XMI',smith:'SMITH.XMI'};
// The sheet of a hero has its own song until the party walks on
const sheetAt={on:false,at:''};const spot=()=>[G.kind,G.x,G.y,G.dir].join();
new MutationObserver(()=>{sheetAt.on=!$('hero').hidden;sheetAt.at=spot();}).observe($('hero'),{attributes:true,attributeFilter:['hidden']});
const reading=()=>sheetAt.on&&!$('hero').hidden&&sheetAt.at===spot();
function songHere(){if(!$('front').hidden)return 'DSA.XMI';if(!$('maker').hidden)return 'GEN.XMI';if(BF)return 'COMBAT.XMI';if(reading()&&$('scene').hidden)return 'SUMMARY.XMI';if(!$('place').hidden&&here)return HOUSE_SONGS[here.kind]||'TERMS.XMI';if(!$('scene').hidden)return jukebox.name||null;return G.kind==='dungeon'?'DUNGEON.XMI':'THORWAL.XMI';}
setInterval(()=>{if(!G.arc||!$('film').hidden)return;const n=songHere();if(n&&n!==jukebox.name)playSong(n);},300);

// ---------- the title ----------
const paint=(canvas,p)=>{canvas.width=p.w;canvas.height=p.h;canvas.getContext('2d').putImageData(new ImageData(R.toRGBA(p),p.w,p.h),0,0);};
function titlePicture(){generator();const b=genFiles&&genFiles.get('ROALOGUS.DAT');if(!b)return null;const p=R.unpack(b),palette=new Uint8Array(768);if(!p||p.length<320*140+770)return null;R.setColours(palette,0,p.slice(320*140+2,320*140+770));return {w:320,h:140,pixels:p.slice(0,320*140),palette};}
const PANELS=['front','maker','chooser','film'];
function only(id){for(const p of PANELS)$(p).hidden=p!==id;document.body.classList.toggle('front',!!id);if(!id){$('game').hidden=false;}}
function openFront(){const p=titlePicture();if(p)paint($('titleart'),p);else $('titleart').hidden=true;only('front');$('goon').hidden=!localStorage.getItem('roa1lab');$('makehero').hidden=!generator();$('watch').hidden=!(G.extra||{})['INTRODAT.VOL'];$('ownstart').hidden=!G.start;$('backgame').hidden=!openFront.played;$('titleart').scrollIntoView({block:'nearest'});}
const begin=()=>{openFront.played=true;only(null);S.won=S.won||{};enter('town',NEW_GAME.town,NEW_GAME);const temple=G.map.places.find(p=>p.kind==='temple'&&p.x===G.x&&p.y===G.y-1);if(temple){G.dir=0;visit(temple);}$('view').focus({preventScroll:true});};
$('ownstart').onclick=()=>{leave();endScene();startParty('start');begin();};
$('goon').onclick=()=>{openFront.played=true;only(null);$('loadbtn').onclick();};
$('backgame').onclick=()=>{only(null);draw();};
$('titlebtn').onclick=()=>{if(telling()||BF)return say('Not now.');leave();openFront();};
$('makehero').onclick=()=>openMaker();
$('watch').onclick=()=>void watchIntro();
$('partybtn').onclick=()=>openChooser(null);
document.addEventListener('labtools',()=>{});
$('labtools').onchange=()=>document.body.classList.toggle('lab',$('labtools').checked);

// ---------- the intro ----------
async function watchIntro(){let disk;try{disk=IN.openDisk(G.extra['INTRODAT.DIR'],G.extra['INTRODAT.VOL']);}catch(e){$('err').textContent='The intro could not be read: '+e.message;return;}
  only('film');const c=$('filmart');c.width=IN.WIDTH;c.height=IN.HEIGHT;const run={stop:false},g=c.getContext('2d');$('filmskip').onclick=()=>{run.stop=true;};const key=e=>{if(e.key==='Escape'||e.key===' '||e.key==='Enter'){run.stop=true;e.preventDefault();}};addEventListener('keydown',key);c.scrollIntoView({block:'nearest'});
  const film=IN.film(disk,R.toRGBA);let from=performance.now(),song='';
  await new Promise(done=>{const tick=()=>{const t=(performance.now()-from)/1000*(+$('filmspeed').value||1),f=run.stop?null:film.at(t);if(!f){done();return;}if(f.song!==song){song=f.song;if(song)playSong(song,{once:true});else stopSong();}g.putImageData(new ImageData(f.rgba,IN.WIDTH,IN.HEIGHT),0,0);setTimeout(tick,40);};tick();});
  removeEventListener('keydown',key);openFront();}

// ---------- the heroes who wait ----------
// Kept in this browser as the game's own hero files
const waiting={list(){try{return JSON.parse(localStorage.getItem('roa1heroes')||'[]').map(s=>R.readHero(Uint8Array.from(atob(s),c=>c.charCodeAt(0))));}catch(e){return [];}},
  save(L){try{localStorage.setItem('roa1heroes',JSON.stringify(L.map(h=>{let s='';for(const v of GN.writeHero(h))s+=String.fromCharCode(v);return btoa(s);})));return true;}catch(e){return false;}},
  put(h){const L=this.list().filter(v=>v.name!==h.name);L.push(h);return this.save(L);},drop(n){this.save(this.list().filter(h=>h.name!==n));}};
const words=()=>{generator();return genWords||[];};
const faceOf=h=>h.portrait&&h.portrait.pixels||heads.get(h.name)&&heads.get(h.name).pixels||null;
function faceCanvas(h,size=48){const c=document.createElement('canvas'),px=faceOf(h);c.width=c.height=32;c.style.width=c.style.height=size+'px';if(px)c.getContext('2d').putImageData(new ImageData(R.toRGBA({w:32,h:32,pixels:px,palette:headColours()}),32,32),0,0);return c;}
function download(h){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([GN.writeHero({...h,portrait:h.portrait||{pixels:faceOf(h)||new Uint8Array(1024)}})]));a.download=h.name.replace(/[^A-Z0-9]/gi,'').slice(0,8).toUpperCase()+'.CHR';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
// Six at most. temple: the party stands in a temple and swaps people; otherwise a new game begins with those chosen
function openChooser(temple){const mine=temple?S.heroes.filter(h=>!h.npc&&!h.gone):[],all=[...mine.map(h=>({h,where:'party'}))];for(const h of waiting.list())if(!all.some(a=>a.h.name===h.name))all.push({h,where:'waiting'});for(const h of G.heroes)if(!all.some(a=>a.h.name===h.name))all.push({h,where:'made'});
  const picked=new Set(mine.map(h=>h.name));only('chooser');const show=()=>{$('chtitle').textContent=(temple?'Who travels on? ':'Choose the party. ')+picked.size+' of 6';const box=$('chlist');box.innerHTML='';
    for(const {h,where} of all){const d=document.createElement('div');d.className='card'+(picked.has(h.name)?' on':'');const t=document.createElement('div');t.innerHTML='<b>'+esc(h.alias||h.name)+'</b><br>'+esc(className(h))+', level '+h.level+'<br>Life '+h.lifeMax+(h.astralMax?', astral '+h.astralMax:'')+(h.dead?'<br>Dead':'');const b=document.createElement('button');b.textContent=picked.has(h.name)?'Leave here':'Take along';b.disabled=!picked.has(h.name)&&picked.size>=6||h.dead;b.onclick=()=>{picked.has(h.name)?picked.delete(h.name):picked.add(h.name);show();};d.append(faceCanvas(h),t,b);
      const f=document.createElement('button');f.textContent='Save as .CHR';f.onclick=()=>download(h);d.append(f);if(where==='waiting'){const x=document.createElement('button');x.textContent='Delete';x.onclick=()=>{if(x.dataset.sure){waiting.drop(h.name);all.splice(all.findIndex(a=>a.h===h),1);picked.delete(h.name);show();}else{x.dataset.sure=1;x.textContent='Really delete?';}};d.append(x);}box.append(d);}
    if(!all.length)box.innerHTML='<p>No heroes yet. Make some with the generator.</p>';$('chgo').disabled=!picked.size;};
  show();$('chgo').textContent=temple?'Go on':'Start the game';$('chmake').hidden=!!temple||!generator();$('chback').onclick=()=>{if(temple){only(null);}else openFront();};
  $('chgo').onclick=()=>{const chosen=all.filter(a=>picked.has(a.h.name));
    if(temple){for(const a of all)if(a.where==='party'&&!picked.has(a.h.name)){waiting.put({...a.h,portrait:{pixels:faceOf(a.h)||new Uint8Array(1024)}});S.heroes.splice(S.heroes.indexOf(a.h),1);}for(const a of chosen)if(a.where!=='party'){const h=bring(a.h);waiting.drop(a.h.name);const at=S.heroes.findIndex(v=>v.npc);S.heroes.splice(at<0?S.heroes.length:at,0,h);h.group=S.group||0;}only(null);drawParty();return;}
    leave();endScene();startParty('nobody');S.heroes=chosen.map(a=>bring(a.h));begin();};}
// A hero joins: the first time the temple gives the things of the trade
function bring(h){if(faceOf(h))heads.set(h.name,{w:32,h:32,pixels:faceOf(h)});const c=JSON.parse(JSON.stringify({...h,portrait:null}));P.equip(c,T.kit,items);return c;}
$('chmake').onclick=()=>openMaker();

let gen=null;          // the sheet the generator is filling, see roa1maker.js
Object.assign(window.lab,{openFront,openChooser,waiting,playSong,stopSong,jukebox,watchIntro,get gen(){return gen;}});
