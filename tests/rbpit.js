/* Red Baron 3D: the cockpit's instruments are in the program's own order. node tests/rbpit.js [Data folder] */
const P=require('../redbaron/rbpit.js'),fs=require('fs'),path=require('path');let n=0,bad=0;
const ok=(c,t)=>{n++;if(!c){bad++;console.log('FAILED',t);}};
const WANT=['clock','altimeter','sensitive altimeter','airspeed','tachometer','climb','temperature','fuel','oil','slip','bank','compass','real compass','vertical compass','horizon','g meter','small tachometer'];
const one=id=>{const b=new Uint8Array(120),d=new DataView(b.buffer);d.setUint16(20,1,true);d.setUint16(22,20,true);d.setInt32(100,id,true);return P.panel(b)[0];};
WANT.forEach((w,k)=>{for(const [id,s] of [[2*k,'f'],[2*k+1,'g'],[34+k,'a']]){const i=one(id);ok(i.name===w&&i.nation===s,id+' is '+s+' '+w+', got '+i.nation+' '+i.name);}});
const pic=id=>{const i=one(id);return P.pictures(i.nation,i.kind)[0];};
for(const [id,w] of [[4,'al-salt'],[10,'flm-vrsp'],[12,'fl-temp'],[16,'fl-oil'],[30,'fl-gmtr'],[32,'fl-rpm2'],[9,'gl-rpm2'],[33,'gl-rpm'],[39,'alf-vrsp'],[42,'al-oil'],[50,'al-rpm2']])ok(pic(id)===w,id+' shows '+w+', got '+pic(id));
const dir=process.argv[2];if(dir)for(const f of fs.readdirSync(dir).filter(x=>/^panel..\.dat$/i.test(x)))for(const i of P.panel(new Uint8Array(fs.readFileSync(path.join(dir,f)))))ok(i.kind>=0&&i.name!=='?',f+' '+i.id);
console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
