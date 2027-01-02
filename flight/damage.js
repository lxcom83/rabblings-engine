/* Rabblings Engine, shared by the flight games: damage by part. Our own code and our own rules; no game's figures.
   The standard every flight game on the engine uses (docs/DAMAGE-FORMAT.md, "rabblings-damage/1"). A plane is a small
   table of PARTS, each a box in the plane's own axes with a strength and links to the flight's systems; a round hits
   the part whose box its path crosses; what a part's damage does to the flying is told by its links and by the rules
   (fire, leaks, wounds, overload). The table is DATA: flight/planes.js makes one for each of our own planes from its
   published size and layout (build, below), and another source can supply one instead: an imported game's own damage
   tables turned into this shape by that game's adapter, or a YAML ruleset a modder edits. The rules' figures below are
   OURS (marked so), chosen for good play and from the published record of how these aeroplanes took damage; a table may
   carry its own in its "rules", and so may the caller.

     RabFlyDamage.FORMAT            'rabblings-damage/1'
     RabFlyDamage.SYSTEMS           the flight systems a link may name;  KINDS  the kinds of part
     RabFlyDamage.RULES             our rules, every figure (a copy);  rules(over, base) -> a full set with some changed
     RabFlyDamage.read(table)       -> the table checked and filled in (throws in words);  validate(table) -> [what is wrong]
     RabFlyDamage.build(shape)      -> a table from a plane's size and layout, in general words (see build)
     RabFlyDamage.create(table, {rules, rng, limits: {g, vne (m/s)}}) -> D, one plane's damage:
       D.shot(a, b, damage, o)      a round's path, from a to b in the plane's own axes (metres: x right, y up, z back):
                                    -> null (it crossed nothing, or passed through) or {part, events}
                                    o: {incendiary}
       D.hit(partId, damage, o)     damage put on one part by name -> events
       D.spread(damage, o)          damage that names no part (a rule of the game's own): it falls on a part by the throw
                                    of a die, the bigger the likelier -> events
       D.burst(at, damage, radius)  a shell burst or a blow at a point in the plane's own axes: the parts open to that
                                    side take it, less with the square of the distance -> events
       D.step(dt, {g, speed, stall, throttle, onGround}) once a step of the flight (speed: m/s as an airspeed indicator shows
                                    it): fire, leaks, a holed radiator, overload and the speed not to be dived past -> events
       D.keepFuel                   true (Fuel set to Unlimited, flight/realism.js): a holed tank or line still shows its
                                    leak but never runs dry
       D.flight                     what the flight model reads each step (flight/plane.js, "dmg"): {liftL, liftR, ailL,
                                    ailR, elev, rud, fin, power, drag, yaw, gear, stick, reach, shake}, all 1 (or 0) when sound
       D.parts, D.part(id)          each {id, name, kind, damage, share 0..1, gone};  D.sys the systems' loss, 0..1
       D.fuel 0..1, D.leak, D.fire (null or {where, t}), D.pilot {wound: '' | 'light' | 'serious' | 'dead'}, D.crew [...],
       D.engines [{damage, running, output}], D.gunsOut, D.lost ('' | 'pilot' | 'wing' | 'tail' | 'fuselage' | 'fire'),
       D.disabled (true: no engine left turning), D.hurt (true: badly enough hurt to break off), D.share 0..1 (all of it)
       D.taken 0..1                 the share its parts have lost, also once it is lost (share is then 1)
       D.report()                   -> [{name, share, gone, note}] the parts that are hurt, worst first, for a panel or a debrief
       D.summary()                  -> a few words: 'Sound' | 'Left aileron hit, fuel leak' ...
     An event: {kind, part, text}. kind: 'hit' (a part first hurt past a third), 'gone', 'control', 'leak', 'fire', 'fireout',
       'engine', 'radiator', 'wound', 'dead', 'gun', 'creak', 'break', 'flutter', 'dry', 'lost'. text: a few words for the
       player ("Left aileron hit", "Fuel leak", "Engine on fire").
   A plane with NO table keeps the old simple rule (so many hits): flight/fight.js falls back to it by itself. */
