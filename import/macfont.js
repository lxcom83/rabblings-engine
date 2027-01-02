/* Rabblings engine: Macintosh bitmap fonts (FONT and NFNT), which several games carried over to the PC as they were. Our own code, shared; nothing here
   needs a browser.
     RabMacFont.read(bytes, {at, swap}) -> {ascent, descent, leading, height, line, glyph(code), width(text)}
         at: where the font's own record begins (0). Numbers are little-endian, as PC ports keep them; big: true for a font as the Macintosh kept it.
         swap: {code: code} letters that stand in other places. glyph: {w, h, off, px (a byte a dot, 0 or 1), step, wide} */
(function(root){
'use strict';
const need=(b,n,what)=>{if(!b||b.length<n)throw new Error(what+' is cut short: this copy of the game looks damaged.');};
function read(b,q){q=q||{};const big=!!q.big,swap=q.swap||{},o=q.at||0,u16=(b,o)=>big?b[o]<<8|b[o+1]:b[o]|b[o+1]<<8,s16=(b,o)=>u16(b,o)<<16>>16;need(b,o+26,'A font');const first=u16(b,o+2),last=u16(b,o+4),kern=s16(b,o+8),height=u16(b,o+14),ow=o+16+2*u16(b,o+16),ascent=u16(b,o+18),descent=u16(b,o+20),leading=u16(b,o+22),row=u16(b,o+24)*2,bits=o+26,loc=bits+row*height,count=last-first+1;
  need(b,ow+2*(count+1),'A font');const made=new Map();
  function glyph(c){let i=(c in swap?swap[c]:c)-first;if(i<0||i>=count||u16(b,ow+2*i)===0xffff)i=count;let g=made.get(i);if(g)return g;
    const v=u16(b,ow+2*i),wide=v&255,off=(v>>8<<24>>24)+kern,a=u16(b,loc+2*i),z=u16(b,loc+2*i+2),w=Math.max(0,Math.min(wide,z-a)),px=new Uint8Array(w*height);
    for(let y=0;y<height;y++)for(let x=0;x<w;x++){const q=a+x;px[y*w+x]=b[bits+y*row+(q>>3)]>>(7-(q&7))&1;}
    g={w,h:height,off,px,step:off+wide,wide};made.set(i,g);return g;}
  const f={ascent,descent,leading,height,line:ascent+descent,glyph,width(s){let n=0;for(let i=0;i<s.length;i++)n+=glyph(s.charCodeAt(i)&255).step;return n;}};return f;}
const api={read};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMacFont=api;
})(typeof self!=='undefined'?self:this);
