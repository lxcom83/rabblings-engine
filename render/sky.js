/* A sky that turns: sunrise, noon, sunset, a moon and stars, and clouds that drift. It also says what light it gives, so
   render/looks.js can throw the sun's shadows and a game can colour its fog. Our own code, drawn by sums: no pictures.
     const K = RabSky.create(V, {hour: 9, clouds: .4, north: 0, seed})     V: a RabView3D or {scene, camera}
     K.hour = 0..24, K.clouds = 0..1, K.wind = [x, z], K.update(dt, hoursPerSecond)
     K.light() -> {sun:{dir, colour, power}, ambient, ambientColour, fog, night 0..1}      K.apply(looks): hands it on (every frame is fine) */
(function(root){
'use strict';
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),hex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join(''),st=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k);};
/* by how high the sun is (-1..1): the top of the sky, the horizon, the sunlight */
const KEYS=[[-1,[.012,.018,.05],[.03,.045,.1],[.45,.55,.9]],[-.2,[.02,.03,.08],[.07,.07,.15],[.5,.55,.85]],[-.04,[.09,.1,.24],[.62,.3,.24],[1,.45,.25]],[.08,[.2,.3,.55],[.98,.62,.38],[1,.66,.4]],[.3,[.2,.42,.78],[.74,.83,.93],[1,.92,.78]],[1,[.12,.34,.74],[.66,.8,.95],[1,.97,.9]]];
function at(h){let i=0;while(i<KEYS.length-2&&KEYS[i+1][0]<h)i++;const a=KEYS[i],b=KEYS[i+1],k=Math.max(0,Math.min(1,(h-a[0])/(b[0]-a[0])));return [mix(a[1],b[1],k),mix(a[2],b[2],k),mix(a[3],b[3],k)];}
function sunAt(hour,north){const a=(hour-6)/12*Math.PI,x=Math.cos(a),y=Math.sin(a),n=north||0,v=[x*Math.cos(n)-.35*Math.sin(n),y,x*Math.sin(n)+.35*Math.cos(n)],l=Math.hypot(...v);return v.map(q=>q/l);}
/* what the light is at an hour, with nothing drawn: for a game that only wants the numbers */
function light(hour,clouds,north){hour=((hour%24)+24)%24;const d=sunAt(hour,north),h=d[1],[top,low,sun]=at(h),night=1-st(-.16,.12,h),c=clouds||0,day=h>-.03,dir=day?d:d.map(v=>-v),power=day?1.15*st(-.03,.25,h)*(1-c*.72):.26*st(.03,.3,-h)*(1-c*.8);if(dir[1]<.12)dir[1]=.12;
  const grey=(top[0]+top[1]+top[2]+low[0]+low[1]+low[2])/6,am=mix(mix(top,low,.5),[grey,grey,grey],c*.6),m=Math.max(...am,.02);return {sun:{dir,colour:hex(day?sun:[.5,.6,1]),power},ambient:.2+.5*(1-night)*(1-c*.25),ambientColour:hex(am.map(v=>v/m*.85+.1)),fog:hex(mix(low,[grey,grey,grey],c*.55)),night,height:h};}
const VERT='varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';
const FRAG=`varying vec3 d;uniform vec3 top,low,sunC,sunD,cloudC;uniform float night,clouds,t,sd;uniform vec2 drift;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 c=mix(low,top,pow(y,.42));float s=max(0.,dot(r,sunD));c+=sunC*(pow(s,8.)*.13+pow(s,90.)*.35)*(1.-night);float disc=smoothstep(.99955,.9997,s)*step(0.,sunD.y+.06)*(1.-night);
 if(night>.01&&r.y>-.02){vec3 g=r*150.,i=floor(g);float k=h3(i+sd);if(k>.991){vec3 q=fract(g)-.5;float b=smoothstep(.32,.0,length(q));c+=vec3(.9,.95,1.)*b*night*(.35+.65*h3(i.zxy))*(.7+.3*sin(t*2.+k*900.))*smoothstep(0.,.25,r.y)*(1.-clouds*.8);}
  float m=max(0.,dot(r,-sunD));vec2 q=vec2(0.);float md=smoothstep(.9990,.99925,m);float cr=smoothstep(.9990,.9994,dot(r,normalize(-sunD+vec3(.018,.01,0.))));c+=(vec3(.93,.95,1.)*md*(1.-cr*.93)+vec3(.35,.45,.7)*pow(m,60.)*.25)*night;}
 float shade=0.;if(r.y>.015&&clouds>.01){vec2 p=r.xz/(r.y+.12)*1.15+drift;float f=fb(p+sd),e=.78-clouds*.52;float a=smoothstep(e,e+.24,f)*smoothstep(.015,.16,r.y);float th=fb(p+sunD.xz*.16+sd);vec3 k=mix(cloudC*1.08,cloudC*.6,smoothstep(e,e+.42,th));k+=sunC*pow(s,12.)*.35*(1.-night);c=mix(c,k,a*.94);shade=a;}
 c+=sunC*disc*1.4*(1.-shade);if(r.y<0.)c=mix(low,low*.55,smoothstep(0.,-.35,r.y));gl_FragColor=vec4(c,1.);}`;
function create(V,o){o=o||{};const T=V.THREE||root.THREE,u={};for(const [k,v] of Object.entries({top:new T.Color(),low:new T.Color(),sunC:new T.Color(),cloudC:new T.Color(),sunD:new T.Vector3(0,1,0),night:0,clouds:0,t:0,sd:(o.seed||0)%97,drift:new T.Vector2()}))u[k]={value:v};
  const mesh=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:u,side:T.BackSide,depthWrite:false,depthTest:true,fog:false}));mesh.frustumCulled=false;mesh.renderOrder=-1000;mesh.userData.noShadow=true;mesh.name='sky';V.scene.add(mesh);
  const K={mesh,hour:o.hour==null?12:o.hour,clouds:o.clouds==null?.35:o.clouds,north:o.north||0,wind:o.wind||[.012,.006],light:()=>light(K.hour,K.clouds,K.north),
    update(dt,rate){K.hour=(((K.hour+(rate||0)*dt)%24)+24)%24;const d=sunAt(K.hour,K.north),[top,low,sun]=at(d[1]),L=K.light(),g=(low[0]+low[1]+low[2])/3*.8,k=K.clouds*.55;u.top.value.setRGB(...mix(top,[g,g,g*1.04],k));u.low.value.setRGB(...mix(low,[g,g,g*1.04],k*.8));u.sunC.value.setRGB(...sun);u.sunD.value.set(...d);u.night.value=L.night;u.clouds.value=K.clouds;u.t.value+=dt;u.drift.value.x+=K.wind[0]*dt;u.drift.value.y+=K.wind[1]*dt;u.cloudC.value.setRGB(...mix([low[0]*.5+.5,low[1]*.5+.5,low[2]*.5+.5],[.07,.08,.13],L.night));return K;},
    apply(L,more){const q=K.light();L.sun({...q.sun,reach:(more&&more.reach)||30});L.set({ambient:q.ambient,ambientColour:q.ambientColour,...(more||{})});return q;},
    remove(){V.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}};K.update(0);return K;}
const api={create,light};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSky=api;
})(typeof window!=='undefined'?window:globalThis);
