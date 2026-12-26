/* Rabblings Engine, shared by the flight games: our own table of aircraft. Our own code; no game's files or data.
   Every figure under "figures" is a PUBLISHED historical one (makers' and test establishments' figures as given in the usual
   reference books), rounded, not taken from any game. Where the books differ (they do, by mark and engine and load),
   one common figure is used and the mark is named. The spec part is what flight/plane.js (RabFlyPlane.plane) flies by.
   What is NOT a published figure is marked where it stands: "feel" (how each answers the controls) and "limits" (what the
   airframe stands) are OURS, each set from the published record that is named beside it, and a figure worked out for the
   fit says so (the Lancaster's two sea-level ones).

   How the feel is set from the record (the sources are named once here, and beside a plane where it has its own):
     helix   the wing tip's helix angle, pb/2V, in a full-aileron roll at cruise. NACA Report 755 (Gilruth, 1943,
             "Requirements for satisfactory flying qualities of airplanes", ntrs.nasa.gov/citations/19930091834) sets 0.07
             as the least a fighter should have, and the good fighters of 1940-45 reached 0.07 to 0.10. No measured
             rate of roll was found for any 1917-18 type, and the pilots' accounts put their ailerons at or under that
             standard (named beside each), so each has a helix of 0.04 to 0.07 by those accounts: OURS within the standard.
             The rate of roll follows: p = helix x 2 x cruising speed / span.
     wings   1, 2 or 3: a biplane's or triplane's wings together make less drag in making lift than one wing of their
             span. Munk, NACA Report 151, "General Biplane Theory" (1923, ntrs.nasa.gov/citations/19930091216, p. 27): the
             drag is that of a monoplane of span k times as large, and "for rough calculation it is even sufficient to
             take once for all k = 1 for monoplanes and k = 1.1 for all biplanes used in practice". The triplane is given
             the same 1.1 (the theory gives it a little more; no figure for the Dr.I's own gaps was found).
     torque  the engine's twist on the airframe is its torque at the propeller (power over the propeller's speed,
             both published), set against the wing that resists it (area x span), on a scale where the Camel is 1.
             A propeller that turns the other way twists the other way (a minus sign). The scale is OURS.
     gyro    a rotary engine turns with its propeller and is a gyroscope; the others have none here. OURS, in proportion
             to the engines' published weights and speeds.
     rudderRoll  how hard the rudder alone rolls it (flight/plane.js). OURS, for the two that the record says were
             banked with the feet.
   The limits (flight/damage.js judges them; flight/plane.js only holds the pilot's hand to the g):
     g       the load the sound airframe stands. vne: the speed it must not be dived past, km/h as an airspeed
             indicator near the ground shows it. No published limit was found for any 1917-18 type: these are OURS, set
             in order of the types' published names for strength, each named. weak: a part that fails sooner, as a
             share of the limit (the sesquiplanes' lower wing, the Dr.I's upper).

     RabFlyPlanes.list                 the aircraft, each {id, name, short, side, era ('ww1' | 'ww2'), model, figures, guns, hp, spec, feel, limits, wings,
                                       fixedGear (wheels that stay down), noFlaps, eye (the pilot's eye from the model's middle:
                                       metres right, up and back); a two-seater's gunner; a heavy bomber's heavy, runway (it
                                       needs one), engines, radius (how near a round must pass to hit, m) and gunners (its
                                       turrets with men of their own, for flight/fight.js)}
     RabFlyPlanes.get(id)              one of them, or null
     RabFlyPlanes.spec(id)             the spec for RabFlyPlane.plane (a fresh copy)
     RabFlyPlanes.parts(id)            its parts for damage by part, a "rabblings-damage/1" table (flight/damage.js) made from
                                       its size and layout;  parts(id, table) puts another source's table in its place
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
const HELIX_ROLL=2.2;   /* flight/plane.js: full aileron at cruise rolls at 2.2 x roll radians a second */
function specOf(f,feel,o){o=o||{};const L=o.limits||{},K=o.wings>1?BIPLANE:1,F=Object.assign({},feel);
  /* the roll from the helix angle: p = helix x 2 V / b at the cruise plane.js trims for (four fifths of the top speed) */
  if(F.helix>0){F.roll=+(F.helix*2*(f.seaLevelSpeed/3.6*.8)/f.span/HELIX_ROLL).toFixed(3);}delete F.helix;
  if(L.g>0)F.gLimit=L.g;if(L.vne>0)F.vne=Math.round(L.vne*KMH);
  /* a blown engine's rated height: the height of its published top speed (figures topAt, top), so it holds its power up there */
  if(F.supercharged&&f.topAt>0&&f.top>f.seaLevelSpeed){F.rated=Math.round(f.topAt*M);F.ratedTop=Math.round(f.top*KMH);}
  return Object.assign({
  top:Math.round(f.seaLevelSpeed*KMH),               /* mph at sea level: what plane.js fits its drag to */
  cruise:Math.round(f.seaLevelSpeed*KMH*.8),          /* plane.js trims the wing for its cruise near the ground: four fifths of the top there (the published cruise is high up) */
  climb:Math.round(f.climb*MS_FPM),                  /* feet a minute at sea level */
  weight:Math.round(f.loaded*KG),wingArea:+(f.wingArea*M2).toFixed(1),span:+(f.span*M*K).toFixed(1),power:f.power,   /* (the span that counts for the drag of making lift: Munk's 1.1 for more wings than one) */
  ceiling:Math.round(f.ceiling*M),stall:Math.round(f.stall*KMH)},F);}
