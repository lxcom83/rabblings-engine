/* Rabblings Engine: Red Baron 3D's maps (BARON0.TED to BARON4.TED), read from the player's own files. Our own code.

     RabRBTed.read(bytes) -> {blocks, rows, side, depth, block, lists, grid(L)}
       blocks, rows   blocks across and down (16 by 16 for Verdun, 4 by 4 for the island); a block is 2^18 world units
       grid(L)  -> {n, nd, cell, h: Float32Array((n+1)*(nd+1)) corner heights in steps, m: Uint8Array(n*nd) materials (255 none)}
                   for the full detail levels L = 0 (coarsest) to 4
       heights    Float32Array(256): the height in world units of each stored height step (the map's own table)
       fine(x, y) -> null, or the finer ground inside level 4 cell x, y (levels 5 and 6, kept only where the ground needs them):
                   {h: Float32Array(25) heights in world units on a 5 by 5 of level 6 corners (row by row, as grid's),
                    split: bit q set where quarter q (0 top left, 1 top right, 2 bottom left, 3 bottom right) goes on to level 6,
                    m: [4] the quarters' own materials (255 none: the coarser cell's picture carries on)}
       mapList, listAt(x, y)  the map's material list and that of the block holding level 4 cell x, y (no '.dml')
       count(L) -> how many entries level L holds over the whole map

   The file is a VOL archive whose entries are numbered, not named:
     100     the map's header: ... 2^20 world units a side, 7 detail levels
     200     the material lists it was made with (sbaron.dml for summer: s, f and w lists are the seasons)
     300     the heights: what each stored height step stands for, in world units
     262444  the table of blocks: which block lies at each place
     500+i   block i's header, 262644+i block i's data
   A block's data: u32 100, then for each detail level from 6 down to 0 six u32 (a pointer of the program's, count,
   level, level, full, size), then the entries of each level in that order. An entry is 32 bytes: a 2 by 2 of cells,
   top left, top right, bottom left, bottom right. A cell is 8 bytes: u16 (0x4000 and its place, or 0), its four corner
   heights (top left, bottom left, bottom right, top right), the material, 0. Levels 0 to 4 are full grids, row by row;
   5 and 6 only where the ground needs more detail. The material is an index into the season's list, whose pictures
   come four times over: index = picture * 4 + quarter turns.
   The levels are a tree. A cell whose u16 has 0x4000 is cut in four at the next level: the u16's other 14 bits are the
   number of the entry there that holds its four quarters (for the full levels that is the same as row by row). The
   quarters' outer corners repeat the cell's own (true of every such cell in all five maps). Of an entry's nine heights
   the four at the middles of its edges may be 255: the cell across that edge is not cut, so there is no corner there and
   the edge runs straight (the mean of its ends), which keeps the ground closed. Level 6 never has a material of its own. */
