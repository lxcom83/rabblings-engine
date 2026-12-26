/* Rabblings Engine, shared by the flight games: our own table of aircraft. Our own code; no game's files or data.
   Every figure here is a PUBLISHED historical one (makers' and test establishments' figures as given in the usual
   reference books), rounded, not taken from any game. Where the books differ (they do, by mark and engine and load),
   one common figure is used and the mark is named. The spec part is what flight/plane.js (RabFlyPlane.plane) flies by.

     RabFlyPlanes.list                 the aircraft, each {id, name, side, model, figures, spec}
     RabFlyPlanes.get(id)              one of them, or null
     RabFlyPlanes.spec(id)             the spec for RabFlyPlane.plane (a fresh copy)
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
const list=[
  {id:'spitfire-ix',name:'Supermarine Spitfire IX',short:'Spitfire IX',side:'blue',model:'supermarine-spitfire-ix',
    /* the LF IX with the Merlin 66, 1944 */
    figures:{span:11.23,length:9.47,wingArea:22.48,empty:2545,loaded:3400,power:1720,engine:'Rolls-Royce Merlin 66, V-12, two-stage supercharger',
      top:650,topAt:6400,seaLevelSpeed:541,cruise:520,climb:23.9,ceiling:12900,stall:140,range:700,
      guns:'2 x 20 mm Hispano cannon, 4 x 0.303 in Browning machine guns'},
    feel:{roll:1.05,pitch:1.15,yaw:1,dihedral:6,gear:1.55,groundAngle:12,torque:.6}},
  {id:'bf109g',name:'Messerschmitt Bf 109G',short:'Bf 109G',side:'red',model:'messerschmitt-bf109g',
    /* the G-6 with the DB 605A, 1943 */
    figures:{span:9.92,length:9.02,wingArea:16.05,empty:2247,loaded:3148,power:1455,engine:'Daimler-Benz DB 605A, inverted V-12, single-stage supercharger',
      top:630,topAt:6600,seaLevelSpeed:510,cruise:500,climb:17,ceiling:11750,stall:160,range:850,
      guns:'1 x 20 mm MG 151/20 cannon through the propeller hub, 2 x 13 mm MG 131 machine guns'},
    feel:{roll:.95,pitch:1,yaw:1,dihedral:6.5,gear:1.45,groundAngle:12,torque:.6}}];
for(const p of list)p.spec=specOf(p.figures,p.feel);
const get=id=>list.find(p=>p.id===id)||null;
const spec=id=>{const p=get(id);return p?Object.assign({},p.spec):null;};
const api={list,get,spec,specOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyPlanes=api;
})(typeof window!=='undefined'?window:globalThis);
