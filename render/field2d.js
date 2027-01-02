/* Rabblings Engine: old 2D games on a flat field inside the 3D scene (docs/FIELD2D.md). Our own code, on Three.js. Opt-in: a game that does not
   load this file is not changed by it in any way, and it changes nothing in render/view3d.js, which it is used through.
   The game paints its own 256-colour pictures, as it always did. Each picture is a layer: a flat sheet standing in the scene of RabView3D, in the
   order given, coloured on the graphics card from one shared 256-colour table, so that a fade costs nothing and the colours are the original's own.
   Because the sheets are in a real 3D scene, a camera may lean over them, and 3D things may stand among them; seen straight on (the start) every
   dot of the original lands where it did.

     const F = RabField2D.create(V, {w:640, h:480})        V: a RabView3D view. w, h: the game's own screen, in its dots. box, optional: the shape
                                 it was shown in, where its dots were not square (320 x 200 on a 4:3 screen: box:4/3; the view gets the same box)
     const L = F.layer({name, rect:[x,y,w,h], order:0, screen:false, clear:-1})
                                 rect: where on the screen it lies. order: the higher one lies over the lower. screen: true for frames, words and
                                 panels, which stay flat on the glass however the camera leans. clear: the colour number that is see-through, or -1
     L.write(px, stride, x, y)   px: colour numbers (Uint8Array), stride dots to a row, beginning at x, y in it; copied, and shown at the next picture
     L.hole([x,y,w,h] | null)    a window cut in the layer, in screen dots: what lies under it is seen through it
     L.move(x, y)                puts it somewhere else on the screen;   L.clear = n   another see-through colour number
     L.visible                   true or false;   L.mesh  the sheet itself
     F.palette(rgb)              the 256 colours, 768 bytes of 0-255: every layer changes at once
     F.stand(object, x, y, up)   puts a 3D thing on the field at a screen dot, `up` dots nearer to the eye than the sheets (0: just on them)
     F.rig({lean:0, turn:0, zoom:1, about:[x,y]})   the camera: straight on by default (2D); lean and turn in degrees bend it over the field (2.5D)
     F.at(clientX, clientY)      -> {x, y, inside} which dot of the screen lies under a place on the page;   F.onField(clientX, clientY) the same through a leaning camera
     F.daylight(on)   light for 3D things standing on it; call it again after rig()
     F.dispose()
   RabField2D.dot(box, w, h, px, py) and RabField2D.eye(rig, w, h, fov) are the sums behind them, for tests without a screen. */
