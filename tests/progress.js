// Every game's progress.yaml (docs/PROGRESS.md): node tests/progress.js. Needs nothing but the repository.
const assert=require('assert'),fs=require('fs'),path=require('path'),Y=require('../mod/yaml.js'),P=require('../lib/progress.js'),ROOT=path.join(__dirname,'..');
let n=0;const ok=(c,m)=>{assert(c,m);n++;console.log('  ok',m);};
/* every folder of the engine's top level that keeps one, and every game that should */
const found=fs.readdirSync(ROOT).filter(d=>fs.existsSync(path.join(ROOT,d,'progress.yaml')));
ok(P.GAMES.every(g=>found.includes(g)),'every game keeps a progress.yaml ('+P.GAMES.filter(g=>!found.includes(g)).join(', ')+' missing)');
ok(found.every(g=>P.GAMES.includes(g)),'every progress.yaml is in lib/progress.js\'s list of games, so the page finds it ('+found.filter(g=>!P.GAMES.includes(g)).join(', ')+')');
const all={};
for(const g of found){const t=fs.readFileSync(path.join(ROOT,g,'progress.yaml'),'utf8');let d;
 try{d=Y.parse(t);}catch(e){assert.fail(g+'/progress.yaml cannot be read: '+e.message);}
 const p=P.check(d,g);ok(!p.length,g+': valid'+(p.length?' ('+p.join('; ')+')':''));all[g]=d;
 /* a part-done figure is an estimate: the line says why */
 const bare=t.split('\n').filter(l=>/^\s+[a-z]+:\s*\d+\s*$/.test(l));ok(!bare.length,g+': every percentage says why in a comment'+(bare.length?' ('+bare.map(s=>s.trim()).join(', ')+')':''));
 if(d.play)ok(fs.existsSync(path.join(ROOT,d.play)),g+': its page '+d.play+' is there');
 const s=P.sum(d);ok(s.score>=0&&s.score<=100&&s.stage>=1&&s.stage<=4&&s.stages.length===4,g+': overall '+s.score+'%, stage '+s.stage+' of 4, '+s.todo.length+' still to do');}
/* the games the engine owner has listed (29 December 2026) */
const listed=Object.keys(all).filter(g=>all[g].listed);
ok(['redbaron','aotd','aces','xeen','underworld','thunder','quarantine','doom','roa2','battletech','mw2'].every(g=>listed.includes(g))&&listed.length===11,'the eleven listed games: '+listed.join(', '));
ok(['deep','skies','edefence','ascension'].every(g=>all[g]&&all[g].listed===false),'our own games wait with listed: false');
/* the checker itself turns bad files away */
const good=all.quarantine,bad=[[{...good,checks:{...good.checks,touch:'half'}},'a value that is not done, none, n/a or a number'],[{...good,checks:{...good.checks,touch:100}},'100 (that is done)'],
 [{...good,tested:undefined},'a listed game with no tested line'],[{...good,extra:1},'a field of its own'],[{...good,group:'Elsewhere'},'a group not on the page'],
 [{...good,checks:Object.fromEntries(Object.entries(good.checks).filter(([k])=>k!=='menu'))},'a missing check'],[{...good,notes:'one line'},'notes that are not a list']];
for(const [d,why] of bad)ok(P.check(d,'x').length>0,'refused: '+why);
ok(P.sum({checks:{files:'done',plays:50,compared:'none',extras:'n/a'}}).score===50,'overall: the mean of the checks that apply');
/* parked: does not hold the stage back, keeps its figure */
const park={checks:{files:90,plays:50},parked:{files:'a film: later'}},ps=P.sum(park);
ok(P.sum({checks:park.checks}).stage===1&&ps.stage===2,'a parked check does not hold its stage back');
ok(ps.score===70&&ps.stages[0].score===90&&ps.stages[0].parked&&ps.todo[0].value===90&&ps.todo[0].parked==='a film: later'&&ps.todo[1].parked==='','a parked check keeps its figure and says why');
for(const [pk,why] of [[{films:'x'},'parked under no such check'],[{files:''},'parked with no words'],[{yaml:'x'},'a done check parked'],['the film','parked that names no check']])
 ok(P.check({...all.redbaron,parked:pk},'x').length>0,'refused: '+why);
for(const g of ['redbaron','aotd'])ok(P.parked(all[g],'files')&&P.sum(all[g]).stage===2,g+': its films are parked, stage 2');
ok(P.word('done')==='Done'&&P.word('none')==='Not started'&&P.word(40)==='About 40% done'&&P.word('n/a')==='Doesn\u2019t apply','the words for each value');
console.log('progress: '+n+' passed');
