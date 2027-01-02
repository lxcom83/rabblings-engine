/* The dungeon's walls, floors and ceilings drawn dot by dot as the original programs draw them, for the Classic view. Ours' own
   code, written from what the first game's program was read to do (UW.EXE; file offsets in the notes, ORIGINAL-VS-OURS.md,
   twenty-sixth pass). What makes its picture its own, and not the graphics card's:
   - a wall picture is right across its columns but runs straight down them between the face's corners (0x4045), so close to a slanting
     wall the picture is spread unevenly; a wall with a corner out of view is first cut in four through its middle (0xFEF8);
   - looking up or down the eye is truly tilted, and a wall's picture then runs straight both ways and is not cut in four (0xFD5D);
   - a floor's picture runs straight both ways between the corners left after cutting to the view (0x3CDA);
   - the darkness is worked out only at those corners, by their true distance, and runs straight between them (0xA9A0, 0x9C59,
     0x4A56), a checker between steps;
   - squares go far to near, each one floor, ceiling, right wall, far wall, left wall, slanting wall (0x21626, 0x21EBC).
   The second game's engine is the same one with a new filler: same eye, same squares and order, no cutting in four, nothing rounded off
   in its light (UW2.EXE 0xE2A0), its own lens (0xC6B2, 0xDFD0).
   No Three.js and no page here: numbers in, a picture of colour numbers out. */
