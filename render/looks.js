/* Rabblings Engine: modern looks for any game. Our own code, on Three.js.
   Real lights with shadows, surface depth, soft corners, glow, haze round lamps, mist and colour grading. It works on the
   finished picture (its colours and how far away each dot is), so it needs nothing from a game's own walls, sprites or
   shaders: one line attaches it, and every game gets the same features. Switched off, the game draws exactly as before.

     const L = RabLooks.attach(V, {unit: 1})      V: a RabView3D, or any {renderer, scene, camera}; unit: world units in a metre
     L.set({on, ...})                             any of the settings in RabLooks.DEFAULTS; also a preset: L.preset('cave')
     const a = L.light({x, y, z, colour, range, power, flicker, shadow, follow})   a lamp: range in metres; flicker 0..1;
                                                  shadow: false for none; follow: an object whose position it takes
     a.x = ..., a.power = 0, a.remove()
     L.sun({dir:[x,y,z], colour, power}) or L.sun(null)   daylight with shadows
     L.touch()                                    walls have moved: draw the shadows again now (otherwise within a second)
     L.quality('auto'|'high'|'medium'|'low')      auto steps down by itself on a slow machine; L.level says where it is
     L.over(scene)                                a scene drawn over the lit picture, such as sparks (render/particles.js)
     L.shade(fn) or L.shade(null)                 the game keeps its own darkness: fn(draw) sets the game's own lighting, calls
                                                  draw() and puts things back. That picture is then the base light (ambient is not
                                                  used) and only lamps and daylight add to it
     L.stats -> {lights, shadows, level, ms}      L.detach()
   Objects with userData.noShadow, sprites and see-through things cast no wall shadows; sprites get short contact shadows. */
