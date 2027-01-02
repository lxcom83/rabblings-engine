/* Classic mode's map (M), as the original draws it: sixteen squares by sixteen round the party, only what a Cartographer has walked, walls and ground from
   the game's own little pictures, the party as a red arrow. Read by us from the player's CD program (0da2:000d) and checked against DOSBox. Our own code. */
(function(root){
'use strict';
const O=root.XeenOurs;   /* our words where the game's own are missing (ours.js) */
const TICK=1000/18.2;
/* the picture for each kind of wall: to the north of a square, and to its west one more; 0: none. 12 moves */
const WALL=[0,18,34,22,16,2,30,32,2,20,28,14,'a',16,24,26],EDGE=WALL.map((v,i)=>i===2?0:v);
function create(H){
 const s=H.screen,F=root.XeenProgram.fmt,W=(a,b)=>H.word(a,b);
 /* o: {w,h,x,y,facing,outdoors,name,X,Y (as written: from the map's own corner), west,east,south,north (nothing lies beyond that side of it), kind (which set of pictures), seen(x,y), cell(x,y) -> {north,west,surface,ground,scenery,top} or null} */
 async function map(get){s.start();s.open(5);let tick=0,flash=0,left=false;
  try{while(!left){const o=get(),pics=picsOf(o);if(!s.sprite(pics))break;
    const bx=o.x-o.X,by=o.y-o.Y,vx=bx+(o.X<8&&o.west?7:o.X>23?23:o.X>8&&o.east?7:o.X),vy=by+(o.Y<8&&o.south?8:o.Y>24?24:o.Y>7&&o.north?8:o.Y),x0=vx-7,y1=vy+7,anim=(tick*2)%8,at=(x,y)=>o.outdoors&&(x<0||y<0||x>=o.w||y>=o.h)?{surface:15}:o.seen(x,y)?o.cell(x,y):null,put=(f,x,y)=>s.draw(pics,f,x,y);
    const wall=(T,v,d)=>{const f=T[v]===undefined?0:T[v];return f==='a'?anim+4+d:f?f+d:-1;},each=f=>{for(let j=0;j<16;j++)for(let i=0;i<16;i++)f(at(x0+i,y1-j),80+10*i,38+8*j,i,j);};
    s.text(5,'\r');
    if(o.outdoors){each((c,X,Y)=>c&&put(c.surface,X,Y));each((c,X,Y)=>c&&c.scenery&&put(16+c.scenery,X,Y));each((c,X,Y)=>c&&c.top&&put(32+c.top,X,Y));}
    else{each((c,X,Y)=>c&&put(0,X,Y));
     for(let j=-1;j<16;j++)for(let i=-1;i<16;i++){const c=at(x0+i,y1-j);if(c&&c.ground)put(36+c.surface,85+10*i,43+8*j);}
     for(let i=0;i<17;i++){const a=at(x0-1,y1-15+i),b=at(x0+i,y1+1);if(a){const f=wall(EDGE,a.north,0);if(f>=0)put(f,70,158-8*i);}if(b){const f=wall(WALL,b.west,1);if(f>=0)put(f,80+10*i,30);}}
     each((c,X,Y,i,j)=>{if(flash&&i===o.x-x0&&j===y1-o.y)s.draw('global.icn',o.facing+1,X+5,Y+4);if(!c)return;const n=wall(WALL,c.north,0),w=wall(WALL,c.west,1);if(n>=0)put(n,X,Y);if(w>=0)put(w,X,Y);});}
    if(!o.outdoors)each((c,X,Y)=>{if(!c)put(1,X,Y);});s.edge(5);   /* outdoors the parchment stays bare (0304: past the rest) */if(!o.outdoors)put(52,76,30);
    if(o.outdoors&&flash)s.draw('global.icn',o.facing+1,80+10*(o.x-x0),38+8*(y1-o.y));
    s.text(5,F(W('X = %d',O.mapNames),o.name,o.X,o.Y,['North','East','South','West'][o.facing]));s.setButtons([]);s.show();
    const k=await s.key(TICK*6);if(k!==null)left=true;flash^=1;tick++;}}
  finally{s.close(5);s.stop();}}
 return {map};}
/* the same map, seven squares by seven round the party, in the corner of the frame (0da2:0a47). asked: the player's own choice, which the saved game keeps; eye: Wizard Eye lasts.
   While it is asked for only what has been walked shows, Wizard Eye or not (0a9d). Nothing is clipped: the frame's own edge is laid over what sticks out. tick: the frame's beat */
function corner(s,o,tick){const g='global.icn',put=(f,x,y)=>s.draw(o.pics,f,x,y),G=(f,x,y)=>s.draw(g,f,x,y);if(!o.asked&&!o.eye)return;   /* the game's name, which is on the frame already */
 const eye=!o.asked,x0=o.x-3,y1=o.y+3,anim=(tick*2+2)%8,at=(x,y)=>o.outdoors&&!o.has(x,y)?o.beyond(x,y):eye||o.seen(x,y)?o.cell(x,y):null,each=f=>{for(let j=0;j<7;j++)for(let i=0;i<7;i++)f(at(x0+i,y1-j),237+10*i,12+8*j,i,j);};
 const wall=(T,v,d)=>{const f=T[v]===undefined?0:T[v];return f==='a'?anim+4+d:f?f+d:-1;};
 if(o.outdoors){G(15,237,12);each((c,X,Y)=>c&&put(c.surface,X,Y));each((c,X,Y)=>c&&c.scenery&&put(16+c.scenery,X,Y));each((c,X,Y)=>c&&c.top&&put(32+c.top,X,Y));G(o.facing+1,267,36);}
 else{each((c,X,Y)=>c&&put(0,X,Y));const dirt=(i,j)=>{const c=at(x0+i,y1-j);if(c&&c.ground)put(36+c.surface,242+10*i,17+8*j);};
  for(let j=0;j<7;j++)for(let i=0;i<7;i++)dirt(i,j);dirt(-1,-1);for(let j=0;j<7;j++)dirt(-1,j);for(let i=0;i<7;i++)dirt(i,-1);
  for(let i=0;i<7;i++){const a=at(x0-1,y1-6+i),b=at(x0+i,y1+1);if(a){const f=wall(EDGE,a.north,0);if(f>=0)put(f,222,60-8*i);}if(b){const f=wall(WALL,b.west,1);if(f>=0)put(f,237+10*i,4);}}
  each((c,X,Y,i,j)=>{if(i===4&&j===4)G(o.facing+1,272,40);if(!c)return;const n=wall(WALL,c.north,0),w=wall(WALL,c.west,1);if(n>=0)put(n,X,Y);if(w>=0)put(w,X,Y);});
  each((c,X,Y)=>{if(!c)put(1,X,Y);});}
 G(6,223,3);}
/* is there water or the like among its walls, which moves? */
const moves=o=>{if(!o.asked&&!o.eye||o.outdoors)return false;for(let y=o.y-3;y<=o.y+4;y++)for(let x=o.x-4;x<=o.x+3;x++)if((o.eye&&!o.asked)||o.seen(x,y)){const c=o.cell(x,y);if(c&&(WALL[c.north]==='a'||WALL[c.west]==='a'))return true;}return false;};
const picsOf=o=>o.outdoors?'outdoor.til':['town','cave','towr','cstl','dung','scfi'][o.kind]+'.til';
root.XeenMap={create,corner,moves,pics:picsOf};
})(window);
