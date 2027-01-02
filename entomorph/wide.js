/* Entomorph: full screen (ours): the world drawn to the edges of a wide screen, with the game's own tubes and foot over it. The game still plays by its own
   window of 520 by 360 dots (S.view); this only shows more round it. Words, lists and panels are lifted off the game's own picture and laid over the wide one
   at the very same dots, so everything in them works as it does in the small frame.
     const W=EntoWide.create(S, RabPaint8, {w})     w: dots across (the height is always 480)
     W.paint()     -> {open, world, over, at:[x,y]}   world: the wide picture; over: the 640 x 480 picture of what lies on it, 255 where there is nothing;
                      at: where its corner goes. open false: a whole picture (a title, a scene): show over alone, in the middle
     W.strip(n)    -> [x, y, w, h] where a part of the game's frame goes (left, right, foot);   W.part(n, frame) its dots
     W.game(x, y)  -> {x, y, field}   a dot of the wide screen -> the game's own, and whether it lies on the world rather than on the frame */
(function(root){
'use strict';
/* parts of the frame: [x, y, w, h] on the game's own screen and which side they keep to */
const STRIPS={left:[0,0,60,480,-1],right:[580,0,60,480,1],foot:[36,390,576,90,0]},TOP=30;
/* the foot without its square ends: it stops round the two outer buttons */
const BALLS=[[80,436],[567,436]],onFoot=(x,y)=>x>=BALLS[0][0]&&x<BALLS[1][0]&&y>391||BALLS.some(b=>(x-b[0])**2+(y-b[1])**2<44*44||Math.abs(x-b[0])<44&&y>b[1]&&y>=436);
let CUT=null;const cut=()=>{if(CUT)return CUT;const [X,Y,w,h]=STRIPS.foot;CUT=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)CUT[y*w+x]=onFoot(X+x,Y+y)?1:0;return CUT;};
function create(S,D,o){const W=o.w,H=480,wide=D.surface(W,H),over=D.surface(640,480);let at=[0,0],open=false,inset=0;const held={};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function corner(){const c=S.cam,x=S.mapW<=W?-(W-S.mapW>>1):clamp(c.x-(W-S.view.w>>1),0,S.mapW-W),y=Math.max(Math.min(0,c.y),c.y-TOP);return [x,y];}
  const X={W,H,STRIPS,
    /* room at both sides for buttons of the page, in dots */
    get inset(){return inset;},
    set inset(v){inset=Math.max(0,Math.min(W-640>>1,v|0));},
    strip(n){const q=STRIPS[n];return [q[4]<0?inset:q[4]>0?W-q[2]-inset:W-q[2]>>1,q[1],q[2],q[3]];},
    /* that part of the game's frame as it is now, ready to be shown: 255 where there is nothing */
    part(n,frame){const q=STRIPS[n],d=held[n]||(held[n]=new Uint8Array(q[2]*q[3])),c=n==='foot'?cut():null;for(let y=0;y<q[3];y++)for(let x=0;x<q[2];x++){const i=y*q[2]+x;d[i]=c&&!c[i]?255:frame[(q[1]+y)*640+q[0]+x];}return d;},
    paint(){const P=S.show(),covered=S.full||S.still||S.hold||!S.world;open=!covered;if(!open){at=[W-640>>1,0];return {open,over:P,at};}
      const [x,y]=corner(),cam=S.cam,view=S.view,x0=Math.max(0,-x),y0=Math.max(0,-y);
      S.cam={x:Math.max(0,x),y:Math.max(0,y)};S.view={x:x0,y:y0,w:Math.min(W-x0,S.mapW),h:H-y0};wide.whole();wide.fill(0,0,H,W,0);try{S.paintWorld(wide);}finally{S.cam=cam;S.view=view;}
      at=[cam.x-view.x-x,cam.y-view.y-y];const u=S.under(),a=P.px,d=over.px;d.fill(255);if(u)for(let j=view.y;j<view.y+view.h;j++)for(let i=j*640+view.x,e=i+view.w;i<e;i++)if(a[i]!==u[i])d[i]=a[i]===255?254:a[i];
      return {open,world:wide,over,at,frame:P.px};},
    hit:null,/* (x, y) -> [x, y] of the game's own button, false, or null: for a page that lays its own frame over the world in place of the game's */
    game(x,y){const gx=x-at[0],gy=y-at[1],v=S.view,here=S.layers.length&&gx>=v.x&&gy>=v.y&&gx<v.x+v.w&&gy<v.y+v.h;if(!open||here)return {x:gx,y:gy,field:false};if(X.hit){const q=X.hit(x,y);return q===null?{x:gx,y:gy,field:!S.layers.length}:{x:q?q[0]:30,y:q?q[1]:240,field:false};}for(const n of ['foot','left','right']){const q=X.strip(n);if(x>=q[0]&&x<q[0]+q[2]&&y>=q[1]&&y<q[1]+q[3]&&(n!=='foot'||cut()[(y-q[1])*q[2]+x-q[0]]))return {x:x-q[0]+STRIPS[n][0],y:y-q[1]+STRIPS[n][1],field:false};}
      return {x:gx,y:gy,field:!S.layers.length};},
    /* a dot of the game's own screen -> the wide one */
    wide(x,y){return [x+at[0],y+at[1]];},
    /* the corner of the world that shows at the screen's own */
    corner,
    near(x,y,m){const [cx,cy]=corner();return x>=cx-m&&x<cx+W+m&&y>=cy-m&&y<cy+H+m;}};
  return X;}
const api={create,STRIPS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoWide=api;
})(typeof window!=='undefined'?window:globalThis);
