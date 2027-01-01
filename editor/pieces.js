/* Ready-made pieces for the map editor: rooms, halls, towers, bridges and stairs that are placed whole and join by their doors.
   Each is drawn as text, one picture for each storey, lowest first. In a picture every square is one character with its walls
   round it, as in the game files: '+' corners, '-' and '|' walls, '=' and ':' doors, '~' and '!' railings (sideways, upright).
     .  floor    space  nothing here    ^ > v <  stairs going up that way    o  an opening onto the storey below
     w water   L lava   T a pillar (solid)   k a ladder up */
   
(function(root){
'use strict';
const E=root.RabMap||(typeof require!=='undefined'?require('./model.js'):null);
const PIECES=[
 {id:'room',name:'Small room',group:'Rooms',plan:[['+--+--+--+','|.  .  . |','+  +  +  +','|.  .  . |','+  +  +  +','|.  .  . |','+--+==+--+']]},
 {id:'hall',name:'Pillar hall',group:'Rooms',plan:[['+--+--+==+--+--+','|.  .  .  .  . |','+  +--+  +--+  +','|. |T |. |T |. |','+  +--+  +--+  +','|.  .  .  .  . |','+  +--+  +--+  +','|. |T |. |T |. |','+  +--+  +--+  +','|.  .  .  .  . |','+--+--+==+--+--+']]},
 {id:'corridor',name:'Corridor',group:'Ways',plan:[['+==+','|. |','+  +','|. |','+  +','|. |','+  +','|. |','+==+']]},
 {id:'corner',name:'Corner',group:'Ways',plan:[['   +--+--+','   |.  . :','   +  +--+','   |. |   ','+  +==+  +']]},
 {id:'cross',name:'Crossing',group:'Ways',plan:[['+  +==+  +','   |. |   ','+--+  +--+',':.  .  . :','+--+  +--+','   |. |   ','+  +==+  +']]},
 {id:'pool',name:'Pool room',group:'Rooms',plan:[['+--+--+--+--+--+','|.  .  .  .  . |','+  +  +  +  +  +','|.  w  w  w  . |','+  +  +  +  +  +','|.  w  w  w  . |','+  +  +  +  +  +','|.  .  .  .  . |','+--+--+==+--+--+']]},
 {id:'stairs',name:'Stair room',group:'Storeys',plan:[['+--+--+--+','|.  .  . |','+  +  +  +','|.  ^  . |','+  +  +  +','|.  ^  . |','+  +  +  +','|.  ^  . |','+  +  +  +','|.  ^  . |','+  +  +  +','|.  .  . |','+--+==+--+'],
   ['+--+==+--+','|.  .  . |','+  +  +  +','|. !o !. |','+  +  +  +','|. !o !. |','+  +  +  +','|. !o !. |','+  +  +  +','|. !o !. |','+  +~~+  +','|.  .  . |','+--+--+--+']]},
 {id:'tower',name:'Tower',group:'Storeys',plan:[['+--+--+--+','|k  .  . |','+  +  +  +','|.  .  . |','+  +  +  +','|.  .  . |','+--+==+--+'],['+--+--+--+','|.  .  k |','+  +  +  +','|.  .  . |','+  +  +  +','|.  .  . |','+--+--+--+'],['+~~+~~+~~+','!.  .  . !','+  +  +  +','!.  .  . !','+  +  +  +','!.  .  . !','+~~+~~+~~+']]},
 {id:'gallery',name:'Hall with a gallery',group:'Storeys',plan:[['+--+--+--+--+--+--+','|.  .  .  .  .  . |','+  +  +  +  +  +  +','|.  .  .  .  .  ^ |','+  +  +  +  +  +  +','|.  .  .  .  .  ^ |','+  +  +  +  +  +  +','|.  .  .  .  .  ^ |','+  +  +  +  +  +  +','|.  .  .  .  .  ^ |','+  +  +  +  +  +  +','|.  .  .  .  .  . |','+--+--+==+--+--+--+'],
   ['+--+--+--+--+--+--+','|.  .  .  .  .  . |','+  +~~+~~+~~+~~+  +','|. !o  o  o  o  o |','+  +  +  +  +  +  +','|. !o  o  o  o  o |','+  +  +  +  +  +  +','|. !o  o  o  o  o |','+  +  +  +  +  +  +','|. !o  o  o  o  o |','+  +~~+~~+~~+~~+~~+','|.  .  .  .  .  . |','+--+--+--+--+--+--+']]},
 {id:'bridge',name:'Bridge hall',group:'Storeys',plan:[['+--+--+--+--+--+','|.  .  k  .  . |','+  +  +  +  +  +','|.  .  .  .  . |','+  +  +  +  +  +',':.  .  .  .  . :','+  +  +  +  +  +','|.  .  .  .  . |','+  +  +  +  +  +','|.  .  .  .  . |','+--+--+--+--+--+'],
   ['+--+--+==+--+--+','|o  o !. !o  o |','+  +  +  +  +  +','|o  o !. !o  o |','+  +  +  +  +  +','|o  o !. !o  o |','+  +  +  +  +  +','|o  o !. !o  o |','+  +  +  +  +  +','|o  o !. !o  o |','+--+--+==+--+--+']]},
 {id:'shaft',name:'Ladder shaft',group:'Storeys',plan:[['+--+','|k |','+==+'],['+==+','|. |','+--+']]},
 {id:'pit',name:'Lava pit',group:'Rooms',plan:[['+--+--+--+--+--+','|.  .  .  .  . |','+  +  +  +  +  +','|.  L  L  L  . |','+  +  +  +  +  +','|.  L  L  L  . |','+  +  +  +  +  +','|.  .  .  .  . |','+--+--+==+--+--+']]}];
const EDGE={'-':'#','|':'#','=':'D',':':'D','~':'h','!':'h',' ':'.'},WAY={'^':0,'>':1,'v':2,'<':3},SURF={'.':1,w:2,L:3,T:5,k:1,'^':1,'>':1,v:1,'<':1};
function build(def){const plan=def.plan,h=(plan[0].length-1)/2,w=(Math.max(...plan[0].map(r=>r.length))-1)/3,CEIL=10,ROOM=E.ROOM,p={w,h,name:def.name,storeys:[]},ch=(q,x,y)=>((plan[q]||[])[y*2+1]||'')[x*3+1]||' ';
  plan.forEach((R,q)=>{const cells=[],things=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=ch(q,x,y),e=[R[y*2][x*3+1],(R[y*2+1][x*3+3]||' '),R[y*2+2][x*3+1],R[y*2+1][x*3]].map(v=>EDGE[v]||'.').join('');
      if(c===' '){cells.push(null);continue;}if(c==='o'){cells.push({surface:0,floor:0,ceiling:CEIL,edges:e});continue;}
      let top=CEIL;for(let k=q+1;ch(k,x,y)==='o';k++)top=ROOM*(k-q)+CEIL;const cell={surface:c==='.'?-1:SURF[c]||1,floor:0,ceiling:top,edges:e};
      if(WAY[c]!==undefined){const d=WAY[c],[ux,uy]=E.DIRS[d];cell.surface=-1;let a=0,b=0;while(ch(q,x-ux*(a+1),y-uy*(a+1))===c)a++;while(ch(q,x+ux*(b+1),y+uy*(b+1))===c)b++;const n=a+b+1,l=Math.round(ROOM*a/n),t=Math.round(ROOM*(a+1)/n);cell.corners=d===0?[t,t,l,l]:d===2?[l,l,t,t]:d===1?[l,t,t,l]:[t,l,l,t];cell.floor=l;cell.stair=d+1;}
      if(c==='L')cell.floor=0;if(c==='k'){cell.surface=-1;things.push({x,y,kind:'ladder',name:'Ladder'});}cells.push(cell);}
    p.storeys.push({dz:ROOM*q,cells,things});});
  return p;}
const api={list:PIECES,get:id=>build(PIECES.find(p=>p.id===id))};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabPieces=api;
})(typeof window!=='undefined'?window:globalThis);
