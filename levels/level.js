/* Rabblings Engine: the Rabblings level format (rabblings-level/1), read, checked and written. Our own code, no game's.
   The layout and the reasons for it are in docs/LEVEL-FORMAT.md. Nothing here belongs to any one game: a flight game,
   a walking game, a game of tanks, walkers or boats can all read the same file.

     RabLevel.parse(text)            -> a level, its grids decoded (JSON, or YAML when mod/yaml.js is loaded)
     RabLevel.read(object)           -> the same from an object already parsed (grids decoded, defaults filled in)
     RabLevel.stringify(level, o)    -> the text to save: JSON, the big grids packed, one place or object to a line (o.step: the heights to 0.1 m)
     RabLevel.validate(level)        -> [] or a list of problems, each 'where: what is wrong', in plain words
     RabLevel.load(url)              -> Promise of a level, fetched;  RabLevel.fromFile(file) -> Promise, from a file chosen
     RabLevel.heightAt(level, x, y)  metres at map place x east, y north (between the corners, as two triangles a cell)
     RabLevel.typeAt(level, x, y)    the land type's name there;  RabLevel.waterAt(level, x, y) is it under water
     RabLevel.find(level, id)        a place, point, area or object by its id;  RabLevel.world(x, y, h) -> [x, h, -y]
     RabLevel.encode / decode        the grid packings on their own:  'delta' (whole numbers, each the change from the one
                                     before, zigzagged and written 7 bits a byte, then base64), 'rle' (a run-length text) and 'list'
     RabLevel.TYPES                  the land types: grass, fields, forest, mud, water, snow, sand, concrete, town, rock
   Map places are metres: x east, y north, from the map's south-west corner (land.origin moves it). Heights are metres up
   (below sea level is negative, so a sea bed is a height too). A game's world is x east, y up, z south: world(x, y, h). */
