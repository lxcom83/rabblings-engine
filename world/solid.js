/* A solid world of any shape: floors, slopes, stairs, bridges, caves and pillars, as triangles. It answers what a ray hits, and
   moves bodies through it: people who walk, step up, slide along walls, jump, climb and swim (body), and things that fall,
   bounce and roll (thing). No engine, no library, and no picture needed: plain numbers. Our own code.
     const W = RabSolid.create({cell: 2})                       cell: about the size of a square of the map
     const id = W.add(positions, {index, matrix, tag})          a flat list of x,y,z; index as Three.js has it; matrix: 16 numbers
     W.addMesh(mesh, {tag})                                     a Three.js mesh as it stands now;  W.remove(id)
     W.box(x0,y0,z0, x1,y1,z1, {tag})
     W.ground((x, z) -> height, {normal})                       rolling land under everything (render/terrain.js has one)
     W.ray(x,y,z, dx,dy,dz, far) -> {t, x,y,z, nx,ny,nz, tag} or null
     W.clear(a, b)                                              nothing solid between two points {x,y,z}
     const b = W.body({x,y,z, radius:.3, height:1.7, step:.45, slope:50, gravity:20, water:(x,z)->level or null, ladder:(b)->true})
     b.move(vx, vz, dt, {jump: speed, swim: vy, climb: vy})     -> b, with x,y,z (feet), vy, onGround, swimming, hitWall, fell (speed of a landing)
     const t = W.thing({x,y,z, vx,vy,vz, radius, bounce:.4, grip:.6, gravity}); t.step(dt); t.asleep, t.hit (how hard, this step)
     W.apart(list)                                              pushes bodies and things in a list out of each other */
