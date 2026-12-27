/* Rabblings Engine: Red Baron 3D, what the game's own files and program say about the sky, the season, the hour, the
   formations and a mission's grade, for the shared flight parts (flight/airfield.js, flightplan.js, daylight.js). Our own
   code; every table is read from the player's own copy, the rules are rulesets/redbaron/sky.yaml (FORMATS.md, "Weather,
   season and the hour", "Formations", "Grading a single mission").

     RabRBSim.check(sky)                   what is wrong with a sky.yaml (a list of plain sentences; empty when right)
     RabRBSim.formations(bytes)            FORMATNS.DAT -> [{name, min, max, usual, even, slots: [{ref, bearing, elev, dist}]}]
                                           in the program's order (briefstr.dat 500 + number names each)
     RabRBSim.slots(forms, number, n, sky) where the planes of a flight of n keep station in formation number (metres,
                                           flight/fight.js slots), or null when there is no such formation
     RabRBSim.ratings(shell)               the five rating tables from rbshell.vol (shell(name) -> bytes): [{id, lost,
                                           achieved, rows}] as career.yaml keeps them
     RabRBSim.TABLE                        which table rates each mission type (0x46c280)
     RabRBSim.grade(tables, type, o, losses)  a mission's result by the game's table for its type: -1 failed .. 2 excellent,
                                           or null for a type the game does not rate. o: {flight (each plane's share
                                           lost), kills (the flight's), lostShare (the place defended), achieved (attack,
                                           escort), reached, onTime}; losses: career.yaml's losses
     RabRBSim.season(sky, day)             the season of a day (rbcampaign.js day number): {id, ground}
     RabRBSim.weather(sky, state)          a weather state's entry, the nearest there is
     RabRBSim.conditions({sky, day, hour, weather, sun})  everything a flight is flown in: {day, hour, season, ground,
                                           weather (state), w (its entry), sunrise, sunset, clouds (the layout rules)} */
