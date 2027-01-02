/* Draws Ultima Underworld with Three.js: the level, things, creatures, doors, 3D shapes, flying spells and light. Our own code.
   All pictures come from the player's own files. World x east, y north, z up becomes Three x, -z, y. */
(function(root){
'use strict';
const PX=64;                                   /* picture dots to a square */
let CPX=256/3;                                 /* creatures: 3/256 of a square to the dot each way in the second game (its scaler's numbers, 24 and 24 at 4FAF:C848; its things are the first game's 4 and 5) */
const V=(x,y,z)=>new THREE.Vector3(x,z,-y);
/* vD: how far a point is straight ahead of the eye (depth); vR the distance; vH the distance along the floor, which the light
   goes by (uDist 2, the default): measured on DOSBox with no light, a torch and a lantern down a long corridor, the floor-distance
   fits the original's steps at every depth (4, used beside the first game's own drawer below: the program's rule itself, UW.EXE 0xA9A0, the true
   distance with its stretched sides, in whole numbers at the corners and even between them, and no face darker than another for the way it faces) (depth alone left the sides of the view too bright and the light's edge too near) */
const VERT='uniform vec4 uSh;uniform float uEven;uniform vec2 uBill;uniform vec3 uNudge;attribute float sh;attribute float ad;varying float vAd;attribute float lt;varying vec2 vU;varying float vS;varying float vL;varying float vD;varying float vR;varying float vH;varying float vA;varying float vW;varying vec2 vT;varying float vE;void main(){vU=uv;vec4 wp=modelMatrix*vec4(position,1.0);vT=vec2(wp.x,-wp.z);vS=sh;vL=lt;vAd=ad;vec4 p=modelViewMatrix*vec4(position,1.0);vD=-p.z;vR=length(p.xyz);vH=length(p.xz);vec3 e8=p.xyz*vec3(uEven>0.5?0.74408:0.78864,1.0,-0.76282)*8.0;if(uEven>0.5)vE=min(15.0,uSh.x+max(0.0,length(e8)*uSh.y/64.0+uSh.w));else{e8=floor(e8);vE=min(15.0,uSh.x+max(0.0,floor(floor(sqrt(dot(e8,e8)))*uSh.y/64.0)+uSh.w));}gl_Position=projectionMatrix*p;gl_Position.xy+=uBill*gl_Position.w;gl_Position.xyz+=uNudge*gl_Position.w;vA=vH*gl_Position.w;vW=gl_Position.w;}';
/* uMode: 0 the game's light steps, 1 smooth, 2 bright; 3 and 4 are for tests (distance, and the pictures unlit) */
/* light as the game works it out: darkness (0 bright to 15 darkest, 16 black) starts at a level for the light you carry and
   grows with distance (LIGHT.DAT's last step, 15, is black); nothing shows past its reach (as DOSBox shows). The pictures hold the game's colour numbers, not colours, and each
   darkness step turns a colour number into another through the game's own LIGHT.DAT table, as the original does (so dark
   colours shift as they do there, not only grow dimmer). uLut holds those colours: across the 256 colour numbers, down the
   16 steps and a black row. In the game's steps the original lays two neighbouring steps in a checker where one becomes the
   next; uPix is the size of one of the game's pixels on the screen, so the checker is as coarse as the original's. */
const FRAG='uniform sampler2D map;uniform sampler2D uLut;uniform vec4 uSh;uniform float uLU;uniform float uLO;uniform float uMode;uniform float uDist;varying float vR;varying float vH;varying float vA;varying float vW;uniform vec4 uAmb[10];uniform vec3 uTint;uniform float uAlpha;uniform float uGlow;uniform float uKeep;uniform vec4 uXfer[5];uniform float uXf;uniform float uCl;uniform vec2 uPix;uniform float uVoid;uniform float uTR;uniform vec2 uTile;uniform float uRgb;uniform float uTab[17];vec3 gC;varying float vE;varying float vAd;varying vec2 vT;varying vec2 vU;varying float vS;varying float vL;varying float vD;'+
 'float lev(vec4 s,float d){float g=(d+uLO)/uLU;if(g>s.z+0.5)return 16.0;return clamp(s.x+max(0.0,g*s.y*0.1767767+s.w),0.0,14.0);}'+
 'vec3 col(float i,float l){if(uRgb>0.5){float r=uTab[0];for(int k=1;k<17;k++)if(float(k)<=l+0.01)r=uTab[k];return gC*r;}return texture2D(uLut,vec2((i+0.5)/256.0,(min(l,16.0)+0.5)/17.0)).rgb;}'+
 'void main(){vec4 c=texture2D(map,vU);if(c.a<0.5)discard;gC=c.rgb;float i=floor(c.r*255.0+0.5);'+
 'if(uMode>3.5){gl_FragColor=vec4(col(i,0.0),1.0);return;}if(uMode>2.5){gl_FragColor=vec4(vD/32.0,fract(vD),0.0,1.0);return;}'+
 'vec4 a=uAmb[int(vL+0.5)];float dd=uDist>3.5?0.0:uDist>2.5?vA/vW:uDist>1.5?vH:uDist>0.5?vR:vD;float l=min(uDist>3.5?vE:lev(uSh,dd),a.z>0.0?lev(a,dd):16.0);if(uVoid>0.5||uTR>0.5){vec2 e=vT-vec2(cameraPosition.x,-cameraPosition.z);vec2 q=floor(vT+e*(0.01/max(length(e),0.01)))-uTile;bool past=floor(sqrt(dot(q,q))+0.001)>uSh.z+0.01;if(uVoid>0.5&&uKeep<0.5)l=past?16.0:0.0;else if(past)l=16.0;}if(uCl>-0.5)l=uCl>15.5?16.0:min(15.0,uCl+vAd);if(uGlow>0.0)l=min(l,(1.0-uGlow)*16.0);vec3 k;'+
 'if(uMode>1.5)k=col(i,0.0)*(1.0-0.25*clamp(vD/20.0,0.0,1.0));'+
 'else if(uMode>0.5){float f=floor(l);k=mix(col(i,f),col(i,f+1.0),l-f);}'+
 'else{vec2 p=floor(gl_FragCoord.xy/uPix);float q=mod(p.x+p.y,2.0);k=col(i,floor(l+(q>0.5?0.25:-0.25)+0.5));}'+
 'float al=uAlpha;if(uXf>0.5&&uRgb<0.5&&i>248.5&&i<253.5){vec4 x=uXfer[int(i-248.5)];k=x.rgb;al=x.a;}gl_FragColor=vec4(k*(uKeep>0.5||uDist>3.5?1.0:vS)*uTint,al);}';
const NOTAB=new Array(17).fill(1);
class View{
  constructor(el){/* the camera, renderer and fitting to the screen are the engine's shared 3D view (render/view3d.js); this file builds the world */
    this.V=RabView3D.create({onError:e=>{console.error(e);if(window.UWPage&&UWPage.msg)UWPage.msg('Something went wrong: '+(e.message||e));},parent:el,fixedCanvas:true,pixelRatio:'device',preserve:!!window.UW_TEST,background:0,fov:68,near:.03,far:60});
    /* the Classic / Rabblings options (ui/options.js): all Classic until the player chooses; the panel that shows them is still to be agreed */
    this.HOW=RabOptions.game('underworld',[{k:'view',name:'View',c:'Window',r:'Full screen',why:'Draw the dungeon behind the whole screen, not only in the original\'s window.'},{k:'textures',name:'Pictures',c:'Original',r:'Sharper',why:'Smooth the stair-steps on walls and creatures while keeping hard edges.'},{...RabWeather.OPTION},{...RabSpace.OPTION},{...RabGameLooks.OPTION}],(s,k)=>{this.V.setView({full:s.view==='r'});if(this.look)this.look.show();if(this.onHow)this.onHow(k);});
    this.look=this.V.lookRows(this.HOW,{game:'underworld',/* stone and wood both: what each picture is made of is known (stuff) */});
    this.V.onLook(()=>this.relook());
    this.r=this.V.renderer;this.scene=this.V.scene;this.cam=this.V.camera;this.cam.rotation.order='YXZ';
    this.U={uSh:{value:new THREE.Vector4(5,56,3,-3)},uMode:{value:0},uDist:{value:2},uAmb:{value:Array.from({length:10},()=>new THREE.Vector4(0,0,0,0))},uLut:{value:null},uLU:{value:2},uLO:{value:0.3},uPix:{value:new THREE.Vector2(3,3)},uVoid:{value:0},uTR:{value:0},uTile:{value:new THREE.Vector2(0,0)},uEven:{value:0},uNudge:{value:new THREE.Vector3(0,0,0)},uXfer:{value:Array.from({length:5},()=>new THREE.Vector4(0,0,0,1))}};this.tex=new Map();this.mats=new Map();this.objs=new Map();this.fx=[];this.anim=0;this.ray=new THREE.Raycaster();this.size();addEventListener('resize',()=>this.size());}
  /* in the original's window (Classic, set by classic.js as win {x,y,w,h} in page pixels) the view is drawn only there,
     90 degrees across and as tall as that window is on the 4:3 screen; otherwise across the whole page, as before */
  size(){this.V.fit();const r=this.win;
    const dot=this.dotsOn(),c=this.V.canvas.style;if(this.ratio===undefined)this.ratio=this.r.getPixelRatio();else if(!dot&&this.small)this.r.setPixelRatio(this.ratio);c.imageRendering=dot?'pixelated':'';this.small=dot;
    if(r&&r.w>0&&r.h>0){
      /* with the original's own drawing the things are drawn on its own dots too: the picture is as small as its window was, and blown up */
      if(dot){this.r.setPixelRatio(1);this.r.setSize(r.dots[0],r.dots[1],false);c.width=r.w+'px';c.height=r.h+'px';}else this.r.setSize(r.w,r.h);c.left=r.x+'px';c.top=r.y+'px';
      /* r.lens: the original's lens as shares of its window: centre of view (cx, cy) and focal lengths (fx, fy) */
      /* (three.js keeps pixels square in the 'full' picture of setViewOffset, so a part of it ws wide, stretched to the window, gives fx and fy) */
      const L=r.lens||{cx:.5,cy:.5,fx:.5,fy:.5*r.w/r.h},fx=L.fx*r.w,fy=L.fy*r.h,ws=r.w*fy/fx;this.cam.fov=2*Math.atan(r.h/(2*fy))*180/Math.PI;
      this.cam.setViewOffset(ws,r.h,(.5-L.cx)*ws,(.5-L.cy)*r.h,ws,r.h);this.shear=L.tilt?null:{ws,h:r.h,ox:(.5-L.cx)*ws,oy:(.5-L.cy)*r.h,fy,look:L.look||Math.tan(.465),at:null};}
    else{this.shear=null;this.cam.clearViewOffset();this.cam.fov=innerWidth<innerHeight?80:66;}this.cam.updateProjectionMatrix();
    /* one of the game's pixels on the screen, for the light checker: the window's own, or as if the whole page were the original's 112-row view */
    const dpr=this.r.getPixelRatio(),sz=this.r.getSize(new THREE.Vector2());if(dot)this.U.uPix.value.set(1,1);else if(r&&r.px)this.U.uPix.value.set(r.px[0]*dpr,r.px[1]*dpr);else this.U.uPix.value.set(sz.y/112*dpr,sz.y/112*dpr);}
  use(game){this.g=game;this.G=game.G;this.R=game.R;for(const t of this.tex.values())if(t)t.dispose();   /* missing pictures are kept as null: starting a second game after one had them stopped here */ this.tex.clear();for(const m of this.mats.values())m.dispose();this.mats.clear();this.moving=[];this.lookWas=this.lookKey();}
  /* ---------- pictures ---------- */
  /* a picture as the game's colour numbers (in red); colour 0 is see-through unless the picture is solid */
  image(p){const c=document.createElement('canvas');c.width=p.w;c.height=p.h;const g=c.getContext('2d'),d=g.createImageData(p.w,p.h),a=d.data,pal=this.G.pal;for(let i=0;i<p.px.length&&i<p.w*p.h;i++){const v=p.px[i];if(!v&&!p.solid)continue;if(p.rgb){a[i*4]=pal[v*3];a[i*4+1]=pal[v*3+1];a[i*4+2]=pal[v*3+2];}else a[i*4]=v;a[i*4+3]=255;}g.putImageData(d,0,0);return c;}
  /* the colours of every colour number at every darkness step, from the game's palette and LIGHT.DAT */
  /* seeing things (a mushroom, the potion, a spell), one of three ways at random till it wears off (UW.EXE 0x7DF59, UW2.EXE 0x96F7F): the pictures'
     rows jump about, the colours are another of the game's palettes, or the darkness tables are nonsense */
  seeing(){const P=this.g&&this.g.P,on=!!P&&!P.dead&&((P.trip|0)>0||this.g.on('hallucinate')>0);if(on===!!this.odd)return;if(on){const r=n=>Math.floor(Math.random()*n),o=this.odd={k:r(3),pal:this.G.pals[r(8)]||this.G.pal,a:r(64),b:r(32),warp:new Map()};
      if(o.k===2){const L=this.G.lightmap.slice();for(let i=256;i<4096;i++)L[i]=i&255?r(256):0;for(let i=1;i<16;i++)L[i*256+1]=0;o.map=L;}}else this.odd=null;this.lut();}
  warped(t){const o=this.odd;if(!o||o.k!==0||!t)return t;let w=o.warp.get(t);if(!w){const m=t.h>32?o.a:o.b,px=new Uint8Array(t.w*t.h);for(let y=0;y<t.h;y++){const f=(y&m)*t.w;for(let x=0;x<t.w;x++)px[y*t.w+x]=t.px[f+x];}w={w:t.w,h:t.h,px};o.warp.set(t,w);}return w;}
  lut(){const L=this.odd&&this.odd.map||this.G.lightmap,pal=this.odd&&this.odd.k===1?this.odd.pal:this.G.pal,d=new Uint8Array(256*17*4);for(let l=0;l<17;l++)for(let i=0;i<256;i++){const o=(l*256+i)*4;if(l===16){d[o+3]=255;continue;}const v=L&&L.length>=4096?L[l*256+i]:i,k=L&&L.length>=4096?1:1-l/16;d[o]=pal[v*3]*k;d[o+1]=pal[v*3+1]*k;d[o+2]=pal[v*3+2]*k;d[o+3]=255;}
    if(this.U.uLut.value)this.U.uLut.value.dispose();const t=new THREE.DataTexture(d,256,17,THREE.RGBAFormat);t.magFilter=t.minFilter=THREE.NearestFilter;t.needsUpdate=true;this.U.uLut.value=t;}
  /* how much of its brightness a picture keeps at each darkness step, through the game's own table: 16 steps and black */
  share(px){const L=this.G.lightmap,pal=this.G.pal,n=new Uint32Array(256);for(const v of px)if(v)n[v]++;const lum=c=>pal[c*3]*.3+pal[c*3+1]*.59+pal[c*3+2]*.11,out=[];let all=0;for(let c=1;c<256;c++)all+=n[c]*lum(c);
    for(let l=0;l<16;l++){if(!L||L.length<4096||!all){out.push(1-l/16);continue;}let a=0;for(let c=1;c<256;c++)if(n[c])a+=n[c]*lum(L[l*256+c]);out.push(Math.min(1,a/all));}out.push(0);return out;}
  /* what a wall or floor is made of, for the overlays, by the game's own name for it (string block 10, the words Look says): stone things wear as stone, boards as wood;
     banners, stairs, windows, ice, brass and glowing paths are left alone. No name: the shared guess by its colours */
  stuff(key){const m=/^([wft])(\d+)$/.exec(key);if(!m)return 'auto';const n=+m[2],s=(this.G.text.get(10,m[1]==='f'?510-n:n)||'').toLowerCase();if(!s)return 'auto';
    if(/stair|slope|ladder|window|banner|standard|tapestry|princess|kaleid|glass|glow|guardian|water|lava|substance|ankh|pentagram|ice|brass|gold|silver|carpet|rug|slick|ethereal|space|disk|bullseye|arrow|path|swamp|puddle|stream|nothing|snow/.test(s))return null;
    if(/wood|oak|log/.test(s))return 'wood';return /stone|brick|rock|marble|cavern|stucco|granite|tile|hewn|cave-in|caved|drain|grat|rough|manacle|graffit|sand|dirt|pipe|moss/.test(s)?'stone':'auto';}
  /* which pictures need true colours (texture): the player's style and overlays, as the shared view has them */
  lookKey(){return (this.V.style==='smooth'?'soft':'')+(this.V.wear?'worn':'')||'plain';}
  relook(){const k=this.lookKey();if(this.small!==undefined&&this.dotsOn()!==!!this.small)this.size();if(k===this.lookWas)return;this.lookWas=k;if(!this.g)return;this.use(this.g);if(this.root&&this.g.L)this.level();}
  texture(key,get,solid){let t=this.tex.get(key);if(t!==undefined)return t;const p=get();if(!p||!p.w||!p.px){this.tex.set(key,null);return null;}
    /* Pictures hold the game's colour numbers, which its darkness tables need. Two of the Rabblings looks need true colours
       instead (rgb): overlays painted on walls and floors, and the Smooth style, which blends neighbours. Those are darkened
       by how much of its brightness each picture keeps at each step of the same tables (share). A picture with the see-through colours 249-253
       keeps its numbers, and stays crisp */
    const lk=this.lookKey(),xf=p.px.some(v=>v>248&&v<254);let flows=0;const lo=this.G.uw2?[3,5,8,3]:[16,5,21,3],wa=this.G.uw2?224:48;if(solid)for(const v of p.px)if((v>=lo[0]&&v<lo[0]+8)||(v>=wa&&v<wa+16))flows++;flows=flows>p.px.length*.12;
    const rgb=lk==='soft'||lk==='softworn'?!xf||!!solid:!!(solid&&lk==='worn'&&!flows);
    t=this.V.texture(this.image({w:p.w,h:p.h,px:p.px,solid,rgb}),{mips:rgb&&solid&&(p.w&(p.w-1))===0?THREE.NearestMipmapLinearFilter:false,material:rgb&&solid&&!flows?this.stuff(key):null,name:key,upscale:!rgb&&lk.startsWith('soft')?false:undefined});   /* colour numbers cannot be averaged, so they have no smaller copies: far walls shimmer as in the original */
    t.generateMipmaps=!!(rgb&&solid&&(p.w&(p.w-1))===0);t.wrapS=t.wrapT=solid?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.userData={w:p.w,h:p.h,hx:p.hx,hy:p.hy,rgb,tab:rgb?this.share(p.px):null};
    /* water and lava move by turning part of the colour table round */
    if(flows)this.moving.push({t,p,lo,wa});
    this.tex.set(key,t);return t;}
  cycle(k){for(const m of this.moving){const map=v=>{const [a,n,b,q]=m.lo;if(v>=a&&v<a+n)return a+(v-a+n*99-k)%n;if(v>=b&&v<b+q)return b+(v-b+q*99-k)%q;if(v>=m.wa&&v<m.wa+16){const g=(v-m.wa)&~3;return m.wa+g+((v-m.wa)+k&3);}return v;};
      this.V.repaint(m.t,this.image({w:m.p.w,h:m.p.h,solid:true,rgb:m.t.userData.rgb,px:Uint8Array.from(m.p.px,map)}));}}
  /* A creature takes one darkness for the whole picture, from the light map's whole-square distance between your square and its
     square (the table's step i = isqrt(dx^2 + dy^2), not 2 squares a step as the walls' darkening is measured): on DOSBox the
     second game's seated skeletons one square off (level 49) are step 11, ours were about 10 lit per pixel; over the first game's
     30 pairs this fits better (0.636 to 0.642) and the second game's are the same. Not in the Void (drawn at full colour) and not on
     the second game's lit squares (left to their own light). self.UW_CRITSQ=0 turns it off for tests */
  /* On the second game's lit squares a creature also takes one darkness for its whole picture, but by its true distance, as the
     walls' darkening goes, counted 0.4 square further (fitted, ours): on DOSBox in the castle (level 0 from 32.5, 48.5 facing north)
     a guard 1.66 squares off was step 6 and a woman 2.32 off step 8 (from their brightest green and purple, 77 and 65); lit pixel
     by pixel ours had them at about 5 and 6.5, the whole-square rule at 9 */
  /* The first game gives every flat picture, thing or creature, one darkness by its true distance from your eyes, height counted
     (UW.EXE 0x30AEC-0x30BA0): the light's start + its spread x isqrt((dx >> 5)^2 + (dy >> 5)^2 + (dz >> 5)^2) / 64 + its lead, in 256ths of a
     square, 14 at most; nothing past the light's reach in whole squares */
  flatStep(x,y,z,P,sh){if(this.U.uVoid.value)return -1;const dx=Math.floor(x)-Math.floor(P.x),dy=Math.floor(y)-Math.floor(P.y);if(Math.floor(Math.sqrt(dx*dx+dy*dy)+1e-6)>sh[2])return 16;
    const f=v=>Math.floor(v*256)>>5,/* measured in the map turned to your view, as the program has it: parts of a square are dropped downward there */k=((Math.round(P.yaw/(Math.PI/2))%4)+4)%4,X=x-P.x,Y=y-P.y,a=f([X,-Y,-X,Y][k]),b=f([Y,X,-Y,-X][k]),c=f(z-(P.z+this.eye-10/256));return Math.min(14,sh[0]+Math.max(0,(Math.floor(Math.sqrt(a*a+b*b+c*c))*sh[1]>>6)+sh[3]));}
  /* the darkness of a whole square (kept with each square by the program: with no light 5 where you stand, 11 a square away, 14 two away; the
     second game's are fitted to two places on DOSBox) */
  squareStep(X,Y,P,sh){if(this.U.uVoid.value)return 0;const a=X-Math.floor(P.x),b=Y-Math.floor(P.y),d=Math.floor(Math.sqrt(a*a+b*b)+1e-6);return d>sh[2]?15:Math.min(14,sh[0]+Math.max(0,((this.G.uw2?d<2?6:4*d+2:8*d+3)*sh[1]>>6)+sh[3]));}
  critStep(n,P,sh){if(this.dotsOn())return this.flatStep(n.fx,n.fy,n.fz,P,sh);if(this.U.uVoid.value)return -1;const t=this.g.L.tiles[Math.floor(n.fy)*64+Math.floor(n.fx)];
    if(t&&this.amb(t)){const U=this.U,lev=s=>{const gg=(Math.hypot(n.fx-P.x,n.fy-P.y)+.4+U.uLO.value)/U.uLU.value;if(gg>s.z+.5)return 16;return Math.min(14,s.x+Math.max(0,gg*s.y*.1767767+s.w));};
      const a=U.uAmb.value[this.amb(t)];return Math.round(Math.min(lev(U.uSh.value),a&&a.z>0?lev(a):16));}
    const dx=Math.floor(n.fx)-Math.floor(P.x),dy=Math.floor(n.fy)-Math.floor(P.y),i=Math.floor(Math.sqrt(dx*dx+dy*dy)+1e-6);if(i>sh[2])return 16;return Math.min(14,sh[0]+Math.max(0,(Math.floor(Math.sqrt(128*i*i))*sh[1]>>6)+sh[3]));}
  /* one palette colour by its number */
  indexTex(n){const key='#'+n;let t=this.tex.get(key);if(!t){const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle='rgb('+n+',0,0)';g.fillRect(0,0,4,4);t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;t.userData={w:4,h:4};this.tex.set(key,t);}return t;}
  /* a plain colour, as the palette's nearest colour number */
  colourTex(hex){let t=this.tex.get(hex);if(!t){const r=parseInt(hex.slice(1,3),16),g0=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16),pal=this.G.pal;let best=1,bd=1e9;for(let i=1;i<256;i++){const e=(pal[i*3]-r)**2+(pal[i*3+1]-g0)**2+(pal[i*3+2]-b)**2;if(e<bd){bd=e;best=i;}}
    const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle='rgb('+best+',0,0)';g.fillRect(0,0,4,4);t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;t.userData={w:4,h:4};this.tex.set(hex,t);}return t;}
  mat(t,o){o=o||{};const k=o.own?null:t.uuid+(o.two?'2':'')+(o.glow||'');if(k&&this.mats.has(k))return this.mats.get(k);
    const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:Object.assign({map:{value:t},uTint:{value:new THREE.Color(1,1,1)},uAlpha:{value:1},uGlow:{value:o.glow||0},uKeep:{value:o.keep||0},uXf:{value:o.xf||0},uCl:{value:-1},uBill:{value:new THREE.Vector2(0,0)}},this.U),side:o.two?THREE.DoubleSide:THREE.FrontSide,transparent:!!o.see||!!o.xf});m.uniforms.uRgb={get value(){const q=m.uniforms.map.value;return q&&q.userData.rgb?1:0;}};m.uniforms.uTab={get value(){const q=m.uniforms.map.value;return q&&q.userData.tab||NOTAB;}};if(k)this.mats.set(k,m);return m;}
  geo(tris){const g=new THREE.BufferGeometry(),n=tris.p.length/3;g.setAttribute('position',new THREE.Float32BufferAttribute(tris.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(tris.u,2));g.setAttribute('ad',new THREE.Float32BufferAttribute(tris.a||new Array(n).fill(0),1));g.setAttribute('sh',new THREE.Float32BufferAttribute(tris.s,1));g.setAttribute('lt',new THREE.Float32BufferAttribute(tris.l||new Array(n).fill(0),1));return g;}
  quad(q,pts,uvs,sh,lt){for(const i of [0,1,2,0,2,3]){const [x,y,z]=pts[i];q.p.push(x,z,-y);q.u.push(uvs[i][0],uvs[i][1]);q.s.push(sh);q.l.push(lt||0);}}
  /* which light a square has of its own: UW2 marks squares as lit and says how bright by level */
  amb(t){if(!this.G.uw2)return 0;const v=this.G.files.get('DATA/DL.DAT')?this.G.files.get('DATA/DL.DAT')[this.g.no]:0;return v>=10?(t.light?0:v-9):(t.light?v+1:0);}
  /* ---------- the level ---------- */
  /* light as the original works it out, read from its own code (UW.EXE, the overlay at 6756:0000 that loads a row of SHADES.DAT, and
     the table builder at linear 2CF00 in memory): for each light, steps i = 0..15 of distance get darkness
     start + max(0, isqrt(128 i^2) x shading / 64 + lead), at most 14, and 15 (black) past the light's reach; a 33 x 17 map round the
     player then takes, for each cell, the step of its distance isqrt(dx^2 + dy^2). In ours (the shader's lev()) a step of that
     table is 2 squares and the distance is counted from 0.3 square further back than the eye: both measured, not read (over the
     seven light pictures of the earlier passes, both corridors: 9.7 steps off in all, against 12.4 for the old fitted numbers, and
     now with every light's own numbers from the file). Shown through the game's LIGHT.DAT darkening maps */
  shades(){if(this.sh)return this.sh;const w=this.R.world||{},b=this.G.shades;let l=w.shades;
    /* each 12-byte row: shading, start, lead, reach, then 16 and 16 (no light, a candle) or 15 (brighter). The last two (kept by the
       original at DS:0549 and DS:0547) are the darkness steps from which its drawing routines switch to the small 16-pixel pictures
       and to another drawer: only at the darkest steps, so nothing shows of it and ours does not copy it */
    if(!l&&b)l=Array.from({length:8},(_,i)=>{const o=i*12,s16=v=>v>32767?v-65536:v;return [b[o+2]&15,b[o],b[o+6]|b[o+7]<<8,s16(b[o+4]|b[o+5]<<8),b.length>=o+12?(b[o+10]|b[o+11]<<8):16];});
    if(!l)l=[[5,56,3,-3,16],[4,46,3,-3,16],[2,39,4,-2,15],[1,30,4,0,15],[0,28,5,0,15],[0,21,6,0,15],[0,18,7,0,15],[0,18,7,0,15]];l=l.map(x=>x.slice());
    return this.sh=l.map(x=>[x[0],x[1],x[2],x[3]||0,x[4]===undefined?16:x[4]]);}
  /* The second game's see-through colours (palette 249-252 in some creatures' colour lists, as the Talorids' ring): the original
     draws such a pixel as XFER.DAT's colour for the one behind it (a table of 256 for each: 249 reddens, 250 greens, 251 blues, 252
     lightens; 253, the shadow, the fifth table, about halves). 253 is drawn so only in the creatures that use 249-252 (the ice golem's
     dark outline is solid in the original, DOSBox level 24; ours' checker showed dots); in the others it stays ours' checker. Ours lays each over what is behind as the
     nearest blend, result = a x behind + b, a and b fitted to the table over the whole palette (within 9-18 of 255 per channel):
     drawn as colour b / (1 - a) at cover 1 - a. On DOSBox (pair 20, level 33) the Talorid's ring is a dark see-through red and blue
     over the dark hall; ours drew it at full cyan and violet */
  xfer(){const X=this.G.uw2&&this.G.files.get('DATA/XFER.DAT'),p=this.G.pals[0];if(!X||X.length<1280)return null;const out=[];
    for(let k=0;k<5;k++){let n=0;const sb=[0,0,0],sr=[0,0,0],sbb=[0,0,0],sbr=[0,0,0];
      for(let c=1;c<248;c++){const r=X[k*256+c];n++;for(let h=0;h<3;h++){const b=p[c*3+h],v=p[r*3+h];sb[h]+=b;sr[h]+=v;sbb[h]+=b*b;sbr[h]+=b*v;}}
      const a=[0,1,2].map(h=>(sbr[h]-sb[h]*sr[h]/n)/(sbb[h]-sb[h]*sb[h]/n)).reduce((x,y)=>x+y)/3,al=Math.min(.99,Math.max(0,a)),b=[0,1,2].map(h=>(sr[h]-al*sb[h])/n);
      out.push(new THREE.Vector4(...b.map(v=>Math.min(1,Math.max(0,v/(1-al)/255))),1-al));}return out;}
  level(){this.clearLevel();const g=this.g,L=g.L,S=this.shades();this.lut();{const x=this.xfer();if(x)this.U.uXfer.value=x;}this.U.uAmb.value.forEach(v=>v.set(0,0,0,0));
    this.root=new THREE.Group();this.scene.add(this.root);this.things=new THREE.Group();this.scene.add(this.things);this.walls();this.sync();}
  clearLevel(){for(const k of ['root','things'])if(this[k]){this.scene.remove(this[k]);this[k].traverse(o=>{if(o.geometry)o.geometry.dispose();});}this.objs.clear();for(const f of this.fx)this.scene.remove(f.m);this.fx=[];}
  walls(){const g=this.g,L=g.L,G=this.G;for(const c of this.root.children.slice()){this.root.remove(c);c.geometry.dispose();}const by=new Map();
    for(const f of g.w.faces()){const key=(f.kind==='w'?'w':'f')+f.tex;let q=by.get(key);if(!q)by.set(key,q={p:[],u:[],s:[],l:[],info:[],kind:f.kind,tex:f.tex});const am=this.amb(L.tiles[f.ty*64+f.tx]);this.quad(q,f.p,f.uv,f.sh,am);q.info.push(f);}
    for(const [key,q] of by){const src=q.kind==='w'?G.walls:G.floors,t=this.texture((G.uw2?'t':key[0])+q.tex,()=>src[q.tex],true);if(!t)continue;const m=new THREE.Mesh(this.geo(q),this.mat(t));m.userData.faces=q.info;m.frustumCulled=false;this.root.add(m);}}
  /* ---------- things ---------- */
  sync(){if(!this.things)return;const g=this.g,live=new Set();
    g.L.tiles.forEach((t,k)=>{for(const o of t.list){if(!this.shows(o))continue;live.add(o);const sig=this.sig(o);let v=this.objs.get(o);if(!v||v.sig!==sig){if(v)this.dropObj(o,v);v=this.make(o,t,k&63,k>>6);if(!v)continue;v.sig=sig;v.g.userData.o=o;v.g.traverse(m=>{if(m.isMesh&&!m.userData.bill)m.layers.enable(1);});this.things.add(v.g);this.objs.set(o,v);}}});
    for(const [o,v] of this.objs)if(!live.has(o)){this.dropObj(o,v);this.objs.delete(o);}}
  dropObj(o,v){this.things.remove(v.g);v.g.traverse(m=>{if(m.geometry&&m.geometry!==this.plane)m.geometry.dispose();if(m.userData.own)m.material.dispose();});}
  shows(o){if(o.npc)return true;if((o.id>=384&&o.id<448)||o.id===288||o.id===271||o.id===461||o.id===462||o.id===365)return !!o.ward;return !o.invis||(o.id>=366&&o.id<368);}
  sig(o){const h=this.g.picHold&&this.g.picHold.get(o);return o.npc?'n'+o.id:[o.id,o.tx,o.ty,o.x,o.y,o.z,o.heading,o.tex,o.owner,o.flags,h?'h'+h.id+'.'+h.flags+'.'+h.tex:''].join();}
  billboard(t,o){if(!this.plane){this.plane=this.geo({p:[-.5,0,0,.5,0,0,.5,1,0,-.5,0,0,.5,1,0,-.5,1,0],u:[0,0,1,0,1,1,0,0,1,1,0,1],s:[1,1,1,1,1,1]});}const m=new THREE.Mesh(this.plane,this.mat(t,{own:true,two:true,glow:o&&o.glow,see:o&&o.see,xf:o&&o.xf}));m.userData.own=true;m.userData.bill=true;/* flat pictures stand on whole dots in the originals, polygons cover every dot they touch: between the two a part of a dot (fitted on DOSBox) */m.onBeforeRender=()=>{const u=m.material.uniforms;if(u&&u.uBill){if(!this.small)u.uBill.value.set(0,0);else if(this.G.uw2)u.uBill.value.set(0,.85/63);else u.uBill.value.set(.5/86,.6/56);}};return m;}
  /* the first game draws every flat picture, things and creatures alike, 4/256 of a square wide and 5/256 high to the dot (the numbers at
     4723:B0C0 that its scaler at UW.EXE 0x108B3 multiplies by), so 64 dots to a square across and 51.2 up */
  setPic(m,t,flip,px){px=px||PX;const py=this.G.uw2&&px!==64?px:51.2;if(!this.G.uw2)px=64;m.material.uniforms.map.value=t;const d=t.userData,w=d.w/px,h=d.h/py;m.scale.set(flip?-w:w,h,1);m.userData.lift=d.hy!==undefined?-(d.h-d.hy)/py:0;m.userData.shift=d.hx!==undefined?(d.w/2-d.hx)/px:0;}
  make(o,t,tx,ty){const G=this.G,R=this.R,g=new THREE.Group(),x=tx+(o.x+.5)/8,y=ty+(o.y+.5)/8,z=o.z/32,am=this.amb(t);g.position.copy(V(x,y,z));
    const v={g,o};
    if(o.npc){const c=G.crit.get(o.id-64);if(!c)return null;const f=this.critTex(o,c.anim('idle',0)[0]);if(!f)return null;const m=this.billboard(f,c.xf?{xf:1}:undefined);this.setPic(m,f,false,self.UW_CPX||CPX);g.add(m);v.npc=c;v.m=m;return v;}
    if(o.id>=320&&o.id<336)return this.door(o,t,tx,ty,v,am);
    if(o.id===366||o.id===367||o.id===358||o.id===353||o.id===354||(o.id>=368&&o.id<384))return this.decal(o,tx,ty,v,am);
    const md=R.model.get(o.id);if(md&&G.models[md.model]&&G.models[md.model].faces.length)return this.shape(o,md,v,t,am);
    if(o.id>=448&&o.id<464){const a=G.obj.anims[o.id-448];if(!a||!a.count)return null;const pic=k=>this.texture('an'+(a.start+k),()=>G.gr('ANIMO')[a.start+k]);const p=pic(0);if(!p)return null;const m=this.billboard(p,{glow:.7});this.setPic(m,p);g.add(m);v.m=m;v.cycle=[a.count,pic];return v;}
    /* a thing whose height is a little under the floor of its square (the levels have many, two or three steps down) stands
       on that floor, as the original draws it: otherwise the floor and the step in front of it would hide its lower part */
    const fl=g.position.y,fh=this.g.w.floorH(x,y);if(fh<4&&fh>fl&&fh-fl<.25)g.position.y=fh;
    const id=o.ward?232:o.id,p=this.texture('ob'+id,()=>G.gr('OBJECTS')[id]);if(!p)return null;const l=R.light.get(o.id),m=this.billboard(p,{glow:l&&l.on?.9:o.ward?.7:0});this.setPic(m,p);g.add(m);v.m=m;return v;}
  critTex(o,f){const c=this.G.crit.get(o.id-64);return this.texture('cr'+o.id+'_'+f,()=>{const p=c.frame(f);return p&&p.w?p:null;});}
  /* flat pictures on walls: heading says which way the wall lies */
  decal(o,tx,ty,v,am){/* a used switch held at its old picture until you move (Classic, as the original) */{const h=this.g.picHold&&this.g.picHold.get(o);if(h)o=Object.assign(Object.create(o),h);}const G=this.G,big=o.id===366||o.id===367;let t,w=.25,h=.25;
    if(big){const n=this.g.L.tex.walls[o.owner];t=this.texture((G.uw2?'t':'w')+n+'d',()=>G.walls[n]);w=h=1;}
    else if(o.id===358)t=this.texture('tm'+(20+(o.tex&7)),()=>G.gr('TMOBJ')[20+(o.tex&7)]);else if(o.id===353||o.id===354){const n=(o.id===353?4:12)+(o.flags&7);t=this.texture('tm'+n,()=>G.gr('TMOBJ')[n]);}else t=this.texture('tf'+(o.id&15),()=>G.gr('TMFLAT')[o.id&15]);
    if(!t)return null;/* along the wall a small picture sits a sixteenth of a square to the right (as you face it) of (n + .5)/8: measured on DOSBox on the
       first level, a chain at 4 on an east wall and a lever at 3 on a south wall at n/8, a button at 3 on a north wall and writings at 3 and 5
       on west walls at (n + 1)/8 */
    const edge=n=>n<=0?.004:n>=7?.996:(n+.5)/8,a=-o.heading*Math.PI/4;const cx=big?(o.heading&2?edge(o.x):o.heading&1?(o.x+.5)/8:.5):edge(o.x),cy=big?(o.heading&2?.5:o.heading&1?(o.y+.5)/8:edge(o.y)):edge(o.y);
    const q={p:[],u:[],s:[],l:[]};this.quad(q,[[-w/2,0,0],[w/2,0,0],[w/2,0,h],[-w/2,0,h]],[[0,0],[1,0],[1,1],[0,1]],.95,am);const m=new THREE.Mesh(this.geo(q),this.mat(t,{two:true,own:big&&!G.uw2}));m.position.set(big?0:G.uw2?.03125:.0625,0,0);   /* the second game's small pictures sit half as far over: a thirty-second (DOSBox, level 24, the lever 915 and the writing over it from 1.3 squares: ours was 2 pixels right) */if(big){if(!G.uw2)v.flat=[tx+cx,ty+cy,m];const A=(f=>[tx+cx+f*Math.cos(a)/2,ty+cy+f*Math.sin(a)/2]);v.patch={a:A(-1),b:A(1),z:o.z/8,m,tex:G.walls[this.g.L.tex.walls[o.owner]]};}m.rotation.y=0;v.g.position.copy(V(tx+cx,ty+cy,o.z/32));v.g.rotation.y=a;
    /* a small picture's foot is at its height (the original: the chain, a button and a writing on the first level were drawn
       about 0.06 of a square higher than ours, which hung them from 0.06 above their height) */
    /* stand a hair off the wall, on the player's side */
    /* a wall patch (366, 367) a little nearer the wall than the small pictures, so a writing on a patched wall shows (level 24 of the second game: the writing 901 over the lever 915 was hidden behind the patch 739) */const n=big?.008:.014;v.g.position.x-=Math.sin(o.heading*Math.PI/4)*n;v.g.position.z+=Math.cos(o.heading*Math.PI/4)*n;v.g.add(m);return v;}
  /* plain faces take the thing's one darkness and their own added steps (UW.EXE 0x11E0D, 0xCC37) */
  plain(v,m,jamb){m.onBeforeRender=()=>{const u=m.material.uniforms,c=this.small&&v.step!==undefined?jamb&&v.jamb!==undefined?v.jamb:v.step:-1;if(u.uCl)u.uCl.value=c;m.material.uniformsNeedUpdate=true;};v.plain=1;return m;}
  shape(o,md,v,t,am){const G=this.G,M=G.models[md.model],cols=md.colours||['#806040'],by=new Map(),TOPZ=4-o.z/32;let top=Math.max(.1,...M.faces.flatMap(f=>f.p.map(p=>isNaN(p[2])?0:p[2])));
    let pic=null;if(md.picture){const n=md.picture[1]+(o.id===352?(o.tex&3):o.id===356||o.id===357||o.id===355||o.id===361?(o.tex&63):0);if(o.id===356&&(o.tex&63)>=2){const f=G.uw2?this.g.L.tex.walls[(o.tex&63)-2]:this.g.L.tex.floors[(o.tex&63)-2];pic=this.texture((G.uw2?'t':'f')+f,()=>G.floors[f],true);}else pic=this.texture('tm'+n,()=>G.gr('TMOBJ')[n]);}
    const tri=(key,mat)=>{let q=by.get(key);if(!q)by.set(key,q={p:[],u:[],s:[],l:[],a:[],mat});return q;};
    if(o.id===352){/* a pillar: four sides up to the roof */const r=.0625,q=tri('p',this.mat(pic||this.colourTex(cols[0]),{two:true}));[[-r,-r,r,-r],[r,-r,r,r],[r,r,-r,r],[-r,r,-r,-r]].forEach(([a,b,c,d],i)=>this.quad(q,[[a,b,0],[c,d,0],[c,d,TOPZ],[a,b,TOPZ]],[[0,0],[1,0],[1,TOPZ*4],[0,TOPZ*4]],i%2?.8:.95,am));if(pic)pic.wrapT=THREE.RepeatWrapping;}
    else{/* trim lies on the faces it is drawn over: a hair further out, so the card shows it as the program's order does */const trim=M.faces.some(f=>f.sv),n3=M.faces.reduce((t,f)=>t+f.p.length,0),mid=[0,1,2].map(i=>M.faces.reduce((t,f)=>t+f.p.reduce((u,a)=>u+(a[i]||0),0),0)/n3);
      for(const f of M.faces){const nudge=trim&&!f.sv?1.006:1,p=f.p.map(a=>[mid[0]+(a[0]-mid[0])*nudge,mid[1]+(a[1]-mid[1])*nudge,isNaN(a[2])?TOPZ:mid[2]+(a[2]-mid[2])*nudge]);if(p.length<3)continue;
        const ux=p[1][0]-p[0][0],uy=p[1][1]-p[0][1],uz=p[1][2]-p[0][2],vx=p[2][0]-p[0][0],vy=p[2][1]-p[0][1],vz=p[2][2]-p[0][2];const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,nl=Math.hypot(nx,ny,nz)||1,sh=.72+.28*Math.abs(nz/nl)-.1*Math.abs(nx/nl);
        const use=f.uv&&pic,q=use?tri('t',this.mat(pic,{two:true})):o.id===360&&G.uw2?tri('g'+f.ci,this.mat(this.indexTex(82),{two:true})):tri('c'+((f.ci||0)%cols.length),this.mat(this.colourTex(cols[(f.ci||0)%cols.length]),{two:true}));
        /* most faces are simple; a chest's rim is a hollow shape (ours filled it in), so those with more than four corners are cut up properly */
        let cut=[];if(p.length<5)for(let i=1;i<p.length-1;i++)cut.push([0,i,i+1]);else{const ax=Math.abs(nx)>=Math.abs(ny)&&Math.abs(nx)>=Math.abs(nz)?[1,2]:Math.abs(ny)>=Math.abs(nz)?[0,2]:[0,1];const pl=p.map(a=>new THREE.Vector2(a[ax[0]],a[ax[1]]));if(THREE.ShapeUtils.isClockWise(pl)){const n=p.length;cut=THREE.ShapeUtils.triangulateShape(pl.slice().reverse(),[]).map(t=>t.map(i=>n-1-i));}else cut=THREE.ShapeUtils.triangulateShape(pl,[]);if(!cut.length)for(let i=1;i<p.length-1;i++)cut.push([0,i,i+1]);}
        for(const tri3 of cut)for(const k of tri3){q.p.push(p[k][0],p[k][2],-p[k][1]);const uv=use?f.uv[k]:[.5,.5];q.u.push(uv[0],use?1-uv[1]:.5);q.s.push(sh);q.l.push(am);q.a.push(use?0:f.sv?f.sv[k]:f.shade||0);}}
      }
    for(const [k,q] of by){const m=new THREE.Mesh(this.geo(q),q.mat);if(k[0]==='c')this.plain(v,m);if(k[0]==='g')(v.gem=v.gem||[]).push([+k.slice(1),m]);v.g.add(m);}if(v.gem){this.gemV=v;this.gemPaint();}
    /* a moongate. In the second game (the Ethereal Void's gates) it is solid, in the palette colour its link field names (link & 255:
       90 purple, 33 red, 79 blue, 16 yellow...), and shaded by the level's light like any thing, not drawn at full colour as the Void's
       floors and walls are: on DOSBox the purple gate 1.3 squares off (level 65, 29, 12) is colours 91-93, LIGHT.DAT's colour 90 at
       steps 2-5 in the checker, as ours now (its faces take no shading of their own: the colour is LIGHT.DAT's alone). Ours drew it as a see-through white glow. The first game's gates are the same (DOSBox, level 9: the gate at 32, 58, link 708, solid in colour 196, blue, shaded to
       48, 89, 166 at about two squares; the one at 19, 58, link 692, colour 180, red); ours had drawn them as a see-through glow */
    if(o.id===346){const gc=o.link&255;v.g.children.forEach(c=>{c.material=gc?this.mat(this.indexTex(gc),{own:true,two:true,keep:1}):this.mat(this.colourTex(cols[0]),{own:true,two:true,glow:.9,see:true});if(!gc)c.material.uniforms.uAlpha.value=.55;c.userData.own=true;});}
    /* bridges lie square with the map; the rest turn with their heading */
    if(o.id===356){v.g.position.copy(V(Math.floor(o.tx)+(o.heading&2?.5:.4375),o.ty+(o.heading&2?.5:.4375),o.z/32));}
    v.g.rotation.y=-o.heading*Math.PI/4;return v;}
  /* doors as the program draws them (UW.EXE 0x2FC26, the same in the second game): its own model 1 for the frame (a slab 1/32 of a square thick,
     the wall's picture on both sides, plain jambs), model 14 for a door's leaf and 15 for a secret one (a box as thick, the door's whole picture
     with its dark border, hung on the frame's edge), model 12 for a portcullis; all stand where the thing does and turn with its heading.
     Ours had built frames and bars by eye */
  door(o,t,tx,ty,v,am){const G=this.G,L=this.g.L,k=o.id&7,open=o.id>=328,wt=L.tex.walls[t.wtex],wall=this.texture((G.uw2?'t':'w')+wt,()=>G.walls[wt],true),z=(o.z-this.g.doorUp(o,t))/32,H=.8125,top=4-z;
    v.g.position.copy(V(tx+(o.x+.5)/8,ty+(o.y+.5)/8,z));v.g.rotation.y=-o.heading*Math.PI/4;
    const part=(M,to,pic,colour,uv,jamb)=>{const F={p:[],u:[],s:[],l:[]},J={p:[],u:[],s:[],l:[],a:[]};
      const low=this.detail===0&&this.dotsOn();for(const f of M.faces){const pi=f.uv&&!low,q=pi?F:J;for(const n of [0,1,2,0,2,3]){const c=f.p[n],zz=isNaN(c[2])?(to===v.g?top:H):c[2],w=pi?uv(f.uv[n],c[0],zz):[.5,.5];q.p.push(c[0],zz,-c[1]);q.u.push(w[0],w[1]);q.s.push(pi?.94:.7);q.l.push(am);if(!pi)q.a.push(f.sv?f.sv[n]:(f.shade&255)+(G.uw2&&f.uv&&to===v.g?3:0));}}
      if(F.p.length)to.add(new THREE.Mesh(this.geo(F),this.mat(pic,{two:true})));if(J.p.length)to.add(this.plain(v,new THREE.Mesh(this.geo(J),this.mat(this.indexTex(colour),{two:true})),jamb));};
    /* the jambs take the colour of the wall picture's first dot (UW.EXE 0x2F5C7) */part(G.models[1],v.g,wall,G.wallPlain[wt],(w,x,h)=>[x+.4375,z+h],true);
    const leaf=new THREE.Group();
    if(k===6){part(G.models[12],leaf,null,G.models[12].colours[0]);/* (the jambs are drawn over the bars' ends) */leaf.scale.x=.965;leaf.position.x=.0625*.035;v.lift=true;}
    else{const n=L.tex.doors[k],dt=k===7?wall:this.texture('dr'+n,()=>G.gr('DOORS')[n],true);part(G.models[k===7?15:14],leaf,dt||this.colourTex('#6a4a2c'),k===7?G.wallPlain[wt]:G.models[14].colours[0],k===7?(w,x,h)=>[w[0],z+h]:w=>[w[0],1-w[1]]);
      /* it hangs on the frame's edge, a hair in from the frame's faces, and always swings to the same side whichever way it is opened from */
      leaf.position.x=-.1875;v.swing=true;}
    v.leaf=leaf;v.g.add(leaf);/* its foot a hair into the floor: no line of what lies behind shows under it */v.g.traverse(m=>{const a=m.geometry&&m.geometry.attributes.position;if(!a)return;for(let i=0;i<a.count;i++)if(Math.abs(a.getY(i))<.002)a.setY(i,-.004);a.needsUpdate=true;});v.turn=open?1:0;v.open=open;const was=o.shown;v.turn=o.swing&&was!==undefined?(open?0:1):open?1:0;o.shown=open;this.pose(v);return v;}
  /* an open door has turned five steps of 22.5 degrees and an open portcullis has risen four steps of 48/256 (the thing's own flags count them) */
  pose(v){if(v.lift)v.leaf.position.y=v.turn*.75;else v.leaf.rotation.y=(v.o.doordir?-1:1)*v.turn*Math.PI*.625;}
  /* the great blackrock gem's colours (UW2.EXE 0x31392, its clock 512 steps a second): a face with its key gem in it is 77, the one that is lit now 79, the
     rest 82, and the narrow faces between go to and fro over 83-86, a step every eighth of a second; with all eight in, the eight
     change between 76 and 79 by turns every quarter and the rest are 80 */
  gemPaint(){const v=this.gemV,g=this.g;if(!v||!g||!v.gem)return;const f=g.gemFaces()&255,lit=(g.P.vars[6]|0)&7,t=Math.floor(this.anim*8),all=f===255,a=t&7;
    for(const [ci,m] of v.gem){const k=ci<3?ci:ci>=12&&ci<=16?ci-9:-1,c=k<0?(all?80:83+(a>3?7-a:a)):all?76+(k+(t>>1)&1)*3:f>>k&1?77:lit===k?79:82;if(m.userData.c!==c){m.userData.c=c;m.material=this.mat(this.indexTex(c),{two:true});}}}
  /* ---------- flashes and flying things ---------- */
  spark(kind,x,y,z,n){const G=this.G;const id={blood:0,fire:2,lightning:5,magic:7,hit:3,splash:6,ice:5,rock:3}[kind]??3,a=G.obj.anims[id];if(!a||!a.count)return;const pic=k=>this.texture('an'+(a.start+k),()=>G.gr('ANIMO')[a.start+k]),p=pic(0);if(!p)return;const m=this.billboard(p,{glow:kind==='blood'||kind==='hit'?0:.95});this.setPic(m,p);m.position.copy(V(x,y,z-.1));this.scene.add(m);this.fx.push({m,t:0,n:a.count,pic});}
  shotPic(s){const G=this.G;if(s.picture==='object')return this.texture('ob'+s.id,()=>G.gr('OBJECTS')[s.id]);const id={fire:20,lightning:21,magic:23,ice:22}[s.picture]||20;return this.texture('ob'+id,()=>G.gr('OBJECTS')[id]);}
  frame(dt){const g=this.g,P=g&&g.P;if(!P||!this.root)return;this.anim+=dt;if(this.gemV){if(this.gemV.g.parent)this.gemPaint();else this.gemV=null;}const k=Math.floor(this.anim*5);if(k!==this.k){this.k=k;this.cycle(k);}
    const M=this.R.movement,bob=P.air||P.swimming?0:Math.sin((P.walk||0)*Math.PI*2/.75)*.012;let eye=M.eye_height+bob;if(P.swimming)eye=(this.G.uw2?.3:.3125)+Math.sin(this.anim*2)*.03;   /* swimming: the first game's eye 0.3125 of a square up, its ten 256ths counted (fitted to the dot on DOSBox at three moments in the first level's water channel: 65 to 75 and ten); the second's 0.3 (fitted the same way: a step into the lake on its third level, 24.5, 25.5 facing south; ours had 0.2) */this.eye=this.eye===undefined?eye:this.eye+(eye-this.eye)*Math.min(1,10*dt);
    const sv=this.vision;if(sv&&(sv.seconds-=dt)<=0)this.vision=null;   /* a crystal ball's vision of a far place (special trap 2) */
    if(this.vision){this.cam.position.copy(V(sv.x,sv.y,Math.min(3.95,sv.z)));this.cam.rotation.set(0,-sv.yaw,0);}else{    const dots=this.dotsOn(),lean=dots?8/256:0;   /* the first game's eye stands 8/256 of a square to the left of your middle (raster.js) */
      this.cam.position.copy(V(P.x-Math.cos(P.yaw)*lean,P.y+Math.sin(P.yaw)*lean,Math.min(3.95,P.z+this.eye)));
      /* In the original's window the original does not tilt the eye to look up or down: it slides the picture (the horizon moves
         about 9 of its pixels a key press, 36 at most in both games, straight lines stay upright). So there the camera stays level and the centre of view moves. */
      const sh=this.shear;if(sh){const off=sh.oy-sh.fy*sh.look*(P.pitch/.465);if(sh.at!==off){sh.at=off;this.cam.setViewOffset(sh.ws,sh.h,sh.ox,off,sh.ws,sh.h);this.cam.updateProjectionMatrix();}}
      this.cam.rotation.set(sh?0:P.pitch,-P.yaw,dots?0:(this.shake||0)*(Math.random()-.5));if(dots&&this.shake)this.cam.rotation.x+=this.shake*.4*(Math.random()-.5);}if(this.shake>0)this.shake=Math.max(0,this.shake-dt*.3);
    const here=g.L&&g.L.tiles[Math.floor(P.y)*64+Math.floor(P.x)],lv=here?this.amb(here):0,voidL=this.G.uw2&&g.no>=64&&g.no<72,sh=this.shades()[Math.max(0,Math.min(7,Math.max(g.light(),voidL?lv:lv-1,!this.G.uw2&&g.no===8?3:0)))];   /* the second game lights the whole view by the square you stand in */
    /* the first game's Void: its walls and floors are not darkened (below), and its things (the gates) are shaded as by light 3 with no
       light of your own (DOSBox, level 9 from 31.4, 58.5 facing east: the blue gate 1.1 squares off is mostly colour 199, as ours at
       light 3; ours at no light gave 204) */
    /* ...and in its Ethereal Void by the level's whole light (DL.DAT 14: light 5, whose reach is 6 squares): on DOSBox (level 65 at 30.5,
       11.5 facing north, no light of your own) the raised square 6 squares ahead shows and from 7 squares it does not, where ours,
       a light lower, stopped at 5; the purple gate 2 squares off is as bright as light 5 makes it, too */this.U.uSh.value.set(sh[0],sh[1],sh[2],sh[3]);
    /* The first game's Ethereal Void (its ninth level) is not darkened: every square within the light's reach (no light: 3 squares;
       a lantern: 5), counted from your square to the square drawn as whole squares (isqrt(dx^2 + dy^2), as the original's light map),
       is drawn at full brightness, and nothing past it (a face on a square's edge counts with the square beyond it, as there). Measured on DOSBox: ours drew the Void about five times too dark, and
       a floor patch shows up all at once when you step to within 3 squares of it (whole, at full colour), 5 with a lantern. */
    this.U.uVoid.value=(!this.G.uw2&&g.no===8)||(this.G.uw2&&g.no>=64&&g.no<72)?1:0;   /* the second game's Ethereal Void (world 8) too: its colours matched ours unshaded on DOSBox (the near floor 245,131,18
       against 244,129,17; ours drew it at about half that); its reach is the brighter of your light's and the level's (measured: 6 squares on level 65 with no light, above) */
    /* The light's reach (the row's fourth number) counts whole squares the same way everywhere: past it, black.
       Before, the reach was 2 squares a step, as the darkening is (fitted), so with no light ours showed a dim corridor out to
       6.7 squares where the original is black past the third square; over the 30 first-game pairs this rule fits better in
       every one (mean difference 7.24 to 6.80) and leaves the darkening inside the reach as it was. (this.squareReach: tests) */
    this.U.uTR.value=(this.squareReach??true)?1:0;   /* the second game too (same light code): over its 26 pairs no worse, the lava hall on level 34 nearer the original (11.9 to 9.8) */this.U.uTile.value.set(Math.floor(P.x),Math.floor(P.y));
    const reach=this.U.uMode.value>1.5?30:Math.max((sh[2]+.5)*this.U.uLU.value-this.U.uLO.value,...this.U.uAmb.value.map(v=>v.z?9:0))+1.5,yaw=-P.yaw;
    const dots1=this.dotsOn();for(const [o,v] of this.objs){if(v.npc){const n=o,d=Math.hypot(n.fx-P.x,n.fy-P.y);v.g.visible=d<reach;if(!v.g.visible)continue;const a=Math.atan2(P.x-n.fx,P.y-n.fy),rel=(((n.face||0)-a)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);let view=Math.round(rel/(Math.PI/4))&7;const act=n.act==='dying'?'die':/^attack/.test(n.act)?n.act:n.act;if(act!=='idle'&&act!=='walk')view=0;
        const l=v.npc.anim(act,view);let i=n.act==='dying'?Math.min(l.length-1,Math.floor(n.t*4.5)):n.cast?Math.min(l.length-1,n.cast.c)/* a spell or throw: one picture a turn, as a swing */:/^attack/.test(n.act)?(this.G.uw2&&n.swing!==undefined?Math.min(l.length-1,n.swing)/* the second game: one picture a turn of the swing (UW2.EXE 0x1ADDC) */:Math.min(l.length-1,Math.floor(n.t/.7*l.length))):Math.floor(this.anim*(act==='walk'?7:2.5)+(n.i||0))%l.length;
        const t=this.critTex(n,l[i])||this.critTex(n,l[0]);if(t)this.setPic(v.m,t,false,self.UW_CPX||CPX);v.g.position.copy(V(n.fx,n.fy,n.fz));v.m.rotation.y=yaw;v.m.position.set(Math.cos(yaw)*v.m.userData.shift,v.m.userData.lift,-Math.sin(yaw)*v.m.userData.shift);const c=v.m.material.uniforms.uTint.value;n.hurt>0?c.setRGB(1.8,.6,.6):n.held>0?c.setRGB(.7,.8,1.5):c.setRGB(1,1,1);v.m.material.uniforms.uGlow.value=0;v.m.material.uniforms.uCl.value=self.UW_CRITSQ===0?-1:this.critStep(n,P,sh);continue;}   /* creatures take the same light as the walls round them (a creature on a lit square of the second game used to glow; the original draws it as dim as its walls, compared on DOSBox) */
      const d=Math.hypot(v.g.position.x-P.x,-v.g.position.z-P.y);v.g.visible=d<reach;if(!v.g.visible)continue;
      /* A whole-wall picture (366/367, the first game) takes one darkness, from the distance between the eye and its middle with a pull-back of 0.12
         square instead of the walls' 0.3: on DOSBox the patch of big blocks round the banner on level 5 (38, 26) is drawn brighter than the wall
         round it, about step 6.6 from 0.8 square and 10 from 1.5 (ours, darkened as a wall, 8 and 11); 0.12 fits both */
      if(v.flat){const [fx,fy,fm]=v.flat,u=fm.material.uniforms;if(this.U.uVoid.value)u.uCl.value=-1;else{const g=(Math.hypot(fx-P.x,fy-P.y)+.12)/this.U.uLU.value;u.uCl.value=g>sh[2]+.5?16:Math.min(14,Math.max(0,sh[0]+Math.max(0,g*sh[1]*.1767767+sh[3])));}}
      if(v.m&&v.m.userData.bill){v.m.rotation.y=yaw;if(v.m.material.uniforms.uCl)v.m.material.uniforms.uCl.value=!v.cycle&&dots1?this.flatStep(v.g.position.x,-v.g.position.z,v.g.position.y,P,sh):-1;if(v.cycle)this.setPic(v.m,v.cycle[1](Math.floor(this.anim*6)%v.cycle[0])||v.m.material.uniforms.map.value);}
      if(v.plain){v.step=dots1?this.flatStep(v.g.position.x,-v.g.position.z,v.g.position.y,P,sh):undefined;
        /* a door's jambs take their whole square's darkness in the first game (read from its drawing list: 11 a square away with no light, 14 two away) */
        v.jamb=v.leaf&&dots1&&!this.G.uw2&&v.step>=0&&v.step<15?this.squareStep(Math.floor(v.g.position.x),Math.floor(-v.g.position.z),P,sh):undefined;}
      if(v.leaf){const to=v.open?1:0;if(v.turn!==to){v.turn+=Math.sign(to-v.turn)*Math.min(Math.abs(to-v.turn),dt*2.6);this.pose(v);}}}
    for(const s of g.shots){if(!s.m){const t=this.shotPic(s);if(!t){s.m=new THREE.Group();}else{s.m=this.billboard(t,{glow:s.picture==='object'?0:1});this.setPic(s.m,t);}this.scene.add(s.m);this.flying=(this.flying||[]).concat({s,m:s.m});}s.m.position.copy(V(s.x,s.y,s.z-.08));s.m.rotation.y=yaw;}
    if(this.flying)this.flying=this.flying.filter(f=>{if(g.shots.includes(f.s))return true;this.scene.remove(f.m);return false;});
    this.fx=this.fx.filter(f=>{f.t+=dt;const i=Math.floor(f.t*12);if(i>=f.n){this.scene.remove(f.m);f.m.material.dispose();return false;}const t=f.pic(i);if(t)this.setPic(f.m,t);f.m.rotation.y=yaw;return true;});
    this.seeing();this.dots(sh);this.r.render(this.scene,this.cam);if(this.small)this.wider();}
  /* The originals' fillers take in every dot a face's edge touches, the card only those whose middle it covers: so the things made of
     faces (doors, pillars, chests) are drawn again half a dot to each side, just behind themselves, which fills the dots their edges
     touch (DOSBox, level 65: the pillars were a dot or two narrower and lower in ours) */
  wider(){const r=this.r,n=this.U.uNudge.value,two=this.G.uw2,b=this.scene.background;r.autoClear=false;this.scene.background=null;this.cam.layers.set(1);
    for(const [x,y] of two?[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]:[[-.5,0],[.5,0],[-.5,.5],[.5,.5]]){n.set(x/(two?104:86),y/(two?63:56),.0006);r.render(this.scene,this.cam);}
    n.set(0,0,0);this.cam.layers.set(0);this.scene.background=b;r.autoClear=true;}
  /* ---------- the first game's own way of drawing ---------- */
  /* In the Classic window with its own pictures the first game's walls, floors and ceilings are drawn dot by dot as its program draws
     them (raster.js), and laid behind the things with each dot's depth, so things still pass behind corners. Everything else (the
     full view, smoother or Rabblings pictures, the second game, whose drawing is other code) keeps the graphics card's way */
  setDetail(n){if(n===this.detail)return;this.detail=n;for(const [o,v] of this.objs)if(v.leaf){this.dropObj(o,v);this.objs.delete(o);}if(this.g&&this.g.L)this.sync();}
  dotsOn(){return !!(this.win&&this.V.style==='orig'&&/* the Sharper styles are drawn finer than the original's dots */this.G&&root.UWRaster&&!this.vision&&this.U.uMode.value===0&&this.lookKey()==='plain');}
  dots(sh){const on=this.dotsOn(),D=this.dt;if(on!==!!this.small)this.size();this.U.uDist.value=on?4:2;this.root.visible=!on;if(D){D.m.visible=on;if(!on&&D.was)for(const v of this.objs.values())if(v.patch)v.patch.m.visible=true;D.was=on;}if(!on)return;const A=root.UWRaster,g=this.g,G=this.G;
    const two=!!G.uw2;this.U.uEven.value=two?1:0;
    if(D&&D.two!==two){this.scene.remove(D.m);this.dt=null;}if(!this.dt||this.dt.scene!==this.scene){const ra=new A.Raster(two?A.LENS.uw2:A.LENS.uw1),n=ra.px.length,tex=(d,t)=>{const x=new THREE.DataTexture(d,ra.W,ra.H,THREE.RGBAFormat,t);x.magFilter=x.minFilter=THREE.NearestFilter;return x;},col=new Uint8Array(n*4),dep=new Uint8Array(n*4);
      const u={cT:{value:tex(col)},dT:{value:tex(dep)},uLut:this.U.uLut,size:{value:new THREE.Vector2(ra.W,ra.H)},seen:{value:new THREE.Vector3(ra.L.w,two?126:112,ra.L.top||0)},near:{value:this.cam.near},far:{value:this.cam.far}};
      const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:u,extensions:{fragDepth:true},depthFunc:THREE.AlwaysDepth,
        vertexShader:'varying vec2 v;void main(){v=vec2(uv.x,1.0-uv.y);gl_Position=vec4(position.xy,0.0,1.0);}',
        fragmentShader:'uniform sampler2D cT;uniform sampler2D dT;uniform sampler2D uLut;uniform vec2 size;uniform vec3 seen;uniform float near;uniform float far;varying vec2 v;void main(){vec2 p=(floor(v*seen.xy)+vec2(0.5,0.5+seen.z))/size;float i=floor(texture2D(cT,p).r*255.0+0.5);vec4 d=texture2D(dT,p);float q=(d.r*255.0+d.g+d.b/255.0)/255.0;gl_FragDepthEXT=clamp(0.5+0.5*((far+near)/(far-near)-2.0*far*near/(far-near)*q*195.28*0.994),0.0,1.0);gl_FragColor=vec4(texture2D(uLut,vec2((i+0.5)/256.0,0.5/17.0)).rgb,1.0);}'}));
      m.frustumCulled=false;m.renderOrder=-10;m.raycast=()=>{};this.scene.add(m);this.dt={m,u,ra,col,dep,scene:this.scene,two};}
    const {ra,u,col,dep}=this.dt,P=g.P,L=g.L,k=this.k||0,px=ra.px,z=ra.z;
    /* the original's Detail setting (UW.EXE 0x21155): Very high has every picture, High leaves the ceiling plain, Medium the floors too, Low
       everything; a plain face is one colour, as dark as its whole square (squareStep) */
    const det=this.detail===undefined?3:this.detail,lm=G.lightmap,bare=(p,c,X,Y)=>p&&{w:p.w,h:p.h,plain:lm[this.squareStep(X,Y,P,sh)*256+c]};
    ra.straight=det===1&&!two;const W={tiles:L.tiles,floor:(t,X,Y)=>{const n=L.tex.floors[t.ftex]??L.tex.floors[0];return det>1?this.warped(G.floors[n]):bare(G.floors[n],G.floorPlain[n],X,Y);},wall:(t,X,Y)=>{const n=L.tex.walls[t.wtex];return det>0?this.warped(G.walls[n]):bare(G.walls[n],G.wallPlain[n],X,Y);},ceiling:(t,X,Y)=>det>2?this.warped(G.floors[L.tex.ceil]):bare(G.floors[L.tex.ceil],G.floorPlain[L.tex.ceil],X,Y),door:t=>t.list.some(o=>o.id>=320&&o.id<336),patch:t=>t.list.filter(o=>o.id===366||o.id===367).map(o=>this.objs.get(o)).filter(v=>v&&v.patch&&v.patch.tex).map(v=>v.patch)};
    for(const v of this.objs.values())if(v.patch)v.patch.m.visible=false;
    ra.draw({x:P.x,y:P.y,z:Math.min(3.95,P.z+this.eye)-ra.L.up/256,yaw:P.yaw,pitch:this.cam.rotation.x},W,[sh[1],sh[0],sh[3],sh[2]],this.odd&&this.odd.map||G.lightmap,{unlit:!!this.U.uVoid.value});
    /* water and lava move by turning part of the colour table round, so every dot of those colours turns with it */
    for(let i=0,o=0;i<px.length;i++,o+=4){let v=px[i];if(two){if(v>=3&&v<11)v=v<8?3+(v-3+495-k%5)%5:8+(v-8+297-k%3)%3;else if(v>=224&&v<240)v=v&~3|v+k&3;}else if(v>=16&&v<64){if(v<21)v=16+(v-16+495-k%5)%5;else if(v<24)v=21+(v-21+297-k%3)%3;else if(v>=48)v=v&~3|v+k&3;}col[o]=v;let q=Math.min(1,z[i])*255;const a=Math.floor(q);dep[o]=a;q=(q-a)*255;const b=Math.floor(q);dep[o+1]=b;dep[o+2]=Math.floor((q-b)*255);}
    u.cT.value.needsUpdate=u.dT.value.needsUpdate=true;}
  /* what is under a point of the screen (-1..1)? {o} a thing, or {tx,ty,kind,tex} part of the level */
  pick(nx,ny,max){if(!this.root)return null;this.ray.setFromCamera({x:nx,y:ny},this.cam);const hits=this.ray.intersectObjects([this.root,this.things],true);
    for(const h of hits){if(h.distance>(max||30))break;let p=h.object;if(p.userData.faces){const f=p.userData.faces[Math.floor(h.faceIndex/2)];return {tx:f.tx,ty:f.ty,kind:f.kind,tex:f.tex,d:h.distance,p:h.point};}
      while(p&&!p.userData.o)p=p.parent;if(!p)continue;const o=p.userData.o;
      const t=h.object.material.uniforms.map.value;if(h.uv&&t&&t.image&&h.object.userData.bill){const c=t.image,x=Math.min(c.width-1,Math.floor(h.uv.x*c.width)),y=Math.min(c.height-1,Math.floor((1-h.uv.y)*c.height));let hit=false;const g=c.getContext('2d');const r=o.npc?1:2,d=g.getImageData(Math.max(0,x-r),Math.max(0,y-r),r*2+1,r*2+1).data;for(let i=3;i<d.length;i+=4)if(d[i])hit=true;if(!hit)continue;}
      /* things lying at the same place: the one later in the square's list is drawn over the others and is the one a click finds,
         as in the first game (DOSBox, level 7, 54, 54: the skull over the key is taken first) */
      if(!this.G.uw2&&o.tx!==undefined&&!o.npc){const L=this.g.L,order=[];let k=L.tiles[o.ty*64+o.tx].first;while(k&&order.length<200){order.push(L.things[k]);k=L.things[k].next;}
        let best=o,bi=order.indexOf(o);for(const h2 of hits){if(h2.distance>h.distance+.06)break;let q=h2.object;while(q&&!q.userData.o)q=q.parent;if(!q)continue;const o2=q.userData.o,i2=order.indexOf(o2);if(i2>bi&&o2.x===o.x&&o2.y===o.y){best=o2;bi=i2;}}
        return {o:best,d:h.distance,p:h.point};}
      return {o,d:h.distance,p:h.point};}
    return null;}
}
root.UWView={View};
})(self);
