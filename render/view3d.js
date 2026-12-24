/* Rabblings Engine: the shared 3D machinery (Master Rules, "3D code"). Our own code, on Three.js.
   Every game uses this for the camera, the redraw loop, fitting the picture to the screen, flat pictures that face the
   player, colour tables and distance fade. A game supplies only its own world-builder: the part that turns its level
   data into walls, floors and things. Differences that are really settings (eye height, width of view, the tall pixels
   of old monitors) are options here, not separate code.

     const V = RabView3D.create({
       parent,                 element the picture is drawn in (it fills it), or window when left out
       before,                 put the canvas before this element inside parent (for a 2D screen drawn over the view)
       fov: 70, near: .05, far: 400,
       lens: {fx, fy, w, h},   a game's own lens: focal lengths in its pixels over its picture size (sets fov and aspect)
       aspect,                 a fixed aspect (for a game drawn at 320x200 and stretched), else the parent's
       pixelRatio: 1|'device', antialias:false, preserve:false (keep the picture for screenshots), clipping:false,
       background, fog: [colour, near, far], minSize: [w, h],
       onError(e)              told (once per message) when a frame fails; the loop carries on })
     V.renderer, V.scene, V.camera, V.canvas, V.THREE
     V.fit()                    size to the parent now (also done on window resize)
     V.setBox(aspect|null)      keep the picture at this aspect (4/3 for an old game's screen), centred, black around it;
                                V.box is then {x, y, w, h} in CSS pixels, for laying a 2D screen over it
     V.setWindow({screen:[320,200], rect:[x,y,w,h], fovAcross}|null)  draw the 3D view only inside a window of an old
                                game's screen (the rest is cleared), with that game's width of view across the window;
                                V.windowPx is then the window in canvas pixels [x, y-from-bottom, w, h]
     V.setView({full, fovAcross}) the Rabblings view settings, all off by default (Classic): full draws the 3D view across
                                the whole picture instead of the game's window (the game lays its screen over it), and
                                fovAcross sets the width of view in degrees across the picture. V.view says what is set.
     V.setUpscale(mode)         'orig' (default), 'smooth', 'scale2x' or 'scale4x' (render/upscale.js) for every texture made
                                after this; texture(src, {upscale:false}) keeps one as it is (a font, a colour table, a
                                canvas redrawn every frame). V.picture(canvas) gives the canvas as the setting would
                                (for a game that makes its own Three.js textures)
     V.onFit(fn)                fn(box) after every fit
     V.start(tick, {selfDraw})  tick(dt seconds, now) before each picture (with selfDraw the tick calls V.render itself); V.stop()
     V.render()                 draw one picture now
     V.setFog(colour, near, far) / V.setFog(null)
     V.texture(src, {smooth, mips, repeat, flipY})  a picture (canvas, image or ImageData) as a texture, kept crisp by default
                                (mips: crisp close up, smoothed far away)
     V.colourTable(rgb)         a 256-colour palette (Uint8Array of 768 or 1024) as a 256x1 texture, for a game's shading
     V.mesh(pos, uv, material, extra)   a mesh from flat arrays (3 per point, 2 per uv); extra: {color:[...]} vertex colours
     V.quad(pts4, material, uv4)        two triangles for four corner points
     V.sprite(texture, {x,y,z, w,h, alphaTest:.5, fog:true, material})   a flat picture that always faces the player
     V.basic(texture, opts)     an unlit material (MeshBasicMaterial) with crisp alpha
     V.group(parent)            a new group, added to parent or the scene
     V.toScreen(vec3)           -> {x, y, visible} in CSS pixels of the canvas
     V.pick(x, y, objects)      -> the nearest object under a CSS pixel, or null
     V.dispose(object)          frees the geometry, materials and textures under an object and removes it */
