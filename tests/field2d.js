/* The flat field for 2D games and the CD track list (render/field2d.js, import/cue.js): the parts without a screen. Run: node tests/field2d.js */
const F=require('../render/field2d.js'),C=require('../import/cue.js');let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
const b={x:10,y:20,w:640,h:400};ok(JSON.stringify(F.dot(b,320,200,10,20))==='{"x":0,"y":0,"inside":true}','the first dot');const e=F.dot(b,320,200,650,420);ok(e.x===319&&e.y===199&&!e.inside,'past the edge is the last dot, and not inside');
const s=F.eye({},320,200,40);ok(s.from[0]===0&&Math.abs(s.from[1])<1e-9&&Math.abs(Math.tan(20*Math.PI/180)*s.far-100)<1e-9,'straight on, the field just fills the view');
const l=F.eye({lean:45,zoom:2},320,200,40);ok(l.from[1]<0&&Math.abs(l.far-s.far/2)<1e-9,'leaning moves the eye towards the reader, zoom brings it closer');
const t=C.read('FILE "disc.bin" BINARY\n TRACK 01 MODE1/2352\n  INDEX 01 00:00:00\n TRACK 02 AUDIO\n  INDEX 00 00:02:00\n  INDEX 01 00:04:00\n');ok(t.length===2&&!t[0].audio&&t[1].audio&&t[1].start===300*2352&&t[1].from===150*2352&&t[0].file==='DISC.BIN','tracks and where they begin');
ok(C.audio(t,2,()=>new Blob([new Uint8Array(301*2352)])).size===2352&&C.audio(t,1,()=>null)===null,'an audio track is cut out of the image');
console.log('field2d: '+n+' checks passed');
