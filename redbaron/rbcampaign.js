/* Rabblings Engine: Red Baron 3D, the game's campaign data, read from the player's own files. Our own code.

     RabRBCampaign.strings(bytes)     a string table (mission.dat, briefstr.dat, debrfstr.dat, entystrs.dat ...): Map id -> text
     RabRBCampaign.squadrons(bytes)   SQUADRON.DAT: every squadron with its role, nation, quality, aerodromes and planes by date
     RabRBCampaign.pilots(bytes)      PILOTS.DAT: the aces, with their skills, squadrons, ranks, victories and medals by date
     RabRBCampaign.divisions(bytes)   brigade0.dat to brigade3.dat: the divisions holding the front on maps 0 to 3
     RabRBCampaign.offensives(bytes)  offense.dat: the great offensives, by map, dates and attacking nation
     RabRBCampaign.single(bytes)      a single mission's .DSC (the Single folder, where the shell saves them): {text, kind, squadron, name}
     RabRBCampaign.service(bytes)     alliedac.dat, germanac.dat: when each plane was at the front
     RabRBCampaign.objects(bytes)     OBJDAT.DAT: every plane's and ground object's strength and hit boxes (feet)
     RabRBCampaign.day(y,m,d)         a date as a whole day number, for comparing; fromJulian(jd) the same from a Julian day
     RabRBCampaign.at(world, day, map) which squadrons are based on a map on a day, with the planes they flew then

   Layouts as read from the files are written up in redbaron/FORMATS.md. Nothing of the game is kept in the repository. */
