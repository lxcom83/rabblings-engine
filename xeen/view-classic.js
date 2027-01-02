/* The window on the world as the original paints it, for Classic mode: 216 x 132 dots made of the game's own flat pictures, up to four squares ahead.
   Which picture stands where, how much smaller, what hides what and what is never shown were read by us from the CD's WORLD\XEEN.DAT
   (the lists at 0962 indoors and 1166 outdoors; 1203:0004, 146c:000d, 0da2:1326-3fc4, 09cc:1843, 2501, 2d14). Our own code; every picture comes from
   the player's files.
     const v=XeenClassicView.create({art(name)->bytes})   v.paint(scene)->Uint8Array(320*200) with the window's dots set; see scene in paint() */
(function(root){
'use strict';
const W=320,H=200,L=8,T=8,R=224,B=140,STEP=[[0,1],[1,0],[0,-1],[-1,0]];
/* the squares looked at: [to the right, ahead, which wall: 0 the far one, -1 left, 1 right], in the game's order 00 to 2d */
const AT=[[-1,0,0],[0,0,-1],[0,0,0],[0,0,1],[1,0,0],[-1,1,0],[0,1,-1],[0,1,0],[0,1,1],[1,1,0],[-2,2,0],[-1,2,-1],[-1,2,0],[0,2,-1],[0,2,0],[0,2,1],[1,2,0],[1,2,1],[2,2,0],
 [-4,3,0],[-3,3,-1],[-3,3,0],[-2,3,-1],[-2,3,0],[-1,3,-1],[-1,3,0],[0,3,-1],[0,3,0],[0,3,1],[1,3,0],[1,3,1],[2,3,0],[2,3,1],[3,3,0],[3,3,1],[4,3,0],
 [-3,4,-1],[-2,4,-1],[-1,4,-1],[0,4,-1],[0,4,1],[1,4,1],[2,4,1],[3,4,1],[-4,4,0],[4,4,0]];
/* the walls by the names the hiding rules use: name -> the look above */
const NAME={};'0:15 1:17 2:19 3:21 4:1f 5:1d 6:1b 7:1a 8:18 9:1c a:1e b:a c:c d:12 e:10 f:e 10:b 11:d 12:11 13:f 14:5 15:9 16:7 17:6 18:8 19:0 1a:4 1b:2 1c:1 1d:3 1e:16 1f:20 20:14 21:22 22:13 23:23 24:27 25:26 26:25 27:24 28:28 29:29 2a:2a 2b:2b'
 .split(' ').forEach(p=>{const [n,k]=p.split(':');NAME[parseInt(n,16)]=parseInt(k,16);});
/* walls: place in the list, name, picture (0 far, 1 middle, 2 near: one picture for each kind of wall; or the side picture), x, y, mirrored, hidden by (a+b: only by both) */
const WALLS=`abe 27 16 32 60 0 1b 14 17 c 8 1e
aca 26 14 56 60 0 1b 16 11 c 8
ad6 25 12 80 60 0 1b 16 f 2 7
ae2 24 10 104 60 0 1b 16 f 6
aee 2b 17 152 60 1 1b 15 18 e a 1f
afa 2a 15 144 60 1 1b 16 13 e a
b06 29 13 131 60 1 1b 16 f 5 9
b12 28 11 120 60 1 1b 16 f 6
b1e 22 F 8 60 0 19 1c 14 b 10 1e 20
b2a 0 F 32 60 0 1b 14 c 17 8 1e
b36 1 F 56 60 0 14+16 16+17 11+14 11+17 c 8
b42 2 F 80 60 0 f+11 c+f 7+c 7+11
b4e 6 F 104 60 0 1b 16 f
b5a 5 F 128 60 0 f+13 e+f 9+e 9+13
b66 4 F 152 60 0 15+16 16+18 13+15 13+18 e a
b72 3 F 176 60 0 1b 15 e 18 a 1f
b7e 23 F 200 60 0 1a 1d 15 d 12 1f 21
cb6 20 e 8 58 0 19 1c 14 b 10 1e
cc2 1e c 8 55 0 1b+1c c+1c 17+1c 8+1c 19+1b c+19 17+19 8+19 b+1b b+c b+17 8+b 11+1b c+11 11+17 8+11 14
cce 8 a 32 52 0 16+17 14+16 11+17 11+14 c
cda 7 8 88 52 0 1b 16 f
ce6 9 9 128 52 1 1b 16 f
cf2 a b 152 52 1 16+18 15+16 13+18 13+15 e
cfe 1f d 176 55 1 1b+1d e+1d 18+1d a+1d 1a+1b e+1a 18+1a a+1a d+1b d+e d+18 a+d 13+1b e+13 13+18 a+13 15
d0a 21 f 200 58 1 1a 1d 15 d 12 1f
d76 b M -24 52 0 19 1c 14 10
d82 c M 32 52 0 16+17 14+16 11+17 11+14
d8e f M 88 52 0 16 1b
d9a e M 144 52 0 16+18 15+16 13+18 13+15
da6 d M 200 52 0 1a 1d 15 12
e66 10 6 8 48 0 19 1c 14
e72 11 4 64 40 0 1b 16
e7e 13 5 144 40 1 1b 16
e8a 12 7 200 48 1 1a 1d 15
ef6 14 N -40 40 0 19+1b 1b+1c 17+19 17+1c
f02 16 N 64 40 0 1b
f0e 15 N 168 40 0 1a+1b 1b+1d 18+1a 18+1d
f9e 17 2 32 24 0 1b
faa 18 3 168 24 1 1b
1022 1c 0 8 12 0 
103a 1d 1 200 12 1 `.split('\n').map(l=>{const p=l.split(' ');return {o:parseInt(p[0],16),n:parseInt(p[1],16),pic:/[FMN]/.test(p[2])?p[2]:parseInt(p[2],16),x:+p[3],y:+p[4],flip:+p[5],hid:p.slice(6).filter(Boolean).map(c=>c.split('+').map(v=>parseInt(v,16)))};});
/* a wall ahead: which frame shows each of the 15 kinds, far away (the middle distance has the same 17 further on); 12 moves */
const FAR=[0,8,16,10,7,0,14,15,0,9,13,6,1,7,11,12];
/* ... and right in front: [picture file 1 or 2, frame] */
const NEAR=[0,[2,1],[2,9],[2,3],[2,0],[1,0],[2,7],[2,8],[1,0],[2,2],[2,6],[1,6],[1,1],[2,0],[2,4],[2,5]];
/* the ground: look, x, y, frames (two: which one follows the party's steps; they swap on the right) */
const GROUND=[[0x24,8,67,18,24],[0x25,38,67,19,23],[0x26,84,67,20,22],[0x2b,134,67,24,18],[0x2a,117,67,23,19],[0x29,117,67,22,20],[0x27,103,67,21,21],[0x14,8,73,11,17],[0x16,8,73,12,16],[0x18,30,73,13,15],[0x21,181,73,17,11],
 [0x1f,154,73,16,12],[0x1d,129,73,15,13],[0x1a,87,73,14,14],[0xa,8,81,6,10],[0xb,8,81,7,9],[0x12,202,81,10,6],[0x10,145,81,9,7],[0xd,63,81,8,8],[5,8,93,3,5],[9,169,93,5,3],[6,31,93,4,4],[0,8,109,0,2],[4,201,109,2,0],[1,8,109,1,1]];
/* trees and mountains: place, look, frame, x, y, how much smaller, mirrored */
const WILD=[[0x12b6,0x2c,1,-64,61,14,0],[0x12c2,0x24,1,-40,61,14,0],[0x12ce,0x25,1,-16,61,14,0],[0x12da,0x26,1,8,61,14,0],[0x12e6,0x2d,1,128,61,14,1],[0x12f2,0x2b,1,104,61,14,1],[0x12fe,0x2a,1,80,61,14,1],[0x130a,0x29,1,56,61,14,1],[0x1316,0x27,1,32,61,14,0],
 [0x1442,0x16,2,-11,54,8,0],[0x144e,0x18,1,-21,54,11,0],[0x145a,0x1f,2,165,54,8,1],[0x1466,0x1d,1,86,54,11,1],[0x1472,0x1a,1,33,54,11,0],[0x1556,0xb,2,8,40,0,0],[0x1562,0x10,2,146,40,0,1],[0x156e,0xd,1,32,40,6,0],
 [0x163a,5,0,8,24,0,0],[0x1646,9,0,169,24,0,1],[0x1652,7,1,32,24,0,0],[0x165e,0,0,-23,40,0,0],[0x166a,4,0,200,40,0,1],[0x1676,1,0,8,47,0,0],[0x1682,1,0,169,47,0,1],[0x168e,1,1,-56,-4,-1,0]];
/* where things and monsters are seen: [right, ahead], their place in the two lists, y, hidden by, and x:
   thing: indoors, outdoors (flat things on the floor have their own); monsters: the first, second and third on a square, and two alone */
const SPOTS=[
 {at:[0,0],size:0,y:[2,2],hid:'',thing:[0x105e,0x169a,-5,-5,-35],mon:[[0x10b2,0x16ee],[0x106a,0x16a6],[0x108e,0x16ca]],x:[-5,-67,58],two:[31,-36]},
 {at:[0,1],size:8,y:[25,34],hid:'1b',thing:[0xf3e,0x157a,-7,-7,-35],mon:[[0xf92,0x15ce],[0xf7a,0x15b6],[0xf86,0x15c2]],x:[-7,-38,25],two:[8,-23]},
 {at:[-1,1],size:8,y:[25,34],hid:'19+1b 1b+1c 17+19 17+1c',thing:[0xf4a,0x1586,-112,-112,-142],mon:[[0xf62,0x159e]],x:[-112]},
 {at:[1,1],size:8,y:[25,34],hid:'1a+1b 1b+1d 18+1a 18+1d',thing:[0xf56,0x1592,98,98,68],mon:[[0xf6e,0x15aa]],x:[98]},
 {at:[0,2],size:12,y:[50,53],hid:'16 1b',thing:[0xdee,0x147e,-8,-8,-35],mon:[[0xe5a,0x14ea],[0xe42,0x14d2],[0xe4e,0x14de]],x:[-8,-24,9],two:[0,-16]},
 {at:[-1,2],size:12,y:[50,53],hid:'1b 16+17 14+16 11+17 11+14',thing:[0xdfa,0x148a,-65,-77,-95],mon:[[0xe12,0x14a2],[0xe1e,0x14ae]],x:[-65,-85]},
 {at:[1,2],size:12,y:[50,53],hid:'1b 16+18 15+16 13+18 13+15',thing:[0xe06,0x1496,49,61,19],mon:[[0xe2a,0x14ba],[0xe36,0x14c6]],x:[49,65]},
 {at:[0,3],size:14,y:[58,59],hid:'1b 16 f',thing:[0xbf6,0x1322,-9,-9,-35],mon:[[0xcaa,0x13d6],[0xc92,0x13be],[0xc9e,0x13ca]],x:[-9,-17,-1],two:[-5,-13]},
 {at:[-1,3],size:14,y:[58,59],hid:'1b 16 f+11 c+f 7+c 7+11',thing:[0xc02,0x132e,-34,-43,-62],mon:[[0xc4a,0x1376],[0xc32,0x135e],[0xc3e,0x136a]],x:[-34,-41,-26],two:[-27,-37]},
 {at:[1,3],size:14,y:[58,59],hid:'1b 16 f+13 e+f 9+e 9+13',thing:[0xc0e,0x133a,16,25,-14],mon:[[0xc6e,0x139a],[0xc56,0x1382],[0xc62,0x138e]],x:[16,-16,23],two:[20,-12]},
 {at:[-2,3],size:14,y:[58,59],hid:'1b 14+16 16+17 11+14 11+17 c 8',thing:[0xc1a,0x1346,-58,-74,-98],mon:[[0xc7a,0x13a6]],x:[-58]},
 {at:[2,3],size:14,y:[58,59],hid:'1b 15+16 16+18 13+15 13+18 e a',thing:[0xc26,0x1352,40,56,16],mon:[[0xc86,0x13b2]],x:[40]}];
const FLAT_Y=[-65,-6,36,54];   /* flat things lie lower, by how far away they are */
const THING_SIZE=[0,7,12,14];
/* pictures hung on walls: place, square, x, y, smaller, hidden by. A square to the side is looked at twice or three times (so does the original) */
const HUNG=[[0x1052,[0,0],32,24,0,''],[0xf26,[0,1],32,40,6,'1b'],[0xf1a,[-1,1],-72,40,6,'19+1b 1b+1c 17+19 17+1c'],[0xf32,[1,1],137,40,6,'1a+1b 1b+1d 18+1a 18+1d'],
 [0xdca,[0,2],32,52,11,'16 1b'],[0xdbe,[-1,2],-27,52,11,'1b 16+17 14+16 11+17 11+14'],[0xdd6,[1,2],89,52,11,'1b 16+18 15+16 13+18 13+15'],[0xdb2,[-1,2],-79,52,11,'19 1c 14 10'],[0xde2,[1,2],145,52,11,'1a 1d 15 12'],
 [0xbba,[0,3],32,61,14,'1b 16 f'],[0xbae,[-1,3],8,61,14,'1b 16 f+11 c+f 7+c 7+11'],[0xbc6,[1,3],56,61,14,'1b 16 f+13 e+f 9+e 9+13'],[0xba2,[-2,3],-16,61,14,'1b 14+16 16+17 11+14 11+17 c 8'],[0xbd2,[2,3],80,61,14,'1b 15+16 16+18 13+15 13+18 e a'],
 [0xb96,[-2,3],-40,61,14,'1b 14 c 17 8 1e'],[0xbde,[2,3],104,61,14,'1b 15 e 18 a 1f'],[0xb8a,[-2,3],-64,61,14,'19 1c 14 b 10 1e 20'],[0xbea,[2,3],128,61,14,'1a 1d 15 d 12 1f 21']];
/* what flies: x, y at the four distances for the eight lanes, and how much smaller it is there */
const FLY=[{o:[0x10fa,0x1736],small:0,at:[[72,43],[72,43],[93,48],[51,48],[97,36],[47,36],[118,42],[26,42]]},{o:[0xfb6,0x15da],small:4,at:[[72,48],[72,48],[85,53],[59,53],[89,41],[55,41],[106,47],[38,47]]},
 {o:[0xe96,0x14f6],small:8,at:[[72,53],[72,53],[77,58],[67,58],[81,47],[63,47],[94,52],[50,52]]},{o:[0xd16,0x13e2],small:12,at:[[72,58],[72,58],[69,63],[75,63],[73,53],[71,53],[80,57],[64,57]]}];
const rules=s=>s?s.split(' ').map(c=>c.split('+').map(v=>parseInt(v,16))):[];
for(const s of SPOTS)s.hid=rules(s.hid);for(const h of HUNG)h[5]=rules(h[5]);
const BOB=[[-2,-2],[-1,0],[0,2],[1,0],[2,-1],[1,0],[0,2],[-1,0]];   /* monsters that sway in the air: x and y, picture by picture */
/* pictures drawn smaller: which of every 16 dots stay (the same masks as the films, film.js) */
const KEEP=[0xffff,0xffef,0xefef,0xefee,0xeeee,0xeeae,0xaeae,0xaeaa,0xaaaa,0xaa8a,0x8a8a,0x8a88,0x8888,0x8880,0x8080,0x8000];
const RANK=KEEP.map(m=>{const r=[0];for(let i=0;i<1024;i++)r.push(r[i]+((m>>(15-(i&15)))&1));return r;});
/* (game) data 49ca: how a monster of a special kind is painted (its record's byte 49), by kind and step: which way in the high byte, how strongly in the low one.
   The ways are 3853:3e9c, 477c, 4c2c, 4c80, 4c48 and 4c6e: other colours, dots flung about, a ghost that only dims or lights what is behind it, only its bright dots, dots at random, colours exchanged */
const run=(a,n)=>Array.from({length:8},(_,i)=>i<n?a+i:0),same=a=>Array(8).fill(a);
const LOOKS=[same(0),run(0x104,8),run(0x10c,4),run(0x110,4),run(0x114,4),run(0x200,4),[0x300,0x301,0x302,0x303,0x400,0x401,0x402,0x403],run(0x500,4),run(0x600,4),run(0x604,8),run(0x60c,4),same(0x100),same(0x101),same(0x102),same(0x103),same(0x108)];
const TINT=[0x30,0xc0,0xb0,0x10,0x41,0x20,0x40,0x21,0x48,0x46,0x43,0x40,0xd0,0xd3,0xd6,0xd8,1,4,7,10,0xea,0xee,0xf2,0xf6],KEPT=[15,15,15,15,15,7,7,15,7,7,7,7,7,7,7,7,15,15,15,15,7,7,7,7];
const FLUNG=[-3,3,-5,5,-7,7,-9,9,-7,7,-9,9,-11,11,-13,13],SWAP=[1,2,4,8,1,3,7,15,8,12,14,15,1,2,1,2];
/* what a spell of each kind of harm (0 to 18) makes of whoever it strikes, for eight steps */
const STRUCK=[3,10,4,11,1,2,5,9,5,14,5,14,10,8,3,9,2,2,3];
/* the look of a monster: its own goes to and fro over three steps (09cc:1554), one from a spell runs through once */
const lookOf=(kind,step,once)=>(LOOKS[kind]||LOOKS[0])[once?step&7:[0,1,2,2,1][((step%5)+5)%5]];
/* one dot (colour c, for place at) in one of the special ways. back: what is behind it. Gives the place it went to, or -1 */
function dot(px,at,c,look,small,back){const way=look>>8,n=look&31;
 if(way===1)c=(c&KEPT[n])+TINT[n]&255;
 else if(way===2){const m=Math.min([7,15,31,63][n&3],[63,31,15,7][small>>2&3]),far=()=>{const r=Math.random()*(m+1)|0;return r&6?0:FLUNG[(r>>3)*2+(r&1)];},X=at%W+far(),Y=(at/W|0)+far();if(X<L||X>=R||Y<T||Y>=B)return -1;at=Y*W+X;}
 else if(way===3){const b=back[at];c=b&240|Math.max(0,Math.min(15,(b&15)+(c&[1,3,7,15][n&3])-[1,2,4,8][n&3]));}
 else if(way===4){if((c&15)<[4,7,10,13][n&3])return -1;}
 else if(way===5){if(Math.random()*65536<=[0x3333,0x6666,0x999a,0xcccd][n&3])return -1;}
 else c^=SWAP[n&15];
 px[at]=c;return at;}
/* the same ways for a picture by itself, for the 3D views: a new frame. A ghost keeps its dots (it is drawn half seen), dots flung about stay near */
function painted(f,look){const way=look>>8,n=look&31,w=f.w,h=f.h,index=new Uint8Array(f.index.length),alpha=new Uint8Array(f.alpha.length);
 for(let i=0;i<index.length;i++){if(!f.alpha[i])continue;let c=f.index[i],at=i;if(way===1)c=(c&KEPT[n])+TINT[n]&255;else if(way===6)c^=SWAP[n&15];else if(way===4){if((c&15)<[4,7,10,13][n&3])continue;}
  else if(way===5){if(Math.random()*65536<=[0x3333,0x6666,0x999a,0xcccd][n&3])continue;}else if(way===2){const m=[7,15,31,63][n&3],far=()=>{const r=Math.random()*(m+1)|0;return r&6?0:FLUNG[(r>>3)*2+(r&1)];},X=i%w+far(),Y=(i/w|0)+far();if(X<0||X>=w||Y<0||Y>=h)continue;at=Y*w+X;}
  index[at]=c;alpha[at]=1;}
 return Object.assign({},f,{index,alpha});}
/* (game) 3853:2be2 and its like: which line each row of a shrunken picture lands on, from the first; -1: left out. After a run of empty lines the program is one line too low:
   a row that stays right after it is drawn there, and the next one over it. Some of its routines (stays: pictures cut at the window's edge, and the special looks but for
   dots flung about, when not mirrored) do not notice before the next row that stays, whichever it is */
function shrunk(q,K,stays){const to=new Int16Array(q.h).fill(-1),kept=r=>K>>(15-(r&15))&1,gaps=new Map(q.gaps||[]);let next=0,at=next++;
 for(let r=q.top;r<q.h;){const n=gaps.get(r);if(n){for(let i=0;i<n;i++)next+=kept(r+i);at=next;r+=n;continue;}if(kept(r)){to[r]=at;at=next++;}else if(!stays)at=next-1;r++;}return to;}
/* the places in the program's list of what is drawn whose pictures are shrunk and cut (flag 2000, not mirrored) */
const CUT=new Set([0xdb2,0xde2,0xf1a,0xf32,0xf4a,0xf56,0xf62,0xf6e,0x12b6,0x1586,0x1592,0x159e,0x15aa]);
function create(ctx){
 const px=new Uint8Array(W*H);let pics=new Map();
 function sprite(n){let p=pics.get(n);if(p===undefined){const b=ctx.art(n);p=null;if(b)try{const S=root.XEEN.readSprite(b),f=new Map();p={count:S.count,get(i,k){const q=i*2+k;if(!f.has(q))f.set(q,S.frame(i,k));return f.get(q);}};}catch(e){}pics.set(n,p);}return p;}
 /* one picture: small 0 full size to 15, -1 twice the size. Each picture's own frame (left, wide) says where it shrinks to and what it is mirrored about (3853:2988, 2d4c, 5866) */
 function piece(q,x,y,small,flip,look=0,cut=false){if(!q)return;const l=q.left,w=q.wide,big=small<0,M=RANK[big?0:small],K=KEEP[big?0:small];
  const all=M[l+w]-M[l],less=M[l+w-1]-M[l],top=y+q.top<9?2*(y+q.top)-7:y+q.top,X0=flip?x+less+((w-less)>>1):x+((w-all)>>1);
  const stays=!flip&&(cut||look>0&&look>>8!==2),key=small+(stays?'s':''),to=small>0&&q.gaps&&q.gaps.length?(q.to=q.to||{})[key]||(q.to[key]=shrunk(q,K,stays)):null;
  for(let r=0;r<q.h;r++){if(small>0&&!(K>>(15-(r&15))&1))continue;if(to&&to[r]<0)continue;const Y=big?top+(r-q.top)*2:to?y+M[q.top]+to[r]:y+M[r];if(Y<T-1||Y>=B)continue;
   for(let c=0,o=r*q.w;c<q.w;c++,o++){if(!q.alpha[o]||(small>0&&!(K>>(15-(c&15))&1)))continue;const v=q.index[o];
    if(big){const X=9+x+l+(c-l)*2;for(let j=0;j<4;j++){const xx=X+(j&1),yy=Y+(j>>1);if(xx>=L&&xx<R&&yy>=T&&yy<B)px[yy*W+xx]=v;}continue;}
    const X=flip?X0-M[c]:X0+M[c];if(X>=L&&X<R&&Y>=T){if(look)dot(px,Y*W+X,v,look,small,px);else px[Y*W+X]=v;}}}}
 function draw(n,i,x,y,small=0,flip=0,look=0,cut=false){const S=n&&sprite(n);if(!S||i<0||i>=S.count)return;piece(S.get(i,0),x,y,small,flip,look,cut);piece(S.get(i,1),x,y,small,flip,look,cut);}
 /* v: {x,y,facing, square(x,y)->{raw,flags}|null, map:{id,style,outdoors,walls,ground}, side, sky, dark, tick, odd (steps taken), spun (turns taken),
    things:[{x,y,file,id,dir,frame (when not its own turn)}], hung:[{x,y,dir,file,id}], moves and swings: the files that say how things and hung pictures move, monsters:[{x,y,file,frame,bobs,look}], flying:[{lane,far,file,frame,flip}], own (show monsters on the party's own square), open (the door in front is opening)} */
 function paint(v){px.fill(0);if(v.dark)return px;
  const f=v.facing&3,F=STEP[f],G=STEP[(f+1)&3],list=[],put=(o,n,i,x,y,small,flip,look)=>{if(n&&i>=0)list.push({o,n,i,x,y,small,flip,look});};
  const place=(r,a)=>[v.x+G[0]*r+F[0]*a,v.y+G[1]*r+F[1]*a],sq=AT.map(([r,a])=>v.square(...place(r,a))),out=v.map.outdoors;
  const slow=v.tick%5,wave=v.tick>>2&1,spun=v.spun&1,odd=v.odd&1;
  const here=v.square(v.x,v.y),roof=!out&&here&&here.flags&8,skyPic=roof?v.map.style+'.sky':v.sky,base=out?0x1166:0x962;
  put(base,skyPic,0,8,8,0,spun);put(base+12,skyPic,1,8,25,0,spun);
  put(base+24,out?'water.out':v.map.style+'.gnd',0,8,67,0,out?wave:spun);   /* the water round the land is mirrored to and fro like the rest that flows (146c:0cbf), a floor with every turn */
  GROUND.forEach(([n,x,y,a,b],i)=>{const q=sq[n];let s=q?out?q.raw&15:q.flags&7:v.beyond?v.beyond(...place(AT[n][0],AT[n][1])):0;if(s===-1)return;const t=v.map.ground[s]|0;if(!t&&!(s===4&&!out))return;   /* number 4 is water when the map does not say */
   const flows=out?t===8||t===5:t===0||t===5||t===12,u=flows?wave:odd;put(base+36+12*i,root.XEEN.SURFACES[t]+'.srf',u?b:a,x,y,0,u);});
  const hidden=hiding(sq,f,out);
  if(out){for(const [o,n,i,x,y,small,flip] of WILD){const q=sq[n],w=q?v.map.walls[q.raw>>4&15]:0,name=root.XEEN.OUTDOOR_WALLS[w|0];if(name)put(o,name+'.wal',i,x,y,small,flip);}}
  else{const st=v.map.style,side='s'+st+'.swl';if(!v.noHorizon)put(0xab2,'f'+st+'1.fwl',7,8,64,0,0);
   for(const w of WALLS){const t=hidden.wall[w.n];if(!t||hidden.by(w.hid))continue;
    if(w.pic==='F'||w.pic==='M'||w.pic==='N'){const i=t===12?slow+1:FAR[t];put(w.o,'f'+st+(w.pic==='F'?4:3)+'.fwl',i+(w.pic==='M'?17:0),w.x,w.y,0,0);}
    else put(w.o,side,w.pic+(t===2?24:0),w.x,w.y,0,w.flip);}
   const own=hidden.wall[0x1b];if(own){const [k,i]=NEAR[own];put(0x102e,'f'+st+k+'.fwl',own===12?slow+1:own===4&&v.open?(st==='town'?10:1):i,32,24,0,0);}
   for(const [n,by,o,x] of [[0x19,0x1c,0x1016,-136],[0x1a,0x1d,0x1046,200]]){const t=hidden.wall[n];if(!t||hidden.by([[by]]))continue;if(t===2)put(o,'f'+st+'2.fwl',9,x,24,0,0);else if([1,3,4,5,8,9,12,13].includes(t))put(o,'f'+st+'1.fwl',0,x,24,0,0);}
   for(const [o,[r,a],x,y,small,hid] of HUNG){if(hidden.by(hid))continue;const [X,Y]=place(r,a),p=(v.hung||[]).find(q=>q.x===X&&q.y===Y&&q.dir===f);if(p)put(o,p.file,v.tick%Math.max(1,(ctx.swing?ctx.swing(v.swings,p.id):0)||1),x,y,small,0);}}
  for(const s of SPOTS){if(hidden.by(s.hid))continue;const [X,Y]=place(...s.at),d=s.at[1];
   const t=(v.things||[]).find(q=>q.x===X&&q.y===Y);if(t){const flat=t.id===(v.side==='clouds'?113:47),look=ctx.motion(v.moves,t.id,(f-t.dir)&3,sprite(t.file)),n=Math.max(1,look.last-look.first+1);
    const x=flat?s.thing[4]-(out&&d===3&&s.at[0]===1?10:0):s.thing[out?3:2];put(s.thing[out?1:0],t.file,t.frame!==undefined?t.frame:look.first+v.tick%n,x,flat?FLAT_Y[d]:[2,25,50,58][d],THING_SIZE[d],look.flip);}
   if(!d&&!v.own)continue;const M=(v.monsters||[]).filter(q=>q.x===X&&q.y===Y).slice(0,s.mon.length),two=M.length===2&&s.two;
   M.forEach((m,i)=>{const b=m.bobs?BOB[v.tick&7]:[0,0];put(s.mon[i][out?1:0],m.file,m.frame,(two||s.x)[i]+b[0],[2,34,53,59][d]+b[1],s.size,m.flip,m.look);});}
  for(const a of v.flying||[]){const g=FLY[a.far];if(g)put(g.o[out?1:0]+12*a.lane,a.file,a.frame,...g.at[a.lane],g.small,a.flip);}
  list.sort((a,b)=>a.o-b.o);for(const q of list)draw(q.n,q.i,q.x,q.y,q.small,q.flip,q.look,CUT.has(q.o));
  return px;}
 return {paint,forget(){pics=new Map();},px};}
/* the walls around the party, and what they hide */
function hiding(sq,f,out){const wall={};for(const n in NAME){const k=NAME[n],q=sq[k];let t=0;if(q&&!out){const d=(f+AT[k][2]+4)&3;t=q.raw>>[12,8,4,0][d]&15;}wall[n]=t;}
 const shut=n=>{const t=wall[n];return AT[NAME[n]][2]?t>0&&t!==2:t===5||t===8;};return {wall,by:c=>c.some(p=>p.every(shut))};}
/* the twelve squares where monsters are seen: shown, unless a wall is in the way; wakes: a monster there comes to life. (game) 0da2:1326 marks it awake at 1433, 15b6
   and 190f before it looks at the walls (the party's own square, and one and two straight ahead), and after that everywhere else */
function spots(v){const f=v.facing&3,F=STEP[f],G=STEP[(f+1)&3],sq=AT.map(([r,a])=>v.square(v.x+G[0]*r+F[0]*a,v.y+G[1]*r+F[1]*a)),h=hiding(sq,f,v.outdoors);
 return SPOTS.map(s=>{const [r,a]=s.at,shown=!h.by(s.hid);return {x:v.x+G[0]*r+F[0]*a,y:v.y+G[1]*r+F[1]*a,shown,wakes:shown||(!r&&a<3)};});}
/* the page's side of it: turns the page's world into a scene, and shows the picture in the frame's window over the 3D one.
   ctx: {host, rect(), on(), scene(tick), pal(), art(name), grow(canvas)->canvas, side()} */
function stage(ctx){
 const v=create({art:n=>ctx.art(n),motion,swing:(file,id)=>{const b=ctx.art(file);return b?b[id]|0:0;}}),c=document.createElement('canvas'),TICK=2*1000/18.2065;   /* the game waits two ticks between pictures (09cc:24f3) */
 let shown=false,sig='',beat=0,from=XeenClock.now();c.id='xview';Object.assign(c.style,{position:'absolute',display:'none',imageRendering:'pixelated',pointerEvents:'none'});ctx.host.appendChild(c);
 const small=document.createElement('canvas');small.width=R-L;small.height=B-T;const sg=small.getContext('2d'),img=sg.createImageData(R-L,B-T);
 /* how a thing moves, seen from each side: 12 numbers a thing in clouds.dat and dark.dat: first pictures, mirrored, last pictures */
 function motion(file,id,k,S){const b=ctx.art(file),o=id*12+k;if(!b||o+8>=b.length)return {first:0,last:0,flip:0};const n=S?S.count:1;return {first:Math.min(b[o],n-1),last:Math.min(b[o+8],n-1),flip:b[o+4]&1};}
 function frame(){const on=ctx.on();if(on!==shown){shown=on;c.style.display=on?'block':'none';sig='';}if(!on)return false;
  const now=XeenClock.now();if(now-from>=TICK){beat+=Math.min(4,Math.floor((now-from)/TICK));from=now;}
  const s=ctx.scene(beat),k=[beat,s.x,s.y,s.facing,s.side,s.map.id,s.odd,s.spun,s.dark,ctx.key()].join();if(k===sig)return true;sig=k;
  const r=ctx.rect();Object.assign(c.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
  const px=v.paint(s),pal=ctx.pal(),d=img.data;for(let y=T,o=0;y<B;y++)for(let x=L;x<R;x++,o+=4){const q=px[y*W+x]*3;d[o]=pal[q];d[o+1]=pal[q+1];d[o+2]=pal[q+2];d[o+3]=255;}
  sg.putImageData(img,0,0);const e=ctx.grow(small);if(c.width!==e.width||c.height!==e.height){c.width=e.width;c.height=e.height;}c.getContext('2d').drawImage(e,0,0);return true;}
 /* for tests: the window's colours for the first n beats */
 const many=(n,odd,spun)=>{const out=[],pal=ctx.pal();for(let t=0;t<n;t++){const s=ctx.scene(t);s.odd=odd;s.spun=spun;const px=v.paint(s);let q='';for(let y=T;y<B;y++)for(let x=L;x<R;x++){const c=px[y*W+x]*3;q+=String.fromCharCode(pal[c],pal[c+1],pal[c+2]);}out.push(btoa(q));}return out;};
 return {frame,many,on:()=>shown,forget(){v.forget();sig='';},again(){sig='';},canvas:c,get px(){return v.px;},get beat(){return beat;}};}
root.XeenClassicView={create,stage,spots,lookOf,dot,painted,shrunk,STRUCK,BOX:[L,T,R-L,B-T]};
})(typeof self!=='undefined'?self:this);
