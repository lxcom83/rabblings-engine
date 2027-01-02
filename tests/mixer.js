/* node tests/mixer.js : the loudness reading that lets a quiet tune with a silent start be heard (audio/mixer.js) */
const M=require('../audio/mixer.js'),R=8000;let bad=0;const ok=(c,t)=>{console.log(c?'  ok':'  FAILED',t);if(!c)bad++;};
const tune=(loud,secs,lead)=>{const d=new Float32Array(R*(secs+lead));for(let i=0;i<d.length;i++)d[i]=Math.sin(i*.3)*(i<lead*R?.0005:loud);return d;};
let r=M.level(tune(.3,20,0),R);ok(r.from===0&&r.up===1&&r.to===20,'a tune of full loudness is left as it is');
r=M.level(tune(.05,20,10),R);ok(r.from===10&&r.up>2.5&&r.up<=3.2,'a quiet one starts where it can be heard, and louder');
r=M.level(new Float32Array(R*5),R);ok(r.from===0&&r.up===1&&r.to===5,'silence is left alone');r=M.level(new Float32Array(0),R);ok(r.up===1,'nothing at all does no harm');
console.log(bad?bad+' FAILED':'mixer: all passed');process.exit(bad?1:0);
