/* The career's newspapers (redbaron/rbnews.js): made-up files of the game's layout, then the player's own if a folder is given.
   node tests/rbnews.js [Data folder] */
'use strict';
const fs=require('fs'),N=require('../redbaron/rbnews.js'),C=require('../redbaron/rbcampaign.js');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL',m);}};
/* two records after the 68 bytes before them: a paper for the British on 6 April 1917, a report for all on 1 May */
const b=new Uint8Array(68+32);const rec=(i,id,y,m,d,nations,kind,texts)=>{const o=68+i*16;b[o]=id&255;b[o+1]=id>>8;b.set([y,m,d,0,nations,1<<(kind-1),texts],o+4);};
rec(0,472,17,4,6,4,2,1);rec(1,500,17,5,1,15,5,1);
const L=N.events(b,C.day);
ok(L.length===2&&L[0].id===472&&L[0].kind===2&&L[1].kind===5,'the records');
ok(N.fileName(L[0],1)==='ch047221.txt','the file of an event');
ok(N.due(L,'british',C.day(1917,4,1),C.day(1917,4,6)).length===1,'due on its day');
ok(N.due(L,'british',C.day(1917,4,6),C.day(1917,6,1)).map(e=>e.kind).join()==='5','not again; then the report, when its day has passed');
ok(N.due(L,'german',C.day(1917,4,1),C.day(1917,6,1)).map(e=>e.id).join()==='500','not another nation\'s paper, but the report for all');
{const two=new Uint8Array(68+16);two[68]=9;two.set([17,4,6,0,15,1|4,1],72);const e=N.events(two,C.day)[0],P={nation:'german',day:C.day(1917,5,1),paperDay:C.day(1917,4,1)},g=r=>N.collect(Object.assign({},P),{events:[e],rnd:()=>r,dateOf:C.dateOf,text:f=>'Words '+f});
 ok(e.kinds.join()==='1,3'&&g(0)[0].kind===1&&g(.9)[0].kind===3&&g(.9)[0].body==='Words ch000931.txt','a date with two kinds of page shows one, by a throw');}
ok(N.aceFile('german','british')==='acedtga.txt'&&N.aceFile('french','french')==='acedtaa.txt','an ace\'s file by the sides');
const s=N.story('Head\r\nTitle\r\n\r\n%s %s of %s fell on %s.\r\n\0\0',['Ann','Other','No Squadron','04/03/1917']);
ok(s.head==='Head'&&s.title==='Title'&&s.body==='Ann Other of No Squadron fell on 04/03/1917.','a story and its blanks');
const pl={nation:'british',born:'british',day:C.day(1917,4,8),news:[{kind:'death',name:'Ann Other',ace:'a1',day:C.day(1917,4,3)},{kind:'death',name:'No Ace',day:C.day(1917,4,3)}]};
const o={events:L,dateOf:C.dateOf,squadron:'60 Squadron',rnd:()=>0,text:f=>f==='acedtaa.txt'?'Lost\nMourned\n\n%s %s, %s, %s':f==='ch047221.txt'?'War\nDeclared\nWords':null};
ok(!N.collect(pl,o).length&&pl.paperDay===pl.day,'the first look only notes the day');
pl.paperDay=C.day(1917,4,1);const got=N.collect(pl,o);
ok(got.length===2&&got[0].body==='Ann Other, 60 Squadron, 04/03/1917'&&got[1].head==='War','the ace first, then the news; a pilot who was no ace gets none');
ok(!N.collect(pl,o).length,'once only');
const dir=process.argv[2];
if(dir){require('../redbaron/rbfiles.js');const R=require('../redbaron/rbfiles.js'),V=R.vol(new Uint8Array(fs.readFileSync(dir+'/rbshell.vol')));
  const E=N.events(V.get('camphist.dat'),C.day),text=f=>{const x=V.get(f);return x?Buffer.from(x).toString('latin1'):null;},papers=E.filter(e=>e.kinds.includes(2));
  ok(E.length>250&&papers.length>50,'the game\'s events: '+E.length+', newspapers '+papers.length);
  ok(E.filter(e=>text(N.fileName(e,1))).length>E.length*.97,'nearly every event has its file');
  ok(papers.every(e=>{const x=N.story(text(N.fileName(e,1,2))||'',[]);return !x||x.head&&x.body;}),'each newspaper has a headline and a column');
  for(const k of [1,3,4,5]){const K=E.filter(e=>e.kinds.includes(k)),W=N.PAGES[k],pics=[W.over,W.sheet,W.mask].filter(Boolean).map(x=>x.pic);ok(K.length>5&&K.filter(e=>N.plain(text(N.fileName(e,1,k))||'')).length>K.length*.95&&pics.every(x=>V.has(x)),'kind '+k+': '+K.length+' dates, their words and pictures');}
  ok(['aa','ag','ga','gg'].every(k=>/%s/.test(text('acedt'+k+'.txt')||'')),'the four stories of an ace lost');}
console.log((n-bad)+' of '+n+' checks passed');process.exit(bad?1:0);
