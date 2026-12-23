/* Doom in the Rabblings engine: walls, floors and ceilings drawn in the game's own palette numbers and lit through
   the game's own light tables (COLORMAP), so light falls off with distance in steps, as in the original. Our own code.
   It plugs into import/doom/wadmesh.js as its {material(name)} art, so the shared level builder is unchanged.

     const art = DoomLight.art(THREE, A)   A from doom/dassets.js
     art.material('F:FLOOR4_8') / art.material('STARTAN3')   materials for wadmesh.buildLevel({art})
     art.setFalloff(k)   over how many map units light fades with distance (ours: a stand-in set by eye against DOSBox)
     DoomLight.row(light, dist, k)   the light table a pixel uses: light 0-255, dist in map units (also used for sprites)

   How a light table is chosen (ours, a stand-in until the original's fade is measured from the game running):
   the room's light sets how dark a surface gets far away, and surfaces get brighter as they come nearer, smoothly,
   over about `fall` map units; the result is rounded to one of the 32 tables, so light still falls off in steps.
   The room's light reaches the shader through the builder's vertex colours, which it stores on a curve; the shader
   undoes the curve. */
(function(root){
'use strict';
const FALL=100,DARK=1.25;   /* (ours) DARK: how far below the room's light the farthest surfaces go */   /* (ours) map units over which surfaces fade from bright to the room's far darkness */
const VERT=`varying vec2 vUv;varying float vL;varying float vD;
void main(){vUv=uv;vL=color.r;vec4 mv=modelViewMatrix*vec4(position,1.0);vD=-mv.z;gl_Position=projectionMatrix*mv;}`;
const FRAG=`uniform sampler2D map;uniform sampler2D cmap;uniform float fall;uniform float scale;uniform float minRow;uniform float dark;varying vec2 vUv;varying float vL;varying float vD;
void main(){vec4 t=texture2D(map,vUv);if(t.a<0.5)discard;float idx=floor(t.r*255.0+0.5);
 float L=255.0*pow(clamp(vL,0.0,1.0)/1.12,1.0/0.85);float far=31.0*(1.0-clamp(L,0.0,255.0)/255.0)*dark;
 float dist=max(vD/scale,1.0);float near=1.0-exp(-dist/fall);float row=clamp(floor(far*near+0.5),minRow,31.0);
 gl_FragColor=texture2D(cmap,vec2((idx+0.5)/256.0,(row+0.5)/34.0));}`;

function row(light,dist,fall){const far=31*(1-Math.max(0,Math.min(255,light))/255)*DARK,near=1-Math.exp(-Math.max(1,dist)/(fall||FALL));return Math.max(0,Math.min(31,Math.floor(far*near+0.5)));}

function art(THREE,A,opts){opts=opts||{};const scale=opts.scale||1/32;
  /* the palette through every light table, as one 256 x 34 picture */
  const pal=A.palette(0),cm=A.colormap();if(!cm)throw new Error('The light tables (COLORMAP) are missing from the game file.');
  const tab=new Uint8Array(256*34*4);for(let r=0;r<34;r++)for(let i=0;i<256;i++){const v=cm[r*256+i]*3,o=(r*256+i)*4;tab[o]=pal[v];tab[o+1]=pal[v+1];tab[o+2]=pal[v+2];tab[o+3]=255;}
  const cmap=new THREE.DataTexture(tab,256,34,THREE.RGBAFormat);cmap.magFilter=cmap.minFilter=THREE.NearestFilter;cmap.needsUpdate=true;
  const U={fall:{value:opts.fall||FALL},scale:{value:scale},minRow:{value:0},dark:{value:DARK}};
  /* wall textures: TEXTURE1 and TEXTURE2, built from the patches PNAMES names (a later file's lists win) */
  const pn=A.lump('PNAMES'),pnames=[];if(pn){const n=pn[0]|pn[1]<<8|pn[2]<<16|pn[3]<<24;for(let i=0;i<n;i++){let s='';for(let k=0;k<8;k++){const c=pn[4+i*8+k];if(!c)break;s+=String.fromCharCode(c);}pnames.push(s.toUpperCase());}}
  const defs=new Map();for(const nm of ['TEXTURE1','TEXTURE2']){const b=A.lump(nm);if(!b)continue;const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getInt32(0,true);
    for(let i=0;i<n;i++){const o=d.getInt32(4+i*4,true);let s='';for(let k=0;k<8;k++){const c=b[o+k];if(!c)break;s+=String.fromCharCode(c);}
      const w=d.getInt16(o+12,true),h=d.getInt16(o+14,true),pc=d.getInt16(o+20,true),patches=[];
      for(let p=0;p<pc;p++){const q=o+22+p*10;patches.push({x:d.getInt16(q,true),y:d.getInt16(q+2,true),name:pnames[d.getInt16(q+4,true)]});}
      defs.set(s.toUpperCase(),{w,h,patches});}}
  /* a picture in palette numbers: red holds the number, alpha whether it is drawn */
  const indexTex=(px,mask,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h);
    for(let i=0;i<w*h;i++){if(mask&&!mask[i])continue;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=px[i];im.data[i*4+3]=255;}g.putImageData(im,0,0);
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;return t;};
  const make=(t,size,two)=>{const m=new THREE.ShaderMaterial({uniforms:{map:{value:t},cmap:{value:cmap},fall:U.fall,scale:U.scale,minRow:U.minRow,dark:U.dark},vertexShader:VERT,fragmentShader:FRAG,vertexColors:true,side:two?THREE.DoubleSide:THREE.FrontSide});
    m.userData.size=size;m.map=t;return m;};
  const cache=new Map(),grey=make(indexTex(new Uint8Array(64*64).fill(96),null,64,64),[64,64]);
  return {
    material(key){if(cache.has(key))return cache.get(key);let m=null;
      if(key.startsWith('F:')){const f=A.flat(key.slice(2));if(f)m=make(indexTex(f.px,null,64,64),[64,64]);}
      else{const d=defs.get(key);if(d&&d.w>0&&d.h>0){const px=new Uint8Array(d.w*d.h),mask=new Uint8Array(d.w*d.h);
          for(const p of d.patches){const P=p.name&&A.picture(p.name);if(!P)continue;for(let y=0;y<P.h;y++){const Y=p.y+y;if(Y<0||Y>=d.h)continue;for(let x=0;x<P.w;x++){const X=p.x+x;if(X<0||X>=d.w)continue;const k=y*P.w+x;if(!P.mask[k])continue;px[Y*d.w+X]=P.px[k];mask[Y*d.w+X]=1;}}}
          m=make(indexTex(px,mask,d.w,d.h),[d.w,d.h],true);}}
      if(!m)m=grey;cache.set(key,m);return m;},
    setFalloff(k){U.fall.value=k;},
    /* the light amplification visor and invulnerability light everything fully (table 0) */
    setFullBright(on){U.minRow.value=on?0:0;U.fall.value=on?1e9:(opts.fall||FALL);},
    get falloff(){return U.fall.value;}};}

const api={art,row};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DoomLight=api;
})(typeof self!=='undefined'?self:this);