(function(root){
'use strict';
const FORMAT='rabblings-damage/1';
const SYSTEMS=['wing-left-outer','wing-left-inner','wing-right-inner','wing-right-outer','aileron-left','aileron-right','tailplane-left','tailplane-right',
  'elevator-left','elevator-right','fin','rudder','engine-1','engine-2','engine-3','engine-4','gear'];
const KINDS=['wing','tail','fin','fuselage','engine','propeller','tank','radiator','crew','gun','gear'];
const SIDES=['front','rear','left','right','top','bottom'];
/* ---------- the rules: OURS, every figure (not any game's). A table's "rules" or the caller's may change any of them ---------- */
const RULES={
  /* a round goes through fabric and wood without harm as often as each part says (its "pass"); a round this heavy or
     heavier (a cannon shell: ours count 6) bursts on what it strikes and never passes */
  pass:{heavy:4},
  /* a hit on the pilot or a gunner: a third are spared by the seat, the tank or the engine in the way. Of the rest 55 in
     100 are light wounds, 30 serious, 15 kill. A light wound slows the hands for a while; a serious one halves what he
     can pull for the rest of the flight, and a second serious wound kills */
  wounds:{spared:1/3,light:.55,serious:.30,dead:.15,lightSecs:20,lightStick:.55,seriousReach:.6,seriousStick:.75},
  /* fire: each engine hit 3 chances in 100, each tank hit 4, either with fuel already leaking 10; incendiary rounds double
     them. Burning, the engine loses a tenth every 3 s; from 8 s the fuselage and the pilot burn; at 30 s the plane is lost.
     Fuel shut off (the throttle closed) and a dive (faster than "dive" times the stalling speed) gives 1 chance in 3 every
     5 s of putting it out, at the cost of that engine. With no fuel left it goes out by itself */
  fire:{engine:.03,tank:.04,leaking:.10,incendiary:2,burn:3,spread:8,lost:30,out:1/3,every:5,dive:1.6},
  /* a holed tank empties in three to six minutes. A hit on the fuselage holes a fuel line "fuselage" times in one (ours:
     never, as our tanks are parts of their own; a game whose tables have no tank may set it): the tank, or with none
     the fuel itself, then leaks the same way */
  leak:{empty:[180,360],fuselage:0},
  /* an engine gives full power up to a quarter of its strength in damage, then loses it in step to nothing */
  engine:{free:.25},
  /* a holed radiator: the coolant goes and the engine seizes in two to four minutes at full throttle; throttled back to
     "ease" or under it lasts (the clock stops) */
  radiator:{seize:[120,240],ease:.45},
  /* one hit in sixteen on a wing, the tail or the rear fuselage cuts a control cable: an aileron or the elevator to half,
     or the rudder gone. One hit in ten on the guns puts one out for good */
  controls:{cut:1/16,aileron:.5,elevator:.5,rudder:1},
  guns:{out:.1},
  /* overload: a sound airframe stands "ultimate" times its g limit before anything gives (the limit is what the pilot
     flies to; flight/plane.js holds his hand to it, and a hard pull can pass it by a fifth for a moment). A wing part
     stands that, times the part's own share of it (a weak wing), less "wing" times
     its damage and "centre" times the centre section's, and never under "floor" g. Past "creak" of that it groans. Past
     it, each second, a chance of "chance" times the square of the excess (a tenth over: one chance in four) of losing a
     tenth to a half of its strength. Past the speed not to be dived past the weakest wing part is thrown for the same way
     and the ailerons flutter. The tailplane is judged as a wing part at "tail" times the limit */
  overload:{ultimate:1.3,creak:.85,wing:.6,centre:.5,floor:2.5,chance:25,loss:[.1,.5],tail:1.3},
  /* the lift a holed panel loses is its link's share; the panels' own shares of a side's lift, inner and outer */
  lift:{inner:.6,outer:.4},
  /* how hurt before a pilot breaks off for home: this share of all the plane will take, or an engine giving under "power" */
  hurt:{share:.45,power:.6}
};
const copy=o=>JSON.parse(JSON.stringify(o));
function rules(over,base){const R=copy(base||RULES);if(over&&typeof over==='object')for(const k in over){if(!(k in R)||!over[k]||typeof over[k]!=='object')continue;for(const j in over[k])if(j in R[k]){const v=over[k][j];
    if(Array.isArray(R[k][j])){if(Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='number'&&isFinite(x)&&x>=0))R[k][j]=[Math.min(v[0],v[1]),Math.max(v[0],v[1])];}
    else if(typeof v==='number'&&isFinite(v)&&v>=0)R[k][j]=v;}}return R;}

/* ---------- reading a table ---------- */
const num=v=>typeof v==='number'&&isFinite(v);
function validate(T){const bad=[];if(!T||typeof T!=='object')return ['A damage table must be a group of values.'];
  if(T.format!==FORMAT)bad.push('The format must be "'+FORMAT+'".');
  if(!Array.isArray(T.parts)||!T.parts.length){bad.push('A damage table needs a list of parts.');return bad;}
  const ids=new Set();
  T.parts.forEach((p,i)=>{const w='Part '+(i+1)+(p&&p.id?' ('+p.id+')':'')+': ';if(!p||typeof p!=='object'){bad.push(w+'it must be a group of values.');return;}
    if(typeof p.id!=='string'||!p.id)bad.push(w+'it needs an id.');else if(ids.has(p.id))bad.push(w+'its id is used twice.');else ids.add(p.id);
    if(!KINDS.includes(p.kind))bad.push(w+'its kind must be one of '+KINDS.join(', ')+'.');
    const b=p.box;if(!Array.isArray(b)||b.length!==2||!b.every(c=>Array.isArray(c)&&c.length===3&&c.every(num)))bad.push(w+'its box must be two corners of three numbers each, in metres.');
    if(p.strength!==undefined&&!(num(p.strength)&&p.strength>=0))bad.push(w+'its strength must be a number, 0 or more.');
    if(p.pass!==undefined&&!(num(p.pass)&&p.pass>=0&&p.pass<1))bad.push(w+'its pass must be from 0 to under 1.');
    for(const l of p.links||[]){if(!l||!SYSTEMS.includes(l.system))bad.push(w+'a link names a flight system that is not known ('+(l&&l.system)+').');else if(!(num(l.share)&&l.share>=0&&l.share<=1))bad.push(w+'a link\'s share must be from 0 to 1.');}});
  T.parts.forEach(p=>{for(const f of p&&p.falls||[])if(!ids.has(f))bad.push('Part '+p.id+': what falls with it ('+f+') is not a part of this table.');});
  if(!T.parts.some(p=>p&&p.kind==='crew'&&(p.crew||'pilot')==='pilot'))bad.push('A damage table needs the pilot as a part.');
  return bad;}
function read(T){const bad=validate(T);if(bad.length)throw new Error('This damage table cannot be used: '+bad.slice(0,3).join(' '));
  const out={format:FORMAT,name:String(T.name||''),grace:num(T.grace)&&T.grace>=0?Math.min(3,T.grace):0,hp:num(T.hp)&&T.hp>0?T.hp:0,rules:T.rules&&typeof T.rules==='object'?copy(T.rules):null,
    limits:T.limits&&typeof T.limits==='object'?{g:num(T.limits.g)&&T.limits.g>0?T.limits.g:0,vne:num(T.limits.vne)&&T.limits.vne>0?T.limits.vne:0}:{g:0,vne:0},parts:[]};
  for(const p of T.parts){const a=p.box[0],b=p.box[1],min=[0,1,2].map(i=>Math.min(a[i],b[i])),max=[0,1,2].map(i=>Math.max(a[i],b[i])),cx=(min[0]+max[0])/2;
    const structure=['wing','tail','fin','fuselage','gear'].includes(p.kind);
    out.parts.push({id:p.id,name:String(p.name||p.id.replace(/-/g,' ')),kind:p.kind,min,max,strength:p.strength>0?p.strength:0,pass:p.pass>0?p.pass:0,
      grace:p.grace===undefined?structure:!!p.grace,side:p.side==='left'||p.side==='right'?p.side:p.side===''?'':cx<-.3?'left':cx>.3?'right':'',
      level:['upper','middle','lower'].includes(p.level)?p.level:'',limit:num(p.limit)&&p.limit>0?p.limit:1,vital:typeof p.vital==='string'?p.vital:p.vital?(p.kind==='wing'?'wing':p.kind==='tail'?'tail':'fuselage'):'',
      links:(p.links||[]).map(l=>({system:l.system,share:l.share,gone:num(l.gone)&&l.gone>=0&&l.gone<=1?l.gone:l.share})),falls:(p.falls||[]).slice(),
      crew:p.kind==='crew'?(p.crew==='gunner'?'gunner':'pilot'):'',seat:p.seat|0,engine:Math.max(1,p.engine|0),centre:!!p.centre,
      open:Array.isArray(p.open)?p.open.filter(s=>SIDES.includes(s)):null,gun:p.gun||''});}
  return out;}

/* ---------- a table from a plane's size and layout ----------
   shape, in metres, in the plane's own axes (x right, y up, z back, from the plane's middle), all in general words:
     name, hp (what the plane takes in all, a rifle-calibre round is 1: every strength is a share of it), span, length,
     wingArea (m2), wings (1, 2 or 3), nose (how far the nose is ahead of the middle; left out, a quarter of the length for
     more wings than one and 0.36 for one), body (half the fuselage's width, and its half height: [w, h]), top, mid, low
     (the wings' heights), ailerons ('upper' | 'both' | 'all': which wings carry them), fins ('twin': one at each tip of
     the tailplane), eye (the pilot: [x, y, z]), crew ([{at: [x, y, z], name}]: the gunners, in their seats' order),
     engine ('rotary' | 'inline' | 'radial' | 'vee' | 'vee12': how long a nose it fills) or engines ([{at: [x, y, z front], r, len}]
     for more than one), tanks (places: 'ahead-of-pilot', 'behind-pilot', 'under-pilot', 'under-and-behind-pilot', 'belly',
     'upper-centre', 'wings'), radiators (places: 'nose', 'upper-wing', 'upper-wing-right', 'fuselage-sides',
     'under-wings', 'belly-aft', 'under-engines'), guns ([x of each fixed gun]), gear (wheels below the middle), track,
     weak ({upper | middle | lower: the share of the g limit that wing stands}), limits ({g, vne m/s}), grace (how far a
     round may pass from the airframe and still be taken as striking it, m).
   The strengths' shares of hp and every pass are OURS (STRENGTH below). */
const STRENGTH={wingInner:.35,wingOuter:.30,centre:.5,tailplane:.25,fin:.25,fuselage:.6,engine:.3,propeller:.2,radiator:.1,tank:.15,wheel:.15,
  /* fabric and wood let a rifle bullet through: half the hits on a wing or the tail, seven in ten on the rear fuselage;
     nothing passes an engine or a tank; half miss a propeller's blades */
  passWing:.5,passTail:.5,passFuselage:.7,passProp:.5};
function build(S){S=S||{};const T=S.hp>0?S.hp:24,b=S.span>0?S.span:9,L=S.length>0?S.length:6,W=S.wings===2||S.wings===3?S.wings:1,hs=b/2;
  const n=S.nose>0?S.nose:L*(W>1?.26:.36),zN=-n,zT=L-n,c=Math.max(.8,Math.min(5,(S.wingArea>0?S.wingArea:b*1.4*W)/(W*b)));
  const bw=S.body?S.body[0]:.36,bh=S.body?S.body[1]:.45,eye=S.eye||[0,.7,.5],parts=[],r2=v=>Math.round(v*100)/100;
  const box=(x0,x1,y0,y1,z0,z1)=>[[r2(Math.min(x0,x1)),r2(Math.min(y0,y1)),r2(Math.min(z0,z1))],[r2(Math.max(x0,x1)),r2(Math.max(y0,y1)),r2(Math.max(z0,z1))]];
  const add=p=>{parts.push(p);return p;},St=k=>r2(T*STRENGTH[k]);
  /* the wings, by panel: each side's inner and outer half, on each wing */
  const levels=W===1?[['',S.low===undefined?-.3:S.low,0]]:W===2?[['upper',S.top===undefined?1.15:S.top,-.3],['lower',S.low===undefined?-.45:S.low,0]]:[['upper',S.top===undefined?1.15:S.top,-.3],['middle',S.mid===undefined?.35:S.mid,-.15],['lower',S.low===undefined?-.45:S.low,0]];
  const ail=S.ailerons||(W===1?'all':'upper'),hasAil=lv=>ail==='all'||ail==='both'&&lv!=='middle'||ail==='upper'&&(lv==='upper'||lv==='');
  const nAil=levels.filter(l=>hasAil(l[0])).length||1,weak=S.weak||{};
  for(const [lv,y,st] of levels){const z0=-.3*c+st,z1=.7*c+st,nm=(lv?lv+' ':'');
    for(const [side,sg] of [['left',-1],['right',1]]){const pre='wing-'+(lv?lv+'-':'')+side,sys='wing-'+side;
      add({id:pre+'-outer',name:cap(side+' '+nm+'wing, outer'),kind:'wing',side,level:lv,box:box(sg*hs/2,sg*hs,y-.12,y+.12,z0,z1),strength:St('wingOuter'),pass:STRENGTH.passWing,limit:weak[lv]||1,
        links:[{system:sys+'-outer',share:r2(.3/W),gone:r2(1/W)}].concat(hasAil(lv)?[{system:'aileron-'+side,share:r2(.5/nAil),gone:r2(1/nAil)}]:[])});
      add({id:pre+'-inner',name:cap(side+' '+nm+'wing, inner'),kind:'wing',side,level:lv,box:box(sg*(W>1&&lv==='upper'?.0:bw*.6),sg*hs/2,y-.12,y+.12,z0,z1),strength:St('wingInner'),pass:STRENGTH.passWing,limit:weak[lv]||1,vital:'wing',
        falls:[pre+'-outer'],links:[{system:sys+'-inner',share:r2(.3/W),gone:r2(1/W)}]});}}
  /* a biplane's centre section and its struts: gone, the upper wing goes */
  if(W>1){const y=levels[0][1];add({id:'centre-section',name:'Centre section',kind:'wing',side:'',level:'upper',centre:true,box:box(-.45,.45,bh,y-.12,-.3*c-.3,.5*c-.3),strength:St('centre'),pass:STRENGTH.passWing,vital:'wing',
      falls:['wing-upper-left-inner','wing-upper-right-inner','wing-upper-left-outer','wing-upper-right-outer'],links:[]});}
  /* the tail: the tailplane's halves with their elevators, the fin and rudder */
  const ct=Math.max(.8,.16*L),bt=.32*b,ty=S.tailY===undefined?.15:S.tailY,twin=S.fins==='twin';
  for(const [side,sg] of [['left',-1],['right',1]])add({id:'tailplane-'+side,name:cap(side+' tailplane'),kind:'tail',side,box:box(0,sg*bt/2,ty-.1,ty+.1,zT-ct,zT),strength:St('tailplane'),pass:STRENGTH.passTail,vital:'tail',
    links:[{system:'tailplane-'+side,share:.5,gone:1},{system:'elevator-'+side,share:.6,gone:1}]});
  const fh=S.finHeight>0?S.finHeight:Math.max(.9,.11*b);
  if(twin)for(const [side,sg] of [['left',-1],['right',1]])add({id:'fin-'+side,name:cap(side+' fin and rudder'),kind:'fin',side,box:box(sg*bt/2-.12,sg*bt/2+.12,ty-fh*.3,ty+fh*.7,zT-ct,zT+.15),strength:St('fin'),pass:STRENGTH.passTail,
    links:[{system:'fin',share:.25,gone:.5},{system:'rudder',share:.3,gone:.5}]});
  else add({id:'fin',name:'Fin and rudder',kind:'fin',side:'',box:box(-.12,.12,ty,ty+fh,zT-ct,zT+.15),strength:St('fin'),pass:STRENGTH.passTail,links:[{system:'fin',share:.5,gone:1},{system:'rudder',share:.6,gone:1}]});
  /* the crew: the pilot at his eye, each gunner at his seat */
  add({id:'pilot',name:'Pilot',kind:'crew',crew:'pilot',side:'',box:box(eye[0]-.28,eye[0]+.28,eye[1]-.95,eye[1]+.12,eye[2]-.3,eye[2]+.35),strength:0});
  let back=eye[2]+.35;(S.crew||[]).forEach((g,i)=>{const a=g.at||[0,.6,1.2];add({id:'gunner-'+(i+1),name:cap(g.name||'gunner'),kind:'crew',crew:'gunner',seat:i,side:'',box:box(a[0]-.3,a[0]+.3,a[1]-.9,a[1]+.25,a[2]-.35,a[2]+.35),strength:0});if(a[2]<zT-ct-1)back=Math.max(back,a[2]+.35);});
  /* the rear fuselage, from behind the last cockpit to the tail: gone, the tail goes with it */
  add({id:'rear-fuselage',name:'Rear fuselage',kind:'fuselage',side:'',box:box(-bw*.85,bw*.85,-bh*.85,bh*.85,back+.1,zT-ct),strength:St('fuselage'),pass:STRENGTH.passFuselage,vital:'fuselage',
    falls:parts.filter(p=>p.kind==='tail'||p.kind==='fin').map(p=>p.id),links:[]});
  /* the engines and their propellers */
  const LEN={rotary:.75,radial:1.2,inline:1.25,vee:1.15,vee12:1.8},rad=(S.radiators||[]).slice(),noseRad=rad.includes('nose')?.25:0;
  const engines=S.engines&&S.engines.length?S.engines:[{at:[0,0,zN+.15+noseRad],r:Math.min(.42,Math.max(bw,.34)),len:LEN[S.engine]||1.2}];
  engines.forEach((E,i)=>{const k=i+1,a=E.at,r=E.r||.5,sd=a[0]<-.3?'left':a[0]>.3?'right':'',nm=engines.length>1?'Engine '+k:'Engine';
    add({id:'engine-'+k,name:nm,kind:'engine',engine:k,side:sd,box:box(a[0]-r,a[0]+r,a[1]-r,a[1]+r,a[2],a[2]+(E.len||1.6)),strength:St('engine'),pass:0,links:[{system:'engine-'+k,share:1,gone:1}]});
    add({id:'propeller-'+k,name:engines.length>1?'Propeller '+k:'Propeller',kind:'propeller',engine:k,side:sd,box:box(a[0]-.3,a[0]+.3,a[1]-.3,a[1]+.3,a[2]-noseRad-.22,a[2]-noseRad-.02),strength:St('propeller'),pass:STRENGTH.passProp,links:[]});
    if(rad.includes('under-engines'))add({id:'radiator-'+k,name:'Radiator '+k,kind:'radiator',engine:k,side:sd,box:box(a[0]-r*.7,a[0]+r*.7,a[1]-r-.35,a[1]-r,a[2]+.2,a[2]+1.1),strength:St('radiator'),pass:0,links:[]});});
  /* the radiators of a single engine, where the type carried them */
  const yU=levels[0][1],zU=-.3*c+levels[0][2],e1=engines[0].at,RAD={
    'nose':[['radiator','Radiator',box(-.38,.38,-.38,.38,zN+.12,zN+.12+noseRad)]],
    'upper-wing':[['radiator','Radiator',box(-.4,.4,yU-.16,yU+.16,zU,zU+.45*c)]],
    'upper-wing-right':[['radiator','Radiator',box(.15,.95,yU-.16,yU+.16,zU,zU+.45*c)]],
    'fuselage-sides':[['radiator-left','Left radiator',box(-bw-.16,-bw,-.2,.4,eye[2]-1.25,eye[2]-.55)],['radiator-right','Right radiator',box(bw,bw+.16,-.2,.4,eye[2]-1.25,eye[2]-.55)]],
    'under-wings':[['radiator-left','Left radiator',box(-1.7,-.9,levels[levels.length-1][1]-.42,levels[levels.length-1][1]-.12,.1*c,.75*c)],['radiator-right','Right radiator',box(.9,1.7,levels[levels.length-1][1]-.42,levels[levels.length-1][1]-.12,.1*c,.75*c)]],
    'belly-aft':[['radiator','Radiator',box(-.32,.32,-bh-.4,-bh+.05,eye[2]+.2,eye[2]+1.6)]]};
  for(const k of rad)for(const [id,name,bx] of RAD[k]||[])add({id,name,kind:'radiator',engine:1,box:bx,strength:St('radiator'),pass:0,links:[]});
  /* the fuel, where the type carried it */
  const eEnd=e1[2]+(engines[0].len||1.2),TANK={
    'ahead-of-pilot':[['tank','Fuel tank',box(-bw*.8,bw*.8,-bh*.75,bh*.7,Math.min(Math.max(eEnd+.05,eye[2]-1.2),eye[2]-.9),eye[2]-.4)]],
    'behind-pilot':[['tank','Fuel tank',box(-bw*.8,bw*.8,-bh*.75,bh*.6,eye[2]+.36,eye[2]+.95)]],
    'under-pilot':[['tank','Fuel tank',box(-bw*.8,bw*.8,-bh,eye[1]-.96,eye[2]-.45,eye[2]+.45)]],
    'under-and-behind-pilot':[['tank','Fuel tank',box(-bw*.8,bw*.8,-bh,eye[1]-.96,eye[2]-.4,eye[2]+.36)],['tank-rear','Fuel tank, rear',box(-bw*.8,bw*.8,-bh,bh*.5,eye[2]+.36,eye[2]+.95)]],
    'belly':[['tank','Fuel tank',box(-bw*.8,bw*.8,-bh,-bh*.3,eEnd+.05,eye[2]+.3)]],
    'upper-centre':[['tank-upper','Upper tank',box(-.4,.4,yU-.14,yU+.14,zU,zU+.5*c)]],
    'wings':[['tank-left','Left wing tank',box(-hs*.45,-bw-.25,levels[levels.length-1][1]-.14,levels[levels.length-1][1]+.14,-.2*c,.4*c)],['tank-right','Right wing tank',box(bw+.25,hs*.45,levels[levels.length-1][1]-.14,levels[levels.length-1][1]+.14,-.2*c,.4*c)]]};
  for(const k of S.tanks||['ahead-of-pilot'])for(const [id,name,bx] of TANK[k]||[])if(!parts.some(p=>p.id===id))add({id,name,kind:'tank',box:bx,strength:St('tank'),pass:0,links:[]});
  /* the fixed guns: on the nose ahead of the pilot, or out in the wings */
  {const gx=S.guns||[],lowY=levels[levels.length-1][1];
    if(gx.some(x=>Math.abs(x)<.6))add({id:'guns',name:'Guns',kind:'gun',side:'',box:box(-.3,.3,bh*.5,bh+.22,Math.max(e1[2],eye[2]-1.5),eye[2]-.42),strength:0});
    for(const [side,sg] of [['left',-1],['right',1]]){const xs=gx.filter(x=>x*sg>=.6).map(Math.abs);if(xs.length)add({id:'guns-'+side,name:cap(side+' wing guns'),kind:'gun',side,box:box(sg*(Math.min(...xs)-.2),sg*(Math.max(...xs)+.2),lowY-.15,lowY+.15,-.5*c,.3*c),strength:0});}}
  /* the wheels */
  {const g=S.gear>0?S.gear:1.5,tr=S.track>0?S.track:Math.max(1.4,Math.min(2.4,.2*b));
    for(const [side,sg] of [['left',-1],['right',1]])add({id:'wheel-'+side,name:cap(side+' wheel'),kind:'gear',side,box:box(sg*(tr/2-.2),sg*(tr/2+.2),-g,-g+.75,-.55,.2),strength:St('wheel'),pass:0,links:[{system:'gear',share:.5,gone:.5}]});}
  return {format:FORMAT,name:S.name||'',hp:T,grace:S.grace===undefined?.5:S.grace,limits:S.limits?{g:S.limits.g||0,vne:S.limits.vne||0}:undefined,parts};}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);

