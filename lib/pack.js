/* Rabblings Engine: makes long text small, at once (no waiting, no worker), for saved games in the browser's small store. Shared; our own code.
     RabPack.pack(text)   -> a shorter text, for localStorage only: every character of it carries fifteen bits
     RabPack.unpack(t)    -> the text again; throws in words when it is damaged
   What has come before is pointed back to, and the rest goes through a coder that learns as it goes (the well-known LZ and adaptive binary range coding). */
(function(root){
'use strict';
const TOP=1<<24>>>0,MOST=64<<20,MIN=4,MAX=MIN+255,BASE=0x3400;/* plain characters from here on, none of them half of a pair */
const model=()=>({is:new Uint16Array(4).fill(1024),rep:new Uint16Array(2).fill(1024),lit:new Uint16Array(256*256).fill(1024),len:new Uint16Array(256).fill(1024),slot:new Uint16Array(64).fill(1024),low:new Uint16Array(16).fill(1024)});
const mark=b=>{let h=0x811c9dc5;for(let i=0;i<b.length;i++)h=Math.imul(h^b[i],0x01000193);return h>>>0;};
function squeeze(b){const M=model(),n=b.length;let out=new Uint8Array((n>>1)+1024),o=0,low=0,range=0xffffffff,cache=0,wait=1;
  const byte=v=>{if(o===out.length){const q=new Uint8Array(o*2);q.set(out);out=q;}out[o++]=v;};
  const shift=()=>{if(low<0xff000000||low>=4294967296){const c=low>=4294967296?1:0;let t=cache;do{byte(t+c&255);t=255;}while(--wait);cache=Math.floor(low/TOP)&255;}wait++;low=(low%TOP)*256;};/* a carry may still run through what waits */
  const bit=(P,i,v)=>{const p=P[i],r=(range>>>11)*p;if(!v){range=r;P[i]=p+(2048-p>>5);}else{low+=r;range=range-r>>>0;P[i]=p-(p>>5);}while(range<TOP){range=range*256>>>0;shift();}};
  const tree=(P,at,k,v)=>{let m=1;for(let i=k-1;i>=0;i--){const x=v>>>i&1;bit(P,at+m,x);m=m<<1|x;}},raw=(k,v)=>{for(let i=k-1;i>=0;i--){range>>>=1;if(v>>>i&1)low+=range;while(range<TOP){range=range*256>>>0;shift();}}};
  const head=new Int32Array(65536).fill(-1),prev=new Int32Array(n),key=i=>Math.imul(b[i]|b[i+1]<<8|b[i+2]<<16|b[i+3]<<24,0x9e3779b1)>>>16,put=i=>{if(i+MIN<=n){const k=key(i);prev[i]=head[k];head[k]=i;}};
  const same=(i,j)=>{let l=0;const m=Math.min(MAX,n-i);while(l<m&&b[i+l]===b[j+l])l++;return l;};let rep=0,was=0;
  const best=i=>{let L=0,D=0;if(rep&&i>=rep){const l=same(i,i-rep);if(l>=MIN){L=l+1;D=rep;}}if(i+MIN<=n)for(let j=head[key(i)],t=48;j>=0&&t>0;j=prev[j],t--){if(L>MIN&&b[j+L-1]!==b[i+L-1])continue;const l=same(i,j);if(l>=MIN&&l>L&&!(l===MIN&&i-j>4096)){L=l;D=i-j;if(l===MAX)break;}}return D===rep&&L?[same(i,i-rep),D]:[L,D];};
  for(let i=0,ahead=null;i<n;){let [l,d]=ahead||best(i);ahead=null;put(i);
    if(l>=MIN&&l<32&&i+1<n){const q=best(i+1);if(q[0]>l+1){ahead=q;l=0;}}
    if(l<MIN){bit(M.is,was,0);tree(M.lit,(i?b[i-1]:0)*256,8,b[i]);was=0;i++;continue;}
    bit(M.is,was,1);was=1;if(d===rep)bit(M.rep,0,1);else{bit(M.rep,0,0);const k=31-Math.clz32(d);tree(M.slot,0,5,k);if(k<4)raw(k,d-(1<<k));else{const r=d-(1<<k);raw(k-4,r>>>4);tree(M.low,0,4,r&15);}rep=d;}
    tree(M.len,0,8,l-MIN);for(let k=1;k<l;k++)put(i+k);i+=l;}
  for(let i=0;i<5;i++)shift();return out.subarray(0,o);}
function stretch(z,n){const M=model(),b=new Uint8Array(n),bad=()=>{throw new Error('damaged');};let p=1,range=0xffffffff,code=0;const next=()=>{if(p>z.length+8)bad();return p<z.length?z[p++]:(p++,0);};for(let i=0;i<4;i++)code=(code<<8|next())>>>0;
  const norm=()=>{while(range<TOP){range=range*256>>>0;code=(code<<8|next())>>>0;}},bit=(P,i)=>{const q=P[i],r=(range>>>11)*q;let v;if(code<r){range=r;P[i]=q+(2048-q>>5);v=0;}else{code=code-r>>>0;range=range-r>>>0;P[i]=q-(q>>5);v=1;}norm();return v;};
  const tree=(P,at,k)=>{let m=1;for(let i=0;i<k;i++)m=m<<1|bit(P,at+m);return m-(1<<k);},raw=k=>{let v=0;for(let i=0;i<k;i++){range>>>=1;const x=code>=range?1:0;if(x)code=code-range>>>0;v=v<<1|x;norm();}return v;};
  let rep=0,was=0;for(let i=0;i<n;){if(!bit(M.is,was)){b[i]=tree(M.lit,(i?b[i-1]:0)*256,8);i++;was=0;continue;}was=1;
    if(!bit(M.rep,0)){const k=tree(M.slot,0,5);if(k>27)bad();rep=(1<<k)+(k<4?raw(k):raw(k-4)*16+tree(M.low,0,4));}const l=tree(M.len,0,8)+MIN;if(rep<1||rep>i||i+l>n)bad();for(let e=i+l;i<e;i++)b[i]=b[i-rep];}
  return b;}
function pack(text){const b=new TextEncoder().encode(text);if(b.length>MOST)throw new Error('too long to pack');const z=squeeze(b),all=new Uint8Array(8+z.length),h=mark(b);for(let i=0;i<4;i++){all[i]=b.length>>>8*i;all[4+i]=h>>>8*i;}all.set(z,8);
  const out=[];let v=0,k=0,s=[];for(let i=0;i<all.length;i++){v=v<<8|all[i];k+=8;if(k>=15){k-=15;s.push(BASE+(v>>>k&0x7fff));v&=(1<<k)-1;if(s.length===8192){out.push(String.fromCharCode(...s));s=[];}}}if(k)s.push(BASE+(v<<15-k&0x7fff));out.push(String.fromCharCode(...s));return out.join('');}
function unpack(t){const fail=()=>{throw new Error('This packed text is damaged.');};if(typeof t!=='string')fail();const all=new Uint8Array(t.length*15>>3);let v=0,k=0,o=0;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i)-BASE;if(c<0||c>0x7fff)fail();v=v<<15|c;k+=15;while(k>=8){k-=8;all[o++]=v>>>k&255;v&=(1<<k)-1;}}
  if(all.length<8)fail();const g=i=>(all[i]|all[i+1]<<8|all[i+2]<<16|all[i+3]<<24)>>>0,n=g(0);if(n>MOST)fail();let b;try{b=stretch(all.subarray(8),n);}catch(e){fail();}if(mark(b)!==g(4))fail();return new TextDecoder().decode(b);}
const api={pack,unpack};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabPack=api;
})(typeof window!=='undefined'?window:globalThis);
