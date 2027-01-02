/* BattleTech: The Crescent Hawk's Inception: the small window's films and shop pictures, seen better. Our own code. Where new portraits are asked for and we have a face of our own
   (faces/*.jpg, six expressions each, made for Rabblings) it is shown in the original's place and time; every other picture is the player's own, its chequered dots evened
   out and its steps rounded, four times as large. Nothing of the game is kept or sent.
     const B = RabBTFaces.create(V, {box})       V: a RabView3D view; box: the element its canvas is in
       B.film(n, step, of, px)                   picture step of `of` of film n has just been put in the window (88 x 88 colour numbers)
       B.show(on, screen, colours, ours, raw)    after each picture of the screen (320 x 200): shown only while the window still holds that picture; ours: with our own
                                                 portraits; raw: leave the original's pictures dot for dot
   RabBTFaces.sharp(px, n, colours) -> {size, rgba} is the sum behind it, for tests without a screen. */
(function(root){
'use strict';
const OURS={2:'helmet',5:'mask',12:'woman',13:'hero',18:'mechanic',21:'dealer'},IDLE=[0,0,2,1,0,4,0,2,0,5];
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^/]*$/,'')+'faces/';}catch(e){}return 'faces/';})();
/* twice as large on packed colours, steps rounded (Scale2x) */
function twice(s,n){const o=new Int32Array(n*n*4),at=(x,y)=>s[(y<0?0:y>=n?n-1:y)*n+(x<0?0:x>=n?n-1:x)];for(let y=0;y<n;y++)for(let x=0;x<n;x++){const p=at(x,y),a=at(x,y-1),b=at(x+1,y),c=at(x-1,y),d=at(x,y+1),i=y*4*n+x*2;
  o[i]=c===a&&c!==d&&a!==b?a:p;o[i+1]=a===b&&a!==c&&b!==d?b:p;o[i+2*n]=d===c&&d!==b&&c!==a?c:p;o[i+2*n+1]=b===d&&b!==a&&d!==c?d:p;}return o;}
function sharp(px,n,pal){const C=pal.map(c=>c[0]<<16|c[1]<<8|c[2]),at=(x,y)=>px[(y<0?0:y>=n?n-1:y)*n+(x<0?0:x>=n?n-1:x)];let s=new Int32Array(n*n);
  /* a dot unlike all four beside it, which are (nearly) all one colour, with its own colour at the corners: a chequer, standing for the colour between */
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const p=at(x,y),f=[at(x,y-1),at(x,y+1),at(x-1,y),at(x+1,y)],g=[at(x-1,y-1),at(x+1,y-1),at(x-1,y+1),at(x+1,y+1)],q=f[0],c=C[p]||0,d=C[q]||0;
    s[y*n+x]=!f.includes(p)&&f.filter(v=>v===q).length>2&&g.filter(v=>v===p).length>2?((c>>16)+(d>>16)>>1)<<16|((c>>8&255)+(d>>8&255)>>1)<<8|(c&255)+(d&255)>>1:c;}
  s=twice(twice(s,n),n*2);const N=n*4,out=new Uint8ClampedArray(N*N*4),w=[1,2,1];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let r=0,g=0,b=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const c=s[Math.max(0,Math.min(N-1,y+j))*N+Math.max(0,Math.min(N-1,x+i))],k=w[j+1]*w[i+1];r+=(c>>16)*k;g+=(c>>8&255)*k;b+=(c&255)*k;}const o=(y*N+x)*4;out[o]=r/16;out[o+1]=g/16;out[o+2]=b/16;out[o+3]=255;}
  return {size:N,rgba:out};}
function create(V,o){const can=document.createElement('canvas'),g=can.getContext('2d'),pics={};can.width=can.height=352;can.setAttribute('aria-hidden','true');can.style.cssText='position:fixed;pointer-events:none;display:none;image-rendering:auto;z-index:1';o.box.appendChild(can);
  let now=null,seen=false,ours=false,timer=0;const still=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pic=name=>{let p=pics[name];if(!p){p=pics[name]=new Image();p.onload=()=>{p.good=true;if(now&&now.done&&seen&&OURS[now.n]===name)paint();};p.src=BASE+name+'.jpg';}return p;};
  function place(){if(!seen)return;const r=V.canvas.getBoundingClientRect(),x=r.width/320,y=r.height/200;can.style.left=r.left+8*x+'px';can.style.top=r.top+8*y+'px';can.style.width=88*x+'px';can.style.height=88*y+'px';}
  const face=k=>{const p=pic(OURS[now.n]);if(!p.good)return false;g.drawImage(p,k%3*352,(k/3|0)*352,352,352,0,0,352,352);return true;};
  function paint(){clearInterval(timer);timer=0;const own=now.ours&&OURS[now.n],shop=now.n>16;if(own&&face(shop?0:Math.min(5,Math.floor(now.step*6/now.of)))){if(shop&&!still){let i=0;timer=setInterval(()=>face(IDLE[i=(i+1)%IDLE.length]),900);}return;}
    const s=sharp(now.px,88,now.pal);g.putImageData(new ImageData(s.rgba,s.size,s.size),0,0);}
  const hide=()=>{if(seen){seen=false;can.style.display='none';}if(timer){clearInterval(timer);timer=0;}};
  root.addEventListener('resize',()=>requestAnimationFrame(place));
  const B={get seen(){return seen;},film(n,step,of,px){now={n,step,of,px:px.slice(0,88*88),done:false};if(ours&&OURS[n])pic(OURS[n]);},
    show(on,S,pal,own,raw){ours=!!own;if(!on||!now||raw&&!(own&&OURS[now.n])){hide();return;}for(let y=0;y<88;y++)for(let x=0;x<88;x++)if(S[(y+8)*320+8+x]!==now.px[y*88+x]){hide();now=null;return;}
      if(!now.done||!seen||now.ours!==ours){now.ours=ours;now.pal=pal;now.done=true;seen=true;can.style.display='block';paint();}place();}};
  return B;}
const api={create,sharp,OURS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTFaces=api;
})(typeof window!=='undefined'?window:globalThis);
