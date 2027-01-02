/* BattleTech: The Crescent Hawk's Inception: the Star League cache raised in 3D (Rabblings). Our own code and our own painting, made in the browser: no picture of ours to fetch
   and none of the original's. Which square is what was learnt by looking at the player's own copy; the height and the look are ours. Nobody walks differently for it: only
   squares that cannot be walked on are raised.
     const H = RabBTHall.create(F, {rect, see})       F: a RabField2D field; rect: as for RabGround2D; see: RabTown3D's, to look through what stands before the party
     H.show(tileAt, x0, y0)                           the cache's 64 x 64 squares; x0, y0: the land's dot at the rect's left top, less the cache's own place on the world
     H.visible; H.glide(dx, dy); H.lean(on); H.dispose()
   RabBTHall.what(tile) -> {k, ...}: floor kinds 'floor','hull','grate','stair','ladder'; raised kinds 'wall','side','door','desk','seat','box','gear'. */
(function(root){
'use strict';
const nth=t=>t===218?0:t<220?1:t-218;   /* STAR LEAGUE on the wall: 218 ST, 217 or 219 AR, 220 to 223 the rest */
const K=[],set=(k,...l)=>{for(const q of l){const [a,b]=Array.isArray(q)?q:[q,q];for(let t=a;t<=b;t++)K[t]={k};}},more=(o,...l)=>{for(const q of l){const [a,b]=Array.isArray(q)?q:[q,q];for(let t=a;t<=b;t++)Object.assign(K[t],o);}};
/* what one walks on */
set('floor',[0,13],23,27,28,53,[113,114],143,[246,249]);more({moss:1},3,5,6,7,10,12,13,27);more({vent:1},4,5);more({bits:1},28,53);more({pipes:1},113,114,143);
set('hull',16,17,20,21,29,41,51,54,56,57,60,85,97,98);set('grate',14,15,22,32,69,70,71,72);set('stair',18,19,24,25,26,67,68);set('ladder',40,44,45,46);
/* walls: tops, fronts and sides */
set('wall',245);set('side',[136,142],[144,181],[186,194],[197,244]);more({pipe:1},164,177,[209,213],[225,235]);more({sign:1},202,215);more({glass:1},[199,201],[137,140],155,156,190,191,192);more({name:1},[217,223]);more({moss:1},145,146,151,152,161,170,173,204,207,231);more({lamp:1},148,150,240,242,243,244);
set('door',[121,129]);set('side',[116,120],[132,135]);set('desk',[180,184]);set('box',115,130,131,[165,168]);
for(let t=0;t<250;t++)if(!K[t])K[t]={k:'gear'};
set('seat',48,[55,55],[61,66],73,74);
const what=t=>K[t]||K[245],LOW={wall:17,side:17,door:13,desk:9,seat:4.5,box:6,gear:8};

function create(F,o){const V=F.view,T=V.THREE,C=16,N=64,EDGE=14,[rx,ry]=o.rect,all=new T.Group();all.visible=false;F.field.add(all);let shown=false,sum=null,group=null,at=[0,0],shift=[0,0],lean=false;
  const rnd=(x,y,k)=>{const s=Math.sin(x*127.1+y*311.7+(k||0)*74.7)*43758.5;return s-Math.floor(s);};
  /* ---- our paints: a sheet of 4 x 4 pieces, 256 dots each ---- */
  const NAMES=['deck','hull','grate','top','panel','window','pipe','name','sign','lamp','door','doortop','desk','screen','box','steel'];
  const sheet=()=>{const c=document.createElement('canvas');c.width=1024;c.height=2048;const g=c.getContext('2d');
    const grain=(x,y,w,h,base,amount,seed)=>{g.fillStyle=base;g.fillRect(x,y,w,h);for(let i=0;i<1500;i++){const a=rnd(i,seed,1),b=rnd(i,seed,2),s=rnd(i,seed,3);g.fillStyle=s>.5?'rgba(255,255,255,'+amount*.5+')':'rgba(0,0,0,'+amount+')';g.fillRect(x+a*w,y+b*h,1+s*5,1+rnd(i,seed,4)*2);}};
    const bolts=(x,y,w,h,col)=>{g.fillStyle=col;for(const [a,b] of [[12,12],[w-12,12],[12,h-12],[w-12,h-12]]){g.beginPath();g.arc(x+a,y+b,4,0,7);g.fill();}};
    const line=(a,b,c_,d,w,s)=>{g.strokeStyle=s;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(c_,d);g.stroke();};
    const at=n=>{const i=NAMES.indexOf(n);return [i%4*256,(i>>2)*256];};
    {const [x,y]=at('deck');grain(x,y,256,256,'#5b2b25',.14,1);for(const [a,b] of [[0,0],[128,0],[0,128],[128,128]]){g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=5;g.strokeRect(x+a+2,y+b+2,124,124);g.strokeStyle='rgba(255,190,160,.13)';g.lineWidth=2;g.strokeRect(x+a+7,y+b+7,114,114);}for(let i=0;i<16;i++){g.fillStyle='rgba(190,120,60,.16)';g.beginPath();g.ellipse(x+20+rnd(i,7)*216,y+20+rnd(i,8)*216,6+rnd(i,9)*22,4+rnd(i,10)*10,rnd(i,11)*3,0,7);g.fill();}}
    {const [x,y]=at('hull');grain(x,y,256,256,'#8a5a55',.07,2);line(x,y+128,x+256,y+128,3,'rgba(0,0,0,.3)');line(x+128,y,x+128,y+256,3,'rgba(0,0,0,.3)');g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=5;g.strokeRect(x+1,y+1,254,254);}
    {const [x,y]=at('grate');grain(x,y,256,256,'#1d1f24',.1,3);for(let i=0;i<8;i++){g.fillStyle='#7f868f';g.fillRect(x+i*32,y,9,256);g.fillRect(x,y+i*32,256,9);g.fillStyle='rgba(255,255,255,.25)';g.fillRect(x+i*32,y,2,256);g.fillRect(x,y+i*32,256,2);}}
    const plate=(n,base,seed)=>{const [x,y]=at(n);grain(x,y,256,256,base,.1,seed);g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=6;g.strokeRect(x+3,y+3,250,250);g.strokeStyle='rgba(190,215,255,.16)';g.lineWidth=3;g.strokeRect(x+9,y+9,238,238);return [x,y];};
    {const [x,y]=plate('top','#141c34',4);line(x+20,y+236,x+236,y+20,2,'rgba(120,150,220,.16)');bolts(x,y,256,256,'#31457c');}
    const wall=(n,seed)=>{const [x,y]=plate(n,'#3c5aa6',seed);g.fillStyle='rgba(10,16,40,.55)';g.fillRect(x,y+214,256,42);line(x,y+60,x+256,y+60,4,'rgba(8,14,40,.45)');line(x,y+63,x+256,y+63,2,'rgba(190,215,255,.25)');return [x,y];};
    {const [x,y]=wall('panel',5);line(x+128,y+66,x+128,y+212,4,'rgba(8,14,40,.4)');bolts(x,y+62,128,150,'#223a78');bolts(x+128,y+62,128,150,'#223a78');}
    {const [x,y]=wall('window',6);for(const a of [22,138]){g.fillStyle='#11161f';g.fillRect(x+a,y+84,96,104);const q=g.createLinearGradient(x+a,y+84,x+a+96,y+188);q.addColorStop(0,'#5c6c7e');q.addColorStop(.5,'#2a3340');q.addColorStop(1,'#1a2028');g.fillStyle=q;g.fillRect(x+a+7,y+91,82,90);line(x+a+18,y+160,x+a+60,y+96,7,'rgba(220,235,255,.18)');}}
    {const [x,y]=wall('pipe',7);for(const [b,h,cA,cB] of [[86,30,'#e7edf5','#7d8794'],[134,16,'#c77a2a','#6d3c10']]){const q=g.createLinearGradient(0,y+b,0,y+b+h);q.addColorStop(0,cB);q.addColorStop(.35,cA);q.addColorStop(1,'#2a2f38');g.fillStyle=q;g.fillRect(x,y+b,256,h);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x+30,y+b-4,12,h+8);g.fillRect(x+190,y+b-4,12,h+8);}}
    /* the one wide piece: the name on the wall, seven squares long */
    {grain(0,1024,1024,256,'#3c5aa6',.1,8);g.fillStyle='rgba(10,16,40,.55)';g.fillRect(0,1238,1024,42);line(0,1084,1024,1084,4,'rgba(8,14,40,.45)');g.fillStyle='rgba(235,242,255,.86)';g.font='bold 128px Arial, Helvetica, sans-serif';g.textBaseline='middle';g.textAlign='center';g.fillText('STAR LEAGUE',512,1162,960);for(let i=0;i<90;i++){g.fillStyle='rgba(52,80,150,.8)';g.fillRect(40+rnd(i,61)*944,1100+rnd(i,62)*120,3+rnd(i,63)*26,2+rnd(i,64)*4);}}
    {const [x,y]=wall('sign',9),cx=x+128,cy=y+134;g.fillStyle='#e9c61c';g.beginPath();g.arc(cx,cy,62,0,7);g.fill();g.fillStyle='#14120a';for(let i=0;i<3;i++){g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,54,i*2.0944-.52,i*2.0944+.52);g.fill();}g.fillStyle='#e9c61c';g.beginPath();g.arc(cx,cy,15,0,7);g.fill();g.fillStyle='#14120a';g.beginPath();g.arc(cx,cy,10,0,7);g.fill();}
    {const [x,y]=wall('lamp',10);g.fillStyle='#14203a';g.fillRect(x+70,y+92,116,76);const q=g.createLinearGradient(0,y+98,0,y+162);q.addColorStop(0,'#dffcff');q.addColorStop(1,'#49b8d8');g.fillStyle=q;g.fillRect(x+78,y+100,100,60);}
    const hazard=(x,y,w,h)=>{g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='#e0b81e';g.fillRect(x,y,w,h);g.fillStyle='#15130d';for(let i=-h;i<w+h;i+=44){g.beginPath();g.moveTo(x+i,y+h);g.lineTo(x+i+22,y+h);g.lineTo(x+i+22+h,y);g.lineTo(x+i+h,y);g.fill();}g.restore();};
    {const [x,y]=at('door');grain(x,y,256,256,'#8f969f',.1,11);hazard(x,y+40,256,46);line(x,y+150,x+256,y+150,5,'rgba(0,0,0,.35)');line(x,y+200,x+256,y+200,5,'rgba(0,0,0,.35)');line(x+128,y,x+128,y+256,7,'rgba(0,0,0,.55)');}
    {const [x,y]=at('doortop');grain(x,y,256,256,'#7d848d',.1,12);hazard(x,y+84,256,88);}
    {const [x,y]=at('desk');grain(x,y,256,256,'#a9b0b8',.08,13);g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=5;g.strokeRect(x+14,y+14,228,228);g.fillStyle='#3a4048';for(let i=0;i<5;i++)g.fillRect(x+40,y+150+i*16,176,7);}
    {const [x,y]=at('screen');grain(x,y,256,256,'#9aa1aa',.08,14);g.fillStyle='#10140f';g.fillRect(x+22,y+28,212,140);const q=g.createLinearGradient(0,y+34,0,y+162);q.addColorStop(0,'#1f7a42');q.addColorStop(1,'#0d3a20');g.fillStyle=q;g.fillRect(x+30,y+36,196,124);g.fillStyle='#8dffb0';for(let i=0;i<7;i++)g.fillRect(x+42,y+48+i*15,50+rnd(i,3)*110,6);for(let i=0;i<8;i++){g.fillStyle=['#d8342a','#e9c61c','#49b8d8','#e7edf5'][i%4];g.fillRect(x+30+i*25,y+190,16,16);}}
    {const [x,y]=at('box');grain(x,y,256,256,'#b9912e',.12,15);g.strokeStyle='#5a430e';g.lineWidth=12;g.strokeRect(x+10,y+10,236,236);for(let i=0;i<4;i++)line(x+34,y+62+i*44,x+222,y+62+i*44,10,'#7a5a14');}
    {const [x,y]=at('steel');grain(x,y,256,256,'#7b828c',.12,16);g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=5;g.strokeRect(x+5,y+5,246,246);line(x,y+128,x+256,y+128,4,'rgba(0,0,0,.3)');bolts(x,y,256,256,'#4b525c');}
    return c;};
  let pic=null,mat=null,still=null,soft=null;const dark=new T.ShaderMaterial({uniforms:{fall:{value:new T.Vector2(.42,-.32)}},vertexShader:'uniform vec2 fall;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy+fall*position.z,.05,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(.02,.02,.04,.42);}',transparent:true,depthWrite:false,side:T.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp});
  function paints(){if(pic)return;pic=new T.CanvasTexture(sheet());pic.anisotropy=8;const P={map:pic,vertexColors:true,specular:0x1c2230,shininess:22};still=new T.MeshPhongMaterial(P);mat=new T.MeshPhongMaterial(P);if(o.see&&root.RabTown3D)RabTown3D.clear(mat,o.see,0);soft=new T.MeshPhongMaterial({vertexColors:true,specular:0x0a140a,shininess:8});}
  function build(raw){const tileAt=(x,y)=>x<0||y<0||x>=N||y>=N?245:raw(x,y);paints();const g=new T.Group(),heap=()=>({p:[],n:[],u:[],c:[]}),H=(x,y)=>x<0||y<0||x>=N||y>=N?17:LOW[what(tileAt(x,y)).k]||0,blocks=new Map();let G=null;
    const block=(x,y)=>{const k=(x>>4)+':'+(y>>4);if(!blocks.has(k))blocks.set(k,{up:heap(),low:heap(),moss:heap()});G=blocks.get(k);};
    const quad=(q,a,b,c,d,n,name,u0,v0,u1,v1,l)=>{const i=NAMES.indexOf(name),X=(i%4*256+4)/1024,Y=((i>>2)*256+4)/2048,S=248/1024,uv=(u,v)=>name==='name'?[(6+u*1012)/1024,1-(1028+v*248)/2048]:[X+u*S,1-(Y+v*S/2)],A=uv(u0,v1),B=uv(u1,v1),D=uv(u1,v0),E=uv(u0,v0),L=Array.isArray(l)?l:[l,l,l,l];q.p.push(...a,...b,...c,...a,...c,...d);for(let j=0;j<6;j++)q.n.push(...n);q.u.push(...A,...B,...D,...A,...D,...E);for(const j of [0,1,2,0,2,3])q.c.push(L[j],L[j],L[j]);};
    /* a block of wall or a thing: top, and a side wherever what is next to it is lower */
    const solid=(x0,y0,x1,y1,z,top,side,l,open,u0,u1)=>{u0=u0||0;u1=u1||1;quad(G.up,[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],[0,0,1],top,top==='screen'?u0:0,0,top==='screen'?u1:1,1,l);for(const [i,a,b,n] of [[0,[x0,y0],[x1,y0],[0,-1,0]],[1,[x1,y0],[x1,y1],[1,0,0]],[2,[x1,y1],[x0,y1],[0,1,0]],[3,[x0,y1],[x0,y0],[-1,0,0]]]){const lo=open?open[i]:0;if(lo>=z-.01)continue;quad(G.up,[...a,lo],[...b,lo],[...b,z],[...a,z],n,i&&side==='name'?'panel':Array.isArray(side)?side[i]:side,i?0:u0,0,i?1:u1,(z-lo)/z,[.6*l,.6*l,l,l]);}};
    const clump=(x,y,z,s,k)=>{const n=7,c=G.moss,r=[.16+.1*rnd(x,y,k),.34+.16*rnd(x,y,k+1),.1];let last=null;const top=[x,y,z+s*.55];for(let i=0;i<=n;i++){const a=i/n*6.283,e=s*(.7+.5*rnd(Math.round(x)+i%n,Math.round(y),k+3)),q=[x+Math.cos(a)*e,y+Math.sin(a)*e,z+.05];if(last){c.p.push(...top,...last,...q);const nx=Math.cos(a-.4),ny=Math.sin(a-.4);c.n.push(0,0,1,nx*.6,ny*.6,.6,nx*.6,ny*.6,.6);for(const f of [1.25,.7,.7])c.c.push(r[0]*f,r[1]*f,r[2]*f);}last=q;}};
    for(let y=-EDGE;y<N+EDGE;y++)for(let x=-EDGE;x<N+EDGE;x++){const t=tileAt(x,y),w=what(t),X=x*C,Y=-y*C,x1=X+C,y0=Y-C;block(x,y);const z=LOW[w.k]||0,open=[H(x,y+1),H(x+1,y),H(x,y-1),H(x-1,y)];
      const near=(a,b)=>{const q=what(a<0||b<0||a>=N||b>=N?245:tileAt(a,b));return q.k;};
      if(z<LOW.wall){/* the floor, darker along the foot of walls */
        const hall=w.k==='hull'||w.k==='seat'||(w.k==='gear'||w.k==='stair')&&[near(x-1,y),near(x+1,y),near(x,y-1),near(x,y+1)].some(q=>q==='hull'||q==='grate'),name=w.k==='grate'?'grate':w.k==='ladder'?'steel':w.k==='stair'?'steel':hall?'hull':'deck',s=(a,b)=>{let m=1;for(const [p,q] of [[a,0],[0,b],[a,b]])if(H(x+p,y+q)>12)m-=.15;return m;},u=(x&1)/2,v=(y&1)/2;
        quad(G.low,[X,y0,0],[x1,y0,0],[x1,Y,0],[X,Y,0],[0,0,1],name,u,v,u+.5,v+.5,[s(-1,1),s(1,1),s(1,-1),s(-1,-1)]);}
      if(w.k==='wall')solid(X,y0,x1,Y,z,'top','panel',1,open);
      else if(w.k==='side'){const face=w.name?'name':w.sign?'sign':w.pipe?'pipe':w.glass?'window':w.lamp?'lamp':'panel';solid(X,y0,x1,Y,z,'top',face,1,open,w.name?nth(t)/6:0,w.name?(nth(t)+1)/6:1);}
      else if(w.k==='door')solid(X,y0,x1,Y,z,'doortop','door',1,open);
      else if(w.k==='desk'){if(t<182){solid(X,y0,x1,Y,14,'steel','desk',1,open);solid(X+6,y0+7,X+7.2,y0+8.2,t===180?21:17,'steel','steel',1.2);}else solid(X,y0+2,x1,Y,z,'screen','desk',1,[0,open[1],open[2],open[3]],t===183?.5:0,t===183?1:.5);}
      else if(w.k==='box')solid(X+2,y0+2,x1-2,Y-2,z,'box','box',1);
      else if(w.k==='seat'){solid(X+2,y0+3,x1-2,Y-5,z,'steel','desk',1);solid(X+2,Y-5,x1-2,Y-2,z+5,'steel','steel',.9);}
      else if(w.k==='gear')solid(X,y0,x1,Y,z,'desk','steel',.85,open);
      else if(w.k==='stair')for(let i=0;i<4;i++)solid(X,Y-i*4-4,x1,Y-i*4,1.1+(i&1)*.9,'steel','steel',i&1?1:.72);
      else if(w.k==='ladder'){quad(G.low,[X+1,y0+1,.1],[x1-1,y0+1,.1],[x1-1,Y-1,.1],[X+1,Y-1,.1],[0,0,1],'doortop',0,.34,1,.66,1);quad(G.low,[X+4,y0+4,.2],[x1-4,y0+4,.2],[x1-4,Y-4,.2],[X+4,Y-4,.2],[0,0,1],'grate',0,0,1,1,.35);}
      if(w.vent){solid(X+3,y0+4,x1-3,Y-5,.9,'grate','steel',.9);}
      if(w.bits)for(let i=0;i<5;i++){const a=X+3+rnd(x,y,i)*9,b=Y-3-rnd(x,y,i+9)*9,e=1+rnd(x,y,i+18)*2;solid(a,b-e,a+e*1.3,b,e*.8,'steel','steel',.8);}
      if(w.pipes)for(const b of [3.5,8,12.5])solid(X,Y-b-1,x1,Y-b+1,1.8,'pipe','steel',1);
      if(w.moss&&z<1)for(let i=0;i<6;i++)clump(X+2+rnd(x,y,i+30)*12,Y-2-rnd(x,y,i+40)*12,0,1.6+rnd(x,y,i+50)*2.4,i);
      else if(w.moss)for(let i=0;i<3;i++)clump(X+3+rnd(x,y,i+30)*10,y0-1,0,1.5+rnd(x,y,i+50)*2,i);}
    for(const b of blocks.values())for(const [name,m] of [['low',still],['up',mat],['moss',soft]]){const q=b[name];if(!q.p.length)continue;const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(q.p,3));e.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));if(q.u.length)e.setAttribute('uv',new T.Float32BufferAttribute(q.u,2));e.setAttribute('color',new T.Float32BufferAttribute(q.c,3));e.computeBoundingSphere();e.boundingSphere.radius+=12;const s=new T.Mesh(e,m);s.renderOrder=name==='low'?.6:2.5;g.add(s);if(name==='up'){const d=new T.Mesh(e,dark);d.renderOrder=1;g.add(d);}}
    return g;}
  const drop=()=>{if(group){all.remove(group);group.traverse(x=>{if(x.isMesh)x.geometry.dispose();});group=null;}};
  const place=()=>{if(group)group.position.set(at[0]+shift[0],at[1]+shift[1],0);};
  return {group:all,get visible(){return shown;},set visible(v){shown=!!v;all.visible=shown;},
    show(tileAt,x0,y0){let s=3;for(let y=0;y<N;y++)for(let x=0;x<N;x++)s=(s*31+tileAt(x,y))|0;if(s!==sum||!group){sum=s;drop();group=build(tileAt);all.add(group);}at=[rx-x0-F.w/2,F.h/2-ry+y0];place();},
    glide(a,b){shift=[a,b];place();},lean(v){lean=!!v;void lean;dark.uniforms.fall.value.set(.42,v?-.32:-.14);},
    dispose(){drop();F.field.remove(all);dark.dispose();if(pic){pic.dispose();mat.dispose();still.dispose();soft.dispose();}}};}
const api={create,what,LOW};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTHall=api;
})(typeof window!=='undefined'?window:globalThis);
