/* Rabblings Engine: painted ground for old games whose land is a map of small square tiles (docs/FIELD2D.md, "Painted ground"). Our own code, on Three.js
   and render/field2d.js. Opt-in: a game that does not load this file is not changed by it.
   The game says what each dot of its tiles is (grass, water, wood...). From that the graphics card paints the same land, in the same shapes and places,
   with the Rabblings ground pictures (art/land/, shared by all games). What is not ground (houses, signs) is kept from the original, its steps rounded off.
   Trees and boulders are kept whole at the edge of a wood or a field of rock: none is cut in half.

     const G = RabGround2D.create(F, {rect:[x,y,w,h], order:-1, cell:16, grain:1, onReady, when})      F: a RabField2D field. rect: where the land lies on it, in the
       when(f): (also in RabTown3D and RabWild3D) called with what fetches the pictures, to be run when they are wanted; without it they are fetched at once
                                        game's dots. cell: dots to a tile's side. grain: how large trees and stones are beside the game's dots
     G.sheet(px, rgb, kind, mark)             px: the tiles, one after another, a colour number to a dot; rgb: colours [[r,g,b],...]; kind(tile, colour, x, y, dots) -> one
                                        of RabGround2D.KIND; asked once for each dot of a sheet, which is then remembered (by px, rgb and mark, which tells two ways of seeing one sheet apart)
     G.show(tileAt, x0, y0)             tileAt(tx,ty): the tile there; x0, y0: the land's dot at the rect's left top
     G.ready                            the pictures are in;   G.visible;   G.dispose()
   RabGround2D.parts(dots, cell, kinds) is the sum behind it, for tests without a screen. */
(function(root){
'use strict';
const KIND={GRASS:0,WATER:1,EARTH:2,WOOD:3,ROCK:4,ROAD:5,PAVED:6,KEEP:7};
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/render\/[^/]*$/,'')+'art/land/';}catch(e){}return 'art/land/';})();
/* one tile -> how much of each kind lies in each 2 x 2 dots (six kinds, 0-255; the rest is grass). A kept dot counts as the ground nearest to it in the tile, so that the ground runs on under it */
function parts(kinds,cell){const n=cell>>1,out=new Uint8Array(n*n*6),k=kinds.slice(),own=[];for(let i=0;i<k.length;i++)if(k[i]!==7)own.push(i);
  for(let i=0;i<k.length;i++)if(k[i]===7){let b=0,d=1e9;const x=i%cell,y=i/cell|0;for(const j of own){const e=(j%cell-x)**2+((j/cell|0)-y)**2;if(e<d){d=e;b=kinds[j];}}k[i]=b;}
  for(let i=0;i<k.length;i++)if(k[i])out[((i/cell>>1)*n+(i%cell>>1))*6+k[i]-1]+=63.75;return out;}
/* twice as large, stairs rounded (Scale2x), on colour numbers */
function twice(s,n){const o=new Uint8Array(n*n*4),at=(x,y)=>s[(y<0?0:y>=n?n-1:y)*n+(x<0?0:x>=n?n-1:x)];for(let y=0;y<n;y++)for(let x=0;x<n;x++){const p=at(x,y),a=at(x,y-1),b=at(x+1,y),c=at(x-1,y),d=at(x,y+1),i=y*4*n+x*2;
  o[i]=c===a&&c!==d&&a!==b?a:p;o[i+1]=a===b&&a!==c&&b!==d?b:p;o[i+2*n]=d===c&&d!==b&&c!==a?c:p;o[i+2*n+1]=b===d&&b!==a&&d!==c?d:p;}return o;}

const VERT='varying vec2 dot_;void main(){dot_=vec2(uv.x,1.0-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const FRAG=`precision highp float;varying vec2 dot_;
uniform sampler2D grass,forest,hills,water,shore,road,paved,forestCells,hillsCells,maskA,maskB,tiles,kept;
uniform vec2 from,size,maskFrom,maskSize,tileCount;uniform float cell,grain,time,bare;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec4 near(vec2 p){return texture2D(maskA,(p-maskFrom)/maskSize);}
/* the same, with its corners rounded: a cubic spline out of four looks */
vec4 soft(sampler2D t,vec2 p){vec2 n=maskSize*.5,q=(p-maskFrom)*.5-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/n,b=(i+1.5+w3/g1)/n;
  return mix(mix(texture2D(t,b),texture2D(t,vec2(a.x,b.y)),g0.x),mix(texture2D(t,vec2(b.x,a.y)),texture2D(t,a),g0.x),g0.y);}