(function(root){
'use strict';
function create(o){o=o||{};const T=root.THREE;if(!T)throw new Error('The 3D view needs Three.js, which did not load.');
  let renderer;try{renderer=new T.WebGLRenderer({antialias:!!o.antialias,preserveDrawingBuffer:!!o.preserve});}
  catch(e){throw new Error('This browser could not start 3D drawing (WebGL): '+e.message);}
  renderer.setPixelRatio(o.pixelRatio==='device'?Math.min(2,root.devicePixelRatio||1):(o.pixelRatio||1));
  if(o.clipping)renderer.localClippingEnabled=true;
  const parent=o.parent||null,canvas=renderer.domElement;
  if(parent){if(o.before)parent.insertBefore(canvas,o.before);else parent.appendChild(canvas);}else document.body.appendChild(canvas);
  const scene=new T.Scene();if(o.background!=null)scene.background=new T.Color(o.background);
  let fov=o.fov||70,aspect=o.aspect||null;
  if(o.lens){const L=o.lens;fov=2*Math.atan((L.h/2)/L.fy)*180/Math.PI;aspect=((L.w/2)/L.fx)/((L.h/2)/L.fy);}
  const camera=new T.PerspectiveCamera(fov,aspect||1,o.near||0.05,o.far||400);
  const min=o.minSize||[1,1],baseFov=fov,fits=[];let boxAspect=o.box||null,win=null,upscale='orig';const view={full:false,fovAcross:null};const V={box:null,windowPx:null,view};
  function fit(){let w,h;if(parent&&!o.fixedCanvas){const r=parent.getBoundingClientRect();w=r.width;h=r.height;}else{w=root.innerWidth;h=root.innerHeight;}
    let x=0,y=0;const W0=w,H0=h;
    if(boxAspect){if(w/h>boxAspect){w=Math.floor(h*boxAspect);x=(W0-w)>>1;}else{h=Math.floor(w/boxAspect);y=(H0-h)>>1;}}
    w=Math.max(min[0],w|0);h=Math.max(min[1],h|0);
    if(o.fixedCanvas){renderer.setSize(w,h);canvas.style.position='fixed';canvas.style.left=x+'px';canvas.style.top=y+'px';}
    else renderer.setSize(w,h,!!parent?false:true);
    V.box={x,y,w,h};
    if(win&&!view.full){const sx=w/win.screen[0],sy=h/win.screen[1],r=win.rect;V.windowPx=[r[0]*sx,h-(r[1]+r[3])*sy,r[2]*sx,r[3]*sy];
      /* the old games worked out their picture in their own screen pixels, the same scale across and down, and the screen then
         showed those pixels taller than wide (320 x 200 on a 4:3 monitor). So the view is worked out in the game's pixels too,
         and only then stretched to the window, as the monitor did. */
      camera.aspect=r[2]/r[3];camera.fov=2*Math.atan(Math.tan((win.fovAcross||90)*Math.PI/360)/camera.aspect)*180/Math.PI;camera.updateProjectionMatrix();}
    else{V.windowPx=null;const across=view.fovAcross||(view.full&&win&&win.fovAcross)||null;
      if(!aspect||view.full){camera.aspect=w/h;camera.fov=across?2*Math.atan(Math.tan(across*Math.PI/360)/camera.aspect)*180/Math.PI:baseFov;camera.updateProjectionMatrix();}}
    for(const f of fits)f(V.box);}
  function setBox(a){boxAspect=a||null;fit();}
  function setWindow(w){win=w||null;fit();}
  function setView(s){s=s||{};view.full=!!s.full;const f=+s.fovAcross;view.fovAcross=f>=30&&f<=150?f:null;fit();return view;}
  const MODES=['orig','smooth','scale2x','scale4x'];
  function setUpscale(m){upscale=MODES.includes(m)?m:'orig';return upscale;}
  function picture(src){return src&&src.getContext&&(upscale==='scale2x'||upscale==='scale4x')&&root.RabUpscale&&src.width*src.height<=1<<20?root.RabUpscale.apply(src,upscale):src;}
  if(typeof root.addEventListener==='function')root.addEventListener('resize',fit);
  if(aspect)camera.updateProjectionMatrix();
  function setFog(c,n,f){scene.fog=c==null?null:new T.Fog(new T.Color(...(Array.isArray(c)?c:[c])),n,f);}
  if(o.fog)setFog(...o.fog);
  let raf=0,last=0,tick=null;
  let selfDraw=false,lastErr=null,onError=o.onError||null;
  function frame(now){raf=root.requestAnimationFrame(frame);const dt=last?Math.min(0.1,(now-last)/1000):0;last=now;
    try{if(tick)tick(dt,now);if(!selfDraw)render();}
    catch(e){/* one bad frame must not stop the game: the loop carries on, and the error is told once, in words */
      const m=String(e&&e.message||e);if(m!==lastErr){lastErr=m;if(onError)try{onError(e);}catch(x){}else setTimeout(()=>{throw e;},0);}}}
  function start(t,opt){tick=t||tick;selfDraw=!!(opt&&opt.selfDraw);if(!raf){last=0;raf=root.requestAnimationFrame(frame);}}
  function stop(){if(raf)root.cancelAnimationFrame(raf);raf=0;}
  function render(){const px=V.windowPx;if(!px){renderer.render(scene,camera);return;}
    const sz=renderer.getSize(new T.Vector2());renderer.setScissorTest(false);renderer.setViewport(0,0,sz.x,sz.y);renderer.clear();
    renderer.setViewport(...px);renderer.setScissor(...px);renderer.setScissorTest(true);renderer.render(scene,camera);renderer.setScissorTest(false);}
  function texture(src,opt){opt=opt||{};let t;
    if(src&&src.data&&src.width&&!src.getContext){const c=document.createElement('canvas');c.width=src.width;c.height=src.height;c.getContext('2d').putImageData(src,0,0);src=c;}
    const up=opt.upscale===false?'orig':upscale;if(up!=='orig')src=picture(src);
    t=src&&src.getContext?new T.CanvasTexture(src):new T.Texture(src);
    if(!opt.smooth&&up!=='smooth'){t.magFilter=T.NearestFilter;if(!opt.mips)t.minFilter=T.NearestFilter;}
    if(opt.repeat)t.wrapS=t.wrapT=T.RepeatWrapping;if(opt.flipY===false)t.flipY=false;t.needsUpdate=true;return t;}
  function colourTable(rgb){const n=rgb.length>=1024?4:3,d=new Uint8Array(256*4);
    for(let i=0;i<256;i++){d[i*4]=rgb[i*n];d[i*4+1]=rgb[i*n+1];d[i*4+2]=rgb[i*n+2];d[i*4+3]=255;}
    const t=new T.DataTexture(d,256,1,T.RGBAFormat);t.magFilter=t.minFilter=T.NearestFilter;t.needsUpdate=true;return t;}
  function basic(map,opt){opt=opt||{};return new T.MeshBasicMaterial(Object.assign({map,alphaTest:map?0.5:0,side:opt.double?T.DoubleSide:T.FrontSide},opt.extra||{}));}
  function mesh(pos,uv,material,extra){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(extra)for(const k of Object.keys(extra)){const v=extra[k];g.setAttribute(k,new T.Float32BufferAttribute(v.data||v,v.size||(k==='color'?3:1)));}
    return new T.Mesh(g,material);}
  function quad(p,material,uv){uv=uv||[[0,0],[1,0],[1,1],[0,1]];const P=[],U=[];for(const i of [0,1,2,0,2,3]){P.push(...p[i]);U.push(...uv[i]);}return mesh(P,U,material);}
  function sprite(tex,opt){opt=opt||{};const m=opt.material||new T.SpriteMaterial({map:tex,alphaTest:opt.alphaTest==null?0.5:opt.alphaTest,fog:opt.fog!==false});
    const s=new T.Sprite(m);if(opt.w||opt.h)s.scale.set(opt.w||1,opt.h||1,1);if(opt.x!=null)s.position.set(opt.x,opt.y||0,opt.z||0);return s;}
  function group(p){const g=new T.Group();(p||scene).add(g);return g;}
  function toScreen(v){const p=v.clone().project(camera),r=canvas.getBoundingClientRect();
    return {x:(p.x+1)/2*r.width,y:(1-p.y)/2*r.height,visible:p.z>-1&&p.z<1};}
  const ray=new T.Raycaster();
  function pick(x,y,objs){const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2(x/r.width*2-1,-(y/r.height)*2+1),camera);
    const hit=ray.intersectObjects(objs||scene.children,true);return hit.length?hit[0].object:null;}
  function dispose(obj){if(!obj)return;obj.traverse(x=>{if(x.geometry)x.geometry.dispose();const ms=x.material?(Array.isArray(x.material)?x.material:[x.material]):[];
      for(const m of ms){if(m.map&&m.map.dispose&&!(m.map.userData&&m.map.userData.keep))m.map.dispose();m.dispose();}});if(obj.parent)obj.parent.remove(obj);}
  fit();
  return Object.assign(V,{THREE:T,renderer,scene,camera,canvas,fit,setBox,setWindow,setView,setUpscale,picture,onFit:f=>{fits.push(f);f(V.box);},start,stop,render,setFog,texture,colourTable,basic,mesh,quad,sprite,group,toScreen,pick,dispose});}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabView3D=api;
})(typeof window!=='undefined'?window:globalThis);