(function(root){
'use strict';
const C=()=>root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null);
const FORMATIONS=['echelon right','echelon left','vee','diamond','wedge','delta','vic','javelin','javelin 2','in trail','wall','strafe','stinger','fluid 4','escort','escort 2','vic stack up'];
const num=x=>typeof x==='number'&&isFinite(x),list=Array.isArray;
function check(s){const bad=[];if(!s||typeof s!=='object')return ['sky.yaml is empty.'];
  if(!list(s.weather)||!s.weather.length||!s.weather.every(w=>w&&num(w.id)&&list(w.layers)&&w.layers.every(num)&&list(w.haze)&&w.haze.length===2))bad.push('weather needs entries with id, layers and haze (two figures).');
  const c=s.clouds;if(!c||!['grid','cell','none_under','always_from','one_under','two_under','jitter','size'].every(k=>num(c[k])))bad.push('clouds needs grid, cell, none_under, always_from, one_under, two_under, jitter and size.');
  if(!list(s.seasons)||!s.seasons.every(x=>x&&x.id&&list(x.to)&&x.to.length===2&&/^[sfw]$/.test(x.ground)))bad.push('seasons needs entries with id, to (month, day) and ground (s, f or w).');
  if(!s.formations||!list(s.formations.spacings)||!num(s.formations.use))bad.push('formations needs spacings and use.');
  if(!s.airfield||!['stagger','climb','gate','gate_step'].every(k=>num(s.airfield[k])))bad.push('airfield needs stagger, climb, gate and gate_step.');
  return bad;}
/* FORMATNS.DAT (0x4d1860): a dated table, u16 count at 20 and u16 record size at 22, records from byte 100. A record: u8 the
   fewest planes, u8 the most, u8 (0x4d16e0 reads it: unknown), u8 1 when only an even step from the fewest will do
   (0x4d1690); then eleven entries of 13 bytes for the second plane on: u8 the plane it keeps station on (1 the leader;
   the program keeps it less one), float bearing from that plane's nose (degrees), float elevation (degrees), float
   distance (feet: 0x42b893 multiplies by 8, the map's units to the foot). */
function formations(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(b.length<104)throw new Error('FORMATNS.DAT is too short.');const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const n=v.getUint16(20,true),sz=v.getUint16(22,true);if(sz<4+11*13||100+n*sz>b.length||n>64)throw new Error('FORMATNS.DAT is not laid out as expected.');
  const out=[];for(let r=0;r<n;r++){const o=100+r*sz,F={no:r,name:FORMATIONS[r]||('formation '+r),min:b[o],max:b[o+1],usual:b[o+2],even:b[o+3]===1,slots:[]};
    for(let i=0;i<11;i++){const e=o+4+i*13,ref=b[e],x=v.getFloat32(e+1,true),y=v.getFloat32(e+5,true),z=v.getFloat32(e+9,true);if(!ref&&!x&&!y&&!z)break;F.slots.push({ref:Math.max(0,ref-1),bearing:x,elev:y,dist:z});}
    out.push(F);}
  return out;}
function slots(forms,number,n,sky){const F=forms&&forms[number];if(!F)return null;const P=root.RabFlyPlan||(typeof require!=='undefined'?require('../flight/flightplan.js'):null);
  const fo=sky&&sky.formations,k=fo?fo.spacings[fo.use]||1:1;return P.slots(F,n,{unit:.3048,spacing:k});}
/* the rating tables (rbshell.vol): a dated table of 12 records of 48 bytes from byte 100, 12 floats each: the first a
   marker and the eleven figures for the flight's losses, each after it a figure for what was achieved and its eleven
   results (0x46d6c0) */
const TABLES={attack:'mrattack.dat',patrol:'mrpatrol.dat',escort:'mrescort.dat',defence:'mrdefens.dat',support:'mrsuppor.dat'};
function ratings(shell){const out=[];for(const [id,f] of Object.entries(TABLES)){const b=shell(f);if(!b||b.length<100+12*48)continue;const v=new DataView(b.buffer,b.byteOffset,b.byteLength),F=(r,i)=>v.getFloat32(100+r*48+i*4,true);
    const lost=[];for(let i=1;i<12;i++)lost.push(F(0,i));const achieved=[],rows=[];for(let r=1;r<12;r++){achieved.push(F(r,0));const row=[];for(let i=1;i<12;i++)row.push(F(r,i));rows.push(row);}
    out.push({id,lost,achieved,rows});}
  return out;}
/* which table each type (briefstr.dat 300 + type) is rated by (0x46c280): bombing (0), reconnaissance (1) and artillery
   spotting (3) by none */
const TABLE={2:'attack',6:'attack',4:'defence',8:'defence',9:'defence',5:'patrol',12:'patrol',13:'patrol',7:'escort',10:'support',11:'support'};
const firstAtOrOver=(a,v)=>{let i=0;while(i<a.length-1&&a[i]<v)i++;return i;};
/* how much of the flight was lost (0x46d030): career.yaml's losses (rbcareer.js lossShare is the same rule) */
function lossShare(L,f){let sum=0;f.forEach(s=>{sum+=s>=1?1:s>=L.half_from?L.badly:0;});return f.length<L.small_flight&&sum<L.small_under?sum/L.small_flight:sum/Math.max(1,f.length);}
/* the flight's kills against its losses (0x46d8f0): a plane destroyed or wholly hit counts one lost, one half hit a half;
   with none lost, twice the kills; with neither, one */
function killRatio(f,kills){let lost=0;for(const s of f)lost+=s>=1?1:s>=.5?.5:0;return lost>0?kills/lost:kills>0?kills*2:1;}
function grade(tables,type,o,L){const id=TABLE[type];if(!id)return null;const T=(tables||[]).find(t=>t.id===id);if(!T)return null;const f=o.flight&&o.flight.length?o.flight:[0];
  L=L||{half_from:.5,badly:.5,small_flight:3,small_under:1.25};
  if((id==='attack'||id==='escort')&&o.reached===false)return -1;   /* the target never come near (0x46c140, 0x46ca40) */
  if((id==='defence'||id==='support')&&(o.reached===false||o.onTime===false))return -1;   /* not there, or not in time (0x46c140 with ten minutes) */
  let row,col;
  if(id==='defence'){row=+o.lostShare||0;col=killRatio(f,o.kills|0);}   /* the place defended, lost (reading), against the kill ratio */
  else if(id==='support'||id==='patrol'){row=o.kills|0;col=lossShare(L,f);}
  else{row=+o.achieved||0;col=lossShare(L,f);}
  return T.rows[firstAtOrOver(T.achieved,row)][firstAtOrOver(T.lost,col)];}
function season(sky,day){const t=C().dateOf(day),S=sky.seasons;for(const s of S)if(t.m<s.to[0]||(t.m===s.to[0]&&t.d<s.to[1]))return s;return S[S.length-1];}
function weather(sky,state){const W=sky.weather;let b=W[0];for(const w of W)if(Math.abs(w.id-state)<Math.abs(b.id-state))b=w;return b;}
/* sun: the career's seasons (career.yaml days.seasons: sunrise and sunset by the hour) */
function conditions(o){const sky=o.sky,s=season(sky,o.day),st=Math.max(0,Math.min(5,o.weather|0));let sunrise=6,sunset=18;
  if(o.sun&&o.sun.length){const t=C().dateOf(o.day);for(const x of o.sun)if(t.m<x.to[0]||(t.m===x.to[0]&&t.d<x.to[1])){sunrise=x.sunrise;sunset=x.sunset;break;}}
  return {day:o.day,hour:o.hour,season:s.id==='midwinter'?'winter':s.id,ground:s.ground,weather:st,w:weather(sky,st),sunrise,sunset,twilight:sky.daylight?sky.daylight.twilight:1,clouds:sky.clouds};}
const api={check,formations,slots,ratings,TABLE,TABLES,grade,killRatio,lossShare,season,weather,conditions,FORMATIONS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBSim=api;
})(typeof window!=='undefined'?window:globalThis);
