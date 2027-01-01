/* Historical markings (flight/markings.js), headless: node tests/markings.js [-v]
   The player's choice kept (Plain by default), the decal absent by default, on when Historical, off again with nothing
   left behind; only the WW2 Luftwaffe planes carry one; the drawn marking is the right shape, the same way round each side. */
global.window=global;global.THREE=global.THREE||require('../lib/three/three.min.js');
const T=THREE;let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(process.argv.includes('-v'))console.log('ok  '+m);};
const mem={};global.localStorage={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v);},removeItem:k=>{delete mem[k];}};
const RO=require('../ui/options.js'),MK=require('../flight/markings.js'),PS=require('../flight/planes.js');

/* the choice, kept */
ok(MK.mode(RO.store('skies'))==='plain','Plain until the player chooses otherwise');
ok(MK.mode(RO.store('skies'),'historical')==='historical'&&JSON.parse(mem['rabblings.skies.settings']).markings==='historical','Historical is kept in the game\'s settings');
ok(MK.mode(RO.store('skies'))==='historical','and is still set the next time');
MK.mode(RO.store('skies'),'nonsense');ok(MK.mode(RO.store('skies'))==='historical','a word it does not know changes nothing');
MK.mode(RO.store('skies'),'plain');ok(MK.mode(RO.store('skies'))==='plain','and back to Plain');

/* which planes */
const withMark=PS.list.filter(p=>p.marking&&p.marking.fin).map(p=>p.id).sort();
ok(JSON.stringify(withMark)===JSON.stringify(['bf109g','fw190a8']),'only the Bf 109G and Fw 190A-8 carry a tail marking: '+withMark);
ok(PS.list.filter(p=>p.era==='ww1').every(p=>!p.marking),'no WW1 plane takes a decal (their crosses are in their paint)');

/* on and off */
for(const id of ['bf109g','fw190a8']){const info=PS.get(id),F=info.marking.fin,g=new T.Group();
  ok(!MK.has(g)&&MK.set(T,g,info,false)===false&&!MK.has(g),id+': absent by default, and Plain adds nothing');
  ok(MK.set(T,g,info,true)===true&&MK.has(g),id+': Historical puts it on');
  const d=g.getObjectByName(MK.NAME),r=d.getObjectByName(MK.NAME+'-r'),l=d.getObjectByName(MK.NAME+'-l');
  ok(r&&l&&r.position.x>F.x&&l.position.x<-F.x&&r.position.y===F.y&&r.position.z===F.z,id+': a quad on each side of the fin, just proud of the skin, where the plane\'s data puts it');
  const nrm=m=>new T.Vector3().fromBufferAttribute(m.geometry.attributes.normal,0),pos=(m,i)=>new T.Vector3().fromBufferAttribute(m.geometry.attributes.position,i);
  ok(nrm(r).x>.99&&nrm(l).x<-.99,id+': each facing out of its own side');
  /* read the right way round from each side: the picture's right (vertex 1 less vertex 0) runs to the nose on the right side, to the tail on the left */
  ok(pos(r,1).z-pos(r,0).z<0&&pos(l,1).z-pos(l,0).z>0,id+': not mirrored on either side');
  ok(MK.set(T,g,info,true)===true&&g.children.filter(c=>c.name===MK.NAME).length===1,id+': asked twice, still one');
  let freed=0;d.traverse(m=>{if(m.isMesh){m.geometry.addEventListener('dispose',()=>freed++);m.material.addEventListener('dispose',()=>freed++);}});
  ok(MK.set(T,g,info,false)===false&&!MK.has(g)&&freed===4,id+': Plain takes it off again and frees it, with no reload');}
ok(MK.set(T,new T.Group(),PS.get('spitfire-ix'),true)===false&&MK.set(T,new T.Group(),PS.get('sopwith-camel'),true)===false,'a Spitfire or a Camel takes none even when Historical');

/* the drawn marking */
const t=MK.texture(T),N=t.image.width,D=t.image.data,span=t.userData.span,pad=(span-5)/2;
const at=(cx,cy)=>{const px=Math.floor((pad+cx+.5)/span*N),py=Math.floor((1-(pad+cy+.5)/span)*N),i=(py*N+px)*4;return D[i+3]?(D[i]<60?'black':'white'):'clear';};   /* cy 0: the top row */
ok(at(2,2)==='black'&&at(2,0)==='black'&&at(0,2)==='black','black bars upright and across');
ok(at(3,0)==='black'&&at(4,4)==='black'&&at(0,4)==='black'&&at(0,0)==='black','the arms turn clockwise: top to the right, right down, bottom to the left, left up');
ok(at(1,0)==='clear'&&at(4,1)==='clear'&&at(3,4)==='clear'&&at(0,3)==='clear','with the open spaces between them');
let white=0,clear=0;for(let i=0;i<N*N;i++){if(D[i*4+3]&&D[i*4]>200)white++;if(!D[i*4+3])clear++;}
ok(white>N*N*.05&&white<N*N*.3,'a thin white outline ('+Math.round(white/N/N*100)+'% of the picture)');
ok(D[3]===0&&D[(N*N-1)*4+3]===0&&clear>N*N*.2,'the corners and spaces see-through');
ok(t.isDataTexture,'drawn in code, no art file');
console.log('markings: all '+n+' checks passed');
