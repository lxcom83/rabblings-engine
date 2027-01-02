/* The Ultima Underworld page: opening files, the menu, making a character, panels, keys, touch and sound. Our own code. */
(function(){
'use strict';
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search),LAB=Q.has('lab');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const el=(t,o,...k)=>{const e=document.createElement(t);Object.assign(e,o||{});for(const c of k)e.append(c);return e;};
/* settings: one key for the game (ui/options.js); the older rab-uw:mute, music, sfx and light are folded in once */
const SET=RabOptions.store('underworld',{mute:'rab-uw:mute',music:'rab-uw:music',sfx:'rab-uw:sfx',light:'rab-uw:light'});
const opt={get(k){const v=SET.get(k,null);return v==null?null:String(v);},set(k,v){SET.set(k,String(v));return true;}};
/* saves: the engine's shared saves (lib/saves.js), one store per game, keyed by the game's own LEV.ARK */
const SAVES={uw1:null,uw2:null},LEGACY=(g,n)=>'rab-uw:'+g+':'+n;
function saveStore(g){const GG=games[g];if(!GG)return null;if(SAVES[g])return SAVES[g];const lev=GG.files.get('DATA/LEV.ARK');
  const S=SAVES[g]=RabSaves.open({game:g,id:RabSaves.fingerprint(lev?lev.subarray(0,65536):new Uint8Array(0)),version:1,ruleset:{version:2},mods:modList.map(m=>({id:m.id,name:m.name,version:m.version}))});
  for(const n of ['auto','1','2','3','4']){let info=null;try{info=localStorage.getItem(LEGACY(g,n)+':info');}catch(e){}S.legacy(LEGACY(g,n),n,info,v=>({text:typeof v==='string'?v:JSON.stringify(v)}));}
  return S;}
const {WEAR,isDoor,isTrap,isTrig}=UWGame;
const games={uw1:null,uw2:null},NAMES={uw1:'Ultima Underworld: The Stygian Abyss',uw2:'Ultima Underworld II: Labyrinth of Worlds'};
let which=null,G=null,R=null,game=null,view=null,modList=[],running=false,panel=null,sel=null,bagOpen=[],drag=null,keys={},mouse={x:0,y:0,on:false},charge=-1,how='slash',swing=null,aimAt=null;

/* ---------- opening files ---------- */
const want=/(^|\/)(DATA|CRIT|SOUND|CUTS)\/[^/]+$|(^|\/)UW2?\.EXE$/;
/* the original games' own saves, in a game folder's SAVE1 to SAVE4: read into the same places of ours, if those are empty, and only once each */
const SAVED=/(^|\/)SAVE([1-4])\/(PLAYER\.DAT|LEV\.ARK|BGLOBALS\.DAT|SCD\.ARK|DESC)$/;
async function oldSaves(g,all){const S=saveStore(g),GG=games[g];if(!S||!GG)return;const done=(opt.get('origsaves')||'').split(',').filter(Boolean),have=new Set(S.list().map(x=>String(x.slot)));let rules0=null,n=0;
  for(const [slot,files] of [...all].sort())try{const d=files.get('PLAYER.DAT'),l=files.get('LEV.ARK');if(!d||!l||have.has(slot))continue;const k=g+RabSaves.fingerprint(d)+RabSaves.fingerprint(l.subarray(0,65536));if(done.includes(k))continue;
      rules0=rules0||await rules(g);const gm=new UWGame.Game(GG,rules0,{}),i=UWOrigSave.load(gm,files,UW),P=gm.P,lab=JSON.stringify({n:String(P.name).slice(0,20),l:P.level});
      if(S.save(slot,{text:gm.save()},lab).ok){opt.set('desc'+g+slot,i.desc||'');done.push(k);n++;}}catch(e){console.warn('the original save '+slot+' could not be read: '+e.message);}
  if(n)opt.set('origsaves',done.slice(-40).join(','));return n;}
async function take(list){const olds={uw1:new Map(),uw2:new Map()},keep=(g,p,b)=>{const m=SAVED.exec(p);if(!olds[g].has(m[2]))olds[g].set(m[2],new Map());olds[g].get(m[2]).set(m[3],b);};const say=m=>{$('loadmsg').textContent=m;};say('Reading your files...');
  try{const got={uw1:new Map(),uw2:new Map()};let newMods=0;
    for(const f of list)if(/\.ya?ml$/i.test(f.name))newMods++;   /* a mod now goes in a MODS folder, loaded in Step 2 */
    const img=list.filter(f=>/\.(gog|iso|bin|img)$/i.test(f.name)&&f.size>5e6).sort((a,b)=>b.size-a.size)[0];
    if(img){const iso=await RabIso.openIso(img);for(const [p,e] of iso.files){const m=p.match(/^(UW2?)\/(.*)$/);if(!m)continue;const g=m[1]==='UW2'?'uw2':'uw1';if(SAVED.test(m[2])){keep(g,m[2],await iso.get(p));continue;}if(!want.test(m[2])||/\.(ADV|MT)$/.test(m[2]))continue;got[g].set(m[2],await iso.get(p));}
      /* GOG keeps the saves beside the disc image, in a folder of their own: which game's is told by a UW or UW2 folder on the way, or by the second game's schedule file */
      const by=new Map();for(const f of list){const p=(f.relPath||f.webkitRelativePath||f.name).toUpperCase().replace(/^\//,''),m=SAVED.exec(p);if(!m||f.size>4e6)continue;const d=p.slice(0,p.length-m[3].length);if(!by.has(d))by.set(d,[]);by.get(d).push([p,new Uint8Array(await f.arrayBuffer())]);}
      for(const [d,l] of by){const g=/(^|\/)UW2\//.test(d)||l.some(x=>/SCD\.ARK$/.test(x[0]))?'uw2':'uw1';for(const [p,b] of l)keep(g,p,b);}}
    else for(const f of list){const p=(f.relPath||f.webkitRelativePath||f.name).toUpperCase().replace(/^\//,'');if(SAVED.test(p)){(take.olds||(take.olds=[])).push([p.slice(0,SAVED.exec(p).index+1).replace(/[^/]*$/,''),p,new Uint8Array(await f.arrayBuffer())]);continue;}if(!want.test(p)||/SAVE\d/.test(p))continue;const k=p.match(/((DATA|CRIT|SOUND|CUTS)\/[^/]+|UW2?\.EXE)$/)[1],dir=p.slice(0,p.length-k.length);(take.dirs||(take.dirs=new Map()));if(!take.dirs.has(dir))take.dirs.set(dir,new Map());take.dirs.get(dir).set(k,new Uint8Array(await f.arrayBuffer()));}
    if(take.dirs){for(const [dir,m] of take.dirs){if(!m.has('DATA/LEV.ARK'))continue;const g=m.has('UW2.EXE')||m.has('DATA/T64.TR')||m.has('DATA/BYT.ARK')?'uw2':'uw1';got[g]=m;for(const [d,p,b] of take.olds||[])if(d===dir)keep(g,p,b);}take.dirs=take.olds=null;}
    let n=0;for(const g of ['uw1','uw2'])if(got[g].has('DATA/LEV.ARK')){games[g]=UW.openGame(got[g],g==='uw2');n++;}
    for(const g of ['uw1','uw2'])if(olds[g].size)await oldSaves(g,olds[g]);
    if(!n&&!games.uw1&&!games.uw2){say(newMods?'Mods go in a MODS folder, one folder per mod, in Step 2. Now add your game files.':'Those files do not hold Ultima Underworld. Look for game.gog in your GOG folder, or a folder with DATA inside.');return;}
    say(newMods?'The .yaml files were not loaded: a mod goes in a MODS folder, one folder per mod, in Step 2.':'');const one=['uw1','uw2'].filter(g=>games[g]);if(one.length===1&&!take.noFront)front(one[0]);else showTitle();}
  catch(e){console.error(e);say('Could not read the files: '+e.message);}}
/* Step 1 and Step 2 of the shared loading screen (ui/loadscreen.js) */
const UW_HOW_KEYS=['view','textures','wear','space','looks'];   /* the option keys of view.js, for the toggle before the view exists */
RabLoad.create({box:$('loadbox'),game:'underworld',rules:['underworld'],how:{mode:()=>view&&view.HOW?view.HOW.mode():RabOptions.ends('underworld',UW_HOW_KEYS).mode(),set:v=>view&&view.HOW?view.HOW.all(v):RabOptions.ends('underworld',UW_HOW_KEYS).set(v)},
 about:{"status": "The Stygian Abyss and Labyrinth of Worlds, from the opening films and character creation to both games' endings, with the original sound and music. Classic plays on the original's own screen, checked level by level against the originals.", "bring": "your GOG copy's game.gog, which holds both games.", "buy": {"label": "Ultima Underworld 1+2 on GOG", "href": "https://www.gog.com/en/game/ultima_underworld_1_2"}},
 start:'Open Ultima Underworld',accept:'.gog,.iso,.bin,.ark,.gr,.tr,.dat,.xmi,.voc,.exe',
 titles:[{id:'uw',name:'Ultima Underworld I and II',needs:[['*.GOG','*.ISO','*.BIN','LEV.ARK']],note:'The GOG copy\'s game.gog holds both games. A folder with DATA, CRIT, SOUND and CUTS inside works too.'}],
 ruleset:{version:2,files:UWRules.FILES.map(f=>f+'.yaml')},
 onStart(got){modList=got.mods||[];if(got.report&&got.report.length)console.info(got.report.join('\n'));take(got.all.map(x=>{try{x.file.relPath=x.path;}catch(e){}return x.file;}));}});
addEventListener('message',e=>{if(e.origin===location.origin&&e.data&&e.data.type==='files')take(e.data.files);});if(parent!==self)parent.postMessage({type:'ready'},location.origin==='null'?'*':location.origin);
async function rules(g){const T=window.UW_RULES?UWRules.FILES.map(f=>[f+'.yaml',window.UW_RULES[g][f]]):await Promise.all(UWRules.FILES.map(async f=>{const r=await fetch('../rulesets/underworld/'+g+'/'+f+'.yaml?v=20270102z');if(!r.ok)throw new Error('the ruleset file '+f+'.yaml is missing');return [f+'.yaml',await r.text()];}));
  /* the game's own files first; then the mods from Step 2, matched by file name and laid over them by the engine's shared
     mod loader (mod/mods.js), for the game they name (game: uw1 or uw2 in metadata.yaml) or both */
  const files={};for(const [n,t] of T){try{files[n]=typeof t==='string'?RabYaml.parse(t):t;}catch(e){throw new Error('the ruleset file '+n+' could not be read: '+e.message);}}
  const {mods:ml,notes:skipped}=UWRules.forGame(modList,g);
  const A=RabMods.apply(files,ml);
  const r=UWRules.load(Object.entries(A.rules),d=>d,g);r.notes.push(...skipped,...A.report);return r;}

/* ---------- pictures for the page ---------- */
/* the body on the inventory page with the armour worn drawn on it, as the original does: ARMOR_M/F.GR picture
   (id-32)+15*condition for the first 15 armours (condition 0 worn to 3 good), id-47+60 for the rest; places from the original panel */
function doll(P){const c=document.createElement('canvas');c.width=46;c.height=80;const g=c.getContext('2d'),ox=-22,oy=-3;
  const paste=p=>(x,y)=>{if(!p)return;const k=canv(p,G.pal);g.drawImage(k,x+ox,y+oy);};
  paste(G.gr('BODIES')[P.face+(P.female?5:0)])(25,5);const A=G.gr(P.female?'ARMOR_F':'ARMOR_M')||[];
  for(const [slot,x,y] of [['legs',33,20],['body',27,16],['hands',26,36],['feet',31,60],['head',32,4]]){const o=P.wear[slot];if(!o||o.id<32)continue;
    const q=Math.min(3,Math.floor((o.quality|0)/16)),i=o.id<0x2f?(o.id-0x20)+15*q:o.id-0x2f+60;paste(A[i])(x,y);}
  return c;}
const canv=(p,pal)=>{const c=document.createElement('canvas');if(!p){c.width=c.height=16;return c;}c.width=p.w;c.height=p.h;const g=c.getContext('2d'),d=g.createImageData(p.w,p.h);for(let i=0;i<p.w*p.h;i++){const v=p.px[i];if(!v)continue;d.data[i*4]=pal[v*3];d.data[i*4+1]=pal[v*3+1];d.data[i*4+2]=pal[v*3+2];d.data[i*4+3]=255;}g.putImageData(d,0,0);return c;};
const icon=o=>canv(G.gr('OBJECTS')[typeof o==='number'?o:o.id],G.pal);

/* ---------- the original's front end: start-up, films, menu, character creation ---------- */
/* typing without a keyboard (owner, 25 Dec): where the original asks for typed words (a save's description, an answer in a talk,
   the new character's name) a hidden text box takes the focus, so a phone or tablet brings up its own keyboard; what is typed
   there is passed on as the same key presses the original's screens already take, so the screens keep the original's look */
const TYPE=(()=>{const i=document.createElement('input');Object.assign(i,{type:'text',autocomplete:'off',spellcheck:false});i.setAttribute('autocapitalize','off');i.setAttribute('aria-label','Type here');
  Object.assign(i.style,{position:'fixed',left:'0',top:'0',width:'1px',height:'1px',opacity:'0',fontSize:'16px',border:'0',padding:'0',pointerEvents:'none'});document.body.append(i);
  let old='',send=null;const fire=k=>{if(send)send({key:k,code:'',repeat:false,preventDefault(){}});};
  i.addEventListener('input',()=>{const v=i.value;let p=0;while(p<old.length&&p<v.length&&old[p]===v[p])p++;for(let k=old.length;k>p;k--)fire('Backspace');for(const ch of v.slice(p))fire(ch);old=v;});
  i.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();fire(e.key);}});
  return {on(text,to){send=to;i.value=old=text||'';try{i.focus({preventScroll:true});}catch(e){i.focus();}},off(){if(!send)return;send=null;i.blur();},get active(){return !!send;},enter(){fire('Enter');}};})();
const FR={q:[],waiter:null,hit:false,booted:{},voices:[]};
/* (a touch screen has no Escape: two quick taps end a film) */
function frontPush(e){if(e.type!=='move'){FR.hit=true;const n=performance.now();if(e.type==='click'&&n-(FR.tap||0)<400)FR.twice=true;FR.tap=e.type==='click'?n:0;}if(FR.waiter){const w=FR.waiter;FR.waiter=null;w(e);}else{if(e.type==='move'&&FR.q.length&&FR.q[FR.q.length-1].type==='move')FR.q.pop();FR.q.push(e);if(FR.q.length>40)FR.q.shift();}}
{const box=$('front'),cv=box.firstElementChild;const at=e=>{const r=cv.getBoundingClientRect();return {x:Math.floor((e.clientX-r.left)/r.width*320),y:Math.floor((e.clientY-r.top)/r.height*200)};};
 cv.addEventListener('pointermove',e=>frontPush(Object.assign({type:'move'},at(e))));
 cv.addEventListener('pointerdown',e=>{e.preventDefault();ac();frontPush(Object.assign({type:'click'},at(e)));});
 addEventListener('keydown',e=>{if(box.hidden||e.target.tagName==='INPUT')return;if(e.key.length===1||/^(Enter|Escape|Backspace|Arrow|Space)/.test(e.key)){e.preventDefault();ac();frontPush({type:'key',key:e.key===' '?' ':e.key});}});
 box.querySelector('.opt').onclick=()=>{FR.leave=true;frontPush({type:'key',key:'Escape'});};}
function frontIO(){const cv=$('front').firstElementChild,ctx=cv.getContext('2d'),img=ctx.createImageData(320,200);
  return {show(S){S.rgba(img.data);
      /* the death film in Classic plays inside the play screen, as the original's: only its picture of the window (film pixels
         from (74, 38), 172 x 124) is shown, at (52, 9) over the original's screen (measured on DOSBox, pixel for pixel) */
      if(FR.clip){const [X,Y,W,H,dx,dy]=FR.clip,d=img.data,o=new Uint8ClampedArray(d.length);for(let y=Y;y<Y+H;y++)for(let x=X;x<X+W;x++){const a=(y*320+x)*4,b=((y+dy)*320+x+dx)*4;o[a]=d[b];o[a+1]=d[b+1];o[a+2]=d[b+2];o[a+3]=255;}d.set(o);}
      ctx.putImageData(img,0,0);},wait:ms=>new Promise(r=>setTimeout(r,ms)),
    input(ms){return new Promise(r=>{if(FR.q.length)return r(FR.q.shift());FR.waiter=r;if(ms)setTimeout(()=>{if(FR.waiter===r){FR.waiter=null;r(null);}},ms);});},
    skip(){if(!FR.hit)return false;const last=FR.q[FR.q.length-1],esc=!last||FR.leave||FR.twice||(last.type==='key'&&last.key==='Escape');FR.hit=false;FR.twice=false;FR.q.length=0;return esc?true:'line';},
    voice(n){const v=G&&G.sound(String(n).padStart(2,'0'));ac();if(!v||!AC||mute)return new Promise(r=>setTimeout(r,v?v.samples.length/v.rate*1000:0));
      FR.voices.push(1);return MIX.sound(v.samples,v.rate,'speech').then(()=>{FR.voices.pop();});},
    /* words under a film's pictures: the original shows none while its speech plays (seen on DOSBox with a Sound Blaster); they
       come back with the Rabblings menu's Subtitles row, or when there is no sound to hear */
    words(n){const v=G&&G.sound(String(n).padStart(2,'0'));ac();return opt.get('subs')==='1'||mute||!v||!AC;},
    speech(){ac();return !mute&&!!AC;},
    typing(on){if(on)TYPE.on('',e=>frontPush({type:'key',key:e.key}));else TYPE.off();},
    stopVoice(){MIX.stopSpeech();FR.voices=[];},sfx(n){play(n==='klang'?'block':n);}};}
async function front(g){try{which=g;G=games[g];R=await rules(g);}catch(e){alert(e.message);return;}
  running=false;closeAll();if(classic&&classic.cur)classic.cur.hidden=true;$('title').hidden=true;$('load').hidden=true;$('hud').hidden=true;$('front').hidden=false;FR.q.length=0;FR.hit=false;FR.leave=false;
  const F=new UWFront.Front(G,R,frontIO());
  sndGame(g).then(()=>{SND.mood=null;mood('title');});
  try{if(!FR.booted[g]){FR.booted[g]=true;await F.boot();}
    for(;;){FR.hit=false;const c=await F.menu();if(c===null||FR.leave){$('front').hidden=true;showTitle();return;}
      if(c==='intro'){await F.fade(0,750);   /* the original fades the menu out over about three quarters of a second first (seen on DOSBox) */
        for(const n of (R.films&&R.films.intro)||['000'])await F.film(n);}
      else if(c==='credits')await F.film((R.films&&R.films.credits)||'012');
      else if(c==='create'){const roller=new UWGame.Game(G,R,{msg(){},log(){},changed(){},flash(){},fx(){},sound(){}});const o=await F.create(roller);
        if(o){await start(g);game.newPlayer(o);$('front').hidden=true;begin();ui.msg(game.t1(13));save('auto');return;}}
      else if(c==='journey'){const l=saves(g);if(!l.length)continue;const k=await F.journey(l.map(x=>x.name+', '+x.place));if(k>=0){$('front').hidden=true;loadGame(g,l[k].n);return;}}}}
  catch(e){console.error(e);$('front').hidden=true;showTitle();alert('Could not start: '+e.message);}}

/* the original's fade to black at the end of the death film (about 0.6 s, measured): the whole page dims, then comes back for what follows */
function fadeBlack(ms){return new Promise(r=>{const t0=performance.now(),b=document.body,st=t=>{const k=Math.min(1,(t-t0)/ms);b.style.filter='brightness('+(1-k)+')';if(k<1)requestAnimationFrame(st);else{setTimeout(()=>{b.style.filter='';r();},30);}};requestAnimationFrame(st);});}
/* a film in the middle of play: the game stops, the film shows on the front screen, then play goes on */
let cutQ=Promise.resolve();   /* films come one after another, never two at once */
function cut(list,inWin){return cutQ=cutQ.then(()=>cut1(list,inWin));}
async function cut1(list,inWin){list=(list||[]).filter(n=>n!=null&&n!=='');if(!list.length||!G)return;running=false;closeAll();if(classic&&classic.cur)classic.cur.hidden=true;
  const win=inWin&&classic&&classic.on;if(win){classic.frame();FR.clip=[52,9,172,124,22,29];$('front').style.background='transparent';}else $('hud').hidden=true;
  $('front').hidden=false;FR.q.length=0;FR.hit=false;FR.leave=false;
  try{const F=new UWFront.Front(G,R,frontIO());for(const n of list){FR.hit=false;await F.film(n);if(FR.leave)break;}}catch(e){console.error(e);}
  if(win){FR.clip=null;$('front').style.background='';}
  frontIO().stopVoice();$("front").hidden=true;if(game){$("hud").hidden=false;last=performance.now();running=true;}}

/* the two end screens after the ending film (front.js won), on the front canvas; the second game then plays its credits
   (seen on DOSBox: CS012 after the summary, then the main menu; the first game goes straight to the menu) */
async function won(){if(!G||!game)return;running=false;closeAll();$('hud').hidden=true;$('front').hidden=false;FR.q.length=0;FR.hit=false;
  try{const F=new UWFront.Front(G,R,frontIO());await F.won(game.P);if(G.uw2){FR.q.length=0;FR.hit=false;FR.leave=false;await F.film((R.films&&R.films.credits)||'012');}}catch(e){console.error(e);}frontIO().stopVoice();$('front').hidden=true;}

/* ---------- title, new game ---------- */
/* a save's label: {n, l, c, p}, or the older {name, level, cls, place}, which was often cut off at 60 letters: what is left is read */
function readLabel(t){let i=null;try{i=JSON.parse(t||'{}');}catch(e){}if(!i||typeof i!=='object'){i={};const m=/"name":"([^"]*)"/.exec(t||''),l=/"level":(\d+)/.exec(t||'');if(m)i.name=m[1];if(l)i.level=+l[1];}
  const r=i.n!==undefined?{name:i.n,level:i.l,cls:i.c,place:i.p}:i,o={};for(const k of ['name','level','cls','place'])if(r[k]!==undefined&&r[k]!=='')o[k]=String(r[k]);return o;}
function saves(g){const S=saveStore(g),l=[];if(!S)return l;for(const x of S.list()){const i=readLabel(x.label);l.push(Object.assign({n:x.slot,t:Date.parse(x.saved)||0,name:'?',level:'?',cls:'',place:''},i,{desc:opt.get('desc'+g+x.slot)||''},x.broken?{name:'(this save cannot be read)'}:{}));}return l.sort((a,b)=>b.t-a.t);}
function showTitle(){running=false;if(classic&&classic.cur)classic.cur.hidden=true;$('load').hidden=true;$('hud').hidden=true;closeAll();const T=$('title'),c=T.firstElementChild;T.hidden=false;const have=['uw1','uw2'].filter(g=>games[g]);
  const bg=(games.uw1||games.uw2),pic=bg.uw2?bg.bitmap(5):bg.bitmap('OPSCR');if(pic)T.style.backgroundImage='linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.55)),url('+canv(pic,bg.pals[bg.uw2?0:2]).toDataURL()+')';
  c.innerHTML='';c.append(el('h1',{textContent:'Choose your adventure'}));
  for(const g of have){const s=saves(g),b=el('div',{className:'grid2'});b.append(el('button',{className:'go wide',textContent:'Play '+NAMES[g],onclick:()=>front(g)}));b.append(el('button',{textContent:'Quick new game',onclick:()=>create(g)}));if(s.length)b.append(el('button',{textContent:'Continue: '+s[0].name+', level '+s[0].level,onclick:()=>loadGame(g,s[0].n)}));if(s.length>1)b.append(el('button',{className:'wide',textContent:'Load another save',onclick:()=>pickSave(g,c,showTitle)}));c.append(el('h2',{textContent:NAMES[g],style:'margin-top:14px'}),b);}
  c.append(el('p',{className:'small',style:'margin:14px 0 8px',textContent:modList.length?'Mods on: '+modList.map(m=>m.name+(m.num!=null?' ~'+m.num:'')).join(', '):'No mods loaded.'}),el('div',{className:'grid2'},el('button',{textContent:'Game files and mods',onclick:()=>{T.hidden=true;$('load').hidden=false;}}),el('button',{textContent:'Controls',onclick:()=>RabPad.openSetup()})));}
function pickSave(g,box,back){box.innerHTML='';box.append(el('h2',{textContent:'Load a save'}));const l=el('div',{style:'display:grid;gap:8px'});for(const s of saves(g))l.append(el('button',{style:'text-align:left',textContent:(s.n==='auto'?'Autosave':'Slot '+s.n)+': '+s.name+', level '+s.level+' '+s.cls+', '+s.place+' ('+new Date(s.t).toLocaleString()+')',onclick:()=>loadGame(g,s.n)}));l.append(el('button',{textContent:'Back',onclick:back}));box.append(l);}
/* modern looks (off unless chosen): what gives light on this level, near the player */
let looks=null;
function lamps(){const L=[],P=game&&game.P;if(!P||!game.L)return L;const X=Math.floor(P.x),Y=Math.floor(P.y);for(let y=Math.max(0,Y-14);y<=Math.min(63,Y+14);y++)for(let x=Math.max(0,X-14);x<=Math.min(63,X+14);x++){const t=game.L.tiles[y*64+x];if(!t.type)continue;
    for(const o of t.list){const l=R.light.get(o.id);let k=l&&l.on?String(l.id).replace(/^lit_/,''):null;if(!k){const n=game.G.text.get(4,o.id)||'';if(/^(a |an )?_?(fire|campfire|flame|brazier)/i.test(n.replace(/^an?_/,'')))k='fire';else if(/fountain/i.test(n))k='fountain';}if(k)L.push({key:'o'+o.i+'.'+x+'.'+y,kind:k,x:x+(o.x+.5)/8,y:o.z/32,z:-(y+(o.y+.5)/8)});}
    if(x%3===0&&y%3===0&&game.liquid(x+.5,y+.5)==='lava')L.push({key:'l'+x+'.'+y,kind:'lava',x:x+.5,y:t.floor*.25,z:-(y+.5)});}return L;}
async function start(g){which=g;G=games[g];R=await rules(g);if(R.notes.length)console.warn(R.notes.join('\n'));game=new UWGame.Game(G,R,ui);if(!view){view=new UWView.View($('view'));view.detail=+(opt.get('detail')??3);view.V.start((dt,t)=>loop(t),{selfDraw:true});makeClassic();badge();}   /* the shared redraw loop; view.frame draws */view.use(game);view.U.uMode.value=+(opt.get('light')||0);if(!looks&&window.RabGameLooks)looks=RabGameLooks.start({V:view.V,rules:'../rulesets/underworld/looks.yaml?v=20270102n',store:RabGameLooks.kept(()=>view.HOW),unit:.45,ownLight:on=>{view.U.uMode.value=on?+(opt.get('light')||0):2;},
  /* the original's darkness is the base light here too: how far you see is how much light you carry. Lamps and fires add to it. "Original" falls off without the checkered steps, which would show as noise under lamps */
  shade:draw=>{const u=view.U.uMode,k=u.value;u.value=+(opt.get('light')||0)===2?2:1;draw();u.value=k;},lamps});armPics=null;view.onHow=k=>{if(classic&&game){const was=classic.on;classic.set(classicOn());if(was!==classic.on)lookTurned();}if(looks&&(k==='looks'||k===null))looks.choose(view.HOW.get('looks'));};}
async function create(g){try{which=g;G=games[g];R=await rules(g);}catch(e){alert(e.message);return;}
  const T=$('title'),c=T.firstElementChild,o={female:false,left:false,easy:false,cls:R.classes[0].id,face:0,name:'',skills:{}};
  const draw=()=>{const nm=c.querySelector('input');if(nm)o.name=nm.value;c.innerHTML='';const cl=R.classes.find(k=>k.id===o.cls),two=(a,b,k)=>el('div',{className:'grid2'},el('button',{className:!o[k]?'go':'',textContent:a,onclick:()=>{o[k]=false;draw();}}),el('button',{className:o[k]?'go':'',textContent:b,onclick:()=>{o[k]=true;draw();}}));
    c.append(el('h1',{textContent:'Make your character'}));const row=el('div',{style:'display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 0'});for(let i=0;i<5;i++){const b=el('button',{className:o.face===i?'go':'',style:'padding:4px',onclick:()=>{o.face=i;draw();}});const k=canv(G.gr('HEADS')[i+(o.female?5:0)],G.pal);k.style.cssText='width:100%;max-width:64px;image-rendering:pixelated';b.title='Face '+(i+1);b.append(k);row.append(b);}
    const inp=el('input',{type:'text',maxLength:14,placeholder:'Name',value:o.name});c.append(inp,row,two('Male','Female','female'),el('div',{style:'height:8px'}),two('Right-handed','Left-handed','left'),el('div',{style:'height:8px'}),two('Standard','Easy','easy'),el('h3',{textContent:'Class',style:'margin-top:12px'}));
    const k=el('div',{className:'grid2'});for(const x of R.classes)k.append(el('button',{className:x.id===o.cls?'go':'',textContent:x.name,onclick:()=>{o.cls=x.id;o.skills={};draw();}}));c.append(k);
    c.append(el('p',{className:'small',style:'margin:8px 0',textContent:'Strength '+cl.strength+', dexterity '+cl.dexterity+', intelligence '+cl.intelligence+', and '+cl.spare+' more points shared out by the dice.'}));
    cl.skills.forEach((l,i)=>{if(l.length<2)return;if(!o.skills[i])o.skills[i]=l[0];const s=el('div',{style:'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px'});for(const x of l)s.append(el('button',{className:o.skills[i]===x?'go':'',style:'padding:5px 11px;min-height:36px',textContent:R.skills.find(k=>k.id===x).name,onclick:()=>{o.skills[i]=x;draw();}}));c.append(el('h3',{textContent:'Pick a skill'}),s);});
    c.append(el('div',{className:'grid2',style:'margin-top:10px'},el('button',{textContent:'Back',onclick:showTitle}),el('button',{className:'go',textContent:'Enter',onclick:async()=>{o.name=inp.value.trim()||'Avatar';try{await start(g);game.newPlayer(o);begin();ui.msg(game.t1(13));save('auto');}catch(e){console.error(e);alert(e.message);}}})));T.scrollTop=draw.top||0;};
  T.addEventListener('scroll',()=>{draw.top=T.scrollTop;});draw.top=0;draw();}
function begin(){if(classic){classic.talkEnd();classic.panel=null;classic.open=[];classic.roll=0;classic.drop();   /* nothing left in the hand from the game before */   /* the scroll's rolled ends start straight, as after loading in the original */classic.use(G,R);classic.set(classicOn());}$('talk').hidden=true;$('trade').hidden=true;document.body.classList.remove('uwctalk');   /* a talk left open in a game given up is closed */
  SND.mood=null;sndGame(which).then(()=>mood('explore'));$('title').hidden=true;$('load').hidden=true;$('hud').hidden=false;$('log').innerHTML='';view.level();stats();running=true;last=performance.now();if(LAB)lab();}
const place=()=>which==='uw1'?'level '+(game.no+1)+' of the Abyss':((R.worlds||[]).filter(w=>w.level<=game.no).sort((a,b)=>b.level-a.level)[0]||{name:'level'}).name+', floor '+(game.no%8+1);
/* the slot this game was last loaded from or saved in: the original's save and restore screens light its button */
let curSlot=null;
function save(n,desc){if(!game||!game.P||game.P.dead)return false;const P=game.P,S=saveStore(which);if(!S)return false;/* the save's label is kept to 60 letters by lib/saves.js, so it is written short (n name, l level, c class, p place, the place cut to fit);
     a description typed on the original's options screen is kept beside it, in this game's settings */
  const lab=o=>JSON.stringify(o);let L={n:P.name,l:P.level,c:(R.classes.find(c=>c.id===P.cls)||{}).name,p:place()};while(lab(L).length>60&&L.p.length)L.p=L.p.slice(0,-1);if(lab(L).length>60)L={n:String(P.name).slice(0,20),l:P.level};
  opt.set('desc'+which+n,desc||'');if(/^[1-4]$/.test(n))curSlot=n;const r=S.save(n,{text:game.save()},lab(L));if(!r.ok)ui.msg(r.error);return r.ok;}
async function loadGame(g,n){try{const S=saveStore(g),r=S&&S.load(n);if(!r)return;if(!r.ok){alert(r.error);return;}await start(g);game.restore(r.data.text);begin();curSlot=n;ui.msg('Welcome back.'+(r.notes&&r.notes.length?' '+r.notes.join(' '):''));}catch(e){console.error(e);alert('That save could not be opened: '+e.message);showTitle();}}

/* ---------- what the game tells the page ---------- */
const dirty=new Set();
const ui={classic:()=>!!(classic&&classic.on),msg(t){if(classic)classic.msg(t);const L=$('log');for(const s of String(t).split('\n').filter(Boolean)){const d=el('div',{textContent:s});L.append(d);setTimeout(()=>{if(!(BARS&&BARS.on))d.classList.add('old');},9000);setTimeout(()=>{if(!(BARS&&BARS.on))d.remove();},10200);   /* the painted scroll keeps its last words */}while(L.children.length>6)L.firstChild.remove();},
  sound:(s,x,y,z)=>play(s,x,y,z),fx(k,x,y,z,n){view&&view.spark(k,x,y,z,n);},changed(w){dirty.add(w);if(w==='hold')held();},
  shake(a){if(view)view.shake=a;},
  flash(c){const f=$('flash');f.style.background=c;f.style.transition='none';f.style.opacity=.45;requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transition='opacity .5s';f.style.opacity=0;}));if(c==='#c02020'){view.shake=.09;window.RabRumble&&RabRumble.hit&&RabRumble.hit();}},
  talk:c=>talkOpen(c),log(t){if(LAB){const d=$('trig');d.append(t+'\n');while(d.childNodes.length>80)d.firstChild.remove();d.scrollTop=1e6;}},
  open(o){if(game.has(o)||game.near(o)){if(o.kids===undefined)game.kids(o);const lock=o.kids.find(k=>k.id===271);if(lock&&(lock.flags&1)){const key=game.all().find(k=>(R.obj.get(k.id)||{}).use==='key'&&k.owner===(lock.link&63));if(!key)return ui.msg('It is locked.');game.useOn(key,o);}bagOpen=[o];show('bag');}},
  runes:()=>show('magic'),map:()=>show('map'),tune(){show('tune');},shrine(){ask(game.t1(13)?'Chant the mantra':'',s=>game.chant(s));},
  book(h,t){mid(h.replace(/^You see /,''),el('p',{style:'white-space:pre-wrap;max-height:60vh;overflow:auto',textContent:t.replace(/\\\w/g,'')}));},
  gem(W){const b=el('div',{className:'grid2'});for(const w of W)b.append(el('button',{textContent:w.name,onclick:()=>{closeAll();game.enter(w.level,w.square[0]+.5,w.square[1]+.5);}}));mid('The blackrock gem',el('p',{className:'small',textContent:'Free choice is on in the rules file, so choose a world.'}),b);},
  film:(l,inWin)=>cut(l,inWin),
  vision(v){view.vision=Object.assign({},v);},
  /* death: in Classic, as the original (seen on DOSBox, killed by the skeletons of level 4): after the skull, back to the game's own main menu */
  ending(k){if(k==='death'&&classic&&classic.on){running=false;fadeBlack(600).then(()=>front(which));return;}   /* (no save is made: the original keeps the last one) */if(k==='death'){const s=saves(which);mid('You have died',el('p',{textContent:'The Abyss claims another.'}),el('div',{className:'grid2'},s.length?el('button',{className:'go',textContent:'Load the last save',onclick:()=>loadGame(which,s[0].n)}):'',el('button',{textContent:'Main menu',onclick:showTitle})));$('mid').querySelector('.x').hidden=true;}
   else if(k==='win'){const F=R.films||{};running=false;save('auto');cut([F.ending]).then(()=>won()).then(()=>{running=false;front(which);});}else if(k==='tyball')ui.msg('Tyball falls.');else if(k==='sleep'){ui.flash('#000');save('auto');}}};

