/* Red Baron's own plane models (redbaron/rbmodels.js): node tests/rbmodels.js   No game's files needed. */
const fs=require('fs'),path=require('path'),M=require('../redbaron/rbmodels.js');let n=0,bad=0;const ok=(v,w)=>{n++;if(!v){bad++;console.log('FAIL  '+w);}};
const dir=path.join(__dirname,'../flight/models'),L=JSON.parse(fs.readFileSync(path.join(dir,'lods.json')));
for(const id in M.NAMES){const f=M.NAMES[id];ok(fs.existsSync(path.join(dir,f+'.glb')),f+' is there');ok(L.lod1.includes(f)&&fs.existsSync(path.join(dir,f+'_lod1.glb')),f+' has its far copy');}
ok(new Set(Object.values(M.NAMES)).size===Object.keys(M.NAMES).length,'each type has a model of its own');
const U=M.untouched,low=l=>({names:()=>l});
ok(U([],null,10,'10'),'the game as it came: ours may stand in');
ok(!U(['030A8000.DTS'],null,10,'10')&&!U(['030A9100.DML'],null,10,'10'),'a mod\'s new shape is kept');
ok(!U(['030A0010.BMP'],null,10,'10'),'a mod\'s new paint is kept');
ok(U(['030A0011.BMP'],null,10,'10')&&U(['030B8000.DTS'],null,10,'10'),'another paint\'s or another plane\'s files change nothing here');
ok(U(['030A8F00.DTS'],null,10,'10'),'nor does a mod\'s cockpit');
ok(!U([],low(['030a8000.dts']),10,'10')&&U([],low(['030b8000.dts']),10,'10'),'a patch\'s own archive counts the same');
ok(!U(['RB.VOL'],null,10,'10')&&!U(['3DPATCH.VOL'],null,0,'10'),'a whole archive replaced: the game\'s shapes stay');
console.log('rbmodels: '+(bad?bad+' of '+n+' FAILED':'all '+n+' checks passed'));process.exit(bad?1:0);