(function(root){
'use strict';
const min=Math.min,max=Math.max,hyp=Math.hypot;
function create(o){o=o||{};const C=o.cell||2,cells=new Map(),lots=new Map();let next=1,ground=null,stamp=0,T=[];   /* T: [ax,ay,az,bx,by,bz,cx,cy,cz,nx,ny,nz,tag,mark] */
  const key=(i,j,k)=>((i+4096)*8192+(j+4096))*8192+(k+4096),f=v=>Math.floor(v/C);
  const wide=new Set(),many=t=>{let n=1;for(let a=0;a<3;a++)n*=f(max(t[a],t[a+3],t[a+6]))-f(min(t[a],t[a+3],t[a+6]))+1;return !(n<=20000);};   /* a triangle over too many squares is kept apart, and always looked at */
  function each(t,fn){const x0=f(min(t[0],t[3],t[6])),x1=f(max(t[0],t[3],t[6])),y0=f(min(t[1],t[4],t[7])),y1=f(max(t[1],t[4],t[7])),z0=f(min(t[2],t[5],t[8])),z1=f(max(t[2],t[5],t[8]));for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++)for(let k=z0;k<=z1;k++)fn(key(i,j,k));}
  function add(p,q){q=q||{};const ix=q.index,n=ix?ix.length:p.length/3,m=q.matrix,lot=[],id=next++,v=i=>{const k=(ix?ix[i]:i)*3,x=p[k],y=p[k+1],z=p[k+2];return m?[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]:[x,y,z];};
    for(let i=0;i+2<n;i+=3){const a=v(i),b=v(i+1),c=v(i+2),ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2];let nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;const l=hyp(nx,ny,nz);if(!(l>1e-10))continue;nx/=l;ny/=l;nz/=l;const t=[...a,...b,...c,nx,ny,nz,q.tag==null?null:q.tag,0];lot.push(t);if(many(t)){wide.add(t);continue;}each(t,k=>{const s=cells.get(k);if(s)s.push(t);else cells.set(k,[t]);});}
    lots.set(id,lot);return id;}
  function remove(id){const lot=lots.get(id);if(!lot)return false;const gone=new Set(lot);for(const t of lot)if(!wide.delete(t))each(t,k=>{const s=cells.get(k);if(!s)return;const r=s.filter(q=>!gone.has(q));if(r.length)cells.set(k,r);else cells.delete(k);});lots.delete(id);return true;}
  function addMesh(mesh,q){mesh.updateMatrixWorld(true);const g=mesh.geometry;return add(g.attributes.position.array,{...(q||{}),index:g.index?g.index.array:null,matrix:mesh.matrixWorld.elements});}
  function box(a,b,c,d,e,g,q){const P=[a,b,c,d,b,c,d,e,c,a,e,c,a,b,g,d,b,g,d,e,g,a,e,g];return add(P,{...(q||{}),index:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5]});}
  function near(x0,y0,z0,x1,y1,z1,fn){stamp++;for(const t of wide)fn(t);for(let i=f(x0);i<=f(x1);i++)for(let j=f(y0);j<=f(y1);j++)for(let k=f(z0);k<=f(z1);k++){const s=cells.get(key(i,j,k));if(s)for(const t of s)if(t[13]!==stamp){t[13]=stamp;fn(t);}}}
  // ---------- rays: from square to square along the line ----------
  function rayTri(t,x,y,z,dx,dy,dz){const e1x=t[3]-t[0],e1y=t[4]-t[1],e1z=t[5]-t[2],e2x=t[6]-t[0],e2y=t[7]-t[1],e2z=t[8]-t[2],px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)return -1;const I=1/det,sx=x-t[0],sy=y-t[1],sz=z-t[2],u=(sx*px+sy*py+sz*pz)*I;if(u<-1e-7||u>1.0000001)return -1;const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,v=(dx*qx+dy*qy+dz*qz)*I;if(v<-1e-7||u+v>1.0000001)return -1;return (e2x*qx+e2y*qy+e2z*qz)*I;}
  function ray(x,y,z,dx,dy,dz,far){const l=hyp(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;far=far==null?1000:min(far,20000);let best=far,hit=null;stamp++;if(!(l>0)||!isFinite(x+y+z+l)||!(far>0))return null;for(const t of wide){const d=rayTri(t,x,y,z,dx,dy,dz);if(d>1e-6&&d<best){best=d;hit=t;}}let i=f(x),j=f(y),k=f(z);const si=dx>0?1:-1,sj=dy>0?1:-1,sk=dz>0?1:-1,inv=v=>Math.abs(v)<1e-12?Infinity:Math.abs(C/v),tx=inv(dx),ty=inv(dy),tz=inv(dz);
    let ax=dx===0?Infinity:((dx>0?(i+1)*C-x:x-i*C)/Math.abs(dx)),ay=dy===0?Infinity:((dy>0?(j+1)*C-y:y-j*C)/Math.abs(dy)),az=dz===0?Infinity:((dz>0?(k+1)*C-z:z-k*C)/Math.abs(dz)),at=0;
    for(let n=0;n<4096&&at<=best;n++){const s=cells.get(key(i,j,k));if(s)for(const t of s){if(t[13]===stamp)continue;t[13]=stamp;const d=rayTri(t,x,y,z,dx,dy,dz);if(d>1e-6&&d<best){best=d;hit=t;}}
      if(ax<ay&&ax<az){at=ax;ax+=tx;i+=si;}else if(ay<az){at=ay;ay+=ty;j+=sj;}else{at=az;az+=tz;k+=sk;}}
    if(ground&&dy!==0||ground&&Math.abs(dy)<1e-9){const st=C*.5;let a=0,h0=y-ground(x,z);if(h0>0)for(let d=st;d<=best+st;d+=st){const e=min(d,best),h=y+dy*e-ground(x+dx*e,z+dz*e);if(h<=0){let lo=a,hi=e;for(let q=0;q<14;q++){const m=(lo+hi)/2;if(y+dy*m-ground(x+dx*m,z+dz*m)>0)lo=m;else hi=m;}const N=slopeAt(x+dx*hi,z+dz*hi);return {t:hi,x:x+dx*hi,y:y+dy*hi,z:z+dz*hi,nx:N[0],ny:N[1],nz:N[2],tag:'ground'};}a=e;if(e>=best)break;}}
    if(!hit)return null;const s=hit[9]*dx+hit[10]*dy+hit[11]*dz>0?-1:1;return {t:best,x:x+dx*best,y:y+dy*best,z:z+dz*best,nx:hit[9]*s,ny:hit[10]*s,nz:hit[11]*s,tag:hit[12]};}
  function slopeAt(x,z){const e=.2,a=ground(x-e,z)-ground(x+e,z),b=ground(x,z-e)-ground(x,z+e),l=hyp(a,2*e,b);return [a/l,2*e/l,b/l];}
  const clear=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=hyp(dx,dy,dz);return l<1e-6||!ray(a.x,a.y,a.z,dx,dy,dz,l-1e-3);};
  // ---------- a ball against the triangles: the nearest point of each ----------
  const Q=[0,0,0];
  function closest(t,x,y,z){const ax=t[0],ay=t[1],az=t[2],abx=t[3]-ax,aby=t[4]-ay,abz=t[5]-az,acx=t[6]-ax,acy=t[7]-ay,acz=t[8]-az,apx=x-ax,apy=y-ay,apz=z-az,d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz,set=(u,v)=>{Q[0]=ax+abx*u+acx*v;Q[1]=ay+aby*u+acy*v;Q[2]=az+abz*u+acz*v;return Q;};
    if(d1<=0&&d2<=0)return set(0,0);const bx=x-t[3],by=y-t[4],bz=z-t[5],d3=abx*bx+aby*by+abz*bz,d4=acx*bx+acy*by+acz*bz;if(d3>=0&&d4<=d3)return set(1,0);const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return set(d1/(d1-d3),0);
    const cx=x-t[6],cy=y-t[7],cz=z-t[8],d5=abx*cx+aby*cy+abz*cz,d6=acx*cx+acy*cy+acz*cz;if(d6>=0&&d5<=d6)return set(0,1);const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return set(0,d2/(d2-d6));const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return set(1-w,w);}const I=1/(va+vb+vc);return set(vb*I,vc*I);}
  /* pushes an upright, round-ended body out of whatever it is in; pushes only sideways when flat is set. Tells the steepness it stands on */
  function unstick(p,r,h,flat,lift){let up=0,touched=false,tag=null,head=false;for(let n=0;n<5;n++){let deep=1e-5,px=0,py=0,pz=0,ty=0,tg=null;const lo=p.y+(lift||0)+r,hi=max(lo,p.y+h-r);
      near(p.x-r,p.y+(lift||0),p.z-r,p.x+r,p.y+h,p.z+r,t=>{/* the height on the body nearest this triangle */let cy=lo;if(hi>lo){let y=min(max((t[1]+t[4]+t[7])/3,lo),hi);for(let q=0;q<3;q++){closest(t,p.x,y,p.z);y=min(max(Q[1],lo),hi);}cy=y;}closest(t,p.x,cy,p.z);let dx=p.x-Q[0],dy=cy-Q[1],dz=p.z-Q[2],d=hyp(dx,dy,dz);if(d>=r)return;
        if(d<1e-6){const s=(p.x-t[0])*t[9]+(cy-t[1])*t[10]+(p.z-t[2])*t[11]<0?-1:1;dx=t[9]*s;dy=t[10]*s;dz=t[11]*s;d=1;var w=r;}else{w=r-d;dx/=d;dy/=d;dz/=d;}
        if(flat){const s=hyp(dx,dz);if(s<.2)return;w/=s;dx/=s;dz/=s;w=min(w,r);const D=w;if(D>deep){deep=D;px=dx*D;py=0;pz=dz*D;ty=0;tg=t[12];}return;}
        if(w>deep){deep=w;px=dx*w;py=dy*w;pz=dz*w;ty=dy;tg=t[12];}});
      if(deep<=1e-5)break;p.x+=px;p.y+=py;p.z+=pz;touched=true;if(tg!=null)tag=tg;if(ty>up)up=ty;if(ty<-.5)head=true;}
    return {touched,up,tag,head};}
  /* the highest thing to stand on under a round foot, from top down to bottom, no steeper than allowed */
  function floorUnder(x,z,top,bottom,r,cosMax){let best=-Infinity,n=1,tag=null;const test=(ox,oz)=>{let y=top,left=6;while(left--){const h=ray(x+ox,y,z+oz,0,-1,0,y-bottom);if(!h)return;if(h.ny>=cosMax){if(h.y>best+1e-4){best=h.y;n=h.ny;tag=h.tag;}return;}y=h.y-1e-3;}};
    test(0,0);if(r>0){const q=r*.6;test(q,0);test(-q,0);test(0,q);test(0,-q);}return best>-Infinity?{y:best,n,tag}:null;}
  function body(q){const b=Object.assign({x:0,y:0,z:0,vy:0,radius:.3,height:1.7,step:.45,slope:50,gravity:20,terminal:40,water:null,ladder:null,mass:1,onGround:false,swimming:false,hitWall:false,fell:0,tag:null},q);
    b.move=(vx,vz,dt,act)=>{act=act||{};b.hitWall=false;b.fell=0;const cos=Math.cos(b.slope*Math.PI/180);let left=min(dt,.25);
      const level=b.water?b.water(b.x,b.z):null;b.swimming=level!=null&&level-b.y>b.height*.62;const climbing=!!(b.ladder&&b.ladder(b));if(act.jump&&(b.onGround||b.swimming||climbing)){b.vy=act.jump*(b.swimming?.55:1);b.onGround=false;}
      const speed=hyp(vx,vz),most=b.radius*.7;while(left>1e-6){const fall=Math.abs(b.vy),h=min(left,max(.0003,min(1/60,most/max(speed,fall,1e-3))));left-=h;
        if(b.swimming){b.vy+=((act.swim!=null?act.swim:0)-b.vy)*min(1,h*5);const top=b.water(b.x,b.z);if(top!=null&&b.y+b.height*.68>top&&b.vy>0&&!act.jump)b.vy=min(b.vy,.0);}else if(climbing&&!act.jump){b.vy=act.climb||0;b.onGround=false;}else if(!b.onGround)b.vy=max(-b.terminal,b.vy-b.gravity*h);else b.vy=0;
        const ox=b.x,oy=b.y,oz=b.z;b.x+=vx*h;b.z+=vz*h;const walked=b.onGround&&!climbing;
        if(walked){/* on foot: walls are what stands above a step; then find the floor */const s=unstick(b,b.radius,b.height,true,b.step);if(s.touched){b.hitWall=true;if(s.tag!=null)b.touch=s.tag;}
          const g=floorUnder(b.x,b.z,b.y+b.step+.02,b.y-b.step-.05,b.radius,cos);const roof=g&&g.y>b.y+1e-3?ray(b.x,g.y+.05,b.z,0,1,0,b.height-.05):null;
          if(g&&!roof){b.y=g.y;b.tag=g.tag;}else if(roof){b.x=ox;b.y=oy;b.z=oz;b.hitWall=true;}else{b.onGround=false;b.vy=0;}}
        else{b.y+=b.vy*h;const was=b.vy,s=unstick(b,b.radius,b.height,false,0);if(s.touched){if(s.head&&b.vy>0)b.vy=0;if(s.up<cos)b.hitWall=true;}
          if(b.vy<=0&&!climbing){const g=floorUnder(b.x,b.z,max(oy,b.y)+min(b.step,.3),b.y-.02,b.swimming?0:b.radius,cos);if(g&&g.y>=b.y-.02&&!ray(b.x,g.y+.05,b.z,0,1,0,b.height-.05)){b.y=g.y;b.tag=g.tag;if(!b.swimming){b.onGround=true;b.fell=max(b.fell,-was);}b.vy=0;}}
          else if(climbing&&b.vy<0){const g=floorUnder(b.x,b.z,oy+.1,b.y-.01,0,cos);if(g){b.y=g.y;b.onGround=true;b.vy=0;}}
          if(ground){const g=ground(b.x,b.z);if(b.y<g){b.y=g;if(b.vy<0){b.fell=max(b.fell,-was);b.vy=0;b.onGround=true;}}}}}
      return b;};
    b.warp=(x,y,z)=>{b.x=x;b.y=y;b.z=z;b.vy=0;b.onGround=false;return b;};return b;}
  function thing(q){const t=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,radius:.2,bounce:.4,grip:.6,gravity:20,mass:.3,asleep:false,hit:0,still:0,rx:0,rz:0},q);
    t.step=dt=>{t.hit=0;if(t.asleep)return t;let left=min(dt,.25);while(left>1e-6){const v=hyp(t.vx,t.vy,t.vz),h=min(left,max(.0003,min(1/60,t.radius*.6/max(v,1e-3))));left-=h;t.vy-=t.gravity*h;t.x+=t.vx*h;t.y+=t.vy*h;t.z+=t.vz*h;
        let on=false;const push=(nx,ny,nz)=>{const n=t.vx*nx+t.vy*ny+t.vz*nz;if(n<0){const e=-n>1.2?t.bounce:0;t.hit=max(t.hit,-n);t.vx-=(1+e)*n*nx;t.vy-=(1+e)*n*ny;t.vz-=(1+e)*n*nz;}if(ny>.5){on=true;const k=Math.exp(-t.grip*3*h);t.vx*=k;t.vz*=k;}};
        for(let n=0;n<4;n++){let deep=1e-6,a=0,b=0,c=0;near(t.x-t.radius,t.y-t.radius,t.z-t.radius,t.x+t.radius,t.y+t.radius,t.z+t.radius,s=>{closest(s,t.x,t.y,t.z);const dx=t.x-Q[0],dy=t.y-Q[1],dz=t.z-Q[2],d=hyp(dx,dy,dz);if(d>=t.radius)return;const w=t.radius-d;if(w>deep){deep=w;if(d<1e-7){a=s[9];b=s[10];c=s[11];}else{a=dx/d;b=dy/d;c=dz/d;}}});if(deep<=1e-6)break;t.x+=a*deep;t.y+=b*deep;t.z+=c*deep;push(a,b,c);}
        if(ground){const g=ground(t.x,t.z)+t.radius;if(t.y<g){const N=slopeAt(t.x,t.z);t.y=g;push(N[0],N[1],N[2]);}}
        t.rx+=t.vz*h/t.radius;t.rz-=t.vx*h/t.radius;
        if(on&&hyp(t.vx,t.vy,t.vz)<.25){t.still+=h;if(t.still>.5){t.asleep=true;t.vx=t.vy=t.vz=0;return t;}}else t.still=0;}return t;};
    t.kick=(x,y,z)=>{t.vx+=x;t.vy+=y;t.vz+=z;t.asleep=false;t.still=0;return t;};return t;}
  function apart(L){for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j],ta=a.height?a.y+a.height:a.y+a.radius,ba=a.height?a.y:a.y-a.radius,tb=b.height?b.y+b.height:b.y+b.radius,bb=b.height?b.y:b.y-b.radius;if(ta<bb||tb<ba)continue;let dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz);const w=a.radius+b.radius-d;if(w<=0)continue;if(d<1e-6){dx=1;dz=0;d=1;}dx/=d;dz/=d;const m=a.mass+b.mass,ka=b.mass/m,kb=a.mass/m;a.x-=dx*w*ka;a.z-=dz*w*ka;b.x+=dx*w*kb;b.z+=dz*w*kb;if(b.kick&&!b.height)b.kick(dx*w*8*kb,0,dz*w*8*kb);if(a.kick&&!a.height)a.kick(-dx*w*8*ka,0,-dz*w*8*ka);}}
  return {add,addMesh,remove,box,ray,clear,body,thing,apart,ground(fn){ground=fn||null;},floor:(x,z,top,bottom)=>floorUnder(x,z,top,bottom==null?-1000:bottom,0,.01),get triangles(){let n=0;for(const l of lots.values())n+=l.length;return n;}};}
const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSolid=api;
})(typeof window!=='undefined'?window:globalThis);