(function(root){
'use strict';
const isq=n=>{let c=64;for(let i=0;i<4;i++)c=(c+Math.floor(n/c))>>1;return c;};
class Raster{
  /* lens: {w,h} the last column and row (the view is one more each way), {cx,cy} its middle (also the half sizes), {mx,mz} how the
     program scales what lies sideways and ahead, of 32768 */
  constructor(lens){const L=this.L=lens;this.W=L.w+1;this.H=L.h+1;const n=this.W*this.H;this.px=new Uint8Array(n);this.z=new Float32Array(n);this.cols=new Uint8Array(this.W+4);this.far=1;
    this.sp=[];for(let i=0;i<=this.H+1;i++)this.sp.push([1000,0,-1000,0]);}
  clear(c){this.px.fill(c||0);this.z.fill(0);}
  code(p){const x=p[0],y=p[1],z=p[2];let c=0;if(z<=0){c=(x<0?1:2)|(y<0?8:4);return c;}if(x<-z)c|=1;else if(x>z)c|=2;if(y>z)c|=4;else if(y<-z)c|=8;return c;}
  /* the second game's (UW2.EXE 0xE2A0): the same rule without rounding anything off */
  light2(p){const S=this.shade;return Math.min(15,Math.max(0,Math.hypot(p[0],p[1],p[2])/32*S[0]/64+S[2])+S[1]);}
  light(p){if(this.L.even)return this.light2(p);const a=p[0]>>5,b=p[1]>>5,c=p[2]>>5,S=this.shade;const d=isq((a*a+b*b+c*c)&0xffff)&255;let l=((d*(S[0]&255)&0xffff)>>6&255)+S[2];if(l<0)l=0;return Math.min(15,l+S[1]);}
  /* cut a face (corners [X, Y, Z, u, v]) to the view: top, bottom, left, right */
  cut(P){for(const [bit,f] of [[4,p=>p[2]-p[1]],[8,p=>p[2]+p[1]],[1,p=>p[2]+p[0]],[2,p=>p[2]-p[0]]]){let or=0,and=15;for(const p of P){const c=this.code(p);or|=c;and&=c;}if(and)return null;if(!or)break;if(!(or&bit))continue;
      const out=[];for(let i=0;i<P.length;i++){const a=P[(i+P.length-1)%P.length],b=P[i],fa=f(a),fb=f(b);
        if((fa<0)!==(fb<0)){const t=fa/(fa-fb),q=a.map((v,k)=>v+Math.round((b[k]-v)*t));if(bit===4)q[2]=q[1];else if(bit===8)q[2]=-q[1];else if(bit===1)q[2]=-q[0];else q[2]=q[0];out.push(q);}
        if(fb>=0)out.push(b);}
      P=out;if(P.length<3)return null;}
    return P;}
  /* a wall's face: top left, top right, bottom right, bottom left. Split in four when a corner lies out of view */
  wall(P,tex){let or=0,and=15;for(const p of P){const c=this.code(p);or|=c;and&=c;}if(and)return;if(!or||!this.level||this.straight)return this.face(P,tex,this.level);
    const mid=(a,b)=>a.map((v,i)=>(v+b[i])>>1),[a,b,c,d]=P,ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),da=mid(d,a),m=mid(ab,cd);
    for(const q of [[a,ab,m,da],[ab,b,bc,m],[da,m,cd,d],[m,bc,c,cd]])this.face(q,tex,true);}
  floor(P,tex){this.face(P,tex,false);}
  face(P,tex,wall){if(this.L.even)for(const p of P){p[3]=(p[3]>>8)*256+128;p[4]=(p[4]>>6)*64+32;}   /* the second game runs its pictures from the middle of the first dot to the middle of the last */
    P=this.cut(P);if(!P)return;const L=this.L,V=[];
    for(const p of P){const z=p[2];if(z<=0)return;V.push({x:Math.trunc(p[0]*L.cx/z)+L.cx,y:Math.trunc(p[1]*(L.hy||L.cy)/z)+L.cy,u:p[3],v:p[4],X:p[0],Y:p[1],z,l:this.light(p)});}
    if(tex&&tex.plain!==undefined)return this.black(V,tex.plain);if(L.even&&tex)return this.evenDots(V,tex);
    if(tex)wall?this.wallDots(V,tex):this.floorDots(V,tex);else this.black(V);
    if(this.lit&&tex)this.shadeDots(V);}
  /* walk down both sides of a face from its highest corner, a row at a time */
  rows(V,keys,draw){const n=V.length;let top=0;for(let i=1;i<n;i++)if(V[i].y>V[top].y)top=i;let left=n+1,y=V[top].y;const mk=dir=>({i:top,dir,to:0,at:null,by:null}),A=mk(-1),B=mk(1);
    const next=s=>{for(;;){const a=V[s.i];s.i=(s.i+s.dir+n)%n;const b=V[s.i];if(--left<=0)return false;s.to=b.y;const d=y-b.y;if(d===0)continue;if(d<0)return false;s.at=keys.map(k=>a[k]+.5);s.by=keys.map(k=>(b[k]-a[k])/d);return true;}};
    if(!next(A)||!next(B))return;
    for(let guard=0;guard<400;guard++){draw(y,A.at,B.at);y--;for(const s of [A,B])for(let k=0;k<keys.length;k++)s.at[k]+=s.by[k];
      if(y<=A.to&&!next(A))return;if(y<=B.to&&!next(B))return;}}
  wallDots(V,tex){const L=this.L,C=this.cols,W=this.W,px=tex.px,tw=tex.w,th=tex.h,n=V.length;let a=V[0],b=V[0];for(let i=1;i<n;i++){if(V[i].x<a.x)a=V[i];if(V[i].x>b.x)b=V[i];}
    const du=b.u-a.u,ratio=Math.trunc(Math.abs(b.z-a.z)*4/Math.min(a.z,b.z));C.fill(b.u>>8,a.x,Math.min(W,b.x+1));
    if(ratio<=2||!(du>>8)){const d=b.x-a.x;if(d<=0)C[a.x]=b.u>>8;else{const st=Math.trunc(du/d);let u=a.u;for(let x=a.x;x<=b.x;x++,u+=st)C[x]=u>>8;}}
    else{const c=du>>8,sx=(b.X-a.X)/c,sz=(b.z-a.z)/c,end=b.u>>8;let t=a.u>>8,x0=a.x,X=a.X,z=a.z;
      for(let k=0;k<300;k++){z+=sz;X+=sx;const x=Math.trunc(Math.floor(X)*L.cx/Math.max(1,Math.floor(z)))+L.cx;
        if(x>=0){if(x>b.x){C.fill(t,x0,b.x+1);break;}if(x>=x0){C.fill(t,x0,x+1);x0=x;t++;C[x]=t;if(t<end)continue;break;}}
        t++;if(t>=end){C.fill(t,x0,b.x+1);break;}}}
    const za=1/a.z,zs=b.x>a.x?(1/b.z-za)/(b.x-a.x):0,Z=this.z,P=this.px,H=this.H-1,flat=b.x===a.x?Math.max(1/a.z,1/b.z):0,tt=th*64-1;
    this.rows(V,['x','v'],(y,l,r)=>{const xl=Math.floor(l[0]),xr=Math.floor(r[0]),d=xr-xl;if(d<0)return;const vl=Math.floor(l[1]),st=d?(Math.floor(r[1])-vl)/d:0;let v=l[1],o=(H-y)*W+xl;
      for(let x=xl;x<=xr;x++,o++,v+=st){P[o]=px[((v&tt)>>6)*tw+(C[x]&tw-1)];Z[o]=flat||za+zs*(x-a.x);}});}
  /* the second game's filler (UW2.EXE 0xE145, in 32 bits): picture and darkness both true to the distance, corners kept to parts of a
     dot. Its inner loops were not read; taken at the middle of each dot, which is within a dot of the original everywhere looked at */
  evenDots(V,tex){const far=this.far,W=this.W,px=tex.px,tw=tex.w,th=tex.h,Z=this.z,P=this.px,H=this.H-1,T=this.map,lit=this.lit,L=this.L,n=V.length,K=['fx','q','U','V','G'];let top=-1e9,bot=1e9;
    for(const p of V){p.q=1/p.z;p.fx=p.X*p.q*L.cx+L.cx;p.fy=p.Y*p.q*(L.hy||L.cy)+L.cy;p.U=p.u*p.q;p.V=p.v*p.q;p.G=p.l*p.q;top=Math.max(top,p.fy);bot=Math.min(bot,p.fy);}
    const SX=.5,SY=.5,l=[0,0,0,0,0],r=[0,0,0,0,0];
    for(let y=Math.max(0,Math.ceil(bot-SY));y<=Math.min(H,Math.ceil(top-SY)-1);y++){const Y=y+SY;let have=0;
      for(let i=0;i<n;i++){const a=V[i],b=V[(i+1)%n];if((a.fy<=Y)===(b.fy<=Y))continue;const t=(Y-a.fy)/(b.fy-a.fy),x=a.fx+(b.fx-a.fx)*t;
        const put=o=>{for(let k=0;k<5;k++)o[k]=a[K[k]]+(b[K[k]]-a[K[k]])*t;};if(!have){put(l);put(r);have=1;}else{if(x<l[0])put(l);if(x>r[0])put(r);}}
      if(!have)continue;const d=r[0]-l[0],xa=Math.max(0,Math.ceil(l[0]-SX)),xb=Math.min(W-1,Math.ceil(r[0]-SX)-1);if(xb<xa||d<=0)continue;
      const f=(xa+SX-l[0])/d,st=1/d,w=k=>l[k]+(r[k]-l[k])*f,g=k=>(r[k]-l[k])*st;let q=w(1),u=w(2),v=w(3),e=w(4),o=(H-y)*W+xa;const qs=g(1),us=g(2),vs=g(3),es=g(4);
      for(let x=xa;x<=xb;x++,o++,q+=qs,u+=us,v+=vs,e+=es){const z=1/q,i=px[((Math.floor(v*z)>>6)&th-1)*tw+(Math.floor(u*z)>>8&tw-1)];Z[o]=q*far;P[o]=lit?T[(Math.min(15,Math.floor(e*z+.5+((x+y)&1?.25:-.25)))<<8)+i]:i;}}}
  floorDots(V,tex){const far=this.far,W=this.W,px=tex.px,tw=tex.w,th=tex.h,Z=this.z,P=this.px,H=this.H-1;for(const p of V)p.q=1/p.z;
    const sh=tw===32?5:6,tt=th*tw-1;
    this.rows(V,['x','u','v','q'],(y,l,r)=>{const xl=Math.floor(l[0]),xr=Math.floor(r[0]),d=xr-xl;if(d<0)return;const ul=Math.floor(l[1]),us=d?Math.trunc((Math.floor(r[1])-ul)/d):0,vs=d?(Math.floor(r[2])-Math.floor(l[2]))/d:0,qs=d?(r[3]-l[3])/d:0;let u=ul,v=l[2],q=l[3]-.5,o=(H-y)*W+xl;
      for(let x=xl;x<=xr;x++,o++,u+=us,v+=vs,q+=qs){P[o]=px[((v&tt)>>sh)*tw+(u>>8&tw-1)];Z[o]=q*far;}});}
  /* one flat colour: black past the light's reach, or a plain wall or floor when the Detail setting leaves its picture off */
  black(V,colour){const W=this.W,Z=this.z,P=this.px,H=this.H-1;for(const p of V)p.q=1/p.z;this.rows(V,['x','q'],(y,l,r)=>{const xl=Math.floor(l[0]),xr=Math.floor(r[0]);let q=l[1]-.5,qs=xr>xl?(r[1]-l[1])/(xr-xl):0;for(let x=xl,o=(H-y)*W+xl;x<=xr;x++,o++,q+=qs){P[o]=colour||0;Z[o]=q;}});}
  /* the darkness over the face just drawn: for each row the leftmost and rightmost side, a step between, two dots at a time */
  shadeDots(V){const S=this.sp,n=V.length,T=this.map,W=this.W,P=this.px,H=this.H-1;let hi=-1,lo=1e4,tp=V[0];for(const p of V){if(p.y>hi){hi=p.y;tp=p;}if(p.y<lo)lo=p.y;}
    for(let y=lo;y<=hi;y++){const s=S[y];s[0]=1000;s[2]=-1000;}{const s=S[hi];s[0]=s[2]=tp.x;s[1]=s[3]=tp.l;}
    for(let i=0;i<n;i++){let a=V[i],b=V[(i+1)%n];if(a.y===b.y){if(a.x>b.x)[a,b]=[b,a];const s=S[a.y];if(a.x<=s[0]){s[0]=a.x;s[1]=a.l;}if(b.x>=s[2]){s[2]=b.x;s[3]=b.l;}continue;}
      if(a.y<b.y)[a,b]=[b,a];const d=a.y-b.y,xs=(b.x-a.x)/d,ls=(b.l-a.l)/d;let x=a.x+.5,l=a.l+.5;for(let y=a.y;y>b.y;y--,x+=xs,l+=ls){const s=S[y],xi=Math.floor(x);if(xi<s[0]){s[0]=xi;s[1]=Math.floor(l);}if(xi>s[2]){s[2]=xi;s[3]=Math.floor(l);}}}
    for(let y=lo+1;y<=hi;y++){const s=S[y],xl=s[0],xr=s[2];if(xr<xl)continue;let o=(H-y)*W+xl;const d=s[3]-s[1];if(!d){const t=s[1]<<8;for(let x=xl;x<=xr;x++,o++)P[o]=T[t+P[o]];continue;}
      const st=Math.sign(d)*(Math.abs(d)*256/(xr-xl+1)|0)*2;let a=s[1]*256+128-64,b=a+128;if(y&1)[a,b]=[b,a];
      for(let x=xl;x<=xr;x+=2){P[o]=T[(a>>8<<8)+P[o]];o++;a+=st;if(x<xr){P[o]=T[(b>>8<<8)+P[o]];b+=st;}o++;}}}
  /* the whole view. cam {x, y, z (squares; your eyes), yaw}; world {tiles, floors, walls, ceil: pictures by number}, shade [spread, start, lead, reach]; map LIGHT.DAT */
  draw(cam,w,shade,map,o){o=o||{};this.shade=shade;this.map=map;this.lit=!o.unlit;this.clear(0);
    /* the map turned so that the view looks up it (quarter q: 0 north, 1 east, 2 south, 3 west) */
    const qn=Math.round(cam.yaw/(Math.PI/2)),q=((qn%4)+4)%4,ya=cam.yaw-qn*Math.PI/2,F=[[0,1],[1,0],[0,-1],[-1,0]][q],R=[F[1],-F[0]],tx=Math.floor(cam.x),ty=Math.floor(cam.y),T=w.tiles,ts=(x,y)=>x<0||y<0||x>63||y>63?null:T[y*64+x],far=Math.min(16,shade[3]+2);
    /* where the eye is, in whole 256ths of a square and in the turned map: 8 to the left of your middle and 10 above your eyes' height
       (tilted, a little further back or on: fitted to the dot at three tilts) (the numbers the program writes into its own corner code at 0xF10E, 0xF11A and 0xF126, read from memory at four places) */
    const s=Math.sin(ya),c=Math.cos(ya),L=this.L,px=Math.floor(cam.x*256),py=Math.floor(cam.y*256),along=d=>(d[0]>0?px:d[0]<0?-1-px:0)+(d[1]>0?py:d[1]<0?-1-py:0),
      ex=Math.floor(along(R)-L.left*c),pt=cam.pitch||0,ps=Math.sin(pt),pc=Math.cos(pt),ey=Math.floor(along(F)+L.left*s)-Math.round((L.up+7)*ps),ez=Math.floor(cam.z*256)+Math.round(L.up*pc),m=[L.mx*c,L.mx*s,L.mz*s,L.mz*c].map(v=>Math.trunc(v)*2/65536);
    const at=(x,y,h,u,v)=>{const gx=(x*R[0]+y*R[1])*256-ex,gy=(x*F[0]+y*F[1])*256-ey;const X=Math.floor(gx*m[0])+Math.floor(-gy*m[1]),hh=h*64-ez;if(!pt)return [X,hh,Math.floor(gx*m[2])+Math.floor(gy*m[3]),u,v];const a=gx*s+gy*c;return [X,Math.floor(hh*pc-a*ps),Math.floor((hh*ps+a*pc)*L.mz/32768),u,v];};this.level=!pt&&!L.even;
    const SL={6:[0,1],7:[0,-1],8:[1,0],9:[-1,0]},SHUT={0:[1,1,1,1],2:[1,0,0,1],3:[1,1,0,0],4:[0,0,1,1],5:[0,1,1,0]};   /* closed to north, east, south, west */
    const square=(i,j)=>{const X=tx+F[0]*j+R[0]*i,Y=ty+F[1]*j+R[1]*i,t=ts(X,Y);if(!t||!t.type)return;const out=Math.floor(Math.sqrt(i*i+j*j)+1e-9)>shade[3],h=t.floor;
      /* a corner of the square in the turned map (a right, b ahead, each 0 or 1) as the world has it, and the floor's height there in quarter squares */
      const W=(a,b)=>[X+.5+(a-.5)*R[0]+(b-.5)*F[0],Y+.5+(a-.5)*R[1]+(b-.5)*F[1]],H=(n,a,b)=>{const d=SL[n.type];if(!d)return n.floor;const sx=(a-.5)*R[0]+(b-.5)*F[0],sy=(a-.5)*R[1]+(b-.5)*F[1];return n.floor+(sx*d[0]+sy*d[1]>0?1:0);};
      /* (the ceiling's picture turns half round when you turn past a corner of the compass: the program numbers its corners by the turned map) */
      const flat=(hh,tex,ceil)=>{const P=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>{const [x,y]=W(a,b),fx=x-X,fy=y-Y;return at(x,y,ceil?16:H(t,a,b),(ceil&&q&1?!fx:fx)?tex.w*256-1:0,(ceil&&!(q&1)?!fy:fy)?tex.w*tex.h-1:0);});this.floor(ceil?P:P.reverse(),out?null:tex);};
      /* (a door stands a hair inside its square: the strip of floor before it gives way to its foot, as in the program, whose faces take in every dot they touch) */
      const eh=ez/64,cx=cam.x-X,cy=cam.y-Y,d=SL[t.type];
      if(d?eh>h+(d[0]>0?cx:d[0]<0?1-cx:d[1]>0?cy:1-cy):eh>h){this.far=w.door&&w.door(t)?.96:1;flat(h,w.floor(t,X,Y),false);this.far=1;}
      if(ez<=0x3f4)flat(16,w.ceiling?w.ceiling(t,X,Y):w.ceil,true);
      const side=(a0,b0,a1,b1,di,dj,dir)=>{const own=SHUT[t.type];if(own&&own[dir])return;const nx=X+F[0]*dj+R[0]*di,ny=Y+F[1]*dj+R[1]*di,n=ts(nx,ny),z0=H(t,a0,b0),z1=H(t,a1,b1);let t0=16,t1=16;
        if(n&&n.type&&!(SHUT[n.type]&&SHUT[n.type][(dir+2)%4])){t0=H(n,a0-di,b0-dj);t1=H(n,a1-di,b1-dj);}
        const hi=Math.max(t0,t1)-Math.min(z0,z1);if(hi<=0||t0<=z0&&t1<=z1)return;const A=W(a0,b0),B=W(a1,b1);if((B[0]-A[0])*(cam.y-A[1])-(B[1]-A[1])*(cam.x-A[0])>=0)return;this.stand(at,A,B,t0,t1,z0,z1,hi,out?null:w.wall(t,X,Y));};
      side(1,1,1,0,1,0,(q+1)%4);side(0,1,1,1,0,1,q);side(0,0,0,1,-1,0,(q+3)%4);
      const D={2:[0,0,1,1],3:[0,1,1,0],4:[1,0,0,1],5:[1,1,0,0]}[t.type];if(D){const A=[X+D[0],Y+D[1]],B=[X+D[2],Y+D[3]];if((B[0]-A[0])*(cam.y-A[1])-(B[1]-A[1])*(cam.x-A[0])<0)this.stand(at,A,B,16,16,h,h,16-h,out?null:w.wall(t,X,Y));}
      /* pictures as big as a wall (things 366 and 367) lie over the wall they stand at; drawn as a wall */
      if(w.patch&&!out)for(const p of w.patch(t,X,Y)){const [x0,y0]=p.a,[x1,y1]=p.b;if((x1-x0)*(cam.y-y0)-(y1-y0)*(cam.x-x0)>=0)continue;const u=p.tex.w*256-1,v=p.tex.h*64-1;this.face([at(x0,y0,p.z+4,0,0),at(x1,y1,p.z+4,u,0),at(x1,y1,p.z,u,v),at(x0,y0,p.z,0,v)],p.tex,!pt);}};
    for(let j=far;j>=0;j--){for(let i=-far;i<0;i++)square(i,j);for(let i=far;i>0;i--)square(i,j);square(0,j);if(o.row)o.row(j);}
    return this;}
  stand(at,A,B,t0,t1,z0,z1,hi,tex){const u=tex?tex.w*256-256:0x3f00,v=hi*1024-1;this.wall([at(A[0],A[1],t0,0,0),at(B[0],B[1],t1,u,0),at(B[0],B[1],z1,u,v),at(A[0],A[1],z0,0,v)],tex);}
}
const LENS={uw2:{w:208,h:127,cx:104,cy:63,hy:64,mx:24382,mz:24996,left:8,up:10,eye:164,even:1,top:1},uw1:{w:172,h:112,cx:86,cy:56,mx:25842,mz:24996,left:8,up:10,eye:164}};
const api={Raster,LENS,isq};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWRaster=api;
})(typeof self!=='undefined'?self:this);
