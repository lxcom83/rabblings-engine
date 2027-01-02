/* Tests for the shared pieces: text decoding, saves, the mod loader and the zip reader. Hand-made data only.
   node tests/shared.js */
'use strict';
const assert=require('assert'),zlib=require('zlib');
global.RabYaml=require('../mod/yaml.js');
global.RabZip=require('../import/zip.js');
const T=require('../lib/text.js'),S=require('../lib/saves.js'),M=require('../mod/mods.js'),Z=global.RabZip;
let n=0;const ok=(name,f)=>Promise.resolve().then(f).then(()=>{n++;},e=>{console.error('FAIL',name,e);process.exitCode=1;});
(async()=>{
await ok('cp437 letters',()=>{assert.strictEqual(T.decode([0x48,0x94,0x76,0x81,0xe1]),'Hövüß');assert.strictEqual(T.decode([0xc9,0xcd,0xbb]),'╔═╗');});
await ok('cp850 differs from cp437',()=>{assert.strictEqual(T.decode([0x9b],'cp850'),'ø');assert.strictEqual(T.decode([0x9b],'cp437'),'¢');assert.strictEqual(T.decode([0xb5],'cp850'),'Á');});
await ok('cstr stops at zero',()=>{assert.strictEqual(T.cstr(Uint8Array.from([65,66,0,67]),0),'AB');assert.strictEqual(T.cstr(Uint8Array.from([65,66,67]),1,'cp437',1),'B');});
await ok('lines',()=>assert.deepStrictEqual(T.lines(Uint8Array.from([65,13,10,66,10,67])),['A','B','C']));
await ok('unknown page in words',()=>assert.throws(()=>T.decode([1],'cp999'),/unknown code page/));
await ok('control codes kept',()=>assert.strictEqual(T.decode([1,9,127]),'\u0001\t\u007f'));

const store=S.memoryStore();
await ok('fingerprint stable and distinct',()=>{const a=S.fingerprint(Uint8Array.from([1,2,3])),b=S.fingerprint(Uint8Array.from([1,2,4]));assert.strictEqual(a.length,16);assert.notStrictEqual(a,b);assert.strictEqual(a,S.fingerprint(Uint8Array.from([1,2,3])));});
await ok('save and load',()=>{const s=S.open({game:'g',id:'aa',version:1,storage:store,ruleset:{version:3}});
  assert.ok(s.save('1',{hp:5},'Start').ok);const r=s.load('1');assert.ok(r.ok);assert.deepStrictEqual(r.data,{hp:5});assert.strictEqual(r.meta.ruleset.version,3);
  assert.strictEqual(s.list()[0].label,'Start');});
await ok('migration chain',()=>{const s1=S.open({game:'g',id:'bb',version:1,storage:store});s1.save('x',{a:1});
  const s3=S.open({game:'g',id:'bb',version:3,storage:store,migrate:{1:d=>({a:d.a,b:2}),2:d=>Object.assign({c:3},d)}});
  const r=s3.load('x');assert.ok(r.ok);assert.deepStrictEqual(r.data,{c:3,a:1,b:2});assert.strictEqual(r.notes.length,2);});
await ok('missing migration said in words, save kept',()=>{const s=S.open({game:'g',id:'bb',version:5,storage:store,migrate:{1:d=>d}});const r=s.load('x');
  assert.ok(!r.ok);assert.match(r.error,/version 2/);assert.ok(store.getItem('rabsave:g:bb:x'));});
await ok('newer save refused in words',()=>{S.open({game:'g',id:'nn',version:4,storage:store}).save('y',{});assert.match(S.open({game:'g',id:'nn',version:2,storage:store}).load('y').error,/newer version/);});
await ok('damaged save kept',()=>{store.setItem('rabsave:g:aa:bad','{oops');const s=S.open({game:'g',id:'aa',storage:store});const r=s.load('bad');assert.ok(!r.ok);assert.match(r.error,/kept/);
  assert.ok(s.list().some(x=>x.slot==='bad'&&x.broken));});
await ok('mods recorded and missing mods named',()=>{const s=S.open({game:'m',id:'1',storage:store,mods:[{id:'big',name:'Big',version:'2'}]});s.save('1',{});
  const t=S.open({game:'m',id:'1',storage:store});const r=t.load('1');assert.ok(r.ok);assert.deepStrictEqual(r.meta.mods,[{id:'big',name:'Big',version:'2'}]);assert.match(r.notes.join(),/big/);});
await ok('export and import',()=>{const s=S.open({game:'g',id:'aa',storage:store});const txt=s.exportText('1');
  const other=S.open({game:'g',id:'zz',storage:S.memoryStore()});const r=other.importText(txt,'2');assert.ok(r.ok);assert.deepStrictEqual(other.load('2').data,{hp:5});
  assert.match(S.open({game:'h',storage:S.memoryStore()}).importText(txt).error,/another game/);assert.match(other.importText('nope').error,/not a saved game/);
  assert.ok(/\.rabsave$/.test(s.exportName('1')));});
await ok('a save is plain data and nothing else',()=>{const st=S.memoryStore(),s=S.open({game:'p',id:'1',storage:st}),quiet=console.error;let said=0;console.error=()=>{said++;};
  try{assert.deepStrictEqual(S.notPlain({hp:5,name:'x',on:true,none:null,list:[1,'a',{b:2}],gone:undefined}),[]);
    class Mesh{};const loop={a:1};loop.me=loop;
    assert.deepStrictEqual(S.notPlain({party:[{mesh:new Mesh()}]}),['party[0].mesh is a Mesh']);
    assert.match(S.notPlain({a:{f(){}}})[0],/a\.f is a function/);assert.match(S.notPlain({m:new Map()})[0],/m is a Map/);assert.match(S.notPlain({t:new Uint8Array(2)})[0],/t is a Uint8Array/);assert.match(S.notPlain({d:new Date()})[0],/d is a Date/);
    assert.match(S.notPlain(loop)[0],/me points back/);assert.deepStrictEqual(S.notPlain({x:NaN,y:[Infinity]}),['x is NaN','y[0] is Infinity']);
    assert.deepStrictEqual(S.notPlain({a:{same:1},b:[{same:1}]}),[]);const shared={v:1};assert.deepStrictEqual(S.notPlain({a:shared,b:shared}),[],'the same record in two places is fine; only a loop is not');
    let r=s.save('1',loop);assert.strictEqual(r.ok,false);assert.match(r.error,/not plain data \(me points back/);assert.strictEqual(s.load('1').ok,false,'nothing was kept');
    r=s.save('1',{party:[{mesh:new Mesh()}]});assert.strictEqual(r.ok,true,'what was kept before is still kept');assert.deepStrictEqual(r.notPlain,['party[0].mesh is a Mesh']);
    r=s.save('1',{t:new Uint8Array(3)});assert.strictEqual(r.ok,true);assert.strictEqual(r.notPlain.length,1);
    r=s.save('2',{x:NaN,hp:3});assert.strictEqual(r.ok,true);assert.deepStrictEqual(r.notPlain,['x is NaN']);assert.deepStrictEqual(s.load('2').data,{x:null,hp:3});
    assert.strictEqual(said,4,'each one is said on the console, so a page test sees it');
    r=s.save('3',{hp:1});assert.deepStrictEqual(r,{ok:true});assert.strictEqual(said,4);}finally{console.error=quiet;}});
await ok('a save goes out as a file and comes back',async()=>{const st=S.memoryStore(),s=S.open({game:'g',id:'ff',version:1,storage:st});s.save('a',{x:5},'Here');
  const f=s.exportFile('a');assert.ok(/\.rabsave$/.test(f.name));const back=await s.importFile({name:f.name,size:f.blob.size,text:()=>f.blob.text()},'b');
  assert.ok(back.ok,back.error);assert.strictEqual(s.load('b').data.x,5);
  const bad=await s.importFile({name:'x.rabsave',size:3,text:async()=>'nope'});assert.ok(!bad.ok&&/x\.rabsave/.test(bad.error));
  const big=await s.importFile({name:'big.rabsave',size:9e6,text:async()=>''});assert.ok(!big.ok&&/8 MB/.test(big.error));});
await ok('saves from another copy offered',()=>{const s=S.open({game:'g',id:'cc',storage:store});const o=s.others();assert.ok(o.some(x=>x.id==='aa'&&x.slot==='1'));
  assert.ok(s.adopt('aa','1','mine').ok);assert.deepStrictEqual(s.load('mine').data,{hp:5});});
await ok('legacy key never over a newer save',()=>{const m=S.memoryStore();m.setItem('old','{"gold":1}');const s=S.open({game:'l2',storage:m});s.save('1',{gold:2});assert.strictEqual(s.legacy('old','1','Old'),false);assert.strictEqual(s.load('1').data.gold,2);});
await ok('legacy key brought in once',()=>{store.setItem('old-key',JSON.stringify({gold:9}));const s=S.open({game:'l',id:'1',storage:store});
  assert.strictEqual(s.legacy('old-key','1','Old'),true);assert.deepStrictEqual(s.load('1').data,{gold:9});assert.strictEqual(s.legacy('old-key','1','Old'),false);assert.ok(store.getItem('old-key'));});

await ok('order by number, not text',()=>{const o=M.order(['b~10','a~2','plain','c~2','odd~x','z']);
  assert.deepStrictEqual(o.list.map(x=>x.name),['odd~x','plain','z','a~2','c~2','b~10']);assert.strictEqual(o.problems.length,1);});
await ok('merge by id, delete, maps, replace',()=>{const base={monsters:[{id:'rat',hp:3,dmg:1},{id:'bat',hp:2}],name:'x',list:[1,2]};
  const r=M.merge(base,{monsters:[{id:'rat',hp:9},{id:'bat',delete:true},{id:'cat',hp:4}],list:[5]});
  assert.deepStrictEqual(r,{monsters:[{id:'rat',hp:9,dmg:1},{id:'cat',hp:4}],name:'x',list:[5]});assert.strictEqual(base.monsters[0].hp,3);});
const src=(path,text)=>{const b=Buffer.from(text);return {path,size:b.length,read:async()=>new Uint8Array(b)};};
await ok('load and apply mods',async()=>{const R=await M.load([
    src('MODS/second~2/monsters.yaml','monsters:\n  - id: rat\n    hp: 20\n'),
    src('MODS/first~1/metadata.yaml','id: f1\nname: First\nversion: 1\nruleset: 2\n'),
    src('MODS/first~1/monsters.yaml','monsters:\n  - id: rat\n    hp: 10\n    dmg: 4\n'),
    src('MODS/first~1/art/rat.png','PNG'),src('MODS/first~1/broken.yaml','a: [\n'),
    src('MODS/first~1/../../evil.yaml','x: 1\n'),src('elsewhere/x.yaml','y: 1\n')],{ruleset:{version:3},files:['monsters.yaml']});
  assert.deepStrictEqual(R.mods.map(m=>m.name),['First','second']);assert.match(R.report.join('\n'),/built on ruleset version 2/);
  assert.match(R.report.join('\n'),/broken\.yaml could not be read/);assert.match(R.report.join('\n'),/leaves the mod/);
  const A=M.apply({'monsters.yaml':{monsters:[{id:'rat',hp:3,dmg:1}]}},R.mods);assert.deepStrictEqual(A.rules['monsters.yaml'].monsters[0],{id:'rat',hp:20,dmg:4});
  assert.ok(M.resource(R.mods,'art/RAT.png'));assert.strictEqual(M.resource(R.mods,'art/none.png'),null);});
await ok('loose mod files: put in a folder of their own and read like a folder or zip',async()=>{const L=require('../ui/loadscreen.js');
  assert.strictEqual(L.modPath('TANK.DTS'),M.loosePath('TANK.DTS'));assert.strictEqual(L.modPath('tank/Data/TANK.DTS'),'MODS/tank/Data/TANK.DTS');assert.strictEqual(L.modPath('x/MODS/a~1/b.yaml'),'MODS/a~1/b.yaml');
  const R=await M.load([src(L.modPath('TANK.DTS'),'shape'),src(L.modPath('tank.dml'),'mat'),src(L.modPath('career.yaml'),'version: 9\n')],{files:['career.yaml']});
  assert.strictEqual(R.mods.length,1);assert.strictEqual(R.mods[0].name,M.LOOSE);assert.ok(M.resource(R.mods,'tank.dts')&&M.resource(R.mods,'TANK.DML'));
  assert.strictEqual(R.mods[0].yaml['career.yaml'].version,9);assert.match(R.report.join('\n'),/Loose files were read/);assert.doesNotMatch(R.report.join('\n'),/no metadata/);
  const Z2=await M.load([src('MODS/stray.dts','x'),src('MODS/a~1/ok.dts','y')],{});assert.strictEqual(Z2.mods.length,1);assert.match(Z2.report.join('\n'),/stray\.dts was left out: it sits straight in MODS/);});
await ok('mod sizes are goals: a file or mod over one still loads, and the report says by how much',async()=>{const big={path:'MODS/big~1/LOWRES.VOL',size:(64<<20)+(3<<20),read:async()=>new Uint8Array(1)};
  const R=await M.load([big,src('MODS/big~1/metadata.yaml','id: big\nname: Big\nversion: 1\n')],{});assert.ok(M.resource(R.mods,'lowres.vol'));assert.match(R.report.join('\n'),/3\.0 MB over the 64 MB/);
  const many=[...Array(9)].map((_,i)=>({path:'MODS/huge/f'+i+'.vol',size:60<<20,read:async()=>new Uint8Array(1)}));const H=await M.load(many,{});assert.strictEqual(H.mods[0].resources.size,9);assert.match(H.report.join('\n'),/huge is 28 MB over the 512 MB/);});
await ok('old MOD folder read as one mod',async()=>{const R=await M.load([src('Game/MOD/items.yaml','items: []\n')],{});assert.strictEqual(R.mods[0].name,'MOD');assert.match(R.report.join(),/older MOD folder/);});

function zip(entries){const parts=[],cd=[];let off=0;
  for(const e of entries){const name=Buffer.from(e.name),data=Buffer.from(e.data||''),comp=e.deflate?zlib.deflateRawSync(data):data,crc=0;
    const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(e.deflate?8:0,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(comp.length,18);h.writeUInt32LE(e.usize??data.length,22);h.writeUInt16LE(name.length,26);
    parts.push(h,name,comp);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(e.deflate?8:0,10);c.writeUInt32LE(comp.length,20);c.writeUInt32LE(e.usize??data.length,24);c.writeUInt16LE(name.length,28);
    c.writeUInt32LE(e.link?(0xA1FF<<16)>>>0:0,38);c.writeUInt32LE(off,42);cd.push(c,name);off+=30+name.length+comp.length;}
  const cdb=Buffer.concat(cd),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cdb.length,12);end.writeUInt32LE(off,16);
  return new Blob([Buffer.concat([...parts,cdb,end])]);}
await ok('zip: stored and deflated',async()=>{const z=await Z.open(zip([{name:'MODS/a~1/x.yaml',data:'a: 1\n'},{name:'MODS/a~1/big.txt',data:'hello '.repeat(50),deflate:true}]));
  assert.strictEqual(z.entries.length,2);assert.strictEqual(Buffer.from(await z.entries[1].read()).toString(),'hello '.repeat(50));});
await ok('zip: escaping paths, links and bombs refused',async()=>{const z=await Z.open(zip([{name:'../evil.txt',data:'x'},{name:'/abs.txt',data:'x'},{name:'C:/win.txt',data:'x'},
    {name:'MODS/l/link',data:'x',link:true},{name:'MODS/b/bomb.bin',data:'x'.repeat(4000),deflate:true,usize:300<<20},{name:'MODS/ok/fine.yaml',data:'a: 1\n'}]),{maxFile:256<<20});
  assert.deepStrictEqual(z.entries.map(e=>e.path),['MODS/ok/fine.yaml']);assert.strictEqual(z.problems.length,5);});
await ok('zip: not a zip in words',async()=>{await assert.rejects(Z.open(new Blob([Buffer.alloc(100)])),/not a zip/);});
await ok('mods from a zip',async()=>{const z=await M.fromZip(zip([{name:'MODS/a~1/monsters.yaml',data:'monsters:\n  - id: rat\n    hp: 7\n'}]));const R=await M.load(z.sources,{});assert.strictEqual(R.mods[0].yaml['monsters.yaml'].monsters[0].hp,7);});
await ok('zip: a zip made here reads back, names and bytes, with true CRCs',async()=>{const z=Z.make([{path:'doom/rules.yaml',data:'a: 1\n'},{path:'doom/README.md',data:'# r\u00e9gles\n'}]);
  const o=await Z.open(new Blob([z]));assert.deepStrictEqual(o.entries.map(e=>e.path),['doom/rules.yaml','doom/README.md']);assert.strictEqual(Buffer.from(await o.entries[1].read()).toString(),'# r\u00e9gles\n');
  assert.strictEqual(Z.crc32(Buffer.from('123456789')),0xcbf43926);assert.throws(()=>Z.make([{path:'../x',data:''}]),/not a path/);});
await ok('rules download: rulesets/index.json is up to date, lists only our YAML and READMEs, and every file it lists is there',()=>{const fs=require('fs'),path=require('path'),IX=require('../tools/rulesets_index.js');
  const txt=fs.readFileSync(path.join(__dirname,'../rulesets/index.json'),'utf8');assert.strictEqual(txt,IX.text(),'run node tools/rulesets_index.js');const J=JSON.parse(txt);
  for(const [g,v] of Object.entries(J.games))for(const f of v.files){assert.match(f,/\.(ya?ml|md)$/i);assert.ok(fs.existsSync(path.join(__dirname,'../rulesets',g,f)),g+'/'+f);}});
await ok('rules download: every game\'s loading screen that has a ruleset offers it, and the zip holds its files',async()=>{const fs=require('fs'),path=require('path'),L=require('../ui/loadscreen.js'),J=JSON.parse(fs.readFileSync(path.join(__dirname,'../rulesets/index.json'),'utf8'));
  const pages={'redbaron/rbmain.js':['redbaron'],'doom/dmain.js':['doom'],'quarantine/qmain.js':['quarantine'],'thunder/tmain.js':['thunderscape'],'entomorph/main.js':['entomorph'],'underworld/page.js':['underworld'],'xeen/main.js':['xeen','xeen-swords'],'roa2/roa2lab.html':['startrail'],'aotd/aotdmain.js':['aotd'],'mw2/mwmain.js':['mechwarrior2','mechwarrior2-gbl']};
  const named=new Set();for(const [p,want] of Object.entries(pages)){const src=fs.readFileSync(path.join(__dirname,'..',p),'utf8'),i=src.indexOf('RabLoad.create(');assert.ok(i>=0,p);
    const m=src.slice(i,i+400).match(/rules:\[([^\]]*)\]/);assert.ok(m,p+' offers no Rules');assert.deepStrictEqual(m[1].split(',').map(x=>x.replace(/['" ]/g,'')),want);want.forEach(w=>named.add(w));}
  assert.deepStrictEqual([...named].sort(),Object.keys(J.games).sort(),'a ruleset folder no loading screen offers');
  const get=async p=>new Uint8Array(fs.readFileSync(path.join(__dirname,'../rulesets',p)));
  const z=await L.rulesZip({game:'xeen',rules:['xeen','xeen-swords']},get),o=await Z.open(new Blob([z.bytes]));
  assert.strictEqual(z.name,'xeen-rules.zip');assert.strictEqual(o.entries.length,J.games.xeen.files.length+J.games['xeen-swords'].files.length);assert.ok(o.entries.some(e=>e.path==='xeen-swords/items.yaml'));
  const u=await L.rulesZip({game:'underworld',rules:'underworld'},get),uo=await Z.open(new Blob([u.bytes]));assert.ok(uo.entries.some(e=>e.path==='underworld/uw2/spells.yaml'));
  await assert.rejects(L.rulesZip({game:'x',rules:['nothing']},get),/no rules are listed/);assert.deepStrictEqual(L.rulesOf({rules:['../x','ok']}),['ok']);});
const I=require('../import/iso.js');
function iso(){const S=2048,d=Buffer.alloc(24*S);d[16*S]=1;d.write('CD001',16*S+1);
  const rec=(name,lba,size,dir)=>{const nm=Buffer.from(name),r=Buffer.alloc(33+nm.length+((nm.length+1)&1));r[0]=r.length;r.writeUInt32LE(lba,2);r.writeUInt32LE(size,10);r[25]=dir?2:0;r[32]=nm.length;nm.copy(r,33);return r;};
  rec('\0',18,S,true).copy(d,16*S+156);let o=18*S;for(const r of [rec('\0',18,S,true),rec('\x01',18,S,true),rec('GAME',19,S,true)]){r.copy(d,o);o+=r.length;}
  o=19*S;for(const r of [rec('\0',19,S,true),rec('\x01',18,S,true),rec('A.TXT;1',20,5,false)]){r.copy(d,o);o+=r.length;}d.write('hello',20*S);return d;}
await ok('iso: plain 2048',async()=>{const z=await I.openIso(new Blob([iso()]));assert.strictEqual(Buffer.from(await z.get('game/a.txt')).toString(),'hello');assert.strictEqual(z.raw,false);});
await ok('iso: raw 2352 sectors',async()=>{const p=iso(),n=p.length/2048,r=Buffer.alloc(n*2352);for(let i=0;i<n;i++)p.copy(r,i*2352+24,i*2048,(i+1)*2048);
  const z=await I.openIso(new Blob([r]));assert.strictEqual(z.raw,true);assert.strictEqual(Buffer.from(await z.get('GAME/A.TXT')).toString(),'hello');});
await ok('iso: blob() points into the image, plain and raw, the same bytes as get()',async()=>{const p=iso(),z=await I.openIso(new Blob([p]));const b=z.blob('game/a.txt');assert.strictEqual(b.size,5);assert.strictEqual(Buffer.from(await b.arrayBuffer()).toString(),'hello');assert.strictEqual(z.blob('nope'),null);
  const n=p.length/2048,r=Buffer.alloc(n*2352);for(let i=0;i<n;i++)p.copy(r,i*2352+24,i*2048,(i+1)*2048);const zr=await I.openIso(new Blob([r]));assert.strictEqual(Buffer.from(await zr.blob('GAME/A.TXT').arrayBuffer()).toString(),'hello');});
await ok('zip: blob() unpacks as a stream, told as it goes, and stops a liar',async()=>{const big='abc'.repeat(400000),z=await Z.open(zip([{name:'d/x.iso',data:big,deflate:true}]),{maxRatio:1e6});let ticks=0,last=0;
  const b=await z.entries[0].blob(n=>{ticks++;last=n;});assert.strictEqual(b.size,big.length);assert.strictEqual(last,big.length);assert.ok(ticks>=1);assert.strictEqual(Buffer.from(await b.arrayBuffer()).toString(),big);
  const s=await Z.open(zip([{name:'s.bin',data:'stored'}]));assert.strictEqual(Buffer.from(await (await s.entries[0].blob()).arrayBuffer()).toString(),'stored');
  const l=await Z.open(zip([{name:'MODS/a/x.bin',data:'x'.repeat(3000000),deflate:true,usize:100}]));await assert.rejects(l.entries[0].blob(),/more than it says/);});
await ok('iso: not a CD in words',async()=>{await assert.rejects(I.openIso(new Blob([Buffer.alloc(60000)])),/not a CD image/);await assert.rejects(I.openNrg(new Blob([Buffer.alloc(100)])),/not a Nero/);});
await ok('zip: an entry that lies about its size stops early',async()=>{const z=await Z.open(zip([{name:'MODS/a/x.bin',data:'x'.repeat(3000000),deflate:true,usize:100}]));
  const t=process.memoryUsage().rss;await assert.rejects(z.entries[0].read(),/more than it says/);assert.ok(process.memoryUsage().rss-t<200<<20);});
await ok('iso: a folder pointing at itself does not hang',async()=>{const d=iso(),S=2048;
  const rec=(name,lba)=>{const nm=Buffer.from(name),r=Buffer.alloc(33+nm.length+((nm.length+1)&1));r[0]=r.length;r.writeUInt32LE(lba,2);r.writeUInt32LE(S,10);r[25]=2;r[32]=nm.length;nm.copy(r,33);return r;};
  let o=19*S+120;for(let k=0;k<20;k++){const r=rec('L'+k,19);r.copy(d,o);o+=r.length;}const t=Date.now();await I.openIso(new Blob([d]));assert.ok(Date.now()-t<5000);});

/* the shared automap's memory (ui/automap.js): the ways an automap usually goes wrong */
{const AM=require('../ui/automap.js');
 /* a 5x5 level with a wall down column 2, except a door at (2,1) and a secret door at (2,3) */
 const wall=(x,y,dx)=>dx!==0&&((x===1&&dx===1)||(x===2&&dx===-1)||(x===2&&dx===1&&false)||(x===3&&dx===-1));
 const blocked=(x,y,dx,dy,secretFound)=>{const nx=x+dx;if(dx===0)return false;const crosses=(x<=1&&nx>=2)||(x>=2&&nx<=1);if(!crosses)return false;if(y===1)return false;if(y===3)return !secretFound;return true;};
 const look=(found)=>({radius:6,open:(x,y,dx,dy)=>!blocked(x,y,dx,dy,found)});
 await ok('automap: nothing seen through a wall',()=>{const A=AM.create().level('a',5,5);A.reveal('a',0,4,look(false));
   assert.ok(A.seen('a',1,4)&&!A.seen('a',2,4)&&!A.seen('a',4,4),'the far side of the wall stays unseen');});
 await ok('automap: an open door lets sight through, a secret one only once found',()=>{const A=AM.create().level('a',5,5);A.reveal('a',1,1,look(false));
   assert.ok(A.seen('a',3,1),'seen through the door');const B=AM.create().level('b',5,5);B.reveal('b',1,3,{radius:1,open:look(false).open});assert.ok(!B.seen('b',2,3),'secret door hides the square');
   B.reveal('b',1,3,{radius:1,open:look(true).open});assert.ok(B.seen('b',2,3),'found, it shows');});
 await ok('automap: explored squares and notes survive saving, loading and changing level',()=>{const A=AM.create().level('lv1',5,5).level('lv2',8,8);
   A.reveal('lv1',0,0,{radius:2});A.mark('lv2',7,7);const id=A.note('lv1',1,1,'Lever here','note');A.note('lv2',3,3,'Trap!','danger');
   const back=AM.fromJSON(JSON.parse(JSON.stringify(A.toJSON())));assert.deepStrictEqual(back.notes,[]);const B=back.map;
   assert.strictEqual(B.count('lv1'),A.count('lv1'));assert.ok(B.seen('lv2',7,7)&&!B.seen('lv2',6,7));
   assert.strictEqual(B.notes('lv1')[0].text,'Lever here');assert.strictEqual(B.notes('lv2')[0].kind,'danger');assert.ok(A.unnote('lv1',id)&&!A.notes('lv1').length);});
 await ok('automap: two levels with the same number or name never share a map',()=>{const A=AM.create().level('uw1:2',64,64).level('uw2:2',64,64);A.mark('uw1:2',5,5);
   assert.ok(A.seen('uw1:2',5,5)&&!A.seen('uw2:2',5,5));assert.throws(()=>A.level('uw1:2',32,32),/64 by 64/);});
 await ok('automap: a damaged map memory is named, never thrown',()=>{const r=AM.fromJSON({format:'nope'});assert.ok(r.notes.length&&r.map.levels().length===0);
   const r2=AM.fromJSON({format:'rabblings-automap',version:1,levels:{good:{w:4,h:4,seen:'',notes:[]},bad:{w:-1,h:4}}});assert.deepStrictEqual(r2.map.levels(),['good']);assert.ok(/bad/.test(r2.notes[0]));});
 await ok('automap: an older save\'s explored squares are brought in',()=>{const A=AM.create();assert.strictEqual(A.adopt('x',10,10,[0,11,99,500,-1]),3);assert.ok(A.seen('x',1,1)&&A.seen('x',9,9));});}

/* the shared journal's memory (ui/journal.js) */
{const JN=require('../ui/journal.js');
 await ok('journal: the same key adds to one entry, quests open and close',()=>{const J=JN.create();const a=J.add({key:'q:gem',kind:'quest',title:'The gem',text:'Find the gem.'});
   assert.strictEqual(J.add({key:'q:gem',text:'It is on level 3.'}),a);assert.strictEqual(J.size,1);assert.ok(/Find the gem\.\nIt is on level 3\./.test(J.list()[0].text));
   J.add({key:'q:gem',text:'It is on level 3.'});assert.strictEqual((J.list()[0].text.match(/level 3/g)||[]).length,1,'the same words are not added twice');
   assert.strictEqual(J.list({kind:'quest',open:true}).length,1);J.done('q:gem');assert.strictEqual(J.list({open:true}).length,0);});
 await ok('journal: search finds every word, ignoring case and accents',()=>{const J=JN.create();J.add({kind:'talk',title:'Gwen',text:'The Café is past the bridge.'});J.add({kind:'talk',text:'Nothing here.'});
   assert.strictEqual(J.search('cafe BRIDGE').length,1);assert.strictEqual(J.search('cafe moon').length,0);});
 await ok('journal: only the player\'s own notes can be changed',()=>{const J=JN.create();const g=J.add({text:'Game text'}),n=J.note('Mine',{about:g});
   assert.ok(!J.edit(g,'x')&&!J.remove(g));assert.ok(J.edit(n,'Mine, changed')&&J.list({kind:'note'})[0].text==='Mine, changed');assert.ok(J.remove(n)&&J.size===1);});
 await ok('journal: saved and read back, newest first, and damage is named',()=>{const J=JN.create();J.add({text:'one'});J.add({text:'two',place:'Level 2'});J.note('mine');
   const B=JN.fromJSON(JSON.parse(JSON.stringify(J.toJSON()))).journal;assert.deepStrictEqual(B.list().map(e=>e.text),['mine','two','one']);
   assert.strictEqual(B.list({place:'Level 2'}).length,1);const id=B.add({text:'three'});assert.ok(!J.toJSON().items.some(e=>e.id===id)||id>3);
   assert.ok(JN.fromJSON(null).notes.length===1);});
 await ok('a damaged or hostile journal or map memory loads quickly and says what it left out',()=>{const J=require('../ui/journal.js'),A=require('../ui/automap.js');
  const items=[];for(let i=0;i<60000;i++)items.push({id:i%7,title:'x',seq:i});let t=Date.now();const r=J.fromJSON({format:'rabblings-journal',version:1,items});assert.ok(Date.now()-t<2000);assert.ok(r.notes.length===1);
  for(const bad of [null,5,'x',{format:'rabblings-journal',items:[null,7,'s',{id:{}},{title:{toString:null}}]}])J.fromJSON(bad);
  const lv={};for(let i=0;i<5000;i++)lv['L'+i]={w:1024,h:1024,seen:''};lv.bad=null;lv.worse={w:'x',h:-3};t=Date.now();const m=A.fromJSON({format:'rabblings-automap',version:1,levels:lv});
  assert.ok(Date.now()-t<2000);assert.ok(m.map.levels().length<=256);assert.ok(m.notes.some(x=>/left out/.test(x)));
  const S=require('../lib/saves.js'),mem=new Map(),store={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k),key:i=>[...mem.keys()][i],get length(){return mem.size;}};
  const s=S.open({game:'h',id:'1',storage:store});const rec={format:'rabblings-save',game:'h',id:'1',version:1,saved:{},label:{x:1},data:{}};const r2=s.importText(JSON.stringify(rec),'2');
  if(r2.ok){const l=s.list().find(x=>x.slot==='2');assert.ok(typeof l.label==='string'&&typeof l.saved==='string');}});
await ok('journal: an older game journal is brought in, oldest first',()=>{const J=JN.create();assert.strictEqual(J.adopt(['first','','second']),2);assert.deepStrictEqual(J.list().map(e=>e.text),['second','first']);});}
await ok('overlays: the player\'s own mix of wear',()=>{const W=require('../render/weather.js');let kept;const R=W.settings({under:'surf',get:()=>kept,set:o=>{kept=o;}}),by=k=>R.find(r=>r.id==='wear-'+k);
  assert.deepStrictEqual(R.map(r=>r.get()),['normal',true,true,true,true,true]);assert.ok(R.every(r=>r.under==='surf'&&r.note&&r.label.split(' ').length<3));assert.deepStrictEqual(W.wear(kept,'stone',.6),{intensity:.6,without:[]});
  by('amount').set('heavy');by('moss').set(false);by('wood').set(false);assert.deepStrictEqual(W.wear(kept,'stone',.6),{intensity:.96,without:['moss']});assert.strictEqual(W.wear(kept,'wood',.6),null);assert.strictEqual(W.wear(kept,'stone',.9).intensity,1);assert.deepStrictEqual(R.map(r=>r.get()),['heavy',true,true,false,true,false]);});
await ok('picture styles: one row for every game\'s menu',()=>{const U=require('../render/upscale.js');let v='nonsense';const r=U.setting({get:()=>U.styleOf(v),set:x=>{v=x;}});assert.strictEqual(r.get(),'scale2x');assert.strictEqual(r.options[0][0],'orig');assert.strictEqual(U.setting({under:'art'}).tab,'how');
  for(const [k] of r.options.slice(1)){r.set(k);assert.strictEqual(r.get(),k);assert.ok(U.MODES.some(m=>m[0]===k));}assert.ok(r.options.every(o=>o[1].split(' ').length<3),'short labels');assert.strictEqual(U.setting({id:'b',styles:[['x','X']]}).options.length,1);});
await ok('pictures: restyled in place, and the file\'s own picture back when nothing is chosen',()=>{const U=require('../render/upscale.js'),W=require('../render/weather.js'),was={u:globalThis.RabUpscale,w:globalThis.RabWeather};
  globalThis.RabUpscale={...U,apply:(c,m)=>({...c,style:m,width:c.width*(m==='scale4x'?4:2)})};globalThis.RabWeather={...W,guess:()=>'stone',apply:(c,m,o)=>({...c,worn:m,seed:o.seed})};
  try{const V=require('../render/view3d.js');let drawn=0;const T={LinearFilter:'l',NearestFilter:'n',LinearMipmapLinearFilter:'m'},P=V.pictures(T,()=>drawn++),pic=n=>({width:n,height:n,getContext(){}}),tx=()=>({on:{},addEventListener(k,f){this.on[k]=f;}});
   const raw={raw:1},a=pic(64),t=P.adopt(tx(),a,{plain:raw,mips:true,material:'auto',name:'wall'});assert.strictEqual(t.image,raw);assert.deepStrictEqual([t.magFilter,t.minFilter],['n','m']);
   const s=P.adopt(tx(),pic(64),{}),big=P.adopt(tx(),pic(512),{});P.setLook({style:'scale4x',wear:{}});assert.strictEqual(t.image.style,'scale4x');assert.strictEqual(t.image.worn,'stone');assert.ok(!s.image.worn,'only what is a wall is worn');assert.strictEqual(big.image.style,'scale2x','large pictures only once');
   P.setLook({style:'smooth',wear:null});assert.strictEqual(t.image,raw);assert.strictEqual(t.magFilter,'l');P.setLook({style:'nonsense'});assert.strictEqual(P.style,'orig');assert.strictEqual(t.magFilter,'n');s.on.dispose();P.setLook({style:'scale2x'});assert.ok(!s.image.style,'a texture that is gone is left alone');}
  finally{globalThis.RabUpscale=was.u;globalThis.RabWeather=was.w;}});
await ok('every game has the badge menu, picture styles and overlays',()=>{const fs=require('fs'),R=require('path').join(__dirname,'..')+'/',G={doom:'dmain.js',quarantine:'qmain.js',thunder:'tmain.js',underworld:'page.js',xeen:'main.js','ascension/demo':'index.html'};
  for(const [d,f] of Object.entries(G)){const page=fs.readFileSync(R+d+'/index.html','utf8');for(const x of ['ui/menu.js','ui/options.js','render/upscale.js','render/weather.js'])assert.ok(page.includes(x),d+' loads '+x);
   const at=x=>page.indexOf(x),own=d==='xeen';assert.ok(own?at('clock.js')>0:at('lib/clock.js')>0&&at('lib/clock.js')<at('three.min.js')+(at('three.min.js')<0?1e9:0),d+' can stop its clock');
   const all=fs.readdirSync(R+d).filter(x=>/\.(js|html)$/.test(x)).map(x=>fs.readFileSync(R+d+'/'+x,'utf8')).join('\n');assert.ok(/RabMenu\.create\(/.test(all)&&(/lookRows\(/.test(all)||own&&/RabUpscale\.setting\(/.test(all)&&/RabWeather\.settings\(/.test(all)),d+' offers them');}});
await ok('Star Trail\'s fight: everything the original\'s menus offer is on the Controls page, and every key does something',()=>{const fs=require('fs'),R=require('path').join(__dirname,'..')+'/',H=fs.readFileSync(R+'roa2/roa2hud.js','utf8'),A=fs.readFileSync(R+'roa2/roa2classicfight.js','utf8');
  const page=H.slice(H.indexOf('function controls('),H.indexOf('function autoNext(')),turn=/async function turn\(u,run\)[\s\S]*?\],u\);/.exec(A)[0],ids=[...turn.matchAll(/id:'(\w+)'/g)].map(m=>m[1]);assert.strictEqual(ids.length,10);
  const as={cast:'spell',items:'item',options:'values',computer:'auto:one',again:'repeat'};for(const id of [...ids,'drop','mode:','auto:all','auto:end','magic:'])assert.ok(page.includes("'"+(as[id]||id)),id+' is on the page');
  const keys=/const KEYS=\{([^}]*)\}/.exec(H)[1];for(const m of keys.matchAll(/:'(\w+)'/g))assert.ok(H.includes("case '"+m[1]+"'"),m[1]+' does something');
  const speeds=x=>[...x.matchAll(/\['(slow|normal|fast|faster|off)','/g)].map(m=>m[1]).join();assert.strictEqual(speeds(/const SPEEDS=.*?\]\]/.exec(H)[0]),'slow,normal,fast,faster,off');});
await ok('one game\'s settings, opened twice on a page, never wipe each other',()=>{const O=require('../ui/options.js'),was=globalThis.localStorage,m=new Map();globalThis.localStorage={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};
  try{const a=O.store('t'),b=O.store('t');a.set('look',{style:'x'});b.set('sfx',3);a.set('look',{style:'y'});b.set('sfx',4);assert.deepStrictEqual(O.store('t').all(),{look:{style:'y'},sfx:4});}finally{globalThis.localStorage=was;}});
await ok('leaving with no room hands over the game as it is now, never an older one',async()=>{const Sv=require('../lib/saves.js'),M=require('../ui/menu.js'),mem=Sv.memoryStore();let full=false;const st={getItem:k=>mem.getItem(k),key:i=>mem.key(i),get length(){return mem.length;},removeItem:k=>mem.removeItem(k),setItem:(k,v)=>{if(full)throw new Error('full');mem.setItem(k,v);}};
  const S=Sv.open({game:'t',storage:st});let at='old',can=true;const K=M.savesFor({store:()=>S,slots:[['1','Place 1']],menu:()=>null,playing:()=>true,can:()=>can,save:k=>{const r=S.save(k,{at},at);return r.ok?'':r.error;},load(){}});
  assert.ok(S.save('1',{at},at).ok);assert.strictEqual(S.unsaved(),null);at='new';full=true;const l=K.leave();assert.ok(l.why&&l.file&&!l.old);assert.strictEqual(JSON.parse(await S.unsaved().blob.text()).data.at,'new');assert.ok(/new/.test(S.unsaved().name));
  can=false;const c=K.leave();assert.ok(c.old&&c.file&&/last save/.test(c.why));S.remove('1');const n=K.leave();assert.ok(!n.file&&/lost/.test(n.why));full=false;S.save('1',{at},at);assert.strictEqual(S.unsaved(),null);});
await ok('spoken orders: the longest phrase wins, numbers as words or digits, other languages',()=>{const V=require('../input/voice.js'),Y=require('../mod/yaml.js'),y=Y.parse(require('fs').readFileSync(require('path').join(__dirname,'../rulesets/aotd/voice.yaml'),'utf8'));
  const O=y.languages.en.orders,m=t=>V.match(O,t);assert.deepStrictEqual([m('Fire tube three!').do,m('Fire tube three!').n],['fire',3]);assert.strictEqual(m('fire 2').n,2);assert.strictEqual(m('fire').n,null);
  assert.strictEqual(m('secure from silent running').n,0);assert.strictEqual(m('crash dive').do,'crash');assert.strictEqual(m('hello there'),null);assert.strictEqual(V.match(y.languages.de.orders,'Rohr drei los').n,3);const ys=Y.parse(require('fs').readFileSync(require('path').join(__dirname,'../input/voice.yaml'),'utf8'));assert.strictEqual(V.match(ys.languages.en.orders,'crash dive').do,'crash');
  let heard=null;const v=V.create({orders:O,act:(id,n)=>{heard=[id,n];}});assert.strictEqual(v.supported,false);assert.strictEqual(v.start(),false);v.hear('all stop');assert.deepStrictEqual(heard,['telegraph','stop']);});
console.log(process.exitCode?'some tests failed':'all '+n+' passed');
})();