/* ---------- panels ---------- */
function closeAll(){for(const p of ['bag','mid','map'])$(p).hidden=true;if(classic){classic.mapClose();classic.opt=null;}panel=null;sel=null;keys={};}
function show(n){if(!game||game.conv)return;if(charge>=0){charge=-1;$('power').hidden=true;if(classic)classic.swinging=false;}if(panel===n){closeAll();return;}closeAll();panel=n;if(n==='bag')bag();else if(n==='map')map();else if(n==='magic')magic();else if(n==='char')sheet();else if(n==='menu')menu();else if(n==='tune')tune();}
function mid(t,...k){for(const p of ['bag','map'])$(p).hidden=true;const m=$('mid');m.innerHTML='';m.append(el('div',{className:'top'},el('h2',{textContent:t}),el('button',{className:'x',textContent:'Close',onclick:()=>closeAll()})),...k);m.hidden=false;panel=panel||'mid';}
function ask(t,f){const i=el('input',{type:'text',maxLength:40});const go=()=>{closeAll();f(i.value);};i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')go();if(e.key==='Escape')closeAll();};panel='mid';mid(t,i,el('div',{style:'height:8px'}),el('button',{className:'go',textContent:'Speak',onclick:go}));setTimeout(()=>i.focus(),50);}
function slot(o,on,click,label){const b=el('button',{className:'slot'+(on?' on':''),onclick:click});if(o){b.append(icon(o));const n=game.count(o);if(n>1)b.append(el('em',{textContent:n}));b.title=game.plain(o);}else if(label)b.append(el('small',{textContent:label}));return b;}
const showable=k=>!isTrap(k.id)&&!isTrig(k.id)&&k.id!==271&&k.id!==288&&R.obj.get(k.id);
function bag(){const P=game.P,b=$('bag');b.hidden=false;const y=b.scrollTop;b.innerHTML='';const inside=bagOpen[bagOpen.length-1],world=bagOpen.length&&!game.has(bagOpen[0]);
  if(world&&!game.near(bagOpen[0],3)){bagOpen=[];return closeAll();}
  b.append(el('div',{className:'top'},el('h2',{textContent:'Your things'}),el('span',{className:'small',textContent:Math.round(game.load()/10)+' of '+Math.floor(P.maxload/10)+' stones'}),el('button',{className:'x',textContent:'Close',onclick:()=>{bagOpen=[];closeAll();}})));
  const S=(s,l)=>slot(P.wear[s],sel&&sel===P.wear[s],()=>{const o=P.wear[s];if(sel&&!o&&game.has(sel)){game.equip(sel,s);sel=null;}else if(sel&&o&&sel!==o&&game.useOn(sel,o))sel=null;else sel=o===sel?null:o;bag();},l);
  const body=doll(P);body.className='body';const w=P.left?['shield','weapon']:['weapon','shield'];
  b.append(el('div',{className:'doll'},el('div',{className:'col'},S('shoulder1','shoulder'),S('head','head'),S(w[0],w[0]==='weapon'?'weapon':'other hand'),S('hands','hands'),S('ring1','ring')),body,el('div',{className:'col'},S('shoulder2','shoulder'),S('body','body'),S(w[1],w[1]==='weapon'?'weapon':'other hand'),S('legs','legs'),S('ring2','ring'),S('feet','feet'))));
  if(inside){const l=game.kids(inside).filter(showable);b.append(el('div',{style:'display:flex;gap:8px;align-items:center;margin:4px 0'},el('h3',{textContent:'In the '+R.obj.get(inside.id).name,style:'flex:1;margin:0'}),l.length?el('button',{style:'padding:4px 10px;min-height:34px',textContent:world?'Take all':'Empty out',onclick:()=>{for(const o of l)moveOut(inside,o);bag();}}):'',el('button',{style:'padding:4px 10px;min-height:34px',textContent:'Shut',onclick:()=>{bagOpen.pop();sel=null;bag();}})));
    const g=el('div',{className:'pack'});for(const o of l)g.append(slot(o,sel===o,()=>{if(sel&&sel!==o&&game.has(sel)&&game.useOn(sel,o))sel=null;else sel=sel===o?null:o;bag();}));if(!l.length)g.append(el('span',{className:'small',textContent:'Empty.'}));b.append(g);}
  b.append(el('h3',{textContent:'Pack',style:'margin-top:8px'}));const g=el('div',{className:'pack'});for(const o of P.pack)g.append(slot(o,sel===o,()=>{if(sel&&sel!==o&&game.useOn(sel,o))sel=null;else sel=sel===o?null:o;bag();}));if(!P.pack.length)g.append(el('span',{className:'small',textContent:'Nothing yet.'}));b.append(g);
  const it=el('div',{id:'itembar'});if(sel&&(game.has(sel)||(inside&&game.kids(inside).includes(sel)))){const o=sel,c=R.obj.get(o.id)||{},own=game.has(o),B=el('div',{className:'b'}),add=(t,f)=>B.append(el('button',{textContent:t,onclick:()=>{f();if(panel==='bag')bag();}}));it.append(el('div',{textContent:game.describe(o)}),el('div',{className:'small',textContent:(game.mass(o)/10).toFixed(1)+' stones'+(R.weapon.has(o.id)?', slash '+R.weapon.get(o.id).slash+' bash '+R.weapon.get(o.id).bash+' stab '+R.weapon.get(o.id).stab:'')+(R.wear.has(o.id)?', protection '+R.wear.get(o.id).protection:'')}));
      if(inside&&game.kids(inside).includes(o))add('Take out',()=>{moveOut(inside,o);sel=null;});
      if(own||world){const u=c.use;if(u==='container')add('Open',()=>{bagOpen.push(o);sel=null;});else if(u&&(own))add({eat:'Eat',drink:'Drink',potion:'Drink',read:'Read',light:(R.light.get(o.id)||{}).on?'Put out':'Light',rune:'Into rune bag',rune_bag:'Open'}[u]||'Use',()=>{game.use(o);sel=null;if(game.holding)closeAll();});}
      if(own&&game.slotFor(o)&&!Object.values(P.wear).includes(o))add(R.wear.has(o.id)&&!/shield/.test(R.wear.get(o.id).slot)?'Wear':'Ready',()=>{game.equip(o);sel=null;});if(own&&Object.values(P.wear).includes(o))add('Take off',()=>{game.unequip(Object.keys(P.wear).find(k=>P.wear[k]===o));});
      if(own&&inside&&inside!==o&&!game.kids(inside).includes(o))add('Put in '+R.obj.get(inside.id).name,()=>{if(putIn(inside,o))sel=null;});if(own&&!c.use&&(R.combine||[]).some(k=>R.num(k.a)===o.id||R.num(k.b)===o.id))add('Use on...',()=>{game.use(o);closeAll();});
      if(own&&BARS&&BARS.on&&P.pack.includes(o))add(BARS.pinned(which,o)?'Off the belt':'On the belt',()=>BARS.pin(which,o));if(own){add('Drop',()=>{game.drop(o);sel=null;});if(game.count(o)>1)add('Drop one',()=>game.drop(o,1));}it.append(B);}
  else it.append(el('div',{className:'small',textContent:'Pick a thing to see what you can do with it. With one picked, tap another to use them together, or an empty place to put it on.'}));b.append(it);b.scrollTop=y;}
function moveOut(box,o){const k=game.kids(box),i=k.indexOf(o);if(i<0)return;if(!game.has(box)&&game.load()+game.mass(o)>game.P.maxload){ui.msg(game.t1(which==='uw2'?108:95));return;}k.splice(i,1);game.unpackKids(o);if(R.hold.has(box.id)===false&&box.i<1024)game.fire(o,[417,433]);game.give(o);}
function putIn(box,o){const h=R.hold.get(box.id),c=R.obj.get(o.id)||{};if(o===box)return false;if(R.hold.has(o.id)&&game.kids(o).includes(box))return false;const okKind={runes:c.use==='rune',scrolls:o.id>=304&&o.id<320,arrows:o.id>=16&&o.id<20,food:o.id>=176&&o.id<192||c.use==='eat',keys:c.use==='key'}[h&&h.accepts];if(h&&h.accepts!=='any'&&!okKind){ui.msg(game.t1(which==='uw2'?263:248));return false;}
  if(h&&h.capacity&&game.kids(box).reduce((s,k)=>s+game.mass(k),0)+game.mass(o)>h.capacity){ui.msg('That will not fit.');return false;}game.remove(o);game.give(o,box);return true;}
function sheet(){const P=game.P,g=el('div',{className:'stats'}),row=(a,b)=>g.append(el('div',{},el('span',{textContent:a}),el('b',{textContent:b})));const c=R.classes.find(k=>k.id===P.cls);row('Level',P.level);row('Experience',P.exp+(P.level<16?' / '+(R.level_at||[])[P.level]*50:''));row('Strength',P.str);row('Dexterity',P.dex);row('Intelligence',P.int);row('Vitality',P.hp+' / '+P.maxhp);row('Mana',P.mana+' / '+P.maxmana);row('Skill points',P.points);
  const s=el('div',{className:'stats',style:'margin-top:10px'});for(const k of R.skills)s.append(el('div',{},el('span',{textContent:k.name}),el('b',{textContent:P.skills[k.id]})));panel='char';mid(P.name+' the '+(c?c.name:''),g,el('h3',{textContent:'Skills',style:'margin-top:10px'}),s,el('p',{className:'small',style:'margin-top:10px;white-space:pre-wrap',textContent:game.condition()}),el('p',{className:'small',style:'margin:0',textContent:'Chant a mantra at a shrine to spend skill points.'}));}
function magic(){const P=game.P,box=el('div'),names={A:'An',B:'Bet',C:'Corp',D:'Des',E:'Ex',F:'Flam',G:'Grav',H:'Hur',I:'In',J:'Jux',K:'Kal',L:'Lor',M:'Mani',N:'Nox',O:'Ort',P:'Por',Q:'Quas',R:'Rel',S:'Sanct',T:'Tym',U:'Uus',V:'Vas',W:'Wis',Y:'Ylem'};
  const draw=()=>{box.innerHTML='';const sh=el('div',{id:'shelf'});for(let i=0;i<3;i++){const r=P.shelf[i];sh.append(slot(r?{id:232+UWRules.RUNES.indexOf(r)}:null,false,()=>{P.shelf.splice(i,1);draw();},'rune'));}const s=R.spellRune.get(P.shelf.join(''));sh.append(el('button',{className:'go',textContent:s&&(!s.hidden||P.known&&P.known[s.id])?'Cast '+s.name:'Cast',disabled:!P.shelf.length,onclick:()=>{closeAll();cast();}}),el('button',{textContent:'Clear',onclick:()=>{P.shelf=[];draw();}}));box.append(sh);
    const g=el('div',{className:'runes'});for(const r of P.runes){const b=el('button',{onclick:()=>{if(P.shelf.length>=3)P.shelf=[];P.shelf.push(r);draw();}},icon(232+UWRules.RUNES.indexOf(r)),names[r]);g.append(b);}if(!P.runes.length)g.append(el('span',{className:'small',style:'grid-column:1/-1',textContent:'You have no rune stones in a rune bag yet. Find a rune bag, then use rune stones to put them in it.'}));box.append(g);
    const l=R.spells.filter(s=>s.runes&&(!s.hidden||P.known&&P.known[s.id])&&[...s.runes].every(r=>P.runes.includes(r))).sort((a,b)=>a.circle-b.circle);if(l.length){box.append(el('h3',{textContent:'Spells you can lay out',style:'margin-top:10px'}));const k=el('div',{className:'spells'});for(const s of l){const can=Math.ceil(P.level/2)>=s.circle;k.append(el('button',{disabled:!can,onclick:()=>{P.shelf=[...s.runes];draw();}},el('span',{textContent:s.name+' ('+[...s.runes].map(r=>names[r]).join(' ')+')'}),el('span',{className:'small',textContent:can?s.circle*3+' mana':'level '+(s.circle*2-1)})));}box.append(k);}};
  draw();panel='magic';mid('Magic',el('div',{className:'small',textContent:'Mana '+P.mana+' of '+P.maxmana+'. Aim, then press V (or the cast button) to cast what is on the shelf.'}),box);}
function cast(){const s=R.spellRune.get(game.P.shelf.join(''));if(!game.P.shelf.length){show('magic');return;}if(game.cast()&&s){(game.P.known||(game.P.known={}))[s.id]=1;}}
function tune(){const g=el('div',{style:'display:grid;grid-template-columns:repeat(5,1fr);gap:6px'});let t='';const hit=n=>{t=(t+n).slice(-12);note([262,294,330,349,392,440,494,523,587,659][(n+9)%10]);if(!G.uw2&&t.endsWith('354237875')&&game.no===2&&!game.P.quest.cup){game.P.quest.cup=1;game.give(game.make(174));ui.msg(game.t1(136));}};for(let i=0;i<10;i++)g.append(el('button',{textContent:i,onclick:()=>hit(i)}));tune.hit=hit;panel='tune';mid('Play a tune',g);}
/* the Rabblings button in the game's own menu (Master Rules 1.13): opens the shared menu (UMENU, badge below) */
function rabButton(){const b=el('button',{type:'button',textContent:'Rabblings'});if(!window.RabMenu||!UMENU)return '';RabMenu.mark(b,28);b.onclick=()=>UMENU.open();return b;}
function menu(){const L=view.U.uMode.value,W=['Light: the game\'s steps','Light: smooth','Light: bright'];const sl=el('div',{style:'display:grid;gap:8px'},el('div',{className:'grid2'},...['1','2','3','4'].map(n=>{const i=saves(which).find(s=>s.n===n);return el('button',{textContent:'Save '+n+(i?': '+i.name+' L'+i.level:' (empty)'),onclick:()=>{ui.msg(save(n)?'Game saved.':'Could not save: this browser has no room left.');closeAll();}});})),
   el('button',{textContent:'Load a save',disabled:!saves(which).length,onclick:()=>{const b=el('div');mid('Load',b);pickSave(which,b,()=>{closeAll();});}}),el('div',{className:'grid2'},el('button',{textContent:W[L],onclick:e=>{const v=(view.U.uMode.value+1)%3;view.U.uMode.value=v;opt.set('light',v);e.target.textContent=W[v];}}),el('button',{textContent:'Sound: '+(mute?'off':'on'),onclick:e=>{mute=!mute;opt.set('mute',mute?1:0);sndVol();e.target.textContent='Sound: '+(mute?'off':'on');}}),el('button',{textContent:'Controls',onclick:()=>RabPad.openSetup()}),el('button',{textContent:'Rest here (camp)',onclick:()=>{closeAll();game.sleep(game.all().some(o=>o.id===289));}})),el('button',{textContent:'Main menu',onclick:()=>{save('auto');showTitle();}}),rabButton());
  panel='menu';mid('Menu',sl,el('p',{className:'small',style:'margin:10px 0 0',textContent:'WASD move, arrows or drag to look, hold Shift to walk carefully (you stop at ledges), Space jump. E or click uses what you point at, L looks at it. Hold F (or right mouse) to draw back, let go to strike: look up to bash, down to stab. I bag, C character, R magic, V cast, M map.'}));}

/* ---------- the map ---------- */
function map(){if(classic&&classic.on&&!padLast&&classic.mapOpen()){panel='map';return;}const P=game.P,m=$('map'),c=m.querySelector('canvas'),g=c.getContext('2d'),S=12,seen=P.seen[game.no]||{},L=game.L;m.hidden=false;m.querySelector('h2').textContent=which==='uw1'?'Level '+(game.no+1):place();m.querySelector('.x').onclick=closeAll;
  g.fillStyle='#d3c096';g.fillRect(0,0,768,768);for(let y=0;y<64;y++)for(let x=0;x<64;x++){if(!seen[y*64+x])continue;const t=L.tiles[y*64+x],X=x*S,Y=(63-y)*S,lq=game.liquid(x+.5,y+.5);g.fillStyle=lq==='water'?'#7f9fc4':lq==='lava'?'#d0703a':t.list.some(o=>o.id===356)?'#a5835a':'#b89c6a';g.beginPath();const p=[[0,1],[1,1],[1,0],[0,0]],q={2:[0,1,2],3:[0,1,3],4:[1,2,3],5:[0,2,3]}[t.type]||[0,1,2,3];q.forEach((i,k)=>g[k?'lineTo':'moveTo'](X+p[i][0]*S,Y+p[i][1]*S));g.closePath();g.fill();}
  g.strokeStyle='#4a3520';g.lineWidth=2;for(let y=0;y<64;y++)for(let x=0;x<64;x++){if(!seen[y*64+x])continue;const t=L.tiles[y*64+x],X=x*S,Y=(63-y)*S,ln=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();},sol=(i,j)=>{const n=game.w.tile(x+i,y+j);return !n||!n.type;};if(sol(0,1)&&![2,3].includes(t.type))ln(X,Y,X+S,Y);if(sol(0,-1)&&![4,5].includes(t.type))ln(X,Y+S,X+S,Y+S);if(sol(1,0)&&![3,5].includes(t.type))ln(X+S,Y,X+S,Y+S);if(sol(-1,0)&&![2,4].includes(t.type))ln(X,Y,X,Y+S);if(t.type===2||t.type===5)ln(X,Y+S,X+S,Y);if(t.type===3||t.type===4)ln(X,Y,X+S,Y+S);
    const d=t.list.find(o=>isDoor(o.id)&&((o.id&7)!==7||o.found||o.id>=328));if(d){g.fillStyle='#5c2f14';d.heading&2?g.fillRect(X+S/2-2,Y+1,4,S-2):g.fillRect(X+1,Y+S/2-2,S-2,4);}if(t.list.some(o=>o.id===416&&L.things[o.link]&&L.things[o.link].id===385&&L.things[o.link].z)){g.fillStyle='#7a3a8a';g.fillRect(X+3,Y+3,S-6,S-6);}}
  g.font='600 13px system-ui';g.fillStyle='#2c1c0c';for(const n of P.notes[game.no]||[])g.fillText(n[2],n[0],n[1]);
  g.save();g.translate(P.x*S,(64-P.y)*S);g.rotate(P.yaw);g.fillStyle='#b02a20';g.beginPath();g.moveTo(0,-9);g.lineTo(6,7);g.lineTo(0,3);g.lineTo(-6,7);g.fill();g.restore();
  c.onclick=e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*768,y=(e.clientY-r.top)/r.height*768;const N=P.notes[game.no]||(P.notes[game.no]=[]),i=N.findIndex(n=>Math.abs(n[1]-6-y)<12&&x>n[0]-6&&x<n[0]+n[2].length*8);const inp=el('input',{type:'text',maxLength:40,value:i>=0?N[i][2]:''});const done=()=>{if(i>=0)N.splice(i,1);if(inp.value.trim())N.push([x,y,inp.value.trim()]);$('mid').hidden=true;panel='map';map();};inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')done();};mid('Map note',inp,el('div',{style:'height:8px'}),el('button',{className:'go',textContent:'Keep',onclick:done}));setTimeout(()=>inp.focus(),50);};}

/* ---------- talking ---------- */
function portrait(C){const w=C.face||C.npc.npc.whoami,ch=G.gr('CHARHEAD'),p=w&&ch[w-1]||G.gr(G.uw2?'GHED':'GENHEAD')[C.npc.id-64]||G.gr('GENHEAD')[C.npc.id-64];if(p)return canv(p,G.pal);const c=G.crit.get(C.npc.id-64),f=c&&c.frame(c.anim('idle',0)[0]);return canv(f,G.pal);}
/* in Classic the original's own conversation screen is drawn by classic.js; our panel stays hidden (the trade box still opens when bartering) */
/* (a controller cannot point at the original's talk screen or map, so a talk or map opened with one uses our own panels, which it can work) */
let padLast=false,talkPlain=false,talkNow=null;addEventListener('keydown',e=>{padLast=!!e.rabpad;
  /* a controller picked up while the original's talk screen or map is open (from the mouse or keys): it goes on in our own panel, and this press only changes over */
  if(!padLast||!game||!classic||!classic.on)return;if(!$('talk').hidden&&cTalk()&&game.conv&&talkNow){e.preventDefault();e.stopImmediatePropagation();talkTurn(true);}
  else if(panel==='map'&&$('map').hidden&&$('mid').hidden&&e.code!=='Escape'&&e.code!=='KeyM'){e.preventDefault();e.stopImmediatePropagation();closeAll();map();panel='map';}},true);addEventListener('pointerdown',()=>{padLast=false;},true);
const cTalk=()=>!!(classic&&classic.on&&!talkPlain);
function talkOpen(C){closeAll();talkPlain=padLast;talkNow=null;$('says').innerHTML='';$('talk').hidden=false;document.body.classList.toggle('uwctalk',!!cTalk());if(cTalk())classic.talkStart(C);talkFace(C);talkNext();}
function talkFace(C){const f=$('talk').querySelector('.face'),p=portrait(C),g=f.getContext('2d');f.width=p.width;f.height=p.height;g.drawImage(p,0,0);$('talk').querySelector('h2').textContent=C.name.charAt(0).toUpperCase()+C.name.slice(1);talkOpen.face=C.face;}
let talkHeard=false;   /* the talker has said something since your last answer */
function line(t,c){talkHeard=c!=='me';if(cTalk())classic.talkLine(t,c==='me'?'me':c==='pr'?'pr':'say');const s=$('says');s.append(el('p',{className:c||'',textContent:String(t).replace(/\\\w/g,'').trim()}));s.scrollTop=1e6;}
function talkNext(a){const C=game.conv,O=$('opts');O.innerHTML='';for(let n=0;n<300;n++){let v;try{v=game.talkStep(a);}catch(e){console.error(e);ui.log(e.message);game.endTalk();v=null;}a=undefined;
    if(!v){talkNow=null;const leave=talkLeave;/* the original, at the end: when the talker had the last word it waits for a key or a click (with nothing written on the
       scroll), then fades out; when your answer ended it, it fades out at once (seen on DOSBox with Julia and Shak) */
      if(cTalk()){const out=()=>classic.fadeOut(()=>{if(!game.conv&&!$('talk').hidden)leave();});if(talkHeard)classic.talkWait(out,true);else{classic.lines=[];out();}}O.append(el('button',{className:'go',textContent:'Leave',onclick:leave}));$('trade').hidden=true;stats();break;}
    if(C.face!==talkOpen.face)talkFace(C);
    if(v.say)line(v.say);else if(v.print)line(v.print,'pr');else if(v.said)line(v.said,'me');
    if((v.say&&/\\m\s*$/.test(v.say)&&cTalk())||v.menu||v.ask||v.wait){talkNow=v;talkShow(v);break;}}}
/* what the talk waits for now. In Classic, words ending in the script's \m wait behind the original's [MORE], then a blank row */
function talkShow(v){const O=$('opts');
  if(v.say){if(cTalk())classic.talkMore(()=>{classic.talkBlank();talkNext();});else talkNext();}
  else if(v.menu){v.menu.forEach((m,i)=>O.append(el('button',{textContent:(i+1)+'. '+m.replace(/\\\w/g,'').trim(),onclick:()=>talkNext(i)})));if(cTalk())classic.talkMenu(v.menu,i=>talkNext(i));trade();}
  else if(v.ask){if(cTalk()){classic.talkAsk(t=>talkNext(t));return;}const i=el('input',{type:'text',maxLength:40,placeholder:'Your answer'}),go=()=>talkNext(i.value);i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')go();};O.append(i,el('button',{className:'go',textContent:'Say it',onclick:go}));setTimeout(()=>i.focus(),50);}
  else if(v.wait){if(cTalk())classic.talkWait(()=>talkNext());O.append(el('button',{textContent:'Go on',onclick:()=>talkNext()}));}}
function talkLeave(){$('talk').hidden=true;$('trade').hidden=true;keys={};view.sync();if(classic)classic.talkEnd();document.body.classList.remove('uwctalk');}
/* the look was changed (the Rabblings menu) while something of the original's screen was open: a talk goes on in the other look from
   the same words and answers; the original's map and options screen are closed, since ours have no such screens to go on with */
function lookTurned(){if(panel==='opts'||panel==='map')closeAll();if(!game||$('talk').hidden)return;if(!game.conv||!talkNow){talkLeave();return;}talkTurn(false);}
function talkTurn(plain){classic.talkEnd();talkPlain=plain;const c=cTalk();document.body.classList.toggle('uwctalk',c);$('opts').innerHTML='';
  if(c){classic.talkStart(game.conv);for(const p of Array.from($('says').children).slice(-8))classic.talkLine(p.textContent,p.className==='me'?'me':p.className==='pr'?'pr':'say');}
  trade();talkShow(talkNow);}
function trade(){const C=game.conv,T=$('trade');if(!C)return;T.hidden=!(C.barter||game.all().length)||!!cTalk();if(T.hidden)return;   /* in Classic the original's own trade places are used (classic.js) */const y=T.scrollTop;T.innerHTML='';
  const side=(t,l,pick,n)=>{const g=el('div',{className:'pack',style:'grid-template-columns:repeat(auto-fill,minmax(44px,1fr))'});for(const o of l)g.append(slot(o,pick.includes(o),()=>{const i=pick.indexOf(o);if(i>=0)pick.splice(i,1);else if(pick.length<n)pick.push(o);trade();}));if(!l.length)g.append(el('span',{className:'small',textContent:'Nothing.'}));return el('div',{},el('h3',{textContent:t}),g);};
  T.append(side(C.barter?'You offer':'Things to show or give',game.all().filter(o=>!(o.kids&&o.kids.filter(showable).length)),C.mine,4));if(C.barter)T.append(side('You ask for',C.wares(),C.theirs,4));T.scrollTop=y;}

/* ---------- pointing, using, fighting ---------- */
const nice=o=>{const s=game.plain(o);if(o.npc&&o.npc.whoami){const n=G.text.get(7,o.npc.whoami+16);if(n)return n;}return s;};
function target(nx,ny){const h=view.pick(nx,ny,9);return h;}
/* a point of the page as -1..1 across the 3D picture (the whole page, or the original's window in Classic) */
function toView(cx,cy){const r=view.V.canvas.getBoundingClientRect();return [(cx-r.left)/r.width*2-1,1-(cy-r.top)/r.height*2];}
function act(h,look){if(!h)return;const o=h.o;if(!o){if(look||(h.kind==='w'&&!game.holding&&h.d<2.5)){h.kind==='w'?game.lookWallTex(h.tex):look&&game.lookFloor(h.tx,h.ty);}return;}
  if(look)return game.look(o);if(!game.near(o,o.npc?3.2:undefined)&&h.d>game.R.movement.reach*(game.on('telekinesis')?4:1.25)){ui.msg(game.t1(which==='uw2'?107:94));return;}
  /* the second game in Classic: a thing is used only within about a square and a half of your feet, height counted (DOSBox, level
     24's lever 915, half a square up the wall: used from 1.3 squares, "You are unable to use that from here." from 1.7; level 33's
     lever 951, a square and a quarter up: refused from 0.94); ours' own reach is kept outside Classic and in the first game */
  if(G.uw2&&!o.npc&&classic&&classic.on&&!game.on('telekinesis')&&o.tx!==undefined){const P=game.P,dx=o.tx+(o.x+.5)/8-P.x,dy=o.ty+(o.y+.5)/8-P.y,dz=o.z/32-P.z;if(Math.hypot(dx,dy,dz)>1.5){ui.msg(game.t1(200));return;}}
  if(game.holding)return game.use(o);const c=R.obj.get(o.id)||{};if(o.npc)return game.talkTo(o);if((o.id&7)===7&&o.id===327&&!o.found)return game.look(o);
  if(c.use==='door'||c.use==='switch'||c.use==='container'&&!c.take||c.use==='fountain'||c.use==='shrine'||c.use==='anvil'||c.use==='bed'||c.use==='silver_tree'||c.use==='portal_gem')return c.use==='portal_gem'?game.gem():game.use(o);
  if(o.id===343||(!o.npc&&o.id===366&&G.terrainW(game.L.tex.walls[o.owner])===2))return ui.shrine();if(game.canTake(o))return game.take(o);if(game.kids(o).some(k=>k.id===418||k.id===434))return game.use(o);game.look(o);}
function useAhead(look){act(aimAt||target(0,0),look);}
/* ---------- the painted bars of the full screen (wide.js) ---------- */
let BARS=null;
const SPELLPIC=[[/fire|flame|burn/i,'shot/fire'],[/lightning|electric/i,'shot/lightning'],[/magic arrow|missile|arrow/i,'shot/magic'],[/poison/i,'shot/poison'],[/heal/i,'shot/energy'],[/curse|fear|death|slay/i,'shot/curse'],[/cold|frost|ice/i,'shot/frost'],[/acid/i,'shot/acid']];
function makeBars(){if(BARS||!window.UWWide)return;BARS=UWWide.create({game:()=>game,which:()=>which,show:n=>{if(n==='bag')bagOpen=[];show(n);},icon,store:{get:k=>{try{return JSON.parse(opt.get(k)||'null');}catch(e){return null;}},set:(k,v)=>opt.set(k,JSON.stringify(v))},wanted:()=>opt.get('bars')!=='0',stone:()=>opt.get('stone')==='1',
  key:(k,down)=>{if(running)dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:k}));},count:o=>game.count(o),plain:o=>game.plain(o),things:()=>game.P.pack.filter(showable),
  useful:o=>{const c=R.obj.get(o.id)||{};return R.weapon.has(o.id)||['eat','drink','potion','read','light','key'].includes(c.use);},
  use:o=>{if(!running||panel||game.conv)return;if(R.weapon.has(o.id))game.equip(o);else{game.use(o);held();}},
  spells:()=>{const P=game.P;return R.spells.filter(s=>s.runes&&(!s.hidden||P.known&&P.known[s.id])&&[...s.runes].every(r=>P.runes.includes(r))&&Math.ceil(P.level/2)>=s.circle).sort((a,b)=>a.circle-b.circle).map(s=>({id:s.id,name:s.name,runes:s.runes,cost:s.circle*3}));},
  cast:s=>{if(!running||panel||game.conv)return;game.P.shelf=[...s.runes];cast();},
  rune:s=>{const p=SPELLPIC.find(([r])=>r.test(s.name));return p?RabSkin.img(...p[1].split('/'),s.name):icon({id:232+UWRules.RUNES.indexOf(s.runes[0])});}});}
