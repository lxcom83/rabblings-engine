/* The Rabblings menu (ui/menu.js): the part with no page in it. Run: node tests/menu.js */
const M=require('../ui/menu.js');let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
const P=M.pending();
ok(P.size===0,'starts with nothing waiting');
P.put('a',1,2);ok(P.size===1&&P.get('a',1)===2&&P.has('a'),'a change waits');
P.put('b',5,5);ok(P.size===1&&P.get('b',5)===5&&!P.has('b'),'choosing what is already set is not a change');
P.put('a',1,1);ok(P.size===0,'putting a setting back clears it');
P.put('x',0,1);P.put('y',0,2);const seen=[];P.each((k,v)=>seen.push(k+v));ok(seen.join()==='x1,y2','every waiting change is handed over once');
P.clear();ok(P.size===0,'clear leaves nothing waiting');
const s={a:'r',b:'r',c:'c'};
ok(M.levelOf(['a','b','c'],k=>s[k])===2,'the slider reads the first two on Rabblings');
ok(M.levelOf(['c','a'],k=>s[k])===null,'a mix of the two is not a slider level');
ok(M.levelOf([],k=>s[k])===0,'no options is Classic');
ok(M.KEY==='F10'&&M.TABS.length===5&&M.TABS[0][0]==='how','the key and the five tabs, How it plays first');
console.log('menu: all '+n+' checks passed');
