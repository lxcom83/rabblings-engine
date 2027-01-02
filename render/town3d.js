/* Rabblings Engine: towns raised in 3D from an old game's map of square tiles (docs/FIELD2D.md, "Raised towns"). Our own code, on Three.js and render/field2d.js. Opt-in.
   Old games drew houses at a slant: the roof moved up and left, its walls below and to the right of it. From which squares are roof and which are wall the shape of each
   house is worked out: a roof is as high as the walls before it are deep, and deep walls become terraces. A house stands on just the squares it had, so the walking does
   not change, and any town of the game can be raised, a modder's too.
     const B = RabTown3D.create(F, {rect, cell:16, onReady})            F: a RabField2D field; rect: as for RabGround2D
       B.show([{key, x, y, w, h, tileAt, kinds, doors, ruin}], x0, y0)   the towns to be seen: where each lies (in squares), tileAt(x,y) within it, doors [[x,y]...] in dots within it;
                                                                         x0, y0: the land's dot at the rect's left top
       kinds[tile] = {part:'roof'|'wall'|'low', top, wall, low, thing, wire}  or nothing for plain ground. top, wall: names in ATLAS; low: a fixed height; thing: a piece of the kit;
                                                                         post: a fence's post, which gets an insulator on each side that has a fence; wire: 1 arcs of light running east and west, 2 north and south; crowd: people fill it, and will not sit still
       B.cut(x, y, r)   see through what stands south of and before this place on the field (dots; r 0: nothing);   B.glide(dx, dy);   B.visible;   B.ready;   B.dispose()
   RabTown3D.plan(w, h, tileAt, kinds) -> {high, top, wall, region} is the sum behind it, for tests without a screen. */
(function(root){
'use strict';
const ATLAS=['blue','white','glass','red','salmon','tan','grey','girder','concrete','metal','grid','deck','pad','redroof','bluedeck','trim'],TRIM={blue:0,white:1,glass:2,red:3,salmon:4,tan:5,grey:6,girder:3,yellow:7},LEDGE={blue:'bluedeck',red:'redroof',girder:'concrete'};
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/render\/[^/]*$/,'')+'art/town/';}catch(e){}return 'art/town/';})();
const FIRST=11,STEP=4,MOST=36,tall=l=>Math.min(MOST,FIRST+(l-1)*STEP);
function plan(w,h,tileAt,kinds){const n=w*h,K=new Array(n),level=new Uint8Array(n),high=new Float32Array(n),top=new Array(n).fill(null),wall=new Array(n).fill(null),region=new Int32Array(n).fill(-1);
  for(let i=0;i<n;i++)K[i]=kinds[tileAt(i%w,i/w|0)]||null;const at=(x,y)=>x<0||y<0||x>=w||y>=h?null:K[y*w+x];
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x,k=K[i];if(!k||k.part!=='wall')continue;let m=99;for(const [a,b] of [[1,0],[0,1],[1,1]]){const q=at(x+a,y+b);if(q&&q.part==='roof')continue;m=Math.min(m,q&&q.part==='wall'?level[i+b*w+a]:0);}level[i]=1+(m===99?0:m);}
  const regions=[];
  for(let i=0;i<n;i++){if(!K[i]||K[i].part!=='roof'||region[i]>=0)continue;const id=regions.length,q=[i],votes={};let deep=0;region[i]=id;
    for(let c;(c=q.pop())!=null;){const x=c%w,y=c/w|0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const t=at(x+a,y+b),j=c+b*w+a;if(t&&t.part==='roof'&&region[j]<0){region[j]=id;q.push(j);}}
      for(const [a,b] of [[1,0],[0,1],[1,1]]){const t=at(x+a,y+b);if(t&&t.part==='wall'){deep=Math.max(deep,level[c+b*w+a]);votes[t.wall]=(votes[t.wall]||0)+1;}}if(K[c].wall)votes[K[c].wall]=(votes[K[c].wall]||0)+.5;}
    regions.push({deep,wall:Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0]||'grey'});}
  for(let i=0;i<n;i++){const k=K[i];if(!k)continue;if(k.part==='roof'){const r=regions[region[i]];high[i]=r.deep?tall(r.deep+1):FIRST+1;top[i]=k.top||'concrete';wall[i]=r.deep?r.wall:k.wall||r.wall;}
    else if(k.part==='wall'){high[i]=tall(level[i]);wall[i]=k.wall;top[i]=LEDGE[k.wall]||'concrete';}else if(k.part==='low'){high[i]=k.low;top[i]=k.top||'concrete';wall[i]=k.wall||'grey';}}
  /* walls but one square deep are the house's own front: as high as its roof, under the same roof */
  for(let i=0;i<n;i++)if(K[i]&&K[i].part==='wall'&&level[i]===1){const x=i%w,y=i/w|0;for(const [a,b] of [[-1,-1],[0,-1],[-1,0]]){const t=at(x+a,y+b),j=i+b*w+a;if(t&&t.part==='roof'&&regions[region[j]].deep===1){high[i]=high[j];top[i]=top[j]==='pad'?'concrete':top[j];break;}}}
  /* stands with a crowd: the row at the field's edge is low, those behind it higher */
  for(let i=0;i<n;i++)if(K[i]&&K[i].crowd){const x=i%w,y=i/w|0;high[i]=[[1,0],[0,1],[-1,0],[0,-1]].some(([a,b])=>x+a>=0&&y+b>=0&&x+a<w&&y+b<h&&!at(x+a,y+b))?K[i].low:K[i].low*2;}
  return {high,top,wall,region,level,K};}

