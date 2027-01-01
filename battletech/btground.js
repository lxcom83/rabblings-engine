/* BattleTech: The Crescent Hawk's Inception: what each dot of the land's tiles is, for the painted ground (render/ground2d.js). Our own code; learnt by looking at the
   tile sheets of the player's own copy. Tiles 0-15 are water and shore, 16-47 wood, 48-63 rock, 64-67 grass, 69-78 road (74 is a wreck), and from 79 on the towns. stands(tile): 1, 2 or 3: a thing raised in 3D there, on grass, on a floor, or rubble, so its own dots are not drawn.
     RabBTGround.kind(amiga, KIND, stands) -> f(tile, colour, x, y, dots) */
(function(root){
'use strict';
function kind(amiga,K,stands){const set=(...a)=>{const s=new Uint8Array(256);for(const c of a)s[c]=1;return s;},green=amiga?set(8,9,10):set(2,10),blue=amiga?set(4,5):set(5,9),red=amiga?set(0,6,7):set(0,4,6),leaf=amiga?set(0,8,10):set(0,1,5,8,9,10),grey=amiga?set(0,11,12,13,14):set(0,1,7,8),floor=amiga?14:9;
  return (t,c,x,y,d)=>{const s=stands?stands(t):0;if(s)return s===2?K.PAVED:s===3&&!green[c]?K.EARTH:K.GRASS;
    if(t<16)return blue[c]?K.WATER:red[c]?K.EARTH:K.GRASS;
    if(t<48)return leaf[c]?K.WOOD:K.GRASS;
    if(t<64)return green[c]?K.GRASS:K.ROCK;
    if(t<68)return K.GRASS;
    if(t>68&&t<79&&t!==74)return green[c]?K.GRASS:K.ROAD;
    if(t===81)return blue[c]?K.WATER:grey[c]?K.ROAD:red[c]?K.EARTH:K.GRASS;
    if(t>86&&t<92)return K.KEEP;   /* the crowd at the Arena */
    if(green[c])return K.GRASS;
    if(c===floor&&(!x||d[y*16+x-1]===c)&&(x>14||d[y*16+x+1]===c)&&(!y||d[y*16-16+x]===c)&&(y>14||d[y*16+16+x]===c))return K.PAVED;
    return K.KEEP;};}
const api={kind};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTGround=api;
})(typeof self!=='undefined'?self:this);
