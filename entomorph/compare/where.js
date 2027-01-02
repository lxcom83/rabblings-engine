// free places to stand near the middle of each world -> /tmp/sw/where.json
const {make,run,O}=require('/root/t/head.js'),fs=require('fs');fs.mkdirSync('/tmp/sw',{recursive:true});const out={};
const S=make({});S.start(S.newGame({quiet:true}));run(S,2);for(let w=0;w<S.worlds.length;w++){if(!fs.existsSync('/root/ento/iso/WORLDS/'+S.worlds[w]+'.LIB'))continue;
 const g=S.loadWorld(w);while(!g.next().done);const cy=S.mapH>>1,cx=S.mapW>>1;let best=null;for(let r=0;r<2000&&!best;r+=16)for(let a=0;a<32&&!best;a++){const y=cy+Math.round(Math.sin(a/5.1)*r),x=cx+Math.round(Math.cos(a/5.1)*r);if(y<40||x<20||y>S.mapH-20||x>S.mapW-20)continue;let ok=true;if(S.blocked([y-28,x-28,y+28,x+28],8,0,3))ok=false;if(ok)best=[x,y];}
 out[w]=best;}
fs.writeFileSync('/tmp/sw/where.json',JSON.stringify(out));console.log(JSON.stringify(out));