function create(F,o){const V=F.view,T=V.THREE,C=o.cell||16,[rx,ry]=o.rect,all=new T.Group(),towns=new Map(),cut=new T.Vector4(0,0,0,1),south={value:0};let kit=null,pic=null,shown=true,left=2,turn=0,shift=[0,0];F.field.add(all);
  const mats=[];function shiny(map,spec,shine,open){const m=new T.MeshPhongMaterial({map,vertexColors:true,specular:spec,shininess:shine});
    if(open)m.onBeforeCompile=s=>{s.uniforms.cut={value:cut};s.uniforms.south=south;s.vertexShader='varying float fieldY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fieldY=(modelMatrix*vec4(position,1.)).y;');s.fragmentShader='uniform vec4 cut;uniform float south;varying float fieldY;\n'+s.fragmentShader.replace('void main() {','void main() {\n if(cut.z>0.&&fieldY<south&&gl_FragCoord.z<cut.w){float d=length((gl_FragCoord.xy-cut.xy)*vec2(1.,.8))/cut.z;vec2 q=mod(floor(gl_FragCoord.xy*.5),2.);if(d<1.&&(d<.72||q.x==q.y))discard;}');};mats.push(m);return m;}
  const dark=new T.ShaderMaterial({uniforms:{fall:{value:new T.Vector2(.42,-.32)}},vertexShader:'uniform vec2 fall;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy+fall*position.z,.04,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.02,0.04,0.02,.4);}',transparent:true,depthWrite:false,side:T.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp});
  /* arcs of light between a fence's posts: a zigzag that is thrown anew several times a second, a thin white heart in a blue glow, always turned to the eye */
  const still=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spark=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:`attribute vec4 arc;uniform float time;varying float side;varying float lit;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 at(float a,float up){float k=floor(a*12.+.5),s=arc.z*91.,t=time*11.+arc.z*7.,f=floor(t),g=smoothstep(.45,1.,fract(t)),e=pow(max(0.,sin(3.14159*a)),.6);
  vec2 r=mix(vec2(h(vec2(k+s,f)),h(vec2(k-s,f+37.))),vec2(h(vec2(k+s,f+1.)),h(vec2(k-s,f+38.))),g)*2.-1.;r.x+=.5*sin(a*9.+time*5.+s);vec3 o=arc.w>.5?vec3(0.,1.,0.):vec3(1.,0.,0.);return o*r.x*1.5*e+vec3(0.,0.,1.)*r.y*1.0*e;}
void main(){float d=1./12.;vec3 along=arc.w>.5?vec3(16.*d,0.,0.):vec3(0.,-16.*d,0.);vec3 p=position+at(arc.x,0.);vec4 v=modelViewMatrix*vec4(p,1.),b=modelViewMatrix*vec4(position+along+at(min(1.,arc.x+d),0.),1.),c=modelViewMatrix*vec4(position-along+at(max(0.,arc.x-d),0.),1.);
  vec2 n=normalize(b.xy-c.xy);v.xy+=vec2(-n.y,n.x)*arc.y*1.7;v.z+=.4;side=arc.y;lit=.75+.25*h(vec2(floor(time*17.),arc.z*50.));gl_Position=projectionMatrix*v;}`,
    fragmentShader:'varying float side;varying float lit;void main(){float s=abs(side),heart=smoothstep(.3,.14,s),glow=pow(max(0.,1.-s),2.2);gl_FragColor=vec4(mix(vec3(.25,.6,1.),vec3(1.),heart)*lit,clamp(heart+glow*.75,0.,1.));}',transparent:true,depthWrite:false,side:T.DoubleSide});
  /* a crowd: small people, each hopping in a time of his own */
  const hop={value:0},crowdMat=new T.MeshPhongMaterial({vertexColors:true,specular:0x111111,shininess:10});crowdMat.onBeforeCompile=s=>{s.uniforms.hop=hop;s.vertexShader='uniform float hop;attribute float beat;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=max(0.,sin(hop*(4.+fract(beat*7.3)*3.)+beat*40.))*step(.45,fract(beat*3.1+floor(hop*.35+beat*9.)*.37))*1.1;');};mats.push(crowdMat);
  const done=()=>{if(!--left){B.ready=true;all.visible=shown;if(o.onReady)o.onReady();}},bad=n=>()=>console.warn('The town\'s '+n+' could not be loaded: the houses stay flat.');
  const when=o.when||(f=>f()),flat=new T.Texture();flat.format=T.RGBFormat;when(()=>new T.ImageLoader().load((o.art||BASE)+'town.jpg',img=>{flat.image=img;flat.needsUpdate=true;pic=shiny(flat,0x101214,12,true);done();},undefined,bad('picture')));flat.anisotropy=8;
  when(()=>(T.GLTFLoader?new T.GLTFLoader():{load:(u,ok,at,fail)=>setTimeout(fail,0)}).load((o.art||BASE)+'town-kit.glb',g=>{kit={};g.scene.updateMatrixWorld(true);g.scene.traverse(x=>{if(!x.isMesh)return;const name=kitName(x),glass=/glass/.test(x.material.name),map=x.material.map;map.encoding=T.LinearEncoding;map.anisotropy=4;map.needsUpdate=true;
      const k=glass?'glass':'hull';if(!kit[':'+k])kit[':'+k]=shiny(map,glass?0x8899aa:0x181a1c,glass?60:14);(kit[name]=kit[name]||[]).push([k,x.geometry]);});done();},undefined,bad('pieces')));
  function kitName(x){while(x&&!/^[a-z_]+$/.test(x.name)&&x.parent&&x.parent.parent)x=x.parent;return x.name.replace(/_\d+$/,'');}
  const heap=()=>({p:[],n:[],u:[],c:[]});
  /* the light that falls out of a door: a soft warm patch on the ground */
  const warm=new T.ShaderMaterial({vertexShader:'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 at;void main(){float d=max(0.,1.-dot(at,at));gl_FragColor=vec4(1.,.82,.42,.62*d);}',transparent:true,depthWrite:false});
  function build(t){const {w,h,ruin}=t,P=plan(w,h,t.tileAt,t.kinds),blocks=new Map(),w_=w,glow={p:[],u:[],i:[]},arcs={p:[],q:[],i:[]},folk={p:[],n:[],c:[],b:[]},arc=(x,y,z,dx,dy)=>{const N=12,b=arcs.p.length/3,s=rnd(x,y,z);for(let i=0;i<=N;i++)for(const e of [-1,1]){arcs.p.push(x+dx*i/N,y+dy*i/N,z);arcs.q.push(i/N,e,s,dx?1:0);}for(let i=0;i<N;i++){const a=b+i*2;arcs.i.push(a,a+1,a+3,a,a+3,a+2);}},rnd=(x,y,k)=>{const s=Math.sin(x*127.1+y*311.7+(k||0)*74.7)*43758.5;return s-Math.floor(s);};
    const H=(x,y)=>x<0||y<0||x>=w||y>=h?0:P.high[y*w+x];if(ruin)for(let i=0;i<w*h;i++)if(P.high[i]>9)P.high[i]=Math.max(3,P.high[i]*(.45+.55*rnd((i%w)>>1,(i/w)>>1)));
    /* in blocks of 16 x 16 squares, so that what is out of sight is not drawn */
    let G=null;const block=(x,y)=>{const k=(x>>4)+':'+(y>>4);if(!blocks.has(k))blocks.set(k,{town:heap(),hull:heap(),glass:heap()});G=blocks.get(k);};
    /* four corners, going round against the clock as seen from outside; piece: a name of the atlas; the part of it used u0-u1, v0-v1 from its top */
    function quad(a,b,c,d,n,piece,u0,v0,u1,v1,l){const q=G.town,k=ATLAS.indexOf(piece),X=(k%4*256+8.5)/1024,Y=((k>>2)*256+8.5)/1024,S=239/1024,uv=(u,v)=>[X+u*S,1-(Y+v*S)],A=uv(u0,v1),B_=uv(u1,v1),D=uv(u1,v0),E=uv(u0,v0);q.p.push(...a,...b,...c,...a,...c,...d);for(let i=0;i<6;i++)q.n.push(...n);q.u.push(...A,...B_,...D,...A,...D,...E);const L=Array.isArray(l)?l:[l,l,l,l];for(const i of [0,1,2,0,2,3])q.c.push(L[i],L[i],L[i]);}
    const bar=(x0,y0,z0,x1,y1,z1,colour,l)=>{const v=(TRIM[colour]+.5)/8,f=(a,b,c,d,n)=>quad(a,b,c,d,n,'trim',.1,v,.9,v,l||1);f([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]);f([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]);f([x1,y1,z0],[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[0,1,0]);f([x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[1,0,0]);f([x0,y1,z0],[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[-1,0,0]);};
    function put(name,x,y,z,a,s){for(const [k,g] of kit[name]||[]){const q=G[k],p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,I=g.index,cs=Math.cos(a||0),sn=Math.sin(a||0),e=s||1,l=ruin?.5:1;for(let i=0;i<(I?I.count:p.count);i++){const j=I?I.getX(i):i,X=p.getX(j)*e,Y=-p.getZ(j)*e,N=n.getX(j),M=-n.getZ(j);q.p.push(x+X*cs-Y*sn,y+X*sn+Y*cs,z+p.getY(j)*e);q.n.push(N*cs-M*sn,N*sn+M*cs,n.getY(j));q.u.push(u.getX(j),u.getY(j));q.c.push(l,l,l);}}}
    const burn=ruin?.6:1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=P.K[i],z=P.high[i],X=x*C,Y=-y*C;if(!k)continue;const mx=X+C/2,my=Y-C/2;block(x,y);
      if(z>0){const shade=(a,b)=>{let m=1;for(const [p,q] of [[a,0],[0,b],[a,b]])if(H(x+p,y+q)>z+3)m-=.13;return m*burn*(ruin?.7+.3*rnd(x,y,3):1);};
        quad([X,Y-C,z],[X+C,Y-C,z],[X+C,Y,z],[X,Y,z],[0,0,1],P.top[i],0,0,1,1,[shade(-1,1),shade(1,1),shade(1,-1),shade(-1,-1)]);
        const rim=P.K[i].part==='wall'||P.K[i].part==='low'?P.wall[i]:P.wall[i],edge=rim in TRIM?rim:'grey',kerb=k.part==='low'?.6:1.5,thick=1.3;
        for(const [a,b] of [[0,1],[1,0],[0,-1],[-1,0]]){const low=H(x+a,y+b);if(low>=z-.01)continue;const style=P.wall[i];
          for(let hi=z;hi>low;hi-=C){const lo=Math.max(low,hi-C),f=(hi-lo)/C,g=lo<=low+.01?.62:.86,L=[g*burn,g*burn,burn,burn],j=b===1?[[X,Y-C,lo],[X+C,Y-C,lo],[X+C,Y-C,hi],[X,Y-C,hi],[0,-1,0]]:b===-1?[[X+C,Y,lo],[X,Y,lo],[X,Y,hi],[X+C,Y,hi],[0,1,0]]:a===1?[[X+C,Y-C,lo],[X+C,Y,lo],[X+C,Y,hi],[X+C,Y-C,hi],[1,0,0]]:[[X,Y,lo],[X,Y-C,lo],[X,Y-C,hi],[X,Y,hi],[-1,0,0]];quad(...j,style,0,0,1,f,L);}
          if(!ruin||rnd(x,y,a+2*b)>.5){const e=b===1?[X,Y-C-.25,X+C,Y-C+thick]:b===-1?[X,Y-thick,X+C,Y+.25]:a===1?[X+C-thick,Y-C,X+C+.25,Y]:[X-.25,Y-C,X+thick,Y];bar(e[0],e[1],z-.9,e[2],e[3],z+kerb,edge,burn);}}}
      if(k.crowd&&!ruin)for(let m=0;m<9;m++){const a=X+2.7+(m%3)*5.3+rnd(x,y,m+20)*1.6-.8,b=Y-3-(m/3|0)*5-rnd(x,y,m+40)*1.4,beat=rnd(x,y,m+60),coat=[[.75,.16,.14],[.16,.3,.7],[.82,.7,.2],[.2,.5,.26],[.85,.85,.88],[.45,.2,.5],[.85,.45,.15],[.2,.2,.24]][Math.floor(rnd(x,y,m+80)*8)],skin=[[.86,.66,.5],[.55,.37,.26],[.72,.52,.38]][Math.floor(rnd(x,y,m+90)*3)];
        const lump=(w_2,d,z0,z1,c)=>{const q=folk,f=(A,B,C_,D,nn,l)=>{q.p.push(...A,...B,...C_,...A,...C_,...D);for(let j=0;j<6;j++){q.n.push(...nn);q.c.push(c[0]*l,c[1]*l,c[2]*l);q.b.push(beat);}},x0=a-w_2,x1=a+w_2,y0=b-d,y1=b+d;f([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],1);f([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],.9);f([x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[1,0,0],.8);f([x0,y1,z0],[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[-1,0,0],.8);};
        lump(1.25,.8,z,z+3,coat);lump(.72,.72,z+3.1,z+4.6,skin);lump(.78,.6,z+4.2,z+4.9,rnd(x,y,m+70)>.5?[.16,.1,.07]:coat);}
      if(k.wire&&!ruin){const across=k.wire===1;for(const q of [4.3,8.1])across?arc(X,my+2.5,q,C,0):arc(mx,Y,q,0,-C);}
      if(k.post){const w=(a,b,v)=>{const t=x+a<0||y+b<0||x+a>=w_||y+b>=h?null:P.K[(y+b)*w_+x+a];return t&&t.wire===v;};if(w(1,0,1))put('insul_e',mx,my,0);if(w(-1,0,1))put('insul_w',mx,my,0);if(w(0,-1,2))put('insul_n',mx,my,0);if(w(0,1,2))put('insul_s',mx,my,0);}
      if(k.thing&&!(ruin&&rnd(x,y,7)>.45)){let n=k.thing;if(Array.isArray(n))n=n[Math.floor(rnd(x,y,1)*n.length)];if(n){const same=(a,b)=>{const q=x+a<0||y+b<0||x+a>=w||y+b>=h?null:P.K[(y+b)*w+x+a];return q&&q.thing===k.thing;};const a=n==='vault'?(same(1,0)||same(-1,0)?0:Math.PI/2):k.free?Math.floor(rnd(x,y,2)*4)*Math.PI/2:0;put(n,mx+(k.dx||0),my+(k.dy||0),z,a);}}}
    /* a door stands against the nearest wall of its house: one to the north of it if there is one, so that it is seen. A way in through a side wall gets a little porch whose
       door looks south; one through the back an awning over it; and each a mat of light before it, which is seen over any wall */
    const mat=(x,y,wide,deep)=>{const q=glow,b=q.p.length/3;q.p.push(x-wide,y-deep,.35,x+wide,y-deep,.35,x+wide,y+deep,.35,x-wide,y+deep,.35);q.u.push(0,0,1,0,1,1,0,1);q.i.push(b,b+1,b+2,b,b+2,b+3);};
    for(const [dx,dy] of t.doors||[]){let best=null;const tx=dx/C,ty=dy/C;for(let d=0;d<3&&!best;d++)for(const [a,b,side] of best?[]:[[0,-1,'n'],[-1,0,'w'],[1,0,'e'],[0,1,'s']]){if(best)break;const x=Math.floor(tx)+a*d,y=Math.floor(ty)+b*d;if(H(x,y)>9&&H(x-a,y-b)<4)best=b?[side,dx,b<0?-(y+1)*C:-y*C,H(x,y)]:[side,a<0?(x+1)*C:x*C,-dy,H(x,y)];}
      if(!best)for(const [a,b] of [[0,0],[0,1],[1,0],[-1,0]]){const x=Math.floor(tx)+a,y=Math.floor(ty)+b;if(H(x,y)>9&&H(x,y+1)<4){best=['n',a?x*C+C/2:dx,-(y+1)*C,H(x,y)];break;}}
      if(!best)continue;const [side,X,Y]=best,l=burn;block(Math.floor(tx),Math.floor(ty));
      if(side==='n'){put('door',X,Y,0,0);if(!ruin)mat(X,Y-5,8,6);}
      else if(side==='s'){if(!ruin){put('door',X,Y,0,Math.PI);mat(X,Y+6,8,7);}const z=Math.min(best[3]-1,13);for(let k=0;k<4;k++)bar(X-8+k*4,Y-.5,z-1,X-4+k*4,Y+6,z,k&1?'white':'yellow',l);bar(X-8,Y+5.4,z-2.4,X+8,Y+6.2,z-1,'yellow',l);}
      else{const out=side==='w'?1:-1,x0=Math.min(X,X+out*11),x1=x0+11,y0=Y-5,y1=Y+7,z=11.5,face=(a,b,n)=>quad([...a,0],[...b,0],[...b,z],[...a,z],n,'metal',0,.28,.7,1,[.62*l,.62*l,l,l]);
        face([x0,y0],[x1,y0],[0,-1,0]);face([x1,y1],[x0,y1],[0,1,0]);if(out>0)face([x1,y0],[x1,y1],[1,0,0]);else face([x0,y1],[x0,y0],[-1,0,0]);
        quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],[0,0,1],'concrete',0,0,.7,.75,l);bar(x0-.5,y0-.9,z-.4,x1+.5,y1+.4,z+1,'yellow',l);put('door',(x0+x1)/2,y0,0,0,.8);if(!ruin)mat((x0+x1)/2,y0-4,7,5);}}
    const g=new T.Group();for(const G of blocks.values())for(const [name,m] of [['town',pic],['hull',kit[':hull']],['glass',kit[':glass']]]){const q=G[name];if(!q.p.length)continue;const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(q.p,3));b.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));b.setAttribute('uv',new T.Float32BufferAttribute(q.u,2));b.setAttribute('color',new T.Float32BufferAttribute(q.c,3));
      const s=new T.Mesh(b,dark),e=new T.Mesh(b,m);s.renderOrder=1;e.renderOrder=2.5;b.computeBoundingSphere();b.boundingSphere.radius+=12;g.add(s,e);}
    if(glow.i.length){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(glow.p,3));b.setAttribute('uv',new T.Float32BufferAttribute(glow.u,2));b.setIndex(glow.i);const m=new T.Mesh(b,warm);m.renderOrder=2.2;g.add(m);}
    if(folk.p.length){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(folk.p,3));b.setAttribute('normal',new T.Float32BufferAttribute(folk.n,3));b.setAttribute('color',new T.Float32BufferAttribute(folk.c,3));b.setAttribute('beat',new T.Float32BufferAttribute(folk.b,1));const m=new T.Mesh(b,crowdMat);m.renderOrder=2.5;m.frustumCulled=false;m.onBeforeRender=()=>{hop.value=still?0:performance.now()/1000%600;};g.add(m);}
    if(arcs.i.length){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(arcs.p,3));b.setAttribute('arc',new T.Float32BufferAttribute(arcs.q,4));b.setIndex(arcs.i);const m=new T.Mesh(b,spark);m.renderOrder=3.2;m.frustumCulled=false;m.onBeforeRender=()=>{spark.uniforms.time.value=still?3:performance.now()/1000%600;};g.add(m);}
    return g;}
  const B={group:all,see:{cut:{value:cut},south},ready:false,get visible(){return shown;},set visible(v){shown=!!v;all.visible=shown&&B.ready;},
    show(list,x0,y0){if(!B.ready)return;turn++;const seen=new Set();for(const t of list){seen.add(t.key);let sum=t.ruin?7:3;for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++)sum=(sum*31+t.tileAt(x,y))|0;let q=towns.get(t.key);if(!q||q.sum!==sum){if(q)drop(q);q={sum,g:build(t)};all.add(q.g);towns.set(t.key,q);}q.turn=turn;q.g.visible=true;q.at=[t.x*C-x0+rx-F.w/2,F.h/2-ry-(t.y*C-y0)];q.g.position.set(q.at[0]+shift[0],q.at[1]+shift[1],0);}
      for(const [k,q] of towns)if(!seen.has(k)){q.g.visible=false;if(towns.size>3&&q.turn<turn-50){drop(q);towns.delete(k);}}},
    glide(a,b){shift=[a,b];for(const q of towns.values())if(q.g.visible)q.g.position.set(q.at[0]+a,q.at[1]+b,0);},
    lean(v){dark.uniforms.fall.value.set(.42,v?-.32:-.14);},
    cut(x,y,r){if(!r){cut.z=0;return;}const s=V.renderer.getDrawingBufferSize(new T.Vector2()),p=F.field.localToWorld(new T.Vector3(x-F.w/2,F.h/2-y,5)).project(V.camera),e=F.field.localToWorld(new T.Vector3(x-F.w/2+r,F.h/2-y,5)).project(V.camera);south.value=F.h/2-y-2;cut.set((p.x+1)/2*s.x,(p.y+1)/2*s.y,Math.abs(e.x-p.x)/2*s.x,(p.z+1)/2-.0002);},
    dispose(){for(const q of towns.values())drop(q);towns.clear();F.field.remove(all);for(const m of mats)m.dispose();dark.dispose();spark.dispose();warm.dispose();flat.dispose();}};
  function drop(q){all.remove(q.g);q.g.traverse(x=>{if(x.isMesh)x.geometry.dispose();});}
  all.visible=false;return B;}
/* let a material be seen through where a field's towns are (B.cut); near: dots further north than the place that count as before it too */
function clear(m,see,near){m.onBeforeCompile=s=>{s.uniforms.cut=see.cut;s.uniforms.south=see.south;s.vertexShader='varying float fieldY;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n {vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q=instanceMatrix*vec4(0.,0.,0.,1.);\n#endif\n fieldY=(modelMatrix*q).y;}');s.fragmentShader='uniform vec4 cut;uniform float south;varying float fieldY;\n'+s.fragmentShader.replace('void main() {','void main() {\n if(cut.z>0.&&fieldY<south+'+(near||0).toFixed(1)+'&&gl_FragCoord.z<cut.w+.0004){float d=length((gl_FragCoord.xy-cut.xy)*vec2(1.,.8))/(cut.z*.72);vec2 q=mod(floor(gl_FragCoord.xy*.5),2.);if(d<1.&&(d<.7||q.x==q.y))discard;}');};return m;}
const api={create,plan,ATLAS,tall,clear};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabTown3D=api;
})(typeof window!=='undefined'?window:globalThis);
