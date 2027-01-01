/* Rabblings Deep: the ships and the boat as simple low-poly models, made here in code: the fallback, drawn until the models from
   tools/rabblings_ship.py (deep/models/*.glb) are in, or if they cannot be fetched. Our own designs to the published
   sizes (sea/ships.js, sea/sub.js); flat-shaded, coloured per face, one mesh (one draw) each.

     RabDeepModels.ship(THREE, type) -> THREE.Group   freighter, tanker, corvette, destroyer
     RabDeepModels.uboat(THREE) -> THREE.Group         the Type VIIC
     RabDeepModels.torpedo(THREE), RabDeepModels.charge(THREE)
   Each model's origin is on its waterline amidships, its bow towards -z, metres. Shared geometry per type (made once). */
(function(root){
'use strict';
const C={hullM:[.15,.15,.16],hullW:[.52,.55,.58],red:[.42,.13,.1],boot:[.06,.06,.06],deck:[.36,.3,.24],house:[.82,.8,.74],houseW:[.62,.65,.68],funnel:[.6,.42,.2],black:[.08,.08,.08],mast:[.55,.5,.42],
  hatch:[.25,.22,.18],grey:[.45,.48,.5],dark:[.2,.21,.22],gun:[.3,.32,.33],sub:[.42,.45,.47],subLow:[.25,.27,.28],rust:[.35,.25,.2],subDeck:[.27,.26,.24],coam:[.24,.25,.27],white:[.9,.9,.88],tankR:[.5,.2,.15]};
/* a builder of flat, coloured triangles */
function B(){const P=[],K=[];const b={P,K,
  tri(a,c,d,col){P.push(...a,...c,...d);for(let i=0;i<3;i++)K.push(...col);},
  quad(a,c,d,e,col){b.tri(a,c,d,col);b.tri(a,d,e,col);},
  /* a box, centred at (x, y, z), size (w, h, l), its top w2 and l2 for a taper */
  box(x,y,z,w,h,l,col,o={}){const w2=(o.w2===undefined?w:o.w2)/2,l2=(o.l2===undefined?l:o.l2)/2,hw=w/2,hl=l/2,y0=y-h/2,y1=y+h/2,top=o.top||col;
    const p=[[x-hw,y0,z-hl],[x+hw,y0,z-hl],[x+hw,y0,z+hl],[x-hw,y0,z+hl],[x-w2,y1,z-l2],[x+w2,y1,z-l2],[x+w2,y1,z+l2],[x-w2,y1,z+l2]];
    b.quad(p[4],p[7],p[6],p[5],top);b.quad(p[0],p[1],p[5],p[4],col);b.quad(p[2],p[3],p[7],p[6],col);b.quad(p[1],p[2],p[6],p[5],col);b.quad(p[3],p[0],p[4],p[7],col);if(o.bottom)b.quad(p[0],p[3],p[2],p[1],col);},
  /* a cylinder upright (axis 'y') or along the ship ('z') */
  cyl(x,y,z,r,h,col,o={}){const n=o.n||8,axis=o.axis||'y',top=o.top||col,r2=o.r2===undefined?r:o.r2;
    const pt=(a,t,rr)=>{const c=Math.cos(a)*rr,s=Math.sin(a)*rr,d=(t-.5)*h;return axis==='y'?[x+c,y+d,z+s]:axis==='z'?[x+c,y+s,z+d]:[x+d,y+s,z+c];};
    for(let i=0;i<n;i++){const a0=i/n*Math.PI*2,a1=(i+1)/n*Math.PI*2;b.quad(pt(a0,0,r),pt(a1,0,r),pt(a1,1,r2),pt(a0,1,r2),col);
      const c1=axis==='y'?[x,y+h/2,z]:axis==='z'?[x,y,z+h/2]:[x+h/2,y,z],c0=axis==='y'?[x,y-h/2,z]:axis==='z'?[x,y,z-h/2]:[x-h/2,y,z];
      b.tri(c1,pt(a1,1,r2),pt(a0,1,r2),top);if(o.cap0)b.tri(c0,pt(a0,0,r),pt(a1,0,r),col);}},
  mesh(THREE){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.computeVertexNormals();g.computeBoundingSphere();return g;}};
  return b;}
/* a hull lofted from cross-sections: L long, beam, draught, freeboard; plan(u) the half-breadth's share at u (-1 stern .. 1 bow),
   sheer(u) the deck's rise; the bottom red, a black boot-top at the waterline, the sides col */
function hull(b,o){const L=o.length,Bm=o.beam/2,D=o.draft,F=o.freeboard,N=o.stations||22,col=o.colour;
  const plan=o.plan||(u=>u>.45?Math.pow(Math.max(0,(1-u)/.55),.72):u<-.75?.62+.38*Math.sqrt(Math.max(0,1-Math.pow((-.75-u)/.25,2))):1);
  const sheer=o.sheer||(u=>u>.6?(u-.6)*F*.9:u<-.8?(-.8-u)*F*.4:0);
  const keel=u=>u>.82?-D*Math.max(.15,(1-u)/.18):u<-.9?-D*Math.max(.35,1-(-.9-u)/.1*.65):-D;
  const sec=u=>{const f=plan(u),fw=plan(Math.min(1,u+.04))*.98,top=F+sheer(u),k=keel(u),hb=Bm*f,hw=Bm*Math.max(0,u>.9?fw*.8:u<-.85?fw*.8:fw);
    return [[hb,top],[hw*1.0,.7],[hw,0],[hw*.97,-D*.3],[hw*.88,k*.7],[hw*.5,k*.97],[0,k]];};   /* starboard, from the deck edge down */
  const zs=[];for(let i=0;i<=N;i++){const u=1-2*i/N;zs.push(u);}   /* bow (-z) first */
  const S=zs.map(u=>({u,z:-u*L/2,p:sec(u)}));
  const shade=(y0,y1)=>{const m=(y0+y1)/2;return m<-.05?C.red:m<.65?C.boot:col;};
  for(let i=0;i<N;i++){const a=S[i],c=S[i+1];for(let j=0;j<a.p.length-1;j++){for(const sd of [1,-1]){
      const p1=[a.p[j][0]*sd,a.p[j][1],a.z],p2=[a.p[j+1][0]*sd,a.p[j+1][1],a.z],p3=[c.p[j+1][0]*sd,c.p[j+1][1],c.z],p4=[c.p[j][0]*sd,c.p[j][1],c.z],k=shade(a.p[j+1][1],a.p[j][1]);
      if(sd>0)b.quad(p1,p4,p3,p2,k);else b.quad(p1,p2,p3,p4,k);}}
    /* the deck */
    const d1=a.p[0],d2=c.p[0];b.quad([-d1[0],d1[1],a.z],[-d2[0],d2[1],c.z],[d2[0],d2[1],c.z],[d1[0],d1[1],a.z],o.deck||C.deck);}
  /* the transom */
  const t=S[N];for(let j=0;j<t.p.length-1;j++){const k=shade(t.p[j+1][1],t.p[j][1]);b.quad([t.p[j][0],t.p[j][1],t.z],[t.p[j+1][0],t.p[j+1][1],t.z],[-t.p[j+1][0],t.p[j+1][1],t.z],[-t.p[j][0],t.p[j][1],t.z],k);}
  return {deckAt:u=>F+sheer(u),half:u=>Bm*plan(u)};}
const Z=(L,u)=>-u*L/2;
function freighter(b,T){const L=T.length,h=hull(b,{length:L,beam:T.beam,draft:T.draft,freeboard:T.freeboard,colour:C.hullM}),F=T.freeboard;
  b.box(0,F+1.2,Z(L,.82),T.beam*.62,2.4,L*.14,C.hullM,{w2:T.beam*.5,top:C.deck});   /* the forecastle */
  b.box(0,F+1.1,Z(L,-.86),T.beam*.86,2.2,L*.18,C.hullM,{top:C.deck});   /* the poop */
  b.box(0,F+3,Z(L,.05),T.beam*.8,6,L*.16,C.house,{top:C.house});b.box(0,F+7.2,Z(L,.09),T.beam*.6,2.6,L*.07,C.house);b.box(0,F+9.2,Z(L,.11),T.beam*.7,1.4,L*.03,C.house);   /* the midship house and bridge */
  b.cyl(0,F+10,Z(L,-.04),2.4,8,C.black,{n:10,top:C.black});b.cyl(0,F+7.5,Z(L,-.04),2.45,3.4,C.funnel,{n:10});
  for(const u of [.62,.3,-.35,-.62])b.box(0,F+.6,Z(L,u),T.beam*.45,1.2,L*.07,C.hatch);
  for(const u of [.47,-.48]){b.cyl(0,F+11,Z(L,u),.35,22,C.mast,{n:5});b.box(0,F+7,Z(L,u),5,.5,.5,C.mast);
    for(const s of [-1,1])b.box(s*1.4,F+5,Z(L,u)+(u>0?5:-5)*.6,.25,.25,10,C.mast);}}
function tanker(b,T){const L=T.length,h=hull(b,{length:L,beam:T.beam,draft:T.draft,freeboard:T.freeboard,colour:C.hullM}),F=T.freeboard;
  b.box(0,F+1.2,Z(L,.86),T.beam*.6,2.4,L*.12,C.hullM,{w2:T.beam*.5,top:C.deck});
  b.box(0,F+2.6,Z(L,.32),T.beam*.7,5.2,L*.07,C.house);b.box(0,F+6.2,Z(L,.33),T.beam*.6,2,L*.05,C.house);   /* the bridge amidships */
  b.box(0,F+2.4,Z(L,-.82),T.beam*.88,4.8,L*.17,C.house,{top:C.house});b.box(0,F+5.6,Z(L,-.8),T.beam*.6,1.6,L*.1,C.house);   /* the engine house aft */
  b.cyl(0,F+9,Z(L,-.86),2.1,6,C.black,{n:10});b.cyl(0,F+6.8,Z(L,-.86),2.15,2.2,C.tankR,{n:10});
  b.box(0,F+2,0,1.4,.4,L*.7,C.mast);   /* the catwalk */
  for(let u=.62;u>-.65;u-=.16)b.box(0,F+.35,Z(L,u),T.beam*.7,.7,L*.025,C.rust);
  for(const u of [.7,-.55])b.cyl(0,F+8,Z(L,u),.3,16,C.mast,{n:5});}
function corvette(b,T){const L=T.length,h=hull(b,{length:L,beam:T.beam,draft:T.draft,freeboard:T.freeboard,colour:C.hullW,plan:u=>u>.35?Math.pow(Math.max(0,(1-u)/.65),.8):u<-.7?.7+.3*Math.sqrt(Math.max(0,1-Math.pow((-.7-u)/.3,2))):1,
    sheer:u=>u>.2?(u-.2)*2.2:0}),F=T.freeboard;
  b.box(0,F+1.6+.6,Z(L,.5),T.beam*.7,2.2,L*.5,C.hullW,{top:C.dark});   /* the long forecastle */
  b.box(0,F+4.5,Z(L,.36),T.beam*.5,3.2,L*.12,C.houseW,{l2:L*.1});b.box(0,F+6.6,Z(L,.37),T.beam*.6,1,L*.08,C.houseW);   /* the bridge */
  b.cyl(0,F+10,Z(L,.26),.28,15,C.dark,{n:5});b.box(0,F+12,Z(L,.26),3,.3,.3,C.dark);   /* the mast */
  b.cyl(0,F+5.2,Z(L,.04),1.5,5,C.houseW,{n:9,top:C.black,r2:1.35});
  b.box(0,F+3.5,Z(L,.78),1.8,1.4,2.4,C.gun);b.cyl(0,F+3.9,Z(L,.78)-3,.15,4,C.dark,{axis:'z',n:5});   /* the 4-inch gun */
  b.box(0,F+1.8,Z(L,-.55),2,1.6,2,C.gun);   /* the pom-pom */
  for(const s of [-1,1])b.box(s*1.6,F+.5,Z(L,-.88),.8,1,L*.12,C.black);   /* the depth-charge rails */
  for(const s of [-1,1])b.cyl(s*3,F+.8,Z(L,-.7),.35,1.4,C.black,{n:5});}   /* the throwers */
function destroyer(b,T){const L=T.length,h=hull(b,{length:L,beam:T.beam,draft:T.draft,freeboard:T.freeboard,colour:C.hullW,plan:u=>u>.3?Math.pow(Math.max(0,(1-u)/.7),.85):u<-.75?.66+.34*Math.sqrt(Math.max(0,1-Math.pow((-.75-u)/.25,2))):1,
    sheer:u=>u>.3?(u-.3)*3:0}),F=T.freeboard;
  b.box(0,F+1.6,Z(L,.55),T.beam*.7,2.4,L*.36,C.hullW,{top:C.dark,l2:L*.36});
  b.box(0,F+5,Z(L,.38),T.beam*.45,3.6,L*.08,C.houseW,{l2:L*.065});b.box(0,F+7.2,Z(L,.39),T.beam*.55,1,L*.05,C.houseW);
  b.cyl(0,F+12,Z(L,.3),.25,14,C.dark,{n:5});
  for(const u of [.14,-.06])b.cyl(0,F+4.2,Z(L,u),1.3,5.6,C.houseW,{n:9,top:C.black,r2:1.2});
  const turret=(u,y)=>{b.box(0,F+y,Z(L,u),2.6,1.8,3.4,C.gun,{w2:2.2,l2:2.8});b.cyl(0,F+y+.3,Z(L,u)-(u>0?3.6:-3.6),.14,4.4,C.dark,{axis:'z',n:5});};
  turret(.72,3.6);turret(.56,4.8);turret(-.55,1.4);turret(-.76,1.4);
  for(const u of [-.22,-.36])b.cyl(0,F+1,Z(L,u),.5,6,C.dark,{axis:'x',n:6});
  for(const s of [-1,1])b.box(s*1.4,F+.4,Z(L,-.92),.7,.8,L*.07,C.black);}
function uboat(b){const L=67.1,R=2.35,yc=-2.45;
  /* the pressure hull and the outer hull, round sections along the boat */
  const N=26,M=10,ring=(u)=>{const t=Math.abs(u);const f=u>.0?Math.pow(Math.max(0,1-Math.pow(u/1,3.2)),.5):Math.pow(Math.max(0,1-Math.pow(-u/1,2.4)),.55);return f;};
  const sec=[];for(let i=0;i<=N;i++){const u=1-2*i/N,f=ring(u),z=-u*L/2,pts=[];for(let j=0;j<=M;j++){const a=-Math.PI/2+j/M*Math.PI;   /* starboard half, keel to top */
      const sw=1+.32*Math.max(0,Math.cos(a))*Math.max(0,1-Math.abs(u)*1.6)*(a<.3&&a>-1.1?1:.5);   /* the saddle tanks bulge the sides */
      pts.push([Math.cos(a)*R*1.22*f*sw,yc+Math.sin(a)*R*1.05*f+(u>.85?(u-.85)*3:0)]);}sec.push({z,pts});}
  for(let i=0;i<N;i++){const a=sec[i],c=sec[i+1];for(let j=0;j<M;j++)for(const sd of [1,-1]){const p1=[a.pts[j][0]*sd,a.pts[j][1],a.z],p2=[a.pts[j+1][0]*sd,a.pts[j+1][1],a.z],p3=[c.pts[j+1][0]*sd,c.pts[j+1][1],c.z],p4=[c.pts[j][0]*sd,c.pts[j][1],c.z];
      const k=p1[1]<-.2?C.subLow:C.sub;if(sd>0)b.quad(p1,p4,p3,p2,k);else b.quad(p1,p2,p3,p4,k);}}
  /* the casing deck, flat on top, narrowing to the bow and stern */
  for(let i=1;i<N-1;i++){const u0=1-2*i/N,u1=1-2*(i+1)/N;const w=u=>1.5*Math.min(1,ring(u)*1.15),y=u=>yc+R*1.05*ring(u)+.5+(u>.85?(u-.85)*3:0);
    const z0=-u0*L/2,z1=-u1*L/2;b.quad([-w(u0),y(u0),z0],[-w(u1),y(u1),z1],[w(u1),y(u1),z1],[w(u0),y(u0),z0],C.subDeck);
    for(const s of [-1,1]){const q=[[s*w(u0),y(u0),z0],[s*w(u1),y(u1),z1],[s*w(u1)*1.25,y(u1)-.8,z1],[s*w(u0)*1.25,y(u0)-.8,z0]];if(s>0)b.quad(q[0],q[3],q[2],q[1],C.sub);else b.quad(q[0],q[1],q[2],q[3],C.sub);}}
  /* the conning tower and bridge */
  b.box(0,2.45,-1.5,2.4,3.7,9,C.sub,{w2:2.9,l2:8.2,top:C.dark});   /* the tower, its top the bridge's floor at 4.3 m */
  /* the bridge's coaming: a waist-high wall round the floor, higher and rounded at the front */
  const cw=(x0,z0,x1,z1,h)=>{const t=.12,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),nx=-dz/l*t,nz=dx/l*t;const p=[[x0,4.3,z0],[x1,4.3,z1],[x1,4.3+h,z1],[x0,4.3+h,z0]];
    b.quad(p[0],p[1],p[2],p[3],C.coam);b.quad(p[3],p[2],[x1+nx,4.3+h,z1+nz],[x0+nx,4.3+h,z0+nz],C.dark);};
  const rim=[[1.45,2.6],[1.45,-2.5],[1.25,-4.3],[.7,-5.4],[0,-5.75],[-.7,-5.4],[-1.25,-4.3],[-1.45,-2.5],[-1.45,2.6]];
  for(let i=0;i<rim.length-1;i++){const a=rim[i],c=rim[i+1];cw(a[0],a[1],c[0],c[1],a[1]<-2.4||c[1]<-2.4?1.15:.95);}
  b.box(0,5.1,-4.9,.35,.5,.35,C.dark);   /* the UZO's post */
  b.cyl(0,6.2,.6,.2,3.8,C.dark,{n:6});b.cyl(0,6.5,-.9,.15,4.4,C.dark,{n:6});   /* the periscope standards */
  b.box(0,4.2,3.2,2,1.4,3.4,C.sub,{w2:1.6,top:C.dark});b.cyl(0,4.6,3.6,.12,1.6,C.dark,{axis:'z',n:5});   /* the wintergarten and its flak gun */
  b.box(0,1.2,-10,.9,1.1,1.4,C.gun);b.cyl(0,1.5,-12.4,.11,4,C.dark,{axis:'z',n:5});   /* the 88 mm deck gun */
  b.box(0,1.6,-31,.15,2.2,4,C.dark,{l2:.6});   /* the net cutter */
  /* the stern: rudder, hydroplanes, propellers */
  b.box(0,yc,L/2-1.2,.25,3,2.4,C.subLow);for(const s of [-1,1]){b.box(s*2,yc-.6,L/2-2,2.6,.15,1.6,C.subLow);b.cyl(s*1.1,yc-.6,L/2-.6,.9,.2,C.rust,{axis:'z',n:6});}
  for(const s of [-1,1])b.box(s*2.6,yc-.6,-L/2+8,2.4,.15,1.4,C.subLow);   /* the bow planes */
  /* the jumping wire */
  b.box(0,4,-15,.06,.06,30,C.dark,{l2:.06});b.box(0,3.6,14,.06,.06,22,C.dark);}
const MADE={};
function material(THREE){return new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});}
let MAT=null;
function ship(THREE,type){const T=(root.RabDeepShips||require('../sea/ships.js')).TYPES[type]||null;if(!T)return null;
  if(!MADE[type]){const b=B();({freighter,tanker,corvette,destroyer,trawler:corvette})[type](b,T);MADE[type]=b.mesh(THREE);}
  if(!MAT)MAT=material(THREE);const g=new THREE.Group(),m=new THREE.Mesh(MADE[type],MAT);m.name='hull';g.add(m);g.name=type;g.userData.spec=T;return g;}
