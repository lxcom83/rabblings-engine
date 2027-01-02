// inp.js W SEED [mode]: a made-up player: list of [steps, keys, buttons, x, y] in /tmp/pl/iW_S.json
const fs=require('fs');const [W,S0,mode='mix']=process.argv.slice(2);let s=(+W*7919+ +S0*104729+17)>>>0;const r=n=>{s=(Math.imul(s,1103515245)+12345)>>>0;return (s>>>8)%n;};
const D=[0x40,0x80,0x100,0x200,0x140,0x240,0x280,0x180],L=[];let n=0;const N=+(process.env.N||1200);
while(n<N){const k=r(10);let e;if(mode==='keys'||k<5){const d=D[r(8)];e=[10+r(50),d|(r(4)?0:0x400),0,320,210];}else if(k<8)e=[10+r(40),0,2,60+r(520),30+r(360)];else if(k===8)e=[2+r(30),0,1,60+r(520),30+r(360)];else e=[3+r(20),[0x400,0,0x8000][r(3)],0,60+r(520),30+r(360)];if(r(8)===0)e[1]|=[0x800,0x1000,0x2000][r(3)];
 L.push(e);n+=e[0];}L.push([2,0,0,320,210]);fs.writeFileSync('/tmp/pl/i'+W+'_'+S0+'.json',JSON.stringify(L));
