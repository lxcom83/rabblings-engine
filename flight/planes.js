/* Rabblings Engine, shared by the flight games: our own table of aircraft. Our own code; no game's files or data.
   Every figure here is a PUBLISHED historical one (makers' and test establishments' figures as given in the usual
   reference books), rounded, not taken from any game. Where the books differ (they do, by mark and engine and load),
   one common figure is used and the mark is named. The spec part is what flight/plane.js (RabFlyPlane.plane) flies by.

     RabFlyPlanes.list                 the aircraft, each {id, name, short, side, era ('ww1' | 'ww2'), model, figures, guns, hp, spec,
                                       fixedGear (wheels that stay down), noFlaps, eye (the pilot's eye from the model's middle:
                                       metres right, up and back); a two-seater's gunner; a heavy bomber's heavy, runway (it
                                       needs one), engines, radius (how near a round must pass to hit, m) and gunners (its
                                       turrets with men of their own, for flight/fight.js)}
     RabFlyPlanes.get(id)              one of them, or null
     RabFlyPlanes.spec(id)             the spec for RabFlyPlane.plane (a fresh copy)
     RabFlyPlanes.ERAS                 the eras, each {id, name, about};  ofEra(era) its planes;  eraOf(id);  foes(id) the other side's planes of its years
     RabFlyPlanes.cast(mission, era, pick)   a copy of a mission with every plane's type settled for one flight (see below)
     RabFlyPlanes.fits(plane, mission) may the player choose this plane for this mission (a heavy bomber only where the
                                       other side has no planes up); cast leaves a pick that does not fit aside
   figures: the published numbers, kept as they are given (span m, wing m2, weights kg, power hp, speeds km/h at a height
   in m, climb m/s, ceiling m, guns), for the hangar and for anyone checking. spec: the same in the units plane.js reads
   (mph, feet a minute, lb, sq ft, ft). */
