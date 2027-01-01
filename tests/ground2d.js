/* The painted ground (render/ground2d.js, battletech/btground.js): the sums without a screen, on hand-made tiles. Run: node tests/ground2d.js */
const G=require('../render/ground2d.js'),B=require('../battletech/btground.js'),K=G.KIND;let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
let k=new Uint8Array(256).fill(K.WATER),p=G.parts(k,16);ok(p.length===8*8*6&&p[0]>=252&&p[1]===0,'a tile of water is all water');
k=new Uint8Array(256);for(let i=0;i<256;i++)k[i]=i%16<8?K.ROAD:K.GRASS;p=G.parts(k,16);ok(p[4]>=252&&p[7*6+4]===0,'half road, half grass');
k=new Uint8Array(256).fill(K.KEEP);p=G.parts(k,16);ok(p.every(v=>v===0),'a tile that is all kept has grass under it');
for(let y=0;y<16;y++)k[y*16]=K.PAVED;p=G.parts(k,16);ok(p[7*6+5]>=252,'the ground runs on under what is kept');
const s=G.twice(new Uint8Array([1,1,1,1,0,0,1,0,0]),3);ok(s.length===36&&s[0]===1&&s[35]===0,'twice as large');
const a=new Uint8Array(5*5*4);a[(2*5+2)*4+2]=255;a[(2*5+2)*4]=255;G.blur(a,5,5);ok(a[(2*5+2)*4+2]<255&&a[(2*5+1)*4+2]>0&&a[(2*5+2)*4]===255&&a[(2*5+1)*4]===0,'wood is softened, water is not');
for(const am of [true,false]){const f=B.kind(am,K),g=am?9:2,w=am?4:9,fl=am?14:9,d=new Uint8Array(256).fill(fl);ok(f(3,w,0,0,d)===K.WATER&&f(3,g,0,0,d)===K.GRASS,'water and shore');ok(f(20,am?8:10,0,0,d)===K.WOOD,'wood');ok(f(50,8+(am?4:0),0,0,d)===K.ROCK,'rock');ok(f(66,5,0,0,d)===K.GRASS,'grass');ok(f(70,am?12:8,0,0,d)===K.ROAD&&f(74,am?12:8,0,0,d)===K.KEEP,'road, and the wreck on the grass');ok(f(120,fl,5,5,d)===K.PAVED,'a flat floor');d[5*16+6]=1;ok(f(120,fl,5,5,d)===K.KEEP,'not beside a line');ok(f(88,g,0,0,d)===K.KEEP,'the crowd is kept');}
console.log('ground2d: '+n+' checks passed');
