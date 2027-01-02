/* Rabblings engine: what a Windows program keeps inside itself (its resources): mouse pointers, pictures, icons, dialogs and words, read from the player's
   own .exe or .dll (32-bit; the older 16-bit kind is said to be so and read as empty). Our own code, shared. Only data is read: nothing of the program is run.
     RabWinRes.open(bytes) -> {types: [..], list(type) -> [{name, data}], get(type, name) -> bytes | null}
         type and name are numbers, or the words the program gave them (upper case). Types: 1 a pointer's picture, 2 picture, 3 an icon's picture, 5 dialog,
         6 words, 12 pointer, 14 icon
     RabWinRes.cursors(bytes) -> {NAME: {w, h, x, y, rgba}}     x, y: the dot that points
     RabWinRes.strings(bytes) -> {number: text}
     RabWinRes.bitmap(data)   -> {w, h, rgba, px, palette} | null     type 2, 256 colours or fewer (px: colour numbers) or 24 bits (px: null)
     RabWinRes.css(cursor, fallback) -> a page's own way of showing it, kept with the cursor ('' where there is no page) */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,i32=(b,o)=>u32(b,o)|0;
const NONE={types:[],list:()=>[],get:()=>null};
function open(b){if(!b||b.length<64||u16(b,0)!==0x5a4d)return NONE;const pe=u32(b,60);if(pe+120>b.length||u32(b,pe)!==0x4550)return NONE;
  const n=u16(b,pe+6),opt=pe+24,wide=u16(b,opt)===0x20b,sec=opt+u16(b,pe+20),dir=u32(b,opt+(wide?112:96)+16);if(!dir)return NONE;const S=[];
  for(let i=0;i<n&&sec+40*i+40<=b.length;i++){const o=sec+40*i;S.push([u32(b,o+12),Math.max(u32(b,o+8),u32(b,o+16)),u32(b,o+20)]);}
  const at=v=>{for(const s of S)if(v>=s[0]&&v<s[0]+s[1])return v-s[0]+s[2];return -1;},base=at(dir);if(base<0||base+16>b.length)return NONE;
  const list=o=>{const l=[];if(o+16>b.length)return l;const k=u16(b,o+12)+u16(b,o+14);for(let i=0;i<k&&i<4096&&o+24+8*i<=b.length;i++){const e=o+16+8*i,id=u32(b,e),to=u32(b,e+4);let name=id;
      if(id>>>31){const p=base+(id&0x7fffffff),m=u16(b,p);name='';for(let j=0;j<m&&p+4+2*j<=b.length;j++)name+=String.fromCharCode(u16(b,p+2+2*j));name=name.toUpperCase();}l.push({name,sub:!!(to>>>31),o:base+(to&0x7fffffff)});}return l;};
  /* a resource may be there in several languages: the first is taken */
  const leaf=e=>{for(let d=0;e&&e.sub&&d<4;d++)e=list(e.o)[0];if(!e||e.sub||e.o+8>b.length)return null;const a=at(u32(b,e.o)),l=u32(b,e.o+4);return a<0||a+l>b.length?null:b.subarray(a,a+l);};
  const top=list(base),kind=k=>{const t=top.find(e=>e.name===k);return t&&t.sub?list(t.o):[];};
  return {types:top.map(e=>e.name),list:k=>kind(k).map(e=>({name:e.name,data:leaf(e)})).filter(e=>e.data),get(k,name){const e=kind(k).find(q=>q.name===name);return e?leaf(e):null;}};}

function bitmap(d){if(!d||d.length<40)return null;const w=i32(d,4),H=i32(d,8),h=Math.abs(H),up=H<0,bits=u16(d,14),head=u32(d,0),pack=u32(d,16);if(w<1||h<1||w>8192||h>8192||pack||![1,4,8,24].includes(bits))return null;
  const cols=bits<=8?u32(d,32)||1<<bits:0,row=w*bits+31>>5<<2,p0=head+4*cols;if(p0+row*h>d.length)return null;const rgba=new Uint8ClampedArray(w*h*4),px=bits<=8?new Uint8Array(w*h):null,palette=new Uint8Array(768);
  for(let i=0;i<cols&&i<256;i++){palette[3*i]=d[head+4*i+2];palette[3*i+1]=d[head+4*i+1];palette[3*i+2]=d[head+4*i];}
  for(let j=0;j<h;j++){const r=p0+(up?j:h-1-j)*row;for(let i=0;i<w;i++){const o=(j*w+i)*4;if(px){const v=px[j*w+i]=d[r+(i*bits>>3)]>>(8-bits-(i*bits&7))&(1<<bits)-1;rgba[o]=palette[3*v];rgba[o+1]=palette[3*v+1];rgba[o+2]=palette[3*v+2];}
      else{rgba[o]=d[r+3*i+2];rgba[o+1]=d[r+3*i+1];rgba[o+2]=d[r+3*i];}rgba[o+3]=255;}}
  return {w,h,rgba,px,palette};}

function cursors(b){const R=open(b),out={},single=new Map(R.list(1).map(e=>[e.name,e.data]));
  for(const g of R.list(12)){const q=g.data;if(q.length<20)continue;const c=single.get(u16(q,18));if(!c||c.length<44)continue;
    const x=u16(c,0),y=u16(c,2),d=c.subarray(4),w=u32(d,4),h=u32(d,8)>>>1,bits=u16(d,14),head=u32(d,0),cols=bits<=8?u32(d,32)||1<<bits:0;if(w>128||h>128||!w||!h||cols>256||![1,4,8].includes(bits))continue;
    const row=w*bits+31>>5<<2,mrow=w+31>>5<<2,p0=head+4*cols,m0=p0+row*h,rgba=new Uint8ClampedArray(w*h*4);if(m0+mrow*h>d.length)continue;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const r=h-1-j,v=d[p0+r*row+(i*bits>>3)]>>(8-bits-(i*bits&7))&(1<<bits)-1,m=d[m0+r*mrow+(i>>3)]>>(7-(i&7))&1,o=(j*w+i)*4,k=head+4*v;rgba[o]=d[k+2];rgba[o+1]=d[k+1];rgba[o+2]=d[k];rgba[o+3]=m?0:255;}
    out[g.name]={w,h,x,y,rgba};}
  return out;}
function css(c,fallback){const end=fallback||'default';if(!c||typeof document==='undefined')return '';if(!c.url){const e=document.createElement('canvas');e.width=c.w;e.height=c.h;e.getContext('2d').putImageData(new ImageData(c.rgba,c.w,c.h),0,0);c.url=e.toDataURL();}return 'url('+c.url+') '+c.x+' '+c.y+', '+end;}

/* words lie in blocks of sixteen, each with its length before it; block n holds numbers (n-1)*16 and on */
function strings(b){const out={};for(const e of open(b).list(6)){if(typeof e.name!=='number')continue;let o=0;for(let i=0;i<16&&o+2<=e.data.length;i++){const n=u16(e.data,o);let s='';for(let k=0;k<n&&o+4+2*k<=e.data.length;k++)s+=String.fromCharCode(u16(e.data,o+2+2*k));if(n)out[(e.name-1)*16+i]=s;o+=2+2*n;}}return out;}

const api={open,cursors,strings,bitmap,css};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabWinRes=api;
})(typeof self!=='undefined'?self:this);