/* a click with one of the verbs lit does that and nothing else, as the original's icons do */
function verbAct(h){if(game.holding)return act(h,false);const m=BARS.verb,o=h&&h.o;if(m==='look')return act(h,true);if(!o){if(m==='use'||m==='grab')act(h,false);return;}
  if(m==='talk')return o.npc?act(h,false):ui.msg(classic?classic.noTalk(game):'You cannot talk to that!');
  if(m==='grab'){if(game.canTake(o)&&(game.near(o)||h.d<=game.R.movement.reach*1.25))return game.take(o);return act(h,true);}
  act(h,false);}
function held(){const h=$('held'),o=game&&game.holding;h.hidden=!o;if(o)h.querySelector('span').textContent='Use '+R.obj.get(o.id).name+' on...';}
$('held').querySelector('button').onclick=()=>{game.holding=null;held();};
function drawBack(){if(!game||!running||panel||game.conv||charge>=0||game.P.swimming)return;charge=0;const p=game.P.pitch;how=p>.18?'bash':p<-.3?'stab':'slash';game.P.drawn=true;}
function letGo(){if(charge<0)return;const c=charge;charge=-1;$('power').hidden=true;if(!game||!running)return;if(c<.12){swing=null;return;}swing={t:0,how};game.aimThing=aimAt&&aimAt.o||null;
  /* Classic: an arrow goes where the pointer is, as the original's (UW.EXE 0x2776D) */let ray=null;if(classic&&classic.on&&mouse.on){target(mouse.x,mouse.y);const d=view.ray.ray.direction;ray={yaw:Math.atan2(d.x,-d.z),pitch:Math.atan2(d.y,Math.hypot(d.x,d.z))};}
  setTimeout(()=>{if(running)game.strike(Math.min(1,c),how,ray);},130);}