(function(root){
'use strict';
const KMH=1/1.609344,MS_FPM=196.85,KG=2.20462,M2=10.7639,M=3.28084;
/* the spec plane.js wants, from the published figures */
function specOf(f,feel){return Object.assign({
  top:Math.round(f.seaLevelSpeed*KMH),               /* mph at sea level: what plane.js fits its drag to */
  cruise:Math.round(f.seaLevelSpeed*KMH*.8),          /* plane.js trims the wing for its cruise near the ground: four fifths of the top there (the published cruise is high up) */
  climb:Math.round(f.climb*MS_FPM),                  /* feet a minute at sea level */
  weight:Math.round(f.loaded*KG),wingArea:+(f.wingArea*M2).toFixed(1),span:+(f.span*M).toFixed(1),power:f.power,
  ceiling:Math.round(f.ceiling*M),stall:Math.round(f.stall*KMH)},feel);}
/* the guns, as flight/fight.js reads them: groups of like guns, each {n how many, rpm rounds a minute each, speed m/s at
   the muzzle, damage a round (a rifle-calibre round is 1), x: where they sit, metres right of the middle (one for each gun,
   or fewer and they share), name}. Rates and muzzle speeds are the published ones, rounded; a gun firing through the
   propeller's arc is given its slowed, synchronised rate. hp: how much the plane takes, in the same measure. */
const VICKERS={n:2,rpm:500,speed:745,damage:1,x:[-.14,.14],name:'Vickers'},SPANDAU={n:2,rpm:500,speed:890,damage:1,x:[-.13,.13],name:'Spandau'};
const list=[
  /* ---------- 1917-18 ---------- */
  {id:'sopwith-camel',name:'Sopwith Camel F.1',short:'Camel',side:'blue',era:'ww1',model:'sopwith-camel-f1',eye:[0,.72,.5],fixedGear:true,noFlaps:true,hp:20,
    /* the F.1 with the 130 hp Clerget 9B rotary, 1917 */
    figures:{span:8.53,length:5.72,wingArea:21.46,empty:422,loaded:659,power:130,engine:'Clerget 9B, nine-cylinder rotary',
      top:185,topAt:1980,seaLevelSpeed:185,cruise:160,climb:5.5,ceiling:5800,stall:77,range:485,
      guns:'2 x 0.303 in Vickers machine guns, firing through the propeller'},
    guns:[VICKERS],
    /* short, tail-light and all its weight in the first two metres: twitchy, and the big rotary swings it hard to the right */
    feel:{roll:1.15,pitch:1.35,yaw:1.3,dihedral:1,gear:1.45,groundAngle:12,torque:1.6,gyro:.2,stallAngle:14}},
  {id:'spad-xiii',name:'SPAD S.XIII C.1',short:'SPAD XIII',side:'blue',era:'ww1',model:'spad-s13',eye:[0,.76,.5],fixedGear:true,noFlaps:true,hp:26,
    /* the S.XIII with the geared 220 hp Hispano-Suiza 8Be, 1918 */
    figures:{span:8.25,length:6.25,wingArea:21.11,empty:601,loaded:856,power:220,engine:'Hispano-Suiza 8Be, geared V-8',
      top:218,topAt:2000,seaLevelSpeed:218,cruise:185,climb:7.1,ceiling:6650,stall:90,range:275,
      guns:'2 x 0.303 in Vickers machine guns, firing through the propeller'},
    guns:[VICKERS],
    /* thin wings on a strong frame: fast, steady and happy in a dive, slow to answer and wide in a turn */
    feel:{roll:.8,pitch:.72,yaw:.85,dihedral:2,gear:1.4,groundAngle:11,torque:.3,gLimit:8,stallAngle:13}},
  {id:'fokker-dr1',name:'Fokker Dr.I',short:'Fokker Dr.I',side:'red',era:'ww1',model:'fokker-dr1',eye:[0,.66,.5],fixedGear:true,noFlaps:true,hp:18,
    /* the triplane with the 110 hp Oberursel Ur.II rotary, 1917 */
    figures:{span:7.19,length:5.77,wingArea:18.66,empty:406,loaded:586,power:110,engine:'Oberursel Ur.II, nine-cylinder rotary',
      top:185,topAt:0,seaLevelSpeed:185,cruise:150,climb:5.7,ceiling:6100,stall:72,range:300,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* three short wings and a rudder with no fin: it climbs steeply and turns on the spot, mostly with the feet */
    feel:{roll:.85,pitch:1.3,yaw:2,dihedral:0,gear:1.5,groundAngle:13,torque:1.2,gyro:.1,stallAngle:16}},
  {id:'fokker-d7',name:'Fokker D.VII F',short:'Fokker D.VII',side:'red',era:'ww1',model:'fokker-d7',eye:[0,.71,.5],fixedGear:true,noFlaps:true,hp:24,
    /* the D.VII F with the BMW IIIa, 1918: an engine made for height, 185 hp by its rating and about 230 with the throttle
       wide open near the ground, which is the power its published climb was flown at */
    figures:{span:8.9,length:6.95,wingArea:20.5,empty:670,loaded:906,power:230,engine:'BMW IIIa, six in line, high compression (rated 185 hp)',
      top:200,topAt:1000,seaLevelSpeed:200,cruise:170,climb:9.5,ceiling:7000,stall:80,range:270,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* thick wings that go on lifting: easy and forgiving, and it keeps climbing where the others hang */
    feel:{roll:.95,pitch:1.05,yaw:1,dihedral:3,gear:1.5,groundAngle:12,torque:.35,stallAngle:18}},
  /* ---------- 1917-18: the next six (the climbs are the published times to height, as a rate near the ground; a
     published stalling speed is rarely given for these, so the stall is the usual landing figure for the wing's loading) ---------- */
  {id:'se5a',name:'Royal Aircraft Factory S.E.5a',short:'S.E.5a',side:'blue',era:'ww1',model:'raf-se5a',eye:[0,.76,.55],fixedGear:true,noFlaps:true,hp:26,
    /* the S.E.5a with the 200 hp Wolseley W.4a Viper (the geared Hispano 8b was the other engine, and the less reliable), 1918 */
    figures:{span:8.11,length:6.38,wingArea:22.67,empty:639,loaded:880,power:200,engine:'Wolseley W.4a Viper, V-8 (a Hispano-Suiza 8 made under licence)',
      top:222,topAt:0,seaLevelSpeed:222,cruise:185,climb:4.6,ceiling:5200,stall:85,range:480,
      guns:'1 x 0.303 in Vickers firing through the propeller, 1 x 0.303 in Lewis on a Foster mount over the top wing'},
    guns:[{n:1,rpm:500,speed:745,damage:1,x:[-.16],name:'Vickers'},{n:1,rpm:550,speed:745,damage:1,x:[0],name:'Lewis'}],
    /* square, stable and fast: a steady gun platform, easy to fly, not a dancer */
    feel:{roll:.85,pitch:.9,yaw:.9,dihedral:5,gear:1.45,groundAngle:11,torque:.3,gLimit:7,stallAngle:14}},
  {id:'bristol-f2b',name:'Bristol F.2b Fighter',short:'Bristol F.2b',side:'blue',era:'ww1',model:'bristol-f2b',eye:[0,.84,.2],fixedGear:true,noFlaps:true,hp:32,
    gunner:{n:1,rpm:550,speed:745,damage:1,range:400,name:'Lewis',at:[0,.55,1.25]},
    /* the F.2b with the 275 hp Rolls-Royce Falcon III, 1918 (Aircraft Profile 21's figures) */
    figures:{span:11.96,length:7.87,wingArea:37.6,empty:973,loaded:1471,power:275,engine:'Rolls-Royce Falcon III, V-12',
      top:198,topAt:1500,seaLevelSpeed:198,cruise:170,climb:4.52,ceiling:5500,stall:80,range:594,
      guns:'1 x 0.303 in Vickers firing through the propeller, 1 x 0.303 in Lewis on a Scarff ring in the gunner\'s cockpit'},
    guns:[{n:1,rpm:500,speed:745,damage:1,x:[0],name:'Vickers'}],
    /* a two-seater flown like a single-seater: big, strong and quick on the controls for its size, the gunner behind to cover it */
    feel:{roll:.95,pitch:1,yaw:.95,dihedral:3,gear:1.5,groundAngle:11,torque:.35,gLimit:7,stallAngle:15}},
  {id:'re8',name:'Royal Aircraft Factory R.E.8',short:'R.E.8',side:'blue',era:'ww1',model:'raf-re8',eye:[0,.8,-.3],fixedGear:true,noFlaps:true,hp:30,
    gunner:{n:1,rpm:550,speed:745,damage:1,range:400,name:'Lewis',at:[0,.6,1.0]},
    /* the R.E.8 with the 150 hp RAF 4a, 1917-18. Climb: 2,000 m in 21 minutes, a little over 2 m/s near the ground */
    figures:{span:12.98,length:8.5,wingArea:35.07,empty:818,loaded:1215,power:150,engine:'Royal Aircraft Factory 4a, air-cooled V-12',
      top:166,topAt:0,seaLevelSpeed:166,cruise:140,climb:2.1,ceiling:4100,stall:76,range:400,
      guns:'1 x 0.303 in Vickers firing through the propeller, 1 x 0.303 in Lewis on a Scarff ring in the observer\'s cockpit'},
    guns:[{n:1,rpm:500,speed:745,damage:1,x:[-.2],name:'Vickers'}],
    /* the artillery's eyes: steady and slow, stable to the point of stubborn, hard to throw about */
    feel:{roll:.55,pitch:.6,yaw:.7,dihedral:4,gear:1.5,groundAngle:11,torque:.3,gLimit:4,stallAngle:14}},
  {id:'albatros-d5',name:'Albatros D.Va',short:'Albatros D.Va',side:'red',era:'ww1',model:'albatros-d5a',eye:[0,.72,.45],fixedGear:true,noFlaps:true,hp:22,
    /* the D.Va with the 180 hp Mercedes D.IIIa, 1917-18 */
    figures:{span:9.05,length:7.33,wingArea:21.2,empty:687,loaded:937,power:180,engine:'Mercedes D.IIIa, six in line',
      top:186,topAt:1000,seaLevelSpeed:186,cruise:160,climb:4.17,ceiling:5700,stall:88,range:350,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* sleek but heavy on the ailerons, a slow roller. Its narrow one-spar lower wing had a name for twisting and failing in
       a long hard dive; that is told here, not flown (the plane does not break) */
    feel:{roll:.72,pitch:1,yaw:.95,dihedral:2,gear:1.45,groundAngle:12,torque:.35,gLimit:5.5,stallAngle:14}},
  {id:'albatros-d3',name:'Albatros D.III',short:'Albatros D.III',side:'red',era:'ww1',model:'albatros-d3',eye:[0,.72,.45],fixedGear:true,noFlaps:true,hp:21,
    /* the D.III with the 170 hp Mercedes D.IIIa, 1917 */
    figures:{span:9.04,length:7.33,wingArea:20.5,empty:661,loaded:886,power:170,engine:'Mercedes D.IIIa, six in line',
      top:175,topAt:1000,seaLevelSpeed:175,cruise:150,climb:4.2,ceiling:5500,stall:85,range:350,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* the Albatros of Bloody April: quick to climb, a fair turner, slow to roll; the same lower wing as the D.V */
    feel:{roll:.8,pitch:1.05,yaw:1,dihedral:2,gear:1.45,groundAngle:12,torque:.35,gLimit:5.5,stallAngle:14}},
  {id:'dfw-c5',name:'DFW C.V',short:'DFW C.V',side:'red',era:'ww1',model:'dfw-c5',eye:[0,.8,-.1],fixedGear:true,noFlaps:true,hp:34,
    gunner:{n:1,rpm:650,speed:850,damage:1,range:400,name:'Parabellum',at:[0,.6,1.05]},
    /* the C.V with the 200 hp Benz Bz.IV, 1917-18. Climb: 1,000 m in 4 minutes. Wing area: the usual 37.8 m2 */
    figures:{span:13.27,length:7.875,wingArea:37.8,empty:970,loaded:1430,power:200,engine:'Benz Bz.IV, six in line',
      top:155,topAt:0,seaLevelSpeed:155,cruise:130,climb:4.17,ceiling:5000,stall:80,range:500,
      guns:'1 x 7.92 mm LMG 08/15 Spandau firing through the propeller, 1 x 7.92 mm Parabellum MG 14 on a ring in the observer\'s cockpit'},
    guns:[{n:1,rpm:500,speed:890,damage:1,x:[.2],name:'Spandau'}],
    /* a good, steady workhorse that climbed well for a two-seater: stable, slow to turn and roll */
    feel:{roll:.6,pitch:.65,yaw:.75,dihedral:3,gear:1.5,groundAngle:11,torque:.35,gLimit:4,stallAngle:15}},
  /* ---------- 1943-44 ---------- */
  {id:'spitfire-ix',name:'Supermarine Spitfire IX',short:'Spitfire IX',side:'blue',era:'ww2',model:'supermarine-spitfire-ix',hp:170,
    /* the LF IX with the Merlin 66, 1944 */
    figures:{span:11.23,length:9.47,wingArea:22.48,empty:2545,loaded:3400,power:1720,engine:'Rolls-Royce Merlin 66, V-12, two-stage supercharger',
      top:650,topAt:6400,seaLevelSpeed:541,cruise:520,climb:23.9,ceiling:12900,stall:140,range:700,
      guns:'2 x 20 mm Hispano cannon, 4 x 0.303 in Browning machine guns'},
    guns:[{n:2,rpm:600,speed:880,damage:6,x:[-1.95,1.95],name:'Hispano'},{n:4,rpm:1150,speed:745,damage:1,x:[-2.6,-2.3,2.3,2.6],name:'Browning'}],
    feel:{roll:1.05,pitch:1.15,yaw:1,dihedral:6,gear:1.55,groundAngle:12,torque:.6}},
  {id:'p51d',name:'North American P-51D Mustang',short:'P-51D',side:'blue',era:'ww2',model:'north-american-p51d',eye:[0,.9,.3],hp:180,
    /* the P-51D with the Packard V-1650-7 at war emergency power, 1944 */
    figures:{span:11.28,length:9.83,wingArea:21.83,empty:3465,loaded:4175,power:1720,engine:'Packard V-1650-7 Merlin, V-12, two-stage supercharger',
      top:703,topAt:7600,seaLevelSpeed:603,cruise:580,climb:16.3,ceiling:12800,stall:160,range:1530,
      guns:'6 x 0.50 in Browning M2 machine guns'},
    guns:[{n:6,rpm:800,speed:880,damage:2,x:[-2.75,-2.55,-2.35,2.35,2.55,2.75],name:'Browning .50'}],
    /* a clean, heavy aeroplane: very fast, keeps its speed, steady rather than nimble */
    feel:{roll:1.05,pitch:.92,yaw:1,dihedral:5,gear:1.9,groundAngle:12,torque:.7,gLimit:8}},
  {id:'bf109g',name:'Messerschmitt Bf 109G',short:'Bf 109G',side:'red',era:'ww2',model:'messerschmitt-bf109g',hp:160,
    marking:{fin:{y:.66,z:4.87,size:.40,x:.056}},   /* the tail marking, when the player asks for historical markings (flight/markings.js): on the fixed fin, ahead of the rudder */
    /* the G-6 with the DB 605A, 1943 */
    figures:{span:9.92,length:9.02,wingArea:16.05,empty:2247,loaded:3148,power:1455,engine:'Daimler-Benz DB 605A, inverted V-12, single-stage supercharger',
      top:630,topAt:6600,seaLevelSpeed:510,cruise:500,climb:17,ceiling:11750,stall:160,range:850,
      guns:'1 x 20 mm MG 151/20 cannon through the propeller hub, 2 x 13 mm MG 131 machine guns'},
    guns:[{n:1,rpm:720,speed:790,damage:6,x:[0],name:'MG 151/20'},{n:2,rpm:800,speed:750,damage:2,x:[-.13,.13],name:'MG 131'}],
    feel:{roll:.95,pitch:1,yaw:1,dihedral:6.5,gear:1.45,groundAngle:12,torque:.6}},
  {id:'fw190a8',name:'Focke-Wulf Fw 190A-8',short:'Fw 190A-8',side:'red',era:'ww2',model:'focke-wulf-fw190a8',eye:[0,.86,.25],hp:210,
    marking:{fin:{y:.92,z:5.29,size:.48,x:.058}},
    /* the A-8 with the BMW 801 D-2, 1944 */
    figures:{span:10.51,length:9,wingArea:18.3,empty:3200,loaded:4417,power:1700,engine:'BMW 801 D-2, fourteen-cylinder two-row radial',
      top:656,topAt:6300,seaLevelSpeed:571,cruise:480,climb:15,ceiling:10300,stall:175,range:800,
      guns:'2 x 13 mm MG 131 machine guns, 4 x 20 mm MG 151/20 cannon'},
    guns:[{n:4,rpm:700,speed:790,damage:6,x:[-2.4,-.85,.85,2.4],name:'MG 151/20'},{n:2,rpm:800,speed:750,damage:2,x:[-.2,.2],name:'MG 131'}],
    /* small wings under a big engine: it rolls faster than anything, hits hard, and stalls sharply if hauled round */
    feel:{roll:1.45,pitch:.95,yaw:1,dihedral:5,gear:1.85,groundAngle:12,torque:.7,gLimit:8,stallAngle:14}},
  /* ---------- 1942-45: a heavy bomber ---------- */
  {id:'lancaster-b1',name:'Avro Lancaster B.I',short:'Lancaster',side:'blue',era:'ww2',model:'avro-lancaster-b1',eye:[-.45,1.75,-3.9],hp:700,radius:9,heavy:true,runway:true,engines:4,
    /* the B.I with four Merlin XX, 1942-43, at 63,000 lb (the weight its speeds, climb and stall are published for). The stall
       is the Pilot's Notes' for that weight, wheels and flaps up: 112 mph indicated */
    figures:{span:31.09,length:21.18,wingArea:120.5,empty:16705,loaded:28576,power:5120,engine:'four Rolls-Royce Merlin XX, V-12, 1,280 hp each',
      top:454,topAt:3960,seaLevelSpeed:394,cruise:322,climb:3.66,ceiling:6520,stall:180,range:4070,crew:7,
      guns:'8 x 0.303 in Browning machine guns in three power-worked turrets: 2 in the nose, 2 mid-upper, 4 in the tail'},
    /* the nose turret's pair, fired by the trigger; the two turrets behind are gunners of their own */
    guns:[{n:2,rpm:1150,speed:745,damage:1,x:[-.13,.13],name:'Browning (nose turret)'}],
    gunners:[{n:4,rpm:1150,speed:745,damage:1,range:400,name:'Browning (tail turret)',turret:'tail',arc:'tail',at:[0,.3,13.2]},
      {n:2,rpm:1150,speed:745,damage:1,range:400,name:'Browning (mid-upper turret)',turret:'dorsal',arc:'top',at:[0,1.7,5.2]}],
    /* thirty tons on four engines: slow on the stick, steady, heavy on the ailerons, and it wants a long concrete runway */
    feel:{roll:.34,pitch:.42,yaw:.5,dihedral:5,gear:3.3,groundAngle:9,torque:.25,gLimit:3,stallAngle:15,supercharged:true}}];
for(const p of list)p.spec=specOf(p.figures,p.feel);
const get=id=>list.find(p=>p.id===id)||null;
const spec=id=>{const p=get(id);return p?Object.assign({},p.spec):null;};
const ERAS=[{id:'ww1',name:'WW1',about:'1917-18: biplanes and a triplane, grass fields, two machine guns.'},{id:'ww2',name:'WW2',about:'1943-44: fast monoplanes, concrete runways, cannon.'}];
const eraOf=id=>{const p=get(id);return p?p.era:null;};
const ofEra=era=>list.filter(p=>p.era===era);
/* the planes a plane meets: the same years, the other side */
const foes=id=>{const p=get(id);return p?list.filter(q=>q.era===p.era&&q.side!==p.side&&!q.heavy):[];};   /* (a heavy bomber is not sent up as a fighter) */
/* a mission's planes settled for one flight (a copy): era the years flown in, pick the player's own choice of plane.
   A unit's type may be a plane's id, a table of ids by era ({ww1: ..., ww2: ...}), or "foe": planes of the same years
   from the other side than the player's, one after another (its types, one for each plane of the unit). */
function cast(mission,era,pick){const M=JSON.parse(JSON.stringify(mission)),byEra=t=>t&&typeof t==='object'?t[era]||Object.values(t)[0]:t;
  const pu=M.units.find(u=>u.id===M.player);era=era||M.era||(pu&&eraOf(byEra(pu.type)))||'ww2';M.era=era;
  if(pu){pu.type=byEra(pu.type);if(pick&&get(pick)&&get(pick).era===era&&fits(get(pick),M))pu.type=pick;if(!get(pu.type)||get(pu.type).era!==era)pu.type=(ofEra(era).find(p=>p.side==='blue')||ofEra(era)[0]||list[0]).id;}
  /* a heavy bomber wants more runway than a fighter field has (the Lancaster about 1,550 m here): flown by choice from a
     runway start, it begins in the air over that runway, wheels up, until the fields have a long enough strip. The words
     follow: the mission's own for an air start (airStart: {about, brief}) take the place of its about and brief, which
     speak of taking off; a mission with none gets one plain line ahead of its brief. airStarted tells a game it was done. */
  if(pu&&pick&&get(pu.type).heavy&&pu.start&&pu.start.runway!=null&&!pu.start.air){pu.start=Object.assign({},pu.start,{air:true,alt:600});M.airStarted=true;
    const A=M.airStart&&typeof M.airStart==='object'?M.airStart:{};
    if(typeof A.about==='string'&&A.about)M.about=A.about;
    if(Array.isArray(A.brief)&&A.brief.length)M.brief=A.brief.map(String);else M.brief=['You start in the air over the field, wheels up: its runway is too short for this aeroplane.'].concat(Array.isArray(M.brief)?M.brief:[]);}
  const en=pu?foes(pu.type):[];
  for(const u of M.units){if(u===pu||u.kind!=='plane')continue;
    if(u.type==='foe'){u.types=(en.length?en:ofEra(era)).map(p=>p.id);u.type=u.types[0];}else{u.type=byEra(u.type);u.types=[u.type];}}
  return M;}
/* may the player choose this plane for this mission? A heavy bomber is for flights with no one to fight: it is not
   offered where the other side has planes in the air (an intercept is a fighter's job). For free flight, for now. */
function fits(plane,mission){if(!plane)return false;if(!plane.heavy)return true;const us=mission&&mission.units||[],pu=us.find(u=>u.id===mission.player);
  return !us.some(u=>u!==pu&&u.kind==='plane'&&(!pu||u.side!==pu.side));}
const api={list,get,spec,specOf,ERAS,eraOf,ofEra,foes,cast,fits};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyPlanes=api;
})(typeof window!=='undefined'?window:globalThis);
