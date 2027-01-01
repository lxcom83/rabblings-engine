/* Rabblings Engine: Red Baron 3D, the original's own saved pilots (campaign\campgnNN.dat), read into our career and
   written back so the original loads them. Our own code; the layout is in redbaron/FORMATS.md ("The original's pilot
   file"). Nothing of a pilot's file is kept but in the player's own browser.
     RabRBCampgn.read(bytes) -> {bytes, day, started, at, end, pilot, others: [records of the squadron pilots and aces]}
     RabRBCampgn.toCareer(W, file, K) -> a pilot of ours (rbcareer.js), with the file itself kept (pilot.original) so it
                                    can be written back; null when the file is not one
     RabRBCampgn.write(pilot, C) -> the pilot as the original's file: his own file with his record, the date and the time
                                    put back; byte for byte the same file when nothing has changed; null for a pilot
                                    begun here (the original's file holds a whole war's state we do not make)
   No page in it. */
(function(root){
'use strict';
const PILOT_AT=0xc88,DAY_AT=0xc80,START_AT=0x108;   /* (certain, read from files the original wrote under Wine) */
const b64=u=>{if(typeof Buffer!=='undefined')return Buffer.from(u).toString('base64');let s='';for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s);};
const unb64=s=>{if(typeof Buffer!=='undefined')return new Uint8Array(Buffer.from(s,'base64'));const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u;};
const name=(b,o,l)=>{let s='';for(let i=o;i<o+l&&b[i]&&b[i]!==42;i++)s+=String.fromCharCode(b[i]);return s.trim();};
/* a pilot's record (the program's 0x4e69b0; FORMATS.md "Single missions", the pilot record): in a career the hours, the
   points and the conduct are floats */
function rec(b,o){const v=new DataView(b.buffer,b.byteOffset,b.byteLength),U=k=>v.getUint32(k,true),F=k=>v.getFloat32(k,true),p={at:o};
  p.no=U(o);p.nation=U(o+8);p.skills=[0,1,2,3,4].map(i=>U(o+12+4*i));p.surname=name(b,o+32,26);p.first=name(b,o+58,21);let q=o+79;
  p.kind=U(q);p.enlisted=U(q+4);q+=8+39;p.squadron=U(q);p.rank=b[q+4];p.hoursAt=q+5;p.hours=F(q+5);q+=9;
  const list=()=>{const n=U(q);if(n>2000)throw new Error('not a pilot');q+=4;const l=[];for(let i=0;i<n;i++){l.push([U(q),U(q+4),U(q+8),U(q+12)]);q+=16;}return l;};
  p.listAt=q;p.victories=list();p.medals=list();p.tailAt=q;p.fame=F(q+8);p.points=F(q+12);p.last=U(q+16);p.conduct=F(q+20);p.status=b[q+28];p.end=q+29;
  return p;}
function read(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(b.length<PILOT_AT+120)return null;const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  let pilot;try{pilot=rec(b,PILOT_AT);}catch(e){return null;}if(pilot.nation>3||!pilot.surname)return null;
  const others=[];for(let o=pilot.end;o+120<b.length;o++){/* the other pilots: a record whose names are padded with '*' */
    if(b[o+32]<65||b[o+57]!==42&&b[o+57]!==0&&!(b[o+57]>=32))continue;let ok=true;for(let i=0;i<26&&ok;i++){const c=b[o+32+i];if(c===42)break;if(c<32||c>126)ok=false;}if(!ok)continue;
    if(v.getUint32(o+8,true)>3)continue;try{const r=rec(b,o);if(r.surname&&r.end<=b.length&&r.rank<10){others.push(r);o=r.end-1;}}catch(e){}}
  return {bytes:b,day:v.getUint32(DAY_AT,true),started:v.getUint32(START_AT,true),pilot,others};}

/* ---------- into our career ---------- */
const JD=2440587;   /* (certain) the game's day numbers less ours (rbcampaign.js fromJulian) */
const STATUS=['active',null,null,null,null,null,'killed','maimed','pow','prison','executed'];
function toCareer(W,f,K){if(!f||!f.pilot)return null;const C=root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null),P=f.pilot,nation=K.NATIONS[P.nation]||'british';
  const day=d=>C.day(d[2],d[0],d[1]);
  const p=K.create(W,{first:P.first,surname:P.surname,nation,day:P.enlisted-JD,squadron:P.squadron,rank:P.rank});
  Object.assign(p,{squadron:P.squadron,rank:P.rank,enlisted:P.enlisted-JD,day:f.day-JD,hours:P.hours,points:Math.round(P.points),conduct:Math.round(P.conduct),last:P.last,
    victories:P.victories.map(x=>({day:day(x),plane:x[3]})),medals:P.medals.map(x=>({day:day(x),medal:x[3]})),status:STATUS[P.status]||'active',missions:P.victories.length?p.missions:0});
  p.log=[{day:p.day,text:'Brought in from the original game\'s own pilot file.'}];
  const sq=W.sq.get(P.squadron);p.roster={squadron:P.squadron,pilots:f.others.filter(o=>o.squadron===P.squadron&&o.no!==P.no).map(o=>({no:o.kind===2||o.kind===1?'a'+o.no:'o'+o.no,ace:o.kind===2||o.kind===1?{no:o.no}:null,name:(o.first+' '+o.surname).trim(),rank:o.rank,kills:o.victories.length,victories:[],missions:0,status:'active',joined:p.day}))};
  if(!sq)p.squadron=P.squadron;p.original={file:b64(f.bytes),no:P.no};p.next=K.next(W,p);return p;}

