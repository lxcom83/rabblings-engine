// Xeen reader checks on hand-made files: node tests/xeen.js
const assert=require('assert'),X=require('../xeen/xeen.js'),FX=require('./xeen_fixture.js');
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
ok(X.nameId('A')===65&&X.nameId('ab')===X.nameId('AB'),'names ignore case');
const cc=X.readCC(FX.cc(),'XEEN.CC'),cur=X.readCC(FX.cur(),'XEEN.CUR');
ok(cc.count===2&&cc.has('mm4.pal')&&cc.has('FTOWN1.FWL'),'archive index unscrambled');
ok(cur.xor===0&&cc.xor===0x35,'.CUR is plain, .CC is scrambled');
const p=X.readPalette(cc.get('mm4.pal'));ok(p[3*5]===Math.round(5*255/63)&&p[1]===255,'palette 0-63 to 0-255');
const sp=X.readSprite(cc.get('ftown1.fwl'));ok(sp.count===1,'one frame');
const f=sp.frame(0);ok(f&&f.w===5&&f.h===2,'frame size '+(f&&f.w)+'x'+(f&&f.h));
ok(f.index[0]===7&&f.index[1]===8&&f.index[2]===9&&f.index[4]===9,'plain pixels then a run');
ok(f.alpha[5]===0&&f.index[6]===4&&f.index[7]===5&&f.index[8]===4,'second line starts at x=1 with a two-colour pattern');
const side=X.readSide(cc,cur,'test');
ok(side.mazes.size===2,'two maps read');
const out=side.areas.find(a=>a.outdoors),ind=side.areas.find(a=>!a.outdoors);
ok(out&&out.w===16&&ind&&ind.style==='cstl','outdoor area and castle-style indoor area');
const q=X.square(side.mazes.get(25),5,5);ok(q.north===8&&q.east===0,'north wall at 5,5');
ok(X.square(side.mazes.get(1),0,0).surface===2,'outdoor surface grass');
const m=side.mazes.get(1).mob;ok(m.objectSprites[0]===7&&m.objects.length===1&&m.objects[0].x===3&&m.monsters.length===1&&m.monsters[0].y===7,'objects and monsters placed');
assert.throws(()=>X.readCC(new Uint8Array([1,0,0]),'x.cc'),/too small|not a Xeen/);n++;
/* a hand-made .voc: header, a sound block (rate byte 186 = 14286 a second, 8-bit), a continuation block, the end */
{const SND=require('../xeen/sound.js'),h=[...'Creative Voice File'].map(c=>c.charCodeAt(0));const v=new Uint8Array([...h,0x1a,26,0,0x0a,0x01,0x29,0x11,
 1,5,0,0,186,0,128,255,0, 2,2,0,0,128,128, 0]);const r=SND.readVoc(v);
 ok(r&&r.rate===14286&&r.samples.length===5&&r.samples[0]===0&&r.samples[1]>.99&&r.samples[2]===-1,'voc sound read');ok(SND.readVoc(new Uint8Array(30))===null,'not a voc');}
console.log('xeen tests passed:',n);
