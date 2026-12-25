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