(function(root){
'use strict';
const DEFAULTS={on:true,ambient:.42,ambientColour:'#8fa0c8',depth:.55,corners:.8,glow:.55,haze:.5,mist:0,mistColour:'#6a7488',mistHeight:0,contact:true,torch:1.25,torchColour:'#ffd3a0',torchRange:10,
  saturation:1.06,contrast:1.05,tint:'#ffffff',vignette:.25,sky:1,exposure:1,smooth:true};
const PRESETS={dungeon:{},cave:{ambient:.24,ambientColour:'#6f86b8',mist:.05,mistColour:'#2c3a52',haze:.7,torchRange:8},town:{ambient:.8,ambientColour:'#c4cee6',torch:.35,haze:.25,glow:.35,vignette:.12},
  night:{ambient:.3,ambientColour:'#6f8ad8',torch:.8,mist:.02,mistColour:'#26345a',sky:.45,tint:'#e8eeff'},lava:{ambient:.38,ambientColour:'#c0704a',glow:.95,haze:.8,mist:.03,mistColour:'#6a2a14',tint:'#fff2e6'},
  frost:{ambient:.5,ambientColour:'#9fc4ea',mist:.05,mistColour:'#9db8d0',tint:'#eaf4ff',saturation:.95},soft:{ambient:.72,depth:.35,corners:.5,torch:.6,glow:.3,haze:.25,vignette:.1}};
const LEVELS={high:{scale:1,max:12,cubes:4,cube:384,ao:12,contact:10,sun:2048,bloom:true},medium:{scale:1,max:8,cubes:2,cube:256,ao:8,contact:0,sun:1024,bloom:true},low:{scale:.7,max:5,cubes:0,cube:128,ao:0,contact:0,sun:0,bloom:false}};
const MAXL=12,QUAD='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const PACK='vec4 pack(float d){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*clamp(d,0.,.999999));return e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}',UNPACK='float unpack(vec4 e){return dot(e,vec4(1.,1./255.,1./65025.,1./16581375.));}';
const POS='uniform sampler2D tC;uniform highp sampler2D tD;uniform mat4 iP;uniform vec2 px;varying vec2 v;vec3 vp(vec2 u){float d=texture2D(tD,u).x;vec4 p=iP*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}'+
 'vec3 nrm(vec2 u,vec3 p){vec3 r=vp(u+vec2(px.x,0.))-p,l=p-vp(u-vec2(px.x,0.)),t=vp(u+vec2(0.,px.y))-p,b=p-vp(u-vec2(0.,px.y));vec3 h=abs(r.z)<abs(l.z)?r:l,w=abs(t.z)<abs(b.z)?t:b;vec3 n=cross(h,w);float q=dot(n,n);return q>0.?n/sqrt(q):vec3(0.,0.,1.);}';
const AO=POS+'uniform float rad;uniform mat4 P;uniform float sd;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){float z=texture2D(tD,v).x;if(z>=1.){gl_FragColor=vec4(1.);return;}vec3 p=vp(v),n=nrm(v,p);float a=h(gl_FragCoord.xy+sd)*6.283,o=0.;float R=min(.25,rad*P[1][1]*.5/-p.z);'+
 'for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N);float t=a+float(i)*2.399;vec2 u=v+vec2(cos(t)*P[0][0]/P[1][1],sin(t))*R*f;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;vec3 d=vp(u)-p;float l=length(d);o+=max(0.,dot(n,d/max(l,1e-4))-.12)*smoothstep(rad*1.6,rad*.3,l);}'+
 'gl_FragColor=vec4(vec3(1.-min(1.,o*2.4/float(N))),1.);}';
const LIT=POS+UNPACK+`
uniform sampler2D tA;uniform sampler2D tG;uniform float own1;uniform mat4 cW;uniform vec4 Lp[${MAXL}];uniform vec4 Lc[${MAXL}];uniform float Ls[${MAXL}];uniform int nL;uniform samplerCube c0;uniform samplerCube c1;uniform samplerCube c2;uniform samplerCube c3;
uniform vec3 amb,mistC,sunD,sunC,skyC;uniform float bump,aoK,haze,mist,mistH,unit,exposure,sky,sunOn,far;uniform sampler2D tS;uniform mat4 sM;uniform vec2 sP;uniform mat4 P;
float luma(vec3 c){return dot(c,vec3(.3,.59,.11));}
float hAt(vec2 u){return luma(texture2D(tC,u).rgb);}
float cube(int k,vec3 d,float dist){vec4 e=k==0?textureCube(c0,d):k==1?textureCube(c1,d):k==2?textureCube(c2,d):textureCube(c3,d);return unpack(e)>dist?1.:0.;}
float shade(int k,vec3 d,float range,float ndl){float l=length(d),s=l/range-.004-.006*(1.-ndl);vec3 a=normalize(abs(d.y)<.9*l?cross(d,vec3(0.,1.,0.)):cross(d,vec3(1.,0.,0.))),b=normalize(cross(d,a));float r=.012*l;return .25*(cube(k,d+(a+b*.4)*r,s)+cube(k,d-(a+b*.4)*r,s)+cube(k,d+(b-a*.4)*r,s)+cube(k,d-(b-a*.4)*r,s));}
#ifdef SUN
float sunS(vec3 w,float ndl){vec4 q=sM*vec4(w,1.);vec3 u=q.xyz/q.w*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.||u.z>1.)return 1.;float s=0.,b=sP.y*(1.+2.*(1.-ndl));for(int i=0;i<4;i++){vec2 o=vec2(i<2?-.7:.7,(i==0||i==2)?-.7:.7)*sP.x;s+=unpack(texture2D(tS,u.xy+o))>u.z-b?.25:0.;}return s;}
#endif
void main(){vec4 src=texture2D(tC,v);float z=texture2D(tD,v).x;vec3 base=pow(src.rgb,vec3(2.2));vec3 p=vp(v);float t=length(p);vec3 r=p/max(t,1e-4);vec3 col;
 if(z>=.99999){col=base*sky*skyC;t=far;p=r*far;}else{
  vec3 n=nrm(v,p);if(dot(n,p)>0.)n=-n;vec3 flatN=n;
  if(bump>0.){vec3 dx=vp(v+vec2(px.x,0.))-p,dy=vp(v+vec2(0.,px.y))-p;if(abs(dx.z)+abs(dy.z)<.25*unit){float hx=0.,hy=0.;for(int k=1;k<4;k++){float f=float(k*k);hx+=(hAt(v+vec2(px.x*f,0.))-hAt(v-vec2(px.x*f,0.)))/f;hy+=(hAt(v+vec2(0.,px.y*f))-hAt(v-vec2(0.,px.y*f)))/f;}
    vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(hx*r1+hy*r2)*.17;float K=bump*.09*unit*smoothstep(14.*unit,3.*unit,t);vec3 m=abs(det)*n-K*g;float q=dot(m,m);if(abs(det)>1e-12&&q>1e-20){n=m/sqrt(q);if(dot(n,p)>0.)n=normalize(n-1.02*r*dot(n,r));}}}
  float ao=mix(1.,texture2D(tA,v).r,aoK);vec3 w=(cW*vec4(p,1.)).xyz;
  vec3 li=own1>.5?vec3(0.):amb*ao*(.86+.14*dot(n,vec3(0.,1.,0.)));vec3 hi=vec3(0.);
  #ifdef SUN
  if(sunOn>0.){float nd=dot(n,sunD),fd=dot(flatN,sunD);if(nd>0.&&fd>-.05)li+=sunC*nd*sunS(w,max(0.,fd));}
  #endif
  for(int i=0;i<${MAXL};i++){if(i>=nL)break;vec3 d=Lp[i].xyz-p;float l=length(d),R=Lp[i].w;if(l>=R)continue;vec3 u=d/max(l,1e-4);float nd=dot(n,u),fd=dot(flatN,u);if(nd<=0.)continue;
   float f=1.-l/R;f=f*f*(1.+1.6/(1.+l*l/(unit*unit)));float s=1.;if(Ls[i]>=0.)s=shade(int(Ls[i]+.5),-(cW*vec4(d,0.)).xyz,R,max(0.,fd));
   #if CONTACT>0
   if(s>0.&&i<4){vec3 st=u*min(l*.9,1.1*unit)/float(CONTACT);vec3 q=p+flatN*.02*unit;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);q+=st*j;for(int k=0;k<CONTACT;k++){q+=st;vec4 c=P*vec4(q,1.);vec2 y=c.xy/c.w*.5+.5;if(y.x<0.||y.y<0.||y.x>1.||y.y>1.)break;float g=vp(y).z-q.z;if(g>.03*unit&&g<.5*unit){s*=.35;break;}}}
   #endif
   li+=Lc[i].rgb*nd*f*s*mix(1.,ao,.5);vec3 H=normalize(u-r);hi+=Lc[i].rgb*pow(max(0.,dot(n,H)),24.)*f*s*.10*Lc[i].a;}
  float m=max(base.r,max(base.g,base.b)),sat=m>0.?(m-min(base.r,min(base.g,base.b)))/m:0.;float own=smoothstep(.55,.95,m)*smoothstep(.45,.9,sat);
  if(own1>.5)col=pow(texture2D(tG,v).rgb,vec3(2.2))*mix(1.,ao,.6)*clamp(1.+1.2*(dot(n,-r)-dot(flatN,-r)),.6,1.4)+base*li+hi*(.3+base);else
  col=base*mix(li,max(li,vec3(1.25)),own)+hi*(.3+base);
 }
 if(haze>0.)for(int i=0;i<${MAXL};i++){if(i>=nL)break;vec3 q=-Lp[i].xyz;float b=dot(r,q),c=dot(q,q),s=1./sqrt(max(c-b*b,.02*unit*unit)),a=s*(atan((t+b)*s)-atan(b*s));
  /* a game with its own darkness: no glow through rock. Looked at where the line of sight passes nearest the lamp, and either side of it */
  if(own1>.5){float R=Lp[i].w,g=0.;for(int k=0;k<3;k++){vec3 e=r*clamp(-b+(float(k)-1.)*.3*R,0.,t*.98)+q;float l=length(e)/R;float u=smoothstep(1.,.35,l);if(u>0.&&Ls[i]>=0.)u*=cube(int(Ls[i]+.5),(cW*vec4(e,0.)).xyz,l-.01);g+=u;}a*=g/3.;}
  col+=Lc[i].rgb*a*unit*haze*.018*smoothstep(0.,1.,Lc[i].a+.5);}
 if(mist>0.){float up=(cW*vec4(r,0.)).y,y0=cW[3].y-mistH;float k=mist/unit,hh=1.8*unit;float amt=abs(up)>1e-3?k*exp(-max(y0,-hh)/hh)*(1.-exp(-clamp(t*up/hh,-40.,40.)))*hh/up:k*t*exp(-max(y0,-hh)/hh);col=mix(mistC*(amb*.8+.1),col,exp(-clamp(amt,0.,6.)));}
 col=clamp(col*exposure,0.,40.);if(!(col.r+col.g+col.b>=0.))col=vec3(0.);gl_FragColor=vec4(col,1.);}`;
const BRIGHT='uniform sampler2D tC;uniform vec2 px;varying vec2 v;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px;vec3 q=min(texture2D(tC,v+o).rgb,vec3(6.));float m=max(q.r,max(q.g,q.b));c+=q*smoothstep(.55,1.3,m);}gl_FragColor=vec4(c*.25,1.);}';
const BLUR='uniform sampler2D tC;uniform vec2 px;varying vec2 v;void main(){vec3 c=texture2D(tC,v).rgb*.227;c+=(texture2D(tC,v+px*1.385).rgb+texture2D(tC,v-px*1.385).rgb)*.316;c+=(texture2D(tC,v+px*3.231).rgb+texture2D(tC,v-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}';
const SOFT='uniform sampler2D tC;uniform vec2 px;varying vec2 v;void main(){float c=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++)c+=texture2D(tC,v+(vec2(float(x),float(y))-1.5)*px).r;gl_FragColor=vec4(vec3(c/16.),1.);}';
const END='uniform sampler2D tC;uniform sampler2D tB;uniform sampler2D tB2;uniform vec2 px;uniform float glow,sat,con,vig,aa;uniform vec3 tint;varying vec2 v;vec3 en(vec3 c){c=c/(1.+max(vec3(0.),c-.8)*.55);return pow(clamp(c,0.,1.),vec3(1./2.2));}float L(vec3 c){return dot(c,vec3(.3,.59,.11));}'+
 'void main(){vec3 c=texture2D(tC,v).rgb;if(aa>0.){vec3 a=en(texture2D(tC,v+vec2(-px.x,-px.y)*.5).rgb),b=en(texture2D(tC,v+vec2(px.x,-px.y)*.5).rgb),d=en(texture2D(tC,v+vec2(-px.x,px.y)*.5).rgb),e=en(texture2D(tC,v+vec2(px.x,px.y)*.5).rgb);float la=L(a),lb=L(b),ld=L(d),le=L(e),lo=min(min(la,lb),min(ld,le)),hi=max(max(la,lb),max(ld,le));vec2 g=vec2(-((la+lb)-(ld+le)),(la+ld)-(lb+le));if(hi-lo>.12){float m=1./(min(abs(g.x),abs(g.y))+.03);g=clamp(g*m,-4.,4.)*px;c=.5*(texture2D(tC,v+g*-.1667).rgb+texture2D(tC,v+g*.1667).rgb);}}'+
 'c+=(texture2D(tB,v).rgb*.6+texture2D(tB2,v).rgb*.7)*glow;c=en(c)*tint;c=mix(vec3(L(c)),c,sat);c=(c-.5)*con+.5;vec2 q=v-.5;c*=1.-vig*smoothstep(.15,.75,dot(q,q)*1.6);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(c,1.);}';

function attach(V,o){o=o||{};const T=V.THREE||root.THREE,R=V.renderer,unit=o.unit||1,S=Object.assign({},DEFAULTS,o.set||{}),raw=R.render,draw=(s,c)=>raw.call(R,s,c),gl=R.getContext();
  const depthOk=R.capabilities.isWebGL2||R.extensions.has('WEBGL_depth_texture');if(!depthOk)return null;
  const hdr=R.capabilities.isWebGL2&&R.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
  const lights=[],cubes=[],overs=[],Q={scene:new T.Scene(),cam:new T.OrthographicCamera(-1,1,1,-1,0,1)},plane=new T.Mesh(new T.PlaneGeometry(2,2),null);plane.frustumCulled=false;Q.scene.add(plane);
  let want=o.quality||'auto',level=want==='auto'?'high':want,rt={},size=[0,0],busy=false,time=0,last=0,frames=0,slow=0,ms=16,sig='',sun=null,sunRT=null,sunCam=null,sunMat=new T.Matrix4(),sunDirty=true,turn=0,shadeFn=null;const v2=new T.Vector2(),v4=new T.Vector4(),tmp=new T.Vector3(),tmp2=new T.Vector3(),view=new T.Matrix4();
  const mat=(f,u,d)=>new T.ShaderMaterial({vertexShader:QUAD,fragmentShader:f,uniforms:u,defines:d||{},depthTest:false,depthWrite:false,toneMapped:false}),U=v=>({value:v});
  const empty=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat);empty.needsUpdate=true;const black=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);black.needsUpdate=true;
  const dark=new T.CubeTexture(Array.from({length:6},()=>{const c=document.createElement('canvas');c.width=c.height=1;return c;}));dark.needsUpdate=true;
  let M=null;
  function materials(){const q=LEVELS[level];if(M)for(const k in M)M[k].dispose();
    const common=()=>({tC:U(null),tD:U(null),iP:U(new T.Matrix4()),px:U(new T.Vector2())});
    M={ao:mat(AO,{...common(),rad:U(.7*unit),P:U(new T.Matrix4()),sd:U(0)},{N:Math.max(1,q.ao)}),soft:mat(SOFT,{tC:U(null),px:U(new T.Vector2())}),
      lit:mat(LIT,{...common(),tA:U(null),tG:U(black),own1:U(0),cW:U(new T.Matrix4()),P:U(new T.Matrix4()),Lp:U(Array.from({length:MAXL},()=>new T.Vector4())),Lc:U(Array.from({length:MAXL},()=>new T.Vector4())),Ls:U(Array(MAXL).fill(-1)),nL:U(0),c0:U(dark),c1:U(dark),c2:U(dark),c3:U(dark),
        amb:U(new T.Vector3()),mistC:U(new T.Vector3()),sunD:U(new T.Vector3(0,1,0)),sunC:U(new T.Vector3()),skyC:U(new T.Vector3(1,1,1)),bump:U(0),aoK:U(0),haze:U(0),mist:U(0),mistH:U(0),unit:U(unit),exposure:U(1),sky:U(1),sunOn:U(0),far:U(1),tS:U(empty),sM:U(sunMat),sP:U(new T.Vector2())},Object.assign({CONTACT:S.contact?q.contact:0},q.sun?{SUN:1}:{})),
      bright:mat(BRIGHT,{tC:U(null),px:U(new T.Vector2())}),blur:mat(BLUR,{tC:U(null),px:U(new T.Vector2())}),
      end:mat(END,{tC:U(null),tB:U(black),tB2:U(black),px:U(new T.Vector2()),glow:U(0),sat:U(1),con:U(1),vig:U(0),aa:U(0),tint:U(new T.Vector3(1,1,1))})};}
  // how far each point is from a lamp, for its shadows (cube) or along the sunlight
  const FAR=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{at:U(new T.Vector3()),range:U(1)},vertexShader:'#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 w;void main(){\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nq=modelMatrix*q;w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',fragmentShader:PACK+'uniform vec3 at;uniform float range;varying vec3 w;void main(){gl_FragColor=pack(length(w-at)/range);}'});
  const FLAT=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:FAR.vertexShader,fragmentShader:PACK+'varying vec3 w;void main(){gl_FragColor=pack(gl_FragCoord.z);}'});
  FAR.skinning=FLAT.skinning=true;   /* posed models cast the shadow of their pose */
  const lin=c=>{const k=new T.Color(c);return [Math.pow(k.r,2.2),Math.pow(k.g,2.2),Math.pow(k.b,2.2)];};
  const target=(w,h,type,filter,depth)=>{const t=new T.WebGLRenderTarget(w,h,{type:type||T.UnsignedByteType,minFilter:filter||T.LinearFilter,magFilter:filter||T.LinearFilter,format:T.RGBAFormat,depthBuffer:!!depth,stencilBuffer:false});t.texture.generateMipmaps=false;return t;};
  function build(w,h){for(const k in rt)rt[k].dispose();const q=LEVELS[level],s=q.scale,W=Math.max(1,Math.round(w*s)),H=Math.max(1,Math.round(h*s)),hw=Math.max(1,W>>1),hh=Math.max(1,H>>1);
    rt={in:target(W,H,T.UnsignedByteType,T.NearestFilter,true),lit:target(W,H,hdr)};rt.in.depthTexture=new T.DepthTexture(W,H);rt.in.depthTexture.type=R.capabilities.isWebGL2?T.UnsignedIntType:T.UnsignedShortType;rt.in.texture.encoding=R.outputEncoding;if(shadeFn){rt.own=target(W,H,T.UnsignedByteType,T.NearestFilter,true);rt.own.texture.encoding=R.outputEncoding;}
    if(q.ao){rt.ao=target(hw,hh);rt.ao2=target(hw,hh);}if(q.bloom){rt.b1=target(hw>>1||1,hh>>1||1,hdr);rt.b2=target(hw>>1||1,hh>>1||1,hdr);rt.b3=target(hw>>3||1,hh>>3||1,hdr);rt.b4=target(hw>>3||1,hh>>3||1,hdr);}size=[w,h];}
  const pass=(m,to,set)=>{for(const k in set)if(m.uniforms[k])m.uniforms[k].value=set[k];plane.material=m;R.setRenderTarget(to);draw(Q.scene,Q.cam);};
  // ---------- shadows ----------
  function castersOnly(f){const off=[];V.scene.traverseVisible(x=>{const u=x.userData;if(x.isSprite||x.isPoints||x.isLine||u.noShadow||u.bill||(x.isMesh&&((x.material&&x.material.transparent&&!u.shadow)||x.material&&x.material.visible===false)))off.push(x);});for(const x of off)x.visible=false;const bg=V.scene.background,fog=V.scene.fog,cc=R.getClearColor(new T.Color()),ca=R.getClearAlpha();V.scene.background=null;V.scene.fog=null;R.setClearColor(0xffffff,1);try{f();}finally{V.scene.overrideMaterial=null;V.scene.background=bg;V.scene.fog=fog;R.setClearColor(cc,ca);for(const x of off)x.visible=true;}}
  function cubeOf(k){if(cubes[k]&&cubes[k].size===LEVELS[level].cube)return cubes[k];if(cubes[k])cubes[k].rt.dispose();const n=LEVELS[level].cube,t=new T.WebGLCubeRenderTarget(n,{format:T.RGBAFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});return cubes[k]={rt:t,size:n,cam:new T.CubeCamera(.03*unit,100*unit,t),of:null,at:new T.Vector3(1e9,0,0),dirty:true};}
  function drawCube(c,l){const R0=l.range*unit;castersOnly(()=>{V.scene.overrideMaterial=FAR;FAR.uniforms.at.value.set(l.X,l.Y,l.Z);FAR.uniforms.range.value=R0;c.cam.position.set(l.X,l.Y,l.Z);for(const k of c.cam.children){if(k.far!==R0){k.far=R0;k.updateProjectionMatrix();}}const auto=V.scene.autoUpdate;R.render=raw;c.cam.update(R,V.scene);R.render=wrapped;V.scene.autoUpdate=auto;});c.of=l;c.at.set(l.X,l.Y,l.Z);c.range=R0;c.dirty=false;}
  function drawSun(cam){const n=LEVELS[level].sun;if(!sunRT||sunRT.width!==n){if(sunRT)sunRT.dispose();sunRT=target(n,n,T.UnsignedByteType,T.NearestFilter,true);sunCam=new T.OrthographicCamera(-1,1,1,-1,.1,1);}
    const D=(sun.reach||28)*unit,step=D/8,d=tmp.set(...sun.dir).normalize();cam.getWorldDirection(tmp2);const x=Math.round((cam.matrixWorld.elements[12]+tmp2.x*D*.5)/step)*step,y=cam.matrixWorld.elements[13],z=Math.round((cam.matrixWorld.elements[14]+tmp2.z*D*.5)/step)*step,key=[x,Math.round(y/step),z,sun.dir].join();if(key===drawSun.key&&!sunDirty)return;drawSun.key=key;sunDirty=false;
    Object.assign(sunCam,{left:-D,right:D,top:D,bottom:-D,near:.1*unit,far:D*6});sunCam.position.set(x+d.x*D*3,y+d.y*D*3,z+d.z*D*3);sunCam.lookAt(x,y,z);sunCam.updateProjectionMatrix();sunCam.updateMatrixWorld();castersOnly(()=>{V.scene.overrideMaterial=FLAT;R.setRenderTarget(sunRT);R.clear();draw(V.scene,sunCam);});sunMat.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse);}
  // walls built, taken away or swapped show in this short sum, so shadows follow without a game having to say so
  function signature(){let n=0,a=0;V.scene.traverseVisible(x=>{if(x.isMesh&&!x.userData.noShadow&&!x.userData.bill){n++;a=(a*31+x.geometry.id+Math.round(x.position.x*8)*7+Math.round(x.position.y*8)*13+Math.round(x.position.z*8)*17)|0;}});return n+':'+a;}
  // ---------- one picture ----------
  function wrapped(scene,cam){if(busy||!S.on||scene!==V.scene||cam!==V.camera)return raw.apply(R,arguments);busy=true;
    const out=R.getRenderTarget(),auto=R.autoClear,scT=R.getScissorTest(),tone=R.toneMapping;R.getViewport(v4);const vpt=v4.clone(),sc=R.getScissor(new T.Vector4()),pr=R.getPixelRatio(),w=Math.max(1,Math.round(out?out.width:vpt.z*pr)),h=Math.max(1,Math.round(out?out.height:vpt.w*pr));
    const now=performance.now(),dt=last?Math.min(.1,(now-last)/1000):0;last=now;time+=dt;frames++;ms+=(dt*1000-ms)*.05;/* a slow machine: count the seconds, not the pictures, so the slowest is helped soonest; one long pause (a map loading) is not slowness */if(want==='auto'&&dt>0&&frames>12){slow=ms>27?slow+Math.max(1,dt*60):Math.max(0,slow-1);if(slow>110&&level!=='low'){level=level==='high'?'medium':'low';slow=0;ms=16;size=[0,0];materials();for(const c of cubes)if(c)c.dirty=true;sunDirty=true;}}
    try{if(!M)materials();if(size[0]!==w||size[1]!==h||rt.in.texture.encoding!==R.outputEncoding)build(w,h);const q=LEVELS[level];R.setScissorTest(false);R.toneMapping=T.NoToneMapping;R.autoClear=true;cam.updateMatrixWorld();
      if(frames%20===1){const g=signature();if(g!==sig){sig=g;for(const c of cubes)if(c)c.dirty=true;sunDirty=true;}}
      // lamps: the ones that matter most from here
      view.copy(cam.matrixWorld).invert();const cx=cam.matrixWorld.elements,list=[];
      const all=S.torch>0?[...lights,Object.assign(torch,{power:S.torch,colour:S.torchColour,range:S.torchRange})]:lights;
      for(const l of all){if(!(l.power>0))continue;if(l===torch){tmp.set(.32*unit,-.12*unit,.05*unit).applyMatrix4(cam.matrixWorld);l.X=tmp.x;l.Y=tmp.y;l.Z=tmp.z;}else if(l.follow){l.follow.getWorldPosition(tmp);l.X=tmp.x+(l.x||0);l.Y=tmp.y+(l.y||0);l.Z=tmp.z+(l.z||0);}else{l.X=l.x;l.Y=l.y;l.Z=l.z;}
        const d=Math.hypot(l.X-cx[12],l.Y-cx[13],l.Z-cx[14])/unit;if(d>l.range+45)continue;tmp.set(l.X,l.Y,l.Z).applyMatrix4(view);if(tmp.z>l.range*unit)continue;list.push([l===torch?-1:d-l.range*.6-l.power,l]);}
      list.sort((a,b)=>a[0]-b[0]);if(list.length>q.max)list.length=q.max;const u=M.lit.uniforms;let shadows=0;const cast=list.filter(([,l])=>l!==torch&&l.shadow!==false).slice(0,q.cubes);
      for(const [,l] of cast)if(!cubes.some(c=>c&&c.of===l)){let k=0;while(k<q.cubes&&cubes[k]&&cast.some(([,m])=>m===cubes[k].of))k++;const c=cubeOf(k);c.of=l;c.dirty=true;}
      turn++;let drawn=0;for(const c of cubes){if(!c||!cast.some(([,l])=>l===c.of))continue;const l=c.of,moved=c.at.distanceTo(tmp.set(l.X,l.Y,l.Z))>.04*unit||c.range!==l.range*unit;if(c.size!==q.cube){const i=cubes.indexOf(c);cubes[i]=null;const n=cubeOf(i);n.of=l;drawCube(n,l);continue;}if(c.dirty||moved||(turn%14===0&&drawn<1&&cubes.indexOf(c)===(turn/14|0)%Math.max(1,cast.length))){drawCube(c,l);drawn++;}}
      list.forEach(([,l],i)=>{const f=l.flicker?1-l.flicker*(.5+.28*Math.sin(time*11+l.seed)+.22*Math.sin(time*23.7+l.seed*2.3)):1;tmp.set(l.X,l.Y,l.Z).applyMatrix4(view);u.Lp.value[i].set(tmp.x,tmp.y,tmp.z,l.range*unit);const c=lin(l.colour),k=l.power*f*1.5;u.Lc.value[i].set(c[0]*k,c[1]*k,c[2]*k,l===torch?-.5:1);const n=cubes.findIndex(c=>c&&c.of===l);const has=n>=0&&n<q.cubes&&cast.some(([,m])=>m===l);u.Ls.value[i]=has?n:-1;if(has){u['c'+n].value=cubes[n].rt.texture;shadows++;}});u.nL.value=list.length;
      if(sun&&q.sun)drawSun(cam);
      // the game's own picture, untouched, then the light on it
      if(shadeFn&&rt.own){R.setRenderTarget(rt.own);R.clear();shadeFn(()=>draw(scene,cam));}R.setRenderTarget(rt.in);R.clear();draw(scene,cam);const iP=cam.projectionMatrixInverse,D=rt.in.depthTexture,W=rt.in.width,H=rt.in.height;
      if(q.ao&&S.corners>0){pass(M.ao,rt.ao,{tC:rt.in.texture,tD:D,iP,px:v2.set(1/W,1/H).clone(),P:cam.projectionMatrix,sd:0});pass(M.soft,rt.ao2,{tC:rt.ao.texture,px:new T.Vector2(1/rt.ao.width,1/rt.ao.height)});}
      const a=lin(S.ambientColour);u.amb.value.set(a[0],a[1],a[2]).multiplyScalar(S.ambient*2.2/Math.max(.05,(a[0]+a[1]+a[2])/3)*.33);const mc=lin(S.mistColour);u.mistC.value.set(...mc);
      if(sun){tmp.set(...sun.dir).normalize().transformDirection(view);u.sunD.value.copy(tmp);const c=lin(sun.colour||'#fff2d8'),k=(sun.power==null?1:sun.power)*1.5;u.sunC.value.set(c[0]*k,c[1]*k,c[2]*k);u.tS.value=q.sun?sunRT.texture:empty;if(q.sun)u.sP.value.set(1/sunRT.width,.0012);}
      const sk=lin(S.skyColour||'#ffffff');u.skyC.value.set(...sk);
      pass(M.lit,rt.lit,{tC:rt.in.texture,tD:D,iP,px:new T.Vector2(1/W,1/H),tA:q.ao&&S.corners>0?rt.ao2.texture:empty,tG:shadeFn&&rt.own?rt.own.texture:black,own1:shadeFn&&rt.own?1:0,cW:cam.matrixWorld,P:cam.projectionMatrix,bump:level==='low'?0:S.depth,aoK:q.ao?S.corners:0,haze:S.haze,mist:S.mist,mistH:S.mistHeight,exposure:S.exposure,sky:S.sky,sunOn:sun&&q.sun?1:0,far:cam.far});
      if(overs.length){R.autoClear=false;R.setRenderTarget(rt.lit);for(const s of overs){if(s.userData.depth)s.userData.depth(D,W,H,cam);draw(s,cam);}R.autoClear=true;}
      const glow=q.bloom&&S.glow>0;if(glow){pass(M.bright,rt.b1,{tC:rt.lit.texture,px:new T.Vector2(1/W,1/H)});const bl=(a,b)=>{pass(M.blur,b,{tC:a.texture,px:new T.Vector2(1/a.width,0)});pass(M.blur,a,{tC:b.texture,px:new T.Vector2(0,1/a.height)});};bl(rt.b1,rt.b2);pass(M.blur,rt.b3,{tC:rt.b1.texture,px:new T.Vector2(1/rt.b1.width,0)});bl(rt.b3,rt.b4);bl(rt.b3,rt.b4);}
      R.setRenderTarget(out);R.setViewport(vpt);R.setScissor(sc);R.setScissorTest(scT);R.autoClear=auto;const tn=new T.Color(S.tint);
      for(const [k,x] of Object.entries({tC:rt.lit.texture,tB:glow?rt.b1.texture:black,tB2:glow?rt.b3.texture:black,px:new T.Vector2(1/W,1/H),glow:glow?S.glow:0,sat:S.saturation,con:S.contrast,vig:S.vignette,aa:S.smooth?1:0,tint:new T.Vector3(tn.r,tn.g,tn.b)}))M.end.uniforms[k].value=x;plane.material=M.end;draw(Q.scene,Q.cam);
      api.stats={lights:list.length,shadows,level,ms:Math.round(ms*10)/10};
    }finally{R.setRenderTarget(out);R.setViewport(vpt);R.setScissor(sc);R.setScissorTest(scT);R.autoClear=auto;R.toneMapping=tone;busy=false;}}
  const torch={seed:3.1,flicker:.12,shadow:false};
  const api={get settings(){return {...S};},stats:{lights:0,shadows:0,level,ms:0},get level(){return level;},
    set(n){const c=S.contact;for(const k in n)if(k in DEFAULTS||k==='skyColour')S[k]=n[k];if(M&&c!==S.contact)materials();return api;},preset(n){return api.set({...DEFAULTS,on:S.on,...(typeof n==='object'?{...(PRESETS[n.base]||{}),...n}:PRESETS[n]||{})});},
    light(l){const a=Object.assign({x:0,y:0,z:0,colour:'#ffb066',range:7,power:1,flicker:0,seed:Math.random()*60},l);a.remove=()=>{const i=lights.indexOf(a);if(i>=0)lights.splice(i,1);for(const c of cubes)if(c&&c.of===a)c.of=null;};lights.push(a);return a;},
    /* the lamps of a place as a list [{key, x, y, z, ...}]: new ones are lit, missing ones go out, moved ones follow */
    lamps(list){const by=new Map(lights.filter(l=>l.key!=null).map(l=>[l.key,l]));for(const q of list){const l=by.get(q.key);if(l){by.delete(q.key);Object.assign(l,q);}else api.light(q);}for(const l of by.values())l.remove();return api;},
    /* a scene drawn over the lit picture, before the glow (particles): its userData.depth(texture, w, h, camera) is told what is in front */
    over(s,on){const i=overs.indexOf(s);if(on===false){if(i>=0)overs.splice(i,1);}else if(i<0)overs.push(s);return api;},get on(){return S.on;},
    shade(f){shadeFn=f||null;size=[0,0];return api;},
    clear(){for(const l of lights.slice())l.remove();},get lights(){return lights;},sun(n){sun=n;sunDirty=true;return api;},touch(){for(const c of cubes)if(c)c.dirty=true;sunDirty=true;},
    quality(n){if(n)want=['auto','high','medium','low'].includes(n)?n:'auto';const l=want==='auto'?'high':want;if(l!==level){level=l;size=[0,0];materials();api.touch();}slow=0;return level;},
    detach(){if(R.render===wrapped)R.render=raw;for(const k in rt)rt[k].dispose();for(const c of cubes)if(c)c.rt.dispose();if(sunRT)sunRT.dispose();if(M)for(const k in M)M[k].dispose();FAR.dispose();FLAT.dispose();plane.geometry.dispose();}};
  R.render=wrapped;V.looks=api;return api;}
const api={attach,DEFAULTS,PRESETS,LEVELS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabLooks=api;
})(typeof window!=='undefined'?window:globalThis);