/* ---------- one plane's damage ---------- */
function create(table,o){o=o||{};const T=table&&table.parts&&table.parts[0]&&table.parts[0].min?table:read(table),R=rules(o.rules,rules(T.rules)),rng=o.rng||Math.random;
  const lim=o.limits||{},G=lim.g>0?lim.g:T.limits.g||0,VNE=lim.vne>0?lim.vne:T.limits.vne||0,between=a=>a[0]+(a[1]-a[0])*rng();
  const parts=T.parts.map(p=>Object.assign({},p,{damage:0,share:0,gone:false,said:false})),by=new Map(parts.map(p=>[p.id,p]));
  const sys={};for(const s of SYSTEMS)sys[s]=0;
  const nEng=Math.max(1,...parts.filter(p=>p.kind==='engine').map(p=>p.engine)),engines=[];for(let i=1;i<=nEng;i++){const ep=parts.find(p=>p.kind==='engine'&&p.engine===i);engines.push({damage:0,running:true,output:1,side:ep?ep.side:'',seize:0,why:''});}
  const tanks=parts.filter(p=>p.kind==='tank').map(p=>({part:p,fuel:1,leak:0})),seats=parts.filter(p=>p.kind==='crew'&&p.crew==='gunner').sort((a,b)=>a.seat-b.seat);
  const total=parts.reduce((s,p)=>s+p.strength,0)||1;
  const D={table:T,rules:R,parts,sys,engines,fuel:1,leak:false,fire:null,pilot:{wound:'',t:0},crew:seats.map(p=>({id:p.id,name:p.name,wound:'',t:0,out:false})),gunsOut:0,gunsHit:[],lost:'',disabled:false,hurt:false,share:0,
    flight:{liftL:1,liftR:1,ailL:1,ailR:1,elev:1,rud:1,fin:1,power:1,drag:0,yaw:0,gear:1,stick:1,reach:1,shake:0},limits:{g:G,vne:VNE},cut:{},flutter:0,creakT:0,part:id=>by.get(id)||null};
  const ev=(list,kind,part,text)=>{list.push({kind,part:part?part.id:'',text});};
  /* the hit test's box: a structural part grown by the table's grace */
  const reach=Math.max(...parts.map(p=>Math.hypot(Math.max(Math.abs(p.min[0]),Math.abs(p.max[0])),Math.max(Math.abs(p.min[1]),Math.abs(p.max[1])),Math.max(Math.abs(p.min[2]),Math.abs(p.max[2])))))+T.grace;D.reach=reach;
  function cross(p,a,b){const g=p.grace?T.grace:0;let t0=0,t1=1;for(let i=0;i<3;i++){const d=b[i]-a[i],lo=p.min[i]-g,hi=p.max[i]+g;
      if(Math.abs(d)<1e-9){if(a[i]<lo||a[i]>hi)return -1;}else{let u=(lo-a[i])/d,v=(hi-a[i])/d;if(u>v){const w=u;u=v;v=w;}if(u>t0)t0=u;if(v<t1)t1=v;if(t0>t1)return -1;}}return t0;}
  /* a system's loss raised by a link, and the flight's figures made again from all of them */
  function refresh(){const F=D.flight,L=R.lift,c=n=>Math.max(0,Math.min(1,n));
    F.liftL=1-c(sys['wing-left-inner'])*L.inner-c(sys['wing-left-outer'])*L.outer;F.liftR=1-c(sys['wing-right-inner'])*L.inner-c(sys['wing-right-outer'])*L.outer;
    F.ailL=c(1-sys['aileron-left']-(D.cut.ailL||0))*(1-D.flutter);F.ailR=c(1-sys['aileron-right']-(D.cut.ailR||0))*(1-D.flutter);
    F.elev=c(((1-c(sys['elevator-left']))*(1-.5*c(sys['tailplane-left']))+(1-c(sys['elevator-right']))*(1-.5*c(sys['tailplane-right'])))/2-(D.cut.elev||0));
    F.rud=c(1-sys.rudder-(D.cut.rud||0));F.fin=c(1-sys.fin);F.gear=c(1-sys.gear);
    let pw=0,yaw=0;engines.forEach((E,i)=>{E.damage=c(sys['engine-'+(i+1)]);const prop=parts.find(p=>p.kind==='propeller'&&p.engine===i+1);
      E.output=E.running&&!(prop&&prop.gone)&&D.fuel>0?(E.damage<=R.engine.free?1:Math.max(0,1-(E.damage-R.engine.free)/(1-R.engine.free))):0;if(E.damage>=1)E.output=0;
      pw+=E.output;yaw+=E.side==='left'?-E.output:E.side==='right'?E.output:0;});
    F.power=pw/engines.length;F.yaw=yaw/engines.length;   /* (more pull on the right swings the nose left: positive, as the rudder's yaw) */
    let wd=0,wn=0,off=0;for(const p of parts)if(p.kind==='wing'){wn++;wd+=p.share;if(p.gone)off++;}F.drag=wn?.35*wd/wn+.12*off:0;
    const w=D.pilot.wound;F.stick=w==='serious'?R.wounds.seriousStick:D.pilot.t>0?R.wounds.lightStick:1;F.reach=w==='serious'?R.wounds.seriousReach:1;
    let sum=0;for(const p of parts)sum+=Math.min(p.strength,p.damage);D.taken=Math.min(1,sum/total);D.share=D.lost?1:D.taken;
    D.disabled=engines.every(E=>E.output<=0);D.hurt=!!D.lost||D.disabled||D.share>=R.hurt.share||F.power<R.hurt.power||!!D.fire||w==='serious'||F.liftL<.8||F.liftR<.8||F.elev<.55;}
  function lose(why,list,part){if(D.lost)return;D.lost=why;ev(list,'lost',part,why==='pilot'?'Pilot killed':why==='wing'?'A wing has gone':why==='tail'?'The tail has gone':why==='fire'?'Burning':'The fuselage has broken');}
  function destroy(p,list,quiet){if(p.gone)return;p.gone=true;p.damage=Math.max(p.damage,p.strength);p.share=1;
    for(const l of p.links)sys[l.system]=Math.min(1,sys[l.system]+Math.max(0,l.gone-l.share*(p.linked||0)));p.linked=1;   /* (a part taken off with another, never hit itself, has no linked share yet) */
    if(!quiet)ev(list,'gone',p,p.kind==='tank'?'Fuel leak':p.kind==='radiator'?'Radiator holed':p.kind==='engine'?p.name+' dead':p.kind==='propeller'?p.name+' gone':p.kind==='gear'?p.name+' shot away':p.name+' gone');
    if(p.kind==='tank'){const t=tanks.find(t=>t.part===p);if(t&&!t.leak){t.leak=1/between(R.leak.empty);D.leak=true;}}
    if(p.kind==='radiator'){const E=engines[p.engine-1];if(E&&!E.seize)E.seize=between(R.radiator.seize);}
    for(const id of p.falls){const q=by.get(id);if(q&&!q.gone)destroy(q,list,true);}
    if(p.vital)lose(p.vital,list,p);}
  /* damage on one part: its share of its strength passed to its links; at its strength it is destroyed */
  function harm(p,n,list,o){if(p.gone||!(n>0))return;o=o||{};
    if(p.kind==='crew'){wound(p,list);return;}
    if(p.kind==='gun'){if(rng()<R.guns.out){D.gunsOut++;D.gunsHit.push(p.side);ev(list,'gun',p,'A gun is out');}return;}
    const before=p.strength>0?Math.min(1,p.damage/p.strength):0;p.damage+=n;const now=p.strength>0?Math.min(1,p.damage/p.strength):0;p.share=now;p.linked=p.linked||0;
    for(const l of p.links){sys[l.system]=Math.min(1,sys[l.system]+l.share*(now-before));}p.linked=now;
    if(p.kind==='engine'||p.kind==='tank'){const k=(D.leak?R.fire.leaking:p.kind==='engine'?R.fire.engine:R.fire.tank)*(o.incendiary?R.fire.incendiary:1);
      if(!D.fire&&D.fuel>0&&rng()<k){D.fire={where:p.id,t:0,out:0,engine:p.kind==='engine'?p.engine:1};ev(list,'fire',p,p.kind==='engine'?p.name+' on fire':'Fuel on fire');}}
    if(p.kind==='engine'){const E=engines[p.engine-1],was=E.output;refresh();if(E.output<=0&&was>0)ev(list,'engine',p,p.name+' dead');else if(E.output<.5&&was>=.5)ev(list,'engine',p,p.name+' failing');else if(E.output<1&&was>=1)ev(list,'engine',p,p.name+' hit');}
    /* a cable cut: an aileron or the elevator to half, or the rudder gone */
    if(p.kind==='fuselage'&&R.leak.fuselage>0&&D.fuel>0&&rng()<R.leak.fuselage){const t=tanks.find(t=>!t.leak);if(t){t.leak=1/between(R.leak.empty);D.leak=true;ev(list,'leak',p,'Fuel leak');}else if(!tanks.length&&!D.line){D.line=1/between(R.leak.empty);D.leak=true;ev(list,'leak',p,'Fuel leak');}}
    if(['wing','tail','fin','fuselage'].includes(p.kind)&&rng()<R.controls.cut){const C=D.cut,k=p.kind==='wing'?(p.side==='left'?'ailL':p.side==='right'?'ailR':''):p.kind==='tail'?'elev':p.kind==='fin'?'rud':rng()<.5?'elev':'rud';
      if(k&&!C[k]){C[k]=k==='rud'?R.controls.rudder:k==='elev'?R.controls.elevator:R.controls.aileron;ev(list,'control',p,k==='ailL'?'Left aileron hit':k==='ailR'?'Right aileron hit':k==='elev'?'Elevator hit':'Rudder shot away');}}
    if(p.strength>0&&p.damage>=p.strength)destroy(p,list);
    else if(!p.said&&now>=1/3&&p.strength>0&&p.kind!=='engine'){p.said=true;ev(list,'hit',p,p.name+' hit');}}
  function wound(p,list){const W=R.wounds,who=p.crew==='pilot'?D.pilot:D.crew[seats.indexOf(p)];if(!who||who.wound==='dead')return;const r=rng(),me=p.crew==='pilot';
    if(r<W.dead||(who.wound==='serious'&&r<W.dead+W.serious)){who.wound='dead';who.out=true;if(me)lose('pilot',list,p);else ev(list,'dead',p,p.name+' killed');}
    else if(r<W.dead+W.serious){who.wound='serious';who.out=true;ev(list,'wound',p,me?'Pilot badly wounded':p.name+' badly wounded');}
    else{if(who.wound!=='serious')who.wound='light';who.t=W.lightSecs;ev(list,'wound',p,me?'Pilot wounded':p.name+' wounded');}}
  D.shot=(a,b,n,o)=>{if(D.lost)return null;const hits=[];for(const p of parts){if(p.gone)continue;const t=cross(p,a,b);if(t>=0)hits.push([t,p]);}if(!hits.length)return null;hits.sort((x,y)=>x[0]-y[0]);
    const heavy=n>=R.pass.heavy;for(const [,p] of hits){const through=p.kind==='crew'?R.wounds.spared:heavy?0:p.pass;if(through>0&&rng()<through)continue;
      const list=[];harm(p,n,list,o);refresh();return {part:p,events:list};}return null;};
  D.hit=(id,n,o)=>{const p=by.get(id),list=[];if(p&&!D.lost){harm(p,n,list,o);refresh();}return list;};
  D.spread=(n,o)=>{const live=parts.filter(p=>!p.gone&&p.strength>0),list=[];if(!live.length||D.lost)return list;
    const vol=p=>Math.max(.05,(p.max[0]-p.min[0])*(p.max[2]-p.min[2])+(p.max[1]-p.min[1])*(p.max[2]-p.min[2])),tot=live.reduce((s,p)=>s+vol(p),0);let r=rng()*tot,pick=live[live.length-1];
    for(const p of live){r-=vol(p);if(r<=0){pick=p;break;}}harm(pick,n,list,o);refresh();return list;};
  /* a burst: its side of the plane by the largest part of its offset; each part open to that side takes it, falling with the square of the distance */
  D.burst=(at,n,radius)=>{const list=[];if(D.lost)return list;const ax=[Math.abs(at[0]),Math.abs(at[1]),Math.abs(at[2])],i=ax.indexOf(Math.max(...ax)),side=i===0?(at[0]<0?'left':'right'):i===1?(at[1]>0?'top':'bottom'):(at[2]<0?'front':'rear'),r=radius>0?radius:8;
    for(const p of parts.slice()){if(p.gone||p.strength<=0&&p.kind!=='crew')continue;if(p.open?!p.open.includes(side):((side==='left'&&p.side==='right')||(side==='right'&&p.side==='left')))continue;
      const d=Math.hypot(...[0,1,2].map(k=>Math.max(p.min[k]-at[k],0,at[k]-p.max[k]))),k=1/(1+(d/r*3)*(d/r*3));if(d>r)continue;
      if(p.kind==='crew'||p.kind==='gun'){if(rng()<.15*k)harm(p,1,list);}else harm(p,n*k,list);if(D.lost)break;}
    refresh();return list;};
  /* each step: fire, leaks, coolant, wounds wearing off, overload */
  D.step=(dt,f)=>{const list=[];if(D.lost||!(dt>0))return list;f=f||{};const thr=f.throttle===undefined?1:f.throttle;
    if(D.pilot.t>0)D.pilot.t-=dt;for(const c of D.crew)if(c.t>0){c.t-=dt;c.out=c.wound==='serious'||c.wound==='dead'||c.t>0;}
    /* the fuel */
    if(!tanks.length&&D.line&&D.fuel>0&&!D.keepFuel){const was=D.fuel;D.fuel=Math.max(0,D.fuel-D.line*dt);if(D.fuel<=0&&was>0){D.leak=false;ev(list,'dry',null,'Out of fuel');}}   /* a fuel line holed, on a plane whose table has no tank */
    if(tanks.length){let sum=0,any=false;for(const t of tanks){if(t.leak&&t.fuel>0&&!D.keepFuel){t.fuel=Math.max(0,t.fuel-t.leak*dt);any=true;}sum+=t.fuel;}const was=D.fuel;D.fuel=sum/tanks.length;D.leak=any;if(D.fuel<=0&&was>0)ev(list,'dry',null,'Out of fuel');}
    /* a holed radiator: the engine cooks unless eased */
    engines.forEach((E,i)=>{if(E.seize>0&&E.running&&thr>R.radiator.ease){E.seize-=dt*Math.min(1,thr);if(E.seize<=0){E.running=false;E.why='seized';ev(list,'engine',by.get('engine-'+(i+1)),(engines.length>1?'Engine '+(i+1):'Engine')+' seized');}}});
    /* fire */
    if(D.fire){const Fi=D.fire,Rf=R.fire,E=engines[Fi.engine-1],ep=by.get('engine-'+Fi.engine);Fi.t+=dt;
      if(ep&&!ep.gone)harm(ep,ep.strength*.1*dt/Rf.burn,list);
      if(!D.lost&&Fi.t>=Rf.lost)lose('fire',list,ep);   /* (before the fuselage burns through, so the cause is told as fire) */
      if(Fi.t>Rf.spread){const rf=by.get('rear-fuselage')||parts.find(p=>p.kind==='fuselage');if(rf&&!rf.gone&&!D.lost)harm(rf,rf.strength*dt/(Rf.lost-Rf.spread),list);Fi.burnT=(Fi.burnT||0)+dt;if(Fi.burnT>4){Fi.burnT=0;const pl=by.get('pilot');if(pl&&rng()<.5)wound(pl,list);}}
      if(!D.lost){let out=D.fuel<=0;if(thr<.05&&f.speed>Rf.dive*(f.stall||0)&&f.stall>0){Fi.out+=dt;if(Fi.out>=Rf.every){Fi.out=0;if(rng()<Rf.out)out=true;}}else Fi.out=0;
        if(out){D.fire=null;if(E){E.running=false;E.why='fire';}ev(list,'fireout',ep,'Fire out');}}}
    /* overload: the wings and the tailplane against the g limit, and the speed not to be dived past */
    if(G>0&&!f.onGround){const O=R.overload,g=Math.abs(f.g||0),cs=parts.find(p=>p.centre),cd=cs?cs.share:0;let worst=null,wl=1e9,creak=false;
      for(const p of parts){if(p.gone||(p.kind!=='wing'&&p.kind!=='tail')||p.centre)continue;const l=Math.max(O.floor,G*O.ultimate*p.limit*(p.kind==='tail'?O.tail:1)*(1-O.wing*p.share)*(p.kind==='wing'?1-O.centre*cd:1));
        if(p.kind==='wing'&&l<wl){wl=l;worst=p;}if(g>l*O.creak)creak=true;
        if(g>l&&rng()<O.chance*(g/l-1)*(g/l-1)*dt){ev(list,'break',p,p.name+' failing');harm(p,Math.max(1e-3,p.strength)*between(O.loss),list);if(D.lost)break;}}
      const over=VNE>0&&f.speed>VNE?f.speed/VNE-1:0;D.flutter=Math.min(1,over*4);
      if(over>0&&worst&&!D.lost){creak=true;if(rng()<O.chance*over*over*dt){ev(list,'flutter',worst,worst.name+' failing');harm(worst,Math.max(1e-3,worst.strength)*between(O.loss),list);}}
      D.creakT-=dt;D.flight.shake=creak?1:0;if(creak&&D.creakT<=0&&!D.lost){D.creakT=4;ev(list,'creak',worst,over>0?'Too fast: the wings shake':'The wings creak');}}
    else D.flight.shake=0;
    refresh();return list;};
  D.report=()=>{const out=[];for(const p of parts){if(p.kind==='crew'||p.kind==='gun')continue;if(p.share>0||p.gone)out.push({id:p.id,name:p.name,kind:p.kind,share:p.share,gone:p.gone,note:p.gone?(p.kind==='tank'?'leaking':p.kind==='radiator'?'holed':'gone'):Math.round(p.share*100)+'%'});}
    out.sort((a,b)=>(b.gone-a.gone)||b.share-a.share);
    if(D.pilot.wound)out.unshift({id:'pilot',name:'Pilot',kind:'crew',share:D.pilot.wound==='light'?.3:1,gone:D.pilot.wound==='dead',note:D.pilot.wound==='light'?'wounded':D.pilot.wound==='serious'?'badly wounded':'killed'});
    for(const c of D.crew)if(c.wound)out.push({id:c.id,name:c.name,kind:'crew',share:c.wound==='light'?.3:1,gone:c.wound==='dead',note:c.wound==='light'?'wounded':c.wound==='serious'?'badly wounded':'killed'});
    for(const k of [['ailL','Left aileron'],['ailR','Right aileron'],['elev','Elevator'],['rud','Rudder']])if(D.cut[k[0]])out.push({id:'cable-'+k[0],name:k[1]+' cable',kind:'control',share:D.cut[k[0]],gone:D.cut[k[0]]>=1,note:D.cut[k[0]]>=1?'cut':'half cut'});
    if(D.gunsOut)out.push({id:'guns',name:'Guns',kind:'gun',share:1,gone:false,note:D.gunsOut+' out'});
    if(D.fire)out.unshift({id:'fire',name:'Fire',kind:'fire',share:1,gone:false,note:'burning'});
    if(D.fuel<.995)out.push({id:'fuel',name:'Fuel',kind:'fuel',share:1-D.fuel,gone:D.fuel<=0,note:Math.round(D.fuel*100)+'% left'});
    return out;};
  D.summary=()=>{const r=D.report();if(!r.length)return 'Sound';return r.slice(0,4).map(x=>x.name+' '+x.note).join(', ')+(r.length>4?', and more':'');};
  refresh();return D;}

const api={FORMAT,SYSTEMS:SYSTEMS.slice(),KINDS:KINDS.slice(),get RULES(){return copy(RULES);},STRENGTH:copy(STRENGTH),rules,read,validate,build,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyDamage=api;
})(typeof window!=='undefined'?window:globalThis);
