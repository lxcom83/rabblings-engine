/* Opens the maps of the games the engine plays, from the player's own files, as maps this editor can show, change and play.
   Each game keeps its own reader (xeen/xeen.js, thunder/thunder.js, roa2/roa2.js, underworld/uw.js, import/doom/wad.js); this file only turns what they
   read into rabblings-map/1. Nothing from a game is stored here, and pictures are never put in a map: it holds numbers and names.
     await RabGames.open([{path, blob}], readers) -> [{id, title, maps:[{key, name, group}], load(keys) -> a game for the editor}]
   What a game's file says that the editor has no tool for is kept with the map (st.layers, a thing's data) and saved out again. */
(function(root){
'use strict';
const E=root.RabMap||(typeof require!=='undefined'?require('./model.js'):null);
const base=p=>String(p).replace(/\\/g,'/').split('/').pop().toUpperCase();
const blank=(id,base,n)=>({id,base,floor:Array(n).fill(0),ceiling:Array(n).fill(0),surface:Array(n).fill(0),edges:Array(n).fill('....'),things:[]});
const surfaces=()=>{const list=[{id:0,name:'Nothing',blocks:false}],by=new Map();return {list,id(key,name,blocks,more){if(!by.has(key)){by.set(key,list.length);list.push({id:list.length,name:String(name),blocks:!!blocks,...more});}return by.get(key);}};};
const mapOf=(game,id,name,w,h,grid,step,surf,storeys,more)=>({format:'rabblings-map/1',model:'grid',game,id,name,style:'dungeon',wall:1,links:{north:'',east:'',south:'',west:''},grid,step,size:[w,h],surfaces:surf.list,storeys,...more});
const edge=(m,s,x,y,d,ch)=>E.setEdge(m,s,x,y,d,ch);
function gameOf(title,maps,start){const m=start&&maps.find(q=>q.id===start.map)||maps[0];let s=start&&m.id===start.map?start:null;if(!s){for(let k=0;k<m.storeys.length&&!s;k++){const i=m.storeys[k].surface.findIndex((v,q)=>!E.solid(m,k,q%m.size[0],q/m.size[0]|0));if(i>=0)s={map:m.id,storey:k,x:i%m.size[0],y:i/m.size[0]|0,facing:'north'};}}
  const here=new Set(maps.map(q=>q.id));for(const q of maps)for(const st of q.storeys)for(const t of st.things)if(t.kind==='doorway'&&!here.has(t.to)){t.kind='event';t.note='Leads to '+(t.toName||t.to)+', which is not in this set of maps.';}
  return {format:'rabblings-mod',version:1,id:'game'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:title,author:'',start:s||{map:m.id,storey:0,x:0,y:0,facing:'north'},maps};}

// ---------- World of Xeen ----------
const PASS=new Set([1,2,4,7,13,14,15]);                    // wall kinds people walk through: doors, arches, curtains (xeen/index.html, WALL_LOOK)
function xeen(R,sides){const X=R.XEEN,deep=/dwater|space|sky/;
  const maps=[];for(const S of sides)S.areas.forEach((a,i)=>maps.push({key:S.key+':'+i,name:(a.outdoors?'Overland '+(i+1):a.style[0].toUpperCase()+a.style.slice(1)+' '+a.id),group:S.label,S,a}));
  const conv=({key,name,S,a})=>{const w=a.w,h=a.h,n=w*h,surf=surfaces(),st=blank('ground',0,n),m=mapOf('xeen',key,name,w,h,2,.25,surf,[st],{style:a.outdoors?'outdoor':'dungeon'}),grid=new Map(a.mazes.map(q=>[q.gx+','+q.gy,q.maze]));
    const sq=(x,y)=>{const z=x<0||y<0||x>=w||y>=h?null:grid.get((x>>4)+','+(y>>4));return z?{z,q:X.square(z,x&15,y&15)}:null;},L={wall:Array(n).fill(0),flags:Array(n).fill(0)};
    for(let gy=0;gy<h;gy++)for(let x=0;x<w;x++){const c=sq(x,gy);if(!c)continue;const i=(h-1-gy)*w+x;L.wall[i]=c.q.raw;L.flags[i]=c.q.flags;st.ceiling[i]=10;
      if(a.outdoors){const kind=X.SURFACES[c.z.surfaceTypes[c.q.surface]]||'dirt',env=X.OUTDOOR_WALLS[c.z.wallTypes[c.q.env]]||'',mt=/mou|mnt/.test(env);st.surface[i]=surf.id(kind+'|'+env,kind+(env?' with '+env:''),mt||deep.test(kind));}
      else{const f=c.q.floor,shut=['north','east','south','west'].every(k=>c.q[k]&&!PASS.has(c.q[k]));st.surface[i]=shut?surf.id('rock','Solid rock',true):surf.id('f'+(f?c.z.surfaceTypes[f]:c.z.floorType),X.SURFACES[f?c.z.surfaceTypes[f]:c.z.floorType]||'floor',false);}}
    if(!a.outdoors){st.walls={};for(let gy=0;gy<h;gy++)for(let x=0;x<w;x++){const c=sq(x,gy);if(!c)continue;const y=h-1-gy;[['north',0,0,1,'south'],['east',1,1,0,'west'],['south',2,0,-1,'north'],['west',3,-1,0,'east']].forEach(([k,d,dx,dy,o])=>{const v=c.q[k],r=sq(x+dx,gy+dy),b=r?r.q[o]:0;if(!v&&!b)return;const pass=(!v||PASS.has(v))&&(!b||PASS.has(b));edge(m,0,x,y,d,pass?'D':'#');if(v)st.walls[(y*w+x)*4+d]={pic:v};});}}
    st.layers=L;const mons=S.monsterNames||[];
    for(const q of a.mazes){const put=(t,l,kind,name)=>{const x=q.gx*16+t.x,gy=q.gy*16+t.y;if(x>=0&&gy>=0&&x<w&&gy<h)st.things.push({x,y:h-1-gy,kind,name,data:{slot:t.i,dir:t.dir,map:q.id}});};const b=q.maze.mob;if(b){for(const t of b.objects)put(t,b,'prop','object '+(b.objectSprites[t.i]??t.i));for(const t of b.monsters)put(t,b,'monster',mons[b.monsterTypes[t.i]]||'monster '+(b.monsterTypes[t.i]??t.i));for(const t of b.wallItems)put(t,b,'prop','wall item '+(b.wallSprites[t.i]??t.i));}
      const seen=new Map();for(const l of X.readEvents(S.cur.get(X.mazeName(q.id)+'.evt'))){const k=l.x+','+l.y;if(!seen.has(k))seen.set(k,[]);seen.get(k).push([l.dir,l.line,l.op,...l.p]);}
      for(const [k,lines] of seen){const [ex,ey]=k.split(',').map(Number),x=q.gx*16+ex,gy=q.gy*16+ey;if(x<0||gy<0||x>=w||gy>=h)continue;const go=lines.find(l=>l[2]===7||l[2]===31),to=go&&go[3]&&maps.find(o=>o.S===S&&o.a.mazes.some(z=>z.id===go[3]));
        if(to&&to.a!==a){const z=to.a.mazes.find(z=>z.id===go[3]);st.things.push({x,y:h-1-gy,kind:'doorway',name:'Doorway',ask:'Go to '+to.name+'?',to:to.key,toName:to.name,tx:z.gx*16+go[4],ty:z.gy*16+go[5],data:{script:lines}});}else st.things.push({x,y:h-1-gy,kind:'event',name:lines.length+(lines.length===1?' step':' steps'),data:{script:lines}});}}
    return m;};
  return {id:'xeen',title:'World of Xeen',maps,load:async keys=>gameOf('World of Xeen',maps.filter(q=>keys.includes(q.key)).map(conv))};}

// ---------- Thunderscape: floors that slope to their neighbours, slabs to walk over and under, walls with a height of their own, blocks ----------
function thunder(R,img,names){const T=R.THUNDER,W=64,U=2/64;
  const maps=names.map(k=>({key:k,name:base(k).replace(/\.MAP$/,''),group:'Maps'}));
  const conv=async q=>{const M=T.readMap(await img.get(q.key)),L=M.L,n=W*W,surf=surfaces(),ids=i=>L.fZ[i]>0;let low=Infinity;for(let i=0;i<n;i++)for(const v of [L.fZ[i],L.nH[i]&&L.nZ[i],L.wH[i]&&L.wZ[i]])if(v&&v<low)low=v;if(low===Infinity)low=0;
    const g=blank('ground',0,n),slab=blank('slabs',0,n),m=mapOf('thunder',q.name,q.name,W,W,2,U,surf,[g],{walk:{climb:40*U,head:-99,low:8*U,high:40*U}});
    const cz=(A,x,y,own)=>{if(x>=W||y>=W)return own;const v=A[y*W+x];return v&&Math.abs(v-own)<400?v:own;},corners=(A,x,y)=>{const z=A[y*W+x];return [z,cz(A,x+1,y,z),cz(A,x+1,y+1,z),cz(A,x,y+1,z)].map(v=>v-low);};
    const lay=(st,A,x,y,i,sid,ceil)=>{const c=corners(A,x,y);st.surface[i]=sid;st.floor[i]=Math.min(...c);if(!c.every(v=>v===c[0]))(st.corners||(st.corners={}))[i]=c;st.ceiling[i]=Math.max(ceil-low,Math.max(...c)+1);};
    let any=false;g.walls={};g.layers={ceiling_picture:Array.from(L.cPic),light:Array.from(L.m0),light_group:Array.from(L.m1),extra2:Array.from(L.m2),extra3:Array.from(L.m3),extra4:Array.from(L.m4)};
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){const i=y*W+x,sky=L.cZ[i]&&L.cZ[i]<4000?L.cZ[i]:(L.fZ[i]||low)+320;if(ids(i))lay(g,L.fZ,x,y,i,surf.id('f'+L.fPic[i],'Floor '+L.fPic[i]),L.uZ[i]||sky);
      if(L.tZ[i]){any=true;lay(slab,L.tZ,x,y,i,surf.id('f'+L.tPic[i],'Floor '+L.tPic[i]),sky);}
      for(const [p,d] of [['n',0],['w',3]]){const hh=L[p+'H'][i];if(!hh)continue;edge(m,0,x,y,d,'#');g.walls[i*4+d]={low:L[p+'Z'][i]-low,high:L[p+'Z'][i]+hh-low,pic:L[p+'A'][i],back:L[p+'B'][i],off:L[p+'Off'][i]};}}
    if(any){slab.layers={under_picture:Array.from(L.uPic)};m.storeys.push(slab);}
    const at=v=>Math.max(0,Math.min(W-1,Math.floor(v)));for(const t of T.readThings(M.chunks,null)){const kind=t.tag==='MON'?'monster':t.door||t.tag==='DOOR'?'door':'prop',x=at(t.x),y=at(t.y);g.things.push({x,y,kind,name:t.name||t.marker||t.pic||t.tag.toLowerCase(),data:{sort:t.tag,number:t.kind,z:t.z-low,fx:+(t.x-x).toFixed(3),fy:+(t.y-y).toFixed(3),pic:t.pic||''}});}
    for(const c of T.readCubes(M.chunks.CUBE&&M.chunks.CUBE.data)){const x=at(c.x),y=at(c.y);if(!c.sx||!c.sy)continue;g.things.push({x,y,kind:'block',name:'Block '+c.id,w:c.sx,deep:c.sy,ox:+(c.x-x).toFixed(4),oy:+(c.y-y).toFixed(4),low:c.z-low,high:Math.max(1,c.h),data:{number:c.id,top:c.top,bottom:c.bot,sides:c.sides,flags:c.flags}});}
    if(M.chunks.TRIG)for(const t of T.readTriggers(M.chunks.TRIG.data))g.things.push({x:at(t.x),y:at(t.y),kind:'event',name:t.name||'script',data:{when:t.conds.map(c=>[c.type,...c.a]),then:t.events.map(c=>[c.type,...c.a])}});
    return m;};
  return {id:'thunder',title:'Thunderscape',maps,load:async keys=>{const l=[];for(const q of maps)if(keys.includes(q.key))l.push(await conv(q));return gameOf('Thunderscape',l);}};}

// ---------- Realms of Arkania: Star Trail: a model on every square ----------
function roa2(R,star,raw,exe){const A=R.ROA2,levels=A.linkLevels(star,A.findLevels(exe,star)),ORDER='NESW';
  const maps=levels.map((l,i)=>({key:String(i),name:l.name,group:/^(KVIR|GASH|FINSTER$|LOW|TIEF|TJOL)/.test(l.name)?'Towns':'Dungeons',l}));
  const conv=q=>{const b=A.buildLevel(star,raw,q.l),w=b.w,h=b.h,n=w*h,surf=surfaces(),st=blank('ground',0,n),town=q.group==='Towns',m=mapOf('roa2','level'+q.key,q.name,w,h,2,.25,surf,[st],{style:town?'town':'dungeon'}),turn=Array(n).fill(0),place=Array(n).fill(0),doors=new Set(b.movers.filter(v=>v.door).map(v=>v.cell));
    for(let i=0;i<n;i++){const v=b.map.cells[i],k=b.kinds[v&255],md=b.models.get(k.model),x=i%w,y=i/w|0;turn[i]=k.turn|0;place[i]=v>>8;st.ceiling[i]=10;const sky=md&&/SKY/i.test(md.name),name=md?md.name.replace(/\.3D$/i,''):'floor';
      st.surface[i]=sky||!md?surf.id('open','Open ground',b.solid[i]===1):surf.id(k.model+(b.solid[i]===1?'s':''),name,b.solid[i]===1);if(!md||sky)continue;let s;try{s=A.wallSides(md);}catch(e){s=[];}
      for(const c of s)edge(m,0,x,y,(ORDER.indexOf(c)+(k.turn|0))%4,doors.has(i)?'D':'#');}
    st.layers={turn,place};for(const v of b.movers)st.things.push({x:v.column,y:v.row,kind:v.door?'door':'prop',name:v.name});for(const p of b.places)if(p.x>=0&&p.y>=0&&p.x<w&&p.y<h)st.things.push({x:p.x,y:p.y,kind:'place',name:p.name});
    for(const k of q.l.links||[]){if(!k.to){st.things.push({x:k.column,y:k.row,kind:'event',name:k.kind+(k.dir?' '+k.dir:'')});continue;}const o=levels[k.to.level],om=A.readMap(star.get(o.map));st.things.push({x:k.column,y:k.row,kind:'doorway',name:'Doorway',ask:k.kind==='stairs'?'Take the stairs '+k.dir+'?':'Go through?',to:'level'+k.to.level,toName:o.name,tx:k.to.column,ty:om.h-1-k.to.row});}
    m.at={map:m.id,storey:0,x:Math.max(0,Math.min(w-1,Math.round(b.start.x/b.cell))),y:Math.max(0,Math.min(h-1,Math.round(b.start.z/b.cell))),facing:'north'};return m;};
  return {id:'roa2',title:'Realms of Arkania: Star Trail',maps,load:async keys=>{const l=maps.filter(q=>keys.includes(q.key)).map(conv),s=l[0].at;for(const m of l)delete m.at;return gameOf('Star Trail',l,s);}};}

// ---------- Ultima Underworld I and II: heights, slopes, squares cut corner to corner, bridges ----------
const CUT={2:'nw',3:'ne',4:'sw',5:'se'},SHUT={2:[0,3],3:[0,1],4:[2,3],5:[2,1]};
function underworld(G){const W=64,n=W*W,U=2/32,TOP=128,maps=[];for(let k=0;k<G.levels;k++)if(G.level(k))maps.push({key:String(k),name:'Level '+(k+1),group:G.uw2?'World '+((k>>3)+1):'The Abyss'});
  const nm=id=>{const t=G.text.get(4,id)||'thing '+id;return t.replace(/^an?_/,'').replace(/&.*$/,'').replace(/_/g,' ')||'thing '+id;};
  const conv=q=>{const no=+q.key,L=G.level(no),surf=surfaces(),st=blank('ground',0,n),top=blank('bridges',0,n),m=mapOf(G.uw2?'uw2':'uw1','level'+q.key,q.name,W,W,2,U,surf,[st],{walk:{climb:.32*2,head:.7*2,low:.4,high:1.4}}),lay={wall_picture:Array(n).fill(0),light:Array(n).fill(0),no_magic:Array(n).fill(0)};let any=false;
    for(let gy=0;gy<W;gy++)for(let x=0;x<W;x++){const t=L.tiles[gy*W+x],y=W-1-gy,i=y*W+x;lay.wall_picture[i]=t.wtex;lay.light[i]=t.light;lay.no_magic[i]=t.nomagic;if(!t.type)continue;const z=t.floor*8;st.surface[i]=surf.id('f'+t.ftex,'Floor '+(t.ftex+1));st.floor[i]=z;st.ceiling[i]=TOP;
      if(t.type>5)(st.corners||(st.corners={}))[i]=t.type===6?[z+8,z+8,z,z]:t.type===7?[z,z,z+8,z+8]:t.type===8?[z,z+8,z+8,z]:[z+8,z,z,z+8];else if(CUT[t.type]){(st.diag||(st.diag={}))[i]=CUT[t.type];for(const d of SHUT[t.type])edge(m,0,x,y,d,'#');}}
    for(let gy=0;gy<W;gy++)for(let x=0;x<W;x++){const y=W-1-gy,i=y*W+x,seen=new Set();for(let k=L.tiles[gy*W+x].first;k&&!seen.has(k);k=L.things[k].next){seen.add(k);const o=L.things[k];if(!o)break;const data={id:o.id,z:o.z,fx:o.x,fy:o.y,heading:o.heading,quality:o.quality,owner:o.owner,link:o.link,flags:o.flags,...(o.npc?{npc:o.npc}:{})};
        if(o.id===356){any=true;top.surface[i]=surf.id('bridge','Bridge');top.floor[i]=o.z+2;top.ceiling[i]=TOP;if(o.z-1>st.floor[i])st.ceiling[i]=o.z-1;}
        let t={x,y,kind:o.npc?'monster':o.id>=320&&o.id<336?'door':o.id>=384&&o.id<448?'event':'prop',name:nm(o.id),data};
        if(o.id>=416&&o.id<448&&o.link){const trap=L.things[o.link];if(trap&&trap.id===385){const to=trap.z?trap.z-1:no;if(to===no)t={x,y,kind:'teleport',name:'Teleport',tx:trap.quality,ty:W-1-trap.owner,ts:0,data};else t={x,y,kind:'doorway',name:'Doorway',ask:'Go to level '+(to+1)+'?',to:'level'+to,toName:'level '+(to+1),tx:trap.quality,ty:trap.owner,data};}}
        st.things.push(t);}}
    st.layers=lay;if(any)m.storeys.push(top);return m;};
  return {id:G.uw2?'uw2':'uw1',title:G.uw2?'Ultima Underworld II':'Ultima Underworld',maps,load:async keys=>gameOf(G.uw2?'Ultima Underworld II':'Ultima Underworld',maps.filter(q=>keys.includes(q.key)).map(conv),keys.includes('0')&&!G.uw2?{map:'level0',storey:0,x:32,y:61,facing:'north'}:null)};}

// ---------- what is in these files? ----------
// ---------- Doom-engine maps (Doom, Doom II, Heretic, Hexen and maps made for them; Ascension plays these) ----------
// A WAD's rooms are any shape, so they come in as drawn rooms (drawn.js), with an empty grid under them. One square is 64 of
// the map's own units, or more when the map is too wide for the plan; a step is 8 units. Doors are opened, since nothing
// moves in the editor; lifts and moving floors stay where the file has them and are marked, so the checker leaves them be.
const SURF={solid:['Floor','#6b5a48'],water:['Water','#2f5f9a'],lava:['Lava','#c4441c'],ooze:['Ooze','#5f8a2a'],blood:['Blood','#7a1f1f']};
function doomMap(R,entry){const W=R.WAD,Dr=R.RabDrawn||(typeof require!=='undefined'?require('./drawn.js'):null),raw=W.loadMap(entry),info=W.describe(raw),{loops}=R.WADMESH.sectorLoops(raw),V=raw.vertices;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const L of loops)for(const l of L)for(const p of l){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);}
  if(!Number.isFinite(x0))throw new Error(entry.name+' has no closed rooms.');
  let U=64;while(Math.max(x1-x0,y1-y0)/U+2>E.BIG&&U<512)U*=2;if(Math.max(x1-x0,y1-y0)/U+2>E.BIG)throw new Error(entry.name+' is too wide for the editor.');
  const w=Math.ceil((x1-x0)/U)+2,h=Math.ceil((y1-y0)/U)+2,px=x=>(x-x0)/U+1,py=y=>(y1-y)/U+1,surf=surfaces();
  const m=mapOf('doom',entry.name,entry.name,w,h,U/32,.25,surf,[blank('ground',0,w*h)],{walk:{climb:.76,head:1.75,low:.4,high:1.75}}),D=Dr.fresh(),at=new Map();
  const point=p=>{const k=p.x+','+p.y;if(!at.has(k)){at.set(k,D.points.length);D.points.push([Dr.snap(px(p.x)),Dr.snap(py(p.y))]);}return at.get(k);};
  const area=l=>{let a=0;for(let i=0,j=l.length-1;i<l.length;j=i++)a+=l[j].x*l[i].y-l[i].x*l[j].y;return a/2;},inside=(l,p)=>{let c=false;for(let i=0,j=l.length-1;i<l.length;j=i++){const a=l[i],b=l[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)c=!c;}return c;};
  // which rooms a game moves: doors are opened to the lowest ceiling beside them, less a little, as the game opens them
  const moves=new Map();for(const a of info.actions)if(['door','lift','floor','ceiling','stairs','crusher'].includes(a.action))for(const q of a.sectors||[])if(!moves.has(q)||a.action==='door')moves.set(q,a.action);
  const beside=raw.sectors.map(()=>new Set());for(const l of raw.lines){const f=l.front>=0?raw.sides[l.front].sector:-1,b=l.back>=0?raw.sides[l.back].sector:-1;if(f>=0&&b>=0&&f!==b){beside[f].add(b);beside[b].add(f);}}
  const roomOf=[];let skipped=0;
  raw.sectors.forEach((sec,i)=>{const L=(loops[i]||[]).filter(l=>l.length>=3&&Math.abs(area(l))>.5),outers=L.filter(l=>area(l)<0),holes=L.filter(l=>area(l)>0);if(!outers.length)return;
    let floor=sec.floor,ceil=sec.ceil,door=false;if(moves.get(i)==='door'&&ceil<=floor){const c=[...beside[i]].map(q=>raw.sectors[q].ceil).filter(c=>c>floor);ceil=c.length?Math.min(...c)-4:floor+72;if(ceil-floor<56)ceil=floor+72;door=true;}
    const sid=surf.id(info.sectors[i].surface,SURF[info.sectors[i].surface]?SURF[info.sectors[i].surface][0]:info.sectors[i].surface,false,{color:(SURF[info.sectors[i].surface]||SURF.solid)[1],ch:info.sectors[i].surface==='solid'?'.':undefined});
    for(const o of outers){const mine=holes.filter(hh=>inside(o,hh[0])&&!outers.some(q=>q!==o&&inside(q,hh[0])&&inside(o,q[0])));
      const r={id:'s'+i+(outers.length>1?'_'+outers.indexOf(o):''),pts:o.map(point),floor:floor/8,ceiling:ceil/8,surface:sid};
      if(new Set(r.pts).size!==r.pts.length){skipped++;continue;}
      if(Dr.area(r.pts.map(k=>D.points[k]))<0)r.pts.reverse();const hs=mine.map(hh=>{const q=hh.map(point);if(Dr.area(q.map(k=>D.points[k]))>0)q.reverse();return q;}).filter(q=>new Set(q).size===q.length);if(hs.length)r.holes=hs;
      if(info.sectors[i].sky)r.sky=true;if(sec.light!=null&&sec.light<255)r.light=sec.light;if(moves.has(i))r.moves=moves.get(i);if(door)r.name='Door';else if(info.sectors[i].secret)r.name='Secret';
      roomOf.push(i);D.rooms.push(r);}});
  if(!D.rooms.length)throw new Error(entry.name+' has no rooms the editor can show.');
  m.drawn=D;const S=Dr.sides(m),doorSec=new Set(D.rooms.map((r,k)=>r.name==='Door'?k:-1).filter(k=>k>=0));
  // sides people cannot cross though nothing stands there are railings; the sides of a door are doors
  for(const l of raw.lines){if(l.back<0||l.front<0)continue;const a=at.get(V[l.v1].x+','+V[l.v1].y),b=at.get(V[l.v2].x+','+V[l.v2].y);if(a==null||b==null)continue;const r1=S.across(a,b),r2=S.across(b,a);if(r1<0||r2<0)continue;
    if(l.flags&1)D.walls[Dr.key(a,b)]='rail';else if(doorSec.has(r1)!==doorSec.has(r2))D.walls[Dr.key(a,b)]='door';}
  Dr.tidy(m);
  // things: where they stand is kept to the spot, by a square and how far from its middle
  const st=m.storeys[0],cast=W.ASCENSION_CAST,spot=t=>{const x=px(t.x),y=py(t.y),X=Math.max(0,Math.min(w-1,Math.floor(x))),Y=Math.max(0,Math.min(h-1,Math.floor(y)));return {x:X,y:Y,dx:+(x-X-.5).toFixed(4),dy:+(y-Y-.5).toFixed(4)};};
  for(const t of info.things){if(t.role==='start'||t.role==='marker'||t.role==='unknown')continue;const c=cast[t.role],name=t.role==='decor'?t.kind:typeof c==='string'?(t.role==='key'?t.kind+' '+c.toLowerCase():c):c&&c[t.kind]||t.role+' '+t.kind;
    st.things.push({...spot(t),kind:t.role==='enemy'?'monster':t.role==='decor'&&t.kind==='light'?'lamp':'prop',name:t.role==='decor'&&t.kind==='light'?'lantern':name,data:{type:t.type,angle:t.angle,role:t.role,kind:t.kind}});}
  let start=null;if(info.start){const a=((Math.round(info.start.angle/90)%4)+4)%4;start={map:m.id,storey:0,...spot(info.start),facing:['east','north','west','south'][a]};if(Dr.locate(m,start.x+.5+start.dx,start.y+.5+start.dy)<0)start=null;}
  if(!start){let best=0,ba=0;D.rooms.forEach((r,k)=>{const a=Dr.area(r.pts.map(q=>D.points[q]));if(a>ba&&r.ceiling>r.floor){ba=a;best=k;}});const c=Dr.middle(m,best),X=Math.floor(c[0]),Y=Math.floor(c[1]);start={map:m.id,storey:0,x:X,y:Y,dx:+(c[0]-X-.5).toFixed(4),dy:+(c[1]-Y-.5).toFixed(4),facing:'north'};}
  const notes=[...(info.report.warnings||[])];if(skipped)notes.push(skipped+' room'+(skipped>1?'s':'')+' with a tangled outline '+(skipped>1?'were':'was')+' left out.');if(U>64)notes.push('This map is wide, so one square is '+U+' of its units and not 64.');
  return {map:m,start,notes,units:U};}