/* the arm and weapon at the bottom of the view: 28 pictures for each kind of weapon (three blows of nine, then ready) */
let armPics=null;
function arm(dt){const c=$('arm'),W=c.clientWidth||innerWidth,H=c.clientHeight||innerHeight;if(c.width!==W>>1||c.height!==H>>1){c.width=W>>1;c.height=H>>1;}const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);const P=game.P;if(swing){swing.t+=dt;if(swing.t>.45)swing=null;}if(!P.drawn||P.dead)return;
  if(charge<0&&!swing&&(P.idle=(P.idle||0)+dt)>6){P.drawn=false;P.idle=0;return;}if(charge>=0||swing)P.idle=0;
  const o=game.weapon(),w=o&&R.weapon.get(o.id),k={sword:0,axe:1,mace:2,unarmed:3}[w?w.skill:'unarmed']??0,file=G.uw2?'WEAP':'WEAPONS',pics=G.gr(file),dat=G.files.get('DATA/'+(G.uw2?'WEAP.DAT':'WEAPONS.DAT')),per=G.uw2?31:28;if(o&&!w)return;const base=((P.left?4:0)+k)*per,b={slash:0,bash:1,stab:2}[how];
  /* UW2 keeps a table of which picture comes when for each blow; in the first game the nine follow one another */
  const blk=((P.left?4:0)+k)*97,seq=G.uw2?Array.from(dat.subarray(blk+1+3+(b===1?9:b===2?18:0),blk+1+3+(b===1?18:b===2?25:9)),v=>v&31):[0,1,2,3,4,5,6,7,8].map(i=>i+b*9),pull=G.uw2&&b===2?2:4;
  let f=G.uw2?27:27;if(charge>=0)f=seq[Math.min(pull-1,Math.floor(charge*pull))];else if(swing)f=seq[Math.min(seq.length-1,pull+Math.floor(swing.t/.45*(seq.length-pull)))];const p=pics[base+f];if(!p||p.w<4)return;const key=base+f;armPics=armPics||new Map();if(!armPics.has(key))armPics.set(key,canv(p,G.pal));
  const vw=G.uw2?208:174,vh=G.uw2?128:112,set=G.uw2?blk+35:base*2,x=dat[set+f],y=dat[set+per+f],s=Math.max(c.height/vh*.92,c.width/vw*.5);g.imageSmoothingEnabled=false;g.drawImage(armPics.get(key),c.width/2+(x-vw/2)*s,c.height-y*s,p.w*s,p.h*s);}

