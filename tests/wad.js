// Ascension WAD import checks. Needs three.js: NODE_PATH=<folder with three> node tests/wad.js
const assert=require('assert'),THREE=require('three'),WAD=require('../import/doom/wad.js'),MESH=require('../import/doom/wadmesh.js'),FX=require('./wad_fixture.js');
let n=0;const ok=(c,msg)=>{assert(c,msg);n++;};

for(const [label,bytes,format] of [['doom',FX.doomWad(),'doom'],['hexen',FX.hexenWad(),'hexen'],['udmf',FX.udmfWad(),'udmf']]){
 const w=WAD.readWad(bytes,label);
 ok(w.maps.length===1&&w.maps[0].name==='MAP01'&&w.maps[0].format===format,label+': finds MAP01 as '+format);
 const m=WAD.loadMap(w.maps[0]),info=WAD.describe(m),r=info.report;
 ok(m.sectors.length===4&&m.lines.length===22,label+': 4 rooms, 22 lines (got '+m.sectors.length+', '+m.lines.length+')');
 ok(r.hasStart&&info.start.x===100&&info.start.y===100,label+': player start');
 ok(r.enemies===2,label+': two enemies (got '+r.enemies+')');
 ok(r.exits===1,label+': one exit');
 ok(r.secrets===1,label+': one secret room');
 if(format!=='hexen')ok(r.keys.includes('blue'),label+': blue key');
 ok(info.things.some(t=>t.role==='unknown'&&t.type===9999),label+': unknown thing kept and reported');
 const doors=info.actions.filter(a=>a.action==='door');
 ok(doors.length===2&&doors.every(a=>a.manual&&a.trigger==='use'&&a.sectors[0]===1),label+': two use-doors open room D');
 const lift=info.actions.find(a=>a.action==='lift');ok(lift&&lift.sectors[0]===3&&lift.repeat,label+': repeat lift moves room N');
 ok(info.sectors[3].surface==='ooze'&&info.sectors[2].sky,label+': ooze floor and sky ceiling');

 const lv=MESH.buildLevel(THREE,info);
 ok(lv.warnings.length===0,label+': no build warnings '+JSON.stringify(lv.warnings));
 ok(lv.sectorAt(100,100)===0&&lv.sectorAt(230,230)===-1&&lv.sectorAt(576,256)===1&&lv.sectorAt(700,150)===2&&lv.sectorAt(850,250)===3,label+': room lookup, pillar is solid');
 // room A floor area should be 512*512 minus the 64*64 pillar
 const {loops}=MESH.sectorLoops(m),tA=MESH.sectorTris(THREE,loops[0]);let a=0;for(let i=0;i<tA.length;i+=6)a+=Math.abs((tA[i+2]-tA[i])*(tA[i+5]-tA[i+1])-(tA[i+4]-tA[i])*(tA[i+3]-tA[i+1]))/2;
 ok(Math.abs(a-(512*512-64*64))<1,label+': room A floor area '+a);
 const tB=MESH.sectorTris(THREE,loops[2]);let b=0;for(let i=0;i<tB.length;i+=6)b+=Math.abs((tB[i+2]-tB[i])*(tB[i+5]-tB[i+1])-(tB[i+4]-tB[i])*(tB[i+3]-tB[i+1]))/2;
 ok(Math.abs(b-(384*256-100*100))<1,label+': room B floor area with the platform cut out '+b);
 let tris=0,bad=0;lv.group.traverse(o=>{if(o.geometry){const p=o.geometry.attributes.position.array;tris+=p.length/9;for(const v of p)if(!Number.isFinite(v))bad++;}});
 ok(tris>40&&bad===0,label+': '+tris+' triangles, all numbers sane');
 ok(lv.dynamic.has(1)&&lv.dynamic.has(3),label+': door and lift rooms are movable pieces');
 const before=lv.group.getObjectByName('piece-1');lv.setHeights(1,undefined,124);const after=lv.group.getObjectByName('piece-1');
 ok(before!==after&&lv.heights(1).ceil===124,label+': door opens (piece rebuilt)');
 let doorWall=0;after.traverse(o=>{if(o.geometry)doorWall+=o.geometry.attributes.position.count;});ok(doorWall>0,label+': open door has walls and floor');
}

// damaged files fail with a plain message
assert.throws(()=>WAD.readWad(new Uint8Array([1,2,3,4,5,6,7,8,9,10,11,12,13]),'x.wad'),/not a WAD/);
const cut=FX.doomWad().slice(0,200);assert.throws(()=>WAD.readWad(cut,'cut.wad'),/damaged/);n+=2;
console.log('wad tests passed:',n);
