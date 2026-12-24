/* Star Trail: reads every picture in the player's own STAR.DAT and reports any whose packed bytes are not all used, or
   whose pixels are not all filled. "It renders" is not proof: a wrong repeat count can fill a picture and shear it.
     node tools/roa2_bytes.js "<game folder>/DATA/STAR.DAT"
   Prints counts and names only. Nothing is written. */
const fs=require('fs'),R=require('../roa2/roa2.js'),B=require('../roa2/roa2battle.js'),A=require('../roa2/roa2art.js');
const star=R.openDat(new Uint8Array(fs.readFileSync(process.argv[2])));
const sum={},odd={},failed=[];let now='';
const tally=who=>(kind,unread,unwritten)=>{const k=who+' '+kind,s=sum[k]=sum[k]||{pictures:0,exact:0,most_unread:0};s.pictures++;s.most_unread=Math.max(s.most_unread,unread);
  if(!unread&&!unwritten)s.exact++;else if(kind!=='unrle'||unread){const o=odd[now]=odd[now]||{};const q=kind+' unread '+unread+(unwritten?' UNFILLED '+unwritten:'');o[q]=(o[q]||0)+1;}};
B.meter.tally=tally('battle');A.meter.tally=tally('art');
for(const e of star.list){const x=(/\.(\w+)$/.exec(e.name)||[])[1];if(!e.size)continue;const b=star.get(e.name);now=e.name;
  const go=(f,must)=>{try{f(b);}catch(err){if(must)failed.push(e.name+': '+err.message);}};
  if(x==='AIF')go(B.readAIF,true);if(x==='ACE'){if(b[6]===1)go(A.readDoll,true);else go(B.readACE,true);}
  if(x==='NVF'){if(b[0]===2||b[0]===4)go(A.readNVF24,true);else go(B.readNVF,true);}}
console.log(sum);console.log('not exact:',Object.keys(odd).length);for(const k of Object.keys(odd).slice(0,60))console.log(' ',k,JSON.stringify(odd[k]));console.log('failed:',failed);
