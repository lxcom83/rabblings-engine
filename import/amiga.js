/* Rabblings Engine: pictures as the Amiga and the Atari ST keep them, in bitplanes. Our own code, shared by any game from those machines.
     RabAmiga.planes(bytes, w, h, n, way, at) -> Uint8Array(w*h) of colour numbers
        n: how many planes (4: 16 colours, 5: 32). way: how the planes lie in the file:
          'planes'  one whole plane after another                     (most Amiga games)
          'words'   a row's first 16 dots from every plane, then the next 16   (the Atari ST's screen, and games brought over from it)
          'rows'    a whole row from every plane, then the next row   (IFF pictures)
          'columns' as 'planes', but each plane goes down the columns of 8 dots
     RabAmiga.colours(bytes, at, n, st)  -> [[r,g,b] x n] of 0-255, from big-endian words 0RGB
        st: true for an ST palette (each part 0-7), doubled as an Amiga program does it; otherwise 0-15 */
(function(root){
'use strict';
function planes(b,w,h,n,way,at){at=at||0;const wb=w>>3,size=wb*h,out=new Uint8Array(w*h);if(w&15)throw new Error('a picture this kind is a multiple of 16 dots wide');if(at+size*n>b.length)throw new Error('the picture is cut short');
  for(let p=0;p<n;p++)for(let y=0;y<h;y++)for(let x=0;x<wb;x++){
    const o=way==='words'?y*wb*n+(x>>1)*2*n+p*2+(x&1):way==='rows'?(y*n+p)*wb+x:way==='columns'?p*size+x*h+y:p*size+y*wb+x,v=b[at+o];if(!v)continue;
    for(let k=0;k<8;k++)if(v&128>>k)out[y*w+x*8+k]|=1<<p;}
  return out;}
function colours(b,at,n,st){const out=[];for(let i=0;i<n;i++){const v=b[at+i*2]<<8|b[at+i*2+1],c=s=>{const x=v>>s&15;return (st?(x&7)*2:x)*17;};out.push([c(8),c(4),c(0)]);}return out;}
const api={planes,colours};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAmiga=api;
})(typeof self!=='undefined'?self:this);
