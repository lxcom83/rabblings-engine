/* Raised towns (render/town3d.js, battletech/bttown.js): the sums without a screen, on a hand-made map. Run: node tests/town3d.js */
const T=require('../render/town3d.js'),B=require('../battletech/bttown.js');let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
const K=[];K[1]={part:'roof',top:'grid',wall:'glass'};K[2]={part:'wall',wall:'blue'};K[3]={part:'low',low:5,top:'redroof',wall:'red'};K[4]={thing:'pylon'};
const map=(rows)=>({w:rows[0].length,h:rows.length,at:(x,y)=>+rows[y][x]}),go=r=>{const m=map(r);return [T.plan(m.w,m.h,m.at,K),(x,y)=>y*m.w+x];};
let [p,i]=go(['000000','011200','011200','022200','000000']);ok(p.high[i(1,1)]===p.high[i(3,1)]&&p.top[i(3,1)]==='grid','a wall one square deep is the front of its house');ok(p.wall[i(1,1)]==='blue','the roof takes its walls\' kind');ok(p.high[i(0,0)]===0,'grass stays flat');
[p,i]=go(['1112220','1112220','1112220','2222220','2222220','2222220','0000000']);ok(p.high[i(5,5)]<p.high[i(4,4)]&&p.high[i(4,4)]<p.high[i(3,3)]&&p.high[i(3,3)]<p.high[i(0,0)],'deep walls are terraces, the roof highest');
[p,i]=go(['030','040']);ok(p.high[i(1,0)]===5&&p.high[i(1,1)]===0&&p.K[i(1,1)].thing==='pylon','a low wall, and a thing that stands on the ground');
ok(T.tall(50)<=36,'no house is out of reach of the eye');const names=new Set(T.ATLAS);for(const set of [B.kinds,B.ruined])for(const k of set)if(k)ok((!k.top||names.has(k.top))&&(!k.wall||names.has(k.wall)),'every kind has its picture');
ok(B.flat(106)===1&&B.flat(121)===2&&B.flat(70)===0&&B.flatRuined(83)===3,'what stays on the ground');console.log('town3d: '+n+' checks passed');
