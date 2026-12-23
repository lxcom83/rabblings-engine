/* World of Xeen in three dimensions, the eye: the page's 3D canvas, its camera and size, and the shockwave that bends the view where a spell lands.
   Not used by Classic, whose window is painted flat (view-classic.js). Our own code.
     const {scene,camera,resize,renderWorld}=XeenView3D.create({xeenLayout})   ctx: {parent, onError(e), xeenLayout}. start(frame) runs the page's frame in the shared loop */
(function(root){
'use strict';
function create(ctx){

// ---------- three.js ----------
/* the shared 3D view (render/view3d.js) draws in a box of its own, laid where the layout wants the world */
const box=document.createElement('div');Object.assign(box.style,{position:'absolute',left:0,top:0,width:'100%',height:'100%'});ctx.parent.appendChild(box);
const V=root.RabView3D.create({parent:box,antialias:true,pixelRatio:'device',fov:74,near:0.05,far:600,onError:ctx.onError}),{renderer,scene,camera}=V;
Object.assign(renderer.domElement.style,{display:'block',width:'100%',height:'100%'});
renderer.outputEncoding=THREE.sRGBEncoding;
scene.add(camera);
/* the view fills the window, or the frame's window in the Classic layout (layout.js) */
function resize(){const r=(window.xeenLayout&&ctx.xeenLayout.viewRect())||{x:0,y:0,w:innerWidth,h:innerHeight};Object.assign(box.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});V.fit();}
// ---------- magic-hit distortion: a shockwave ripple warps the view where a spell lands ----------
// Normal frames go straight through renderer.render; the render-to-target post pass runs ONLY while a hit is rippling.
const RIP_MAX=6,RIP_LIFE=0.55,ripples=[];
window.RabImpact=p=>{try{ripples.push({pos:p.clone(),t:0});if(ripples.length>RIP_MAX)ripples.shift();}catch(e){}};
let ripRT=null,ripScene=null,ripCam=null,ripMat=null;
function ripInit(){
 ripRT=new THREE.WebGLRenderTarget(2,2,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});ripRT.texture.encoding=THREE.sRGBEncoding;
 ripScene=new THREE.Scene();ripCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 ripMat=new THREE.ShaderMaterial({uniforms:{tDiffuse:{value:null},uN:{value:0},uC:{value:Array.from({length:RIP_MAX},()=>new THREE.Vector2())},uAge:{value:new Float32Array(RIP_MAX)},uAspect:{value:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'precision highp float;varying vec2 vUv;uniform sampler2D tDiffuse;uniform int uN;uniform vec2 uC['+RIP_MAX+'];uniform float uAge['+RIP_MAX+'];uniform float uAspect;'+
   'void main(){vec2 uv=vUv,off=vec2(0.);for(int i=0;i<'+RIP_MAX+';i++){if(i>=uN)break;float age=uAge[i];if(age>'+RIP_LIFE+')continue;'+
   'vec2 d=uv-uC[i];d.x*=uAspect;float dist=length(d);float radius=0.04+age*0.9,w=0.10;'+
   'float ring=smoothstep(radius-w,radius,dist)*(1.-smoothstep(radius,radius+w,dist));float fade=1.-clamp(age/'+RIP_LIFE+',0.,1.);float amp=0.03*fade;'+
   'vec2 dir=dist>0.0001?d/dist:vec2(0.);dir.x/=uAspect;off+=dir*ring*amp;}gl_FragColor=texture2D(tDiffuse,uv+off);}'});
 ripScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),ripMat));}
function renderWorld(dt){
 for(let i=ripples.length-1;i>=0;i--){ripples[i].t+=dt;if(ripples[i].t>RIP_LIFE+0.05)ripples.splice(i,1);}
 if(!ripples.length){renderer.render(scene,camera);return;}
 if(!ripRT)ripInit();
 const sz=renderer.getDrawingBufferSize(new THREE.Vector2());if(ripRT.width!==sz.x||ripRT.height!==sz.y)ripRT.setSize(sz.x,sz.y);
 ripMat.uniforms.uAspect.value=sz.x/Math.max(1,sz.y);
 const n=Math.min(ripples.length,RIP_MAX),C=ripMat.uniforms.uC.value,A=ripMat.uniforms.uAge.value;let m=0;
 for(let i=0;i<n;i++){const p=ripples[i].pos.clone().project(camera);if(p.z>1)continue;C[m].set(p.x*0.5+0.5,p.y*0.5+0.5);A[m]=ripples[i].t;m++;}
 ripMat.uniforms.uN.value=m;
 if(!m){renderer.render(scene,camera);return;}
 renderer.setRenderTarget(ripRT);renderer.render(scene,camera);renderer.setRenderTarget(null);
 ripMat.uniforms.tDiffuse.value=ripRT.texture;renderer.render(ripScene,ripCam);}
resize();
/* the shared redraw loop: one bad frame is told in words and the game carries on */
const start=frame=>V.start((dt,now)=>frame(now),{selfDraw:true});
return {renderer,scene,camera,ripples,resize,renderWorld,start,view:V};}
root.XeenView3D={create};
})(window);
