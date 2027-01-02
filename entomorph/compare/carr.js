// carr.js W: which usable things of a world really set off a script hung on them, in ours -> /tmp/sw/carr/W.json
const fs=require('fs'),{execFileSync}=require('child_process'),W=process.argv[2],N=JSON.parse(fs.readFileSync('/tmp/sw/near.json'))[W]||[],KEY=[0x40,0x200,0x80,0x100],ok=[];
fs.mkdirSync('/tmp/sw/carr',{recursive:true});const L=N.slice().sort((a,b)=>(a[3]?1:0)-(b[3]?1:0));
for(const c of L.slice(0,40)){if(ok.length>=3)break;const id='c'+c[0];
 fs.writeFileSync(`/tmp/pl/i${W}_${id}.json`,JSON.stringify([[6,0],[8,KEY[c[6]]],[4,0],[4,0x8000],[10,0]].map(([n,k])=>[n,k,0,320,210,0,[]])));fs.writeFileSync(`/tmp/pl/w${W}_${id}.json`,JSON.stringify([c[4],c[5]]));
 fs.writeFileSync(`/tmp/pl/g${W}_${id}.json`,JSON.stringify({flags:'00'.repeat(101),thing:c[0],file:20,entry:7}));let o='';try{o=execFileSync('node',['ours.js',W,id],{cwd:'/root/t',timeout:20000,maxBuffer:1<<28}).toString();}catch(e){o=(e.stdout||'').toString();}
 if(/script 20,7\b/.test(o))ok.push(c);for(const k of 'iwg')fs.rmSync(`/tmp/pl/${k}${W}_${id}.json`,{force:true});}
fs.writeFileSync('/tmp/sw/carr/'+W+'.json',JSON.stringify(ok));console.log(W,'tried',L.length,'work',ok.map(c=>c[0]).join());
