/* A change a script, a door or a lever has made to a map, put onto the maps as the files have them. The page keeps these changes with the game (play().edits) and
   redoes them whenever the maps are read again; wox.js reads them out of the original's own saves and writes them back. Our own code.
     XeenEdits.apply(mazes,e)    mazes: Map(number -> a map of XEEN.readSide)    e: {side, maze, kind, ...}
       wall {x,y,dir,val} one side of a square and the matching side beyond     surf {x,y,val} the ground of a square     obj {i,x,y} a thing moves (-128: gone)
       look {x,y,val} the thing on a square becomes another picture     wobj {i,x,y} a wall picture moves
       and the three that only a save of the original brings: sq {x,y,val} the whole word of a square, cell {x,y,val} its flags (the low seven bits), slot {i,val} which of the map's pictures a thing has
     XeenEdits.same(a,b)     do both change the same thing? Then the later one stands alone */
(function(root){
'use strict';
const DIR_SHIFT=[12,8,4,0],DIR_STEP=[[0,1],[1,0],[0,-1],[-1,0]];   /* north, east, south, west */
function apply(mazes,e){const m=mazes.get(e.maze);if(!m)return;
 if(e.kind==='obj'){const o=m.mob&&m.mob.objects[e.i];if(o){o.x=e.x;o.y=e.y;}return;}
 if(e.kind==='slot'){const o=m.mob&&m.mob.objects[e.i];if(o)o.i=e.val;return;}
 if(e.kind==='look'){const o=m.mob&&m.mob.objects.find(o=>o.x===e.x&&o.y===e.y),i=m.mob?m.mob.objectSprites.indexOf(e.val):-1;if(o&&i>=0)o.i=i;return;}
 if(e.kind==='wobj'){const o=m.mob&&m.mob.wallItems[e.i];if(o){o.x=e.x;o.y=e.y;}return;}
 if(e.kind==='sq'||e.kind==='cell'){if(!(e.x>=0&&e.x<16&&e.y>=0&&e.y<16))return;const i=e.y*16+e.x;if(e.kind==='sq')m.wall[i]=e.val;else m.cell[i]=(m.cell[i]&0x80)|(e.val&0x7f);return;}
 if(e.kind==='surf'){let mm=m,lx=e.x,ly=e.y;for(let g=0;g<8&&(lx<0||ly<0||lx>15||ly>15);g++){let k;if(lx<0){k='west';lx+=16;}else if(lx>15){k='east';lx-=16;}else if(ly<0){k='south';ly+=16;}else{k='north';ly-=16;}const n=mazes.get(mm[k]);if(!n)return;mm=n;}
  if(lx<0||ly<0||lx>15||ly>15)return;const i=ly*16+lx;if(mm.outdoors)mm.wall[i]=(mm.wall[i]&0xFFF0)|(e.val&15);else mm.cell[i]=(mm.cell[i]&~7)|(e.val&7);return;}   /* the ground of a square (outdoors the low four bits, indoors the cell's three) */
 if(e.kind!=='wall'&&e.kind!==undefined)return;
 /* a wall side: find the square (it may lie in a neighbouring map) and set that side, and the matching side of the square beyond */
 const find=(mm,x,y,stay)=>{for(let g=0;g<8&&(x<0||y<0||x>15||y>15);g++){let k;if(x<0){k='west';x+=16;}else if(x>15){k='east';x-=16;}else if(y<0){k='south';y+=16;}else{k='north';y-=16;}const n=mazes.get(mm[k]);if(n)mm=n;else if(!stay)return null;}return x<0||y<0||x>15||y>15?null:[mm,x,y];};
 const put=([mm,lx,ly],dir,val)=>{const i=ly*16+lx,sh=DIR_SHIFT[dir];mm.wall[i]=(mm.wall[i]&~(15<<sh))|((val&15)<<sh);};
 const at=find(m,e.x,e.y,true);if(!at||!DIR_STEP[e.dir])return;   /* (game) 1b98:249d, 09cc:29c0: with no map on that side the number is taken round into this one (the Witch's Tower, level 4: 25 is square 9) */
 put(at,e.dir,e.val);const [dx,dy]=DIR_STEP[e.dir],beyond=find(at[0],at[1]+dx,at[2]+dy);if(beyond)put(beyond,(e.dir+2)&3,e.val);}
const byNumber=k=>k==='obj'||k==='wobj'||k==='slot';
const same=(x,e)=>x.side===e.side&&x.maze===e.maze&&x.kind===e.kind&&(byNumber(e.kind)?x.i===e.i:x.x===e.x&&x.y===e.y&&x.dir===e.dir);
const XeenEdits={apply,same,DIR_SHIFT,DIR_STEP};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenEdits;else root.XeenEdits=XeenEdits;
})(typeof self!=='undefined'?self:this);
