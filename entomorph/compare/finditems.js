const {make,run,O,rules}=require('/root/t/head.js'),fs=require('fs');for(const k in rules.play.fades)if(typeof rules.play.fades[k]==='number')rules.play.fades[k]=0;
const ids=new Set(rules.items.map?rules.items.map(e=>e.id):rules.items.items.map(e=>e.id)),out={};
for(let W=0;W<37;W++){if(W>24&&W<28)continue;const S=make({seed:1});try{S.start(S.newGame({quiet:true,world:W}));run(S,2);}catch(e){console.log(W,e.message);continue;}
for(let i=0;i<1000;i++)if(S.kind[i]&&S.kind[i]!==3){const id=S.w(i,136),id2=S.w(i,O.ID);for(const q of [S.w(i,6),id,id2,S.w(i,4)])if(ids.has(q)&&!out[q]){out[q]={w:W,i,kind:S.kind[i],own:S.w(i,164),rec:Buffer.from(S.T.buffer,S.T.byteOffset+i*260,260).toString('hex')};}}}
console.log(Object.keys(out).length,'of',ids.size);for(const k in out)console.log(k,out[k].w,out[k].i,out[k].kind,out[k].own);fs.writeFileSync('/tmp/sw/items.json',JSON.stringify(out));