/* is a tree (or boulder) here: x 1 or 0; yz which one, as two chances of 0-1, the same all over it */
vec3 thing(sampler2D cells,float span,vec2 p,bool wood){p=(floor(p/span*512.)+.5)*span/512.;vec3 c=floor(texture2D(cells,p/span).rgb*255.+.5);vec4 m=near(p);float own=wood?m.b:m.a;if(c.b<.5)return vec3(smoothstep(.5,.62,own),.5,.5);
  vec2 mid=p+(c.rg-128.)*span/512.;m=near(mid);float w=wood?m.b:m.a;vec2 h=floor(mid/span);return vec3(w>(wood?.34:.3)||own>(wood?.8:2.)?1.:0.,hash(h+c.b*7.13),hash(h*1.7+c.b*3.31));}
void main(){vec2 p=from+dot_*size;float g=grain;vec2 id=floor(p/cell)-floor(maskFrom/cell+.5);
  float fine=noise(p*.55),wide=noise(p/46.)*.6+noise(p/17.)*.4;
  vec3 c=mix(texture2D(grass,p/(80.*g)).rgb,texture2D(grass,p/(67.*g)+.37).rgb,smoothstep(.35,.65,noise(p/21.)));c*=.9+.2*wide;
  vec4 a=soft(maskA,p),b=soft(maskB,p),m=near(p);
  float e=smoothstep(.2,.42,a.g+(fine-.5)*.25);c=mix(c,texture2D(shore,p/(110.*g)).rgb*1.05,e);
  float r=smoothstep(.46,.54,b.r);c=mix(c,texture2D(road,p/(70.*g)).rgb*1.25,r);c*=1.-.35*smoothstep(.25,.5,b.r)*(1.-smoothstep(.5,.75,b.r));
  float q=smoothstep(.46,.54,b.g);c=mix(c,texture2D(paved,p/(cell*4.)).rgb*.96,q);
  /* rock: bare earth under it, then the boulders, each a little lighter or darker than the next */
  float spanF=80.*g,spanH=44.*g;c=mix(c,texture2D(shore,p/(110.*g)).rgb*.8,smoothstep(.3,.6,m.a+(fine-.5)*.3));
  vec2 lean=vec2(1.3,1.7)*g;if(bare<.5)c*=1.-.5*thing(hillsCells,spanH,p-lean,false).x;vec3 t=bare>.5?vec3(0.):thing(hillsCells,spanH,p,false);vec3 k=texture2D(hills,p/spanH).rgb;c=mix(c,k*(.82+.3*t.y)*vec3(1.+.06*(t.z-.5),1.,1.-.06*(t.z-.5)),t.x);
  lean=vec2(1.8,2.4)*g;if(bare>.5){float d=smoothstep(.15,.6,m.b+(fine-.5)*.3);c=mix(c,c*vec3(.66,.62,.5)*(.8+.4*fine),d);}else c*=1.-.25*smoothstep(.05,.5,m.b);if(bare<.5)c*=1.-.5*thing(forestCells,spanF,p-lean,true).x;t=bare>.5?vec3(0.):thing(forestCells,spanF,p,true);k=texture2D(forest,p/spanF).rgb;c=mix(c,k*(.88+.36*t.y)*vec3(.9+.24*t.z,1.,1.04-.2*t.z),t.x);
  /* water: pale and clear by the shore, a thin bright line where it meets the land */
  float w=a.r+(fine-.5)*.14,in_=smoothstep(.47,.53,w);c*=1.-.3*smoothstep(.2,.5,a.r)*(1.-in_);
  if(in_>0.){vec2 v=vec2(time*.9,time*.5);float off=.25*(near(p+vec2(7,0)).r+near(p-vec2(7,0)).r+near(p+vec2(0,7)).r+near(p-vec2(0,7)).r);
    vec3 s=.5*(texture2D(water,(p+v)/(96.*g)).rgb+texture2D(water,(p*vec2(1,-1)-v.yx)/(77.*g)+.4).rgb);s=mix(vec3(.02,.25,.45),s,.75)*1.12;s=mix(vec3(.16,.47,.5),s,smoothstep(.35,1.,off+.1*(wide-.5)));
    float foam=smoothstep(.1,.0,abs(w-.6-.04*sin(time*.8+wide*12.)))*(.35+.4*fine);c=mix(c,mix(s,vec3(.8,.9,.9),foam*(1.-smoothstep(.7,1.,a.r))),in_);}
  /* what the original draws itself */
  float n=floor(texture2D(tiles,(id+.5)/tileCount).r*255.+.5);vec2 o=(vec2(mod(n,16.),floor(n/16.))+clamp(fract(p/cell),.5/(cell*4.),1.-.5/(cell*4.)))/16.;vec4 h=texture2D(kept,o);c=c*(1.-h.a)+h.rgb;
  gl_FragColor=vec4(c,1.);}`;

function create(F,o){const V=F.view,T=V.THREE,[x,y,w,h]=o.rect,C=o.cell||16,tw=Math.ceil(w/C)+1+4,th=Math.ceil(h/C)+1+4,H=C>>1,mw=tw*H,mh=th*H,A=new Uint8Array(mw*mh*4),B=new Uint8Array(mw*mh*4),I=new Uint8Array(tw*th);let sheet=null,left=0,shown=true,gone=false;const sheets=[];
  const data=(d,a,b,f,l)=>{const t=new T.DataTexture(d,a,b,f,T.UnsignedByteType);t.magFilter=t.minFilter=l?T.LinearFilter:T.NearestFilter;t.generateMipmaps=false;t.unpackAlignment=1;t.needsUpdate=true;return t;};
  const u={from:{value:new T.Vector2()},size:{value:new T.Vector2(w,h)},maskFrom:{value:new T.Vector2()},maskSize:{value:new T.Vector2(tw*C,th*C)},tileCount:{value:new T.Vector2(tw,th)},cell:{value:C},grain:{value:o.grain||1},time:{value:0},bare:{value:0},kept:{value:null},
    maskA:{value:data(A,mw,mh,T.RGBAFormat,true)},maskB:{value:data(B,mw,mh,T.RGBAFormat,true)},tiles:{value:data(I,tw,th,T.LuminanceFormat,false)}};
  const pic=(name,file,sharp)=>{left++;const t=new T.Texture();t.format=/\.jpe?g$/i.test(file)?T.RGBFormat:T.RGBAFormat;(o.when||(f=>f()))(()=>new T.ImageLoader().load((o.art||BASE)+file,img=>{t.image=img;t.needsUpdate=true;left--;if(!left&&!gone){G.ready=true;see();if(o.onReady)o.onReady();}},undefined,()=>console.warn('The ground picture '+file+' could not be loaded: the land keeps its own look.')));
    t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;if(sharp){t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.format=T.RGBAFormat;}else t.anisotropy=4;u[name]={value:t};};
  const mat=new T.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:FRAG}),mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat),n=o.order==null?-1:o.order;
  mesh.position.set(x+w/2-F.w/2,F.h/2-y-h/2,n*.01);mesh.renderOrder=n;mesh.frustumCulled=false;mesh.name='ground';
  const still=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches;mesh.onBeforeRender=()=>{if(!still)u.time.value=performance.now()/1000%3600;};F.field.add(mesh);
  const span={wood:80*(o.grain||1),rock:44*(o.grain||1)};const home=[mesh.position.x,mesh.position.y],G={mesh,ready:false,/* move the picture a little, for a land that glides from step to step */glide(a,b){mesh.position.x=home[0]+a;mesh.position.y=home[1]+b;},get visible(){return shown;},set visible(v){shown=!!v;see();},span,u,
    /* leave trees and boulders off the painting: they stand in 3D (render/wild3d.js) */get bare(){return u.bare.value>0;},set bare(v){u.bare.value=v?1:0;},
    /* how much wood (2) or rock (3) lies at a dot of the land, 0-1; only within the picture and two squares round it */
    much(x,y,kind){const a=Math.floor((x-u.maskFrom.value.x)/2),b=Math.floor((y-u.maskFrom.value.y)/2);return a<0||b<0||a>=mw||b>=mh?0:A[(b*mw+a)*4+kind]/255;},from:()=>[u.from.value.x,u.from.value.y],
    sheet(px,rgb,kind,mark){let s=sheets.find(q=>q.px===px&&q.rgb===rgb&&q.mark===mark);if(!s){const N=C*C,many=Math.min(256,px.length/N|0),size=C*64,big=new Uint8Array(size*size*4);s={px,rgb,mark,parts:[]};
        for(let t=0;t<many;t++){const d=px.subarray(t*N,t*N+N),k=new Uint8Array(N);for(let i=0;i<N;i++)k[i]=kind(t,d[i],i%C,i/C|0,d);s.parts.push(parts(k,C));
          const q=twice(twice(d.map((c,i)=>k[i]===7?c:255),C),C*2),L=C*4,X=(t&15)*L,Y=(t>>4)*L;for(let v=0;v<L;v++)for(let z=0;z<L;z++){const c=q[v*L+z];if(c===255)continue;const g=rgb[c]||[0,0,0],i=((Y+v)*size+X+z)*4;big[i]=g[0];big[i+1]=g[1];big[i+2]=g[2];big[i+3]=255;}}
        s.tex=data(big,size,size,T.RGBAFormat,true);sheets.push(s);if(sheets.length>8)sheets.shift().tex.dispose();}
      sheet=s;u.kept.value=s.tex;see();},
    show(tileAt,x0,y0){if(!sheet)return;const ax=Math.floor(x0/C)-2,ay=Math.floor(y0/C)-2;u.from.value.set(x0,y0);u.maskFrom.value.set(ax*C,ay*C);
      for(let v=0;v<th;v++)for(let z=0;z<tw;z++){const t=tileAt(ax+z,ay+v),q=sheet.parts[t];I[v*tw+z]=t;for(let j=0;j<H;j++){let i=((v*H+j)*mw+z*H)*4;for(let g=0;g<H;g++,i+=4){if(!q){A[i]=A[i+1]=A[i+2]=A[i+3]=B[i]=B[i+1]=0;continue;}const e=(j*H+g)*6;A[i]=q[e];A[i+1]=q[e+1];A[i+2]=q[e+2];A[i+3]=q[e+3];B[i]=q[e+4];B[i+1]=q[e+5];}}}
      blur(A,mw,mh);u.maskA.value.needsUpdate=u.maskB.value.needsUpdate=u.tiles.value.needsUpdate=true;},
    dispose(){gone=true;F.field.remove(mesh);mesh.geometry.dispose();mat.dispose();for(const k of Object.values(u))if(k.value&&k.value.isTexture)k.value.dispose();for(const s of sheets)s.tex.dispose();}};
  function see(){mesh.visible=shown&&G.ready&&!!sheet;}
  for(const k of ['grass','forest','hills','water','shore','road'])pic(k,k+'.jpg');pic('paved','concrete.jpg');pic('forestCells','forest-cells.png',true);pic('hillsCells','hills-cells.png',true);see();return G;}
/* wood and rock are softened a little, twice each way: their tiles are half ground already, and a wood is one wood */
let room=new Uint8Array(0);function blur(a,w,h){const n=w*h;if(room.length<n)room=new Uint8Array(n);for(const c of [2,3])for(let k=0;k<2;k++){
  for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++)room[i]=a[(x?i-1:i)*4+c]+2*a[i*4+c]+a[(x<w-1?i+1:i)*4+c]+2>>2;
  for(let y=0;y<h;y++)for(let x=0,i=y*w;x<w;x++,i++)a[i*4+c]=room[y?i-w:i]+2*room[i]+room[y<h-1?i+w:i]+2>>2;}}
const api={create,parts,twice,blur,KIND};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabGround2D=api;
})(typeof window!=='undefined'?window:globalThis);
