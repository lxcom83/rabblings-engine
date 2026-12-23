/* Rabblings Engine: the shared automap's memory. Our own code. See the project's shared-automap.md.
   This part holds what has been explored and the player's own notes; it never draws and never learns a game's name.
   Each game gives it a small adapter. The drawing (Classic: the game's own map screen; Rabblings: the zoomable map) is
   a separate piece, still to be agreed.

     const A = RabAutomap.create()
     A.level(key, w, h)          make or fetch a level's map. key is the game's own unique name for the level, so two
                                 levels that share a number or a name never share a map
     A.reveal(key, x, y, look)   mark what the party sees from square (x, y). look = {radius, open(x, y, dx, dy)}:
                                 open says whether sight passes from a square into its neighbour (dx, dy one of the four
                                 directions). Sight spreads square by square, so nothing is marked through a wall
     A.mark(key, x, y)           mark one square (after a teleport or a fall, or where the game says so)
     A.seen(key, x, y)           true once a square has been seen
     A.count(key)                how many squares have been seen
     A.note(key, x, y, text, kind)  the player's own note or marker on a square; returns its id. kind: 'note' (default),
                                 or a marker name such as 'danger', 'treasure', 'stairs', 'shop'
     A.unnote(key, id)            remove it;   A.notes(key) -> [{id, x, y, text, kind}]
     A.levels()                  the keys of every level with a map
     A.toJSON() / RabAutomap.fromJSON(obj)  the one saved form, for any game: {format:'rabblings-automap', version:1,
                                 levels:{key:{w, h, seen:'<base64 bits>', notes:[...]}}}
     A.adopt(key, w, h, squares) bring in explored squares from a game's older save (an iterable of y*w+x), once */
(function(root){
'use strict';
const FORMAT='rabblings-automap',VERSION=1,MAX_SIDE=1024,MAX_NOTE=500;
const b64=u8=>{if(typeof Buffer!=='undefined')return Buffer.from(u8).toString('base64');let s='';for(const v of u8)s+=String.fromCharCode(v);return btoa(s);};
const unb64=s=>{if(typeof Buffer!=='undefined')return new Uint8Array(Buffer.from(s,'base64'));const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u;};
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];

function create(){const maps=new Map();let nextId=1;
  function level(key,w,h){key=String(key);let L=maps.get(key);
    if(!L){w=w|0;h=h|0;if(w<1||h<1||w>MAX_SIDE||h>MAX_SIDE)throw new Error('A map must be between 1 and '+MAX_SIDE+' squares a side, not '+w+' by '+h+'.');
      L={w,h,bits:new Uint8Array(Math.ceil(w*h/8)),notes:[]};maps.set(key,L);}
    else if(w&&h&&(L.w!==w||L.h!==h))throw new Error('Level '+key+' is '+L.w+' by '+L.h+', not '+w+' by '+h+'.');
    return L;}
  const get=key=>{const L=maps.get(String(key));if(!L)throw new Error('There is no map for level '+key+' yet.');return L;};
  const inside=(L,x,y)=>x>=0&&y>=0&&x<L.w&&y<L.h;
  const set=(L,x,y)=>{const i=y*L.w+x;L.bits[i>>3]|=1<<(i&7);};
  const has=(L,x,y)=>{const i=y*L.w+x;return !!(L.bits[i>>3]&1<<(i&7));};
  const A={
    level(key,w,h){level(key,w,h);return A;},
    mark(key,x,y){const L=get(key);x|=0;y|=0;if(inside(L,x,y))set(L,x,y);},
    reveal(key,x,y,look){const L=get(key);x|=0;y|=0;if(!inside(L,x,y))return 0;const r=Math.max(0,look&&look.radius!=null?look.radius|0:1),open=look&&look.open||(()=>true);
      const seenHere=new Set([y*L.w+x]),q=[[x,y,0]];let n=0;if(!has(L,x,y)){set(L,x,y);n++;}
      while(q.length){const [cx,cy,d]=q.shift();if(d>=r)continue;
        for(const [dx,dy] of DIRS){const nx=cx+dx,ny=cy+dy;if(!inside(L,nx,ny))continue;const k=ny*L.w+nx;if(seenHere.has(k))continue;
          if(!open(cx,cy,dx,dy))continue;seenHere.add(k);if(!has(L,nx,ny)){set(L,nx,ny);n++;}q.push([nx,ny,d+1]);}}
      return n;},
    seen(key,x,y){const L=maps.get(String(key));return !!L&&inside(L,x|0,y|0)&&has(L,x|0,y|0);},
    count(key){const L=maps.get(String(key));if(!L)return 0;let n=0;for(let i=0;i<L.w*L.h;i++)if(L.bits[i>>3]&1<<(i&7))n++;return n;},
    note(key,x,y,text,kind){const L=get(key);x|=0;y|=0;if(!inside(L,x,y))throw new Error('Square '+x+','+y+' is off the map.');
      const id=nextId++;L.notes.push({id,x,y,text:String(text==null?'':text).slice(0,MAX_NOTE),kind:String(kind||'note').slice(0,24)});return id;},
    unnote(key,id){const L=maps.get(String(key));if(!L)return false;const i=L.notes.findIndex(n=>n.id===id);if(i<0)return false;L.notes.splice(i,1);return true;},
    notes(key){const L=maps.get(String(key));return L?L.notes.map(n=>Object.assign({},n)):[];},
    levels(){return [...maps.keys()];},
    size(key){const L=maps.get(String(key));return L?{w:L.w,h:L.h}:null;},
    adopt(key,w,h,squares){const L=level(key,w,h);let n=0;for(const i of squares||[]){const v=i|0;if(v<0||v>=L.w*L.h)continue;const x=v%L.w,y=(v-x)/L.w;if(!has(L,x,y)){set(L,x,y);n++;}}return n;},
    toJSON(){const levels={};for(const [k,L] of maps)levels[k]={w:L.w,h:L.h,seen:b64(L.bits),notes:L.notes.map(n=>({x:n.x,y:n.y,text:n.text,kind:n.kind}))};
      return {format:FORMAT,version:VERSION,levels};},
    _load(o){for(const [k,v] of Object.entries(o.levels||{})){const L=level(k,v.w,v.h),b=unb64(v.seen||'');L.bits.set(b.subarray(0,L.bits.length));
        for(const n of v.notes||[])if(inside(L,n.x|0,n.y|0))L.notes.push({id:nextId++,x:n.x|0,y:n.y|0,text:String(n.text||'').slice(0,MAX_NOTE),kind:String(n.kind||'note').slice(0,24)});}}};
  return A;}

/* never throws on a damaged save: what can be read is kept, and the reason for the rest is given in notes */
function fromJSON(o){const A=create(),notes=[];
  if(!o||typeof o!=='object'||o.format!==FORMAT){notes.push('The map memory in this save could not be read, so the map starts empty.');return {map:A,notes};}
  if((o.version|0)>VERSION)notes.push('This map memory was made by a newer engine (version '+o.version+'); what could be read is kept.');
  for(const [k,v] of Object.entries(o.levels||{})){try{A._load({levels:{[k]:v}});}catch(e){notes.push('The map of level '+k+' could not be read: '+e.message);}}
  return {map:A,notes};}

const api={create,fromJSON,FORMAT,VERSION};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAutomap=api;
})(typeof window!=='undefined'?window:globalThis);