(function(root){
'use strict';
const asB=b=>b instanceof Uint8Array?b:new Uint8Array(b),dv=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const NATION=['german','french','british','american'],ROLE=['bomber','fighter','recon','bomber and recon'],QUALITY=['novice','junior','veteran','ace','elite'];
/* the dated tables: 20 bytes of date and time, u16 count, u16 record size; the records start at byte 100 */
function records(bytes){const b=asB(bytes),v=dv(b),n=v.getUint16(20,true),size=v.getUint16(22,true),out=[];for(let r=0;r<n&&100+(r+1)*size<=b.length;r++)out.push(b.subarray(100+r*size,100+(r+1)*size));return out;}
const text=(b,o,end,stop)=>{let s='';for(let i=o;i<end&&b[i]&&b[i]!==stop;i++)s+=String.fromCharCode(b[i]);return s;};
function strings(bytes){const m=new Map();for(const r of records(bytes)){const v=dv(r);m.set(v.getUint32(0,true),text(r,4,r.length).trim());}return m;}
const day=(y,m,d)=>Math.round(Date.UTC(y,m-1,d)/864e5),fromJulian=jd=>jd-2440587,   /* (game) the game's day numbers are the Julian day at the day's start, one less than the astronomers' noon number: a mission the original's builder saves for 1 June 1918 holds 2421745 (run under Wine) */   /* day 0 is 1 January 1970 */
  dateOf=n=>{const t=new Date(n*864e5);return {y:t.getUTCFullYear(),m:t.getUTCMonth()+1,d:t.getUTCDate()};},
  MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'],
  dateText=n=>{const t=dateOf(n);return t.d+' '+MONTHS[t.m-1]+' '+t.y;};
/* SQUADRON.DAT (in the game's Data folder, not in a VOL): one record after another, no header. A record: the name in 40
   bytes padded with '*', u32 id (its place in snames.dat), u32 role, u32 nation, u32 quality, u32 count of moves, each
   move 4 u32 (aerodrome id, month, day, year: the aerodrome it moved to that day), u32 count of planes, each 7 u32 (plane,
   month, day, year from, month, day, year to). */
function squadrons(bytes){const b=asB(bytes),v=dv(b),out=[];let o=0;const U=()=>{const x=v.getUint32(o,true);o+=4;return x;};
  while(o+60<=b.length){const name=text(b,o,o+40,42).trim();o+=40;const id=U(),role=U(),nation=U(),quality=U(),nm=U();if(nm>100)break;
    const bases=[];for(let i=0;i<nm;i++){const aero=U(),m=U(),d=U(),y=U();bases.push({aero,day:day(y,m,d)});}
    const np=U();if(np>100)break;const planes=[];for(let i=0;i<np;i++){const plane=U(),m=U(),d=U(),y=U(),m2=U(),d2=U(),y2=U();planes.push({plane,from:day(y,m,d),to:day(y2,m2,d2)});}
    out.push({name,id,role:ROLE[role]||'?',roleNo:role,nation:NATION[nation]||'?',side:nation?'allied':'german',quality:QUALITY[quality]||'?',qualityNo:quality,bases,planes});}
  return out;}
/* PILOTS.DAT: the aces, one after another. u32 nation, five u32 skills (20,000 to 98,000), surname in 26 bytes and first
   names in 21, padded with '*'; then four lists, each a u32 count and that many 4 x u32: postings (month, day, year,
   squadron id, 255 for leaving the front), ranks (month, day, year, rank), victories (month, day, year, the plane shot
   down) and medals (month, day, year, medal); then u32 the ace's number and u32 0. Fonck's 75 and Richthofen's 80 are there. */
function pilots(bytes){const b=asB(bytes),v=dv(b),out=[];let o=8;const U=()=>{const x=o+4<=b.length?v.getUint32(o,true):0;o+=4;return x;};
  while(o+24+47<=b.length){const nation=U(),skills=[U(),U(),U(),U(),U()],surname=text(b,o,o+26,42).trim(),first=text(b,o+26,o+47,42).trim();o+=47;
    if(nation>3||!surname)break;
    const list=()=>{const n=U(),l=[];if(n>400)return null;for(let i=0;i<n;i++){const m=U(),d=U(),y=U(),x=U();l.push({day:day(y,m,d),x});}return l;};
    const post=list(),ranks=list(),kills=list(),medals=list();if(!post||!ranks||!kills||!medals)break;const no=U();U();
    out.push({nation:NATION[nation],side:nation?'allied':'german',skills,surname,first,name:(first+' '+surname).trim(),no,
      postings:post.map(p=>({day:p.day,squadron:p.x===255?null:p.x})),ranks:ranks.map(r=>({day:r.day,rank:r.x})),kills:kills.map(k=>({day:k.day,plane:k.x})),medals:medals.map(m=>({day:m.day,medal:m.x}))});}
  return out;}
/* brigade0.dat to brigade3.dat: the divisions on the front, records of 63 bytes as the landmarks': u32 id, u8 number (its
   layout: lo01 NN 00, its positions in the line), u8 0,
   u8 nation, float latitude, float longitude, float ground height (feet), float 0, the name */
function divisions(bytes){return records(bytes).map(r=>{const v=dv(r);return {id:v.getUint32(0,true),layout:r[4],nation:NATION[r[6]]||'?',side:r[6]?'allied':'german',lat:v.getFloat32(7,true),lon:v.getFloat32(11,true),height:v.getFloat32(15,true),name:text(r,23,r.length).trim()};});}
/* offense.dat: 41 records of 4 i32: the map (0 the Marne, 1 Flanders, 2 Verdun, 3 Alsace), first and last Julian day, the
   attacking nation. Verdun in 1916 by the Germans, the Somme, Arras, Third Ypres and Cambrai by the British are there. */
function offensives(bytes){return records(bytes).map(r=>{const v=dv(r);return {map:v.getInt32(0,true),from:fromJulian(v.getInt32(4,true)),to:fromJulian(v.getInt32(8,true)),nation:NATION[v.getInt32(12,true)]||'?'};});}
/* alliedac.dat and germanac.dat: records of 3 i32: the plane, the first and last Julian day it was at the front */
function service(bytes){return records(bytes).map(r=>{const v=dv(r);return {plane:v.getInt32(0,true),from:fromJulian(v.getInt32(4,true)),to:fromJulian(v.getInt32(8,true))};});}
/* OBJDAT.DAT: 194 records of 100 bytes: u32 shape class and number (planes are class 3, ground objects 4 to 9), i32
   strength (the damage it takes: soldiers 100, a truck 1,000, a balloon 2,000, a hangar 7,000 to 9,000, a factory 15,000),
   then six floats, a box in feet (x, y, z least; x, y, z most). A shape made of parts has a record for each part. */
function objects(bytes){const by=new Map(),list=[];for(const r of records(bytes)){const v=dv(r),F=o=>v.getFloat32(o,true),cls=v.getUint32(0,true),no=v.getUint32(4,true),strength=v.getInt32(8,true),box=[F(16),F(20),F(24),F(28),F(32),F(36)];
  const e={cls,no,strength,box};list.push(e);const k=cls*256+no,o=by.get(k);
  if(!o)by.set(k,{cls,no,strength,box:box.slice(),parts:1});else{o.parts++;for(let i=0;i<3;i++){o.box[i]=Math.min(o.box[i],box[i]);o.box[i+3]=Math.max(o.box[i+3],box[i+3]);}}}
  return {list,get:(cls,no)=>by.get(cls*256+no)||null};}
/* which squadrons are on a map on a day: each squadron's aerodrome then (its last move on or before the day) when that
   aerodrome is a landmark of the map, with the planes it flew that day. world: {squadrons, aerodromes: Map id -> landmark} */
function baseOn(sq,d){let b=null;for(const m of sq.bases)if(m.day<=d&&(!b||m.day>=b.day))b=m;return b&&b.aero;}
function planesOn(sq,d){return sq.planes.filter(p=>p.from<=d&&d<=p.to).map(p=>p.plane);}
function at(world,d){const out=[];for(const sq of world.squadrons){const a=baseOn(sq,d),lm=a!=null&&world.aerodromes.get(a);if(!lm)continue;const planes=planesOn(sq,d);if(planes.length)out.push({sq,aerodrome:lm,planes});}return out;}
/* a single mission's description (Single/NAME.DSC, 152 bytes): its words (128 bytes, ending at the first return or 0:
   the shell writes into a used buffer, so what follows is old text), u32 the mission type (briefstr.dat 300 + type), u32
   the squadron (its SQUADRON.DAT id), the mission's own name (16 bytes, ending in 0). Its .MIS and .DAT are not read yet. */
function single(bytes){const b=asB(bytes);if(b.length<152)throw new Error('This single mission\'s description is too short.');const v=dv(b);
  let e=0;while(e<128&&b[e]&&b[e]!==13)e++;const nm=text(b,136,152,0).replace(/\0[\s\S]*$/,'').trim();
  return {text:text(b,0,e,0).trim(),kind:v.getUint32(128,true),squadron:v.getUint32(132,true),name:nm};}
/* a day as the game's boards and letters write it, "May 8, 1917": the month's word from debrfstr/abrevstr's own list (1000 and on) */
const longDate=(day,words)=>{const t=dateOf(day);return (words&&words.get(1000+t.m-1)||dateText(day).split(' ')[1]||'')+' '+t.d+', '+t.y;};
const api={longDate,single,records,strings,squadrons,pilots,divisions,offensives,service,objects,day,fromJulian,dateOf,dateText,baseOn,planesOn,at,NATION,ROLE,QUALITY};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBCampaign=api;
})(typeof window!=='undefined'?window:globalThis);