function doom(R,wad,title){const maps=wad.maps.map(e=>({key:e.name,name:e.name,group:'Maps',e}));if(!maps.length)return null;
  return {id:'doom:'+title,title:title+' (Doom-engine maps)',maps:maps.map(({key,name,group})=>({key,name,group})),load:async keys=>{const got=keys.map(k=>doomMap(R,maps.find(q=>q.key===k).e)),g=gameOf(title,got.map(q=>q.map),got[0].start);g.start=got[0].start;g.notes=got.flatMap(q=>q.notes);return g;}};}
async function open(files,R){const out=[],notes=[],by=new Map();for(const f of files)if(!by.has(base(f.path)))by.set(base(f.path),f);const bytes=async n=>{const f=by.get(n);return f?new Uint8Array(await f.blob.arrayBuffer()):null;},attempt=async(what,f)=>{try{const g=await f();for(const q of [].concat(g||[]))out.push(q);}catch(e){notes.push(what+': '+(e.message||e));}};
  await attempt('World of Xeen',async()=>{const sides=[],X=R.XEEN;let dark=null;for(const [key,label,a,b] of [['clouds','Clouds of Xeen','XEEN.CC','XEEN.CUR'],['dark','Darkside of Xeen','DARK.CC','DARK.CUR'],['swords','Swords of Xeen','SWRD.CC','SWRD.CUR']]){if(!by.has(a)||!by.has(b))continue;const cc=X.readCC(await bytes(a),a),S=Object.assign(X.readSide(cc,X.readCC(await bytes(b),b),label),{key});S.monsterNames=[];for(const n of ['xeen.mon','dark.mon','swrd.mon']){const l=X.readMonsters(cc.get(n)||S.cur.get(n));if(l.length)S.monsterNames=l.map(q=>q.name.trim());}if(S.monsterNames.length)dark=S.monsterNames;sides.push(S);}
    for(const S of sides)if(!S.monsterNames.length&&dark)S.monsterNames=dark;return sides.length?xeen(R,sides):null;});
  await attempt('Star Trail',async()=>{if(!by.has('STAR.DAT')||!by.has('RAW.DAT')||!by.has('STAR.EXE'))return null;return roa2(R,R.ROA2.openDat(await bytes('STAR.DAT')),R.ROA2.openDat(await bytes('RAW.DAT')),await bytes('STAR.EXE'));});
  for(const f of files){if(!/\.(GOG|ISO|BIN)$/i.test(f.path)||/^GAME[12]\.GOG$/i.test(base(f.path)))continue;await attempt(base(f.path),async()=>{const img=await R.RabIso.openIso(f.blob),keys=[...img.files.keys()],got=[],t=keys.filter(k=>/\.MAP$/.test(k));
      if(keys.some(k=>/THUNDER\.DAT$/.test(k)))got.push(thunder(R,img,t));
      const uw=new Map();for(const k of keys){const m=/(?:^|\/)(UW2?)\/(.*)$/.exec(k),n=m?m[1]:'';if(/(DATA|CRIT)\/[^/]+$/.test(k)||/UW2?\.EXE$/.test(k)){if(!uw.has(n))uw.set(n,[]);uw.get(n).push([m?m[2]:k,k]);}}
      for(const [n,l] of uw){if(!l.some(q=>q[0]==='DATA/LEV.ARK'))continue;const F=new Map();for(const [a,b] of l)F.set(a,await img.get(b));got.push(underworld(R.UW.openGame(F,F.has('UW2.EXE')||n==='UW2')));}
      return got;});}
  for(const f of files){if(!/\.WAD$/i.test(f.path)||!R.WAD||!R.WADMESH)continue;await attempt(base(f.path),async()=>doom(R,R.WAD.readWad(new Uint8Array(await f.blob.arrayBuffer()),base(f.path)),base(f.path)));}
  await attempt('Ultima Underworld',async()=>{if(!by.has('LEV.ARK'))return null;const F=new Map();for(const f of files){const m=/((?:DATA|CRIT)\/[^/]+|UW2?\.EXE)$/.exec(String(f.path).replace(/\\/g,'/').toUpperCase());if(m)F.set(m[1],new Uint8Array(await f.blob.arrayBuffer()));}return underworld(R.UW.openGame(F,F.has('UW2.EXE')||F.has('DATA/T64.TR')));});
  return {games:out,notes};}
const api={open,doomMap,doom};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabGames=api;
})(typeof window!=='undefined'?window:globalThis);