function uboatModel(THREE){if(!MADE.uboat){const b=B();uboat(b);MADE.uboat=b.mesh(THREE);}if(!MAT)MAT=material(THREE);const g=new THREE.Group();g.add(new THREE.Mesh(MADE.uboat,MAT));g.name='uboat';return g;}
function torpedo(THREE){if(!MADE.torp){const b=B();b.cyl(0,0,0,.27,7,C.dark,{axis:'z',n:8,cap0:true});b.cyl(0,0,-3.6,.27,.4,C.grey,{axis:'z',n:8,r2:.1});b.box(0,0,3.4,1,.06,.4,C.dark);b.box(0,0,3.4,.06,1,.4,C.dark);MADE.torp=b.mesh(THREE);}if(!MAT)MAT=material(THREE);return new THREE.Mesh(MADE.torp,MAT);}
function charge(THREE){if(!MADE.dc){const b=B();b.cyl(0,0,0,.3,.7,C.dark,{n:8,cap0:true});MADE.dc=b.mesh(THREE);}if(!MAT)MAT=material(THREE);return new THREE.Mesh(MADE.dc,MAT);}
const api={ship,uboat:uboatModel,torpedo,charge,COLOURS:C};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabDeepModels=api;
})(typeof window!=='undefined'?window:globalThis);
