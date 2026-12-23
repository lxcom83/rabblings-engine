/* Underworld levels as a place to walk in: floors, slopes, diagonal walls, bridges, doors, and the pictures on them.
   Units: one square = 1; heights too (the game's 128 height units are 4 squares). x runs east, y north, z up. No Three.js here. Our own code. */
(function(root){
'use strict';
const TOP=4,STEP=.25;
/* which sides of a square its own shape closes: n s e w */
const CLOSED={0:'nsew',2:'nw',3:'ne',4:'sw',5:'se'};
const openIn=(t,fx,fy)=>t===0?false:t===2?fx>fy:t===3?fx+fy<1:t===4?fx+fy>1:t===5?fy>fx:true;
const corner=(t,cx,cy)=>t.floor*STEP+(t.type===6?cy:t.type===7?1-cy:t.type===8?cx:t.type===9?1-cx:0)*STEP;
class World{
  constructor(L){this.L=L;this.solids=null;}
  tile(x,y){x=Math.floor(x);y=Math.floor(y);return x<0||y<0||x>63||y>63?null:this.L.tiles[y*64+x];}
  floorH(x,y){const t=this.tile(x,y);if(!t||!t.type)return TOP;return corner(t,x-Math.floor(x),y-Math.floor(y));}
  open(x,y){const t=this.tile(x,y);return !!t&&openIn(t.type,x-Math.floor(x),y-Math.floor(y));}
  /* can a body of radius r and height h be at x,y with its feet near z? Gives the floor it stands on, or null.
     solids(x,y): boxes near there: {x0,x1,y0,y1,z0,z1} */
  stand(x,y,z,r,h,step,solids){let fl=-1;
    for(let i=0;i<9;i++){const a=i*Math.PI/4,q=i===8?0:r,sx=x+Math.cos(a)*q,sy=y+Math.sin(a)*q;if(!this.open(sx,sy))return null;
      const f=this.floorH(sx,sy);if(f>z+step||TOP-f<h)return null;if(f>fl)fl=f;}
    if(solids)for(const b of solids){if(x+r<=b.x0||x-r>=b.x1||y+r<=b.y0||y-r>=b.y1)continue;
      if(b.z1<=z+step){if(b.z1>fl)fl=b.z1;}else if(b.z0<Math.max(z,fl)+h)return null;}
    return Math.max(z,fl)+h>TOP+.001&&z>fl?null:fl;}
  /* slide along walls: try straight on, then turned a little each way with a shorter step */
  move(p,dx,dy,r,h,step,solids){const len=Math.hypot(dx,dy);if(len<1e-6)return false;const n=Math.max(1,Math.ceil(len/.08));let moved=false;
    for(let k=0;k<n;k++){const ux=dx/n,uy=dy/n;let ok=false;
      for(const a of [0,.4,-.4,.79,-.79,1.18,-1.18,1.45,-1.45]){const c=Math.cos(a),s=Math.sin(a),nx=p.x+(ux*c-uy*s)*c,ny=p.y+(ux*s+uy*c)*c,f=this.stand(nx,ny,p.z,r,h,step,solids&&solids(nx,ny));
        if(f!==null){p.x=nx;p.y=ny;p.floor=f;ok=moved=true;break;}}
      if(!ok)break;}
    return moved;}
  /* a clear line between two points (walls and shut doors stop it) */
  clear(x0,y0,z0,x1,y1,z1,solids){const d=Math.hypot(x1-x0,y1-y0,z1-z0),n=Math.ceil(d*10);
    for(let i=1;i<n;i++){const t=i/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t,z=z0+(z1-z0)*t;if(!this.open(x,y)||this.floorH(x,y)>z)return false;
      if(solids)for(const b of solids(x,y))if(b.sight&&x>b.x0&&x<b.x1&&y>b.y0&&y<b.y1&&z>b.z0&&z<b.z1)return false;}
    return true;}
  /* every face of the level as {kind:'w'|'f'|'c', tex, p:[4 points x,y,z], uv, sh, light, tx, ty} */
  faces(){const out=[],L=this.L,T=L.tiles;
    const add=(kind,tex,p,uv,sh,t,x,y)=>out.push({kind,tex,p,uv,sh,light:t.light,tx:x,ty:y});
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){const t=T[y*64+x];if(!t.type)continue;
      const h=(a,b)=>corner(t,a,b),c=[[0,0],[1,0],[1,1],[0,1]],cut={2:[0,1,2],3:[0,1,3],4:[1,2,3],5:[0,2,3]}[t.type]||[0,1,2,3];
      const pts=cut.map(i=>c[i]);if(pts.length===3)pts.push(pts[2]);
      add('f',L.tex.floors[t.ftex]??L.tex.floors[0],pts.map(([a,b])=>[x+a,y+b,h(a,b)]),pts,1,t,x,y);
      add('c',L.tex.ceil,pts.slice().reverse().map(([a,b])=>[x+a,y+b,TOP]),pts.slice().reverse(),.8,t,x,y);
      const wt=L.tex.walls[t.wtex];
      /* from a to b as seen from inside, left to right */
      const wall=(ax,ay,bx,by,za,zb,ta,tb,sh)=>{if(ta<=za+.001&&tb<=zb+.001)return;const len=Math.hypot(bx-ax,by-ay)>1.2?1:Math.hypot(bx-ax,by-ay);
        add('w',wt,[[x+ax,y+ay,za],[x+bx,y+by,zb],[x+bx,y+by,Math.max(zb,tb)],[x+ax,y+ay,Math.max(za,ta)]],[[0,za],[len,zb],[len,Math.max(zb,tb)],[0,Math.max(za,ta)]],sh,t,x,y);};
      const shut=CLOSED[t.type]||'';
      for(const [s,o,dx,dy,ax,ay,bx,by,sh] of [['n','s',0,1,0,1,1,1,1],['s','n',0,-1,1,0,0,0,1],['e','w',1,0,1,1,1,0,1],['w','e',-1,0,0,0,0,1,1]]){
        if(shut.includes(s))continue;const X=x+dx,Y=y+dy,n=X<0||Y<0||X>63||Y>63?null:T[Y*64+X],za=h(ax,ay),zb=h(bx,by);
        if(!n||(CLOSED[n.type]||'').includes(o))wall(ax,ay,bx,by,za,zb,TOP,TOP,sh);
        else wall(ax,ay,bx,by,za,zb,corner(n,ax-dx,ay-dy),corner(n,bx-dx,by-dy),sh);}
      const z=t.floor*STEP;
      if(t.type===2)wall(0,0,1,1,z,z,TOP,TOP,.9);else if(t.type===3)wall(0,1,1,0,z,z,TOP,TOP,.95);else if(t.type===4)wall(1,0,0,1,z,z,TOP,TOP,.85);else if(t.type===5)wall(1,1,0,0,z,z,TOP,TOP,.88);
    }
    return out;}
}
const api={World,TOP,STEP,corner,openIn};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWWorld=api;
})(typeof self!=='undefined'?self:this);
