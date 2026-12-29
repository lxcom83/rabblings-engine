/* Aces of the Deep's careers in the shared saves (aotd/aotdsaves.js on lib/saves.js). No game files needed.  node tests/aotd_saves.js */
'use strict';
const S=require('../lib/saves.js'),C=require('../aotd/aotdsaves.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else console.log('ok    '+what);};
const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size;}};};
const career=(name,number)=>({name,type:2,day:14805,tons:0,score:0,rank:0,number,flotilla:7,base:2,period:0});
const storage=store(),old={careers:[career('Old',64),null,career('Older',65)]},keep={get:k=>old[k],set:(k,v)=>{old[k]=v;}};
const open=()=>S.open({game:'aotd',id:'t',version:1,storage});
const K=C.create(open(),keep);
check(K.list()[0].name==='Old'&&K.list()[2].name==='Older'&&!K.list()[1],'the careers kept the old way are moved in, each at its place');
const l=K.list();l[1]=career('New',66);delete l[0];check(K.set(l)===''&&K.get(1).name==='New'&&!K.get(0),'one added, one removed');
const t=K.S.exportText('1');check(K.S.importText(t,'3').ok&&K.get(3).name==='New','a career out as text and back into another place');
K.S.save('4',{name:5});check(K.get(4)===null&&K.taken(4)&&!K.list()[4],'a save that is not a career is not read, and its place is not written over unasked');
check(C.create(open(),keep).list().filter(Boolean).length===3,'nothing moved in twice');
console.log('aotd saves: '+(bad?bad+' of '+n+' checks FAILED':'all '+n+' checks passed'));process.exit(bad?1:0);