(function(root){
'use strict';
const FORMAT='rabblings-level/1';
const TYPES=['grass','fields','forest','mud','water','snow','sand','concrete','town','rock'];
/* one letter each for the run-length text: short, and readable enough to see a forest in */
const LETTER={grass:'g',fields:'f',forest:'o',mud:'m',water:'w',snow:'n',sand:'s',concrete:'c',town:'t',rock:'r'};

/* ---------- base64 that works the same in node and the browser ---------- */
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function toB64(u){let s='';for(let i=0;i<u.length;i+=3){const a=u[i],b=i+1<u.length?u[i+1]:0,c=i+2<u.length?u[i+2]:0,n=a<<16|b<<8|c;
  s+=B64[n>>18&63]+B64[n>>12&63]+(i+1<u.length?B64[n>>6&63]:'=')+(i+2<u.length?B64[n&63]:'=');}return s;}
function fromB64(s){s=String(s).replace(/[^A-Za-z0-9+/]/g,'');const out=new Uint8Array(Math.floor(s.length*3/4));let o=0,acc=0,bits=0;
  for(let i=0;i<s.length;i++){acc=acc<<6|B64.indexOf(s[i]);bits+=6;if(bits>=8){bits-=8;if(o<out.length)out[o++]=acc>>bits&255;}}return out.subarray(0,o);}

/* ---------- the grid packings ---------- */
/* delta: smooth ground changes little from one corner to the next, so most changes fit in one byte */
function encodeDelta(values,step){const q=step||.1,bytes=[];let prev=0;
  for(let i=0;i<values.length;i++){const v=Math.round(values[i]/q);let d=v-prev;prev=v;let z=d<0?-2*d-1:2*d;   /* zigzag: small either way is small */
    while(z>=128){bytes.push(z%128|128);z=Math.floor(z/128);}bytes.push(z);}
  return toB64(Uint8Array.from(bytes));}
function decodeDelta(text,n,step){const q=step||.1,b=fromB64(text),out=new Float32Array(n);let p=0,v=0;
  for(let i=0;i<n;i++){let z=0,mul=1,c;do{if(p>=b.length)throw new Error('the packed grid ends early ('+i+' of '+n+')');c=b[p++];z+=(c&127)*mul;mul*=128;}while(c&128);
    v+=z%2?-(z+1)/2:z/2;out[i]=v*q;}
  return out;}
/* rle: runs of the same small number, as count and letter ('40g12f'), a count of 1 left out */
function encodeRle(values,letters){let s='',i=0;while(i<values.length){let j=i;while(j<values.length&&values[j]===values[i])j++;const n=j-i;s+=(n>1?n:'')+letters[values[i]];i=j;}return s;}
function decodeRle(text,n,letters){const out=new Uint8Array(n),re=/(\d*)([A-Za-z])/g;let m,p=0;const at={};for(let k=0;k<letters.length;k++)at[letters[k]]=k;
  while((m=re.exec(text))){const c=m[1]?+m[1]:1,k=at[m[2]];if(k===undefined)throw new Error('the letter '+m[2]+' is not one of the land types');for(let i=0;i<c&&p<n;i++)out[p++]=k;}
  if(p!==n)throw new Error('the run-length text holds '+p+' cells, not '+n);return out;}
function encode(values,how,o){o=o||{};if(how==='delta')return {encoding:'delta',step:o.step||.1,data:encodeDelta(values,o.step)};
  if(how==='rle')return {encoding:'rle',data:encodeRle(values,o.letters)};return {encoding:'list',data:Array.from(values)};}
function decode(g,n,o){o=o||{};if(Array.isArray(g))g={encoding:'list',data:g};if(!g||typeof g!=='object')throw new Error('no grid');
  if(g.encoding==='delta')return decodeDelta(g.data,n,g.step);
  if(g.encoding==='rle')return decodeRle(g.data,n,o.letters);
  if(g.encoding==='list'||!g.encoding){if(!Array.isArray(g.data)||g.data.length!==n)throw new Error('the list holds '+(g.data?g.data.length:0)+' values, not '+n);return o.bytes?Uint8Array.from(g.data):Float32Array.from(g.data);}
  throw new Error('unknown grid packing "'+g.encoding+'"');}

/* ---------- reading ---------- */
const lettersOf=names=>names.map(n=>LETTER[n]||String.fromCharCode(65+names.indexOf(n)));   /* a type of a game's own gets a capital */
/* the land's size: two whole numbers, and no more than MAX_SIDE cells a side (our own Vale is 400 by 400; a level's
   size sets how much the reader and the world builder must hold, whatever else is in the file). In words, or '' */
const MAX_SIDE=1024;
function sizeProblem(s,emptyOk){if(!Array.isArray(s)||s.length!==2||!s.every(v=>typeof v==='number'&&v>=0&&v%1===0)||(!emptyOk&&!(s[0]>0&&s[1]>0)))return 'should be [cells across, cells up], whole numbers';
  if(s[0]>MAX_SIDE||s[1]>MAX_SIDE)return 'is '+s[0]+' by '+s[1]+' cells; the most a level may have is '+MAX_SIDE+' a side';return '';}
function read(o){if(!o||typeof o!=='object')throw new Error('A level is an object.');const L=JSON.parse(JSON.stringify(o));
  for(const k of ['lines','places','objects','points','areas','scatter'])if(!Array.isArray(L[k]))L[k]=L[k]?[].concat(L[k]):[];
  if(L.land){const d=L.land;d.cell=+d.cell||100;d.origin=d.origin||[0,0];d.water=d.water==null?0:+d.water;
    const why=sizeProblem(d.size==null?[0,0]:d.size,true);if(why)throw new Error('This level cannot be opened: its land.size '+why+'.');   /* before any room is made for it: a few bytes of file may not ask for gigabytes */
    const [w,h]=d.size||[0,0],nc=(w+1)*(h+1),n=w*h;
    if(d.heights)d.heights=decode(d.heights,nc);else d.heights=new Float32Array(nc);
    const names=d.types&&d.types.names||TYPES;d.typeNames=names;
    d.types=d.types&&d.types.data!=null?decode(d.types,n,{letters:d.types.letters?d.types.letters.split(''):lettersOf(names),bytes:true}):new Uint8Array(n);}
  return L;}
function parse(text){text=String(text);const t=text.trim();let o;
  if(t[0]==='{')o=JSON.parse(t);else{const Y=root.RabYaml||(typeof require!=='undefined'?(()=>{try{return require('../mod/yaml.js');}catch(e){return null;}})():null);
    if(!Y||!Y.parse)throw new Error('This level is not JSON, and the YAML reader (mod/yaml.js) is not loaded.');o=Y.parse(text);}
  return read(o);}
/* ---------- writing: the grids packed, everything else as it is ---------- */
function stringify(L,o){o=o||{};const out={};for(const k of Object.keys(L))if(k!=='land')out[k]=L[k];
  if(L.land){const d=L.land,names=d.typeNames||TYPES;const land={};for(const k of Object.keys(d))if(!['heights','types','typeNames'].includes(k))land[k]=d[k];
    land.heights=encode(d.heights,'delta',{step:o.step||.1});land.types={encoding:'rle',names,data:encodeRle(d.types,lettersOf(names))};
    out.land=land;}
  /* the format line first, the land last: the rest is what people read */
  const order=['format','id','name','author','about','land'];const sorted={};for(const k of order)if(k in out&&k!=='land')sorted[k]=out[k];for(const k of Object.keys(out))if(!(k in sorted)&&k!=='land')sorted[k]=out[k];if(out.land)sorted.land=out.land;
  return pretty(sorted)+'\n';}
/* one entry of a list to a line, so a level reads (and shows in a diff) a place or an object at a time */
function pretty(v,ind){ind=ind||'';const IN=ind+' ';
  if(Array.isArray(v)){if(!v.length)return '[]';if(v.every(x=>x===null||typeof x!=='object'))return JSON.stringify(v);return '[\n'+v.map(x=>IN+JSON.stringify(x)).join(',\n')+'\n'+ind+']';}
  if(v&&typeof v==='object'){const k=Object.keys(v);if(!k.length)return '{}';return '{\n'+k.map(n=>IN+JSON.stringify(n)+': '+pretty(v[n],IN)).join(',\n')+'\n'+ind+'}';}
  return JSON.stringify(v);}

/* ---------- checking ---------- */
const num=v=>typeof v==='number'&&isFinite(v);
function validate(L){const bad=[],say=(w,m)=>bad.push(w+': '+m);
  if(!L||typeof L!=='object')return ['level: not an object'];
  if(L.format!==FORMAT)say('format','should be "'+FORMAT+'", not "'+L.format+'"');
  if(!L.id||typeof L.id!=='string')say('id','a level needs an id (a short name with no spaces)');
  if(!L.land&&!L.rooms)say('level','holds neither land nor rooms');
  if(L.land){const d=L.land,s=d.size;
    if(sizeProblem(s))say('land.size',sizeProblem(s));
    else{const nc=(s[0]+1)*(s[1]+1);if(!d.heights||d.heights.length!==nc)say('land.heights','should hold '+nc+' corners');
      else for(let i=0;i<d.heights.length;i++)if(!isFinite(d.heights[i])){say('land.heights','corner '+i+' is not a number');break;}
      if(!d.types||d.types.length!==s[0]*s[1])say('land.types','should hold '+s[0]*s[1]+' cells');
      else{const nt=(d.typeNames||TYPES).length;for(let i=0;i<d.types.length;i++)if(d.types[i]>=nt){say('land.types','cell '+i+' names no type');break;}}}
    if(!(d.cell>0))say('land.cell','should be the side of a cell in metres');if(!num(d.water))say('land.water','should be the water level in metres');}
  if(L.rooms){const r=L.rooms;if(!Array.isArray(r.maps)||!r.maps.length)say('rooms.maps','should be a list of the map editor\'s maps');
    else r.maps.forEach((m,i)=>{if(!m||m.format!=='rabblings-map/1')say('rooms.maps['+i+']','is not a rabblings-map/1 map');else if(!Array.isArray(m.storeys)||!m.storeys.length)say('rooms.maps['+i+']','has no storeys');});}
  const ids=new Map(),own=(list,name)=>list.forEach((e,i)=>{const w=name+'['+i+']'+(e&&e.id?' ('+e.id+')':'');if(!e||typeof e!=='object'){say(w,'is not an object');return;}
    if(e.id!=null){if(ids.has(e.id))say(w,'the id "'+e.id+'" is used twice');ids.set(e.id,e);}
    if(name!=='lines'&&name!=='scatter'&&(e.points==null||name!=='areas')&&!(num(e.x)&&num(e.y)))say(w,'needs a place: x and y in metres');
    if(e.kind==null||typeof e.kind!=='string')say(w,'needs a kind');return w;});
  const list=k=>Array.isArray(L[k])?L[k]:[];   /* a list left out is an empty one */
  for(const k of ['points','places','objects','areas','lines','scatter'])own(list(k),k);
  list('lines').forEach((l,i)=>{if(!Array.isArray(l.points)||l.points.length<2||l.points.some(p=>!Array.isArray(p)||!num(p[0])||!num(p[1])))say('lines['+i+']','needs two or more points, each [x, y]');});
  list('areas').forEach((a,i)=>{if(a.points){if(!Array.isArray(a.points)||a.points.length<3)say('areas['+i+']','an outline needs three or more points');}else if(!(a.r>0)&&!(a.w>0&&a.h>0))say('areas['+i+']','needs r (a circle), w and h (a rectangle) or points (an outline)');});
  list('places').forEach((p,i)=>{for(const [k,r] of (p.runways||[]).entries())if(!(r.length>0&&r.width>0&&num(r.heading)))say('places['+i+'].runways['+k+']','needs length, width and heading');});
  list('objects').forEach((o,i)=>{if(o.place&&!ids.has(o.place))say('objects['+i+']','its place "'+o.place+'" is not in the level');});
  return bad;}

/* ---------- asking the land ---------- */
function corner(d,i,j){const [w,h]=d.size;i=i<0?0:i>w?w:i;j=j<0?0:j>h?h:j;return d.heights[j*(w+1)+i];}
function heightAt(L,x,y){const d=L.land;if(!d)return 0;const fx=(x-d.origin[0])/d.cell,fy=(y-d.origin[1])/d.cell,[w,h]=d.size;
  const i=Math.max(0,Math.min(w-1,Math.floor(fx))),j=Math.max(0,Math.min(h-1,Math.floor(fy))),u=Math.max(0,Math.min(1,fx-i)),v=Math.max(0,Math.min(1,fy-j));
  const a=corner(d,i,j),b=corner(d,i+1,j),c=corner(d,i+1,j+1),e=corner(d,i,j+1);
  return u>=v?a+(b-a)*u+(c-b)*v:a+(c-e)*u+(e-a)*v;}   /* the diagonal from (i, j) to (i+1, j+1), as flight/land.js draws it */
function typeIndex(L,x,y){const d=L.land;if(!d)return -1;const [w,h]=d.size,i=Math.floor((x-d.origin[0])/d.cell),j=Math.floor((y-d.origin[1])/d.cell);if(i<0||j<0||i>=w||j>=h)return -1;return d.types[j*w+i];}
function typeAt(L,x,y){const k=typeIndex(L,x,y);return k<0?null:(L.land.typeNames||TYPES)[k];}
function waterAt(L,x,y){return !!L.land&&(heightAt(L,x,y)<L.land.water||typeAt(L,x,y)==='water');}
function find(L,id){for(const k of ['places','points','areas','objects']){const e=(L[k]||[]).find(e=>e.id===id);if(e)return e;}return null;}
const world=(x,y,h)=>[x,h||0,-y];

/* ---------- from a file or a URL ---------- */
function load(url){return fetch(url).then(r=>{if(!r.ok)throw new Error('Could not fetch the level ('+r.status+').');return r.text();}).then(parse);}
function fromFile(file){return file.text().then(parse);}

const api={pretty,FORMAT,TYPES,LETTER,parse,read,stringify,validate,load,fromFile,heightAt,typeAt,typeIndex,waterAt,find,world,encode,decode,toB64,fromB64};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabLevel=api;
})(typeof window!=='undefined'?window:globalThis);
