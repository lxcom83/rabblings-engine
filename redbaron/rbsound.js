/* Rabblings Engine: Red Baron 3D's own sounds, played the way the game plays them. Our own code.
   Every sound comes from the player's own files, read in the page; nothing of the game is kept here. WHICH numbered file
   plays for which event, and every figure the game plays them by (how far each is heard, how many sound at once, how an
   engine's note follows its speed), is in the ruleset rulesets/redbaron/sounds.yaml, read at every start: this file
   holds the rules in code and no figure of the game's. See redbaron/FORMATS.md, "Sounds".

   The sound goes out through the page's shared mixer (audio/mixer.js): its volume, its on and off, its standing still
   when the game is paused. What is the game's own, and so lives here and not in audio/, is how it mixes: its law of
   loudness with distance, its way of panning, its Doppler, and its groups of voices where the quietest gives way.

     RabRBSound.wav(bytes)              -> {rate, bits, channels, samples: Float32Array (one channel), seconds}   a PCM .wav
     RabRBSound.rules(data, over)       -> R   the ruleset, checked (data: sounds.yaml as read by mod/yaml.js; over: a mod's
                                               sounds.yaml to lay over it by id, with the shared loader's merge); R.problems
     RabRBSound.account(R, names)       -> {named, unplaced, unlisted, absent}   the .wav names of an archive against the table
     RabRBSound.loud(R, own, feet, range), ears(R, side) -> [left, right], doppler(R, c, towards, away)   the hearing rules
     RabRBSound.engineOf(R, planeNo), engineHz(R, E, turns), windOf(R, mph), turns(R, top, plane)        the engine's rules
     RabRBSound.bank(R, out, o)         -> the voices: make, play, stop, shot, update(listener), stopAll   (out: where sound goes)
     RabRBSound.create({rules, out, name(def), spec(no), rnd}) -> one game's sound: frame(o), event(id, o), engineSwitch(on),
                                               gun(entry, state), stopAll(), heard()
   On the page (the calls redbaron/rbmain.js makes):
     RabRBSound.reset()                 new files were chosen
     RabRBSound.start()                 the player has clicked, tapped or pressed a key: sound may begin
     RabRBSound.load(files, by)         the archives (RabRB.layers) and the loose files, when a flight begins
     RabRBSound.frame({dt, me, id, fight, mission, camera, view, paused, free, names, by})   once a frame in the air
     RabRBSound.engine(0, false)        leaving the air: everything stops
     RabRBSound.event(id, {at | plane}) an event by its id in the ruleset, for page features to call (the hooks)
     RabRBSound.ui(id), shell(get), options(row)   the shell's own sounds and settings (redbaron/rbshell.js)
     RabRBSound.heard()                 a read-only log for checks: what was decoded, what was started, the engine's note */