/* ---------- back into the original's file ---------- */
function write(p){if(!p||!p.original)return null;const C=root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null);
  const b=unb64(p.original.file),f=read(b);if(!f)return null;const P=f.pilot,v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const same=(x,y)=>Math.abs(x-y)<.5;const date=d=>{const t=C.dateOf(d);return [t.m,t.d,t.y];};
  /* the parts of his record that change, each written only when ours differs, so an unchanged pilot is the same file */
  const st=STATUS.indexOf(p.status);v.setUint32(DAY_AT,p.day+JD,true);
  if(P.rank!==p.rank)b[P.hoursAt-1]=p.rank;if(P.squadron!==p.squadron)v.setUint32(P.hoursAt-5,p.squadron,true);
  if(!same(P.hours,p.hours))v.setFloat32(P.hoursAt,p.hours,true);
  const tail=P.tailAt;if(!same(P.points,p.points))v.setFloat32(tail+12,p.points,true);if(P.last!==p.last)v.setUint32(tail+16,p.last|0,true);
  if(!same(P.conduct,p.conduct))v.setFloat32(tail+20,p.conduct,true);if(st>=0&&(STATUS[P.status]||'active')!==p.status)b[tail+28]=st;   /* a status we have no name for (1 to 5) is kept as the file had it */
  /* the lists of victories and medals: kept as they were for those he had, new ones added at the end */
  const vic=P.victories.slice(),med=P.medals.slice();for(const x of p.victories.slice(vic.length))vic.push([...date(x.day),x.plane|0]);for(const x of p.medals.slice(med.length))med.push([...date(x.day),x.medal|0]);
  if(vic.length===P.victories.length&&med.length===P.medals.length)return b;
  const L=[];const u=x=>{L.push(x&255,(x>>>8)&255,(x>>>16)&255,(x>>>24)&255);};for(const l of [vic,med]){u(l.length);for(const e of l)for(const x of e)u(x);}
  const out=new Uint8Array(b.length-(tail-P.listAt)+L.length);out.set(b.subarray(0,P.listAt),0);out.set(L,P.listAt);out.set(b.subarray(tail),P.listAt+L.length);return out;}

const api={read,toCareer,write,PILOT_AT,DAY_AT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBCampgn=api;
})(typeof window!=='undefined'?window:globalThis);
