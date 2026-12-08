// Builds the Ascension demo map (our own map, no game files) as a Doom-format WAD from a character grid.
// node tools/build_kilnworks.js  ->  ascension/demo/kilnworks.wad
// One character = 64 x 64 map units. Same characters that touch make one room.
const GRID=`
########################################
#######..........######################
#######..........######################
#######..........######################
#######..........######################
#######..........######################
##########aa###########################
##########,,###############uuuuuu######
##########,,###############uuuuuu######
##########,,###############uuuuuu######
#####kkkkkkkkkkkkkk########uuuuuu######
#####kkkkkkkkkkkkkkaaaaaaaauuuuuu######
#####kk~~~~~~~~~~kk########uuuuuu######
#####kk~~~~====~~kk########uuuuuu######
#####kk~~~~====~~kk#############aa#####
#####kk~~~~~~~~~~kk#############,,#####
#####kkkkkkkkkkkkkk#############,,#####
############aa##################,,#####
############,,########_______________##
############,,########_______________##
#######,,,,,,,,,,,,,,a_______________##
#######,###########,##____PP_____PP__##
#######,###########,##_______________##
###ccccccc#########,##_______________##
###ccccccc#########,##____PP_____PP__##
###ccccccc#########,##_______________##
###ccccccc#########aa_______________###
###ccccccc##########_________________##
################################___##rr
################################rrrrrrr
########################################`.trim().split('\n').map(r=>r.padEnd(40,'#'));
// room kinds: floor, ceiling, floor picture, ceiling picture, light, wall picture
const KIND={
 '.':{f:0,c:192,ft:'KCRACK',ct:'KDIRT',l:200,w:'KBRICK'},          // entry hall
 ',':{f:0,c:128,ft:'KDIRT',ct:'KDIRT',l:150,w:'KBRICK'},           // tunnels
 'a':{f:0,c:112,ft:'KDIRT',ct:'KDIRT',l:150,w:'KCARVE'},           // archways
 'k':{f:0,c:224,ft:'KCRACK',ct:'KDIRT',l:210,w:'KOVEN'},           // kiln hall
 '~':{f:-16,c:224,ft:'KLAVA',ct:'KDIRT',l:255,w:'KOVEN'},          // lava pit (hurts)
 '=':{f:0,c:224,ft:'KCARVE',ct:'KDIRT',l:220,w:'KBRICK'},          // island in the lava
 'u':{f:16,c:240,ft:'KCRACK',ct:'KDIRT',l:180,w:'KCARVE'},         // raised shrine room
 'c':{f:-16,c:144,ft:'KDIRT',ct:'KDIRT',l:120,w:'KBRICK'},         // cellar
 '_':{f:0,c:384,ft:'KCRACK',ct:'F_SKY1',l:230,w:'KOVEN'},          // the Kiln-King's yard, open sky
 'P':{f:0,c:384,ft:'KCARVE',ct:'F_SKY1',l:230,w:'KCARVE',solidish:1},// pillars: floor raised to ceiling below
 'r':{f:24,c:256,ft:'KCARVE',ct:'F_SKY1',l:255,w:'KCARVE'},        // rift dais
};
KIND.P={f:384,c:384,ft:'KCARVE',ct:'KCARVE',l:200,w:'KCARVE'};
// things: our own type numbers (21000+), placed by grid square
const T={START:1,gnawling:21001,kilnborn:21002,cinderling:21003,warden:21004,weaveleech:21005,tallyman:21006,kilnking:21007,crystal:21010,mana:21011,health:21012,shrine:21013,rift:21014,brazier:21015};
const PLACE=[
 ['START',9,3,270],['brazier',8,1],['brazier',16,1],['health',16,4],
 ['gnawling',10,8],['gnawling',11,9],['kilnborn',8,11],['kilnborn',16,11],['cinderling',12,13],['crystal',13,13],['brazier',6,10],['brazier',18,10],['mana',6,15],
 ['weaveleech',29,9],['shrine',29,8],['crystal',31,12],['gnawling',28,12],
 ['tallyman',12,20],['gnawling',15,20],['kilnborn',8,21],
 ['warden',6,25],['crystal',4,27],['health',8,23],['gnawling',5,24],['gnawling',7,26],
 ['kilnborn',26,19],['cinderling',34,20],['weaveleech',24,25],['crystal',35,26],['mana',23,19],['health',33,27],
 ['kilnking',29,22,270],['crystal',30,26],['rift',36,29],['brazier',23,18],['brazier',35,18],
];
const H=GRID.length,W=GRID[0].length,at=(x,y)=>y<0||y>=H||x<0||x>=W?'#':GRID[y][x];
// map y grows north; grid row 0 is the north edge
const MX=x=>x*64,MY=y=>(H-y)*64;
// rooms = connected squares of the same character
const room=new Int32Array(W*H).fill(-1),rooms=[];
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const ch=at(x,y);if(ch==='#'||room[y*W+x]>=0)continue;
 const id=rooms.length;rooms.push(ch);const st=[[x,y]];room[y*W+x]=id;
 while(st.length){const [a,b]=st.pop();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=a+dx,ny=b+dy;if(at(nx,ny)===ch&&room[ny*W+nx]<0){room[ny*W+nx]=id;st.push([nx,ny]);}}}}
