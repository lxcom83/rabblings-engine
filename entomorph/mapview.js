/* Entomorph: what the small map (ui/minimap.js) needs to know of a world. No browser needed.
     EntoMap.land(S, formats, dot)     -> {key, w, h, dot, rgba}: the whole floor and its walls, dot x dot dots to a square of 16
     EntoMap.look(S, x, y, w, h, open, dark) calls open(cx, cy) for every square on the screen that nothing hides. The game covers a room not entered yet with a black
                                       sheet, a roof or a black picture. dark(x, y), optional: whether that dot of the world shows pure black now
     EntoMap.people(S, x, y, w, h)     -> [[x, y, colour]]: everybody on the screen now, in squares */
(function(root){
'use strict';
const T=typeof module!=='undefined'&&module.exports?require('./things.js'):root.EntoThings,{O}=T;
function land(S,F,dot){const M=S.world.map,pal=S.world.palette,step=16/dot,rgba=new Uint8ClampedArray(M.w*M.h*dot*dot*4),small=new Map(),line=M.w*dot*4;
  const tile=n=>{let t=small.get(n);if(t)return t;const raw=S.world.tiles[n],p=raw&&raw.length?F.picture(raw):null;t=new Uint8Array(dot*dot*4);if(p&&p.w>=16&&p.h>=16)for(let y=0;y<dot;y++)for(let x=0;x<dot;x++){let r=0,g=0,b=0,k=0;for(let j=y*step;j<(y+1)*step;j++)for(let i=x*step;i<(x+1)*step;i++){const c=p.px[j*p.stride+i];if(c===255||c===undefined)continue;r+=pal[c*3];g+=pal[c*3+1];b+=pal[c*3+2];k++;}if(k)t.set([r/k,g/k,b/k,255],(y*dot+x)*4);}small.set(n,t);return t;};
  for(let r=0;r<M.h;r++)for(let c=0;c<M.w;c++){const v=M.cells[r*M.w+c],t=tile(v&0xf800?v&0x7ff:v&M.mask);for(let y=0;y<dot;y++)rgba.set(t.subarray(y*dot*4,(y+1)*dot*4),(r*dot+y)*line+c*dot*4);}
  for(let i=0;i<rgba.length;i+=4){for(let k=0;k<3;k++)rgba[i+k]=Math.min(255,rgba[i+k]*1.5+14);}/* lighter than the ground itself, to be read at a glance */
  return {key:'world'+S.area,w:M.w,h:M.h,dot,rgba};}
/* a picture as large as a room and with hardly a hole in it: a roof or a cover. Trees and people are smaller, or have gaps */
const full=new WeakMap(),roof=p=>{if(!p||p.w<80||p.h<56)return false;let v=full.get(p.px);if(v===undefined){let n=0,k=0;for(let y=0;y<p.h;y+=3)for(let x=0;x<p.w;x+=3){n++;if(p.px[y*p.stride+x]!==255)k++;}full.set(p.px,v=k/n>.8);}return v;};
const roofs=S=>S.list.filter(e=>{const i=e.i;return S.kind[i]&&S.b(i,O.SET)!==127&&!(S.uw(i,O.F40)&0x2100)&&!(S.uw(i,O.F44)&33)&&S.w(i,38)-S.w(i,34)>=80&&S.w(i,36)-S.w(i,32)>=56&&roof(S.picture(S.b(i,O.SET),S.uw(i,O.PIC)&0x3fff));}).map(({i})=>[S.w(i,34),S.w(i,32),S.w(i,38),S.w(i,36)]/* a picture's box allows for its height already, a sheet's does not */);
const covers=S=>sheets(S).concat(roofs(S));
const sheets=S=>S.list.filter(e=>S.b(e.i,O.SET)===127&&S.kind[e.i]&&!(S.uw(e.i,O.F40)&0x2100)).map(e=>{const i=e.i,y=S.w(i,32)-S.w(i,O.Z),x=S.w(i,34);return [x,y,x+S.w(i,O.W),y+S.w(i,O.H)];});
function look(S,x,y,w,h,open,dark){const M=S.world.map,C=covers(S);for(let r=Math.max(0,Math.ceil(y/16));r<Math.min(M.h,Math.floor((y+h)/16));r++)for(let c=Math.max(0,Math.ceil(x/16));c<Math.min(M.w,Math.floor((x+w)/16));c++){const X=c*16+8,Y=r*16+8;if(!C.some(q=>X>=q[0]&&X<q[2]&&Y>=q[1]&&Y<q[3])&&!(dark&&dark(X,Y)&&dark(X-5,Y-5)&&dark(X+5,Y-5)&&dark(X-5,Y+5)&&dark(X+5,Y+5)))open(c,r);}}
function people(S,x,y,w,h){const C=covers(S),out=[];for(const e of S.list){const i=e.i;if(i===8||S.kind[i]!==1||S.uw(i,O.F40)&0x2500)continue;const X=S.w(i,O.X),Y=S.w(i,O.Y);if(X<x||Y<y||X>=x+w||Y>=y+h||C.some(q=>X>=q[0]&&X<q[2]&&Y>=q[1]&&Y<q[3]))continue;const a=S.w(i,O.AIM);out.push([X/16,Y/16,a===1||a===2?'#e0503c':'#cfe6c0']);}return out;}
const api={land,look,people};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoMap=api;
})(typeof window!=='undefined'?window:globalThis);
