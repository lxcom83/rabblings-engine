/* Rabblings Engine: a game's loading screen, shared by every game (Master Rules, "The loading screen"). Our own code.
   Everything a player chooses before a game starts is on this one screen. Step 1, load your game: a folder picker, a file picker and drag-and-drop, a zip or .rar as well as a folder (import/zip.js, rar.js; one zip may hold several games), more than one go, and a list per
   title of the files it needs, found or missing. Step 2, load mods for this game: optional and skippable in one click.
   Step 3, choose how to play: one toggle between Original and Rabblings (the two ends of the Classic / Rabblings slider),
   with a note that it can be changed at any time in the game from the Rabblings badge.
   Remembered folders (lib/gamefolders.js, where the browser allows it) come first in both steps.

     RabLoad.create({
       box,                      the element to draw in
       game,                     the game's short name (for remembered folders)
       titles: [{id, name, needs:[name | [alternatives]], note}],   names match file names in any folder, any case;
                                 '*.EXT' matches any file ending so
       accept,                   the file picker's accept list, e.g. '.gog,.iso,.cue,.bin'
       ruleset: {version, files},  for the mod loader's checks
       start: 'Start',           the button's words
       about: {status, bring, buy:{label, href}},   optional: how far the game has come, what to bring and where to buy it
                                 (buy left out means no licensed seller could be found)
       rules: 'doom' | ['xeen', 'xeen-swords'],   optional: the game's ruleset folders under rulesets/; a Rules button
                                 then downloads them as one zip (our own YAML and READMEs only, listed in rulesets/index.json)
       rulesBase: '../rulesets/', where those folders are, from the page
       how: {mode() -> 'c'|'r'|'mix', set('c'|'r')},   optional: the game's Classic / Rabblings setting (RabOptions.game gives both);
                                 left out, the screen says the game has no Rabblings features yet
       together: true,           optional: the titles load together (no choosing between them); any one ready is enough
       mods: false, modsNote,    optional: this game does not read the MODS layout yet; Step 2 says so in modsNote
       discSkip: /regex/,        optional: disc paths passed over (e.g. the install folders' other languages)
       discs: true,              optional: a CD image (.iso, .gog, .bin, .img, .nrg; a .cue is passed over for its .bin),
                                 dropped or chosen on its own or inside a zip, is opened here (import/iso.js) and read like a
                                 folder, nothing copied out of it until the game reads a file; where the disc holds the same
                                 name more than once (a language's copies), the one nearest the disc's top is kept
       tracks: true,             optional, with discs and import/cue.js: the sound tracks of a CD image are handed on too, from a .nrg or from a
                                 .bin with its .cue (or the .ogg, .mp3 or .wav files the .cue names). Each is a File in 'all' with .track = {n, raw,
                                 disc:{name, label}}; raw: plain samples, 16 bits, stereo, 44,100 a second. Nothing is read until the game does
       onStart({title, files, byPath, all, mods, report, how})  how: 'c', 'r' or 'mix';  files: Map of UPPER-CASE file name -> File
       manual: true,             optional: a PDF in a zip or .rar is kept with the game's files, for a game that shows its manual (ui/manual.js)
       amiga: true,              optional: Amiga disk images (.adf), on their own or in a zip, are opened here (import/adf.js) and read like a
                                 folder; their files are marked amiga:true, so a game can tell them from a DOS copy's of the same name. Of
                                 several copies of one disk the one with the plainest name is read. Zips inside a zip are opened too, three deep
     }) -> {add(files), refresh(), element, progress(text, fraction | null), done()}
   Parts of one file cut up for carrying (name.001, name.002 …: rabblings.com/tools/split) are joined back first.
   A bar under Step 1 shows while a zip or a disc is being opened, and again from Start until the game hides this screen;
   progress() lets the game move it while it reads its files (null: busy, no fraction known).
   Mods found inside the chosen game folder (a MODS or MOD folder) are offered in Step 2 automatically. */
