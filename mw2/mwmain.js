/* Rabblings engine: MechWarrior 2 (31st Century Combat and its expansion Ghost Bear's Legacy), the page: loading, choosing a mission, playing it, saving.
   Our own code. The game's files are read on the player's own device and nothing from them is stored or sent. */
(function(){
'use strict';
const $=id=>document.getElementById(id),RAD=Math.PI/180;
let prj=null,extras=new Map(),TITLE=MWTITLES.TITLES[MWTITLES.BASE],DISC=null,RULES=null,MODS=[],REPORT=[],STORE=null,LIST='wolf',level=1,shell=null,front=new Map(),setup=null;
let hummed=null,V=null,world=null,view=null,sim=null,hud=null,hudNight=null,bodies=[],mission=null,playing=false,paused=false,st=null,PROGRESS=fresh(),hum=null;
/* what is kept between games: missions done, pilots, the player's own designs, the combat variables */
function fresh(){return {done:{},pilots:[],active:-1,clan:'wolf',designs:{},vars:{level:1,heat:true,unhurt:false,endless:false,soft:false}};}
function mend(d){const p=fresh();if(d&&d.done&&typeof d.done==='object')for(const k of Object.keys(d.done))if(d.done[k])p.done[k]=1;if(!d)return p;const ok=MWCAREER.create(RULES.shell,RULES.missions),on=d.pilots&&d.pilots[d.active];if(Array.isArray(d.pilots))for(const q of d.pilots.slice(0,40)){const m=ok.mend(q);if(m){if(q===on)p.active=p.pilots.length;p.pilots.push(m);}}if(RULES.shell.clans.some(c=>c.id===d.clan))p.clan=d.clan;
  if(d.designs&&typeof d.designs==='object')for(const k of Object.keys(d.designs)){const b=d.designs[k];if(!/^[A-Z]{3}\d\dUSR$/.test(k)||!Array.isArray(b)||b.length>2000)continue;try{MW2.readMek(Uint8Array.from(b));p.designs[k]=b.map(v=>v&255);}catch(e){}}
  if(d.vars)for(const k of Object.keys(p.vars))if(typeof d.vars[k]===typeof p.vars[k])p.vars[k]=d.vars[k];p.vars.level=Math.max(0,Math.min(2,p.vars.level|0));return p;}
const keepAll=()=>{if(STORE)STORE.save('progress',PROGRESS,'Pilots and missions done');};
const say=t=>{$('note').textContent=t||'';},el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=()=>{sound.unlock();fn();};return b;};
const wrong=(e,where)=>{console.error(e);return (where?where+' ':'')+(e&&e.message||e);};

/* ---------- how it plays: Classic changes nothing ---------- */
const HOW=RabOptions.game('mechwarrior2',[
  {k:'picture',name:'Picture',c:'Original, 200 lines',r:'Full resolution',why:'Draw the world as finely as your screen can, with the original\'s colours and shapes.'},
  {k:'detail',name:'Far things',c:'Simpler when far',r:'Always the finest models',why:'The original swaps in plainer models with distance to save time.'},
  {k:'aim',name:'Aiming',c:'Keys',r:'Mouse as well',why:'The mouse turns and tilts the body, and its buttons fire. Click the picture to begin; Esc lets the mouse go.'},
  {k:'words',name:'Spoken messages',c:'Heard, not written',r:'Written as well',why:'The original writes a message only when its voices are off. Without sound they are always written.'}],
  (s,k)=>{sharp();if((k==='detail'||k===null)&&sim)rebuild();if(k==='aim'&&s.aim!=='r'&&document.pointerLockElement)document.exitPointerLock();});
const on=k=>HOW.set[k]==='r';
function sharp(){if(!V)return;const h=Math.max(1,$('wrap').clientHeight);V.renderer.setPixelRatio(on('picture')?Math.min(2,window.devicePixelRatio||1):200/h);V.grain=on('picture')?2:1;V.canvas.style.imageRendering=on('picture')?'auto':'pixelated';V.fit();lens();}

/* ---------- loading ---------- */
async function rules(id,mods){const out=await MWTITLES.load(id,async p=>{const r=await fetch('../rulesets/'+p);if(!r.ok)throw new Error('the server answered '+r.status);return r.text();});
  REPORT=[];if(mods.length){const A=RabMods.apply(out,mods);REPORT.push(...A.report);Object.assign(out,A.rules);}RULES=MWTITLES.rules(out);}
async function collect(got){const by=new Map(),games=new Set();by.said=[];const set=(n,x)=>{if(n==='MW2.PRJ'){games.add(x.size);if(games.size>1)throw new Error('There are two games among your files. Choose MechWarrior 2 or Ghost Bear\'s Legacy, one at a time.');}by.set(n,x);};for(const x of got.all||[]){const f=x.file||x;
    if(/\.zip$/i.test(f.name)){const Z=await RabZip.open(f,{maxTotal:1536<<20,maxFile:1024<<20,maxRatio:1100});by.said.push(...Z.problems);for(const e of Z.entries)if(!e.dir){const x={size:e.size,read:e.read};/* a disc's image is too large to hold in memory: it is unpacked as a stream, and the browser keeps it where it likes */if(e.size>64<<20)x.blob=await e.blob(n=>{if(LOADER)LOADER.progress('Unpacking the disc',n/e.size);});set(e.path.split('/').pop().toUpperCase(),x);}}
    else set(f.name.toUpperCase(),{size:f.size,blob:f,read:async()=>new Uint8Array(await f.arrayBuffer())});}
  for(const [n,f] of got.files||[])if(!by.has(n.toUpperCase()))by.set(n.toUpperCase(),{size:f.size,blob:f,read:async()=>new Uint8Array(await f.arrayBuffer())});return by;}
let LOADER=null;
async function take(got){const msg=t=>{$('loadmsg').textContent=t;},step=(t,f)=>{if(LOADER)LOADER.progress(t,f==null?null:f);};msg('');step('Reading your game');
  try{const mine=await collect(got);DISC=await MWDISC.open(mine);DISC.said.push(...mine.said);if(!DISC.has('MW2.PRJ'))throw new Error('MW2.PRJ was not found among your files. It is in the folder the game was installed to, on its CD, or inside the zip.'+(DISC.said.length?' '+DISC.said.join(' '):''));
    const bytes=await DISC.read('MW2.PRJ');heard.clear();prj=MW2.readPrj(bytes);extras=new Map();
    const id=MWTITLES.which(prj);TITLE=MWTITLES.TITLES[id];
    /* the expansion keeps its missions outside MW2.PRJ */
    for(const n of DISC.names())if(/^(USERSTAR|EN0[1-5]STAR|INSTMAP1|[A-Z0-9_]{4}SCN1)\.BWD$/.test(n)&&DISC.size(n)<65536)extras.set(n.slice(0,-4),await DISC.read(n));
    hummed=null;told.clear();if(MIX)MIX.remove('mw2:hum');if(MIX&&DISC.has('SAMPLE.AD')&&window.RabMiles)try{MIX.setBank(RabMiles.readBank(await DISC.read('SAMPLE.AD')));}catch(e){console.warn(wrong(e,'The instruments of the tunes:'));}if(DISC.has('SAMPLE.AD')&&window.RabOPL&&window.RabMiles)try{hummed=MWSOUND.hum(await DISC.read('SAMPLE.AD'),RabOPL,RabMiles);}catch(e){console.warn(wrong(e,'The reactor\'s hum:'));}
    step('Reading the front end');front=new Map();VOICES=null;for(const n of DISC.names())if(/^(DATABASE|ARCHWO|ARCHJF)\.MW2$|^A(WO|JF|IA)(SC|MP)[A-Z]{2}\.SHP$|^W(WO|JF|IA|GB)[A-Z0-9]{2,5}\.SHP$/.test(n)&&DISC.size(n)<8<<20)front.set(n,await DISC.read(n));
    MODS=MWTITLES.mods(id,got.mods);await rules(id,MODS);REPORT.unshift(...(got.report||[]));LIST=RULES.lists[0].id;
    STORE=RabSaves.open({game:id,id:RabSaves.fingerprint(bytes.subarray(0,65536)),version:1,ruleset:{version:RULES.version},mods:MODS});
    const p=STORE.list().some(s=>s.slot==='progress')?STORE.load('progress'):null;PROGRESS=mend(p&&p.ok?p.data:null);level=PROGRESS.vars.level;
    if(!V)start3d();msg('');$('load').style.display='none';shell=null;if(front.has('DATABASE.MW2'))try{shell=frontEnd();if(TITLE.id!==MWTITLES.BASE&&!DISC.has('DBSOUND.MW2'))say('The films, voices and music are on the CD: add its image (GBL.BIN and GBL.CUE) or the SMK folder to have them.');shell.begin();}catch(e){shell=null;console.error(e);desk(wrong(e,'The front end could not be opened:'));}else desk('The front end\'s pictures (DATABASE.MW2) are not among your files, so here is a plain list. Any mission can be played in any order.');}
  catch(e){msg(wrong(e));}if(LOADER)LOADER.done();}
LOADER=RabLoad.create({box:$('loadbox'),game:'mechwarrior2',rules:['mechwarrior2','mechwarrior2-gbl'],how:{mode:()=>HOW.mode(),set:v=>HOW.all(v)},start:'Start MechWarrior 2',accept:'.zip,.prj,.bwd,.exe,.mw2,.shp,.smk,.bin,.iso,.cue',together:true,
  about:{status:'An early test. Every mission loads and can be fought from the cockpit, with the original\'s weapons, heat, damage, orders and pilots. The clan halls, pilots, star configuration and mech lab are in, and with the CD its films and music. The expansion Ghost Bear\'s Legacy plays here too, with its films and voices. Fights between players over a network are not in.',bring:'your own copy of MechWarrior 2: 31st Century Combat for DOS, or of Ghost Bear\'s Legacy: the game\'s folder, the image of its CD, the file MW2.PRJ, or a zip of the folder.'},
  titles:[{id:'mw2',name:'MechWarrior 2: 31st Century Combat, or Ghost Bear\'s Legacy',needs:[['MW2.PRJ','*.ZIP','*.BIN','*.ISO']],note:'MW2.PRJ holds the missions. DATABASE.MW2, ARCHWO.MW2, ARCHJF.MW2 and the SMK folder hold the clan halls and menus: choose the whole folder or the zip to have them. The music is on the CD: add its image (.bin with its .cue) to hear it. Which of the two games it is, is read from MW2.PRJ.'}],
  onStart:take});

/* ---------- sound ---------- */
const MIX=window.RabMixer?RabMixer.create({depth:3.5,tunes:1.8})/* tone and loudness of the tunes against the other sounds: measured on a recording of the original */:null,heard=new Map(),last=new Map();
const SIDES=[64,64,79,64,47,79,47];   /* where the player's own guns are heard, by the section they sit in (game: heard) */
const sound={unlock(){if(MIX)MIX.unlock();},
  /* only so many of a kind at once: one more is not heard (game) */
  /* so many of one kind at once, and so many in all: when all places are taken, one of a lower rank makes way, or the new one is not heard (game) */
  going:[],room(key,ends,rank){const Q=RULES.sounds,now=performance.now(),l=this.going=this.going.filter(c=>c.ends>now),m=(Q.most||{})[key];if(m&&l.filter(c=>c.key===key).length>=m)return null;
    if(rank==null)rank=(Q.rank||{})[key];if(rank==null)rank=Q.rank_other;if(l.length>=Q.channels){let k=l.length-1;while(k>=0&&l[k].rank>=rank)k--;if(k<0)return null;l[k].h.stop();l.splice(k,1);}
    const c={key,rank,ends:now+ends,h:null};l.push(c);return c;},
  play(key,o){if(!MIX||!prj||key==null||key==='')return null;if(typeof key==='number'){const e=prj.find('SNDS',key);if(!e)return null;key=e.file.replace(/\..*/,'');}o=o||{};const now=performance.now();if(o.gap&&now-(last.get(key)||0)<o.gap)return null;
    if(!heard.has(key)){let s=null;const b=prj.get('SNDS',key);if(b)try{s=MWSOUND.read(b);}catch(e){console.warn(wrong(e,'Sound '+key+':'));}heard.set(key,s);if(s)MIX.add('mw2:'+key,s.samples,s.rate);}
    const h=heard.get(key);if(!h)return null;const c=this.room(key,o.loop?Infinity:h.samples.length/(h.rate||11025)*1000/(o.rate||1),o.rank);if(!c)return null;last.set(key,now);const r=c.h=MIX.play('mw2:'+key,{vol:o.vol==null?1:o.vol,loop:!!o.loop,rate:o.rate||1,...(o.pan==null?{}:{pan:o.pan/64-1})});if(!r){c.ends=0;return null;}const off=r.stop;r.stop=()=>{c.ends=0;r.gone=true;off();};return r;},
  said:0,line:[],
  /* the cockpit's voice: one message after another, never two at once, and none twice in the row (game). True where it could be heard */
  able:()=>!!(MIX&&prj&&MIX.soundOn&&MIX.running),
  voice(...keys){const l=keys.filter(Boolean),id=l.join();if(!l.length||!MIX||!prj||this.line.length>=8||this.line.some(q=>q.id===id))return;this.line.push({id,keys:l});this.talk();},
  busy(){return this.able()&&(this.line.length>0||performance.now()<this.said);},
  talk(){if(!this.line.length||performance.now()<this.said)return;const q=this.line[0],k=q.keys.shift();if(!q.keys.length)this.line.shift();if(k&&this.play(k,{rank:RULES.sounds.rank_voice})){const h=heard.get(k);this.said=performance.now()+h.samples.length/(h.rate||11025)*1000;setTimeout(()=>this.talk(),this.said-performance.now()+5);}else this.talk();},
  /* the guns and the feet of other mechs come from the wrong side: the game takes the way from them to you instead of from you to them (`crossed`).
     A sound at a place: how loud, from which side and how late it comes is in mwsound.js; half as loud from inside the cockpit (game) */
  ear(){const u=sim.player;return st.ear||{p:[u.x,u.y+u.B.eye,u.z],h:u.heading+u.twist};},
  at(key,p,o){if(!sim||!sim.player||!st||!key||!p)return;const e=this.ear(),s=MWSOUND.place(p,e.p,e.h,RULES.sounds.reach,RULES.sounds.everywhere?world.hush||0:null);if(!s)return;const run=sim,open=st.outside||sim.player.dead&&sim.time>sim.player.diedAt,vol=s.vol*(open!==!!(o&&o.full)?1:.5)/* half as loud within the cockpit; reactors the other way round (game) */,go=()=>{if(sim===run&&playing&&!paused)this.play(key,{...o,vol,pan:o&&o.crossed?Math.max(15,Math.min(111,128-s.pan)):s.pan});};if(s.wait>.01)setTimeout(go,s.wait*1000);else go();},
  hush(){this.line=[];if(hum){hum.stop();hum=null;}for(const h of this.near.values())h.stop();this.near.clear();},
  /* the reactor: silent until it runs, and heard only from inside; without the game's SAMPLE.AD there is none (game) */
  motor(){if(!MIX||!hummed)return;if(!hum){if(!MIX.has('mw2:hum'))MIX.add('mw2:hum',hummed.samples,hummed.rate);hum=MIX.play('mw2:hum',{loop:true,vol:0});if(!hum)return;}const u=sim.player;hum.vol=u.dead||u.power||st.outside?0:RULES.sounds.hum;hum.rate=MWSOUND.strain(u.strain||0);},
  /* sounds that go on at a place (task 4 names one and how many metres it carries) or with a craft: a quarter as loud as a blast there would be,
     and wavering from moment to moment (game); the eight loudest play (eight: ours) */
  near:new Map(),next:0,around(){const now=performance.now();if(!MIX||!sim||now<this.next)return;this.next=now+50;const e=this.ear(),all=[],Q=RULES.sounds;
    const add=(id,key,p,reach)=>{const s=reach>0&&MWSOUND.place(p,e.p,e.h,reach);if(s)all.push({id,key,v:s.vol*Q.steady,pan:s.pan});};
    world.tasks.forEach((t,i)=>{if(t.type!==4||!t.node||t.node.rep>0)return;const m=MWWORLD.world(t.node);add('t'+i,t.args[1],[m[3],m[7],m[11]],+t.args[0]||0);});
    for(const v of sim.units)if(v!==sim.player&&!v.dead&&!v.gone&&!v.B.anim&&v.B.u.engine!=null)add('u'+v.i,v.B.u.engine,[v.x,v.y+v.B.hipY,v.z],Q.engine_reach);
    all.sort((a,b)=>b.v-a.v);all.length=Math.min(all.length,8);const keep=new Set(all.map(s=>s.id));for(const [id,h] of this.near)if(!keep.has(id)){h.stop();this.near.delete(id);}
    for(const s of all){const rate=Q.waver[Math.floor(Math.random()*Q.waver.length)]/11025,h=this.near.get(s.id);if(h&&!h.gone){h.vol=s.v;h.pan=s.pan/64-1;h.rate=rate;}else{const n=this.play(s.key,{loop:true,vol:s.v,pan:s.pan,rate});if(n)this.near.set(s.id,n);}}}};

/* the way from our own menus into the shared one */
const more=()=>{const b=button('Rabblings',()=>MENU.open());if(MENU&&window.RabMenu.mark)RabMenu.mark(b,28);return b;};
/* the combat variables: kept, and put into the mission under way at once */
function vary(k,v){PROGRESS.vars[k]=v;keepAll();if(!sim||!st)return;st.vars[k]=v;if(k!=='heat'&&v)st.altered=true;if(k==='heat'&&!v)st.cool=true;sim.vary({cool:!st.vars.heat,unhurt:st.vars.unhurt,endless:st.vars.endless,soft:st.vars.soft});}

/* ---------- the desk: missions and briefings ---------- */
/* the game's texts: a backslash and a letter lay them out; everything is put on the page as plain text */
function paper(t){const box=el('div');box.id='paper';const flat=String(t||'').replace(/\r?\n/g,'').replace(/\\r\d/g,'MechWarrior').replace(/\\q/g,'').replace(/\\s/g,'\\n').replace(/\\t/g,'    ');
  for(const line of flat.split('\\n')){const mid=/\\c/.test(line);const s=el('span',line.replace(/\\[a-z]/g,'')+(mid?'':'\n'),mid?'c':'');if(mid&&!s.textContent.trim())s.textContent='\u00a0';box.append(s);}return box;}
const story=(w,re)=>{for(const k of Object.keys(w.text||{}))if(re.test(k))return w.text[k];return '';};
const show=(...kids)=>{const s=$('sheet');s.replaceChildren(...kids);$('desk').style.display='block';$('desk').scrollTop=0;};
function desk(note){stop();const tabs=el('div',null,'tabs'),grid=el('div',null,'missions');
  for(const l of RULES.lists)tabs.append(button(l.name,()=>{LIST=l.id;desk();},LIST===l.id?'on':''));
  for(const m of RULES.missions.filter(m=>m.list===LIST))grid.append(button(m.name,()=>brief(m),PROGRESS.done[m.id]?'done':''));
  const row=el('div',null,'row');if(shell)row.append(button(RULES.shell.rooms?'The ship':'The clan halls',()=>{hide();shell.open('title');},'main'));row.append(el('span','Difficulty'));['Easy','Medium','Hard'].forEach((n,i)=>row.append(button(n,()=>{level=PROGRESS.vars.level=i;keepAll();desk();},level===i?'on':'')));row.className='row tabs';
  const kept=STORE&&STORE.list().filter(s=>s.slot==='game');if(kept&&kept.length)row.append(button('Continue: '+(kept[0].label||'saved game'),resume));if(MENU)row.append(more());
  show(el('h2',TITLE.name),el('p',note||'Choose a mission. Any of them can be played in any order.'),tabs,grid,row);}
const hide=()=>{$('desk').style.display='none';};
/* a mission's own star, from its briefing file; q, what the front end chose, goes before it */
function open(m,q){const C=MWCAREER.create(RULES.shell,RULES.missions),b=prj.get('BWD',m.file.slice(0,4)+'BRF2');let own=null;try{own=b&&C.muster(MWARCH.brief(b),RULES.lab,'You');}catch(e){console.warn(wrong(e));}
  const cel=n=>{const f=prj.find('CEL',n);return f?f.id:null;},own2=(RULES.shell.emblems||{}).always,side=own2?own2.mine:m.list==='wolf'||m.list==='falcon'?m.list:null,x=C.files({...(own||{}),level,mine:side,theirs:own2?own2.theirs:side==='wolf'?'falcon':'wolf',emblem:cel,...(q||{}),...(q&&!q.star?{star:null}:{})});
  const w=MWWORLD.load(prj,m.file,n=>x(n)||extras.get(String(n).toUpperCase())||null);if(q){const set=(no,f)=>{if(f&&w.stars[no]&&w.formations[f])w.stars[no].formation=f;};set(0,q.form);if(q.foeForm)for(let i=1;i<=RULES.shell.star.waves;i++)set(i,q.foeForm);}return w;}
let mech='';
function brief(m){let w;try{w=open(m);}catch(e){desk(wrong(e,'"'+m.name+'" could not be opened:'));return;}
  const kids=[el('h2',m.name)],text=story(w,/BRF1$/i),more=story(w,/BRF2$/i);if(text)kids.push(paper(text));if(more&&more!==text){const d=el('details');d.append(el('summary','More'),paper(more));kids.push(d);}
  const orders=(w.orders[0]?w.orders[0].list:[]).filter(e=>e.visible&&e.text);if(orders.length){const ul=el('ul',null,'orders');for(const e of orders)ul.append(el('li',e.text));kids.push(el('h3','Orders'),ul);}
  const row=el('div',null,'row');if(m.list==='grievance'){const s=el('select');s.setAttribute('aria-label','Your mech');s.append(new Option('The mech this battle hands you',''));for(const x of RULES.mechs)s.append(new Option(x.name,x.id));s.value=mech;s.onchange=()=>{mech=s.value;};row.append(el('label','Your mech '),s);}
  row.append(button('Launch',()=>launch(m),'main'),button('Back',()=>desk()));kids.push(row,keysHelp());show(...kids);}
function keysHelp(){const d=el('details');d.append(el('summary','Controls'));const ul=el('ul');for(const t of KEYS)ul.append(el('li',t));d.append(ul);return d;}
const KEYS=['Left and right arrows turn the legs; the up arrow leans the body forward to look down, the down arrow leans it back','Comma and full stop twist the body; 5 on the number pad (or /) centres it','1 stops, 2 to 9 and 0 set the throttle, = and - change it, ` or Backspace turns it to reverse and back','Space fires; Enter picks the next weapon; the backslash key switches between one weapon and a group; Shift with 1, 2 or 3 puts the weapon in that group, the apostrophe key picks a group and the semicolon key fires it while one weapon at a time is chosen; K jettisons the chosen weapon\'s ammunition','T next target, R the one before, E nearest enemy, F next friend, Q what is under the sight, I inspect the target, H or F12 the mission\'s objectives','N next place on the map, A autopilot to it','J is the jump jets, straight up; Home and End push you forward and back, Insert and Page Up to the left and right (7 and 9 on the number pad do with J), Delete and Page Down turn you on them; the arrow keys turn you as well','Ctrl with the arrows turns your head and the number pad\'s 5 (or /) puts it straight; in the view from outside the same keys, 7 and 9 of the number pad and Z move the camera','7 and 9 on the number pad look to the left and right, 1 and 3 twist the body, 4, 6, 8 and 2 are the arrows; its Enter fires, its full stop picks the next weapon, and Num Lock, / and * fire groups 1, 2 and 3','X radar range, F2 radar size, F3 map, F4 target box (lines, the thing itself, off), F5 damage, F6 armour as bars, F7 or D what is behind, F8 the ground below, F1 the next of these and the last shot\'s own view, F9 weapons, F11 the whole display on the glass, hold Z to zoom in and Shift with Z to zoom out (Ctrl with Z: at once), C view from outside, L light amplification, W image enhancement (lines)','U systems status, B command computer for the mechs with you: pick a line by its number (Ctrl with F2 or F3 goes straight to one of them)','S (or Ctrl+S) shuts the reactor down or starts it, O overrides the heat shutdown, V the MASC speed boost, if fitted','G (or Ctrl+E) switches automatic ejection on and off; Ctrl+Alt+E ejects','P or Esc pauses; F10 opens the Rabblings menu'];

/* ---------- a mission ---------- */
function start3d(){V=RabView3D.create({parent:$('wrap'),before:$('hudbox'),fov:2*Math.atan(.5/MWVIEW.LENS)/RAD,near:.25,far:9000,preserve:true,onError:e=>say('Something went wrong: '+(e.message||e)+'. The game carries on; Esc opens the pause screen.')});V.onFit(()=>{lens();});sharp();addEventListener('resize',sharp);V.start(frame,{selfDraw:true});}
function lens(){if(!V)return;const c=V.camera;c.fov=2*Math.atan(.5/MWVIEW.LENS/(st&&!st.outside?st.zoom:1))/RAD;c.updateProjectionMatrix();}
function rebuild(){if(view){for(const b of bodies)b.remove();view.dispose();}view=MWVIEW.create(V,prj,world,{detail:on('detail')?1000:1,whole:on('detail'),lights:sim.move.lights,day:RULES.day,effects:RULES.effects,boom:(g,at)=>sim&&sim.boom(g,at),gravity:sim.gravity,height:(x,z,y)=>sim.ground.height(x,z,y),time:sim.time/MWSIM.TICK});bodies=sim.units.map(u=>view.mech(u));sim.things.forEach((t,i)=>{if(t.dead)view.ruin(i);});}
function launch(m,kept,q){try{stop();mission=m;setup=kept?thaw(kept.setup):q||null;const V=kept&&kept.vars||PROGRESS.vars,lv=kept?kept.level:level,own=kept?kept.mech:!q&&m.list==='grievance'?mech:'';world=open(m,setup);const pick=own&&RULES.mechs.find(x=>x.id===own);
    if(pick){const g=world.mechs[0];if(g){g.chassis=pick.chassis;g.chassisName=pick.chassis;g.mek=pick.design;g.mekName=pick.design;}}
    st={radar:1,range:RULES.view.radar[2],above:RULES.view.map[2],zoom:1,outside:false,mfd:4,tgt:1,ir:false,glance:0,look:{pan:0,panGoal:0,nod:0,nodGoal:0},cam:{pan:0,far:0,high:0,at:null},says:'',saysTill:0,footTill:0,groups:[],grouped:false,goals:false,face:null,hide:{},sure:0,locked:false,menu:'',bare:false,lines3d:false,menuList,toldAll:'',menuFrom:'',foot:'',level:lv,mech:own,vars:{...V},altered:!!(kept&&kept.altered),cool:!!(kept&&kept.cool),auto:false,ended:0};
    sim=MWSIM.create(prj,world,{rules:RULES,level:lv,seed:kept?1:(Date.now()&0x7fffffff)||1,tell,cool:!V.heat,unhurt:!!V.unhurt,endless:!!V.endless,soft:!!V.soft,warm:!!kept||!!V.warm});if(!sim.player)throw new Error('No mech for the player was found in it.');
    if(kept)sim.load(kept.sim);
    st.groups=sim.player.weapons.map(()=>1);rebuild();hud=MWHUD.create($('hudpic'),prj,view.PAL);hudNight=MWHUD.create($('hudpic'),prj,view.HOT);$('desk').style.display='none';playing=true;paused=false;lens();
    sound.said=0;if(!kept)for(const u of sim.units)if((u.mine||u.side===0)&&u.power===2)sound.at(S('start'),[u.x,u.y+u.B.hipY,u.z],{full:true});music.on();}
  catch(e){stop();desk(wrong(e,'"'+m.name+'" could not be started:'));}}
function stop(){playing=false;paused=false;sound.hush();music.off();keys.clear();if(document.pointerLockElement)document.exitPointerLock();if(view){for(const b of bodies)b.remove();view.dispose();view=null;}bodies=[];sim=null;st=null;say('');const c=$('hudpic');c.getContext('2d').clearRect(0,0,c.width,c.height);if(V)V.render();}
/* two bars for messages: the upper, and while that is taken the lower one; when both are, the one that would go first makes room (game) */
const message=(t,s)=>{if(!st)return;const now=performance.now(),k=!st.says?'says':!st.foot?'foot':st.saysTill<=st.footTill?'says':'foot';st[k]=String(t).replace(/\s+/g,' ').slice(0,100);st[k+'Till']=now+(s||4)*1000;};
/* a message with a voice: heard and not written while there is sound; one without a voice is then not told at all; without sound, or
   where the player asks for it, it is written for ten seconds (game) */
function heed(text,...voices){if(sound.able()){sound.voice(...voices);if(!on('words'))return;}message(text,10);}
/* one of the game's blasts: its pictures, its sound, now and then only a chance of it, and the chips that fly (game) */
function boom({group:g,at,chips}){const F=RULES.effects;if(view){if(g>=0)view.fx.burst(g,at);if(chips)view.fx.chips(at,chips);}const s=g>=0&&(F.sound||{})['group_'+g];if(s&&Math.random()*100<((F.heard||{})['group_'+g]||100))sound.at(s,at,{crossed:true});}
/* the CD's song that a mission names (game): MUS holds the number of its track. It begins again when it ends */
let song=0;const music={on(){const m=world&&world.music,no=++song;if(!MIX||!DISC||!m)return;const e=prj.find('MUS',m.name)||prj.list('MUS').find(x=>x.id===m.track),b=e&&prj.get('MUS',e.id),n=b?parseInt(String.fromCharCode(...b.subarray(0,12)),10):0;if(!DISC.songs.includes(n))return;
    DISC.track(n).then(s=>{if(s&&no===song&&playing)MIX.cd(s,{vol:SONG.v});}).catch(x=>console.warn(wrong(x,'The CD\'s song:')));},off(){song++;if(MIX)MIX.stopCd();}};
/* the front end's own voices and the sound of its films */
let VOICES=null,tape=0;function noise(samples,rate,vol){if(!MIX||!samples||!samples.length)return null;const n='mw2:tape'+(tape^=1);MIX.unlock();MIX.add(n,samples,rate);return MIX.play(n,{vol:vol==null?1:vol});}
/* a sound of the front end, by its entry in DATABASE.MW2 */
const told=new Set();function hear(DB,n,q){if(!MIX)return null;const k='mw2:db'+n;MIX.unlock();if(!told.has(k)){const s=MWSOUND.read(DB.get(n));MIX.add(k,s.samples,s.rate);told.add(k);}return MIX.play(k,q);}
async function speak(n,vol){if(!VOICES)VOICES=DISC.has('DBSOUND.MW2')?MWARCH.open(await DISC.read('DBSOUND.MW2')):{count:0};if(!(n>=0&&n<VOICES.count))return null;const s=MWSOUND.read(VOICES.get(n));return noise(s.samples,s.rate,vol);}
const S=k=>RULES.sounds[k],VO=k=>(RULES.voices||{})[k];
/* what the fight tells us, turned into pictures, sounds and words */
function tell(k,e){if(!st)return;const u=e&&e.unit,me=u&&u.mine,at=u?[u.x,u.y+u.B.hipY,u.z]:null;
  /* a salvo is heard once, with its first shot. The player's own guns sound at one loudness, from the side of the mech they sit on (game) */
  if(k==='salvo'){const n=e.weapon.rule.sound;if(me&&!st.outside)sound.play(n,{vol:.5,pan:SIDES[e.weapon.section]||64});else sound.at(n,at,{crossed:true});}
  /* missiles that can follow him, let go at the player (game) */
  else if(k==='fire'){if(!me&&e.weapon.rule.lock&&sim&&sim.player&&u.ai.tgt===sim.player.i&&!sim.player.dead)sound.play(S('shot_at'));}
  else if(k==='shot'){if(view&&e.shot.rule.flash>=0)view.fx.flash(e.shot.rule.flash,e.gun);}
  else if(k==='hit'){if(e.unit&&e.unit.mine)jolt(e.shot.v);}
  else if(k==='critical'){if(me&&!u.going){const w=e.what,n=String(e.name||'');if(!u.power)sound.play(S('critical'));if(w==='ammunition'){heed('Internal ammo explosion detected.',VO('ammunition'));sound.at(S('cooked'),at);}
      else{const T={weapon:n+' destroyed',masc:'MASC',arm:'arm',leg:'leg',sensors:'sensors',cockpit:'cockpit',gyro:'gyro',engine:'engine',life:'life-support',sink:'heat-sink',jets:'jump-jet exhaust port'};const W=VO('weapons')||{},id=Object.keys(W).sort((a,b)=>b.length-a.length).find(x=>n.startsWith(x));heed('Critical hit : '+(T[w]||w)+'.',VO('critical'),w==='weapon'?W[id]:VO(w),w==='weapon'?VO('weapon'):'');}}}
  else if(k==='breach'){if(me)sound.play(S('breach'));}
  else if(k==='nav')sound.play(S('nav'));
  else if(k==='locked')sound.play(S('lock'),{pan:95});
  else if(k==='masc'){if(me){message('MASC malfunction.',2);sound.play(S('masc'));}}
  else if(k==='eject'){if(me){sound.play(S('eject'));heed('Ejecting.',VO('eject'));}else if(u.star===0)radio({unit:u,line:8});}
  else if(k==='noair')heed('Atmosphere hostile : ejection aborted.',VO('noair'));
  else if(k==='lost'){const b=bodies[sim.units.indexOf(u)];if(b&&b.pieces)b.pieces(sim);}
  else if(k==='die'){if(!me&&u.star===0)radio({unit:u,line:6});else if(!me&&u.side===1){const w=sim.kindOf(u),t=w==='turret'?'target':w;heed('Enemy '+t+' destroyed.',VO(t));}}
  else if(k==='shatter'){const b=bodies[sim.units.indexOf(u)];if(b)b.pieces(sim,true);sound.at(S('kicked'),at);}
  else if(k==='radio')radio(e);
  else if(k==='gait'){const l=(S('gaits')||{})['from_'+e.from];if(me&&l&&l[e.to])sound.at(l[e.to],at);}
  else if(k==='ruin'){if(view)view.ruin(e.i);}
  /* his own feet sound as his kind of mech names it; all others' feet sound alike (game).
     One foot of the two is heard: the other key only moves the leg (game) */
  else if(k==='step'){if(e.foot&2)sound.at(me?u.B.u.engine??S('step'):S('step_other'),at,{crossed:!me});}
  else if(k==='land'){if(me)jolt([0,1,0]);sound.at(S(e.hard>RULES.sounds.land_hard?'land':'land_soft'),at,{crossed:!me});}else if(k==='bump'){if(me&&e.way&&e.fast>RULES.damage.knock_safe)jolt(e.way);if(me&&e.fast>RULES.damage.knock_safe)sound.play(S('bump')[e.by],{vol:Math.min(1,2*e.fast/RULES.sounds.bump_full)});}
  else if(me&&k==='hot'){sound.play(S('hot'));heed('Heat level critical.',VO('heat'));}else if(me&&k==='overheat'){sound.play(S('hot'));heed('Shutdown sequence initiated.',VO('thermal'));}
  else if(me&&k==='shutdown'){sound.at(S('shutdown'),at);heed('Shutting down.',VO('shutdown'));}else if(k==='starting'){if(me)message('Powering up...',2);if(u.side===1){sound.at(S('start_foe'),at);if(sim.player&&!sim.player.power)heed('Enemy power-up detected.',VO('powerup'));}else sound.at(S('start'),at,{full:true});}
  else if(k==='note')message(e.text,6);
  else if(k==='boom')boom(e);
  /* an order done or failed: its own words, and its own voice for each way it can end (game) */
  else if(k==='order'){const x=e.e,t=x.text&&x.shown?x.text:'';if(e.how==='done')ordered(t&&t+' successful.',x.won);else if(e.how==='failed')ordered(t&&t+' failed.',x.lost);else if(e.how==='won')ordered('Mission successful.',x.won);else if(e.how==='lost')ordered('Mission failed.',x.lost);else if(e.how==='late')ordered('Mission time exceeded.',VO('late'));}}
function ordered(text,voice){if(voice&&prj&&!prj.find('SNDS',voice))voice='';if(sound.able())sound.voice(voice);if(text&&(!sound.able()||on('words')))message(text,10);}
/* the player's own designs travel inside a saved game */
const freeze=q=>q?JSON.parse(JSON.stringify(q,(k,v)=>v instanceof Uint8Array?[...v]:v)):null,thaw=q=>{if(!q)return null;for(const l of [q.star,q.foes,...(q.waves||[])])for(const x of l||[])x.bytes=Array.isArray(x.bytes)?Uint8Array.from(x.bytes):null;return q;};
/* the mission is over: what the debriefing needs to know */
function facts(){const D=sim.orders.states,V=st.vars,list=world.orders[0]?sim.orders.all():[];return {mission,setup,won:!!sim.over&&sim.over.how==='won',level:st.level,altered:!!(st.altered||V.unhurt||V.endless||V.soft),cool:!!st.cool||!V.heat,mates:sim.score.mates,mechs:sim.score.starMechs,vehicles:sim.score.starVehicles,ownMechs:sim.score.mechs,ownVehicles:sim.score.vehicles,mass:setup?setup.mass||0:0,most:setup?setup.most||0:0,hits:sim.score.hits,shots:sim.score.shots,kills:sim.score.kills,
  orders:list.map(e=>({rank:e.rank,text:e.text,shown:!!(e.rank&&e.text),at:e.ended,state:e.state===D.DONE?'done':e.state===D.FAILED?'failed':''}))};}
function leave(){const q=setup;if(shell&&q){const left=!sim.over;if(left)sim.over={how:'lost',at:sim.time};const f=facts();f.left=left;stop();hide();shell.debrief(f);}else desk();}
function finish(){const won=sim.over&&sim.over.how==='won',w=world,m=mission,kills=sim.score.kills;if(won){PROGRESS.done[m.id]=1;keepAll();const k=STORE&&STORE.load('game');if(k&&k.ok&&k.data&&k.data.mission===m.id)STORE.remove('game');}if(shell&&setup){leave();return;}stop();
  const text=story(w,won?/DBFS$/i:/DBFF$/i),row=el('div',null,'row');const next=won&&RULES.missions.filter(x=>x.list===m.list),i=next?next.findIndex(x=>x.id===m.id):-1;
  if(i>=0&&next[i+1])row.append(button('Next: '+next[i+1].name,()=>brief(next[i+1]),'main'));row.append(button(won?'Play it again':'Try again',()=>brief(m),won?'':'main'),button('All missions',()=>desk()));
  show(el('h2',m.name),el('h3',won?'Mission successful':'Mission failed'),...(text?[paper(text)]:[]),el('p','Mechs destroyed by you: '+kills),row);}
function pauseBox(){if(!playing)return;paused=true;sound.hush();sound.play(S('pause'));music.off();if(document.pointerLockElement)document.exitPointerLock();const list=sim.orders.shown(),ul=el('ul',null,'orders'),D=sim.orders.states;for(const e of list)ul.append(el('li',e.text+(e.state===D.DONE?' (done)':e.state===D.FAILED?' (failed)':'')));
  const note=el('p');const row=el('div',null,'row');row.append(button('Carry on',carry,'main'),button('Save',()=>{note.textContent=keep();}),button('Restart',()=>launch(mission,null,setup)),button('Eject',()=>{carry();sim.eject(sim.player);}),button('Leave the mission',()=>leave()));if(MENU)row.append(more());
  show(el('h2','Paused: '+mission.name),el('h3','Orders'),ul,row,note,keysHelp());$('desk').style.background='rgba(6,10,8,.88)';}
function carry(){$('desk').style.display='none';$('desk').style.background='';paused=false;sound.play(S('unpause'),{vol:.5});music.on();}
function keep(){if(!sim||sim.over)return 'There is no mission under way to save.';const r=STORE.save('game',{mission:mission.id,pilot:(p=>p&&{name:p.name,clan:p.clan})(PROGRESS.pilots[PROGRESS.active]),level:st.level,mech:st.mech,vars:st.vars,altered:st.altered,cool:st.cool,named:st.named,setup:freeze(setup),sim:sim.save()},mission.name);return r.ok?'Saved in this browser.':r.error;}
function resume(){const r=STORE.load('game');if(!r.ok){desk(r.error);return;}const m=RULES.missions.find(x=>x.id===r.data.mission);if(!m){desk('That save is for a mission this ruleset does not have.');return;}/* it is flown, and counted, for the pilot who saved it */const P=r.data.pilot;if(P&&P.name){PROGRESS.active=PROGRESS.pilots.findIndex(p=>p.name===P.name&&p.clan===P.clan);if(RULES.shell.clans.some(c=>c.id===P.clan))PROGRESS.clan=P.clan;}
  try{launch(m,r.data);}catch(e){console.error(e);if(shell)shell.close();desk('That save cannot be read.');return;}if(r.notes.length)say(r.notes.join(' '));}

/* ---------- the controls ---------- */
const keys=new Set();let mouseFire=false;
function fire(){const u=sim.player,w=u.weapons[u.chain];if(!w)return;const l=st.grouped?u.weapons.filter((q,i)=>st.groups[i]===st.groups[u.chain]):[w];let any=false;for(const q of l)any=sim.shoot(u,q)||any;if(!any&&!st.grouped&&!u.power)sound.play(S('busy'));}
/* the trigger (game): a pull fires the weapon at hand, or its whole group; guns that load themselves go on for as long as it is held; letting go brings up the next weapon of the group */
function trigger(down,n){const u=sim.player;if(down&&!st.trigger){st.trigger=1;if(n)volley(n);else fire();}else if(down){u.weapons.forEach((w,i)=>{if(w.rule.auto&&(n?st.groups[i]===n:st.grouped?st.groups[i]===st.groups[u.chain]:i===u.chain))sim.shoot(u,w);});}else if(st.trigger){st.trigger=0;step(1,true);}}
const volley=n=>{const u=sim.player;u.weapons.forEach((w,i)=>{if(st.groups[i]===n)sim.shoot(u,w);});};
/* the next weapon that still works and is not one that fires by itself (game); `same`: only one of the same group */
function step(n,same){const u=sim.player,k=u.weapons.length;if(!k)return;for(let i=1;i<=k;i++){const j=(u.chain+n*i+k*k)%k,w=u.weapons[j];if(!w.out&&w.shots&&!w.rule.guard&&(!same||st.groups[j]===st.groups[u.chain])){u.chain=j;return;}}}
function aimed(){const u=sim.player,a=sim.aimPoint(u).hit;return a?a.unit?a.unit.i:a.box&&a.box.target>=0?10000+a.box.target:-1:-1;}
function amplify(){st.ir=!st.ir;view.night(st.ir);if(st.ir){sound.play(S('amplify'));heed('Light amplification engaged.',VO('amplify'),VO('on'));}}
function enhance(){st.lines3d=!st.lines3d;view.lines(st.lines3d);if(st.lines3d)heed('Image enhancement engaged.',VO('enhance'),VO('on'));}
/* the command computer (game): formations, and what each point or all of them are told */
const FORMS=()=>RULES.formations.filter(f=>world.formations[f.id]),TOLD=[['attack','Attack My Target'],['defend','Defend My Target'],['join','Join Formation'],['free','Engage at Will'],['shutdown','Shutdown']];
const formName=f=>{const k=String(f||'').toLowerCase();return (RULES.formations.find(q=>q.id===k)||{name:k?k[0].toUpperCase()+k.slice(1):'None'}).name;};
const mates=()=>sim.units.filter(v=>v.star===0&&!v.mine);
/* the list on show: a heading and its lines, each a number, words and how it stands */
function menuList(){const u=sim.player,on=b=>b?'On':'Off',M=mates();
  if(st.menu==='systems')return ['SYSTEMS STATUS',[['1','Light Amplification',on(st.ir)],['2','Image Enhancement',on(st.lines3d)],['3','HUD',on(!st.bare)],['4','Auto Eject',on(u.autoEject)],['','','']]];
  if(st.menu==='command')return ['COMMAND COMPUTER',!M.length?[]:[['1','Change Formation',formName(sim.formation)],...M.map((v,i)=>[String(i+2),'Command Point '+(i+2),sim.pilots.status(v)]),...(M.length?[[String(M.length+2),'Command All',toldName(st.toldAll)]]:[])]];
  if(st.menu==='form')return ['CHANGE FORMATION',[['','Current Form:',formName(sim.formation)],...FORMS().map((f,i)=>[String(i+1),f.name,''])]];
  const all=st.menu==='all',v=all?null:M[+st.menu.slice(5)-2];return [all?'COMMAND ALL':'COMMAND POINT '+st.menu.slice(5),[['','Status:',all?toldName(st.toldAll):v?sim.pilots.status(v):''],...TOLD.map((t,i)=>[String(i+1),t[1],''])]];}
const toldName=w=>w==='form'?'Change Formation':(TOLD.find(t=>t[0]===w)||['','No Cmd'])[1];
function openMenu(m,from){if(m.startsWith('point')&&!mates()[+m.slice(5)-2])return;st.menuKeep=st.menuOf===st.menu?st.menuAt:null;st.menu=m;st.menuFrom=from||'';st.menuOf='';if(from)sound.play(S('menu'),{pan:listSide()});}
/* back in the list it came from, whose line is still the one last chosen (game) */
function backMenu(){const f=st.menuFrom||'';st.menu=f;st.menuFrom='';if(f){st.menuOf=f;st.menuAt=st.menuKeep||'1';}}
/* the lists are heard from a place measured from the middle of the map, so from a side that turns with the head (game) */
const listSide=()=>MWSOUND.side((RULES.sounds.list_from-sound.ear().h)*Math.PI/180);
/* a list clicks when its number is another one than the last; each begins at its first line (game) */
function chosen(n){const l=menuList()[1].map(e=>e[0]).filter(Boolean).concat('0');if(st.menuOf!==st.menu){st.menuOf=st.menu;st.menuAt=l[0];}if(!l.includes(n)||n===st.menuAt)return;st.menuAt=n;sound.play(S('list'),{pan:listSide()});}
function pick(n){if(st.menu==='systems'){if(n===1)amplify();else if(n===2)enhance();else if(n===3)st.bare=!st.bare;else if(n===4)press('KeyG');return;}
  const M=mates();
  if(st.menu==='command'){if(!M.length)return;if(n===1)openMenu('form','command');
    else if(M.length&&n===M.length+2)openMenu('all','command');else if(M[n-2])openMenu('point'+n,'command');return;}
  if(st.menu==='form'){const f=FORMS()[n-1];if(!f)return;sim.formation=f.id;st.toldAll='form';backMenu();heed('Formation change to '+f.said+'.',VO('formation'),f.voice);return;}
  const t=TOLD[n-1];if(!t)return;const all=st.menu==='all';if(all)st.toldAll=t[0];sim.pilots.command(all?M:[M[+st.menu.slice(5)-2]],t[0],all);backMenu();}
/* what the star says over the radio (game) */
const RADIO=['cannot do this','attacking your target','joining formation','patrolling your target','running awayyyyyy','reports target destroyed','destroyed','critical hit','ejecting','reports system shutdown','reports task complete. Rejoining formation'];
function radio(e){const n=e.unit?mates().indexOf(e.unit)+2:0;heed((n?'Point '+n:'All points')+' '+RADIO[e.line]+'.',(VO('points')||[])[n?n-1:0],(VO('radio')||[])[e.line]);}
/* one thing is chosen at a time: a target or a place (game) */
function choose(i,eye){const u=sim.player;u.target=i;u.nav=-1;u.byEye=!!eye;}
function press(c,shift,pad){const u=sim.player,D='Digit';if(c==='Escape'&&st.menu){backMenu();return;}if(c==='Escape'||c==='KeyP'){pauseBox();return;}if(sim.over&&st.told){finish();return;}
  if(st.menu&&!(shift&&c.startsWith(D))){if(c.startsWith(D))chosen(c.slice(5));if(c==='Digit0'){backMenu();return;}if(c==='KeyU'&&st.menu==='systems'||c==='KeyB'&&st.menu!=='systems'){st.menu='';return;}if(c.startsWith(D)){pick(+c.slice(5));return;}}
  if(c.startsWith(D)){const n=+c.slice(5);if(shift&&n>0&&n<4){st.groups[u.chain]=n;return;}const k=(n||10)-1,v=k*RULES.move.throttle_key/1024;u.goal=u.back?-v:v;return;}
  switch(c){case 'Backquote':case 'Backspace':u.back=!u.back;u.goal=u.back?-Math.abs(u.goal):Math.abs(u.goal);break;
    case 'Enter':case 'NumpadDecimal':if(shift)st.groups[u.chain]=st.groups[u.chain]%3+1;else step(1);sound.play(S('click'),{vol:.5});break;
    case 'Backslash':st.grouped=!st.grouped;heed((st.grouped?'Group':'Chain')+' fire engaged.',VO(st.grouped?'group':'chain'),VO('on'));break;
    case 'Quote':for(let i=1;i<=2;i++){const g=(st.groups[u.chain]-1+i)%3+1,j=u.weapons.findIndex((w,k)=>st.groups[k]===g&&!w.out&&w.shots&&!w.rule.guard);if(j>=0){u.chain=j;break;}}break;/* with one group nothing changes (game) */
    case 'KeyM':st.face=u.heading+u.twist;break;case 'KeyK':{const n=sim.jettison(u);if(n){message('Ammo for current weapon jettisonned.',2);sound.play(S('jettison'));}break;}
    case 'KeyG':u.autoEject=!u.autoEject;message('Automatic ejection '+(u.autoEject?'ON':'OFF'),2);break;
    case 'KeyH':st.goals=!st.goals;break;case 'KeyR':press('KeyT',true);break;
    case 'Numpad5':case 'Slash':st.look.panGoal=st.look.nodGoal=0;u.twistGoal=0;u.tiltGoal=0;break;
    case 'KeyT':{const l=sim.targets();if(l.length){const i=l.indexOf(u.target);choose(l[i<0?0:(i+(shift?-1:1)+l.length)%l.length]);}break;}
    case 'KeyF':{const l=sim.targets().filter(i=>sim.sideOf(i)===0);choose(l.length?l[(l.indexOf(u.target)+1)%l.length]:-1);break;}
    case 'KeyE':{let b=-1,d=1e12;for(const i of sim.targets())if(sim.sideOf(i)===1){const v=sim.goalOf(i),q=v?Math.hypot(v[0]-u.x,v[2]-u.z):1e12;if(q<d){d=q;b=i;}}if(b>=0)choose(b);break;}
    case 'KeyQ':{const t=aimed();if(t>=0&&sim.holds(t,true))choose(t,true);else u.byEye=true;break;}/* nothing in the sight: the old target stays (game) */
    /* what an inspection tells is in the target's box for two seconds (game) */
    case 'KeyI':{if(u.target<0){const t=aimed();if(t>=0&&sim.holds(t,true))choose(t,true);}if(u.target<0)break;const n=sim.inspect(),say=text=>{st.told={i:u.target,text,till:sim.time+364};};
      if(n!==null){say(n||'Contents unknown');sound.play(S('button'));}else{say('Out of range');heed('Target is beyond inspection radius.',VO('beyond'));}break;}
    case 'KeyN':{const l=sim.navs();if(l.length){u.nav=u.nav<0?(shift?l.length-1:0):(u.nav+(shift?-1:1)+l.length)%l.length;u.target=-1;}break;}
    case 'KeyA':u.auto2=!u.auto2;if(!u.auto2&&(u.ai.way||u.ai.side)){u.goal=u.hand||0;u.ai.way=u.ai.side=0;}heed(u.auto2?'Autopilot engaged.':'Autopilot disengaged.',VO('autopilot'),VO(u.auto2?'on':'off'));break;
    case 'KeyX':{const R=st.radar===2?RULES.view.map:RULES.view.radar,k=st.radar===2?'above':'range';let v=st[k]*(shift?2:.5);if(v<R[0])v=R[1];else if(v>R[1])v=R[0];st[k]=v;break;}/* F2: the small radar, the big one over the whole glass, none; on the map it does nothing. F3: the map and back to what was there (game) */
    case 'F2':if(st.radar!==2)st.radar={0:1,1:3,3:0}[st.radar];break;case 'F3':if(st.radar===2)st.radar=st.radarWas==null?1:st.radarWas;else{st.radarWas=st.radar;st.radar=2;heed('Satellite link established.',VO('map'));}sound.play(S('map'));break;
    /* the box of the target shows lines, then the thing itself, then nothing; the window at the right the camera of the last shot (1), the
       ground below (2), what is behind (3), the damage as a picture (4) or as bars (5): F1 goes round (game) */
    case 'F4':st.tgt=(st.tgt+1)%3;sound.play(S('button'));break;case 'F1':st.mfd=st.mfd%5+1;sound.play(S('button'));break;
    case 'F5':case 'F6':case 'F7':case 'F8':{const k={F5:4,F6:5,F7:3,F8:2}[c];st.mfd=st.mfd===k?0:k;sound.play(S('button'));break;}case 'F9':st.hide.weapons=!st.hide.weapons;sound.play(S('button'));break;
    case 'KeyZ':if(pad&&st.zoom>=RULES.move.zoom&&!shift){st.zoom=1;lens();}break;   /* a pad has one button for it: pressed again it goes back (ours) */
    case 'KeyC':st.outside=!st.outside;lens();if(st.outside)heed('External camera engaged.',VO('outside'));break;case 'KeyD':press('F7');break;case 'KeyL':amplify();break;case 'KeyW':enhance();break;case 'KeyU':st.menu='systems';st.menuOf='';break;case 'KeyB':st.menu='command';st.menuOf='';break;case 'F11':st.bare=!st.bare;sound.play(S('button'));break;case 'F12':st.goals=!st.goals;break;
    case 'KeyS':if(u.power===0){u.byHand=true;sim.power(u,false);}else{u.powerAt=0;sim.power(u,true);}break;case 'KeyO':u.override=!u.override;if(u.override&&u.overheat){sound.play(S('override'));heed('Shutdown sequence overridden.',VO('override'));}break;
    case 'KeyV':/* the program can switch the anti-missile system, its file of keys names no key for it: this one is (ours) */if(shift){const on=sim.guard(u);if(on!==null){heed('Anti-missle suite '+(on?'engaged.':'disengaged.'),VO('guard'),VO(on?'on':'off'));}break;}
      if(u.mek.masc)u.masc=!u.masc;if(u.mek.masc)heed('MASC '+(u.masc?'engaged.':'disengaged.'),VO('masc'),VO(u.masc?'on':'off'));else message('Not equipped with MASC.',2);break;}}
/* the original's chords: Ctrl+E Auto Eject, Ctrl+Alt+E eject, Ctrl+Alt+X self-destruct, Ctrl+S starts up, and shuts down as S does (game) */
function chord(e){const u=sim.player;if(sim.over)return false;const m={F1:'command',F2:'point2',F3:'point3'}[e.code];if(m){openMenu(m);return true;}if(e.code==='KeyZ'&&!e.altKey){if(st.zoom>1){st.zoom=1;lens();sound.play(S('zoom'));}return true;}if(e.code==='KeyE'){if(e.altKey)sim.eject(u);else press('KeyG');return true;}if(e.code==='KeyX'&&e.altKey){heed('Self-destruct sequence initiated.',VO('scuttle'));sim.scuttle(u);return true;}if(e.code==='KeyS'&&!e.altKey){press('KeyS');return true;}return false;}
/* the longer a key is held the faster the body swings (measured in the original) */
const swung={};
function swing(u,what,way,speed,dt){const w=way?(swung[what]||0)+dt:0;if(way)u[what+'Goal']+=way*speed*(w-dt/2)*dt;swung[what]=w;}
function held(dt){const u=sim.player,M=RULES.move,h=c=>keys.has(c),jump=h('KeyJ');
  /* the throttle keys, held: faster and faster, between standing and full (game) */
  {const way=(h('Equal')||h('NumpadAdd')?1:0)-(h('Minus')||h('NumpadSubtract')?1:0);if(way){const w=(swung.throttle||0)+dt,v=Math.max(0,Math.min(1,Math.abs(u.goal)+way*M.throttle_speed*(w-dt/2)*dt));swung.throttle=w;u.goal=u.back?-v:v;}else swung.throttle=0;}
  /* Z held draws the lens out, up to four times, with Shift back in (game) */
  if(h('KeyZ')&&!st.outside){const w=(swung.zoom||0)+dt,z=Math.max(1,Math.min(M.zoom,st.zoom+(h('ShiftLeft')||h('ShiftRight')?-1:1)*M.zoom_speed*(w-dt/2)*dt));swung.zoom=w;if(z!==st.zoom){st.zoom=z;lens();sound.play(S('zoom'));}}else swung.zoom=0;
  /* the jets: J lifts him; Home, End, Insert and Page Up push him forward, back, left and right, and so do 7 and 9 of the number pad with J. The arrows go on turning him (game: KEYBOARD.MAP) */
  /* with Ctrl the arrows turn the head, or outside walk the camera round the mech, up and down; 7 and 9 of the number pad and Z do so too (game) */
  const ctrl=h('ControlLeft')||h('ControlRight'),L=!ctrl&&h('ArrowLeft')||h('Delete')||h('Numpad4'),R=!ctrl&&h('ArrowRight')||h('PageDown')||h('Numpad6'),up=!ctrl&&h('ArrowUp')||h('Numpad8'),dn=!ctrl&&h('ArrowDown')||h('Numpad2');
  {const E=RULES.view,way=(a,b)=>(a?1:0)-(b?1:0),pan=way(ctrl&&h('ArrowRight'),ctrl&&h('ArrowLeft')),nod=way(ctrl&&h('ArrowDown'),ctrl&&h('ArrowUp')),lim=(v,m)=>Math.max(-m,Math.min(m,v));
    swing(st.look,'pan',st.outside?0:pan,E.look_speed,dt);swing(st.look,'nod',st.outside?0:nod,E.look_speed,dt);st.look.panGoal=lim(st.look.panGoal,E.look_pan);st.look.nodGoal=lim(st.look.nodGoal,E.look_nod);
    if(st.outside){const c=st.cam,go=(k,w,most,t,p)=>{const held=w?(swung[k]||0)+dt:0;swung[k]=held;return w*most*Math.min(1,Math.pow(held/t,p))*dt;};
      c.pan+=go('camPan',pan||(jump?0:way(h('Numpad9'),h('Numpad7'))),E.camera_pan,.27,3);
      c.far+=go('camFar',h('KeyZ')?h('ShiftLeft')||h('ShiftRight')?1:-1:0,E.camera_speed,.2,1.5);
      c.high+=go('camHigh',-nod,E.camera_speed,.2,1.5);}}
  const way=[['forward',h('Home')],['back',h('End')],['left',h('Insert')||jump&&h('Numpad7')],['right',h('PageUp')||jump&&h('Numpad9')]].filter(w=>w[1]);
  u.input.jump=way.length?way[0][0]:jump||h('Delete')||h('PageDown')?'up':null;
  {const t=(R?1:0)-(L?1:0);if(t&&u.auto2)press('KeyA');if(!u.auto2)u.input.turn=t;if(t||u.auto2)st.face=null;
    /* the legs come round under the body (game: feet to torso) */
    if(st.face!=null){const d=sim.wrap(st.face-u.heading);if(Math.abs(d)<1.5)st.face=null;else u.input.turn=Math.sign(d);u.twistGoal=st.face==null?0:d;}swing(u,'tilt',(dn?1:0)-(up?1:0),M.tilt_speed,dt);}
  swing(u,'twist',(h('Period')||h('Numpad3')&&!jump?1:0)-(h('Comma')||h('Numpad1')&&!jump?1:0),M.twist_speed,dt);{const was=st.glance;st.glance=jump||st.outside?0:h('Numpad7')?-70:h('Numpad9')?70:0;if(was&&!st.glance)st.look.panGoal=st.look.nodGoal=0;}const own=h('Space')||h('NumpadEnter')||mouseFire||st.pull==='Space',all=!st.grouped&&(h('Semicolon')||st.pull==='Semicolon')/* does nothing while the trigger fires the group (game) */,one=h('NumLock')?1:h('NumpadDivide')?2:h('NumpadMultiply')?3:0;st.pull='';/* a quick tap counts, however slow the pictures */trigger(!sim.over&&(own||all||one>0),own?0:one||st.groups[sim.player.chain]);}
addEventListener('keydown',e=>{if(!playing||paused||e.metaKey||e.code==='F10')return;if(MENU&&MENU.isOpen())return;if(/^(Shift|Control)/.test(e.code))keys.add(e.code);if(e.ctrlKey&&!e.altKey&&/^Arrow/.test(e.code)){keys.add(e.code);e.preventDefault();return;}if(e.ctrlKey||e.altKey){if(e.ctrlKey&&!e.repeat&&chord(e))e.preventDefault();return;}const own=/^(Arrow|Digit|Key|Numpad)|^(Space|Enter|NumLock|Backspace|Backslash|Backquote|Equal|Minus|Comma|Period|Slash|Quote|Semicolon|Home|End|PageUp|PageDown|Insert|Delete|F[1-9]|F1[12]|Escape)$/.test(e.code);if(!own)return;e.preventDefault();sound.unlock();if(!e.repeat){keys.add(e.code);if(e.code!=='Space')press(e.code,e.shiftKey,!e.isTrusted);else if(sim.over)press('Space');if(e.code==='Space'||e.code==='Semicolon')st.pull=e.code;}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
$('wrap').addEventListener('pointerdown',e=>{if(!playing||paused||e.pointerType==='touch')return;sound.unlock();if(on('aim')&&!document.pointerLockElement){const p=$('wrap').requestPointerLock&&$('wrap').requestPointerLock();if(p&&p.catch)p.catch(()=>{});return;}if(document.pointerLockElement){if(e.button===0)mouseFire=true;else step(1);}});
addEventListener('pointerup',()=>{mouseFire=false;});addEventListener('mousemove',e=>{if(!playing||paused||!document.pointerLockElement)return;const u=sim.player;u.twistGoal+=e.movementX*.08/st.zoom;u.tiltGoal-=e.movementY*.04/st.zoom;});

/* ---------- the front end ---------- */
function frontEnd(){const V=PROGRESS.vars,DB=MWARCH.open(front.get('DATABASE.MW2')),onoff=(k,name,y,not)=>({name,y,text:()=>(V[k]!==!!not)?'On':'Off',turn:()=>{V[k]=!V[k];keepAll();}}),opt=(k,name,y,a,b)=>({name,y,text:()=>on(k)?b:a,turn:()=>{HOW.choose(k,on(k)?'c':'r');}});
  return MWSHELL.create({box:$('shell'),prj,files:n=>front.get(String(n).toUpperCase())||null,fetch:n=>DISC.read(n),has:n=>!!DISC&&DISC.has(n),noise,speak,name:n=>hear(DB,n,{vol:40/127}),hear:(n,q)=>hear(DB,n,q),tune:n=>{if(!MIX)return;if(n==null){MIX.stopMusic();return;}MIX.setMusicVolume(SONG.v*2);MIX.music('mw2:tune'+n,DB.get(n));},rules:{shell:RULES.shell,lab:RULES.lab,missions:RULES.missions},keep:PROGRESS,save:keepAll,play:(m,q)=>launch(m,null,q),leave:()=>desk(),kept:()=>{const k=STORE&&STORE.list().find(s=>s.slot==='game');return k?k.label||'saved game':'';},resume,more:MENU?()=>MENU.open():null,
    options:{keys:KEYS,list:[{name:'Music',bar:131,get:()=>SONG.v,set:v=>{SONG.v=v;if(MIX)MIX.setMusicVolume(v*2);}},{name:'Effects',bar:155,get:()=>VOL.v,set:v=>{VOL.v=v;if(MIX)MIX.setVolume(v);}},{name:'Voice',bar:179,get:()=>VOL.v,set:v=>{VOL.v=v;if(MIX)MIX.setVolume(v);}},
      {name:'Difficulty',y:219,text:()=>['Easy','Medium','Hard'][level],turn:()=>{level=V.level=(level+1)%3;keepAll();}},onoff('heat','Heat tracking',239),{y:277,fixed:'On'},{y:297,fixed:'On'},opt('detail','Display detail',317,'High','Finest'),{y:337,fixed:'High'},{y:357,fixed:'On'},opt('picture','Resolution',377,'640x400','Full'),
      onoff('unhurt','Invulnerability',416),onoff('endless','Unlimited ammo',436),onoff('soft','No collision damage',456)]}});}
addEventListener('keydown',e=>{if(shell&&!playing&&!(MENU&&MENU.isOpen()))shell.key(e);});

/* ---------- each picture ---------- */
let easedAt=0,eased=0;const ease=t=>Math.min(1,eased/t);
/* the camera outside: three times the mech's size behind its eye and a quarter of that above it, from half as far to four times as far.
   It starts at the eye and drifts to its place, level with it in half a second, in height in 0.7, turning to the mech in 0.2 (game) */
function outer(c,u,e,h){const q=st.cam,R=3*u.B.girth;if(!q.R){q.R=R;q.E=R/4;}q.R=Math.max(R/2,Math.min(R*4,q.R+q.far));q.E=Math.max(200-u.B.hipY,Math.min(R*4,q.E+q.high));q.far=q.high=0;
  if(!q.at){q.at=[10,0,0];q.turn=h+st.look.pan;q.nod=u.tilt+st.look.nod;}const a=(h+180-q.pan)*RAD,k=ease(.5);let up=q.E;const x=e[0]+q.at[0],z=e[2]+q.at[2],top=sim.ground.height(x,z,1e8),g=top+(top>0?500:200)/* over the highest ground there, a roof too (game) */;const roof=e[1]+up<g;if(roof)up=g-e[1];/* the original loses a roof that lies right under the camera and shows what is below it; here the lens starts beyond it (ours) */view.shared.close.value=roof&&top>e[1]?12:0;
  const d=Math.hypot(...q.at)||1,yaw=Math.atan2(-q.at[0],-q.at[2])/RAD,nod=Math.asin(-q.at[1]/d)/RAD,t=ease(.2);q.turn+=sim.wrap(yaw-q.turn)*t;q.nod+=(nod-q.nod)*t;
  q.at=[q.at[0]+(Math.sin(a)*q.R-q.at[0])*k,q.at[1]+(up-q.at[1])*ease(.7),q.at[2]+(Math.cos(a)*q.R-q.at[2])*k];const p=[e[0]+q.at[0],e[1]+q.at[1],e[2]+q.at[2]];look(c,p,q.turn,q.nod);return {p,h:q.turn};}
function look(cam,p,h,t){cam.rotation.order='YXZ';cam.position.set(p[0]*.01,p[1]*.01,-p[2]*.01);cam.rotation.set(t*RAD,-h*RAD,0);}
/* the satellite map: the land itself seen from straight above, north at the top, as high as the radar's range asks (measured in the original) */
const shown=v=>v===sim.player||!v.dead&&v.power!==1;
/* a hit, a hard landing or a bump throws the pilot about: pushed the one way, half as far back, then still (game). `d`: which way it came */
function jolt(d){if(!st||st.jolt)return;const J=RULES.view.jolt,m=Math.max(...d.map(Math.abs))||1,q=d.map(v=>v/m),nod=!q[0]&&!q[2]?q[1]*J.nod_straight:(q[1]-q[2])*J.nod;st.jolt={to:[q[0]*J.push,q[1]*J.push,q[2]*J.push,nod],at:[0,0,0,0],t:0,k:0};}
function jolted(dt){const j=st.jolt;if(!j)return;const J=RULES.view.jolt,part=[1,-.5,0][j.k];j.t+=dt;for(let i=0;i<4;i++)j.at[i]+=(j.to[i]*part-j.at[i])*Math.min(1,dt/J.times[j.k]);if(j.t>=J.times[j.k]){j.t=0;if(++j.k>2)st.jolt=null;}}
/* what the cockpit itself says of his mech and of who hunts him (game) */
function cockpit(){const u=sim.player,w=st.was=st.was||{fuel:u.fuel,power:u.power,masc:u.masc,near:0},Q=RULES.sounds;if(!u||u.dead)return;
  if(u.power!==w.power){if(u.power===0)sound.play(Q.power_on,{pan:47});w.power=u.power;}
  if(w.fuel>Q.fuel_low_at&&u.fuel<=Q.fuel_low_at)sound.play(Q.fuel_low);w.fuel=u.fuel;if(u.masc!==w.masc){if(u.mek.masc)sound.play(u.masc?Q.masc_on:Q.masc_off);w.masc=u.masc;}
  const locking=u.lock>0&&u.lock<RULES.weapons_rules.lock_ticks&&u.lockOn>=0;if(locking&&!w.lock&&!u.power)sound.play(Q.locking,{pan:31});w.lock=locking;
  if(!st.outside&&Math.abs(u.twistGoal-u.twist)>2)sound.play(Q.turning,{vol:.5});
  if(sim.time>=w.near){w.near=sim.time+Q.hunted_every;if(!u.power&&sim.units.some(v=>v!==u&&!v.dead&&!v.gone&&v.ai&&v.ai.tgt===u.i&&(v.ai.task==='chase'||v.ai.task==='fight')&&Math.hypot(v.x-u.x,v.z-u.z)<Q.hunted_reach))sound.play(Q.hunted);}}
function frame(dt){if(!V)return;if(!playing||!sim)return;if(!paused&&!(MENU&&MENU.isOpen())){held(dt);sim.tick(dt*1000);if(!sim)return;jolted(dt);cockpit();const T=dt*MWSIM.TICK;view.tick(T);view.daylight(sim.time/MWSIM.TICK);view.shift(sim.move.nodes.map(m=>m.node));view.blink(sim.time);view.light(sim.blasts);for(const v of sim.units)if(v.jetting)sound.at(S('jet'),sim.nozzles(v).pop()||[v.x,v.y+v.B.hipY,v.z],{gap:10,crossed:true});sound.motor();sound.around();view.fx.update(sim.shots,T);
    /* three seconds after the end the game says how to leave, after twenty it leaves by itself (game) */
    if(sim.over){if(!st.ended)st.ended=sim.time||1;const gone=(sim.time-st.ended)/MWSIM.TICK;/* the last words are heard first (game) */if(!sound.busy()){if(gone>3&&!st.told){message('Press any key to exit...',1e6);st.told=st.says.startsWith('Press')?'says':'foot';}if(gone>20){finish();return;}}}
    if(st.says&&performance.now()>st.saysTill)st.says='';if(st.foot&&performance.now()>st.footTill)st.foot='';}
  const u=sim.player,above=st.radar===2&&!u.dead,inside=!st.outside&&!u.dead&&!above;view.fromAbove(above,u.y+u.B.hipY);u.poseAt=-1;for(const b of bodies){b.update(sim,b.su===u&&inside);if(above&&!shown(b.su))b.g.visible=false;}
  eased=Math.max(0,Math.min(.1,(sim.time-easedAt)/182));easedAt=sim.time;const c=V.camera,h=u.heading+u.twist,e=sim.eye(u);if(above){st.mapHigh=st.above;c.position.set(u.x*.01,(u.y+u.B.hipY+st.mapHigh*2)*.01,-u.z*.01);c.up.set(0,0,-1);c.lookAt(u.x*.01,u.y*.01,-u.z*.01);c.up.set(0,1,0);c.zoom=2;c.updateProjectionMatrix();c.updateMatrixWorld();}else if(c.zoom!==1){c.zoom=1;c.updateProjectionMatrix();}if(above);else if(inside){const j=st.jolt?st.jolt.at:[0,0,0,0];view.shared.close.value=0;/* the head follows where it is sent, a fifth of a second behind (game) */const l=st.look,k=ease(.2);l.pan+=((st.glance||l.panGoal)-l.pan)*k;l.nod+=((st.glance?0:l.nodGoal)-l.nod)*k;st.cam.at=null;
    look(c,[e[0]+j[0],e[1]+j[1],e[2]+j[2]],h+l.pan,u.tilt+l.nod-j[3]);st.ear={p:e,h:h+l.pan};}else st.ear=outer(c,u,e,h);
  const t=u.target;st.locked=t>=0&&aimed()===t;
  const r=V.renderer;V.scene.updateMatrixWorld();view.hide(c);V.render();
  /* where a point of the world falls in the picture of 640 by 400, how deep it lies, and whether it is in sight */
  st.project=p=>{const v=new V.THREE.Vector3(p[0]*.01,p[1]*.01,-p[2]*.01).applyMatrix4(c.matrixWorldInverse),d=Math.max(.01,Math.abs(v.z)),k=c.projectionMatrix.elements,x=320+v.x*k[0]/d*320*c.aspect/(4/3),y=198-v.y*k[5]/d*200;return [x,y,d*100,v.z<0&&x>=0&&x<640&&y>=0&&y<400];};
  st.shot=st.mfd===1?sim.shots.filter(q=>q.unit===u&&!q.done).pop()||null:null;(st.ir?hudNight:hud).draw(sim,st);
  if(!st.bare&&!u.power&&!u.dead)windows(c,u,e,h,t,above);}
/* the small pictures in the corners, each the world drawn once more with the lens drawn out twice: the target alone, lit but before
   nothing (game), and what the window at the right is set to; the player's own mech is left out of them */
function windows(c,u,e,h,t,above){const own=bodies.find(b=>b.su===u),was=own&&own.g.visible,q=t>=0&&st.tgt===2?sim.markOf(t):null,m=st.mfd;if(!q&&!(m>=1&&m<=3))return;
  if(above)view.fromAbove(false,0);if(q){const g=t<10000?(bodies.find(b=>b.su===sim.units[t])||{}).g:(view.targets[t-10000]||{}).g,b=sim.bearing([u.x,0,u.z],q.at),f=q.size*3;if(g){view.alone(g,true);const v=g.visible;g.visible=true;
      inset(c,22,()=>look(c,[q.at[0]-Math.sin(b*RAD)*f,q.at[1],q.at[2]-Math.cos(b*RAD)*f],b,0),true);g.visible=v;view.alone(g,false);}}
  if(own)own.g.visible=false;
  if(m===2)inset(c,518,()=>look(c,[u.x,u.y+u.B.hipY,u.z],h+st.look.pan,-90));else if(m===3)inset(c,518,()=>look(c,e,u.heading+180,0));
  else if(m===1&&st.shot){const s=st.shot,v=s.v,l=Math.hypot(v[0],v[1],v[2])||1;view.fx.show(s.id,false);inset(c,518,()=>look(c,s.at,Math.atan2(v[0],v[2])/RAD,Math.asin(v[1]/l)/RAD));view.fx.show(s.id,true);}
  if(own)own.g.visible=was;if(above)view.fromAbove(true,u.y+u.B.hipY);}
function inset(c,left,aim,alone){const r=V.renderer,T=V.THREE,b=$('hudbox').getBoundingClientRect(),w=$('wrap').getBoundingClientRect(),k=b.width/640,q=b.height/400,W=100*k,H=64*q,x=b.left-w.left+left*k,y=w.bottom-b.bottom+(400-356)*q,a=c.aspect,f=c.fov,z=c.zoom,layers=c.layers.mask,sky=V.scene.background;
  c.zoom=1;c.fov=2*Math.atan(.25/MWVIEW.LENS)/RAD;c.aspect=W/H;c.updateProjectionMatrix();aim();c.updateMatrixWorld();if(alone){c.layers.set(3);V.scene.background=null;}else view.hide(c);
  view.small(true);r.setScissorTest(true);r.setScissor(x,y,W,H);r.setViewport(x,y,W,H);if(alone){const o=r.getClearColor(new T.Color()).clone(),oa=r.getClearAlpha();r.setClearColor(0,1);r.clear();r.render(V.scene,c);r.setClearColor(o,oa);}else r.render(V.scene,c);
  view.small(false);r.setScissorTest(false);c.layers.mask=layers;V.scene.background=sky;c.aspect=a;c.fov=f;c.zoom=z;c.updateProjectionMatrix();const s=r.getSize(new T.Vector2());r.setViewport(0,0,s.x,s.y);}

/* ---------- the Rabblings badge, controllers ---------- */
const MENU=window.RabMenu?RabMenu.create({game:'mechwarrior2',title:'MechWarrior 2',how:HOW,pause(){keys.clear();sound.hush();MWROOMS.wait(true);if(MIX&&shell&&shell.isOpen())MIX.hold(true);},resume(){keys.clear();MWROOMS.wait(false);if(MIX)MIX.hold(false);},
  settings:[{id:'level',tab:'how',label:'Difficulty',type:'choice',options:[[0,'Easy'],[1,'Medium'],[2,'Hard']],get:()=>level,set:v=>{level=PROGRESS.vars.level=+v;keepAll();},def:1,note:'Counts from the next mission you start.'},
    ...[['heat','Heat tracking',true,'Off: your mech never heats up.'],['unhurt','Invulnerability',false,'Nothing harms your mech. A mission flown so earns no honour.'],['endless','Unlimited ammunition',false,'Your weapons never run dry. A mission flown so earns no honour.'],['soft','No collision damage',false,'Bumps and falls cost no armour. A mission flown so earns no honour.']].map(([id,label,def,note])=>({id,tab:'how',label,type:'toggle',def,note,get:()=>PROGRESS.vars[id],set:v=>vary(id,v)})),
    ...(MIX?[{id:'sound',tab:'sound',label:'Sounds',type:'toggle',get:()=>MIX.soundOn!==false,set:v=>{MIX.soundOn=v;},def:true},{id:'vol',tab:'sound',label:'Loudness',type:'range',min:0,max:1,step:.05,get:()=>VOL.v,set:v=>{VOL.v=v;MIX.setVolume(v);},def:.7}]:[])],
  saves(box){if(!STORE){box.append(el('p','Load your game first.'));return;}const note=el('p');const draw=()=>{box.replaceChildren(el('p','One game under way is kept in this browser, with your pilots, your own mech designs and which missions you have done.'));for(const s of STORE.list()){const r=el('div',null,'row');r.append(el('span',(s.slot==='game'?'Game: ':'')+(s.label||s.slot)+' '));if(s.slot==='game')r.append(button('Continue',()=>{if(MENU)MENU.close();if(shell)shell.close();resume();}));r.append(button('Export',()=>STORE.download(s.slot)),button('Delete',()=>{STORE.remove(s.slot);if(s.slot==='progress'){Object.assign(PROGRESS,fresh());if(shell)shell.reload();}draw();}));box.append(r);}
      if(playing)box.append(button('Save now',()=>{note.textContent=keep();draw();}));const f=el('input');f.type='file';f.accept='.rabsave';f.setAttribute('aria-label','Bring in a saved game');f.onchange=async()=>{const r=await STORE.importFile(f.files[0],'game');note.textContent=r.ok?'Brought in. Press Continue to play it.':r.error;draw();};box.append(f,note);};draw();},
  mods:{list:()=>MODS.map(m=>m.name),report:()=>REPORT},ownMenu(){if(playing)pauseBox();},
  /* the game under way is kept before leaving; where that fails, the player hears why first */
  leave(){const go=()=>{location.href='../index.html';};if(!playing||!sim||sim.over)return go();const said=keep();if(said==='Saved in this browser.')return go();return {why:said,go};}}):null;
const VOL={v:.7},SONG={v:.5};
if(window.RabPad)RabPad.setup({game:'mechwarrior2',active:()=>playing&&!paused,menus:['#desk'],actions:[
  {id:'left',label:'Turn left',key:'ArrowLeft',pad:['a0-']},{id:'right',label:'Turn right',key:'ArrowRight',pad:['a0+']},{id:'faster',label:'Throttle up',key:'Equal',pad:['a1-','b12']},{id:'slower',label:'Throttle down',key:'Minus',pad:['a1+','b13']},
  {id:'twistL',label:'Twist left',key:'Comma',pad:['a2-']},{id:'twistR',label:'Twist right',key:'Period',pad:['a2+']},{id:'tiltU',label:'Look up',key:'ArrowDown',pad:['a3-']},{id:'tiltD',label:'Look down',key:'ArrowUp',pad:['a3+']},
  {id:'fire',label:'Fire',key:'Space',pad:['b7']},{id:'weapon',label:'Next weapon',key:'Enter',pad:['b5']},{id:'group',label:'Group or single fire',key:'Backslash',pad:['b3']},{id:'centre',label:'Centre the body',key:'Slash',pad:['b11']},
  {id:'enemy',label:'Nearest enemy',key:'KeyE',pad:['b2']},{id:'target',label:'Next target',key:'KeyT',pad:['b4']},{id:'inspect',label:'Inspect',key:'KeyI',pad:['b1']},{id:'jump',label:'Jump jets',key:'KeyJ',pad:['b0']},
  {id:'nav',label:'Next place',key:'KeyN',pad:['b15']},{id:'auto',label:'Autopilot',key:'KeyA',pad:['b14']},{id:'zoom',label:'Zoom',key:'KeyZ',pad:['b10']},{id:'power',label:'Shut down or start up',key:'KeyS',pad:[]},{id:'pause',label:'Pause',key:'Escape',pad:['b9']}],
  look:null});
addEventListener('error',e=>{const t='Something went wrong: '+(e.message||e);if($('load').style.display!=='none')$('loadmsg').textContent=t;else say(t);});
window.MWLAB={get sim(){return sim;},get view(){return view;},get V(){return V;},get st(){return st;},get rules(){return RULES;},get shell(){return shell;},get progress(){return PROGRESS;},press,launch:(id,lv,q)=>{if(lv!=null)level=lv;launch(RULES.missions.find(m=>m.id===id),null,q);},desk,keys,frame,take,extras};
})();