const R=(x,y)=>y<0||y>=H||x<0||x>=W?-1:room[y*W+x];
const verts=[],vk=new Map(),vi=(x,y)=>{const k=x+','+y;if(!vk.has(k)){vk.set(k,verts.length);verts.push([x,y]);}return vk.get(k);};
const sides=[],lines=[];
function edge(ax,ay,bx,by,right,left){ // right = room on the line's right side
 const kr=KIND[rooms[right]],front=sides.length,kl=left>=0?KIND[rooms[left]]:null;
 sides.push({sec:right,up:kl?kr.w:'-',low:kl?kr.w:'-',mid:kl?'-':kr.w});
 let back=-1;if(kl){back=sides.length;sides.push({sec:left,up:kl.w,low:kl.w,mid:'-'});}
 lines.push({v1:vi(ax,ay),v2:vi(bx,by),flags:kl?4:1,front,back});}
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const r=R(x,y);
 // each square edge once: east and south edges of this square, plus north/west against outside
 const e=R(x+1,y),s=R(x,y+1);
 const xL=MX(x),xR=MX(x+1),yT=MY(y),yB=MY(y+1);
 // east edge from (xR,yT) to (xR,yB): walking south, right side is west (this square)
 if(r!==e){if(r>=0)edge(xR,yT,xR,yB,r,e);else if(e>=0)edge(xR,yB,xR,yT,e,-1);}
 // south edge from (xR,yB) to (xL,yB): walking west, right side is north (this square)
 if(r!==s){if(r>=0)edge(xR,yB,xL,yB,r,s);else if(s>=0)edge(xL,yB,xR,yB,s,-1);}
 if(r>=0&&R(x-1,y)<0&&x===0)edge(xL,yB,xL,yT,r,-1);
 if(r>=0&&R(x,y-1)<0&&y===0)edge(xL,yT,xR,yT,r,-1);}
// a two-sided edge with a real room on both sides was made once with left=neighbour; drop duplicates where neighbour<0 made it
// join straight runs of edges between the same two rooms into one long wall, so textures run on without restarting
// every 64 units (that made the art look chopped and repeated)
{const groups=new Map(),out=[];
 for(const l of lines){const a=verts[l.v1],b=verts[l.v2],fs=sides[l.front],bs=l.back>=0?sides[l.back]:null;
  const dir=a[0]===b[0]?'v'+Math.sign(b[1]-a[1]):'h'+Math.sign(b[0]-a[0]),line=dir[0]==='v'?a[0]:a[1];
  const k=[dir,line,fs.sec,bs?bs.sec:-1].join('|');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(l);}
 for(const [k,ls] of groups){const along=k[0]==='v'?1:0,sg=+k.split('|')[0].slice(1);
  ls.sort((p,q)=>(verts[p.v1][along]-verts[q.v1][along])*sg);
  let cur=null;for(const l of ls){if(cur&&cur.v2===l.v1){cur.v2=l.v2;continue;}if(cur)out.push(cur);cur={...l};}if(cur)out.push(cur);}
 lines.length=0;lines.push(...out);}
const things=PLACE.map(([k,x,y,a=90])=>({x:MX(x)+32,y:MY(y)-32,angle:a,type:T[k]}));
function name8(u,o,s){for(let i=0;i<8;i++)u[o+i]=i<s.length?s.charCodeAt(i):0;}
function rec(n,size,fn){const u=new Uint8Array(n*size),d=new DataView(u.buffer);for(let i=0;i<n;i++)fn(d,u,i*size,i);return u;}
const E=new Uint8Array(0);
const L=[['MAP01',E],
 ['THINGS',rec(things.length,10,(d,u,o,i)=>{const t=things[i];d.setInt16(o,t.x,true);d.setInt16(o+2,t.y,true);d.setInt16(o+4,t.angle,true);d.setUint16(o+6,t.type,true);d.setUint16(o+8,7,true);})],
 ['LINEDEFS',rec(lines.length,14,(d,u,o,i)=>{const l=lines[i];d.setUint16(o,l.v1,true);d.setUint16(o+2,l.v2,true);d.setUint16(o+4,l.flags,true);d.setUint16(o+10,l.front,true);d.setUint16(o+12,l.back<0?0xFFFF:l.back,true);})],
 ['SIDEDEFS',rec(sides.length,30,(d,u,o,i)=>{const s=sides[i];name8(u,o+4,s.up);name8(u,o+12,s.low);name8(u,o+20,s.mid);d.setUint16(o+28,s.sec,true);})],
 ['VERTEXES',rec(verts.length,4,(d,u,o,i)=>{d.setInt16(o,verts[i][0],true);d.setInt16(o+2,verts[i][1],true);})],
 ['SEGS',E],['SSECTORS',E],['NODES',E],
 ['SECTORS',rec(rooms.length,26,(d,u,o,i)=>{const k=KIND[rooms[i]];d.setInt16(o,k.f,true);d.setInt16(o+2,k.c,true);name8(u,o+4,k.ft);name8(u,o+12,k.ct);d.setInt16(o+20,k.l,true);d.setUint16(o+22,rooms[i]==='~'?7:0,true);})],
 ['REJECT',E],['BLOCKMAP',E]];
let size=12;for(const [,b] of L)size+=b.length;const dir=size;size+=L.length*16;
const out=new Uint8Array(size),dv=new DataView(out.buffer);name8(out,0,'PWAD');dv.setInt32(4,L.length,true);dv.setInt32(8,dir,true);
let p=12;L.forEach(([n,b],i)=>{out.set(b,p);dv.setInt32(dir+i*16,p,true);dv.setInt32(dir+i*16+4,b.length,true);name8(out,dir+i*16+8,n);p+=b.length;});
const path=require('path').join(__dirname,'..','ascension','demo','kilnworks.wad');require('fs').writeFileSync(path,out);
console.log('wrote',path,'rooms',rooms.length,'lines',lines.length,'things',things.length);