/* ---------- keys, mouse, touch, controllers ---------- */
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(classic&&classic.on&&(classic.optKey(e)||classic.talkKey(e))){e.preventDefault();return;}const k=e.code;if(/^Arrow|Space|Tab/.test(k))e.preventDefault();if(e.repeat)return;keys[k]=true;if(!running)return;
  if(game.conv||!$('talk').hidden){const n=/^Digit([1-9])$/.exec(k);if(n){const b=$('opts').querySelectorAll('button')[+n[1]-1];if(b)b.click();}else if(k==='Enter'||k==='Escape'){const b=$('opts').querySelector('button.go');if(b)b.click();}return;}
  if(panel==='tune'&&/^Digit/.test(k)){tune.hit(+k.slice(5));return;}
  if(k==='Escape'){if(game.holding){game.holding=null;held();}else if(panel){if(!game.P.dead)closeAll();}else show('menu');return;}if(game.P.dead)return;
  if(k==='KeyI'){bagOpen=[];show('bag');}else if(k==='KeyC')show('char');else if(k==='KeyR')show('magic');else if(k==='KeyM')show('map');else if(!panel){if(/^Digit/.test(k)&&BARS&&BARS.digit(+k.slice(5)));else if(k==='PageUp'||k==='PageDown'||k==='Home')lookStep({PageUp:3,PageDown:1,Home:2}[k]);else if(/^Digit[123]$/.test(k))lookStep(+k.slice(5));else if(k==='KeyE')useAhead();else if(k==='KeyL')useAhead(true);else if(k==='KeyV')cast();else if(k==='KeyF')drawBack();}});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyF')letGo();});addEventListener('blur',()=>{keys={};letGo();});
