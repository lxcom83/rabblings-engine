/* Makes our fill-in ground packs for Red Baron 3D's Rabblings side from the Promised Land All Seasons graphics (CC BY 3.0,
   redbaron/art/pl/LICENSE.md): for each season the ground pictures the game's season list names (fbaron.dml autumn,
   wbaron.dml winter, sbaron.dml spring), as found in the mod's season archive, repackaged into one gzip file of our own form
   (redbaron/rbpl.js reads it). Only the terrain pictures are taken: never the mod's plane models, skins or sounds.
     node tools/rb_plpack.js <the game's Data folder> <the mod's Data/3dpatch folder> */
const fs=require('fs'),path=require('path'),zlib=require('zlib'),R=require('../redbaron/rbfiles.js');
const [data,mod]=process.argv.slice(2);if(!data||!mod){console.log('node tools/rb_plpack.js <game Data> <mod Data/3dpatch>');process.exit(1);}
const rb=R.vol(fs.readFileSync(path.join(data,'rb.vol')));
for(const [season,vol,list] of [['fall','3dfall.vol','fbaron.dml'],['winter','3dwinter.vol','wbaron.dml'],['spring','3dspring.vol','sbaron.dml']]){
  const v=R.vol(fs.readFileSync(path.join(mod,vol))),names=[...new Set(R.materials(rb.get(list)).filter(m=>m.file).map(m=>m.file))].filter(n=>v.has(n)&&/\.bmp$/.test(n)&&!/^03/.test(n));
  const parts=[Buffer.from('RABPK1\0'),Buffer.alloc(4)];parts[1].writeUInt32LE(names.length);
  for(const n of names){const b=Buffer.from(v.get(n)),h=Buffer.alloc(2+n.length+4);h.writeUInt16LE(n.length,0);h.write(n,2,'latin1');h.writeUInt32LE(b.length,2+n.length);parts.push(h,b);}
  const out=zlib.gzipSync(Buffer.concat(parts),{level:9});fs.writeFileSync(path.join(__dirname,'../redbaron/art/pl/pl-'+season+'.pack.gz'),out);
  console.log(season,names.length,'pictures',(out.length/1e6).toFixed(2)+' MB');}