(function(root){
'use strict';
const FT=0.3048,MPH=0.44704;   /* metres in a foot; metres a second in a mile an hour (plain measures, not the game's) */
const clamp=(v,a,b)=>v<a?a:v>b?b:v,num=(v,d)=>typeof v==='number'&&isFinite(v)?v:d;

/* ---------- a .wav: plain PCM, 8 or 16 bits, one channel or two (mixed to one). The game's are all 8-bit and single ---------- */
function wav(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),dv=new DataView(b.buffer,b.byteOffset,b.byteLength),tag=o=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
  if(b.length<12||tag(0)!=='RIFF'||tag(8)!=='WAVE')throw new Error('This is not a .wav file.');
  let p=12,f=null,d=null;while(p+8<=b.length){const t=tag(p),s=dv.getUint32(p+4,true);
    if(t==='fmt '&&s>=16)f={form:dv.getUint16(p+8,true),channels:dv.getUint16(p+10,true),rate:dv.getUint32(p+12,true),bits:dv.getUint16(p+22,true)};
    else if(t==='data'){d=b.subarray(p+8,Math.min(b.length,p+8+s));break;}
    p+=8+s+(s&1);}
  if(!f||!d)throw new Error('This .wav has no sound in it.');
  if(f.form!==1||(f.bits!==8&&f.bits!==16)||f.channels<1||f.channels>2||!(f.rate>0))throw new Error('This .wav is packed in a way this reader does not know (form '+f.form+', '+f.bits+' bits, '+f.channels+' channels).');
  const step=f.bits/8*f.channels,n=Math.floor(d.length/step),out=new Float32Array(n),dd=new DataView(d.buffer,d.byteOffset,d.byteLength);
  for(let i=0;i<n;i++){let v=0;for(let c=0;c<f.channels;c++)v+=f.bits===8?(d[i*step+c]-128)/128:dd.getInt16(i*step+c*2,true)/32768;out[i]=v/f.channels;}
  return {rate:f.rate,bits:f.bits,channels:f.channels,samples:out,seconds:n/f.rate};}

/* ---------- the ruleset, checked: every id an entry points at is looked up once, and anything amiss is said in words ---------- */
function rules(data,over){const merge=(root.RabMods||(typeof require!=='undefined'?require('../mod/mods.js'):null)||{}).merge,problems=[];
  let d=data;if(over&&merge)d=merge(data,over);else if(over)problems.push('A mod\'s sounds.yaml was found but the mod loader is not on the page, so it was left aside.');
  const R={version:d&&d.version,format:d&&d.format,problems,hearing:Object.assign({},d&&d.hearing),engine:Object.assign({},d&&d.engine),wind:Object.assign({},d&&d.wind),ground:Object.assign({},d&&d.ground),
    airframe:Object.assign({},d&&d.airframe),pilot:Object.assign({},d&&d.pilot),fire:Object.assign({},d&&d.fire),gun:Object.assign({},d&&d.gun),damage:Object.assign({},d&&d.damage),ours:Object.assign({},d&&d.ours),
    groups:new Map(),sounds:new Map(),byFile:new Map(),events:new Map(),engines:new Map(),engineByPlane:new Map(),guns:new Map(),gunByKind:new Map(),shell:new Map()};
  if(!d||d.format!=='rabblings-ruleset'||d.game!=='redbaron3d'){problems.push('The sound table is not a Red Baron 3D ruleset.');return R;}
  for(const g of d.groups||[])if(g&&g.id)R.groups.set(String(g.id),{id:String(g.id),voices:Math.max(1,Math.floor(num(g.voices,1)))});
  for(const s of d.sounds||[]){if(!s||!s.id||s.retired)continue;const id=String(s.id);if(R.sounds.has(id)){problems.push('Two sounds are called "'+id+'"; the second was left out.');continue;}
    if(s.group&&!R.groups.has(String(s.group)))problems.push('The sound "'+id+'" names the group "'+s.group+'", which is not there; it plays without a group.');
    const e={id,file:String(s.file||'').toLowerCase(),range:Math.max(0,num(s.range,0)),group:s.group&&R.groups.has(String(s.group))?String(s.group):'',loop:!!s.loop,ours:s.ours?String(s.ours):'',sure:String(s.sure||''),use:String(s.use||''),missing:!!s.missing,no:String(s.no||'')};
    R.sounds.set(id,e);if(e.file)R.byFile.set(e.file,e);}
  const need=(id,who)=>{if(id&&R.sounds.has(String(id)))return String(id);if(id!==undefined&&id!==null&&id!=='')problems.push(who+' asks for the sound "'+id+'", which is not in the table.');return '';};
  for(const e of d.events||[]){if(!e||!e.id||e.retired)continue;const id=String(e.id),list=(Array.isArray(e.any)?e.any:[e.sound]).map(s=>need(s,'The event "'+id+'"')).filter(Boolean);
    R.events.set(id,{id,sounds:list,on:e.on==='plane'||e.on==='none'?e.on:'place',loop:!!e.loop,volume:num(e.volume,1),sure:String(e.sure||''),when:String(e.when||'')});}
  for(const e of d.engines||[]){if(!e||!e.id)continue;const id=String(e.id),who='The engine "'+id+'"',E={id,kind:num(e.kind,0),run:need(e.run,who),cut:need(e.cut,who),stop:need(e.stop,who),start:need(e.start,who),volume:clamp(num(e.volume,1),0,1),rest:num(e.rate_at_rest,0),per:num(e.rate_per_step,0)};
    R.engines.set(id,E);for(const p of Array.isArray(e.planes)?e.planes:[])R.engineByPlane.set(+p,E);}
  for(const g of d.guns||[]){if(!g||!g.id)continue;const id=String(g.id),who='The gun "'+id+'"',G={id,kind:num(g.kind,-1),fire:need(g.fire,who),jam:need(g.jam,who),empty:need(g.empty,who)};R.guns.set(id,G);R.gunByKind.set(G.kind,G);}
  for(const s of d.shell||[])if(s&&s.id)R.shell.set(String(s.id),{id:String(s.id),file:String(s.file||''),from:String(s.from||''),sure:String(s.sure||''),when:String(s.when||'')});
  for(const [k,who] of [['wind','The wind'],['fire','The fire'],['airframe','The airframe'],['pilot','The pilot']])R[k].sound=need(R[k].sound,who);
  R.airframe.rare=need(R.airframe.rare,'The airframe');R.ground.touchdown=need(R.ground.touchdown,'The ground');R.ground.roll=need(R.ground.roll,'The ground');
  if(!R.sounds.size)problems.push('The sound table names no sounds.');
  return R;}
/* an archive's .wav names against the table: what the table places, what it lists as not placed, what it does not know,
   and what it names that is not there (leaving out those it marks as missing itself) */
function account(R,names){const have=new Set([...names].map(n=>String(n).toLowerCase()).filter(n=>/\.wav$/.test(n))),named=[],unplaced=[],unlisted=[],absent=[],wrongly=[];
  for(const n of [...have].sort()){const s=R.byFile.get(n);if(!s)unlisted.push(n);else if(s.sure==='unknown')unplaced.push(n);else named.push(n);}
  for(const s of R.sounds.values()){if(!s.file)continue;if(have.has(s.file)){if(s.missing)wrongly.push(s.file);}else if(!s.missing)absent.push(s.file);}
  return {named,unplaced,unlisted,absent,wrongly};}

/* ---------- how a sound is heard: the game's rules, their figures the ruleset's ---------- */
/* how loud, of 1: (the sound's own loudness less the distance as a share of its range), squared; nothing past the
   range. With a sound quieter than 1 of its own the square rises again past the distance where it reached nothing, as
   the game's does; a ruleset may say past_zero: "silent" to keep it at nothing. */
function loud(R,own,feet,range){if(!(range>0))return own;if(feet>range)return 0;const v=own-feet/range;if(v<0&&R.hearing.past_zero==='silent')return 0;return v*v;}
/* left and right, each of 1: side is how far to the right the sound lies (-1 hard left, 1 hard right, 0 ahead, behind or
   at the listener). The place between the ears goes by the arc cosine; then, as the game's sound library pans, the ear
   on the sound's side stays full and the other falls away in a straight line. */
function ears(R,side){const p=Math.acos(clamp(-num(R.hearing.pan_width,1)*side,-1,1))/Math.PI;return [Math.min(1,2*(1-p)),Math.min(1,2*p)];}
/* the note's rise and fall: towards is the listener's speed towards the sound, away the sound's speed away from the
   listener, both in the game's world units a second; c is the figure the game uses for sound's own speed */
function doppler(R,c,towards,away){const k=num(R.hearing.doppler_share,0),den=c+k*away;if(!(c>0)||!k||Math.abs(den)<1e-6)return 1;return Math.abs((c+k*towards)/den);}
const hzOf=(R,rate)=>rate/num(R.hearing.rate_one,1)*num(R.hearing.rate_hz,1);
/* which engine a plane has: the game goes by the plane's number, and gives every plane it does not list the default */
function engineOf(R,no){return R.engineByPlane.get(no)||R.engines.get(String(R.engine.default))||[...R.engines.values()][0]||null;}
/* the figure the engine's rules go by, from its turns a minute */
function figure(R,turns){let x=turns/num(R.engine.speed_step,1);if(x>num(R.engine.most,Infinity))x=R.engine.most;if(x<num(R.engine.none_under,0))x=0;return x;}
/* the running note, samples a second, at so many turns a minute */
function engineHz(R,E,turns){return hzOf(R,E.rest+E.per*figure(R,turns));}
/* the wind past a plane whose engine is silent: {on, hz, volume} at an indicated speed */
function windOf(R,mph){const W=R.wind;if(!(mph>num(W.over_mph,Infinity)))return {on:false,hz:0,volume:0};return {on:true,hz:hzOf(R,num(W.rate_at_rest,0)+num(W.rate_per_mph,0)*mph),volume:Math.min(1,Math.pow(mph/num(W.full_at_mph,1),2))};}
/* (ours) the engine's turns a minute, which our own flight does not keep: its top speed times a share made of its idling,
   its power, and how far the plane's speed runs ahead of that power (the propeller driven by the air in a dive) */
function turns(R,top,p){const O=R.ours,idle=num(O.engine_idle,.3),power=clamp(num(p.power,num(p.throttle,0)),0,1),sp=p.vmax>0?num(p.speed,0)/p.vmax:0;
  return top*Math.min(num(O.engine_over,1),idle+(1-idle)*power+num(O.engine_air,0)*Math.max(0,sp-power));}

/* ---------- the voices. out is where the sound goes: {rate(name) -> the buffer's samples a second or 0, start(name,
   {loop, left, right, rate}) -> {done, set(left, right, rate), stop()}}; the page's is on the shared mixer, a test's is
   a list. A sound: its table entry, whether it loops, its own loudness, its note (0: as recorded), and where it is
   (follow: a thing with pos and maybe vel, in metres; at: a place; neither: not placed, heard as it is). ---------- */
function bank(R,out,o){o=o||{};const G=new Map(),live=new Set(),silent=num(R.hearing.silent_under,0),U=num(R.hearing.units_per_foot,1)/FT,log=o.log||(()=>{});
  for(const g of R.groups.values())G.set(g.id,new Array(g.voices).fill(null));
  const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,ZERO={x:0,y:0,z:0};
  function hear(s,L){const pos=s.follow?s.follow.pos:s.at;
    if(!pos||!L){s.vol=s.base;s.l=s.r=s.vol;s.k=1;return;}
    const d={x:pos.x-L.pos.x,y:pos.y-L.pos.y,z:pos.z-L.pos.z},m=Math.hypot(d.x,d.y,d.z);s.feet=m/FT;s.vol=loud(R,s.base,s.feet,s.def.range);
    if(m>1e-6){d.x/=m;d.y/=m;d.z/=m;}const e=ears(R,m>1e-6?dot(d,L.right):0);s.l=s.vol*e[0];s.r=s.vol*e[1];
    s.k=m>1e-6?doppler(R,s.c,dot(L.vel||ZERO,d)*U,dot((s.follow&&s.follow.vel)||ZERO,d)*U):1;}
  const rateOf=s=>(s.hz>0?s.hz/s.c:1)*s.k;
  function take(s){const g=G.get(s.def.group);if(!g)return true;if(!(s.vol>silent))return false;let slot=-1,best=s.vol;
    for(let i=0;i<g.length;i++){const q=g[i];if(!q){slot=i;break;}if(q.vol<best){best=q.vol;slot=i;if(!(best>0))break;}}
    if(slot<0)return false;if(g[slot])lose(g[slot]);g[slot]=s;s.slot=slot;return true;}
  function free(s){const g=G.get(s.def.group);if(g&&s.slot>=0&&g[s.slot]===s)g[s.slot]=null;s.slot=-1;if(s.h){s.h.stop();s.h=null;}}
  /* a sound losing its voice: one that loops for ever waits to come back, any other is over */
  function lose(s){free(s);if(s.loop&&!s.once){s.state=2;}else{s.state=0;live.delete(s);}}
  function begin(s){s.h=out.start(s.name,{loop:s.loop,left:s.l,right:s.r,rate:rateOf(s)});if(!s.h){free(s);s.state=0;live.delete(s);return false;}
    s.state=1;log({event:s.ev,sound:s.def.id,file:s.name,loop:s.loop,volume:s.vol});return true;}
  function make(id,q){q=q||{};const def=R.sounds.get(id);if(!def)return null;const name=o.name?o.name(def):def.file;if(!name)return null;const c=out.rate(name);if(!(c>0))return null;
    return {def,name,c,loop:q.loop===undefined?def.loop:!!q.loop,base:clamp(num(q.volume,1),0,1),hz:num(q.hz,0),follow:q.follow||null,at:q.at||null,ev:q.event||'',once:!!q.once,state:0,vol:0,l:0,r:0,k:1,slot:-1,h:null,feet:0};}
  let ear=null;
  function play(s){if(!s||s.state===1)return false;hear(s,ear);live.add(s);if(take(s))return begin(s);if(s.loop&&!s.once){s.state=2;return false;}s.state=0;live.delete(s);return false;}
  function stop(s){if(!s||!s.state)return;free(s);s.state=0;live.delete(s);}
  /* a single sound that looks after itself: made, played once and forgotten */
  function shot(id,q){const s=make(id,Object.assign({},q,{loop:false,once:true}));if(s)play(s);return s;}
  function update(L){ear=L;for(const s of [...live]){hear(s,L);
      if(s.state===1){if(s.h&&s.h.done){free(s);s.state=0;live.delete(s);continue;}
        if(G.has(s.def.group)&&s.vol<silent){lose(s);continue;}s.h.set(s.l,s.r,rateOf(s));}
      else if(s.state===2){if(s.vol>silent&&take(s))begin(s);}}}
  function stopAll(){for(const s of [...live])stop(s);}
  return {make,play,stop,shot,update,stopAll,active:s=>!!s&&s.state>0,playing:s=>!!s&&s.state===1,
    get voices(){const v={};for(const [k,g] of G)v[k]=g.filter(Boolean).length;return v;},get live(){return live.size;}};}

/* ---------- one game's sound: the planes, their engines and guns, hits and breakage, the ground and the bombs ----------
   cfg: {rules, out, name(def) -> the buffer to play for a table entry (its file, or our stand-in, or '' for none),
         spec(planeNo) -> {top: the engine's top turns a minute, guns: [the gun places' kinds], g: [up, down] the airframe's
         limits} from the player's own files (any of it may be left out), sigma(height m) the air's density of sea level's,
         rnd} */
function create(cfg){const R=cfg.rules,rnd=cfg.rnd||Math.random,started=[],counts={},missing=new Set();
  const log=e=>{e.t=Math.round(now*1000)/1000;started.push(e);if(started.length>400)started.shift();const k=e.event||e.sound;counts[k]=(counts[k]||0)+1;};
  const B=bank(R,cfg.out,{log,name:def=>{const n=cfg.name?cfg.name(def):def.file;if(!n)missing.add(def.id);return n;}});
  const T=new Map(),bombs=new Map(),fires=new Map(),E0=R.engine,O=R.ours;let now=0,wind=null,begun=false,switched=true,lastEar=null,note=null;
  const spec=no=>(cfg.spec&&cfg.spec(no))||{};
  const ev=(id,q)=>{const e=R.events.get(id);if(!e||!e.sounds.length)return null;const sid=e.sounds.length>1?e.sounds[Math.min(e.sounds.length-1,Math.floor(rnd()*e.sounds.length))]:e.sounds[0];
    const w={event:id,volume:num(q&&q.volume,e.volume)};if(e.on!=='none'&&q){if(e.on==='plane'&&q.follow)w.follow=q.follow;else if(q.at)w.at={x:q.at.x,y:q.at.y,z:q.at.z};else if(q.follow)w.at={x:q.follow.pos.x,y:q.follow.pos.y,z:q.follow.pos.z};}
    if(e.loop){const s=B.make(sid,Object.assign(w,{loop:true}));if(s)B.play(s);return s;}return B.shot(sid,w);};
  /* a plane's state: made the first time it is seen */
  function stateOf(e,no){let t=T.get(e);if(t)return t;const S=spec(no),E=e.still?null:engineOf(R,no);
    let G=null;for(const k of S.guns||[]){const g=R.gunByKind.get(k);if(g&&g!==R.guns.get('none')&&g.fire){G=g;break;}}if(!G)G=R.guns.get(String(R.gun.default))||[...R.guns.values()][0]||null;
    /* the engine's top speed from the player's files; ours where there is none, or where the figure there is no engine's (too slow for its note ever to run) */
    const top=figure(R,num(S.top,0))>num(E0.runs_over,0)?S.top:num(O.engine_top,0);
    t={no,E,G,S,top,fig:null,run:null,cut:null,stopped:false,gun:null,gunState:'',gunForced:null,shots:e.shots||0,lastShot:-1e9,hp:e.hp,lastHit:-1e9,dead:!!e.dead,falling:!!e.falling,
      down:!!(e.dead&&!e.falling)||!!(e.p&&e.p.crashed),fire:null,roll:null,onGround:e.p?!!e.p.onGround:false,stress:0,strain:false,rundown:false};
    if(E){t.run=B.make(E.run,{loop:true,volume:E.volume,follow:e.p,event:'engine_run'});t.cut=B.make(E.cut,{loop:false,volume:num(E0.cut_volume,1),follow:e.p,event:'engine_cut'});}
    T.set(e,t);return t;}
  function engine(e,t,dt,isMe){const p=e.p,E=t.E;if(!E)return;const alive=!e.dead&&!p.crashed,dmg=alive&&e.hp0>0&&num(O.damage_as_engine,0)?clamp(1-e.hp/e.hp0,0,1)*100*O.damage_as_engine:0,on=alive&&(!isMe||switched);
    /* the engine's turns (ours), following with a little lag; a dead or switched-off engine runs down to nothing */
    const want=on?figure(R,turns(R,t.top,p)):0;t.fig=t.fig===null?want:t.fig+(want-t.fig)*(1-Math.exp(-dt/Math.max(.01,num(O.engine_lag,.4))));const fig=t.fig<num(E0.none_under,0)?0:t.fig;
    const hz=hzOf(R,E.rest+E.per*fig);if(t.run)t.run.hz=hz;
    const runs=on&&dmg<num(E0.dead_at,Infinity)&&fig>num(E0.runs_over,0)&&!t.cutOut;
    if(runs){if(t.run&&!B.active(t.run)){if(isMe&&t.starter)B.stop(t.starter);B.play(t.run);}t.rundown=false;}
    else{const was=t.run&&B.active(t.run);if(was)B.stop(t.run);
      /* the run-down: once, when a stopped engine has slowed to the mark */
      if(!on&&!t.rundown&&fig<=num(E0.stop_under,0)){t.rundown=true;if(t.cut)B.stop(t.cut);if(t.wasRunning)B.shot(E.stop,{follow:p,volume:isMe?E.volume:1,event:'engine_stop'});t.wasRunning=false;}
      /* the starter: the player's own engine, switched on and still slow */
      if(isMe&&on&&fig<=num(E0.runs_over,0)&&E.start){if(!t.starter)t.starter=B.make(E.start,{loop:false,volume:E.volume,follow:p,event:'engine_start'});if(t.starter&&!B.active(t.starter))B.play(t.starter);}}
    if(runs){t.wasRunning=true;
      /* the engine missing: a chance each second that grows with the square of its damage */
      if(dmg>0&&t.cut&&!B.active(t.cut)&&rnd()<num(E0.misfire_chance,0)*dmg*dmg*dt)B.play(t.cut);}
    if(isMe)note={engine:E.id,kind:E.kind,turns:Math.round(fig*num(E0.speed_step,1)),figure:fig,hz,rate:t.run?hz/t.run.c:0,volume:E.volume,running:!!(t.run&&B.playing(t.run)),file:t.run?t.run.name:''};}
  /* the engine cutting under negative load: only when the ruleset says our flight cuts it too */
  function negative(e,t,isMe){if(!O.negative_cut||!t.E||e.dead||typeof e.p.g!=='number')return;const i=isMe?0:1,cutAt=num((E0.cut_at||[])[i],-Infinity),silentAt=num((E0.silent_at||[])[i],-Infinity),g=e.p.g;
    if(!t.cutOut){if(g<=cutAt){t.cutOut=1;if(t.cut)B.play(t.cut);}}
    else if(t.cutOut===1){if(g<=silentAt)t.cutOut=2;else if(g>cutAt)t.cutOut=0;else if(t.cut&&!B.active(t.cut))B.play(t.cut);}
    else if(g>cutAt)t.cutOut=0;}
  function guns(e,t){const G=t.G;if(!G)return;if(e.shots>t.shots){t.shots=e.shots;t.lastShot=now;}
    const st=t.gunForced!==null?t.gunForced:(!e.dead&&now-t.lastShot<num(R.gun.hold,.15)?'fire':'');
    if(st!==t.gunState){if(t.gun){B.stop(t.gun);t.gun=null;}t.gunState=st;if(st&&G[st]){t.gun=B.make(G[st],{loop:true,follow:e.p,event:'gun_'+st});if(t.gun)B.play(t.gun);}}}
  function hits(e,t){if(e.hp<t.hp&&now-t.lastHit>=num(O.hit_gap,0)){t.lastHit=now;ev('bullet_strike',{at:e.p.pos});}t.hp=e.hp;}
  /* shot down and burning, then into the ground */
  function fall(e,t){const p=e.p,burning=!!(e.dead&&e.falling)||!!(e.fx&&e.fx.fire&&!e.dead&&!p.crashed);   /* falling in flames, or on fire still flying (damage by part, flight/damage.js) */
    if(burning&&!t.fire)t.fire=ev('plane_burning',{follow:p,volume:num(R.fire.volume,1)});else if(!burning&&t.fire){B.stop(t.fire);t.fire=null;}
    const down=!!(e.dead&&!e.falling)||!!p.crashed;if(down&&!t.down){ev('explosion',{at:p.pos});for(const s of [t.run,t.cut,t.gun,t.roll,t.starter])if(s)B.stop(s);if(t.gun){t.gun=null;t.gunState='';}}t.down=down;}
  function ground(e,t){const p=e.p,GR=R.ground,on=!!p.onGround&&!p.crashed&&!e.dead,mph=num(p.speed,0)/MPH;
    if(on&&!t.onGround&&GR.touchdown)B.shot(GR.touchdown,{follow:p,event:'touchdown'});t.onGround=on;
    if(!GR.roll)return;if(!t.roll)t.roll=B.make(GR.roll,{loop:true,follow:p,event:'ground_roll'});if(!t.roll)return;
    if(B.active(t.roll)){if(!on||mph<=num(GR.roll_to_mph,0))B.stop(t.roll);}else if(on&&mph>=num(GR.roll_from_mph,Infinity))B.play(t.roll);}
  /* the airframe under load: once as the load passes each mark of the wing's limit, upward or downward */
  function airframe(e,t,isMe){const p=e.p,A=R.airframe;if(e.dead||typeof p.g!=='number')return;const lim=t.S.g;
    if(lim&&A.sound){const d=clamp(num(t.partDamage,0),0,1),up=Math.max(num(A.floor_up,0),lim[0]*(1-d)),dn=Math.min(num(A.floor_down,0),lim[1]*(1-d));let level=0,vol=0;
      for(const m of A.marks||[])if(p.g>up*m.share||p.g<dn*m.share){level++;vol=num(m.volume,1);}
      if(level>0&&!t.stress){const rare=A.rare&&rnd()<=num(A.rare_chance,0);B.shot(rare?A.rare:A.sound,{follow:p,volume:vol,event:'airframe'});}t.stress=level;}
    if(isMe&&R.pilot.sound){const P=R.pilot,tol=Math.max(num(P.floor_up,0),num(P.limit,Infinity)),dn=Math.min(num(P.floor_down,0),-num(P.down_share,0)*num(P.limit,Infinity)),s=p.g>=tol*num(P.share,1)||p.g<=dn*num(P.share,1);
      if(s&&!t.strain)B.shot(P.sound,{follow:p,event:'pilot_strain'});t.strain=s;}}
  /* the player's wind: only while his engine's note is not sounding, by his indicated speed */
  function air(me,t){const W=R.wind;if(!W.sound)return;const p=me.p,ias=num(p.speed,0)/MPH*Math.sqrt(cfg.sigma?cfg.sigma(p.pos.y):1),w=!p.crashed&&!(t.run&&B.active(t.run))?windOf(R,ias):{on:false};
    if(w.on){if(!wind)wind=B.make(W.sound,{loop:true,event:'wind'});if(!wind)return;wind.hz=w.hz;wind.base=w.volume;if(!B.active(wind))B.play(wind);}else if(wind&&B.active(wind))B.stop(wind);}
  /* the mission's bombs and ground targets (flight/mission.js): a falling bomb carries its sound, a burst and a target
     destroyed are explosions, a wreck burns */
  const gunS=new Map();
  function mission(M){const g=M&&M.ground;if(!g)return;
    /* the machine guns on the ground, each with its side's own loop while it fires (rbguns.js) */
    if(M.guns)for(const e of M.guns.guns){const s=gunS.get(e);if(e.on&&!s)gunS.set(e,ev(e.side==='german'?'ground_gun_german':'ground_gun_allied',{at:e.p.pos})||true);else if(!e.on&&s){if(s!==true)B.stop(s);gunS.delete(e);}}
    if(g.bombList){const seen=new Set(g.bombList);for(const b of g.bombList)if(!bombs.has(b))bombs.set(b,{s:ev('bomb_falling',{follow:b}),b});
      for(const [b,x] of bombs)if(!seen.has(b)){if(x.s)B.stop(x.s);ev('explosion',{at:b.pos});bombs.delete(b);}}
    for(const t of g.targets||[]){const f=fires.get(t);if(t.dead&&!f){const at={x:t.x,y:t.y+num(t.top,0)*.5,z:t.z};ev('explosion',{at});fires.set(t,{s:t.burn>0?ev('ground_burning',{at}):null});}
      else if(f&&f.s&&!(t.burn>0&&!t.cold)){B.stop(f.s);f.s=null;}}}
  function frame(o){const dt=clamp(num(o.dt,0),0,.25);now+=dt;const planes=o.fight?o.fight.planes:o.me?[{p:o.me,hp:1,hp0:1,shots:0,dead:false}]:[];
    if(!begun){begun=true;if(cfg.begin)cfg.begin();}
    for(let i=0;i<planes.length;i++){const e=planes[i],isMe=i===0,no=isMe?num(o.id,-1):o.names?o.names.indexOf(e.name):-1,t=stateOf(e,no);
      if(!e.still){negative(e,t,isMe);engine(e,t,dt,isMe);ground(e,t);airframe(e,t,isMe);}guns(e,t);hits(e,t);fall(e,t);}
    if(planes[0])air(planes[0],T.get(planes[0]));mission(o.mission);
    if(o.listener)lastEar=o.listener;B.update(lastEar);}
  const follow=q=>q&&q.plane?(q.plane.p||q.plane):q&&q.follow;
  return {frame,bank:B,rules:R,
    /* an event by its id, for the page's features to call: {at: {x, y, z}} or {plane: a fight entry or anything with pos}.
       A looping event gives back {stop()}; any other is heard once */
    event(id,q){const f=follow(q),s=ev(id,{at:q&&q.at,follow:f,volume:q&&q.volume});return s&&s.loop?{stop(){B.stop(s);}}:null;},
    /* the player's engine switched off or on (the game has a key for it; the page has none yet) */
    engineSwitch(on){switched=!!on;},
    /* a gun's state told outright, where the page knows it: 'fire', 'jam', 'empty', '' (silent), or null to go back to counting rounds */
    gun(e,state){const t=T.get(e);if(t)t.gunForced=state===null||state===undefined?null:String(state);},
    /* a plane's wing damage as a share, for the airframe's limits, where the page keeps damage by part */
    partDamage(e,share){const t=T.get(e);if(t)t.partDamage=share;},
    stopAll(){B.stopAll();T.clear();bombs.clear();fires.clear();gunS.clear();wind=null;begun=false;note=null;},
    heard(){return {started:started.slice(),counts:Object.assign({},counts),engine:note?Object.assign({},note):null,voices:B.voices,live:B.live,missing:[...missing],wind:wind&&B.active(wind)?{hz:wind.hz,volume:wind.base}:null};}};}

/* ---------- (ours) sounds of our own for a copy that lacks a file: an engine's drone and a gun's rattle, as the page had
   before; the rest come from audio/foley.js when it is on the page ---------- */
function standIn(name){const rate=22050;
  if(name==='drone'){const n=Math.round(rate*.5),a=new Float32Array(n);let lp=0;for(let i=0;i<n;i++){const t=i/rate,saw=((t*60)%1)*2-1,sq=((t*30)%1)<.5?1:-1;lp+=(.5*saw+.5*sq-lp)*.11;a[i]=lp*.6;}return {samples:a,rate};}
  if(name==='rattle'){const n=Math.round(rate*.1),a=new Float32Array(n);let s=12345;for(let i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;const k=i/n;a[i]=(s/2147483648-1)*Math.pow(1-Math.min(1,k*2),3)*.7;}return {samples:a,rate};}
  if(root.RabFoley&&root.RabFoley.names.includes(name))return {samples:root.RabFoley.make(name),rate:22050};
  return null;}
/* (ours) with no ruleset to hand: a table of our own with only our own sounds in it, so the page is not silent */
const OWN={format:'rabblings-ruleset',version:0,game:'redbaron3d',hearing:{silent_under:.01,pan_width:1,doppler_share:0,units_per_foot:1,rate_one:1,rate_hz:1},groups:[{id:'all',voices:8}],
  sounds:[{id:'engine',file:'',range:4000,group:'all',loop:true,ours:'drone'},{id:'gun',file:'',range:4000,group:'all',loop:true,ours:'rattle'},{id:'blast',file:'',range:8000,group:'all',ours:'thunder'}],
  engines:[{id:'any',kind:0,planes:[],run:'engine',volume:.6,rate_at_rest:11000,rate_per_step:110}],engine:{default:'any',speed_step:16,runs_over:1},guns:[{id:'any',kind:0,fire:'gun'}],gun:{default:'any',hold:.15},
  events:[{id:'explosion',sound:'blast',on:'place'}],ours:{engine_idle:.3,engine_air:.35,engine_over:1.15,engine_top:1400,engine_lag:.4,volume:.7}};

/* ---------- on the page ---------- */
const api={wav,rules,account,loud,ears,doppler,engineOf,engineHz,windOf,turns,figure,bank,create,standIn,OWN};
if(typeof document!=='undefined'){
  const keep={get(k,d){try{const v=localStorage.getItem('rb3d.'+k);return v===null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem('rb3d.'+k,v);}catch(e){}}};
  const P={mixer:null,R:null,rulesText:null,game:null,files:null,by:null,ready:false,preparing:null,decoded:[],stood:[],failed:[],problems:[],specs:null,shellGet:null,held:false,unlocked:false};
  const base=(()=>{try{const x=[...document.scripts].find(s=>/rbsound\.js/.test(s.src));if(x)return x.src.replace(/[^/]*$/,'');}catch(e){}return '';})();
  const isOn=()=>keep.get('sound','on')!=='off',volume=()=>{const v=parseFloat(keep.get('volume',''));return isFinite(v)?clamp(v,0,1):num(P.R&&P.R.ours.volume,.7);};
  const mixer=()=>{if(!P.mixer&&root.RabMixer){P.mixer=root.RabMixer.create({volume:volume()});P.mixer.soundOn=isOn();}return P.mixer;};
  /* the ruleset, asked for once: a page (or a check) may hand its text in as window.RB_SOUND_RULES instead */
  const rulesReady=(async()=>{try{let t=root.RB_SOUND_RULES;if(!t){const r=await fetch(base+'../rulesets/redbaron/sounds.yaml');if(!r.ok)throw new Error('not found ('+r.status+')');t=await r.text();}P.rulesText=t;return root.RabYaml.parse(t);}
    catch(e){P.problems.push('The sound table (rulesets/redbaron/sounds.yaml) could not be read: '+e.message+' Only our own engine and guns sound.');console.warn(P.problems[P.problems.length-1]);return null;}})();
  /* where the sound goes: the shared mixer's context and volume; each voice a source, a loudness for each ear */
  function webOut(M){const C=M.context(),dest=M.output();return {rate:name=>{const b=M.buffer(name);return b?b.sampleRate:0;},
    start(name,o){const buf=M.buffer(name);if(!buf||M.soundOn===false)return null;const s=C.createBufferSource(),gl=C.createGain(),gr=C.createGain(),m=C.createChannelMerger(2);s.buffer=buf;s.loop=!!o.loop;s.playbackRate.value=clamp(o.rate,.05,8);
      gl.gain.value=o.left;gr.gain.value=o.right;s.connect(gl);s.connect(gr);gl.connect(m,0,0);gr.connect(m,0,1);m.connect(dest);
      const off=()=>{for(const n of [s,gl,gr,m])try{n.disconnect();}catch(e){}};
      const h={done:false,set(l,r,rate){const t=C.currentTime;gl.gain.setTargetAtTime(l,t,.03);gr.gain.setTargetAtTime(r,t,.03);s.playbackRate.setTargetAtTime(clamp(rate,.05,8),t,.05);},stop(){if(h.done)return;h.done=true;try{s.stop();}catch(e){}off();}};
      s.onended=()=>{h.done=true;off();};s.start();return h;}};}
  /* what the player's own files say of each plane: the gun places' kinds and the airframe's limits (Acspecs: a 100-byte
     header, then a record a plane), and the engine's top speed (the flight model's file, redbaron/rbfly.js) */
  async function planeSpecs(by){const read=async n=>{const f=by&&by.get(n);return f?new Uint8Array(await f.arrayBuffer()):null;},out=[];
    try{const ac=await read('ACSPECS3.DAT')||await read('ACSPECS.DAT');if(ac&&ac.length>=124){const dv=new DataView(ac.buffer,ac.byteOffset,ac.byteLength),n=dv.getUint16(20,true),size=dv.getUint16(22,true)||156;
        for(let r=0;r<n&&100+(r+1)*size<=ac.length;r++){const o=100+r*size,places=Math.min(4,Math.max(0,dv.getInt32(o+64,true))),guns=[];for(let k=0;k<places;k++)guns.push(dv.getInt32(o+68+20*k,true));out[r]={guns,g:[dv.getFloat32(o,true),dv.getFloat32(o+4,true)]};}}
      const fm=await read('FMPARAM3.DAT');if(fm&&root.RabRBFly){root.RabRBFly.flight(fm).forEach((m,i)=>{if(m&&m.authentic&&m.engine.rpm>0)(out[i]=out[i]||{}).top=m.engine.rpm;});}}catch(e){console.warn(e);}
    return out;}
  async function prepare(files,by){const data=await rulesReady,M=mixer();if(!M)return;
    let over=null;try{const f=by&&by.get('SOUNDS.YAML');if(f)over=root.RabYaml.parse(await f.text());}catch(e){P.problems.push('The sounds.yaml among your files could not be read and was left aside: '+e.message);}
    P.R=rules(data||OWN,data?over:null);P.problems.push(...P.R.problems);if(over&&data)P.problems.push('A sounds.yaml among your files was laid over the game\'s table.');
    P.specs=await planeSpecs(by);P.decoded=[];P.stood=[];P.failed=[];
    /* every sound the table names: the archives' copy, a loose file of that name, or our stand-in */
    for(const s of P.R.sounds.values()){let b=null;if(s.file){b=files&&files.get(s.file);if(!b&&by){const f=by.get(s.file.toUpperCase());if(f)b=new Uint8Array(await f.arrayBuffer());}}
      if(b){try{const w=wav(b);M.add(s.file,w.samples,w.rate);P.decoded.push(s.file);continue;}catch(e){P.failed.push(s.file+': '+e.message);}}
      if(s.ours&&!M.has('ours:'+s.ours)){const o=standIn(s.ours);if(o)M.add('ours:'+s.ours,o.samples,o.rate);}
      if(s.ours&&M.has('ours:'+s.ours)&&s.sure!=='unknown'&&!s.missing)P.stood.push(s.id);}
    delete P.past;P.game=create({rules:P.R,out:webOut(M),name:def=>M.buffer(def.file)?def.file:def.ours&&M.buffer('ours:'+def.ours)?'ours:'+def.ours:'',spec:no=>P.specs&&P.specs[no],sigma:root.RabFlyPlane&&root.RabFlyPlane.sigma,begin:()=>api.ui('flight_begins')});
    if(P.want!==files)return;   /* other files were chosen meanwhile */
    P.files=files;P.ready=true;}
  const hold=v=>{if(P.mixer&&P.held!==v){P.held=v;P.mixer.hold(v);}};
  /* make the sounds ready, once the player has touched the page and both the archives and the loose files are to hand */
  function want(){if(P.ready||P.preparing||!P.want||!P.by||!P.unlocked||!mixer())return;const files=P.want;P.preparing=prepare(files,P.by).catch(e=>{console.error(e);P.problems.push('The sounds could not be made ready: '+e.message);});}
  Object.assign(api,{
    reset(){if(P.game)P.game.stopAll();P.ready=false;P.preparing=null;P.files=null;P.want=null;P.by=null;P.game=null;},
    start(){const M=mixer();if(M){P.unlocked=true;M.unlock();}},
    /* a flight begins: what sounded before is forgotten; the sounds are made ready once the loose files are known too
       (rbmain.js hands those in with the first frame) */
    load(files,by){if(by)P.by=by;if(P.game)P.game.stopAll();if(P.files!==files){P.ready=false;P.game=null;P.files=null;P.want=files;P.preparing=null;}want();},
    frame(o){if(o.by&&P.by!==o.by){P.by=o.by;}if(!P.ready||!P.game){want();return;}
      const M=P.mixer;hold(!!o.paused);if(o.paused)return;
      /* the Sound fade option (redbaron/rblook.js, Classic / Rabblings): Rabblings keeps a sound silent past the distance where
         it reached nothing; Original plays the ruleset's own rule (the game's) */
      if(!('past' in P))P.past=P.R.hearing.past_zero;P.R.hearing.past_zero=root.RabRBLook&&root.RabRBLook.how&&root.RabRBLook.on('fade')?'silent':P.past;
      if(o.free||M.soundOn===false){P.game.stopAll();return;}
      const c=o.camera;let L=null;if(c){const q=c.quaternion,x=1-2*(q.y*q.y+q.z*q.z),y=2*(q.x*q.y+q.z*q.w),z=2*(q.x*q.z-q.y*q.w),pos={x:c.position.x,y:c.position.y,z:c.position.z};
        /* the listener is the camera; its speed is the plane's own (the camera rides with it or trails it) */
        const v=o.me&&o.me.vel?{x:o.me.vel.x,y:o.me.vel.y,z:o.me.vel.z}:{x:0,y:0,z:0};L={pos,right:{x,y,z},vel:v};}
      P.game.frame({dt:o.dt,me:o.me,id:o.id,fight:o.fight,mission:o.mission,names:o.names,listener:L});},
    engine(thr,on){if(!on){if(P.game)P.game.stopAll();hold(false);}},
    hold(v){hold(!!v);},   /* the Rabblings menu holds every sound still (rbmenu.js) */
    event(id,q){return P.ready&&P.game&&P.mixer.soundOn!==false?P.game.event(id,q):null;},
    engineSwitch(on){if(P.game)P.game.engineSwitch(on);},gun(e,s){if(P.game)P.game.gun(e,s);},partDamage(e,s){if(P.game)P.game.partDamage(e,s);},
    /* the shell: redbaron/rbshell.js hands over how to read its archive, and asks for its sounds by their ids */
    shell(get){P.shellGet=get;},
    async ui(id){try{const data=await rulesReady,M=mixer();if(!data||!M||!P.unlocked||M.soundOn===false)return false;const e=(data.shell||[]).find(s=>s&&s.id===id);if(!e||!e.file)return false;const name='shell:'+e.file.toLowerCase();
        /* the shell's archive as the shell handed it over; or, with the shell not shown (?shell=0), read here from the player's files */
        if(e.from==='rbshell.vol'&&!P.shellGet&&P.by&&root.RabRB){const f=P.by.get('RBSHELL.VOL');if(f){const v=root.RabRB.vol(new Uint8Array(await f.arrayBuffer()));P.shellGet=n=>v.get(n);}}
        if(!M.has(name)){let b=e.from==='rbshell.vol'?P.shellGet&&P.shellGet(e.file.toLowerCase()):null;if(!b&&P.by){const f=P.by.get(e.file.toUpperCase());if(f)b=new Uint8Array(await f.arrayBuffer());}if(!b)return false;const w=wav(b);M.add(name,w.samples,w.rate);}
        const sk=k=>{try{return localStorage.getItem('rb3d.'+k);}catch(e){return null;}};if(sk('shellsnd')==='off')return false;const sv=parseFloat(sk('shellvol'));   /* the game's Shell Sounds slider and Mute (rbrooms.js) */
        M.unlock();const h=M.play(name,{vol:isFinite(sv)?Math.max(0,Math.min(1,sv)):1});if(h)(P.uiHeard=P.uiHeard||[]).push(id);return !!h;}catch(e){return false;}},
    /* the shell's options: Sound and Volume, a word each, the rest in the hover titles */
    options(row){row('Sound','The game\'s own sounds in the air and on the buttons',[['on','On'],['off','Off']],()=>isOn()?'on':'off',v=>api.setOn(v==='on'));
      row('Volume','How loud the sounds are',[['0.35','Low'],['0.7','Mid'],['1','Full']],()=>{const v=volume();return v<.5?'0.35':v<.9?'0.7':'1';},v=>api.setVolume(+v));},
    setOn(v){keep.set('sound',v?'on':'off');const M=mixer();if(M)M.soundOn=!!v;if(!v&&P.game)P.game.stopAll();const b=document.getElementById('soundb');if(b)b.classList.toggle('on',!!v);},
    setVolume(v){v=clamp(+v||0,0,1);keep.set('volume',String(v));if(P.mixer)P.mixer.setVolume(v);},
    heard(){const g=P.game?P.game.heard():{started:[],counts:{},engine:null,voices:{},live:0,missing:[]};
      return Object.assign(g,{ready:P.ready,on:isOn(),volume:volume(),unlocked:P.unlocked,rules:P.R?P.R.version:null,decoded:P.decoded.slice(),stoodIn:P.stood.slice(),failed:P.failed.slice(),problems:P.problems.slice(),ui:(P.uiHeard||[]).slice(),
        context:P.mixer&&P.unlocked&&P.mixer.context()?P.mixer.context().state:'none',pastZero:P.R?P.R.hearing.past_zero||'':''});}});
  /* read live (Object.assign above would copy a getter's value once) */
  Object.defineProperties(api,{on:{get:isOn,enumerable:true},volume:{get:volume,enumerable:true}});
  /* the browser lets sound begin only after a click, a tap or a key */
  const first=()=>{api.start();removeEventListener('pointerdown',first,true);removeEventListener('keydown',first,true);};addEventListener('pointerdown',first,true);addEventListener('keydown',first,true);
  /* Sound on or off while flying: a button beside the others (M is the game's own key for the formation's target, rbkeys.js;
     the game's in-flight Sound Preferences have Mute) */
  const bar=document.getElementById('flybar');if(bar&&!document.getElementById('soundb')){const b=document.createElement('button');b.id='soundb';b.textContent='Sound';b.title='Sound on or off';b.classList.toggle('on',isOn());b.onclick=()=>api.setOn(!isOn());bar.append(b);}
}
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBSound=api;
})(typeof window!=='undefined'?window:globalThis);