(function(root){
'use strict';
const PROMISE='Your game files stay on this device and are never uploaded. Your saved progress is yours, and only leaves this device if you ask it to.';
let styled=false;
function style(){if(styled||typeof document==='undefined')return;styled=true;const s=document.createElement('style');s.textContent=
 '.rab-load{max-width:760px;margin:0 auto;text-align:left}.rab-load [hidden]{display:none!important}.rab-load h3{margin:18px 0 6px;font-size:1.1em}.rab-load .rl-fine{opacity:.8;font-size:.9em;margin:6px 0}'+
 '.rab-load .rl-drop{border:2px dashed var(--line,#6b5a44);border-radius:10px;padding:16px;text-align:center;margin:10px 0}.rab-load .rl-drop.over{border-color:var(--gold,#d8b25a);background:rgba(216,178,90,.08)}'+
 '.rab-load .rl-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:8px}.rab-load button,.rab-load label.rl-btn{cursor:pointer;padding:7px 12px;border-radius:6px;border:1px solid var(--line,#6b5a44);background:var(--btn,#2a2119);color:inherit;font:inherit}'+
 '.rab-load label.rl-btn input{display:none}.rab-load .rl-title{border:1px solid var(--line,#6b5a44);border-radius:8px;padding:8px 10px;margin:8px 0}.rab-load .rl-title.ready{border-color:var(--gold,#d8b25a)}'+
 '.rab-load .rl-files{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.rab-load .rl-f{font:12px monospace;padding:2px 6px;border-radius:4px;border:1px solid #555}.rab-load .rl-f.ok{border-color:#6a9a52;color:#b9e3a0}.rab-load .rl-f.no{border-color:#8a4a3a;color:#e0a090}'+
 '.rab-load .rl-report{font-size:.9em;margin:6px 0;padding-left:18px}.rab-load .rl-go{font-size:1.1em;padding:9px 20px}.rab-load .rl-go[disabled]{opacity:.45;cursor:default}.rab-load .rl-mem{display:flex;gap:6px;align-items:center;justify-content:center;margin:4px 0}'+
 '.rab-load .rl-about{border-left:3px solid var(--gold,#d8b25a);padding:2px 0 2px 12px;margin:0 0 6px}.rab-load .rl-about p{margin:4px 0}.rab-load .rl-about a{color:inherit}'+
 '.rab-load .rl-tog{display:flex;justify-content:center;margin:8px 0 4px}.rab-load .rl-tog button{border-radius:0;padding:10px 26px;font-size:1.05em;min-width:150px}.rab-load .rl-tog button:first-child{border-radius:8px 0 0 8px}.rab-load .rl-tog button:last-child{border-radius:0 8px 8px 0;border-left:0}'+
 '.rab-load .rl-tog button.on{background:var(--gold,#d8b25a);color:#201a0c;border-color:var(--gold,#d8b25a);font-weight:700}.rab-load .rl-how{text-align:center}.rab-load .rl-hint{display:flex;gap:10px;align-items:center;justify-content:center;margin:8px 0 0}.rab-load .rl-hint img{width:44px;height:44px}'+
 '@media (pointer:coarse){.rab-load button,.rab-load label.rl-btn{min-height:44px;box-sizing:border-box}.rab-load label.rl-btn{display:inline-flex;align-items:center}.rab-load .rl-title label{display:flex;gap:8px;align-items:center;min-height:44px}.rab-load .rl-title input{width:22px;height:22px;flex:none}.rab-load .rl-about a{display:inline-block;padding:13px 0}}';   /* a finger needs a thumb's height */
 s.textContent+='.rab-load .rl-prog{margin:8px 0}.rab-load .rl-bar{height:10px;border:1px solid var(--line,#6b5a44);border-radius:6px;overflow:hidden;background:rgba(0,0,0,.25)}'+
 '.rab-load .rl-bar i{display:block;height:100%;width:0;background:var(--gold,#d8b25a);transition:width .15s}.rab-load .rl-bar.busy i{width:30%;animation:rl-busy 1.2s ease-in-out infinite}'+
 '@keyframes rl-busy{0%{margin-left:-30%}100%{margin-left:100%}}.rab-load .rl-ptext{font-size:.9em;opacity:.85;margin-top:3px;text-align:center}';
 document.head.appendChild(s);}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MB=1<<20,isZip=x=>/\.(zip|rar)$/i.test(x.path||x.file.name),NOT_GAME=/(^|\/)(dosbox|__macosx)\/|(^|\/)(unins\d+\.[a-z]+|goglog\.ini)$|\.(pdf|dll|zip|rar|ico|lnk|msg)$/i;
const base=p=>p.split('/').pop().toUpperCase();
/* a mod zip is opened with the same room as a game zip (a replacement-file mod can be as large as the game's own archives) */
const ZIP={maxTotal:1536*MB,maxFile:1024*MB,maxRatio:1100};
/* .rar archives are rare, so their reader (import/rar.js) is fetched when the first one comes */
const HERE=root.document&&document.currentScript&&document.currentScript.src||'';let rar=null;
function openRar(f){const get=root.RabRar?Promise.resolve():rar=rar||new Promise((ok,no)=>{const s=document.createElement('script');s.src=new URL('../import/rar.js',HERE||location.href).href+(/\?.*$/.exec(HERE)||[''])[0];s.onload=ok;s.onerror=()=>{rar=null;no(new Error('the reader of .rar archives could not be fetched. Unpack it and choose the folder'));};document.head.appendChild(s);});
  return get.then(()=>root.RabRar.open(f,ZIP));}
/* where a mod's file goes in the MODS layout: kept from MODS/ on if its path has one, put in a folder named for the folder
   it came in, or, chosen on its own, in the loose files' own folder (RabMods.loosePath) */
function modPath(p){p=String(p).replace(/\\/g,'/').replace(/^\//,'');const i=p.search(/(^|\/)MODS?\//i);if(i>=0)return p.slice(i).replace(/^\//,'');
  if(!p.includes('/'))return 'MODS/'+(root.RabMods&&root.RabMods.LOOSE||'loose files')+'/'+p;return 'MODS/'+p;}
/* the game's own facts, kept off the engine page: how far it has come, what to bring, where to buy it (our own words and links only) */
function about(a){if(!a)return '';const buy=a.buy&&/^https:\/\//.test(a.buy.href||'')?'<a href="'+esc(a.buy.href)+'" rel="noopener" target="_blank">'+esc(a.buy.label||a.buy.href)+'</a>':'No licensed seller could be found.';
  return '<div class="rl-about">'+(a.status?'<p>'+esc(a.status)+'</p>':'')+(a.bring?'<p class="rl-fine"><b>Bring:</b> '+esc(a.bring)+'</p>':'')+'<p class="rl-fine"><b>Buy it:</b> '+buy+'</p></div>';}
/* the game's ruleset as one zip: the files rulesets/index.json lists for each of its folders, fetched from the engine's own address */
const rulesOf=cfg=>[].concat(cfg&&cfg.rules||[]).filter(x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]*$/i.test(x));
async function rulesZip(cfg,get){const base=cfg.rulesBase||'../rulesets/',folders=rulesOf(cfg),Z=root.RabZip;if(!folders.length)throw new Error('this game has no ruleset yet');
  if(!Z||!Z.make)throw new Error('this page cannot make a zip');
  get=get||(async p=>{const r=await fetch(base+p);if(!r.ok)throw new Error(p+' was not found ('+r.status+')');return new Uint8Array(await r.arrayBuffer());});
  let index;try{index=JSON.parse(new TextDecoder().decode(await get('index.json')));}catch(e){throw new Error('the list of rules could not be read');}
  const files=[];for(const f of folders){const g=index&&index.games&&index.games[f];if(!g||!Array.isArray(g.files))throw new Error('no rules are listed for '+f);
    for(const n of g.files){if(!/\.(ya?ml|md)$/i.test(n)||/(^|\/)\.\.(\/|$)/.test(n))continue;files.push({path:f+'/'+n,data:await get(f+'/'+n)});}}
  return {bytes:Z.make(files),name:(cfg.game||folders[0])+'-rules.zip',count:files.length};}
function matches(name,pat){pat=pat.toUpperCase();if(pat.startsWith('*.'))return name.endsWith(pat.slice(1));return name===pat;}
async function filesFromDrop(dt,tick){const out=[];const items=dt.items?[...dt.items]:[];
  const walk=(entry,path)=>new Promise(res=>{if(entry.isFile)entry.file(f=>{out.push({file:f,path:path+f.name});if(tick&&out.length%25===0)tick(out.length);res();},()=>res());
    else if(entry.isDirectory){const r=entry.createReader(),all=[];const more=()=>r.readEntries(async es=>{if(!es.length){for(const e of all)await walk(e,path+entry.name+'/');res();}else{all.push(...es);more();}},()=>res());more();}else res();});
  const entries=items.map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
  if(entries.length){for(const e of entries)await walk(e,'');}else for(const f of dt.files||[])out.push({file:f,path:f.name});
  return out;}
function create(cfg){style();const box=cfg.box,game=cfg.game||'game',titles=cfg.titles||[],RB=root.RBFolders,M=root.RabMods;
  const useMods=cfg.mods!==false,together=!!cfg.together;const all=[],byPath=new Map(),files=new Map(),depth=new Map(),modSources=[];let modResult={mods:[],report:[]},chosen=null,busy=false,unzipping=0,modNote=[];
  const el=document.createElement('div');el.className='rab-load';box.appendChild(el);
  el.innerHTML=about(cfg.about)+(rulesOf(cfg).length?'<p class="rl-fine rl-rules"><button type="button" class="rl-rulesbtn" title="Download this game\'s rules: the YAML files the engine plays it by, as one zip, to read or to start a mod from. Our own files only, nothing of the game\'s">Rules</button> <span class="rl-rulesmsg"></span></p>':'')+'<h3>Step 1: Load your game</h3><p class="rl-fine">'+esc(PROMISE)+'</p><div class="rl-mem1"></div>'+
   '<div class="rl-drop rl-d1">Drop your game folder, files or zip here'+(cfg.discs&&root.RabIso?', or the CD image (.iso)':'')+'<div class="rl-row"><label class="rl-btn">Choose a folder<input type="file" webkitdirectory multiple></label>'+
   '<label class="rl-btn">Choose files<input type="file" multiple></label></div><p class="rl-fine">You can add more than one, one after another.</p></div>'+
   '<div class="rl-prog" hidden role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="rl-bar"><i></i></div><div class="rl-ptext"></div></div>'+
   '<div class="rl-titles"></div><div class="rl-msg1 rl-fine"></div>'+
   '<h3>Step 2: Load mods for this game <span class="rl-fine">(optional)</span></h3><div class="rl-nomod rl-fine"></div><div class="rl-s2"><div class="rl-mem2"></div>'+
   '<div class="rl-drop rl-d2">Drop mod zips, files or a MODS folder here<div class="rl-row"><label class="rl-btn" title="Mod zips, or a mod\'s own files on their own">Choose mods<input type="file" multiple></label>'+
   '<label class="rl-btn">Choose a mods folder<input type="file" webkitdirectory multiple></label></div></div><div class="rl-mods"></div></div>'+
   '<h3>Step 3: Choose how to play</h3><div class="rl-play"><div class="rl-tog" role="group" aria-label="How to play"><button type="button" class="rl-c">Original</button><button type="button" class="rl-r">Rabblings</button></div>'+
   '<p class="rl-fine rl-how"></p>'+
   (root.RabMenu?'<p class="rl-hint rl-fine"><span>Change this any time in the game with this button</span><img alt="the Rabblings badge" src="'+esc(cfg.badge||'../ui/skins/bronze/buttons/menu-badge-letter.webp')+'"></p>':'')+'</div>'+
   '<div class="rl-row"><button class="rl-go" disabled></button><button class="rl-nomods" hidden>Start without mods</button></div>';
  const q=s=>el.querySelector(s),[inDir,inFiles]=q('.rl-d1').querySelectorAll('input'),[inZip,inMDir]=q('.rl-d2').querySelectorAll('input');
  if(cfg.accept)inFiles.accept=cfg.accept+(cfg.amiga?',.adf':'')+',.zip,.rar'+(cfg.discs&&root.RabIso?',.iso,.gog,.bin,.cue,.img,.nrg':'');
  const say=(s,t)=>{q(s).textContent=t||'';};
  if(q('.rl-rulesbtn'))q('.rl-rulesbtn').onclick=async()=>{const b=q('.rl-rulesbtn');b.disabled=true;say('.rl-rulesmsg','Gathering the rules\u2026');
    try{const z=await rulesZip(cfg);const url=URL.createObjectURL(new Blob([z.bytes],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download=z.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      say('.rl-rulesmsg',z.count+' files, saved as '+z.name+'.');}
    catch(e){say('.rl-rulesmsg','The rules could not be gathered: '+e.message+'.');}b.disabled=false;};
  const H=cfg.how||null,mode=()=>{try{return H?H.mode():'c';}catch(e){return 'c';}};
  function how(){const m=mode();q('.rl-c').className='rl-c'+(m==='c'?' on':'');q('.rl-r').className='rl-r'+(m==='r'?' on':'');q('.rl-tog').hidden=!H;
    q('.rl-how').textContent=!H?'No Rabblings features for this game yet.':m==='c'?'As it was made.':m==='r'?'Every Rabblings improvement on.':'A mix. Pick a side, or set each one in the game.';}
  q('.rl-c').onclick=()=>{try{H.set('c');}catch(e){}how();};q('.rl-r').onclick=()=>{try{H.set('r');}catch(e){}how();};
  how();setTimeout(how,0);   /* again once the game's own script has finished setting up its options */
  if(!useMods){q('.rl-s2').hidden=true;q('.rl-nomod').textContent=cfg.modsNote||'Mods for this game come later.';}
  function add(list){let n=0,m=0;for(const it of list){const p=(it.path||it.file.webkitRelativePath||it.file.name).replace(/\\/g,'/');
      if(useMods&&/(^|\/)MODS?\//i.test(p)){modSources.push({path:p.slice(p.search(/(^|\/)MODS?\//i)).replace(/^\//,''),size:it.file.size,read:async()=>new Uint8Array(await it.file.arrayBuffer())});m++;continue;}
      const P=p.toUpperCase();if(byPath.has(P)){if(byPath.get(P)===it.file)continue;const i=all.findIndex(x=>x.path.toUpperCase()===P);if(i>=0)all.splice(i,1);}   /* the same name chosen again: the later file is the one kept in the list (a mod chosen after its game) */
      byPath.set(P,it.file);all.push(it.amiga?{file:it.file,path:p,amiga:true}:{file:it.file,path:p});const b=base(p),dep=p.split('/').length;
      if(!files.has(b)||(it.disc&&dep<(depth.get(b)||99))){files.set(b,it.file);depth.set(b,dep);}n++;}
    if(m)modNote=['Mods found in your game folder are offered below.'];
    refresh();if(m)loadMods();return n;}
  /* a game that arrives zipped, or several games in one zip: opened here and read like a folder. What is plainly not the game is passed over */
  /* the bar: a fraction fills it, null shows it busy; told at most ten times a second */
  let lastTick=0;
  function progress(text,frac){const P=q('.rl-prog');if(!P)return;P.hidden=false;const bar=P.querySelector('.rl-bar'),now=Date.now();
    if(frac!=null&&now-lastTick<100&&frac<1)return;lastTick=now;
    if(frac==null){bar.className='rl-bar busy';bar.firstChild.style.width='';P.removeAttribute('aria-valuenow');}
    else{const pc=Math.max(0,Math.min(100,Math.round(frac*100)));bar.className='rl-bar';bar.firstChild.style.width=pc+'%';P.setAttribute('aria-valuenow',pc);}
    P.querySelector('.rl-ptext').textContent=(text||'')+(frac!=null?' '+Math.round(Math.max(0,Math.min(1,frac))*100)+'%':'');}
  function done(){const P=q('.rl-prog');if(P)P.hidden=true;}
  /* what the bar says while a dropped folder is listed, and a word that a whole CD takes longer */
  const LONG=' (a whole CD: this takes a little longer)',BIG=n=>'Reading what you dropped'+(n?': '+n+' files':'')+(n>400&&cfg.discs?LONG:'');
  const DISC=/\.(iso|gog|bin|img|nrg)$/i,discs=!!cfg.discs&&!!root.RabIso,isDisc=x=>discs&&DISC.test(x.path||x.file.name),isCue=x=>discs&&/\.cue$/i.test(x.path||x.file.name);
  /* the sound tracks of a disc: a .cue and the images it speaks of may come in any order, together or one after the other */
  const cues=discs&&!!cfg.tracks&&!!root.RabCue,SOUND=/\.(ogg|mp3|wav|flac)$/i,near=new Map(),opened=new Map(),lists=[];
  function addTrack(disc,n,b,ext,got){const f=new File([b],'track'+String(n).padStart(2,'0')+'.'+(ext||'cdda').toLowerCase());f.track={n,raw:!ext,disc};got.push({file:f,path:'CD '+disc.name+'/'+f.name});}
  async function readCues(list,bad){for(const x of list){if(SOUND.test(x.file.name)||isDisc(x))near.set(base(x.file.name),x.file);if(!isCue(x)||x.file.size>1e6)continue;
      const T=root.RabCue.read(await x.file.text()),names=new Set(T.map(t=>t.file));if(T.some(t=>t.audio))lists.push({name:x.file.name,T,names});}}
  const onlySound=nm=>lists.some(c=>c.names.has(nm)&&c.T.filter(t=>t.file===nm).every(t=>t.audio));
  function cueTracks(bad){for(const c of lists.slice()){const data=c.T.find(t=>!t.audio),D=data&&(opened.get(data.file)||c.names.size===1&&opened.size===1&&[...opened.values()][0]);if(data&&!D)continue;
      const file=nm=>near.get(nm)||(D&&nm===data.file?D.file:null);if([...c.names].some(nm=>!file(nm)))continue;lists.splice(lists.indexOf(c),1);
      const disc={name:c.name,label:D?D.label:''},got=[];for(const t of c.T){if(!t.audio)continue;const ext=SOUND.exec(t.file);if(t.kind==='MOTOROLA'){bad.push(c.name+': its sound is stored back to front, which is not read.');break;}
        const b=ext?file(t.file):root.RabCue.audio(c.T,t.n,file);if(b&&b.size)addTrack(disc,t.n,b,ext&&ext[1],got);}if(D)D.sound=true;if(got.length)add(got);}}
  /* a CD image: its files handed on as Blobs that point into it (nothing is copied until the game reads one) */
  async function addDisc(file,name){progress('Reading the CD image '+name+LONG,null);const d=await root.RabIso.open(file),got=[];
    for(const p of d.files.keys()){if(cfg.discSkip&&cfg.discSkip.test(p))continue;const b=d.blob(p);if(b)got.push({file:new File([b],p.split('/').pop()),path:p,disc:true});}
    if(!got.length)throw new Error('the disc holds no files');if(cues){opened.set(base(name),{file,label:d.label||'',raw:d.raw,sectors:d.sectors,name});if(d.audio)for(const t of d.tracks){const b=t.sector===2352&&t.mode===7&&d.audio(t.n);if(b)addTrack(opened.get(base(name)),t.n,b,'',got);}}add(got);return got.length;}
  /* a game that arrives zipped, or several games in one zip: opened here and read like a folder. What is plainly not the game is passed over */
  /* a file cut into numbered parts (name.001, name.002 …, as rabblings.com/tools/split makes): the parts are joined back
     into one File in number order, nothing copied. A set with a part missing is left as it is and said */
  /* only what the splitter makes is joined: a zip or CD image's name plus .001, .002 …; a game's own numbered files
     (RESOURCE.000, HMIDET.386, sound banks) are never touched */
  function joinParts(list,bad){const PART=/^(.+\.(?:zip|iso|gog|bin|img|nrg|7z))\.(\d{3})$/i,sets=new Map(),out=[];
    for(const x of list){const nm=x.file.name,m=PART.exec(nm);if(!m){out.push(x);continue;}const k=(x.path||'').replace(/[^/]*$/,'')+'\n'+m[1];if(!sets.has(k))sets.set(k,[]);sets.get(k).push({n:+m[2],x});}
    for(const [k,ps] of sets){ps.sort((a,b)=>a.n-b.n);
      if(ps.length<2||ps.slice(0,-1).some(p=>p.x.file.size!==ps[0].x.file.size)){out.push(...ps.map(p=>p.x));continue;}
      if(ps.some((p,i)=>p.n!==i+1)){bad.push(k.split('\n')[1]+': a part is missing (found '+ps.map(p=>p.n).join(', ')+').');continue;}
      const [dir,nm]=k.split('\n');out.push({file:new File(ps.map(p=>p.x.file),nm),path:dir+nm});}
    return out;}
  /* Amiga disks: each disk once, by its own name; where a copy is marked as altered in its file name ([h ...], [a]) the plain one is read */
  const amiga=!!cfg.amiga&&!!root.RabAdf,ADF=/\.adf$/i,isAdf=x=>amiga&&ADF.test(x.path||x.file.name),diskSeen=new Set();
  async function addAdfs(l,bad){let any=0;l=l.slice().sort((a,b)=>/[\[]/.test(a.file.name)-/[\[]/.test(b.file.name)||a.file.name.length-b.file.name.length);
    for(const x of l){const name=x.file.name;progress('Reading the disk '+name,null);
      try{const D=root.RabAdf.open(new Uint8Array(await x.file.arrayBuffer())),k=D.name||name;if(!D.files.size){bad.push(name+' keeps no files that can be listed (the game reads the disk its own way).');continue;}
        if(diskSeen.has(k))continue;diskSeen.add(k);const got=[];for(const f of D.files.values()){const b=D.get(f.name);if(b)got.push({file:new File([b],f.name.split('/').pop()),path:k+'/'+f.name,amiga:true});}
        if(D.problems.length)bad.push(name+': '+D.problems.slice(0,2).join('; ')+'.');add(got);any+=got.length;}
      catch(e){bad.push(name+' could not be read as an Amiga disk: '+e.message+'.');}}
    return any;}
  async function addGame(list,deep){const joinBad=[];list=joinParts(list,joinBad);if(joinBad.length)say('.rl-msg1',joinBad.join(' '));const zips=list.filter(x=>isZip(x)),dsk=list.filter(x=>isDisc(x)),adf=list.filter(isAdf),rest=list.filter(x=>!isZip(x)&&!isDisc(x)&&!isCue(x)&&!isAdf(x)),bad=[],inner=[];
    if(rest.length||(!zips.length&&!dsk.length&&!adf.length))add(rest);if(!zips.length&&!dsk.length&&!adf.length){if(cues){await readCues(list,bad);cueTracks(bad);if(bad.length)say('.rl-msg1',bad.join(' '));}return;}
    unzipping++;go();
    if(cues)await readCues(list,bad);
    for(const x of dsk){const name=x.file.name;if(cues&&onlySound(base(name)))continue;try{await addDisc(x.file,name);}catch(e){bad.push(name+' could not be read as a CD: '+e.message+'.');}}
    for(const z of zips){const name=z.file.name;say('.rl-msg1','');progress('Opening '+name,null);
      try{const packed=/\.rar$/i.test(name);if(!packed&&!root.RabZip)throw new Error('this page cannot open zips. Unzip it and choose the folder');const o=await(packed?openRar(z.file):root.RabZip.open(z.file,ZIP)),got=[],lost=[...o.problems],listed=cues&&o.entries.some(e=>/\.cue$/i.test(e.path));
        const want=o.entries.filter(e=>!e.dir&&(discs&&DISC.test(e.path)||listed&&/\.cue$/i.test(e.path)||amiga&&(deep||0)<3&&/\.zip$/i.test(e.path)||(cfg.manual&&/\.pdf$/i.test(e.path)||!NOT_GAME.test(e.path)))),total=want.reduce((a,e)=>a+e.size,0)||1;let doneB=0;
        for(const e of want){const short=e.path.split('/').pop();
          try{if(discs&&DISC.test(e.path)){const bl=await e.blob(n=>progress('Unpacking the CD image '+short+LONG,(doneB+n)/total));doneB+=e.size;
                if(listed){inner.push({file:new File([bl],short),path:e.path});continue;}await addDisc(new File([bl],short),short);continue;}
            const data=e.size>64*MB&&e.blob?await e.blob(n=>progress('Unpacking '+short,(doneB+n)/total)):await e.read();doneB+=e.size;progress('Unpacking '+name,doneB/total);
            const F={file:new File([data],short),path:e.path};if(amiga&&isZip(F)||listed&&(isCue(F)||SOUND.test(short)))inner.push(F);else if(isAdf(F))adf.push(F);else got.push(F);}
          catch(x){lost.push(x.message);}}
        if(got.length)add(got);else if(!all.length&&!adf.length&&!inner.length)bad.push(name+' holds no files that can be read.');bad.push(...lost.filter(x=>!NOT_GAME.test(x.replace(/ was left out.*|:.*/,''))).map(x=>name+': '+x+(/[.!?]$/.test(x)?'':'.')));}
      catch(x){bad.push(name+' could not be opened: '+x.message+'.');}}
    if(cues){cueTracks(bad);for(const D of opened.values())if(D.raw&&!D.sound&&!D.told&&D.file.size/2352-D.sectors>1500){D.told=true;bad.push(D.name+' seems to hold sound as well. Add its track list (the .cue file) and it is played.');}}
    if(adf.length)await addAdfs(adf,bad);if(inner.length)await addGame(inner,(deep||0)+1);
    unzipping--;done();refresh();if(bad.length)say('.rl-msg1',(q('.rl-msg1').textContent+' '+bad.slice(0,6).join(' ')).trim());}
  function state(t){return (t.needs||[]).map(need=>{const alts=Array.isArray(need)?need:[need];let found=null;
    for(const a of alts){for(const k of files.keys())if(matches(k,a)){found=k;break;}if(found)break;}return {label:alts.join(' or '),found};});}
  function refresh(){const box=q('.rl-titles');box.innerHTML='';const ready=[];
    for(const t of titles){const s=state(t),ok=s.every(x=>x.found);if(ok)ready.push(t);
      const d=document.createElement('div');d.className='rl-title'+(ok?' ready':'');
      d.innerHTML=(titles.length>1&&!together?'<label><input type="radio" name="rl-t-'+esc(game)+'" value="'+esc(t.id)+'"'+(ok?'':' disabled')+'> ':'<label>')+'<b>'+esc(t.name)+'</b>'+(ok?' is ready':'')+'</label>'+
        (t.note?'<div class="rl-fine">'+esc(t.note)+'</div>':'')+'<div class="rl-files">'+s.map(x=>'<span class="rl-f '+(x.found?'ok':'no')+'">'+esc(x.found||x.label)+(x.found?' found':' missing')+'</span>').join('')+'</div>';
      box.appendChild(d);}
    if(!chosen||!ready.includes(chosen))chosen=ready[0]||null;
    for(const r of box.querySelectorAll('input[type=radio]')){r.checked=chosen&&r.value===chosen.id;r.onchange=()=>{chosen=titles.find(t=>t.id===r.value);go();};}
    say('.rl-msg1',all.length?(all.length+' file'+(all.length===1?'':'s')+' read so far.'+(ready.length?'':' Nothing is ready yet: add the files marked missing.')):'');
    how();go();}
  function go(){const n=modResult.mods.length,b=q('.rl-go');b.textContent=(cfg.start||'Start')+(chosen&&titles.length>1&&!together?' '+chosen.name:'')+(n?' with '+n+' mod'+(n===1?'':'s'):'');
    b.disabled=!chosen||busy||unzipping>0;q('.rl-nomods').hidden=!n||!chosen;}
  async function loadMods(){if(!M){q('.rl-mods').textContent='The mod loader did not load, so mods cannot be read.';return;}
    busy=true;go();try{modResult=await M.load(modSources,{ruleset:cfg.ruleset,files:cfg.ruleset&&cfg.ruleset.files});}
    catch(e){modResult={mods:[],report:['The mods could not be read: '+e.message]};}busy=false;
    const r=[...modNote,...modResult.report];q('.rl-mods').innerHTML=r.length?'<ul class="rl-report">'+r.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':(modSources.length?'<p class="rl-fine">No mods were found in what you chose. A mod sits in a MODS folder, one folder per mod.</p>':'');go();}
  async function addZips(list){for(const f of list){try{const z=/\.rar$/i.test(f.name)?await openRar(f).then(Z=>({sources:Z.entries.filter(e=>!e.dir),problems:Z.problems})):await M.fromZip(f,ZIP);const names=z.sources.map(s=>s.path);
      const hasMods=names.some(p=>/(^|\/)MODS?\//i.test(p));
      /* a zip of one mod: its files straight in the zip, or inside one folder of its own (that folder is the mod) */
      const tops=new Set(names.map(p=>p.split('/')[0])),one=tops.size===1&&names.every(p=>p.includes('/'))?[...tops][0]:null;
      for(const s of z.sources){let p=s.path;if(hasMods)p=p.slice(p.search(/(^|\/)MODS?\//i)).replace(/^\//,'');else if(one)p='MODS/'+p;else p='MODS/'+f.name.replace(/\.(zip|rar)$/i,'')+'/'+p;modSources.push(Object.assign({},s,{path:p}));}
      modNote.push(...z.problems.map(x=>f.name+': '+x));}catch(e){modNote.push(f.name+' could not be read: '+e.message);}}
    loadMods();}
  inDir.onchange=()=>{addGame([...inDir.files].map(f=>({file:f,path:f.webkitRelativePath||f.name})));inDir.value='';};
  inFiles.onchange=()=>{addGame([...inFiles.files].map(f=>({file:f,path:f.name})));inFiles.value='';};
  /* the mods' own picker takes zips and loose files alike: a file that is not a zip is a loose file, read like a mod in a folder */
  inZip.onchange=()=>{const l=[...inZip.files],z=l.filter(f=>/\.(zip|rar)$/i.test(f.name));for(const f of l)if(!z.includes(f))modSources.push({path:modPath(f.name),size:f.size,read:async()=>new Uint8Array(await f.arrayBuffer())});
    inZip.value='';if(z.length)addZips(z);else loadMods();};
  inMDir.onchange=()=>{for(const f of inMDir.files)modSources.push({path:modPath(f.webkitRelativePath||f.name),size:f.size,read:async()=>new Uint8Array(await f.arrayBuffer())});inMDir.value='';loadMods();};
  for(const [sel,fn] of [['.rl-d1',async dt=>{progress(BIG(0),null);const got=await filesFromDrop(dt,n=>progress(BIG(n),null));if(!unzipping)done();addGame(got);}],['.rl-d2',async dt=>{const got=await filesFromDrop(dt);const zips=got.filter(x=>/\.(zip|rar)$/i.test(x.path)).map(x=>x.file);
      for(const x of got)if(!/\.(zip|rar)$/i.test(x.path))modSources.push({path:modPath(x.path),size:x.file.size,read:async()=>new Uint8Array(await x.file.arrayBuffer())});
      if(zips.length)addZips(zips);else loadMods();}]]){
    const d=q(sel);d.addEventListener('dragover',e=>{e.preventDefault();d.classList.add('over');});d.addEventListener('dragleave',()=>d.classList.remove('over'));
    d.addEventListener('drop',e=>{e.preventDefault();d.classList.remove('over');fn(e.dataTransfer);});}
  function start(withMods){if(!chosen)return;const mods=withMods?modResult.mods:[];if(discs)progress('Starting '+(chosen.name||'the game'),null);
    cfg.onStart({title:chosen,ready:titles.filter(t=>state(t).every(x=>x.found)),files,byPath,all,mods,report:withMods?modResult.report:[],how:mode()});}
  q('.rl-go').onclick=()=>start(true);q('.rl-nomods').onclick=()=>start(false);
  async function memory(which){const box=q(which===1?'.rl-mem1':'.rl-mem2');if(!RB||!RB.supported()){box.innerHTML='';return;}
    const key=which===1?game:game+':mods',list=await RB.list(key);box.innerHTML='';
    for(const e of list){const r=document.createElement('div');r.className='rl-mem';const o=document.createElement('button'),f=document.createElement('button');
      o.textContent=(which===1?'Open your game: ':'Open your mods: ')+e.label;f.textContent='Forget';
      o.onclick=async()=>{try{const got=await RB.openFolder(e.key,{maxDepth:4,limit:5000});
          if(which===1)add(got.files.map(x=>({file:x.file,path:e.folder+'/'+x.path})));
          else{for(const x of got.files)modSources.push({path:modPath(e.folder+'/'+x.path),size:x.file.size,read:async()=>new Uint8Array(await x.file.arrayBuffer())});loadMods();}}
        catch(err){say(which===1?'.rl-msg1':'.rl-mods',err.message);}};
      f.onclick=async()=>{await RB.forget(e.key);memory(which);};r.append(o,f);box.appendChild(r);}
    const a=document.createElement('button');a.textContent=which===1?'Remember a game folder':'Remember a mods folder';
    a.onclick=async()=>{try{const e=await RB.add(key);if(e)memory(which);}catch(err){say(which===1?'.rl-msg1':'.rl-mods',err.message);}};
    const r=document.createElement('div');r.className='rl-mem';r.appendChild(a);box.appendChild(r);
    const n=document.createElement('p');n.className='rl-fine';n.textContent='A remembered folder keeps only where the files are, never the files themselves.';box.appendChild(n);}
  memory(1);if(useMods)memory(2);refresh();
  return {add,refresh,element:el,progress,done,get chosen(){return chosen;}};}
const api={create,matches,modPath,rulesZip,rulesOf,PROMISE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabLoad=api;
})(typeof window!=='undefined'?window:globalThis);
