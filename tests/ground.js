/* RabGround: the same questions, asked of a level of rooms, a level of squares and a height field, get the same kind of answer.
     node tests/ground.js */
const G=require('../lib/ground.js'),A=require('../ascension/frommap.js');let n=0,bad=0;
const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
/* rooms: two rooms side by side, the second a step of 24 higher with a low ceiling */
const R=[{floor:0,ceil:128},{floor:24,ceil:72},{floor:-200,ceil:128}],lv={sectorAt:(x,y)=>y<0||y>=64?-1:x<0?-1:x<64?0:x<128?1:x<192?2:-1,heights:s=>R[s],roomLight:s=>s?0.5:1};
const g=G.rooms(lv);
check(g.at(10,10).floor===0&&g.at(70,10).floor===24&&g.at(70,10).light===0.5&&g.at(70,10).id===1,'rooms: floor, ceiling, light and id under a point');
check(g.at(-5,10)===null&&g.at(10,99)===null,'rooms: nothing outside the level');
check(g.step(70,10,{z:0,climb:24,head:40})===24,'rooms: a step of 24 is climbed by one who can climb 24');
check(g.step(70,10,{z:0,climb:16,head:40})===null,'rooms: and not by one who can climb 16');
check(!g.canStand(70,10,{z:0,climb:24,head:56}),'rooms: too tall for the low room');
check(g.canStand(140,10,{z:24,head:40})&&!g.canStand(140,10,{z:24,head:40,drop:32}),'rooms: a deep drop is taken only by one who will');
check(!g.canStand(60,10,{z:0,climb:16,head:40,radius:8})&&g.canStand(50,10,{z:0,climb:16,head:40,radius:8}),'rooms: a wide body stops short of a step it cannot climb');
check(!g.canStand(4,10,{z:0,head:40,radius:8})&&g.canStand(120,30,{z:24,head:40,radius:16}),'rooms: a wide body cannot stand in a wall, but may overhang a drop');
/* squares: a 3 by 2 map with one solid square and one raised one */
const F=[0,0,1, 0,null,1],q=G.squares({w:3,h:2,size:2,floor:(c,r)=>F[r*3+c]??0,solid:(c,r)=>F[r*3+c]===null,ceil:()=>3,light:(c,r)=>c?0.8:1});
check(q.at(1,1).floor===0&&q.at(5,1).floor===1&&q.at(5,1).id===2&&q.at(1,1).ceil===3,'squares: floor, ceiling and id of the square under a point');
check(q.at(3,3)===null&&q.at(6.1,1)===null&&q.at(-.1,0)===null,'squares: solid squares and the outside are no ground');
check(q.step(5,1,{z:0,climb:1,head:1.8})===1&&q.step(5,1,{z:0,climb:.5,head:1.8})===null,'squares: steps between squares by the same rule as rooms');
check(G.squares({w:1,h:1,floor:()=>0}).at(.5,.5).ceil===Infinity,'squares: no ceiling given means open above');
/* rest: a body that may not hang over anything */
check(g.rest(30,30,{z:0,radius:16,climb:24,head:40})===0&&g.rest(60,30,{z:0,radius:16,climb:24,head:40})===24,'rest: the highest floor under the body is where it stands');
check(g.rest(60,30,{z:0,radius:16,climb:16,head:40})===null&&g.rest(8,30,{z:0,radius:16,head:40})===null&&g.rest(60,30,{z:0,radius:16,climb:24,head:56})===null,'rest: no edge over a step too high, a wall or too low a ceiling');
check(g.canStand(70,10,{z:60,head:40,cross:false})&&!g.canStand(70,10,{z:60,head:40}),'cross: head room is tested at the height it comes in at, unless told not to');
/* the two games that moved onto this: the rule each had before, written out again here, must give the same answer everywhere */
{let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff,N=40,rm=[...Array(N)].map(()=>({floor:Math.round(rnd()*12-6)*8,ceil:0})).map(q=>({floor:q.floor,ceil:q.floor+24+Math.round(rnd()*14)*8}));
 const L={sectorAt:(x,y)=>x<0||y<0||x>=N*32||y>=64?-1:(rnd,Math.floor(x/32)),heights:s=>rm[s]},gg=G.rooms(L);let doomSame=true,ascSame=true;
 const oldDoom=(x,y,hx,float,tall)=>{const s=L.sectorAt(x,y);if(s<0)return false;const h=L.heights(s),here=L.heights(L.sectorAt(hx,10));if(!float&&Math.abs(h.floor-here.floor)>24)return false;if(h.ceil-h.floor<tall)return false;return true;};
 const oldAsc=(x,y,r,z)=>{let best=-1e9;for(const [ox,oy] of [[0,0],[r,0],[-r,0],[0,r],[0,-r],[r*.7,r*.7],[-r*.7,r*.7],[r*.7,-r*.7],[-r*.7,-r*.7]]){const s=L.sectorAt(x+ox,y+oy);if(s<0)return null;const h=L.heights(s);if(h.floor-z>24.5)return null;if(h.ceil-Math.max(h.floor,z)<44.8)return null;best=Math.max(best,h.floor);}return best;};
 for(let i=0;i<20000;i++){const x=rnd()*(N*32+40)-20,y=rnd()*80-8,hx=Math.min(N*32-1,Math.max(0,x+rnd()*60-30)),float=rnd()<.2,tall=[40,56,64,110][i&3],here=L.heights(L.sectorAt(hx,10));
  const now=L.sectorAt(x,y)>=0&&gg.canStand(x,y,float?{head:tall}:{z:here.floor,climb:24,drop:24,head:tall,cross:false});if(now!==oldDoom(x,y,hx,float,tall))doomSame=false;
  const r=[0,12,16,24][i&3],z=Math.round(rnd()*14-7)*8+(i%5?0:rnd()*8);if(gg.rest(x,y,{z,radius:r,climb:24.5,head:44.8})!==oldAsc(x,y,r,z))ascSame=false;}
 check(doomSame,'Doom: a monster may stand exactly where it could before, at 20,000 random places');check(ascSame,'Ascension: the floor under a body is exactly what it was before, at 20,000 random places');}
