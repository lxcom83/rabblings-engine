/* Rabblings Engine, shared by the flight games: a roster that changes with the date. Our own code and our own table
   (data/ww1-roster.json, written from published histories: docs/WW1-ROSTER.md lists the sources).

     RabRoster.use(data)                 the table to use (in node data/ww1-roster.json is read by itself)
     RabRoster.at(nation, date)          the types that nation flew at the front that month: [{...type, from, to}]
                                         nation: 'GB' | 'FR' | 'DE' | 'US' | 'BE' (or null for every nation); date: '1917-06',
                                         a Date, or {year, month}
     RabRoster.flying(date, o)           every type in service that month, o: {role, side, nation, flyable (only those with a model)}
     RabRoster.type(id) / nation(id)     one type or one nation from the table
     RabRoster.squadron(id, date)        a squadron and the type it flew that month ({...squadron, type})
     RabRoster.squadrons(nation, date)   the squadrons of a nation that existed that month, each with its type then
     RabRoster.sideOf(nation)            'blue' (the Allies) or 'red' (Germany)
     RabRoster.nationsAt(date)           the nations at the front that month
     RabRoster.month(date)               a date as months since January 1914 (1914-01 is 0), for comparing;  label(date) 'June 1918'
   A type with no model ("model": null) is in the table for briefings and lists; a game only flies or shows in the air
   the ones with a model (model: an id in flight/planes.js). */
(function(root){
'use strict';
let D=null;
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function month(d){if(d==null)return NaN;if(typeof d==='number')return d;if(d instanceof Date)return (d.getFullYear()-1914)*12+d.getMonth();
  if(typeof d==='object')return (d.year-1914)*12+((d.month||1)-1);const m=/^(\d{4})-(\d{1,2})/.exec(String(d));return m?(+m[1]-1914)*12+(+m[2]-1):NaN;}
const ym=n=>{const y=1914+Math.floor(n/12),m=n-(y-1914)*12+1;return y+'-'+(m<10?'0':'')+m;};
const label=d=>{const n=month(d),y=1914+Math.floor(n/12);return MONTHS[n-(y-1914)*12]+' '+y;};
function use(data){D=data;return api;}
function need(){if(D)return D;if(typeof require!=='undefined'){try{D=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'..','data','ww1-roster.json'),'utf8'));return D;}catch(e){}}
  throw new Error('RabRoster: no table loaded (RabRoster.use(data) with data/ww1-roster.json).');}
const type=id=>need().types.find(t=>t.id===id)||null;
const nation=id=>need().nations.find(n=>n.id===id)||null;
const sideOf=id=>{const n=nation(id);return n?n.side:null;};
const inRange=(r,n)=>r&&month(r[0])<=n&&n<=month(r[1]);
function at(nat,date){const n=month(date),out=[];
  for(const t of need().types)for(const [k,r] of Object.entries(t.service))if((!nat||k===nat)&&inRange(r,n)&&!out.some(o=>o.id===t.id&&o.nation===k))out.push(Object.assign({},t,{nation:k,from:r[0],to:r[1]}));
  return out;}
const rolesOf=t=>t.roles||[t.role];
function flying(date,o){o=o||{};let L=at(o.nation||null,date);
  if(o.side)L=L.filter(t=>sideOf(t.nation)===o.side);if(o.role)L=L.filter(t=>rolesOf(t).includes(o.role));if(o.flyable)L=L.filter(t=>t.model);
  const seen=new Set();return L.filter(t=>!seen.has(t.id)&&seen.add(t.id));}
function squadron(id,date){const s=need().squadrons.find(q=>q.id===id);if(!s)return null;const n=month(date);let ty=null;for(const [f,t] of s.types)if(month(f)<=n)ty=t;return Object.assign({},s,{type:ty});}
const squadrons=(nat,date)=>need().squadrons.filter(s=>s.nation===nat).map(s=>squadron(s.id,date)).filter(s=>s.type);
const nationsAt=date=>{const n=month(date);return need().nations.filter(x=>month(x.from)<=n&&n<=month(x.to));};
const api={use,at,flying,type,nation,squadron,squadrons,sideOf,nationsAt,month,ym,label,rolesOf,MONTHS,get data(){return need();}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRoster=api;
})(typeof window!=='undefined'?window:globalThis);
