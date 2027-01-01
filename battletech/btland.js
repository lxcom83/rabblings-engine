/* BattleTech: The Crescent Hawk's Inception: the land. Our own code; how it works was learnt from the original and checked against it tile for tile.
   The world is 16 x 16 fields; a field is 8 x 8 patches, a patch 8 x 8 tiles of 16 dots: 1024 x 1024 tiles in all. No file holds it: the program has a
   chart with one height for each corner of a field, and grows the rest by halving and nudging. Each patch then takes one of 16 edge patterns by which of its
   neighbours are of its own kind, turned over by where it stands. The towns (MAPS) are set into some of the fields.
     RabBTLand.create({chart, places, patches, wood, fliph, flipv, maps, noise}) -> L
        L.tile(x, y)    which tile of the sheet lies there (0-1023 each way)
        L.patch(x, y)   {kind, edge} of a patch (0-127 each way);  L.deep(px,py): water all round, too deep to enter
        L.place(x, y)   the map number of the field a tile is in, or 0;   L.door/… come from the map's heading (btfiles)
     RabBTLand.random(seed) -> f: the game's own dice: f() gives 0-255 */
(function(root){
'use strict';
function random(a,b,c){const s=[a,b,c],f=()=>{let d=s[0]>>2&63,x=s[0]>>1&1;const y=s[2]>>7;s[2]=(s[2]<<1|x)&255;const z=s[1]>>7;s[1]=(s[1]<<1|y)&255;const no=z^1;let r=(d-s[0]-no);x=r&1;s[0]=s[0]>>1|x<<7;return (s[0]^s[1])&255;};f.state=s;return f;}
/* one field of 8 x 8 heights from its four corners */
function grow(c00,c10,c01,c11,noise){const g=new Int16Array(81).fill(-1);g[0]=c00;g[8]=c10;g[72]=c01;g[80]=c11;let at=0;const roll=()=>{const v=noise[at&255];at=at+1&255;return v;},clip=v=>{v&=255;return v>127?0:v;};
  const nudge=(v,w)=>clip(v+((roll()&4*w-1)-2*w)&255);
  /* an edge, halved again and again, the far half first */
  const edge=(a,b,step)=>{const n=(b-a)/step;if(n===1)return;const h=n>>1,m=a+h*step;if(g[m]<0)g[m]=nudge(g[a]+g[b]>>1,h);edge(m,b,step);edge(a,m,step);};
  at=(c00+c10)&255;edge(0,8,1);at=(c01+c11)&255;edge(72,80,1);at=(c00+c01)&255;edge(0,72,9);at=(c10+c11)&255;edge(8,80,9);
  const square=(a,b,c,d)=>{const n=b-a;if(n===1)return;const h=n>>1,m=(a+d)/2;if(g[m]<0)g[m]=g[a]+g[b]+g[c]+g[d]>>2;const t=a+h,l=a+h*9,r=b+h*9,u=c+h;
    if(g[t]<0)g[t]=nudge(g[a]+g[b]>>1,h);if(g[l]<0)g[l]=nudge(g[a]+g[c]>>1,h);if(g[u]<0)g[u]=nudge(g[c]>>1,h);if(g[r]<0)g[r]=nudge(g[b]+g[d]>>1,h);   /* the lower edge halves one corner only: so the original does it */
    square(m,r,u,d);square(l,m,c,u);square(t,b,m,r);square(a,t,l,m);};
  square(0,8,72,80);const out=new Uint8Array(64);for(let y=0;y<8;y++)for(let x=0;x<8;x++)out[y*8+x]=g[y*9+x]&0xf0;return out;}
function create(o){const fields=new Map(),chart=i=>i<0||i>255?0:o.chart[i];
  function field(i){let f=fields.get(i);if(!f){f=grow(chart(i),chart(i+1),chart(i+16),chart(i+17),o.noise);const n=i>=0&&i<256?o.places[i]:0,m=n&&o.maps[n-1];if(m){let k=0x90;const [x0,y0]=m.at;for(let y=0;y<m.h>>3;y++)for(let x=0;x<m.w>>3;x++)f[(y+y0)*8+x+x0]=k++;}fields.set(i,f);}return f;}
  const height=(x,y)=>{const fx=x>>3,fy=y>>3;return field(fy*16+fx)[(y&7)*8+(x&7)];};
  function patch(x,y){const k=height(x,y);if(k>127)return {kind:k,edge:k-128};let e=0;if(height(x,y-1)===k)e|=1;if(height(x+1,y)===k)e|=2;if(height(x,y+1)===k)e|=4;if(height(x-1,y)===k)e|=8;return {kind:k,edge:e};}
  const tiles=new Map();
  function patchTiles(x,y){const key=y*256+x;let t=tiles.get(key);if(t)return t;t=new Uint8Array(64);const p=patch(x,y);
    if(p.kind>127){const m=o.maps[o.places[(y>>3)*16+(x>>3)]-1],[x0,y0]=m.at,bx=(x&7)-x0,by=(y&7)-y0;for(let v=0;v<8;v++)for(let u=0;u<8;u++)t[v*8+u]=m.tiles[(by*8+v)*m.w+bx*8+u];}
    else if(p.kind===16)t.set(o.wood);
    else{const base=p.kind?Math.min(p.kind-16,0x30):0,turn=x+y&3,over=(turn&2)>0,down=(turn&1)>0;let e=p.edge;if(down)e=o.flipv[e];if(over)e=o.fliph[e];
      for(let v=0;v<8;v++)for(let u=0;u<8;u++){let k=o.patches[e*64+(down?7-v:v)*8+(over?7-u:u)];if(k<64){if(down)k=o.flipv[k];if(over)k=o.fliph[k];if(k<64)k=(k&15)+base;}t[v*8+u]=k;}}
    tiles.set(key,t);return t;}
  return {patch,height,tile:(x,y)=>x<0||y<0||x>1023||y>1023?0:patchTiles(x>>3,y>>3)[(y&7)*8+(x&7)],deep(x,y){const p=patch(x,y);return p.kind===0&&p.edge===15;},place:(x,y)=>x<0||y<0||x>1023||y>1023?0:o.places[(y>>6)*16+(x>>6)],reset(){fields.clear();tiles.clear();}};}
const api={create,grow,random};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTLand=api;
})(typeof self!=='undefined'?self:this);