const BIPLANE=1.1;
/* the guns, as flight/fight.js reads them: groups of like guns, each {n how many, rpm rounds a minute each, speed m/s at
   the muzzle, damage a round (a rifle-calibre round is 1), x: where they sit, metres right of the middle (one for each gun,
   or fewer and they share), name}. Rates and muzzle speeds are the published ones, rounded; a gun firing through the
   propeller's arc is given its slowed, synchronised rate. hp: how much the plane takes, in the same measure. */
const VICKERS={n:2,rpm:500,speed:745,damage:1,x:[-.14,.14],name:'Vickers'},SPANDAU={n:2,rpm:500,speed:890,damage:1,x:[-.13,.13],name:'Spandau'};
const list=[
  /* ---------- 1917-18 ---------- */
  {id:'sopwith-camel',
    /* where things sat, for damage by part: the engine, pilot, guns and tank all sat "within the front seven feet" (en.wikipedia.org/wiki/Sopwith_Camel): the tank close behind the pilot; ailerons on both wings; a rotary has no radiator */
    layout:{engine:'rotary',tanks:['behind-pilot'],ailerons:'both'},
    wings:2,name:'Sopwith Camel F.1',short:'Camel',side:'blue',era:'ww1',model:'sopwith-camel-f1',eye:[0,.72,.5],fixedGear:true,noFlaps:true,hp:20,
    /* the F.1 with the 130 hp Clerget 9B rotary, 1917 */
    figures:{span:8.53,length:5.72,wingArea:21.46,empty:422,loaded:659,power:130,engine:'Clerget 9B, nine-cylinder rotary',
      top:185,topAt:1980,seaLevelSpeed:185,cruise:160,climb:5.5,ceiling:5800,stall:77,range:485,
      guns:'2 x 0.303 in Vickers machine guns, firing through the propeller'},
    guns:[VICKERS],
    /* short, tail-light and all its weight in the first two metres: twitchy. Its ailerons were its poorest control ("very
       heavy and don't seem to do much": Javier Arango's instrumented flights of his Camel, summarised at forum.il2sturmovik.com
       topic 71938), so it has the smallest helix of the four and is banked with the rudder. Torque: the Clerget 9B's 130 hp
       at 1,250 rpm (en.wikipedia.org/wiki/Clerget_9B), 741 N m, the scale's 1. Gyro: the 173 kg engine turning at that speed */
    feel:{helix:.05,rudderRoll:.45,pitch:1.35,yaw:1.3,dihedral:1,gear:1.45,groundAngle:12,torque:1,gyro:.1,stallAngle:14},
    /* light and draggy, and no failures on record in the sources read: a middling 7 g, and 1.6 times its top speed */
    limits:{g:7,vne:296}},
  {id:'spad-xiii',
    /* where things sat, for damage by part: "several underbelly fuel tanks held within the forward fuselage" feeding a service tank in the upper wing's centre section, and a "circular nose radiator" (en.wikipedia.org/wiki/SPAD_S.XIII) */
    layout:{engine:'vee',tanks:['belly','upper-centre'],radiators:['nose']},
    wings:2,name:'SPAD S.XIII C.1',short:'SPAD XIII',side:'blue',era:'ww1',model:'spad-s13',eye:[0,.76,.5],fixedGear:true,noFlaps:true,hp:26,
    /* the S.XIII with the geared 220 hp Hispano-Suiza 8Be, 1918 */
    figures:{span:8.25,length:6.25,wingArea:21.11,empty:601,loaded:856,power:220,engine:'Hispano-Suiza 8Be, geared V-8',
      top:218,topAt:2000,seaLevelSpeed:218,cruise:185,climb:7.1,ceiling:6650,stall:90,range:275,
      guns:'2 x 0.303 in Vickers machine guns, firing through the propeller'},
    guns:[VICKERS],
    /* thin wings on a strong frame: fast, steady and happy in a dive, slow to answer and wide in a turn. Torque: the geared
       Hispano-Suiza 8Be's 220 hp at 2,100 rpm through its 0.75 gear (en.wikipedia.org/wiki/Hispano-Suiza_8), 995 N m, and
       its propeller is left-handed, "rotating in the opposite rotation to the earlier, direct-drive" SPAD VII's
       (en.wikipedia.org/wiki/SPAD_S.XIII, citing Andrews 1965): it twists to the RIGHT */
    feel:{helix:.06,pitch:.72,yaw:.85,dihedral:2,gear:1.4,groundAngle:11,torque:-1.4,stallAngle:13},
    /* "renowned for its speed and strength in a dive" (en.wikipedia.org/wiki/SPAD_S.XIII): the most of the four, and twice its top speed */
    limits:{g:8,vne:436}},
  {id:'fokker-dr1',
    /* where things sat, for damage by part: the tank's place is OURS, by the type's general arrangement (between the engine and the cockpit); not in the sources read. Ailerons on the top wing only */
    layout:{engine:'rotary',tanks:['ahead-of-pilot']},
    wings:3,name:'Fokker Dr.I',short:'Fokker Dr.I',side:'red',era:'ww1',model:'fokker-dr1',eye:[0,.66,.5],fixedGear:true,noFlaps:true,hp:18,
    /* the triplane with the 110 hp Oberursel Ur.II rotary, 1917 */
    figures:{span:7.19,length:5.77,wingArea:18.66,empty:406,loaded:586,power:110,engine:'Oberursel Ur.II, nine-cylinder rotary',
      top:185,topAt:0,seaLevelSpeed:185,cruise:150,climb:5.7,ceiling:6100,stall:72,range:300,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* three short wings and a rudder with no fin: it climbs steeply and turns on the spot, mostly with the feet. "Though the
       ailerons were not very effective, the rudder and elevator controls were light and powerful" (en.wikipedia.org/wiki/Fokker_Dr.I,
       citing Leaman 2003). Torque: the Oberursel Ur.II (a Le Rhone 9J copy), 110 hp at 1,200 rpm (en.wikipedia.org/wiki/Le_Rh%C3%B4ne_9J),
       653 N m on a smaller wing than the Camel's. Gyro: its 146.5 kg engine at that speed is about four fifths of the Camel's
       spin, in a lighter and shorter aeroplane */
    feel:{helix:.06,rudderRoll:.4,pitch:1.3,yaw:2,dihedral:0,gear:1.5,groundAngle:13,torque:1.2,gyro:.085,stallAngle:16},
    /* upper wings failed in flight in October 1917 and again in 1918, and NACA later found the upper wing carried up to 2.55
       times the lower's lift coefficient at speed (en.wikipedia.org/wiki/Fokker_Dr.I, citing Weyl 1965): the upper wing is the
       weak part, and it is not to be dived past one and a half times its top speed */
    limits:{g:7,vne:278,weak:{upper:.9}}},
  {id:'fokker-d7',
    /* where things sat, for damage by part: the tank's and the nose radiator's places are OURS, by the type's general arrangement; the sources read say only that its tanks sometimes split at the seams (en.wikipedia.org/wiki/Fokker_D.VII) */
    layout:{engine:'inline',tanks:['ahead-of-pilot'],radiators:['nose']},
    wings:2,name:'Fokker D.VII F',short:'Fokker D.VII',side:'red',era:'ww1',model:'fokker-d7',eye:[0,.71,.5],fixedGear:true,noFlaps:true,hp:24,
    /* the D.VII F with the BMW IIIa, 1918: an engine made for height, 185 hp by its rating; "at low altitude, full throttle
       could briefly give up to 179 kW (240 hp)" (en.wikipedia.org/wiki/Fokker_D.VII), which is the power its published
       climb near the ground was flown at (British tests after the war put it at 230 hp: en.wikipedia.org/wiki/BMW_IIIa).
       With the 240 hp and the biplane's span factor the fit asks 96% of the engine's power of the propeller, 86% at top
       speed (it asked 103% of 230 hp): still a good propeller's work, the 9.5 m/s being a demanding figure */
    figures:{span:8.9,length:6.95,wingArea:20.5,empty:670,loaded:906,power:240,engine:'BMW IIIa, six in line, high compression (rated 185 hp)',
      top:200,topAt:1000,seaLevelSpeed:200,cruise:170,climb:9.5,ceiling:7000,stall:80,range:270,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* thick wings that go on lifting: easy and forgiving, and it keeps climbing where the others hang. Its horn-balanced
       ailerons stayed light and usable at speed (Mikael Carlson, who flies one, at forum.il2sturmovik.com topic 64355): the
       best helix of the four, at the standard. Torque: the BMW IIIa's 185 hp at 1,400 rpm (en.wikipedia.org/wiki/BMW_IIIa), 941 N m
       and more with the throttle wide open low down: a slow-turning engine twists harder than a rotary of its day */
    feel:{helix:.07,pitch:1.05,yaw:1,dihedral:3,gear:1.5,groundAngle:12,torque:1.3,stallAngle:18},
    /* "Unlike the Albatros scouts, the D.VII could dive without any fear of structural failure" (en.wikipedia.org/wiki/Fokker_D.VII) */
    limits:{g:8,vne:360}},
  /* ---------- 1917-18: the next six (the climbs are the published times to height, as a rate near the ground; a
     published stalling speed is rarely given for these, so the stall is the usual landing figure for the wing's loading) ---------- */
  {id:'se5a',
    /* where things sat, for damage by part: a tank "integrated into the leading edge of the upper wing's centre section" (the cooling system's, en.wikipedia.org/wiki/Royal_Aircraft_Factory_S.E.5; taken here with the gravity tank beside it); the main tank's and the nose radiator's places are OURS, by the general arrangement */
    layout:{engine:'vee',tanks:['ahead-of-pilot','upper-centre'],radiators:['nose'],ailerons:'both'},
    wings:2,name:'Royal Aircraft Factory S.E.5a',short:'S.E.5a',side:'blue',era:'ww1',model:'raf-se5a',eye:[0,.76,.55],fixedGear:true,noFlaps:true,hp:26,
    /* the S.E.5a with the 200 hp Wolseley W.4a Viper (the geared Hispano 8b was the other engine, and the less reliable), 1918 */
    figures:{span:8.11,length:6.38,wingArea:22.67,empty:639,loaded:880,power:200,engine:'Wolseley W.4a Viper, V-8 (a Hispano-Suiza 8 made under licence)',
      top:222,topAt:0,seaLevelSpeed:222,cruise:185,climb:4.6,ceiling:5200,stall:85,range:480,
      guns:'1 x 0.303 in Vickers firing through the propeller, 1 x 0.303 in Lewis on a Foster mount over the top wing'},
    guns:[{n:1,rpm:500,speed:745,damage:1,x:[-.16],name:'Vickers'},{n:1,rpm:550,speed:745,damage:1,x:[0],name:'Lewis'}],
    /* square, stable and fast: a steady gun platform, easy to fly, not a dancer; "an excessive amount of adverse yaw" on
       the ailerons (en.wikipedia.org/wiki/Royal_Aircraft_Factory_S.E.5). Torque: the direct-drive Viper, right-handed, about
       200 hp at 2,000 rpm (en.wikipedia.org/wiki/Wolseley_Viper; en.wikipedia.org/wiki/Hispano-Suiza_8, citing Flight, 13 February 1919): 712 N m */
    feel:{helix:.055,pitch:.9,yaw:.9,dihedral:5,gear:1.45,groundAngle:11,torque:.95,stallAngle:14},
    /* "an exceptionally strong aircraft which could be dived at very high speed" (the same page): with the SPAD */
    limits:{g:8,vne:444}},
  {id:'bristol-f2b',
    /* where things sat, for damage by part: "a new circular-shaped frontal radiator in the cowling", the crew "as close together as possible" (en.wikipedia.org/wiki/Bristol_F.2_Fighter); the tank's place is OURS */
    layout:{engine:'vee',tanks:['ahead-of-pilot'],radiators:['nose'],ailerons:'both'},
    wings:2,name:'Bristol F.2b Fighter',short:'Bristol F.2b',side:'blue',era:'ww1',model:'bristol-f2b',eye:[0,.84,.2],fixedGear:true,noFlaps:true,hp:32,
    gunner:{n:1,rpm:550,speed:745,damage:1,range:400,name:'Lewis',at:[0,.55,1.25]},
    /* the F.2b with the 275 hp Rolls-Royce Falcon III, 1918 (Aircraft Profile 21's figures) */
    figures:{span:11.96,length:7.87,wingArea:37.6,empty:973,loaded:1471,power:275,engine:'Rolls-Royce Falcon III, V-12',
      top:198,topAt:1500,seaLevelSpeed:198,cruise:170,climb:4.52,ceiling:5500,stall:80,range:594,
      guns:'1 x 0.303 in Vickers firing through the propeller, 1 x 0.303 in Lewis on a Scarff ring in the gunner\'s cockpit'},
    guns:[{n:1,rpm:500,speed:745,damage:1,x:[0],name:'Vickers'}],
    /* a two-seater flown like a single-seater: "a manoeuvrable aircraft that was able to hold its own against single-seat
       fighters" (en.wikipedia.org/wiki/Bristol_F.2_Fighter), the gunner behind to cover it. Torque: the Falcon III's 275 hp
       through its reduction gear; the gear's ratio and the propeller's hand were not in the sources read, so OURS: taken
       as about 1,400 rpm at the propeller and the usual way round */
    feel:{helix:.06,pitch:1,yaw:.95,dihedral:3,gear:1.5,groundAngle:11,torque:.8,stallAngle:15},
    /* a "robust design" (the same page) */
    limits:{g:7,vne:337}},
  {id:'re8',
    /* where things sat, for damage by part: an air-cooled engine: no radiator (en.wikipedia.org/wiki/Royal_Aircraft_Factory_R.E.8, which also tells of its name for burning); the tank's place is OURS */
    layout:{engine:'vee',tanks:['ahead-of-pilot'],ailerons:'both'},
    wings:2,name:'Royal Aircraft Factory R.E.8',short:'R.E.8',side:'blue',era:'ww1',model:'raf-re8',eye:[0,.8,-.3],fixedGear:true,noFlaps:true,hp:30,
    gunner:{n:1,rpm:550,speed:745,damage:1,range:400,name:'Lewis',at:[0,.6,1.0]},
    /* the R.E.8 with the 150 hp RAF 4a, 1917-18. Climb: 2,000 m in 21 minutes, a little over 2 m/s near the ground */
    figures:{span:12.98,length:8.5,wingArea:35.07,empty:818,loaded:1215,power:150,engine:'Royal Aircraft Factory 4a, air-cooled V-12',
      top:166,topAt:0,seaLevelSpeed:166,cruise:140,climb:2.1,ceiling:4100,stall:76,range:400,
      guns:'1 x 0.303 in Vickers firing through the propeller, 1 x 0.303 in Lewis on a Scarff ring in the observer\'s cockpit'},
    guns:[{n:1,rpm:500,speed:745,damage:1,x:[-.2],name:'Vickers'}],
    /* the artillery's eyes: steady and slow, stable to the point of stubborn: it had "little chance to out-manoeuvre enemy
       fighters" (en.wikipedia.org/wiki/Royal_Aircraft_Factory_R.E.8). Torque: the RAF 4a's 150 hp through a 0.5 gear to a
       left-handed propeller (en.wikipedia.org/wiki/RAF_4: "0.5:1, Left-hand tractor"; about 900 rpm): it twists to the RIGHT */
    feel:{helix:.04,pitch:.6,yaw:.7,dihedral:4,gear:1.5,groundAngle:11,torque:-.65,stallAngle:14},
    /* a wire-braced two-seater of ordinary strength: no failures and no praise in the sources read */
    limits:{g:5,vne:249}},
  {id:'albatros-d5',
    /* where things sat, for damage by part: the radiator in the upper wing, set off to the right as on the later D.III (below); the tank's place is OURS */
    layout:{engine:'inline',tanks:['ahead-of-pilot'],radiators:['upper-wing-right']},
    wings:2,name:'Albatros D.Va',short:'Albatros D.Va',side:'red',era:'ww1',model:'albatros-d5a',eye:[0,.72,.45],fixedGear:true,noFlaps:true,hp:22,
    /* the D.Va with the 180 hp Mercedes D.IIIa, 1917-18 */
    figures:{span:9.05,length:7.33,wingArea:21.2,empty:687,loaded:937,power:180,engine:'Mercedes D.IIIa, six in line',
      top:186,topAt:1000,seaLevelSpeed:186,cruise:160,climb:4.17,ceiling:5700,stall:88,range:350,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* sleek but heavy on the ailerons, a slow roller. Torque: the Mercedes D.IIIa's 180 hp at 1,400 rpm
       (en.wikipedia.org/wiki/Mercedes_D.III), 915 N m */
    feel:{helix:.045,pitch:1,yaw:.95,dihedral:2,gear:1.45,groundAngle:12,torque:1.2,stallAngle:14},
    /* its narrow one-spar lower wing: "losses attributed to structural failures of the lower wing occurred" from May 1917
       (en.wikipedia.org/wiki/Albatros_D.V), as on the D.III before it. Now flown, not only told: the lower wing is the weak part */
    limits:{g:6,vne:260,weak:{lower:.88}}},
  {id:'albatros-d3',
    /* where things sat, for damage by part: the radiator was "in the center of the upper wing, where it tended to scald the pilot if punctured", and "starting with the 290th D.III the radiator was offset to the right" (en.wikipedia.org/wiki/Albatros_D.III); the tank's place is OURS */
    layout:{engine:'inline',tanks:['ahead-of-pilot'],radiators:['upper-wing-right']},
    wings:2,name:'Albatros D.III',short:'Albatros D.III',side:'red',era:'ww1',model:'albatros-d3',eye:[0,.72,.45],fixedGear:true,noFlaps:true,hp:21,
    /* the D.III with the 170 hp Mercedes D.IIIa, 1917 */
    figures:{span:9.04,length:7.33,wingArea:20.5,empty:661,loaded:886,power:170,engine:'Mercedes D.IIIa, six in line',
      top:175,topAt:1000,seaLevelSpeed:175,cruise:150,climb:4.2,ceiling:5500,stall:85,range:350,
      guns:'2 x 7.92 mm LMG 08/15 Spandau machine guns, firing through the propeller'},
    guns:[SPANDAU],
    /* the Albatros of Bloody April: quick to climb, a fair turner, slow to roll. Torque: 170 hp at 1,400 rpm, 865 N m */
    feel:{helix:.05,pitch:1.05,yaw:1,dihedral:2,gear:1.45,groundAngle:12,torque:1.15,stallAngle:14},
    /* the lower wing's "main spar was located too far aft, causing the wing to twist under aerodynamic loads. Pilots were
       therefore advised not to perform steep or prolonged dives" (en.wikipedia.org/wiki/Albatros_D.III) */
    limits:{g:6,vne:244,weak:{lower:.88}}},
  {id:'dfw-c5',
    /* where things sat, for damage by part: later aircraft had "a radiator at the front of the upper wing" (en.wikipedia.org/wiki/DFW_C.V); the tank's place is OURS */
    layout:{engine:'inline',tanks:['under-pilot'],radiators:['upper-wing']},
    wings:2,name:'DFW C.V',short:'DFW C.V',side:'red',era:'ww1',model:'dfw-c5',eye:[0,.8,-.1],fixedGear:true,noFlaps:true,hp:34,
    gunner:{n:1,rpm:650,speed:850,damage:1,range:400,name:'Parabellum',at:[0,.6,1.05]},
    /* the C.V with the 200 hp Benz Bz.IV, 1917-18. Climb: 1,000 m in 4 minutes. Wing area: the usual 37.8 m2 */
    figures:{span:13.27,length:7.875,wingArea:37.8,empty:970,loaded:1430,power:200,engine:'Benz Bz.IV, six in line',
      top:155,topAt:0,seaLevelSpeed:155,cruise:130,climb:4.17,ceiling:5000,stall:80,range:500,
      guns:'1 x 7.92 mm LMG 08/15 Spandau firing through the propeller, 1 x 7.92 mm Parabellum MG 14 on a ring in the observer\'s cockpit'},
    guns:[{n:1,rpm:500,speed:890,damage:1,x:[.2],name:'Spandau'}],
    /* a good, steady workhorse that climbed well for a two-seater: "in the hands of a skilled pilot it could outmaneuver
       most allied fighters of the period" (en.wikipedia.org/wiki/DFW_C.V). Torque: the Benz Bz.IV at 1,400 rpm
       (en.wikipedia.org/wiki/Benz_Bz.IV), about 1,020 N m on a big wing */
    feel:{helix:.05,pitch:.65,yaw:.75,dihedral:3,gear:1.5,groundAngle:11,torque:.5,stallAngle:15},
    /* a two-seater of ordinary strength ("mixed, mostly wooden construction", the same page) */
    limits:{g:5,vne:233}},
  /* ---------- 1943-44 ----------
     (Their feel is as it was first set, but for the roll: see each. Their engines are blown, as their names say: each holds its power to its rated
     height, taken as the height of its top speed (figures top, topAt), by as much as makes that speed there, and above it
     the power falls with the air enough to reach the ceiling (supercharged: flight/plane.js fits both). Those figures were
     set when the planes were first made, without their sources named; read again on 27 December 2026: the Spitfire LF IX's
     650 km/h at 6,400 m is published (en.wikipedia.org/wiki/Supermarine_Spitfire_(late_Merlin-powered_variants)); the
     P-51D's 437 mph (703 km/h) is (nationalmuseum.af.mil, P-51D fact sheet) but no height was given there, so its 7,600 m
     is NOT checked; the Bf 109G-6's source read gives 621 km/h at 6,900 m and 547 at sea level
     (warbirdsresourcegroup.org/LRG/bf109g6.html), not our 630 at 6,600 and 510; Wikipedia's Fw 190 gives the A-8 652 km/h
     at 5,920 m, not our 656 at 6,300. Those two are left as they were, for the engine owner to decide.) No published diving limit was
     read for the four fighters, so they have no vne here and are not judged in a dive; their g is the feel's.) */
  {id:'spitfire-ix',
    /* where things sat, for damage by part: the tanks behind the engine's bulkhead ahead of the cockpit, a radiator under each wing (en.wikipedia.org/wiki/Supermarine_Spitfire) */
    layout:{engine:'vee12',tanks:['ahead-of-pilot'],radiators:['under-wings']},
    name:'Supermarine Spitfire IX',short:'Spitfire IX',side:'blue',era:'ww2',model:'supermarine-spitfire-ix',hp:170,
    /* the LF IX with the Merlin 66, 1944 */
    figures:{span:11.23,length:9.47,wingArea:22.48,empty:2545,loaded:3400,power:1720,engine:'Rolls-Royce Merlin 66, V-12, two-stage supercharger',
      top:650,topAt:6400,seaLevelSpeed:541,cruise:520,climb:23.9,ceiling:12900,stall:140,range:700,
      guns:'2 x 20 mm Hispano cannon, 4 x 0.303 in Browning machine guns'},
    guns:[{n:2,rpm:600,speed:880,damage:6,x:[-1.95,1.95],name:'Hispano'},{n:4,rpm:1150,speed:745,damage:1,x:[-2.6,-2.3,2.3,2.6],name:'Browning'}],
    /* roll: full aileron at cruise (269 mph indicated) as measured, about 84 degrees a second for the normal-winged Spitfire (NACA Report 868 (Toll, Summary of lateral-control research, 1947), fig. 47: the rolling velocity with a 50 lb stick force at 10,000 ft, by indicated airspeed); was 1.05, 132 a second. roll = 84 x pi/180 / 2.2 */
    feel:{roll:.667,pitch:1.15,yaw:1,dihedral:6,gear:1.55,groundAngle:12,torque:.6,supercharged:true}},
  {id:'p51d',
    /* where things sat, for damage by part: a "fuel tank in the fuselage behind the pilot", the radiators "positioned aft", and a cooling system "vulnerable to radiator and coolant line damage from small-arms gunfire" (en.wikipedia.org/wiki/North_American_P-51_Mustang); the wing tanks' place is OURS */
    layout:{engine:'vee12',tanks:['wings','behind-pilot'],radiators:['belly-aft']},
    name:'North American P-51D Mustang',short:'P-51D',side:'blue',era:'ww2',model:'north-american-p51d',eye:[0,.9,.3],hp:180,
    /* the P-51D with the Packard V-1650-7 at war emergency power, 1944 */
    figures:{span:11.28,length:9.83,wingArea:21.83,empty:3465,loaded:4175,power:1720,engine:'Packard V-1650-7 Merlin, V-12, two-stage supercharger',
      top:703,topAt:7600,seaLevelSpeed:603,cruise:580,climb:16.3,ceiling:12800,stall:160,range:1530,
      guns:'6 x 0.50 in Browning M2 machine guns'},
    guns:[{n:6,rpm:800,speed:880,damage:2,x:[-2.75,-2.55,-2.35,2.35,2.55,2.75],name:'Browning .50'}],
    /* a clean, heavy aeroplane: very fast, keeps its speed, steady rather than nimble */
    /* roll: about 94 degrees a second at cruise (300 mph indicated), measured on the P-51B-1-NA, whose wing and ailerons the D kept (NACA Report 868 (Toll, Summary of lateral-control research, 1947), fig. 47: the rolling velocity with a 50 lb stick force at 10,000 ft, by indicated airspeed); was 1.05, 132 a second */
    feel:{roll:.746,pitch:.92,yaw:1,dihedral:5,gear:1.9,groundAngle:12,torque:.7,gLimit:8,supercharged:true}},
  {id:'bf109g',
    /* where things sat, for damage by part: an L-shaped tank "sited partly under the cockpit floor and partly behind the rear cockpit bulkhead", and two coolant radiators (en.wikipedia.org/wiki/Messerschmitt_Bf_109), taken as under the wings */
    layout:{engine:'vee12',tanks:['under-and-behind-pilot'],radiators:['under-wings']},
    name:'Messerschmitt Bf 109G',short:'Bf 109G',side:'red',era:'ww2',model:'messerschmitt-bf109g',hp:160,
    marking:{fin:{y:.66,z:4.87,size:.40,x:.056}},   /* the tail marking, when the player asks for historical markings (flight/markings.js): on the fixed fin, ahead of the rudder */
    /* the G-6 with the DB 605A, 1943 */
    figures:{span:9.92,length:9.02,wingArea:16.05,empty:2247,loaded:3148,power:1455,engine:'Daimler-Benz DB 605A, inverted V-12, single-stage supercharger',
      top:630,topAt:6600,seaLevelSpeed:510,cruise:500,climb:17,ceiling:11750,stall:160,range:850,
      guns:'1 x 20 mm MG 151/20 cannon through the propeller hub, 2 x 13 mm MG 131 machine guns'},
    guns:[{n:1,rpm:720,speed:790,damage:6,x:[0],name:'MG 151/20'},{n:2,rpm:800,speed:750,damage:2,x:[-.13,.13],name:'MG 131'}],
    /* roll: left as first set (0.95, 120 degrees a second at cruise). The 109 is not in NACA Report 868, and no wartime test report of its rate of roll was read: for the engine owner */
    feel:{roll:.95,pitch:1,yaw:1,dihedral:6.5,gear:1.45,groundAngle:12,torque:.6,supercharged:true}},
  {id:'fw190a8',
    /* where things sat, for damage by part: an air-cooled radial: no radiator (en.wikipedia.org/wiki/Focke-Wulf_Fw_190); the tanks' place under the cockpit is OURS */
    layout:{engine:'radial',tanks:['under-pilot']},
    name:'Focke-Wulf Fw 190A-8',short:'Fw 190A-8',side:'red',era:'ww2',model:'focke-wulf-fw190a8',eye:[0,.86,.25],hp:210,
    marking:{fin:{y:.92,z:5.29,size:.48,x:.058}},
    /* the A-8 with the BMW 801 D-2, 1944 */
    figures:{span:10.51,length:9,wingArea:18.3,empty:3200,loaded:4417,power:1700,engine:'BMW 801 D-2, fourteen-cylinder two-row radial',
      top:656,topAt:6300,seaLevelSpeed:571,cruise:480,climb:15,ceiling:10300,stall:175,range:800,
      guns:'2 x 13 mm MG 131 machine guns, 4 x 20 mm MG 151/20 cannon'},
    guns:[{n:4,rpm:700,speed:790,damage:6,x:[-2.4,-.85,.85,2.4],name:'MG 151/20'},{n:2,rpm:800,speed:750,damage:2,x:[-.2,.2],name:'MG 131'}],
    /* small wings under a big engine: it rolls faster than anything, hits hard, and stalls sharply if hauled round */
    /* roll: about 135 degrees a second at cruise (284 mph indicated; its best, 162, at 255 mph), measured on a captured Fw 190 (NACA Report 868 (Toll, Summary of lateral-control research, 1947), fig. 47: the rolling velocity with a 50 lb stick force at 10,000 ft, by indicated airspeed); was 1.45, 182 a second. Still the quickest of the four */
    feel:{roll:1.071,pitch:.95,yaw:1,dihedral:5,gear:1.85,groundAngle:12,torque:.7,gLimit:8,stallAngle:14,supercharged:true}},
  /* ---------- 1942-45: a heavy bomber ---------- */
  {id:'lancaster-b1',
    /* where things sat, for damage by part: four engines on the wing, each with its radiator under it, the fuel in the wings between and beside them, twin fins: the sizes are our own model's (tools/rabblings_plane.py), the tanks' place OURS */
    layout:{tanks:['wings'],radiators:['under-engines'],fins:'twin',body:[.88,1.25],nose:7.3,low:-.3,tailY:.45,finHeight:3.7,track:7.24,engines:[{at:[-7.85,0,-3.7],r:.6,len:2.2},{at:[-3.62,-.45,-4.3],r:.64,len:2.4},{at:[3.62,-.45,-4.3],r:.64,len:2.4},{at:[7.85,0,-3.7],r:.6,len:2.2}]},
    name:'Avro Lancaster B.I',short:'Lancaster',side:'blue',era:'ww2',model:'avro-lancaster-b1',eye:[-.45,1.75,-3.9],hp:700,radius:9,heavy:true,runway:true,engines:4,
    /* the B.I with four Merlin XX, 1942-43, at 63,000 lb. Published for that weight (Mason, The Secret Years: Flight Testing
       at Boscombe Down 1939-1945, 1998, p. 302, as given at en.wikipedia.org/wiki/Avro_Lancaster): 282 mph at 13,000 ft
       (top, topAt), 720 ft/min at 9,200 ft (climbAt), a service ceiling of 21,400 ft. The stall is the Pilot's Notes' for
       that weight, wheels and flaps up: 112 mph indicated.
       NO sea-level speed or sea-level climb was found in any source read, and flight/plane.js is fitted at sea level, so
       two figures here are WORKED OUT, not published (worked names them): seaLevelSpeed is the 282 mph brought down to
       sea level for the same power in denser air (the cube root of the density at 13,000 ft, 0.67: 247 mph, 397 km/h), and
       climb is the 720 ft/min taken as holding from the ground to the height it was measured at, as a Merlin XX in its low
       gear about holds its power. (An earlier note here gave 245 mph at sea level as published: it is not; 245 is the
       282 mph in knots.) Its Merlins hold their power to the rated height (flight/plane.js: rated, ratedTop, set from top and topAt), so it
       makes the 282 mph at 13,000 ft. */
    figures:{span:31.09,length:21.18,wingArea:120.5,empty:16705,loaded:28576,power:5120,engine:'four Rolls-Royce Merlin XX, V-12, 1,280 hp each',
      top:454,topAt:3960,seaLevelSpeed:397,cruise:322,climb:3.66,climbAt:2800,ceiling:6520,stall:180,range:4070,crew:7,worked:['seaLevelSpeed','climb'],
      guns:'8 x 0.303 in Browning machine guns in three power-worked turrets: 2 in the nose, 2 mid-upper, 4 in the tail'},
    /* the nose turret's pair, fired by the trigger; the two turrets behind are gunners of their own */
    guns:[{n:2,rpm:1150,speed:745,damage:1,x:[-.13,.13],name:'Browning (nose turret)'}],
    gunners:[{n:4,rpm:1150,speed:745,damage:1,range:400,name:'Browning (tail turret)',turret:'tail',arc:'tail',at:[0,.3,13.2]},
      {n:2,rpm:1150,speed:745,damage:1,range:400,name:'Browning (mid-upper turret)',turret:'dorsal',arc:'top',at:[0,1.7,5.2]}],
    /* thirty tons on four engines: slow on the stick, steady, heavy on the ailerons (a helix under the standard, OURS), and
       it wants a long concrete runway */
    feel:{helix:.06,pitch:.42,yaw:.5,dihedral:5,gear:3.3,groundAngle:9,torque:.25,stallAngle:15,supercharged:true},
    /* the Pilot's Notes (A.P. 2062A, May 1944, as given at airpages.ru/eng/uk/lan_06.shtml): maximum speed diving 360 mph
       indicated: PUBLISHED. The g is OURS, a heavy bomber's */
    limits:{g:3,vne:579}}];
for(const p of list){p.wings=p.wings||1;p.spec=specOf(p.figures,p.feel,p);}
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
/* A plane's parts for damage by part (flight/damage.js, docs/DAMAGE-FORMAT.md): a "rabblings-damage/1" table made from
   its published size (span, length, wing area, how many wings) and its layout (where the tank, the radiator and the crew
   sat: each plane's "layout", its source named beside it), with its limits. Made once a type. Another source can give a
   table in its place: parts(id, table) takes one (an object in that format, as a mod's YAML reads) for that type from
   then on, and parts(id, null) goes back to ours. The strengths are shares of the plane's hp, ours (damage.js STRENGTH). */
const DM=()=>root.RabFlyDamage||(typeof require!=='undefined'?require('./damage.js'):null),made=new Map(),given=new Map();
function shapeOf(p){const f=p.figures,L=p.limits||{},g=p.gunner?[p.gunner]:p.gunners||[];
  return Object.assign({name:p.name,hp:p.hp,span:f.span,length:f.length,wingArea:f.wingArea,wings:p.wings||1,eye:p.eye||[0,.95,.25],gear:p.feel&&p.feel.gear,guns:[].concat(...p.guns.map(x=>x.x||[0])),
    crew:g.map(x=>({at:x.at,name:x.turret?(x.turret==='dorsal'?'mid-upper':x.turret)+' gunner':'gunner'})),weak:L.weak,limits:{g:L.g||(p.feel&&p.feel.gLimit)||6,vne:L.vne?L.vne/3.6:0}},p.layout||{});}
function parts(id,table){const p=get(id),D=DM();if(!p||!D)return null;
  if(arguments.length>1){if(table)given.set(id,D.read(table));else given.delete(id);}
  if(given.has(id))return given.get(id);if(!made.has(id))made.set(id,D.read(D.build(shapeOf(p))));return made.get(id);}
const api={list,get,spec,specOf,ERAS,eraOf,ofEra,foes,cast,fits,parts,shapeOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyPlanes=api;
})(typeof window!=='undefined'?window:globalThis);
