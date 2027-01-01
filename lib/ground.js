/* RabGround: one way to ask a level "what is under this point, and can something stand there?",
   whatever the level is made of.

   The engine's games keep their levels in three different shapes: squares (Xeen, Star Trail, the editor's grid maps),
   rooms of any outline with their own floor and ceiling (Doom maps, Ascension), and height fields (Thunderscape, the
   Underworld games). Each game has so far answered the two questions above in its own code. This file gives them one
   shape of answer, so that the parts built once for every game (monsters that walk, things that fall, the automap,
   a future shared player) can be written against it and not against one game's level.

   It holds no level data and draws nothing. An adapter wraps what a game already has:

     RabGround.rooms(level)                 a level from import/doom/wadmesh.js (sectorAt, heights, roomLight)
     RabGround.squares({w,h,size,floor,ceil,solid,light})   a map of squares; floor, ceil, solid and light are
                                            functions of (column, row), so no game has to change how it stores them
     RabGround.heights({floor,ceil,inside,light})           anything else: functions of (x, y)

   Every adapter returns the same thing:

     at(x,y)             -> {floor, ceil, light, id} or null where there is no ground. id names the room or square.
     canStand(x,y,o)     -> true when a body fits there. o: {z, climb, head, radius, drop}
                            z      where its feet are now; without it only the head room is tested
                            climb  the highest step up it can take (default: any)
                            drop   the deepest step down it will take (default: any)
                            head   how tall it is (default 0)
                            radius how wide: the four points round it must hold too (default 0)
                            cross  false: do not test head room at the height it crosses at, only where it lands
     step(x,y,o)         -> the floor it would stand on at (x,y), or null when it cannot go there
     rest(x,y,o)         -> the highest floor under a round body (its middle and eight points on its edge), or null
                            when any of them is off the level, a step too high, or under too low a ceiling. This is
                            the rule for a body that may not hang over anything: a player, a walking monster
   Units are the level's own: the adapter never converts them. */
(function(root){'use strict';
function make(at){
  const fits=(x,y,o)=>{const g=at(x,y);if(!g)return null;const head=o.head||0;if(g.ceil-g.floor<head)return null;
    if(o.z!==undefined){const up=g.floor-o.z;if(o.climb!==undefined&&up>o.climb)return null;if(o.drop!==undefined&&-up>o.drop)return null;
      if(o.cross!==false&&g.ceil-Math.max(g.floor,o.z)<head)return null;}   /* stepping up under a low lintel */
    return g;};
  const step=(x,y,o)=>{o=o||{};const g=fits(x,y,o);if(!g)return null;const r=o.radius||0;
    if(r)for(const [dx,dy] of [[r,0],[-r,0],[0,r],[0,-r]]){const q=at(x+dx,y+dy);
      /* the body's edge may hang over a drop, but may not be inside a wall, a step too high or a ceiling too low */
      if(!q||q.ceil-Math.max(q.floor,g.floor)<(o.head||0)||(o.climb!==undefined&&q.floor-g.floor>o.climb))return null;}
    return g.floor;};
  const rest=(x,y,o)=>{o=o||{};const r=o.radius||0,d=r*.7,head=o.head||0;let best=-Infinity;
    for(const [dx,dy] of [[0,0],[r,0],[-r,0],[0,r],[0,-r],[d,d],[-d,d],[d,-d],[-d,-d]]){const g=at(x+dx,y+dy);if(!g)return null;
      if(o.z!==undefined&&o.climb!==undefined&&g.floor-o.z>o.climb)return null;if(g.ceil-(o.z===undefined?g.floor:Math.max(g.floor,o.z))<head)return null;if(g.floor>best)best=g.floor;}
    return best;};
  return {at,step,rest,canStand:(x,y,o)=>step(x,y,o)!==null};}
const num=(v,d)=>typeof v==='number'&&isFinite(v)?v:d;
function rooms(level){if(!level||typeof level.sectorAt!=='function'||typeof level.heights!=='function')throw new Error('RabGround.rooms: needs a level with sectorAt and heights');
  return make((x,y)=>{const s=level.sectorAt(x,y);if(s<0||s==null)return null;const h=level.heights(s);if(!h)return null;
    return {floor:h.floor,ceil:h.ceil,light:level.roomLight?level.roomLight(s):1,id:s};});}
function squares(m){if(!m||!(m.w>0)||!(m.h>0)||typeof m.floor!=='function')throw new Error('RabGround.squares: needs w, h and floor(column,row)');const size=m.size||1;
  return make((x,y)=>{const c=Math.floor(x/size),r=Math.floor(y/size);if(c<0||r<0||c>=m.w||r>=m.h||(m.solid&&m.solid(c,r)))return null;const f=num(m.floor(c,r),null);if(f===null)return null;
    return {floor:f,ceil:m.ceil?num(m.ceil(c,r),Infinity):Infinity,light:m.light?num(m.light(c,r),1):1,id:r*m.w+c};});}
function heights(m){if(!m||typeof m.floor!=='function')throw new Error('RabGround.heights: needs floor(x,y)');
  return make((x,y)=>{if(m.inside&&!m.inside(x,y))return null;const f=num(m.floor(x,y),null);if(f===null)return null;
    return {floor:f,ceil:m.ceil?num(m.ceil(x,y),Infinity):Infinity,light:m.light?num(m.light(x,y),1):1,id:-1};});}
const api={rooms,squares,heights};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabGround=api;
})(typeof window!=='undefined'?window:globalThis);