(function(root){
'use strict';
const U32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
function entries(b){if(tag(b,0)!=='VOL ')throw new Error('This is not a Red Baron map file.');let p=8;const E=new Map();
  while(p+8<=b.length){const t=tag(b,p),sz=U32(b,p+4)&0x7fffffff;
    if(t==='voli'){for(let q=p+8;q+14<=p+8+sz;q+=14){const id=U32(b,q),off=U32(b,q+4),size=U32(b,q+8);if(!off)continue;if(tag(b,off)!=='VBLK')throw new Error('The map file is damaged.');E.set(id,b.subarray(off+8,off+8+size));}break;}
    if(t!=='volh'&&t!=='vols')break;p+=8+sz;}
  return E;}
function read(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),E=entries(b);
  const head=E.get(100),root=E.get(262444),BLOCK=262144;
  /* the map's own table of blocks (entry 262444, one more level of the same tree): for each place, row by row, the
     number of the block that lies there. Flanders keeps six of its rows in blocks added after the first 256, and the
     island's rows run the other way, so the blocks are not simply in the order of their numbers. */
  let nx=0,ny=0,ids=[];
  if(root&&root.length>=28+32){const cnt=U32(root,8),s=Math.round(Math.sqrt(cnt));if(s*s===cnt&&root.length>=28+cnt*32){nx=ny=s*2;
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const q=28+((y>>1)*s+(x>>1))*32+((x&1)|(y&1)<<1)*8;ids.push(262644+((root[q]|root[q+1]<<8)&0x3fff)-500);}
    if(ids.some(id=>!E.has(id)))ids=[];}}
  if(!ids.length){/* no table: the blocks in the order of their numbers, the map's size from its header */
    ids=[...E.keys()].filter(k=>k>=262644&&k<262644+4096).sort((a,c)=>a-c);const sx=head?U32(head,28):0,sy=head?U32(head,32):0;nx=Math.round(sx/BLOCK);ny=Math.round(sy/BLOCK);
    if(!nx||!ny||nx*ny>ids.length){nx=ny=Math.floor(Math.sqrt(ids.length));}
    if(!ids.length||nx*ny>ids.length)throw new Error('The map file has '+ids.length+' blocks, too few for its size.');
    ids.length=nx*ny;}
  const nb=nx,side=nx*BLOCK;
  /* the map's own table of heights (entry 300): from byte 36, the height in world units of each stored height 0 to 254
     (255 is no height: its place holds the largest number there is). The Marne's rises ever faster (0, 0, 0, 8, 8, 8,
     16, 24 ... 37048 at 254, near 0.57 h*h); the island's is even, 60 a step. Offset 36 and not 32: the landmarks' own
     heights then fall within 10 feet of the ground twice as often at Verdun (114 of 211 against 67). */
  const heights=new Float32Array(256),t300=E.get(300);
  if(t300&&t300.length>=36+1020)for(let i=0;i<255;i++)heights[i]=U32(t300,36+i*4);else for(let i=0;i<255;i++)heights[i]=i*i*.5722;
  heights[255]=heights[254];
  /* the season's material lists the map names, e.g. C:\Ted\sbaron.dml */
  const lists=[];const t200=E.get(200);if(t200){const s=String.fromCharCode(...t200);for(const m of s.matchAll(/([a-z0-9_]+)\.dml/gi))if(!lists.includes(m[1].toLowerCase()))lists.push(m[1].toLowerCase());}
  /* a block's levels: most have all seven, Flanders' added blocks only levels 6 to 2 (the block's header says how many) */
  function level(d,want,id){const hd=E.get(id-262644+500),G=hd&&hd.length>=44?Math.min(7,U32(hd,40)||7):7;let o=4+G*24;for(let g=0;g<G;g++){const cnt=U32(d,4+g*24+4),L=U32(d,4+g*24+8);if(L===want)return {o,cnt};o+=cnt*32;}return null;}
  const cache=new Map();
  function grid(L){if(cache.has(L))return cache.get(L);if(L>4)throw new Error('Levels 5 and 6 are not full grids: use fine(x, y).');
    const per=2<<L,n=nx*per,nd=ny*per,h=new Float32Array((n+1)*(nd+1)),m=new Uint8Array(n*nd).fill(255),W=n+1;
    ids.forEach((id,bi)=>{const d=E.get(id),bx=bi%nx,by=(bi/nx)|0,lv=level(d,L,id);if(!lv)return;const side2=1<<L;
      for(let e=0;e<lv.cnt&&e<side2*side2;e++){const ex=e%side2,ey=(e/side2)|0;
        for(let c=0;c<4;c++){const q=lv.o+e*32+c*8,cx=bx*per+ex*2+(c&1),cy=by*per+ey*2+(c>>1);
          h[cy*W+cx]=d[q+2];h[(cy+1)*W+cx]=d[q+3];h[(cy+1)*W+cx+1]=d[q+4];h[cy*W+cx+1]=d[q+5];m[cy*n+cx]=d[q+6];}}});
    const g={n,nd,h,m,cell:BLOCK/per};cache.set(L,g);return g;}
  /* the finer ground inside a level 4 cell */
  const lv=new Map(),levels=bi=>{let r=lv.get(bi);if(!r){const d=E.get(ids[bi]);r={d,L:[4,5,6].map(L=>level(d,L,ids[bi]))};lv.set(bi,r);}return r;},fcache=new Map();
  function nine(d,o,P,x0,y0,s){/* an entry's nine heights onto the 5 by 5, s apart; an edge's middle of 255 is the mean of its ends */
    const at=(x,y)=>(y0+y*s)*5+x0+x*s;
    for(let c=0;c<4;c++){const q=o+c*8,x=c&1,y=c>>1;P[at(x,y)]=heights[d[q+2]];P[at(x,y+1)]=heights[d[q+3]];P[at(x+1,y+1)]=heights[d[q+4]];P[at(x+1,y)]=heights[d[q+5]];}
    const mid=(c,k,a,b,m)=>{if(d[o+c*8+2+k]===255)P[m]=(P[a]+P[b])/2;};
    mid(0,3,at(0,0),at(2,0),at(1,0));mid(0,1,at(0,0),at(0,2),at(0,1));mid(1,2,at(2,0),at(2,2),at(2,1));mid(2,2,at(0,2),at(2,2),at(1,2));}
  function fine(cx,cy){if(cx<0||cy<0||cx>=nx*32||cy>=ny*32)return null;const key=cy*nx*32+cx;let r=fcache.get(key);if(r!==undefined)return r;
    const B=levels((cy>>5)*nx+(cx>>5)),d=B.d,L4=B.L[0],L5=B.L[1],L6=B.L[2];r=null;
    if(L4&&L5){const q=L4.o+(((cy&31)>>1)*16+((cx&31)>>1))*32+((cx&1)|(cy&1)<<1)*8,w=d[q]|d[q+1]<<8;
      if(w&0x4000&&(w&0x3fff)<L5.cnt){const o5=L5.o+(w&0x3fff)*32,P=new Float32Array(25),m=[255,255,255,255];let split=0;nine(d,o5,P,0,0,2);
        for(let c=0;c<4;c++){const q5=o5+c*8,w5=d[q5]|d[q5+1]<<8,x0=(c&1)*2,y0=(c>>1)*2,a=y0*5+x0;m[c]=d[q5+6];
          if(w5&0x4000&&L6&&(w5&0x3fff)<L6.cnt){split|=1<<c;const tl=P[a],tr=P[a+2],bl=P[a+10],br=P[a+12];nine(d,L6.o+(w5&0x3fff)*32,P,x0,y0,1);P[a]=tl;P[a+2]=tr;P[a+10]=bl;P[a+12]=br;}
          else{P[a+1]=(P[a]+P[a+2])/2;P[a+5]=(P[a]+P[a+10])/2;P[a+7]=(P[a+2]+P[a+12])/2;P[a+11]=(P[a+10]+P[a+12])/2;P[a+6]=(P[a]+P[a+12])/2;}}
        r={h:P,split,m};}}
    if(fcache.size>60000)fcache.clear();fcache.set(key,r);return r;}
  /* which material list each block's pictures come from (entry 200): u32 100, u32 one more than the blocks, then a record
     of 48 bytes a block from byte 56 (its block number + 500 at byte 4 of it, at byte 36 not 0 where it names a list of its
     own), then the names: the map's own list first, then in the records' order each block's name and, where it has one, its
     list. The Marne, Verdun and Alsace name sbaron and give their railway blocks srails, whose numbers above 183 are other
     pictures (tracks and curves, where sbaron has trenches); Flanders names scoast (the coast's pictures) */
  const own=new Map();let mapList=lists[0]||'';
  if(t200&&t200.length>56){const s=String.fromCharCode(...t200),named=[...s.matchAll(/([a-z0-9_]+)\.dml\0/gi)].map(m=>m[1].toLowerCase()),n=U32(t200,4)-1;
    if(named.length){mapList=named[0];let k=1;for(let i=0;i<n&&56+(i+1)*48<=t200.length;i++){const o=56+i*48;if(U32(t200,o+36)&&k<named.length)own.set(U32(t200,o+4)-500,named[k++]);}}}
  /* the list of the block that level 4 cell (x, y) lies in */
  const listAt=(cx,cy)=>own.get(ids[(cy>>5)*nx+(cx>>5)]-262644)||mapList;
  const count=L=>ids.reduce((a,id)=>{const l=level(E.get(id),L,id);return a+(l?l.cnt:0);},0);
  return {blocks:nx,rows:ny,side,depth:ny*BLOCK,block:BLOCK,lists,mapList,listAt,heights,grid,fine,count};}
const api={read};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBTed=api;
})(typeof window!=='undefined'?window:globalThis);