const cv=$('view');cv.addEventListener('contextmenu',e=>e.preventDefault());
/* In Classic the original's mouse: a right click in the window does what the lit icon says, or looks when none is lit (in fight
   mode the right button still draws back); a left click keeps doing what it does in ours */
let rclick=null;
/* The first game's Get in Classic (seen on DOSBox, level 1): pressing the right button on a thing within reach takes it into the
   hand at once (it becomes the pointer); letting go over the pack or the body puts it there, letting go over the 3D window puts it
   down again (classicPut), so a right click on a thing on the floor only moves it a little, as in the original */
let rget=false;
function classicPut(e){const h=classic.hand;if(!h)return;
  /* put down low in the window, thrown from higher up, or refused: the programs' own rule (game.js letGo) */
  const m=classic.at(e),uw2=G.uw2;if(!game.letGo(h,m.x-(uw2?16:52),199-m.y-(uw2?54:67))){ui.msg(game.t1(uw2?269:253));return;}classic.drop();}   /* "There is no space to drop that." and it stays in the hand */
cv.addEventListener('pointerdown',e=>{if(!running)return;if(panel&&!game.P.dead){closeAll();return;}if(e.pointerType==='mouse'&&e.button===2){
    if(classic&&classic.on&&classic.mode==='get'&&!game.conv&&!classic.hand&&!game.aiming){   /* both games (the second's on DOSBox: Get on the scroll in the start room took it into the hand) */const h=target(...toView(e.clientX,e.clientY)),o=h&&h.o;
      if(o&&game.canTake(o)&&(game.near(o)||h.d<=game.R.movement.reach*1.25)){if(game.take(o)){classic.take(o);rget=true;try{cv.setPointerCapture(e.pointerId);}catch(x){}}return;}}
    if(classic&&classic.on&&(classic.mode!=='fight'||game.aiming)&&!game.conv){rclick={x:e.clientX,y:e.clientY};return;}drawBack();return;}if(classic&&classic.on&&classic.mode==='fight'&&!game.conv||BARS&&BARS.on&&BARS.verb==='attack'&&!game.conv){drawBack();if(classic)classic.swinging=true;return;}if(drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),far:0};try{cv.setPointerCapture(e.pointerId);}catch(x){}});
cv.addEventListener('pointermove',e=>{[mouse.x,mouse.y]=toView(e.clientX,e.clientY);mouse.on=e.pointerType==='mouse';if(!drag||drag.id!==e.pointerId||!running)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.far+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;if(drag.far>7)look(dx*.0042,dy*.0042);});
const up=e=>{if(rget&&e.pointerType==='mouse'&&e.button===2){rget=false;try{cv.releasePointerCapture(e.pointerId);}catch(x){}
    const r=view.V.canvas.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom)classicPut(e);
    else if(classic.hand)classic.down({clientX:e.clientX,clientY:e.clientY,button:0,preventDefault(){}});return;}
  if(rclick&&e.pointerType==='mouse'&&e.button===2){const r=rclick;rclick=null;if(e.type==='pointerup'&&Math.abs(e.clientX-r.x)+Math.abs(e.clientY-r.y)<=7&&running&&!panel&&!game.conv){if(game.aiming){markAt(e);return;}const h=target(...toView(e.clientX,e.clientY));if(classic.mode)classicAct(h,false);else act(h,true);}return;}
  if((e.pointerType==='mouse'&&e.button===2)||(classic&&classic.swinging)){if(classic)classic.swinging=false;letGo();return;}if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(e.type==='pointerup'&&d.far<=7&&running&&!panel&&!game.conv){if(game.aiming&&e.pointerType!=='mouse')return markAt(e);const h=target(...toView(e.clientX,e.clientY));if(classic&&classic.on)return classicAct(h,e.shiftKey||performance.now()-d.t>550);if(BARS&&BARS.on&&BARS.verb&&!e.shiftKey)return verbAct(h);act(h,e.shiftKey||performance.now()-d.t>550);}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
/* Looking up and down goes no further than the original's: four key presses each way, the horizon moving about 9 of the
   game's pixels a press, 36 at most (measured in DOSBox, both directions), which is 0.465 of a radian through its lens. */
