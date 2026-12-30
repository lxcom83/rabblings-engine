/* Rabblings Engine: Aces of the Deep (Dynamix, 1994), reading the player's own files. Our own code, written from the files.
   Nothing of the game is stored with the engine: every byte here comes from the player's copy, in the page.
   The packing and the tagged chunks are Dynamix's (dynamix/files.js, RabDyn). The DYN archives, the palettes, the screens
   and the pictures are the same as Aces Over Europe's and are read by its reader (aces/aoefiles.js, RabAces).

     RabAotd.dyn(bytes)            -> {names(), has(name), get(name)}   a DYN archive (SIM/AOD.DYN, SHELL/SW/SHELLVOL.DYN)
     RabAotd.palette(bytes)        -> Uint8Array(1024) RGBA   a .PAL
     RabAotd.screen(bytes)         -> {w: 320, h: 200, px}    a .SCR
     RabAotd.pictures(bytes)       -> [{w, h, px, kind}]      a .BMP: every picture in it
     RabAotd.vol(bytes)            -> {names(), has(name), get(name) -> Uint8Array, info(name)}   a VOLN archive (SIM/SHAPES.VOL)
     RabAotd.shape(bytes)          -> {radius, centre, levels: [{size, meshes}]}   a 3Space shape (.DTS), every level of detail
       mesh: {pts: Int16Array (x, y, z a point), faces, path: [the group kinds above it], order: how far up an ordered group's
             pile it lies (0 the bottom; markings lie over the plates they are painted on)}
       face: {kind: 'poly'|'line' (its points joined in turn, not closed: rails, rigging)|'dot'|'hidden', type, normal: [x, y, z] or null, v: [point indexes], vn: [normal indexes, one
              a corner] or null, sides: [front, front (second state), back, back (second state)]}; a side is
              {colour, shaded, hidden}: shaded colours are ramps of RabAotd.ramps, plain ones palette indexes
     RabAotd.ramps(bytes)          -> [{start, count}]   SIM/SHADES: the sixteen ramps of the palette that lit faces use
     RabAotd.table(bytes)          -> {date, time, count, size, fields, rows: [Uint8Array]}   a dated table (SUB.DAT, TORPEDO.DAT ...)
     RabAotd.ports(bytes)          -> [{name, lat, lon, outLat, outLon, flags}]   SUB_PORT.DAT: the U-boat bases, and where a boat is at sea outside each
     RabAotd.airbases(bytes)       -> [{name, lat, lon, range, planes: [four numbers of PLANE.DAT, one for each part of the war], id}]   AIRBASE.DAT
     RabAotd.gridSquares(bytes)    -> [{name, lat, lon, lat2, lon2}]   GRID.DAT: the lettered squares of the navy's chart
     RabAotd.chart(get)            -> {w: 2240, h: 1400, px}   the sea chart from its 49 pieces; get(name) gives a file of AOD.DYN.
                                      px holds the chart's own codes (RabAotd.CHART_SEA deepest first, CHART_LAND lowest first,
                                      CHART_ICE, CHART_RIVER): the colours to paint them are ours to choose
     RabAotd.depthMap(bytes)       -> {w, h, px}   DEPTHMAP.DAT: 0 land, 1 the shelf, 2 deep water, on the chart's own squares
     RabAotd.project(lat, lon)     -> [x, y] on the chart; RabAotd.unproject(x, y) -> {lat, lon}   (the simulator's own once
                                      RabAotd.useMeripar(RabAotd.meripar(MERIPAR.DAT)) is called; else Mercator, fitted: RabAotd.CHART)
     RabAotd.chartCell(lat, lon)   -> [x, y] the chart square, as the simulator rounds it
     RabAotd.seaDepth(map, lat, lon) -> cm   the sea's depth from DEPTHMAP.DAT round a place (-1 on land), as the simulator works it
     RabAotd.underKeel(cm, depth)  -> m or null (past 400 m)   the status line's DUK
     RabAotd.stars(bytes)          -> [{ra, dec (degrees), faint}]   STARS.DAT: the 480 stars of the night sky
     RabAotd.strings(bytes)        -> [text]   a .ST# list of words
     RabAotd.articles(bytes)       -> [{title, text}]   a .LST (VEHICLE.LST, TOP_COMM.LST, HISTORIC.LST)
     RabAotd.template(bytes)       -> {id, name, items: [{type, name, x, y, w, h, words}]}   a .TEM: one of the menus' screens laid out
     RabAotd.edges(bytes)          -> {top, rows: [[from, to]]}   SCOPE.EDG: the round edge of the periscope's view
     RabAotd.font(bytes)           -> {kind: 'mono'|'colour', h, base, first, count, widths, glyph(code) -> {w, px}}   a .FNT;
                                      a mono glyph's px is 0/1; a colour one's 0 (see-through), 1 to 3 the look's
                                      own three colours, and from 4 up palette colours as they are
     RabAotd.look(bytes)           -> {id, name, font, words: [u16]}   a menu item's look (.DEF .BDF .XDF .ADF .LBD .DDF)
     RabAotd.screenFile(bytes)     -> {id, name, scr, pal}   a .CRN: which picture and palette a menu screen is drawn on
     template items also carry, by kind: flags, look, text, action (the screen or command a button leads to), key, list
       (a choice's word list, ST#), pick (its first choice), title, id (the item's number in the program), file, frame,
       colour, checked
     RabAotd.sound(bytes)          -> {rate, channels: 1, samples: Float32Array}   a .RAW sound
     RabAotd.music(bytes)          -> {division, bpm, seconds, tracks: [{events: [{t, status, d1, d2}]}]}   an .HMP song, as MIDI events
     RabAotd.UNIT                  -> metres to a shape unit (a centimetre)

   File layouts, as read from the files (see docs/AOTD-FORMATS.md):
   VOLN  'VOL' 'N', u32 24, u8, u8 folders, u16 length of the folder names, [folder names], u16 files, u32 bytes of the
         list; the list is 18 bytes a file: 13-byte name, u8 folder (255 none), u32 offset. A file is u8 packing (9: LZHUF,
         the same as RabDyn.lzh; 2: as it is; 7: another, not met in the game's files), u32 unpacked length, u16 date, u16 time, then the stream to the next file's offset.
   DTS   objects of [u16 type, u16 version 20, u32 size, body], sixteen-bit throughout (Red Baron 3D's later shapes are
         the same tree with floats). 8 shape, 12 levels of detail, 7 group, 11 ordered group, 13 sorted group: i16 -1,
         i16 0, u16 radius, i16 centre x, y, z, u16 count, that many objects, then a tail (12: u16 0 and the size on screen
         a level is for; 13: u16 count and planes of 14 bytes that sort its children; 11: u16 0). 4 mesh: u16 indexes,
         u16 points, u16 colours, u16 faces; the index list (u16); the points (i16 x, y, z; normals are points 2048 long);
         the colours (four of [u16 colour, u16 kind] to a material: front, front in the second state, back, back in the
         second state; kind 0 plain palette colour, 0x400 lit ramp, 0x1400 not drawn); the faces, each an object:
         [u16 normal's point, u16 a point on it, u16 corners, u16 first index, u16 material (, u16 first normal index)].
         x is across, y forward, z up, in centimetres. */