/* heights: a slope */
const hf=G.heights({floor:(x,y)=>x*.5,inside:(x,y)=>x>=0&&x<=10});
check(hf.at(4,0).floor===2&&hf.at(11,0)===null&&hf.step(4,0,{z:1.8,climb:.3})===2&&hf.step(4,0,{z:1,climb:.3})===null,'heights: a slope is climbed a little at a time');
/* the real thing: Cinderfall's rooms answer through the same adapter */
const map=JSON.parse(require('fs').readFileSync(__dirname+'/../ascension/maps/cinderfall.json','utf8')),b=A.level(map),S=b.map.sectors;
const inside=(s,x,y)=>{let c=false;for(const l of b.map.lines){const f=b.map.sides[l.front],k=b.map.sides[l.back];if(!((f&&f.sector===s)||(k&&k.sector===s))||(f&&k&&f.sector===k.sector))continue;const p=b.map.vertices[l.v1],r=b.map.vertices[l.v2];if((p.y>y)!==(r.y>y)&&x<(r.x-p.x)*(y-p.y)/(r.y-p.y)+p.x)c=!c;}return c;};
const real=G.rooms({sectorAt:(x,y)=>{for(let s=0;s<S.length;s++)if(inside(s,x,y))return s;return -1;},heights:s=>({floor:S[s].floor,ceil:S[s].ceil})}),st=b.info.start;
check(st&&real.at(st.x,st.y)&&real.canStand(st.x,st.y,{z:real.at(st.x,st.y).floor,climb:24,head:56,radius:16}),'Cinderfall: the player fits where the map starts');
check(real.at(-99999,0)===null,'Cinderfall: and there is no ground far outside it');
for(const [f,a] of [[G.rooms,{}],[G.squares,{w:1}],[G.heights,{}]]){let threw=false;try{f(a);}catch(e){threw=/RabGround/.test(e.message);}check(threw,'a level that lacks what the adapter needs is refused by name');}
console.log(bad?'ground: '+bad+' of '+n+' FAILED':'ground: all '+n+' checks passed');process.exit(bad?1:0);