/* (the games tilt the eye by 1/64 of a turn a press, four at most: read from its view numbers as it drew, and its pictures match to the dot) */
const pitchMax=()=>Math.PI/8;
function look(dx,dy){const P=game&&game.P;if(!P||panel||game.conv)return;P.yaw=(P.yaw+dx+Math.PI*2)%(Math.PI*2);P.pitch=Math.max(-pitchMax(),Math.min(pitchMax(),P.pitch-dy));}
/* the original's keys: 3 looks up a step, 1 down a step, 2 straight ahead */
function lookStep(k){const P=game&&game.P;if(!P)return;if(k===2){P.pitch=0;return;}const st=pitchMax()/4,n=Math.round(P.pitch/st)+(k===3?1:-1);P.pitch=Math.max(-4,Math.min(4,n))*st;}
for(const b of document.querySelectorAll('#touch button')){const k=b.dataset.k;const dn=e=>{e.preventDefault();dispatchEvent(new KeyboardEvent('keydown',{code:k}));},u=e=>{e.preventDefault();dispatchEvent(new KeyboardEvent('keyup',{code:k}));};b.addEventListener('pointerdown',dn);b.addEventListener('pointerup',u);b.addEventListener('pointercancel',u);b.addEventListener('pointerleave',u);b.addEventListener('contextmenu',e=>e.preventDefault());}
$('bInv').onclick=()=>{bagOpen=[];show('bag');};$('bChar').onclick=()=>show('char');$('bMagic').onclick=()=>show('magic');$('bMap').onclick=()=>show('map');$('bMenu').onclick=()=>show('menu');
/* the original's own map or talk is up: a controller's first press is let through, to change over to ours */
const overOriginal=()=>!!classic&&(panel==='map'&&classic.mapView||!!(game&&game.conv)&&!!talkNow&&cTalk());
RabPad.setup({game:'underworld',title:'Ultima Underworld',menus:['#title','#bag','#map','#mid','#talk'],touch:{sel:'#touch',display:'flex'},active:()=>running&&(!panel&&!(game&&game.conv)||overOriginal()),
  actions:[{id:'fwd',label:'Move forward',key:'KeyW',pad:['a1-','b12']},{id:'back2',label:'Move back',key:'KeyS',pad:['a1+','b13']},{id:'left',label:'Step left',key:'KeyA',pad:['a0-']},{id:'right',label:'Step right',key:'KeyD',pad:['a0+']},{id:'turnL',label:'Turn left',key:'ArrowLeft',pad:['b14']},{id:'turnR',label:'Turn right',key:'ArrowRight',pad:['b15']},
   {id:'walk',label:'Walk carefully (stops at ledges)',key:'ShiftLeft',pad:['b10']},{id:'use',label:'Use, take, talk',key:'KeyE',pad:['b0']},{id:'jump',label:'Jump, or rise when flying',key:'Space',pad:['b2']},{id:'down',label:'Sink when flying',key:'KeyQ',pad:['b4']},{id:'attack',label:'Attack (hold, then let go)',key:'KeyF',pad:['b7']},{id:'cast',label:'Cast the spell on the shelf',key:'KeyV',pad:['b3']},{id:'look',label:'Look at',key:'KeyL',pad:['b5']},
   {id:'map',label:'Map',key:'KeyM',pad:['b6']},{id:'bag',label:'Bag',key:'KeyI',pad:['b9']},{id:'magic',label:'Magic',key:'KeyR',pad:['b11']},{id:'char',label:'Character',key:'KeyC'},{id:'menu',label:'Menu',key:'Escape',pad:['b1']}],
  look:(dx,dy)=>{if(!running||panel)return false;look(dx,dy);return true;}});
try{RabSkin.apply();}catch(e){}

/* ---------- sound: our stand-in effects, used only if the original's sound cannot start ---------- */
const MIX=RabMixer.create({});let AC=null,mute=opt.get('mute')==='1';
function ac(){MIX.unlock();AC=MIX.context();return AC;}addEventListener('pointerdown',()=>ac(),{once:true});addEventListener('keydown',()=>ac(),{once:true});
function note(f,d,v,type){const a=AC;if(!a||mute)return;const o=a.createOscillator(),g=a.createGain();o.type=type||'triangle';o.frequency.value=f;g.gain.setValueAtTime(v||.15,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+(d||.35));o.connect(g).connect(MIX.output());o.start();o.stop(a.currentTime+(d||.35));return o;}
function noise(d,v,f0,f1){const a=AC;if(!a||mute)return;const n=Math.floor(a.sampleRate*d),b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*(1-i/n);const s=a.createBufferSource(),q=a.createBiquadFilter(),g=a.createGain();s.buffer=b;q.type='lowpass';q.frequency.setValueAtTime(f0,a.currentTime);q.frequency.exponentialRampToValueAtTime(f1||f0,a.currentTime+d);g.gain.value=v;s.connect(q).connect(g).connect(MIX.output());s.start();}
/* ---------- the games' own sound: music and effects through our FM synthesiser (sound.js), in an AudioWorklet ---------- */
const SND={node:null,ready:null,game:null,fx:[],turn:{},song:null,mood:null};
function sndStart(){const a=ac();if(!a||!a.audioWorklet||SND.ready)return SND.ready;
  SND.ready=(async()=>{try{const url=URL.createObjectURL(new Blob([RabAdlib.workletSource()],{type:'text/javascript'}));await a.audioWorklet.addModule(url);
    SND.node=new AudioWorkletNode(a,'rab-adlib',{numberOfInputs:0,outputChannelCount:[2]});SND.node.connect(MIX.output());if(window.UW_TEST){SND.an=a.createAnalyser();SND.node.connect(SND.an);}sndVol();}catch(e){console.warn('original sound unavailable',e);SND.node=null;}})();return SND.ready;}
const level=(k,def)=>{const v=opt.get(k);return v==null||v===''||isNaN(v)?def:+v;};   /* 0 is a level too: silent */
function sndVol(){if(SND.node)SND.node.port.postMessage({musicVol:mute||opt.get('musicOff')==='1'?0:level('music',.5),fxVol:mute||opt.get('sfxOff')==='1'?0:level('sfx',.6)});}   /* musicOff, sfxOff: the original's options screen */
async function sndGame(g){const GG=games[g];if(!GG)return;await sndStart();if(!SND.node||SND.game===g)return;SND.game=g;SND.song=null;
  SND.node.port.postMessage({bank:RabAdlib.readAD(GG.files.get('SOUND/UW.AD'))});SND.fx=UW.readEffects(GG.files.get('SOUND/SOUNDS.DAT'),GG.uw2);}
/* a song by name, looped; the same song again does nothing */
async function song(name){if(!name){if(SND.node&&SND.song){SND.node.port.postMessage({stop:true});SND.song=null;}return;}if(SND.song===name)return;await sndGame(which);if(!SND.node)return;
  const f=G&&G.files.get('SOUND/'+name+'.XMI');const x=f&&RabAdlib.readXMI(f);if(!x)return;SND.song=name;SND.node.port.postMessage({song:x,loop:true});}
/* the music for what is going on: called now and then while playing */
function mood(m){if(!R||!R.music||SND.mood===m)return;SND.mood=m;let l=R.music[m];if(l==null&&m!=='explore')l=R.music.explore;if(Array.isArray(l))l=l[Math.floor(Math.random()*l.length)];song(l||null);}
function loadVoc(k){const v=G&&G.files.get(k);if(!v||!AC||mute)return false;if(!MIX.has(k)){let d;try{d=RabVOC.readVoc(v);}catch(e){return false;}MIX.add(k,d.samples,d.rate);}return true;}
function voc(n){const k='SOUND/SP'+String(n).padStart(2,'0')+'.VOC';return loadVoc(k)&&!!MIX.play(k,{vol:+(opt.get('sfx')||.6)});}
/* sounds from where they happen (audio/space.js), when the player chose that: four more synthesiser voices, each put where its sound is */
const EAR=RabSpace.create(MIX,{unit:.45,blocked:(a,b)=>game&&game.w&&game.w.clear(a.x,-a.z,a.y,b.x,-b.z,b.y)?0:.8}),FAR={list:[],turn:0,game:null};let measured=0;
const spaceOn=()=>!!(view&&view.HOW&&view.HOW.get('space'));
function farVoices(){if(!SND.node||!AC)return null;if(FAR.game!==SND.game){for(const v of FAR.list){v.s.stop();v.node.port.postMessage({quit:true});}FAR.list=[];FAR.game=SND.game;const g=games[SND.game],bank=RabAdlib.readAD(g.files.get('SOUND/UW.AD'));for(let i=0;i<4;i++){const node=new AudioWorkletNode(AC,'rab-adlib',{numberOfInputs:0,outputChannelCount:[2]});node.port.postMessage({bank});const s=EAR.from(node,{range:18,vol:1.25});if(!s)return null;FAR.list.push({node,s});}}return FAR.list;}
function hear(){if(!spaceOn()||!game||!game.w)return;const P=game.P;EAR.listen({x:P.x,y:P.z+.55,z:-P.y,yaw:-P.yaw,pitch:P.pitch});if(performance.now()-measured>500){measured=performance.now();EAR.measure((dx,dy,dz)=>{const e=P.z+.55;for(let d=.25;d<14;d+=.25){const t=game.w.tile(P.x+dx*d,P.y-dz*d);if(!t||!t.type)return d/.45;const z=e+dy*d;if(z>=4||z<=game.w.floorH(P.x+dx*d,P.y-dz*d))return d/.45;}return 14/.45;});}EAR.update();}
function play(s,x,y,z){if(mute)return;const S=R&&R.sounds,at=x!=null&&spaceOn()&&game&&{x,y:(z==null?game.P.z:z)+.4,z:-y};
  if(S&&s in S&&SND.node){let n=S[s];if(n===null)return;if(Array.isArray(n)){const k=SND.turn[s]=((SND.turn[s]||0)+1)%n.length;n=n[k];}const e=SND.fx[n];if(!e)return;
    if(at){if(G&&G.uw2&&e.voc>=0){const k='SOUND/SP'+String(e.voc).padStart(2,'0')+'.VOC';if(loadVoc(k)&&EAR.play(k,{...at,vol:+(opt.get('sfx')||.6)*1.4,range:18}))return;}const L=farVoices();if(L){const v=L[FAR.turn++%L.length];v.s.move(at.x,at.y,at.z);v.node.port.postMessage({musicVol:0,fxVol:+(opt.get('sfx')||.6)});v.node.port.postMessage({fx:e});return;}}
    if(G&&G.uw2&&e.voc>=0&&voc(e.voc))return;SND.node.port.postMessage({fx:e});return;}
  old(s);}
function old(s){if(!AC||mute)return;const slide=(a,b,d,v,t)=>{const o=note(a,d,v,t);if(o)o.frequency.exponentialRampToValueAtTime(b,AC.currentTime+d);};
  ({step:()=>noise(.07,.05,420,160),swim:()=>noise(.25,.08,900,300),land:()=>noise(.12,.14,300,90),door:()=>{noise(.35,.12,500,180);slide(95,70,.3,.06,'sawtooth');},lock:()=>note(1200,.08,.08,'square'),locked:()=>{note(180,.1,.1,'square');},switch:()=>{note(420,.05,.08,'square');noise(.08,.1,1500,500);},take:()=>note(520,.09,.06),swing:()=>noise(.16,.1,1800,500),hit:()=>{noise(.12,.22,700,150);slide(160,70,.12,.14,'triangle');},miss:()=>noise(.12,.05,1500,700),block:()=>{note(900,.1,.06,'square');noise(.06,.1,3000,1500);},hurt:()=>slide(260,120,.22,.14,'sawtooth'),die:()=>slide(220,50,.55,.14,'sawtooth'),notice:()=>slide(110,170,.3,.07,'sawtooth'),cast:()=>{slide(400,1400,.4,.08,'sine');},teleport:()=>slide(900,120,.6,.1,'sine'),level:()=>{[523,659,784,1047].forEach((f,i)=>setTimeout(()=>note(f,.4,.12),i*110));},rumble:()=>noise(.8,.2,200,60)}[s]||(()=>{}))();}

/* ---------- the lab (?lab=1): jump between levels, fly, and see what the scripts do ---------- */
function lab(){$('lab').hidden=$('trig').hidden=false;const s=$('lvl');s.innerHTML='';for(let i=0;i<G.levels;i++)if(G.hasLevel(i))s.add(new Option('Level '+(i+1),i));s.value=game.no;s.onchange=()=>{const n=+s.value,L=game.level(n);let k=-1;for(const K of [...Array(G.levels).keys()].map(i=>G.level(i)).filter(Boolean)){const t=K.things.find(o=>o.id===385&&o.z-1===n&&L.tiles[o.owner*64+o.quality].type);if(t){k=t.owner*64+t.quality;break;}}if(k<0)k=L.tiles.findIndex(t=>t.type===1);game.enter(n,(k&63)+.5,(k>>6)+.5);s.blur();};
  $('labfly').onclick=()=>{const P=game.P,i=P.spells.findIndex(x=>x.does==='fly');if(i>=0)P.spells.splice(i,1);else P.spells.push({id:'fly',name:'Fly',does:'fly',power:1,left:9e5,all:9e5});$('labfly').textContent='Fly: '+(i>=0?'off':'on');};}