(function(root){
'use strict';
const D=root.RabDyn||require('../dynamix/files.js');
const A=root.RabAces||require('../aces/aoefiles.js');
const {U16,I16,U32,I32,asBytes,text,lzh}=D;
const UNIT=0.01;

/* ---------- VOLN ---------- */
function vol(bytes){const b=asBytes(bytes);if(text(b,0,3)!=='VOL'||b[3]!==78)throw new Error('This is not an Aces of the Deep shape archive (it does not begin with VOLN).');
  const folders=b[9],fl=U16(b,10);let p=12+(folders?fl:0);const n=U16(b,p),len=U32(b,p+2);p+=6;if(p+n*18>b.length||len<n*18)throw new Error('This archive\'s list is longer than the file.');
  const list=[];for(let i=0;i<n;i++,p+=18)list.push({name:text(b,p,13).toLowerCase(),folder:b[p+13],off:U32(b,p+14)});
  const E=new Map();list.forEach((e,i)=>{let end=b.length;for(const o of list)if(o.off>e.off&&o.off<end)end=o.off;if(e.off+9>b.length)return;
    E.set(e.name,{off:e.off+9,packed:end-e.off-9,size:U32(b,e.off+1),comp:b[e.off],date:U16(b,e.off+5),time:U16(b,e.off+7),index:i});});
  return {names:()=>[...E.keys()],has:f=>E.has(String(f).toLowerCase()),info:f=>E.get(String(f).toLowerCase())||null,
    get(f){const e=E.get(String(f).toLowerCase());if(!e)return null;const src=b.subarray(e.off,e.off+e.packed);
      if(e.comp===9)return lzh(src,e.size);if(e.comp===2)return src.subarray(0,e.size);
      throw new Error(f+' is packed in a way this reader does not know ('+e.comp+').');}};}

/* ---------- 3Space shapes ---------- */
const GROUP={7:'group',8:'shape',11:'ordered',12:'levels',13:'sorted'};
const side=(b,o)=>{const kind=U16(b,o+2);return {colour:U16(b,o),shaded:!!(kind&0x400),hidden:!!(kind&0x1000),kind};};
function shape(bytes){const b=asBytes(bytes);if(b.length<22||U16(b,0)!==8||U16(b,2)!==20)throw new Error('This shape could not be read.');
  const head=o=>({radius:U16(b,o+4),centre:[I16(b,o+6),I16(b,o+8),I16(b,o+10)]});
  function mesh(body,end,path){const ni=U16(b,body),np=U16(b,body+2),nc=U16(b,body+4),nf=U16(b,body+6),io=body+8,po=io+ni*2,co=po+np*6;let q=co+nc*4;
    if(q>end)throw new Error('A mesh in this shape is longer than it says.');
    const pts=new Int16Array(np*3);for(let i=0;i<np*3;i++)pts[i]=I16(b,po+i*2);
    const idx=(at,n)=>{const v=[];for(let i=0;i<n&&at+i<ni;i++)v.push(U16(b,io+(at+i)*2));return v;};
    const faces=[];
    for(let i=0;i<nf;i++){if(q+8>end||U16(b,q+2)!==20)throw new Error('A face in this shape could not be read.');const t=U16(b,q),s=U32(b,q+4),f=q+8;q=f+s;
      const nrm=U16(b,f),n=U16(b,f+4),at=U16(b,f+6),m=s>=10?U16(b,f+8):-1;
      const face={type:t,kind:t===1?'hidden':n===1?'dot':n===2||t===2?'line':'poly',normal:nrm<np?[pts[nrm*3],pts[nrm*3+1],pts[nrm*3+2]]:null,on:U16(b,f+2),v:idx(at,n),vn:s>=12?idx(U16(b,f+10),n):null,sides:null};
      if(m>=0&&m+4<=nc)face.sides=[0,1,2,3].map(k=>side(b,co+(m+k)*4));
      faces.push(face);}
    if(q!==end)throw new Error('A mesh in this shape is not the length it says.');
    return {pts,faces,path,order:0};}
  /* every group gives back its node of the tree; the meshes are numbered as they come */
  function obj(p,path,meshes){if(p+8>b.length||U16(b,p+2)!==20)throw new Error('This shape could not be read.');const t=U16(b,p),body=p+8,end=body+U32(b,p+4);if(end>b.length)throw new Error('This shape is shorter than it says.');
    if(t===4){meshes.push(mesh(body,end,path));return {end,node:{kind:'mesh',mesh:meshes.length-1}};}
    if(!GROUP[t])return {end,node:null};
    const n=U16(b,body+12);let q=body+14;const node=Object.assign({kind:GROUP[t],kids:[]},head(body));
    for(let i=0;i<n;i++){const from=meshes.length,r=obj(q,path.concat(GROUP[t]),meshes);q=r.end;if(r.node)node.kids.push(r.node);if(t===11)for(let k=from;k<meshes.length;k++)meshes[k].order+=i;}
    if(t===12){node.sizes=[];for(let i=0;i<n;i++)node.sizes.push(q+2+i*2+2<=end?U16(b,q+2+i*2):0);}
    if(t===13&&q+2<=end){const c=U16(b,q);node.planes=[];for(let i=0,o=q+2;i<c&&o+14<=end;i++,o+=14)node.planes.push({n:[I16(b,o),I16(b,o+2),I16(b,o+4)],d:I32(b,o+6),front:U16(b,o+10),back:U16(b,o+12)});}
    return {end,node};}
  const meshes=[],tree=obj(0,[],meshes).node;
  /* the levels of detail: the first group of that kind in the tree; a shape without one is a single level */
  let lv=tree;while(lv&&lv.kind!=='levels')lv=lv.kids&&lv.kids.length===1?lv.kids[0]:null;
  const under=node=>{const out=[];(function walk(x){if(x.kind==='mesh')out.push(x.mesh);else x.kids.forEach(walk);})(node);return out;};
  const levels=lv?lv.kids.map((k,i)=>({size:lv.sizes[i],tree:k,meshes:under(k).map(i=>meshes[i]),index:under(k)})):[{size:255,tree,meshes,index:meshes.map((m,i)=>i)}];
  return Object.assign(head(8),{levels,tree,meshes});}
/* the order to draw a level's meshes in, the farthest first, for an eye at [x, y, z] in the shape's own units: a sorted
   group's planes say which of its children lie behind which (a child number with 0x4000 is a child, without it another
   plane); the other groups are drawn as they are written. Gives indexes into level.meshes. */
function drawOrder(level,eye){const out=[],at=new Map(level.index.map((m,i)=>[m,i]));
  (function walk(x){if(x.kind==='mesh'){out.push(at.get(x.mesh));return;}
    if(x.kind!=='sorted'||!x.planes||!x.planes.length){x.kids.forEach(walk);return;}
    const seen=new Set();let guard=0;
    (function plane(ref){if(guard++>4096)return;if(ref&0x4000){const k=ref&0x3fff;if(k<x.kids.length&&!seen.has(k)){seen.add(k);walk(x.kids[k]);}return;}
      const P=x.planes[ref];if(!P)return;const s=P.n[0]*eye[0]+P.n[1]*eye[1]+P.n[2]*eye[2]-P.d;
      if(s>=0){plane(P.back);plane(P.front);}else{plane(P.front);plane(P.back);}})(0);
    x.kids.forEach((k,i)=>{if(!seen.has(i))walk(k);});})(level.tree);
  return out;}
/* SIM/SHADES: sixteen ramps of the palette, [u16 first colour, u16 steps]: a lit face's colour is the ramp's number */
function ramps(bytes){const b=asBytes(bytes),out=[];for(let p=0;p+4<=b.length;p+=4)out.push({start:U16(b,p),count:U16(b,p+2)});return out;}

/* ---------- dated tables ---------- */
/* the game's tables (SUB.DAT, TORPEDO.DAT, MERCHANT.DAT ...): the date and the time they were written as text (20 bytes),
   u16 rows, u16 bytes a row, u16 fields, then nothing to byte 100, then the rows */
function table(bytes){const b=asBytes(bytes);if(b.length<100)throw new Error('This table could not be read.');
  const count=U16(b,20),size=U16(b,22),rows=[];if(100+count*size>b.length)throw new Error('This table is shorter than it says.');
  for(let r=0;r<count;r++)rows.push(b.subarray(100+r*size,100+(r+1)*size));
  return {date:text(b,0,11),time:text(b,11,9),count,size,fields:U16(b,24),rows};}

/* SUB_PORT.DAT (the nine U-boat bases), AIRBASE.DAT (the fourteen Allied air bases), GRID.DAT (the navy's lettered chart
   squares): places are whole degrees and minutes, north and east positive, as two i16 each */
const deg=(r,o)=>I16(r,o)+I16(r,o+2)/60;
function ports(bytes){return table(bytes).rows.map(r=>({id:U16(r,0),flags:U16(r,2),lat:deg(r,4),lon:deg(r,8),outLat:deg(r,12),outLon:deg(r,16),name:text(r,20,20)}));}
function airbases(bytes){return table(bytes).rows.map(r=>({id:U16(r,0),lat:deg(r,2),lon:deg(r,6),range:U16(r,12),planes:[U16(r,14),U16(r,18),U16(r,22),U16(r,26)],name:text(r,30,20)}));}
/* GRID.DAT's row (23 bytes): the square's name (up to 4 letters and figures, "AL", "BF31"), u16 at 5 how it is cut (0 to 16, the
   simulator's 0x3B648), then its top-left and bottom-right corners; top/west/bottom/east are the corners in whole minutes */
const mins=(r,o)=>I16(r,o)*60+I16(r,o+2);
function gridSquares(bytes){return table(bytes).rows.map(r=>({name:text(r,0,3),code:text(r,0,5),layout:I16(r,5),lat:deg(r,7),lon:deg(r,11),lat2:deg(r,15),lon2:deg(r,19),top:mins(r,7),west:mins(r,11),bottom:mins(r,15),east:mins(r,19)}));}

/* ---------- the chart ---------- */
/* MAP00.BMP to MAP66.BMP in AOD.DYN: 49 pieces of 320 by 200, MAPrc for row r and column c, one chart of 2240 by 1400.
   Each piece is rows of runs whose first byte is the colour its runs count from (18 or 19); with that taken off, the
   codes are the same on every piece: 0, 10, 2, 6, 5, 3 the sea from the deepest to the shelf; 1, 4, 8, 9, 7 the land from
   the lowest to the highest; 11 ice; 13 rivers. */
const CHART={w:2240,h:1400,cols:7,rows:7,
  /* Mercator, fitted to fourteen capes (a few pixels out at most): x = X0 + KX * longitude; y = Y0 - KY * the Mercator
     latitude in degrees. The pixels are the screen's, taller than wide (KX / KY = 1.2). About 99.6 W to 41.4 E, the
     equator at the foot, 72 N at the top. */
  KX:15.885,X0:1581.9,KY:13.149,Y0:1392.2};
const merc=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI;
/* The simulator's own projection (0x34064), once MERIPAR.DAT is read (meripar): a place is held as whole minutes times 2048,
   the longitude from 100 W (0x310F4), x = longitude * 2239 / 0x1085FFF; the latitude's 8-minute step indexes MERIPAR's
   meridional parts (556 of them, after 50 words of head; the 540th, 72 N, the chart's top), shared out linearly between
   two, then y = 1400 down to 1 over 0 to the top (0x4F70C: a share with the rounding the program gives it). The fit above
   lies some 6 pixels west of it; with the table loaded the fit is not used. */
let MERI=null;
const share=(v,a0,a1,b0,b1)=>{const n=a1-a0;let r=Math.abs(n)-1;if(b1-b0<0)r=-r;return b0+Math.trunc(((v-a0)*(b1-b0)+r)/n);};   /* 0x4F70C: the quotient truncated (idiv), then the start added */
function meripar(bytes){const b=asBytes(bytes);if(b.length<100+556*2)throw new Error('MERIPAR.DAT is too short.');const t=new Int16Array(556);
  for(let i=0;i<556;i++)t[i]=b[100+i*2]|b[101+i*2]<<8;return t;}
function useMeripar(t){MERI=t&&t.length>540&&t[540]>0?t:null;return !!MERI;}
const LONX=2239/0x1085fff*2048*60;   /* chart pixels a degree of longitude */
function meriY(lat){const la=lat*60*2048,i=Math.max(0,Math.min(539,Math.floor(la/16384)));const si=MERI[i]+(la-i*16384)*(MERI[i+1]-MERI[i])/16384;return 1400-si*1399/MERI[540];}
function project(lat,lon){if(MERI)return [(lon+100)*LONX,meriY(lat)];return [CHART.X0+CHART.KX*lon,CHART.Y0-CHART.KY*merc(lat)];}
function unproject(x,y){if(MERI){const si=(1400-y)*MERI[540]/1399;let i=0;while(i<539&&MERI[i+1]<si)i++;const lat=(i*16384+(si-MERI[i])*16384/((MERI[i+1]-MERI[i])||1))/2048/60;return {lat,lon:x/LONX-100};}
  return {lat:(2*Math.atan(Math.exp((CHART.Y0-y)/CHART.KY*Math.PI/180))-Math.PI/2)*180/Math.PI,lon:(x-CHART.X0)/CHART.KX};}
/* the chart square a place lies in, in whole numbers as the simulator takes it (0x34064, its divisions truncated) */
function chartCell(lat,lon){if(!MERI){const [x,y]=project(lat,lon);return [Math.floor(x),Math.floor(y)];}
  const lo=Math.round((lon*60+6000)*2048),la=Math.round(lat*60*2048),x=Math.trunc(lo*2239/0x1085fff),i=la>>14,T=MERI;
  const si=i===540?T[540]:share(la-(i<<14),0,0x4000,T[Math.max(0,Math.min(554,i))],T[Math.max(1,Math.min(555,i+1))]);
  return [x,share(si,0,T[540],1400,1)];}
/* The sea's depth at a place, in centimetres, as the simulator works it from the depth map round the boat (0x112D0 copies
   35 by 23 squares of DEPTHMAP.DAT about her square; 0x113B4 weighs the 23 by 23 nearest, 23 - |dx| - |dy| each):
   on a land square -1; on deep water (2) 600 m less 16 cm for each weight of a square not deep, 200 m at least; on the
   shelf (1) from the weight of the land squares s: 0 from 4500, 4500 - s from 2289, below that 226 m - 9 s cm (20 m at
   least, and over 200 m: 200 m - s). The boat's bottom (+0x372) is this less 5 m; the depth under the keel the status
   line prints (0x3B024) is that less her depth, in whole metres, 999 past 400. Squares off the map are taken as deep. */
function seaDepth(map,lat,lon){if(!map||!map.px)return null;const [x,y]=chartCell(lat,lon),W=map.w,H=map.h;
  const g=(dx,dy)=>{const X=x+dx,Y=y+dy;return X<0||Y<0||X>=W||Y>=H?2:map.px[Y*W+X];},own=g(0,0);if(own===0)return -1;let s=0;
  for(let dy=-11;dy<=11;dy++)for(let dx=-11;dx<=11;dx++){const c=g(dx,dy);if(own===2?c!==2:c===0)s+=23-Math.abs(dx)-Math.abs(dy);}
  if(own===2)return Math.max(20000,60000-16*s);if(s>=4500)return 0;if(s>=2289)return 4500-s;const v=22600-9*s;return v<2000?2000:v>20000?20000-s:v;}
function underKeel(seaCm,depthM){if(seaCm===null||seaCm===undefined)return null;const m=Math.trunc((seaCm-500-Math.round(depthM*100))/100);return m>400?null:m;}
function chart(get){const {w,h}=CHART,px=new Uint8Array(w*h);let found=0;
  for(let r=0;r<7;r++)for(let c=0;c<7;c++){const d=get('map'+r+c+'.bmp');if(!d)continue;const p=A.pictures(d)[0];if(!p||p.w!==320||p.h!==200)continue;found++;const add=p.ox-18;
    for(let y=0;y<200;y++){const o=(r*200+y)*w+c*320;for(let x=0;x<320;x++){const v=p.px[y*320+x];px[o+x]=v===255?0:v+add;}}}
  if(!found)throw new Error('The chart\'s pieces (MAP00.BMP to MAP66.BMP) are not in this archive.');
  return {w,h,px,pieces:found};}
const CHART_SEA=[0,10,2,6,5,3],CHART_LAND=[1,4,8,9,7],CHART_ICE=11,CHART_RIVER=13;
/* DEPTHMAP.DAT: u16 width, u16 height, a u16 offset for each row, u16 length of what follows, then the rows as runs:
   a byte below 0xC0 is two bits of depth and six of length; from 0xC0 on, two bits of depth, and twelve of length
   with the next byte. 0 land, 1 the shelf, 2 deep water. The same 2240 by 1400 as the chart. */
function depthMap(bytes){const b=asBytes(bytes),w=U16(b,0),h=U16(b,2),base=6+h*2;if(!w||!h||base>b.length)throw new Error('This depth map could not be read.');
  const px=new Uint8Array(w*h);
  for(let r=0;r<h;r++){let p=base+U16(b,4+r*2),x=0;const o=r*w;
    while(x<w&&p<b.length){const c=b[p++];let v,l;if(c>=0xc0){v=(c>>4)&3;l=(c&15)<<8|b[p++];}else{v=c>>6;l=c&63;}if(!l)break;for(let k=0;k<l&&x<w;k++)px[o+x++]=v;}
    if(x!==w)throw new Error('A row of the depth map is not as wide as it says.');}
  return {w,h,px};}

/* STARS.DAT: the night sky, six bytes a star: u16 0 or 1 (1 the fainter), u16 right ascension and i16 declination with
   65536 to the full turn. The first two are Alioth and Alkaid of the Plough. */
function stars(bytes){const b=asBytes(bytes),out=[];for(let p=0;p+6<=b.length;p+=6)out.push({faint:U16(b,p)!==0,ra:U16(b,p+2)*360/65536,dec:I16(b,p+4)*360/65536});return out;}

/* ---------- words ---------- */
/* .ST#: u16 count, then [u16 length, the letters]; .LST: entries that begin with @ and a title line */
function strings(bytes){const b=asBytes(bytes),n=U16(b,0),out=[];let p=2;for(let i=0;i<n&&p+2<=b.length;i++){const l=U16(b,p);out.push(text(b,p+2,l));p+=2+l;}return out;}
function articles(bytes){const t=String.fromCharCode(...asBytes(bytes)).replace(/\r/g,''),out=[];for(const part of t.split(/^@/m)){if(!part.trim())continue;const nl=part.indexOf('\n');out.push({title:(nl<0?part:part.slice(0,nl)).trim(),text:nl<0?'':part.slice(nl+1).trim()});}return out;}

/* ---------- the shell's screens ---------- */
/* .TEM, a screen of the menus as its maker's layout tool wrote it: u32 the screen's number, the name (20 bytes), u32 count, a u32
   offset for each item (from the end of that list), then the items: u32 type (1 a button, 2 a label, 4 and 5 pictures, 8 a box ...),
   the item's name (20 bytes), i16 x, y, width, height, then what that kind needs (a picture's file, a label's words, the look to
   draw it with): given here as the words found in it. */
function template(bytes){const b=asBytes(bytes);if(b.length<32)throw new Error('This screen layout could not be read.');
  const n=U32(b,24),base=28+n*4,items=[];if(!n||n>400||base>b.length||U32(b,28)!==0)throw new Error('This screen layout could not be read.');
  for(let i=0;i<n;i++){const o=base+U32(b,28+i*4),e=i+1<n?base+U32(b,28+(i+1)*4):b.length;if(o+32>b.length||e>b.length||e<o+32)break;
    const words=[];let w='';for(let q=o+32;q<=e;q++){const c=q<e?b[q]:0;if(c>=32&&c<127)w+=String.fromCharCode(c);else{if(w.length>2)words.push(w);w='';}}
    const it={type:U32(b,o),name:text(b,o+4,20),x:I16(b,o+24),y:I16(b,o+26),w:I16(b,o+28),h:I16(b,o+30),words,flags:b[o+34]};
    /* after the 32 bytes every item has, 12 bytes (the third its alignment: 1 centred), then by kind (read from every .TEM): */
    const q=o+44,str=at=>{let z=at;while(z<e&&b[z])z++;return {t:text(b,at,z-at),end:z+1};},u32=at=>at+4<=e?U32(b,at):0;
    if(it.type===2||it.type===8||it.type===9||it.type===15){it.look=u32(q);if(it.type===2&&q+8<e)it.text=str(q+8).t;}   /* a label: its look, 4 bytes, its words */
    else if(it.type===1){const S=str(q);it.text=S.t;it.look=u32(S.end);it.action=u32(S.end+4);it.key=u32(S.end+8);}   /* a button: words, look, where it leads, its key */
    else if(it.type===14){const S=str(q);it.text=S.t;it.checked=b[S.end+2]===1;it.look=u32(S.end+4);it.id=u32(S.end+8);}   /* a box to tick */
    else if(it.type===17){const S=str(q);it.text=S.t;it.look=u32(S.end);it.id=u32(S.end+4);it.list=text(b,S.end+12,20);it.pick=S.end+34<=e?U16(b,S.end+32):0;it.title=text(b,S.end+34,Math.min(24,e-S.end-34));}   /* a choice from a word list */
    else if(it.type===4||it.type===5){it.file=text(b,q,20);it.frame=q+22<=e?U16(b,q+20):0;}   /* a picture, and which of its file's pictures (left out: the first) */
    else if(it.type===6){it.colour=q+2<=e?U16(b,q):0;}
    items.push(it);}
  return {id:U32(b,0),name:text(b,4,20),items};}
/* .DDA, the menus' films (read in round 10, drawn as the original's boxes show them in DOSBox): u16 frames, u16 the rate (frames a
   second, reading), u32, u32, u32 the longest frame; the first frame after u16 (0x0101) and u32 its length, each other after a u32
   length. A frame is drawn over the last on a screen 320 across: 1 to 0x7F that many colours, 00 n c a run of n, 0x81 to 0xFF a
   short skip, 0x80 u16 k: k 0 the frame's end, top bit clear a skip of k, top bits 10 a copy of the next k & 0x3FFF colours, 11 a
   run of k & 0x3FFF of the next colour (round 13: RANK.DDA's first frame is four long runs filling the screen, which the old
   reading took as skips; the medal films use long runs and copies too). Returns the frames cut to where they draw: {w, h, x0, y0, rate, bg (the first frame's corner: the screen round the box), frames:[Uint8Array]} */
function dda(bytes){const b=asBytes(bytes);if(b.length<22)throw new Error('This is not a film.');const n=U16(b,0),rate=U16(b,2)||10,cv=new Uint8Array(320*400),seen=new Uint8Array(320*400);let o=0x12,L=U32(b,o);o+=4;const frames=[];
  let x0=320,y0=400,x1=-1,y1=-1;
  const play=(q,end,first)=>{let i=0;while(q<end){const c=b[q];
      if(c===0x80){if(q+2>=end)break;const k=b[q+1]|b[q+2]<<8;q+=3;if(!k)break;
        if(!(k&0x8000))i+=k;   /* a long skip */
        else if(!(k&0x4000)){const m=k&0x3FFF;for(let j=0;j<m&&q+j<end;j++,i++)if(i<cv.length){cv[i]=b[q+j];if(!first)seen[i]=1;}q+=m;}   /* a long copy */
        else{const m=k&0x3FFF,v=b[q];q++;for(let j=0;j<m;j++,i++)if(i<cv.length){cv[i]=v;if(!first)seen[i]=1;}}}   /* a long run */
      else if(c>0x80){i+=c-0x80;q++;}
      else if(c===0){if(q+2>=end)break;const k=b[q+1],v=b[q+2];for(let j=0;j<k;j++,i++)if(i<cv.length){cv[i]=v;if(!first)seen[i]=1;}q+=3;}
      else{for(let j=0;j<c&&q+1+j<end;j++,i++)if(i<cv.length){const v=b[q+1+j];cv[i]=v;if(!first)seen[i]=1;}q+=1+c;}}};
  let bg=0;for(let f=0;f<n&&o+L<=b.length;f++){play(o,o+L,f===0);if(!f)bg=cv[0];frames.push(cv.slice());o+=L;if(o+4>b.length)break;L=U32(b,o);o+=4;}
  for(let i=0;i<seen.length;i++)if(seen[i]){const x=i%320,y=(i/320)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(x1<0)return {w:0,h:0,rate,bg,frames:[]};const w=x1-x0+1,h=y1-y0+1;
  return {w,h,x0,y0,rate,bg,frames:frames.map(F=>{const o2=new Uint8Array(w*h);for(let y=0;y<h;y++)o2.set(F.subarray((y+y0)*320+x0,(y+y0)*320+x0+w),y*w);return o2;})};}
/* the nightclub's rumours (SHELL\SW RUMORLOG.DAT): u16 count, then LZHUF (RabDyn kind 3) to the end; each: u16 year (39 for 1939), month,
   day, u16 (15), u8, u16 length, the words (ending in a newline) */
function rumors(bytes,unpack){const b=asBytes(bytes),n=U16(b,0),o=unpack(3,b.subarray(2),Math.max(4096,b.length*4)),out=[];let p=0;
  for(let i=0;i<n&&p+11<=o.length;i++){const y=U16(o,p),m=U16(o,p+2),d=U16(o,p+4),len=U16(o,p+9);if(p+11+len>o.length)break;out.push({y:1900+y,m,d,text:text(o,p+11,len).replace(/\s+$/,'')});p+=11+len;}
  return out;}
/* the radio log (SIM\RADIOLOG.DAT, round 10): u16 the simulator's count (below), then LZHUF (RabDyn kind 3); each message u16 year (39), month, day, u8 hour,
   u8 minute, u16 its length (high byte first), the words; a message beginning "!" is an important one, others go on from it */
function radioLog(bytes,unpack){const b=asBytes(bytes),o=unpack(3,b.subarray(2),Math.max(4096,b.length*6)),out=[];let p=0;
  while(p+10<=o.length){const y=U16(o,p),m=U16(o,p+2),d=U16(o,p+4),h=o[p+6],mi=o[p+7],len=(o[p+8]<<8)|o[p+9];if(y<39||y>45||m<1||m>12||d<1||d>31||h>23||mi>59||p+10+len>o.length)break;
    const t=text(o,p+10,len).replace(/\s+$/,'');out.push({y:1900+y,m,d,h,mi,important:t[0]==='!',text:t.replace(/^!/,'')});p+=10+len;}
  out.count=U16(b,0);return out;}   /* count: the u16 at its head, which the simulator reads before unpacking (0x35F74) and takes that many
   messages (0x35F97): 0 in the English floppy and CD (so the original shows none of them, seen in DOSBox in round 13), 455 in the French and German */
/* a career saved by the shell (SHELL\SW GAME00.SAV to GAME09.SAV, PS.EXE ".SAV"; read from saves made in DOSBox): its title (40 bytes,
   "Kretz in port 10/1/39"), then the career as the hall of fame's record: +2 u16 the day (days from 1 January 1900), +4 u16 the
   career's first day, +6 u16 the flotilla (reading), +10 the name (20 bytes), +0x20 u8 the rank, +0x23 u8 the base, +0x24 the
   grid (5 bytes), +0x2F u32 tonnage, +0x33 u32 score, +0x39 u16 ships sunk, +0x3F u16 the boat's number, +0x41 u8 her type, then
   the ships sunk (10 bytes each) */
function careerSave(bytes){const b=asBytes(bytes);if(b.length<0x28+0x6F)throw new Error('This is not a saved career.');const o=0x28,ships=U16(b,o+0x39),list=[];
  for(let k=0;k<ships&&o+0x6F+k*10+10<=b.length;k++){const q=o+0x6F+k*10;list.push({day:U16(b,q),kind:U16(b,q+2),cls:U16(b,q+4),tons:U32(b,q+6)});}
  return {title:text(b,0,40),day:U16(b,o+2),startDay:U16(b,o+4),flotilla:U16(b,o+6),name:text(b,o+10,20),rank:b[o+0x20],base:b[o+0x23],grid:text(b,o+0x24,5),
    tons:U32(b,o+0x2F),score:U32(b,o+0x33),portDays:U16(b,o+0x37),sunk:list,number:U16(b,o+0x3F),type:b[o+0x41],boatPatrols:b[o+0x42]};}
/* a career written back over the player's own save it came from (its other bytes kept as they were): the title, the day, the name,
   rank, base, tonnage, score, the ships sunk, the boat's number and type */
function careerSaveWrite(orig,c,title){const b0=asBytes(orig),o=0x28,n=(c.sunk||[]).length,b=new Uint8Array(o+0x6F+n*10);b.set(b0.subarray(0,Math.min(b0.length,o+0x6F)));
  const w16=(a,v)=>{b[a]=v&255;b[a+1]=(v>>8)&255;},w32=(a,v)=>{w16(a,v&0xffff);w16(a+2,(v>>>16)&0xffff);},str=(a,t,len)=>{for(let k=0;k<len;k++)b[a+k]=k<t.length?t.charCodeAt(k)&255:0;};
  str(0,String(title).slice(0,39),40);w16(o+2,c.day|0);str(o+10,String(c.name).slice(0,19),20);b[o+0x20]=c.rank|0;b[o+0x23]=c.base|0;w32(o+0x2F,c.tons|0);w32(o+0x33,c.score|0);w16(o+0x39,n);w16(o+0x3F,c.number|0);b[o+0x41]=c.type|0;if(c.portDays!==undefined)w16(o+0x37,c.portDays|0);if(c.boatPatrols!==undefined)b[o+0x42]=Math.min(255,c.boatPatrols|0);
  (c.sunk||[]).forEach((q,k)=>{const a=o+0x6F+k*10;w16(a,q.day|0);w16(a+2,q.kind==='escort'?10:q.kind==='warship'?11:6);w16(a+4,q.clsN!==undefined?q.clsN:q.cls==='tanker'?1:q.cls==='troopship'?2:0);w32(a+6,q.tons|0);});return b;}
/* the hall of fame (SHELL\SW TOP_MISS.DAT, TOP_CAR.DAT, the player's own; as read, checked on the original's screens in DOSBox):
   u16 count, then each record: 0x6F bytes (+10 the name, 20 bytes; +0x2F u32 tonnage; +0x33 u32 score; +0x39 u16 ships sunk),
   then 10 bytes for each ship sunk (u16 day, u16 kind, u16, u32 tons) */
function hallOfFame(bytes){const b=asBytes(bytes),out=[];if(b.length<2)return out;const n=U16(b,0);let o=2;
  for(let i=0;i<n&&o+0x6F<=b.length;i++){const ships=U16(b,o+0x39),rec={name:text(b,o+10,20),tons:U32(b,o+0x2F),score:U32(b,o+0x33),sunk:ships,list:[]};
    for(let k=0;k<ships&&o+0x6F+k*10+10<=b.length;k++){const q=o+0x6F+k*10;rec.list.push({day:U16(b,q),kind:U16(b,q+2),cls:U16(b,q+4),tons:U32(b,q+6)});}
    out.push(rec);o+=0x6F+ships*10;}
  return out;}
/* .FNT: 'FNT:' u32 size; u8 kind (0xff one bit a pixel, 0xfd a byte a pixel of colours 0 to 3, 0xfe not read), u8 widest,
   u8 height, u8 baseline, u8 first letter, u8 letters (0: 256), u16 unpacked length, then a packed part (RabDyn.packed: u8
   packing, u32 length): u16 offset of each letter, a width for each, then the letters' rows (one bit: rows of whole bytes) */
function font(bytes){const b=asBytes(bytes);if(text(b,0,4)!=='FNT:'||b.length<22)throw new Error('This is not a font.');
  const kind=b[8];
  /* a small fixed font (the simulator's 4X6.FNT): u8 width (under 9), u8 height, u8 first, u8 count, then a byte a row, the leftmost pixel the top bit */
  if(kind>0&&kind<=8){const w=kind,h=b[9],first=b[10],count=b[11],data=b.subarray(12),widths=new Uint8Array(count).fill(w+1);
    return {kind:'fixed',h,base:h-1,first,count,widths,widest:w+1,glyph(code){const i=code-first;if(i<0||i>=count)return null;const px=new Uint8Array((w+1)*h);
      for(let y=0;y<h;y++){const r=data[i*h+y]||0;for(let x=0;x<w;x++)px[y*(w+1)+x]=(r>>(7-x))&1;}return {w:w+1,px};}};}
  if(kind!==0xff&&kind!==0xfd)throw new Error('This font is of a kind not read yet.');
  const h=b[10],first=b[12],count=b[13]||256,u=D.packed(b.subarray(16));if(u.length<count*3)throw new Error('This font is shorter than it says.');
  const widths=u.subarray(count*2,count*3),data=u.subarray(count*3),mono=kind===0xff;
  return {kind:mono?'mono':'colour',h,base:b[11],first,count,widths,widest:b[9],
    glyph(code){const i=code-first;if(i<0||i>=count)return null;const w=widths[i],off=U16(u,i*2),px=new Uint8Array(w*h);
      if(mono){const row=Math.ceil(w/8);for(let y=0;y<h;y++)for(let x=0;x<w;x++)px[y*w+x]=(data[off+y*row+(x>>3)]>>(7-(x&7)))&1;}
      else for(let k=0;k<w*h;k++)px[k]=data[off+k]||0;
      return {w,px};}};}
/* a menu item's look: u32 its number, its name (20 bytes), a font or picture (20 bytes), then u16 colours and settings */
function look(bytes){const b=asBytes(bytes);if(b.length<44)throw new Error('This look could not be read.');const words=[];for(let p=44;p+2<=b.length;p+=2)words.push(U16(b,p));
  return {id:U32(b,0),name:text(b,4,20),font:text(b,24,20),words};}
/* .CRN: u32 the screen's number, its name (20 bytes), the layout's name, the picture's name and the palette's name (20 each) */
function screenFile(bytes){const b=asBytes(bytes);if(b.length<68)throw new Error('This screen could not be read.');return {id:U32(b,0),name:text(b,4,20),scr:text(b,28,20),pal:text(b,48,20)};}
/* .EDG, the edge of what is seen through the periscope or the UZO: u16 0, u16 spans a row, u16 first row, u16 rows, then
   for each row where the view begins and ends. Read here when there is one span a row (SCOPE.EDG); the binoculars' two
   barrels are not. */
function edges(bytes){const b=asBytes(bytes),spans=U16(b,2),top=U16(b,4),n=U16(b,6),rows=[];if(spans!==1||8+n*4>b.length)throw new Error('This view edge is of a kind not read yet.');
  for(let i=0;i<n;i++)rows.push([U16(b,8+i*4),U16(b,10+i*4)]);return {top,rows};}

/* ---------- sound ---------- */
/* SOUND/*.RAW: unsigned 8-bit samples, one channel, no header. The rate is not in the file; 11025 a second is the only
   usual rate the simulator's program holds. */
function sound(bytes){const b=asBytes(bytes),samples=new Float32Array(b.length);for(let i=0;i<b.length;i++)samples[i]=(b[i]-128)/128;return {rate:11025,channels:1,samples};}
/* SOUND/*.HMP: 'HMIMIDIP', u32 length at 0x20, u32 tracks at 0x30, u32 ticks a beat, u32 beats a minute, u32 seconds;
   tracks from 0x308: u32 number, u32 length with these twelve bytes, u32 channel group; then events: a delay in sevens
   of bits, the low ones first, the last byte marked by its top bit; then a MIDI message whole (no running status);
   FF 2F ends the track. */
function music(bytes){const b=asBytes(bytes);if(text(b,0,8)!=='HMIMIDIP')throw new Error('This is not HMP music (it does not begin with HMIMIDIP).');
  const n=U32(b,0x30),out={division:U32(b,0x34),bpm:U32(b,0x38),seconds:U32(b,0x3c),tracks:[]};let p=0x308;
  for(let i=0;i<n&&p+12<=b.length;i++){const len=U32(b,p+4),end=Math.min(b.length,p+len),ev=[];let q=p+12,t=0,ended=false;
    while(q<end&&!ended){let d=0,sh=0;for(;;){const c=b[q++];d|=(c&127)<<sh;sh+=7;if(c&128||q>=end)break;}t+=d;
      const st=b[q++];if(st===0xff){const type=b[q++];let l=0;for(;;){const c=b[q++];l=l<<7|(c&127);if(!(c&128)||q>=end)break;}ev.push({t,status:st,type,data:b.subarray(q,q+l)});q+=l;if(type===0x2f)ended=true;}
      else if(st>=0x80){const two=(st&0xf0)!==0xc0&&(st&0xf0)!==0xd0;ev.push({t,status:st,d1:b[q],d2:two?b[q+1]:0});q+=two?2:1;}
      else{ended=true;}}
    out.tracks.push({number:U32(b,p),group:U32(b,p+8),events:ev,whole:ended&&q===end});if(len<12)break;p+=len;}
  return out;}

/* which release the player's copy is: LANGUAGE.TXT's own line ("Version 4.27 sim, 4.7 shell" on the floppy disks of 12 Oct 1994,
   "Version 4.30 sim, 4.8 shell" on the CD of 27 Oct 1994), and whether the CD's On-Line Manual (OLM) came with it */
/* the CD's saved historic set-ups (SIM/SAVE/HISTnn.SAV, the simulator's own save of a whole mission: ours, read from the
   files beside SUBSIM.EXE's save and load code, savegame.cpp): a header (0: its description, 50: the commander, 76: the
   grid square; 42: u16 the day (1 is 1 January 1900), 46: u16 the part of the war, 48: u16 the minute of the day: reading),
   then each object as the simulator holds it in memory behind a u32 0xF3 and a u32 kind (1 the boat, 6 a merchant, 10 an
   escort, 11 a warship): +0 x and +4 z (i32 cm, z to the north), +8 its depth (cm, under the surface negative), +0x184 its
   row in the tables (a pointer: ESCORT.DAT at the tables' +0x215, 48 a row; MERCHANT.DAT +0x426, 34; WARSHIP.DAT +0x59D,
   39; the tables' own address is found from the pointers), the boat's type at +0x195; the convoy (0xF5, 0x334 bytes):
   +0x25 its escorts' count, +0x30 its speed (1/100 kn) */
function histSave(bytes){const b=asBytes(bytes),u16=o=>b[o]|b[o+1]<<8,i32=o=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24,str=(o,n)=>{let t='';for(let i=o;i<o+n&&b[i];i++)t+=String.fromCharCode(b[i]);return t;};
  if(b.length<200)throw new Error('This saved set-up is too short.');
  const day=u16(42),dt=new Date(Date.UTC(1900,0,1)+(day-1)*86400000);
  const H={description:str(0,40),commander:str(50,20),grid:str(76,4),date:[dt.getUTCFullYear(),dt.getUTCMonth()+1,dt.getUTCDate()],period:u16(46),minute:u16(48),boat:null,merchants:[],escorts:[],warships:[],convoy:null};
  const objs=[];for(let i=100;i+0x1a0<b.length;i++){if(b[i]!==0xf3||b[i+1]||b[i+2]||b[i+3])continue;const kind=i32(i+4);if(kind!==1&&kind!==6&&kind!==10&&kind!==11)continue;const o=i+8,x=i32(o),z=i32(o+4),y=i32(o+8);
    if(Math.abs(x)>4e8||Math.abs(z)>4e8||y>100||y<-30000)continue;objs.push({kind,o,x,z,y,ptr:i32(o+(kind===11?0x1a8:0x184))>>>0});}   /* a warship's row at +0x1A8 */
  /* the tables' address: the one that puts every merchant on a row of MERCHANT.DAT and the most escorts on ESCORT.DAT's */
  const M=objs.filter(q=>q.kind===6),E=objs.filter(q=>q.kind===10),WS=objs.filter(q=>q.kind===11),row=(p,T,off,sz,n)=>{const r=(p-T-off)/sz;return r===Math.floor(r)&&r>=0&&r<n?r:-1;};
  let best=null;const cands=new Set();for(const q of M.slice(0,3))for(let r=0;r<11;r++)cands.add(q.ptr-0x426-34*r);for(const q of E.slice(0,3))for(let r=0;r<10;r++)cands.add(q.ptr-0x215-48*r);for(const q of WS.slice(0,2))for(let r=0;r<11;r++)cands.add(q.ptr-0x59d-39*r);
  for(const T of cands){const sc=M.filter(q=>row(q.ptr,T,0x426,34,11)>=0).length*2+E.filter(q=>row(q.ptr,T,0x215,48,10)>=0).length+WS.filter(q=>row(q.ptr,T,0x59d,39,11)>=0).length*2+(T%4===0?.5:0);if(!best||sc>best.sc)best={T,sc};}
  const T=best?best.T:0,cm=v=>v/100;
  for(const q of objs){const p={x:cm(q.x),z:cm(q.z),depth:-cm(q.y)};
    if(q.kind===1){if(!H.boat){const i16=o=>u16(o)<<16>>16;   /* her heading (+0x10: a turn is 65536, anticlockwise from north, so turned here to a compass bearing in radians) and speed (+0x11C, hundredths of a knot) */
      H.boat=Object.assign(p,{type:b[q.o+0x195],heading:((65536-u16(q.o+0x10))%65536)/65536*2*Math.PI,kn:i16(q.o+0x11c)/100});}}
    else if(q.kind===6)H.merchants.push(Object.assign(p,{row:row(q.ptr,T,0x426,34,11)}));
    else if(q.kind===11)H.warships.push(Object.assign(p,{row:row(q.ptr,T,0x59d,39,11)}));
    else{const r=row(q.ptr,T,0x215,48,10);if(r>=0)H.escorts.push(Object.assign(p,{row:r}));}}
  for(let i=100;i+0x340<b.length;i++){if(b[i]!==0xf5||b[i+1]||b[i+2]||b[i+3])continue;const g=i+4,n=b[g+0x25],kn=u16(g+0x30);if(n<=20&&kn>=100&&kn<=3000){H.convoy={escorts:n,kn:kn/100};
      /* its route and course (round 18): +0x30F its place (as the boat's: i32 longitude from 100 W and latitude, whole minutes times
         2048), +0x2B5 up to eleven route places of four i16 (latitude degrees and minutes, longitude degrees and minutes, the
         minutes signed as the degrees), +0x2A7 the next one, +0x30D how many; +0x34 the base course it takes past the last
         (u16, 65536 a turn anticlockwise, as the boat's heading); +0x32 its course now (0 in the saves) */
      const i16=o=>u16(o)<<16>>16,cnt=i16(g+0x30d),leg=i16(g+0x2a7),route=[];
      if(g+0x317<=b.length&&cnt>0&&cnt<=11){for(let k=0;k<cnt;k++){const o=g+0x2b5+8*k;route.push([i16(o)+i16(o+2)/60,i16(o+4)+i16(o+6)/60]);}
        Object.assign(H.convoy,{lon:i32(g+0x30f)/2048/60-100,lat:i32(g+0x313)/2048/60,route,leg:leg>=0&&leg<=cnt?leg:0,base:((65536-u16(g+0x34))%65536)/65536*2*Math.PI});}
      break;}}
  return H;}
function version(lines,names){const L=(lines||[]).find(l=>/^Version [\d.]+ sim, [\d.]+ shell/.test(l))||'',m=/^Version ([\d.]+) sim, ([\d.]+) shell/.exec(L);
  const has=n=>!!(names&&(names.has?names.has(n):names.includes(n)));
  const olm=has('resource.map')&&(has('1.sct')||has('sierra.exe')),cd=olm||(m&&parseFloat(m[1])>=4.3);   /* both releases carry MAIN_CD.TEM */
  return {sim:m?m[1]:null,shell:m?m[2]:null,cd:!!cd,olm:!!olm,name:cd?'CD':'floppy'};}
/* the CD's file names: its file system has no # (SUBTYPE.ST_, CST_EDIT.TEM, 2_BUTT.DEF for the floppy's SUBTYPE.ST#, ...) */
const alias=n=>{n=String(n).toLowerCase();if(/\.st_$/.test(n))return n.slice(0,-1)+'#';if(n==='cst_edit.tem'||n==='cst_edit.crn')return n.replace('_','#');if(n==='2_butt.def')return '2-butt.def';return n;};
const api={radioLog,dda,rumors,careerSaveWrite,careerSave,hallOfFame,version,alias,histSave,dyn:A.dyn,layers:A.layers,palette:A.palette,screen:A.screen,pictures:A.pictures,vol,shape,drawOrder,ramps,table,ports,airbases,gridSquares,CHART,CHART_SEA,CHART_LAND,CHART_ICE,CHART_RIVER,project,unproject,chartCell,meripar,useMeripar,seaDepth,underKeel,chart,depthMap,stars,strings,articles,template,edges,font,look,screenFile,sound,music,UNIT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotd=api;
})(typeof window!=='undefined'?window:globalThis);
