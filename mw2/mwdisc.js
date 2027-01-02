/* Rabblings engine: MechWarrior 2, the player's files wherever they lie, through the engine's own reader (import/gamedisc.js). Our own code.
     await MWDISC.open(by) -> what RabGameDisc.open gives; by: Map of NAME -> {size, read() -> bytes, blob?} */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,G=()=>node?require('../import/gamedisc.js'):root.RabGameDisc;
/* the same name may lie in several folders of a disc: the game's own folder goes first */
const rank=p=>/^(GBL|MECH2|MW2)\//.test(p)?0:/^SMK\//.test(p)?1:p.includes('/')?3:2;
async function open(by){const D=await G().open(by,{rank,longest:900});if(D.image)D.said.length=0;return D;}
const api={open};
if(node)module.exports=api;else root.MWDISC=api;
})(typeof window!=='undefined'?window:globalThis);