(function(root){
'use strict';
const RAD=Math.PI/180;
/* a place in the picture's box -> a dot of the game's screen */
function dot(box,w,h,px,py){const x=(px-box.x)/box.w*w,y=(py-box.y)/box.h*h;return {x:Math.max(0,Math.min(w-1,Math.floor(x))),y:Math.max(0,Math.min(h-1,Math.floor(y))),inside:x>=0&&y>=0&&x<w&&y<h};}
/* where the eye is. The field lies in the plane z=0, a unit to a dot, its middle at 0,0 and up the page being up; straight on, its height just fills the view */
function eye(r,w,h,fov){r=r||{};const far=h/2/Math.tan(fov*RAD/2)/(r.zoom>0?r.zoom:1),a=r.about||[w/2,h/2],cx=a[0]-w/2,cy=h/2-a[1],l=Math.max(-75,Math.min(75,r.lean||0))*RAD,t=(r.turn||0)*RAD;
  return {from:[cx-Math.sin(t)*Math.sin(l)*far,cy-Math.cos(t)*Math.sin(l)*far,Math.cos(l)*far],to:[cx,cy,0],up:[Math.sin(t),Math.cos(t),0],far};}
const VERT='uniform vec4 at;uniform bool flat_;varying vec2 dot_;void main(){dot_=vec2(uv.x,1.0-uv.y);gl_Position=flat_?vec4(at.x+uv.x*at.z,at.y-(1.0-uv.y)*at.w,0.0,1.0):projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
/* the picture's style: 0 as it was; 1 smooth, colours run into one another; 2 and 3 crisp, the same rule as Scale2x and Scale4x in render/upscale.js, worked out on
   the graphics card from the colour numbers, so that fades and turning colours still cost nothing */
const FRAG=`precision highp float;uniform sampler2D pic;uniform sampler2D pal;uniform float clear;uniform vec4 hole;uniform vec2 size;uniform int style;varying vec2 dot_;
float one(vec2 d){return floor(texture2D(pic,(clamp(d,vec2(0.0),size-1.0)+0.5)/size).r*255.0+0.5);}
float two(vec2 e){vec2 d=floor(e*0.5),s=e-2.0*d;float p=one(d),a=one(d+vec2(0.0,-1.0)),b=one(d+vec2(1.0,0.0)),c=one(d+vec2(-1.0,0.0)),f=one(d+vec2(0.0,1.0));
if(s.y<0.5){if(s.x<0.5)return c==a&&c!=f&&a!=b?a:p;return a==b&&a!=c&&b!=f?b:p;}if(s.x<0.5)return f==c&&f!=b&&c!=a?c:p;return b==f&&b!=a&&f!=c?f:p;}
float four(vec2 e){vec2 d=floor(e*0.5),s=e-2.0*d,o=floor(d*0.5),k=d-2.0*o;float m=one(o);/* alike all round: nothing to round off */if(one(o+vec2(k.x*2.0-1.0,0.0))==m&&one(o+vec2(0.0,k.y*2.0-1.0))==m)return m;float p=two(d),a=two(d+vec2(0.0,-1.0)),b=two(d+vec2(1.0,0.0)),c=two(d+vec2(-1.0,0.0)),f=two(d+vec2(0.0,1.0));
if(s.y<0.5){if(s.x<0.5)return c==a&&c!=f&&a!=b?a:p;return a==b&&a!=c&&b!=f?b:p;}if(s.x<0.5)return f==c&&f!=b&&c!=a?c:p;return b==f&&b!=a&&f!=c?f:p;}
vec4 ink(float c){return c==clear?vec4(0.0):vec4(texture2D(pal,vec2((c+0.5)/256.0,0.5)).rgb,1.0);}
void main(){if(dot_.x>=hole.x&&dot_.y>=hole.y&&dot_.x<hole.z&&dot_.y<hole.w)discard;
if(style==1){vec2 q=dot_*size-0.5,d=floor(q),t=q-d;vec4 v=mix(mix(ink(one(d)),ink(one(d+vec2(1.0,0.0))),t.x),mix(ink(one(d+vec2(0.0,1.0))),ink(one(d+1.0)),t.x),t.y);if(v.a<0.5)discard;gl_FragColor=vec4(v.rgb/v.a,1.0);return;}
float c=style==2?two(floor(dot_*size*2.0)):style==3?four(floor(dot_*size*4.0)):floor(texture2D(pic,dot_).r*255.0+0.5);if(c==clear)discard;gl_FragColor=vec4(texture2D(pal,vec2((c+0.5)/256.0,0.5)).rgb,1.0);}`;

function create(V,o){const T=V.THREE,W=o.w,H=o.h,K=o.box?o.box*H/W:1,layers=[],colours=new Uint8Array(1024);for(let i=0;i<256;i++)colours[i*4+3]=255;
  const pal=new T.DataTexture(colours,256,1,T.RGBAFormat);pal.magFilter=pal.minFilter=T.NearestFilter;pal.generateMipmaps=false;pal.needsUpdate=true;
  const field=new T.Group();field.scale.x=K;V.scene.add(field);let now={},gone=false;const style={value:0};/* one for all sheets */
  function rig(r){now=r||{};const c=V.camera,e=eye(now,W,H,c.fov);c.near=Math.max(1,e.far/50);c.far=e.far*8;const mid=(K-1)*e.to[0];c.position.set(e.from[0]+mid,e.from[1],e.from[2]);c.up.set(...e.up);c.lookAt(e.to[0]+mid,e.to[1],e.to[2]);c.updateProjectionMatrix();c.updateMatrixWorld();}
  function layer(q){const [x,y,w,h]=q.rect,px=new Uint8Array(w*h),tex=new T.DataTexture(px,w,h,T.LuminanceFormat,T.UnsignedByteType);tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;tex.unpackAlignment=1;tex.needsUpdate=true;
    const u={pic:{value:tex},pal:{value:pal},clear:{value:q.clear==null?-1:q.clear},hole:{value:new T.Vector4(2,2,2,2)},flat_:{value:!!q.screen},at:{value:new T.Vector4(x/W*2-1,1-y/H*2,w/W*2,h/H*2)},size:{value:new T.Vector2(w,h)},style};
    const m=new T.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:FRAG,depthTest:!q.screen,depthWrite:!q.screen,transparent:!!q.screen}),mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);
    /* sheets lie a hair apart, so that a leaning camera never sees one through another */
    const n=q.order||0;mesh.position.set(x+w/2-W/2,H/2-y-h/2,n*.01);mesh.renderOrder=q.screen?1000+n:n;mesh.frustumCulled=false;mesh.name=q.name||'';field.add(mesh);
    const L={name:q.name,rect:q.rect,mesh,get visible(){return mesh.visible;},set visible(v){mesh.visible=!!v;},
      /* puts the sheet somewhere else on the screen; and its see-through colour number */
      move(a,b){L.rect=[a,b,w,h];u.at.value.set(a/W*2-1,1-b/H*2,w/W*2,h/H*2);mesh.position.x=a+w/2-W/2;mesh.position.y=H/2-b-h/2;},set clear(c){u.clear.value=c;},
      write(src,stride,sx,sy){stride=stride||w;sx=sx||0;sy=sy||0;if(stride===w&&!sx)px.set(src.subarray(sy*w,sy*w+w*h));else for(let j=0;j<h;j++){const a=(sy+j)*stride+sx;px.set(src.subarray(a,a+w),j*w);}tex.needsUpdate=true;},
      hole(r){const v=u.hole.value;if(r)v.set((r[0]-L.rect[0])/w,(r[1]-L.rect[1])/h,(r[0]+r[2]-L.rect[0])/w,(r[1]+r[3]-L.rect[1])/h);else v.set(2,2,2,2);},
      dispose(){field.remove(mesh);mesh.geometry.dispose();m.dispose();tex.dispose();const i=layers.indexOf(L);if(i>=0)layers.splice(i,1);}};
    layers.push(L);return L;}
  const F={w:W,h:H,view:V,field,layers,layer,rig,get lean(){return now.lean||0;},
    palette(rgb){for(let i=0;i<256;i++){colours[i*4]=rgb[i*3];colours[i*4+1]=rgb[i*3+1];colours[i*4+2]=rgb[i*3+2];}pal.needsUpdate=true;},
    stand(thing,x,y,up){thing.position.set(x-W/2,H/2-y,(up||0)+.5);field.add(thing);return thing;},
    at(cx,cy){const r=V.canvas.getBoundingClientRect();return dot({x:r.left,y:r.top,w:r.width,h:r.height},W,H,cx,cy);},
    onField(cx,cy){if(!now.lean&&!now.turn&&(now.zoom||1)===1)return F.at(cx,cy);const r=V.canvas.getBoundingClientRect(),ray=new T.Raycaster(),p=new T.Vector3();ray.setFromCamera(new T.Vector2((cx-r.left)/r.width*2-1,1-(cy-r.top)/r.height*2),V.camera);
      if(!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),p))return {x:0,y:0,inside:false};return dot({x:0,y:0,w:W,h:H},W,H,p.x/K+W/2,H/2-p.y);},
    /* how dots are drawn: 'orig', 'smooth', 'scale2x', 'scale4x' (the styles of render/upscale.js) */
    style(k){style.value=Math.max(0,['orig','smooth','scale2x','scale4x'].indexOf(k));},
    dispose(){gone=true;for(const l of layers.slice())l.dispose();V.scene.remove(field);pal.dispose();}};
  /* lays a thing of the page (a button, a ring) over a place of the game's screen; least: [w, h] in page pixels it never gets smaller than */
  F.place=(e,[x,y,w,h],q)=>{const r=V.canvas.getBoundingClientRect(),kx=r.width/W,ky=r.height/H,l=q&&q.least||[0,0],ew=Math.max(l[0],w*kx),eh=Math.max(l[1],h*ky);Object.assign(e.style,{position:'fixed',left:r.left+(x+w/2)*kx-ew/2+'px',top:r.top+(y+h/2)*ky-eh/2+'px',width:ew+'px',height:eh+'px'});return kx;};
  let sky=null,sun=null;
  /* daylight for the 3D things that stand on the field (its sheets need none). Looked down on straight, all faces the sun, so there is less of it */
  F.daylight=on=>{if(on&&!sky){sky=new T.HemisphereLight(0xffffff,0x7a8060,1);sun=new T.DirectionalLight(0xfff2dc,1);sky.position.set(0,0,1);sun.position.set(-.55,.75,1.5);field.add(sky,sun,sun.target);}if(sky){sky.visible=sun.visible=!!on;sky.intensity=now.lean?.6:.5;sun.intensity=now.lean?.54:.42;}};
  V.onFit(()=>{if(!gone)rig(now);});return F;}

const api={create,dot,eye};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabField2D=api;
})(typeof window!=='undefined'?window:globalThis);