/* ---------- every frame ---------- */
let last=0,tick=0,autoT=0;
function stats(){const P=game&&game.P;if(!P)return;const b=$('bars').children;b[0].className='bar h'+(P.poison?' p':'');b[0].firstChild.style.width=100*P.hp/P.maxhp+'%';b[0].lastChild.textContent=P.hp+' / '+P.maxhp;b[1].firstChild.style.width=100*P.mana/Math.max(1,P.maxmana)+'%';b[1].lastChild.textContent=P.mana+' / '+P.maxmana;const f=$('buffs');const sig=P.spells.map(s=>s.name+(s.left<15)).join();if(f.dataset.s!==sig){f.dataset.s=sig;f.innerHTML='';for(const s of P.spells)f.append(el('button',{textContent:s.name+(s.left<15?' (fading)':''),title:'Tap to end it',onclick:()=>{P.spells=P.spells.filter(x=>x!==s);stats();}}));}}
/* which music fits: death, a fight, low health, the map, or wandering */
function moodNow(){if(!game||!game.P)return;const P=game.P;if(P.dead)return mood('death');if(panel==='map')return mood('map');
  const fight=game.npcs().some(n=>n.hunting>0&&n.act!=='dying'&&game.dist(n)<8);if(fight)return mood('combat');if(P.hp<P.maxhp*.3)return mood('injured');mood('explore');}
setInterval(()=>{if(running)moodNow();},1500);
function update(dt){const P=game.P;game.lazySwitch=classicOn();   /* Classic: a used switch's picture waits for your next move, as in both originals (the second's: the castle's lever at 28, 31, DOSBox) */if(!panel&&!game.conv&&$('talk').hidden){const k=c=>keys[c]?1:0;game.step(dt,{fwd:k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown'),side:k('KeyD')-k('KeyA'),turn:k('ArrowRight')-k('ArrowLeft'),walk:!!(keys.ShiftLeft||keys.ShiftRight),jump:!!keys.Space,down:!!keys.KeyQ});
    if(charge>=0){charge=Math.min(1,charge+dt*game.drawRate());$('power').hidden=false;$('power').firstChild.style.width=charge*100+'%';}
    if(!P.dead){autoT+=dt;if(autoT>120){autoT=0;save('auto');}}}
  if(dirty.size){if(dirty.has('level')){view.level();save('auto');if(LAB)$('lvl').value=game.no;}else{if(dirty.has('tiles'))view.walls();if(dirty.has('things')||dirty.has('doors')||dirty.has('tiles'))view.sync();}if(dirty.has('inv')&&panel==='bag')bag();if(dirty.has('barter')&&game.conv)trade();dirty.clear();stats();}}
/* ---------- the original's own play screen (classic.js), on the Classic setting ---------- */
let classic=null;
const classicOn=()=>!!(view&&view.HOW&&!view.HOW.get('view'));
function makeClassic(){if(!window.UWClassic)return;classic=new UWClassic.Classic({game:()=>game,view:()=>view,menu:()=>show('menu'),show:n=>show(n),putIn:(b,o)=>putIn(b,o),put3d:e=>{const r=view.V.canvas.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom){classicPut(e);return true;}return false;},cast:()=>cast(),close:()=>closeAll(),
    /* for the original's options screen: pausing, the saves' descriptions, saving with one, loading, music, sound, detail, quitting */
    pause:on=>{panel=on?'opts':null;},saveList:()=>{const o={};for(const s of saves(which))if(/^[1-4]$/.test(s.n))o[s.n]=s.desc||s.name;return o;},
    saveAs:(n,d)=>save(n,d),slot:()=>curSlot,restore:n=>loadGame(which,n),quit:()=>{save('auto');showTitle();},
    opts:()=>({music:opt.get('musicOff')!=='1',sound:opt.get('sfxOff')!=='1',detail:+(opt.get('detail')??3)}),
    setOpt:(k,v)=>{if(k==='music')opt.set('musicOff',v?'0':'1');else if(k==='sound')opt.set('sfxOff',v?'0':'1');else{opt.set('detail',v);view&&view.setDetail(+v);}sndVol();},
    /* a note written on the original's map: our own small box for the words, then back to the map */
    note:(x,y)=>{const N=game.P.notes[game.no]||(game.P.notes[game.no]=[]);const inp=el('input',{type:'text',maxLength:40});const done=()=>{if(inp.value.trim())N.push([x,y,inp.value.trim()]);$('mid').hidden=true;panel='map';};inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')done();};mid('Map note',inp,el('div',{style:'height:8px'}),el('button',{className:'go',textContent:'Keep',onclick:done}));panel='map';setTimeout(()=>inp.focus(),50);}});
  UWClassic.now=classic;   /* for the tests */
  /* a click or tap while the original waits for typing brings up the device's keyboard (see TYPE); a tap on the line being typed
     finishes it, as Enter does: the save's row in the options, the answer's row on the message scroll */
  {const typing=()=>classic.on&&(classic.opt&&classic.opt.typing?'save':classic.asking?'ask':null),
     send=e=>{if(!(classic.optKey(e)||classic.talkKey(e)))return;if(!typing())TYPE.off();};
   classic.cv.addEventListener('pointerdown',e=>{const k=typing();if(!k||!TYPE.active)return;const {x,y}=classic.at(e),T=classic.opt&&classic.opt.typing,
       r=k==='save'?classic.optRow(x,y):-1,onLine=k==='save'?r>=0&&classic.L.opts.save&&classic.L.opts.save.rows[r]===T.n:y>=classic.L.scroll.y;
     if(onLine){e.stopImmediatePropagation();e.preventDefault();TYPE.enter();}},true);   /* before the screen's own click */
   classic.cv.addEventListener('pointerdown',()=>{const k=typing();if(!k){TYPE.off();return;}if(!TYPE.active)TYPE.on(k==='save'?classic.opt.typing.text:classic.asking.text,send);});}   /* after it */
  classic.onLayout=r=>{const a=$('arm').style;if(r){a.left=r.x+'px';a.top=r.y+'px';a.width=r.w+'px';a.height=r.h+'px';a.right=a.bottom='auto';}else a.cssText='';};}
/* a click in the original's window does what the lit icon says; with none lit, what a click does in ours */
/* the target pointer's mark (Classic, first game): the spell or wand goes off along the line through the pointer, at the creature
   under it if there is one. The original takes it from the right button; on a touch screen a tap in the window gives it */
function markAt(e){const h=target(...toView(e.clientX,e.clientY)),d=view.ray.ray.direction;game.fireAimed({yaw:Math.atan2(d.x,-d.z),pitch:Math.atan2(d.y,Math.hypot(d.x,d.z)),o:h&&h.o});}
function classicAct(h,look){const m=classic.mode;if(classic.view(game))return;
  if(m==='look'||look)return act(h,true);if(!h||!h.o){if(m!=='fight')act(h,false);return;}const o=h.o;
  if(m==='talk'){if(o.npc)return game.talkTo(o);return ui.msg(classic.noTalk(game));}
  if(m==='get'){if(game.canTake(o)&&(game.near(o)||h.d<=game.R.movement.reach*1.25))return game.take(o);return act(h,true);}
  act(h,false);}
function loop(t){if(!running||!game||!game.P)return;const dt=Math.min(.05,(t-last)/1000);last=t;update(dt);draw(dt);}
function draw(dt){view.frame(dt);hear();arm(dt);if(classic){classic.frame();optBadge();}if(BARS){const c=!!(classic&&classic.on);if(BARS.was!==c){BARS.was=c;BARS.fit();}BARS.frame();}const P=game.P;if(tick++%6===0){const h=mouse.on&&!drag?target(mouse.x,mouse.y):target(0,0);aimAt=mouse.on&&!drag?h:h;const o=h&&h.o,ok=o&&h.d<6&&!(o.id===327&&!o.found)&&![366,367,365].includes(o.id);$('aim').textContent=ok?nice(o):'';game.aimThing=o||null;cv.style.cursor=o&&h.d<3?'pointer':'default';const d=Math.round(P.yaw/(Math.PI/4))&7;$('compass').textContent=['N','NE','E','SE','S','SW','W','NW'][d];if(panel)$('aim').textContent='';}}
/* the same button on the original's options screen: in a clear place, while the first list shows */
let OB=null,obWas='';
function optBadge(){const c=classic,on=!!(c.on&&c.opt&&c.opt.at==='main'&&UMENU),O=c.L&&c.L.opts,r=on&&O?c.cv.getBoundingClientRect():null,k=r?[which,...[r.left,r.top,r.width].map(Math.round)].join():'';if(k===obWas)return;obWas=k;
  if(!OB){OB=el('button',{type:'button',id:'uw-rab',textContent:'Rabblings'});RabMenu.mark(OB,20);OB.onclick=e=>{e.stopPropagation();UMENU.open();};OB.onpointerdown=e=>e.stopPropagation();document.body.append(OB);}
  OB.style.display=r?'flex':'none';if(!r)return;const s=r.width/320;const [ox,oy]=OPTROOM[which]||OPTROOM.uw1;OB.style.left=Math.max(0,r.left+ox*s)+'px';OB.style.top=r.top+r.height*oy+'px';OB.style.fontSize=Math.max(8,Math.round(3.6*s))+'px';}
const OPTROOM={uw1:[2,.625],uw2:[14,.87]};   /* across (of 320) and down (share of the height): the clear place above the crystal; in the second game, whose list stands over its flasks, the empty parchment */
/* the Rabblings badge and menu (ui/menu.js): made with the 3D view, whose options it shows */
let UMENU=null;
function badge(){makeBars();if(UMENU||!window.RabMenu)return;const KEEP=RabMenu.savesFor({store:()=>which&&saveStore(which),slots:['1','2','3','4'].map(k=>[k,'Place '+k]),last:'auto',menu:()=>UMENU,playing:()=>!!(running&&game&&game.P),can:()=>!!(running&&game&&game.P&&!game.P.dead),
  label:r=>{const i=readLabel(r.label);return [i.name,i.place||(i.level?'level '+i.level:'')].filter(Boolean).join(', ');},save:n=>save(n)?'':'The game could not be saved.',load:n=>loadGame(which,n)});
 UMENU=RabMenu.create({game:'underworld',title:'Ultima Underworld',how:view.HOW,fade:true,saves:KEEP.tab,leave:KEEP.leave,settings:[...view.look.rows,
   {id:'bars',tab:'how',under:'view',label:'Painted bars',type:'toggle',def:true,get:()=>opt.get('bars')!=='0',set:v=>{opt.set('bars',v?'1':'0');if(BARS)BARS.fit();},note:'Painted buttons, flasks and belts round the full screen on a wide window. Off shows the small plain ones.'},
   {id:'stone',tab:'how',under:'view',label:'Stone frame',type:'toggle',def:false,get:()=>opt.get('stone')==='1',set:v=>{opt.set('stone',v?'1':'0');if(BARS)BARS.fit();},note:'A carved stone frame round the painted bars.'},
   {id:'light',tab:'how',label:'Darkness',type:'choice',def:'0',options:[['0','Original'],['1','Smooth'],['2','None']],get:()=>String(+(opt.get('light')||0)),set:v=>{opt.set('light',v);if(!view.HOW.get('looks'))view.U.uMode.value=+v;},note:'How the dark falls off: in steps as the original, without steps, or not at all.'},
   {id:'snd',tab:'sound',label:'Sound',type:'toggle',def:true,get:()=>!mute,set:v=>{mute=!v;opt.set('mute',mute?1:0);sndVol();}},
   {id:'subs',tab:'sound',label:'Subtitles',type:'toggle',def:false,get:()=>opt.get('subs')==='1',set:v=>opt.set('subs',v?'1':'0'),note:'Words under the films while a line is spoken. The original shows none when its speech plays. With the sound off they always show.'},
   ...[['music','Music',.5],['sfx','Effects',.6]].map(([id,label,def])=>({id,tab:'sound',label,type:'range',min:0,max:1,step:.05,def,get:()=>level(id,def),set:v=>{opt.set(id,v);sndVol();}}))],
  mods:{list:()=>modList.map(m=>m.name||m.id)},ownMenu:()=>{if(running&&game&&!panel)menu();},cancel(){if(panel&&!(game&&game.P&&game.P.dead))closeAll();},pause(){keys={};charge=-1;$('power').hidden=true;RabClock.pause();MIX.hold(true);},resume(){keys={};last=performance.now();RabClock.resume();MIX.hold(false);}});}
window.UWPage={get how(){return view&&view.HOW;},msg:t=>{try{ui.msg(t);}catch(e){}},take,front,snd:()=>{let rms=0;if(SND.an){const d=new Float32Array(2048);SND.an.getFloatTimeDomainData(d);rms=Math.sqrt(d.reduce((a,v)=>a+v*v,0)/d.length);}return {node:!!SND.node,song:SND.song,mood:SND.mood,fx:SND.fx.length,ctx:AC&&AC.state,rms};},play:s=>play(s),get game(){return game;},get view(){return view;},update,draw,show,closeAll,start:async(g,o)=>{await start(g);game.newPlayer(Object.assign({name:'Tester',cls:'fighter'},o));begin();},stop(){running=false;},go(){running=true;last=performance.now();},act,target,useAhead,save,loadGame,talkNext,showTitle,create};
})();
