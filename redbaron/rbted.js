/* Rabblings Engine: Red Baron 3D's maps (BARON0.TED to BARON4.TED), read from the player's own files. Our own code.

     RabRBTed.read(bytes) -> {blocks, rows, side, depth, block, lists, grid(L)}
       blocks, rows   blocks across and down (16 by 16 for Verdun, 4 by 4 for the island); a block is 2^18 world units
       grid(L)  -> {n, nd, cell, h: Float32Array((n+1)*(nd+1)) corner heights in steps, m: Uint8Array(n*nd) materials (255 none)}
                   for detail level L (0 coarsest to 6 finest; the sparse levels 5 and 6 are left out)

   The file is a VOL archive whose entries are numbered, not named:
     100     the map's header: ... 2^20 world units a side, 7 detail levels
     200     the material lists it was made with (sbaron.dml for summer: s, f and w lists are the seasons)
     500+i   block i's header, 262644+i block i's data, blocks row by row from the north west
   A block's data: u32 100, then for each detail level from 6 down to 0 six u32 (a pointer of the program's, count,
   level, level, full, size), then the entries of each level in that order. An entry is 32 bytes: a 2 by 2 of cells,
   top left, top right, bottom left, bottom right. A cell is 8 bytes: u16 (0x4000 and its place, or 0), its four corner
   heights (top left, bottom left, bottom right, top right), the material, 0. Levels 0 to 4 are full grids, row by row;
   5 and 6 only where the ground needs more detail. The material is an index into the season's list, whose pictures
   come four times over: index = picture * 4 + quarter turns. */
(function(root){
'use strict';
const U32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
function entries(b){if(tag(b,0)!=='VOL ')throw new Error('This is not a Red Baron map file.');let p=8;const E=new Map();
  while(p+8<=b.length){const t=tag(b,p),sz=U32(b,p+4)&0x7fffffff;
    if(t==='voli'){for(let q=p+8;q+14<=p+8+sz;q+=14){const id=U32(b,q),off=U32(b,q+4),size=U32(b,q+8);if(!off)continue;if(tag(b,off)!=='VBLK')throw new Error('The map file is damaged.');E.set(id,b.subarray(off+8,off+8+size));}break;}
    if(t!=='volh'&&t!=='vols')break;p+=8+sz;}
  return E;}
function read(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),E=entries(b);
  const ids=[...E.keys()].filter(k=>k>=262644&&k<262644+4096).sort((a,c)=>a-c),head=E.get(100);
  /* the header gives the map's size in world units across and down; a block is 2^18 units */
  const sx=head?U32(head,28):0,sy=head?U32(head,32):0,BLOCK=262144;let nx=Math.round(sx/BLOCK),ny=Math.round(sy/BLOCK);
  /* the map's own blocks come first; some maps keep a few more after them, of five levels, for far-off ground */
  if(!nx||!ny||nx*ny>ids.length){nx=ny=Math.floor(Math.sqrt(ids.length));}
  if(!ids.length||nx*ny>ids.length)throw new Error('The map file has '+ids.length+' blocks, too few for its size.');
  ids.length=nx*ny;
  const nb=nx,side=nx*BLOCK;
  /* the season's material lists the map names, e.g. C:\Ted\sbaron.dml */
  const lists=[];const t200=E.get(200);if(t200){const s=String.fromCharCode(...t200);for(const m of s.matchAll(/([a-z0-9_]+)\.dml/gi))if(!lists.includes(m[1].toLowerCase()))lists.push(m[1].toLowerCase());}
  function level(d,want){let o=172;for(let g=0;g<7;g++){const cnt=U32(d,4+g*24+4),L=U32(d,4+g*24+8);if(L===want)return {o,cnt};o+=cnt*32;}return null;}
  const cache=new Map();
  function grid(L){if(cache.has(L))return cache.get(L);if(L>4)throw new Error('Only the full levels 0 to 4 are read.');
    const per=2<<L,n=nx*per,nd=ny*per,h=new Float32Array((n+1)*(nd+1)),m=new Uint8Array(n*nd).fill(255),W=n+1;
    ids.forEach((id,bi)=>{const d=E.get(id),bx=bi%nx,by=(bi/nx)|0,lv=level(d,L);if(!lv)return;const side2=1<<L;
      for(let e=0;e<lv.cnt&&e<side2*side2;e++){const ex=e%side2,ey=(e/side2)|0;
        for(let c=0;c<4;c++){const q=lv.o+e*32+c*8,cx=bx*per+ex*2+(c&1),cy=by*per+ey*2+(c>>1);
          h[cy*W+cx]=d[q+2];h[(cy+1)*W+cx]=d[q+3];h[(cy+1)*W+cx+1]=d[q+4];h[cy*W+cx+1]=d[q+5];m[cy*n+cx]=d[q+6];}}});
    const g={n,nd,h,m,cell:BLOCK/per};cache.set(L,g);return g;}
  return {blocks:nx,rows:ny,side,depth:ny*BLOCK,block:BLOCK,lists,grid};}
const api={read};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBTed=api;
})(typeof window!=='undefined'?window:globalThis);
