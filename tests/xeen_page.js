// The Xeen player in a real browser, on the hand-made world in xeen_fixture.js: node tests/xeen_page.js [folder for pictures]
// Needs Playwright (npm i -g playwright) and a connection for three.js; says so and stops when it can't run.
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert'),FX=require('./xeen_fixture.js'),ROOT=path.join(__dirname,'..'),SHOTS=process.argv[2];
let chromium;for(const m of ['playwright',path.join(process.env.NODE_PATH||'/x','playwright'),'/opt/npm-tools/node_modules/playwright'])try{chromium=chromium||require(m).chromium;}catch(e){}
if(!chromium){console.log('SKIPPED: Playwright is not installed');process.exit(0);}
const TYPES={'.html':'text/html','.js':'text/javascript','.yaml':'text/plain','.png':'image/png'};
const CLASSIC=Object.fromEntries(['art','look','move','light','map','health','fight','foes','screen','face','keys','music'].map(k=>[k,'c']));
let n=0;const ok=(c,m)=>{assert(c,m);n++;console.log('  ok',m);};
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(ROOT,path.normalize(decodeURIComponent(q.url.split('?')[0])));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(e?'':b);});}).listen(0,'127.0.0.1');
 await new Promise(r=>srv.on('listening',r));const url='http://127.0.0.1:'+srv.address().port+'/xeen/index.html';
 const px=process.env.HTTPS_PROXY,b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(px?{proxy:{server:px,bypass:'127.0.0.1'}}:{})});
 const errs=[];
 async function open(world,set,opts){const cx=await b.newContext(opts||{viewport:{width:960,height:720}}),pg=await cx.newPage();
  pg.on('pageerror',e=>errs.push(String(e.stack||e)));pg.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errs.push(m.text());});
  if(set)await pg.addInitScript(s=>localStorage.getItem('xeenlab-settings')||localStorage.setItem('xeenlab-settings',s),JSON.stringify(set));
  pg.enterWorld=async()=>{await pg.goto(url);await pg.waitForFunction(()=>window.lab,null,{timeout:20000});await pg.setInputFiles('#files',[['XEEN.CC',world.cc],['XEEN.CUR',world.cur]].map(([name,x])=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(x)})));
   await pg.waitForFunction(()=>!document.getElementById('enter').disabled);await pg.click('#enter');await pg.waitForTimeout(700);};
  pg.at=()=>pg.evaluate(()=>{const m=/map (\d+)\s+square (\d+),(\d+)/.exec(document.getElementById('info').textContent)||[];return m.slice(1).join();});
  /* hold a key until the party has stopped moving (or ms is up): how long a walk takes depends on how busy the machine is */
  pg.hold=async(k,ms)=>{await pg.keyboard.down(k);const spot=()=>pg.evaluate(()=>lab.player.x.toFixed(2)+','+lab.player.z.toFixed(2));let was='',same=0;for(const end=Date.now()+ms;Date.now()<end&&same<4;){await pg.waitForTimeout(300);const now=await spot();same=now===was?same+1:0;was=now;}await pg.keyboard.up(k);await pg.waitForTimeout(400);};
  pg.step=async(k,times=1)=>{for(let i=0;i<times;i++){await pg.keyboard.press(k,{delay:60});await pg.waitForTimeout(420);}};
  pg.go=(map,x,y,f=0)=>pg.evaluate(([m,x,y,f])=>{lab.teleport(m,x,y);lab.player.yaw=-f*Math.PI/2;lab.game.lastSq='';lab.game.lastKey='';},[map,x,y,f]).then(()=>pg.waitForTimeout(300));
  pg.P=f=>pg.evaluate('(()=>{const P=lab.play();return '+f+';})()');
  pg.skill=(k,who)=>pg.evaluate(([k,who])=>lab.play().party.members.forEach((m,i)=>{m.skills[k]=who==='all'||i<who?1:0;}),[k,who]);
  await pg.enterWorld();return pg;}
 try{
  console.log('Classic, chosen on an earlier visit');
  {const pg=await open(FX.playable(),CLASSIC);ok(await pg.at()==='28,8,8','the world opens with the Classic frame already chosen');ok(errs.length===0,'no errors on the way in'+(errs[0]?': '+errs[0]:''));
   ok(await pg.P('P.party.members.map(m=>m.name).join()')==='Test Mage,Test Cleric,Test Knight','the whole party, in order');
   ok(await pg.P('[P.food,P.minutes,P.day,P.year].join()')==='90,480,1,610','food and clock from the party file');
   await pg.step('ArrowUp',2);ok(await pg.at()==='28,8,10','two steps north');ok(await pg.P('P.minutes')===482,'a minute a step in town');
   await pg.go(28,6,2);ok(await pg.P('P.party.members[0].exp')===0,'nothing happens until asked');await pg.keyboard.press('Space');await pg.waitForTimeout(400);ok(await pg.P('P.party.members.map(m=>m.exp).join()')==='5000,5000,5000','space: a script runs, and its experience reaches the heroes');
   {const flags=async(x,y,k)=>{await pg.go(28,x,y);await pg.keyboard.press('Space');await pg.waitForTimeout(400);if(k){await pg.keyboard.press(k);await pg.waitForTimeout(400);}return pg.evaluate(()=>[20,21,22,23,24,25,26].filter(v=>(lab.play().marks.get(0x14)||new Set()).has(v)).join());};
    ok(await flags(3,4)==='20','a called script that has no return ends the script that called it (an emptied chest stays empty)');ok(await flags(4,4)==='20,22,23','one that returns goes on where it was called');ok(await flags(6,4,'3')==='20,22,23,24','the last of several answers goes on at the next line');ok(await flags(6,4,'2')==='20,22,23,24,26','the others where the script says');
    {const L=[];for(const k of ['1','3','6','7']){await pg.evaluate(()=>{const m=lab.play().marks.get(0x14);for(let v=31;v<38;v++)m.delete(v);});await flags(7,4,k);L.push(await pg.evaluate(()=>[31,32,33,34,35,36,37].filter(v=>lab.play().marks.get(0x14).has(v)).join()));}ok(L.join(' ')==='31 33 36 37','one of seven answers: the first, the third, the sixth, and the last at the next line ('+L.join(' ')+')');}
    {const mon=async(x,y)=>{await pg.evaluate(([x,y])=>{const P=lab.play();P.spawned=P.spawned||new Map();P.spawned.set(lab.side.key+':28:5',{id:28,i:5,x,y});const f=P.marks.get(0x14);f&&(f.delete(27),f.delete(28));},[x,y]);await flags(12,4);return pg.evaluate(()=>{const f=lab.play().marks.get(0x14);return [27,28].filter(v=>f.has(v)).join();});};
     ok(await mon(100,100)==='28','a monster a script has put at 100,100 is gone (the levers of the Lost Souls)');ok(await mon(0,0)==='27','one inside the map counts, seen or not');await pg.evaluate(()=>lab.play().spawned.clear());}
    await flags(5,4);ok(await pg.evaluate(()=>cellAt(5,4).sq.north===3&&cellAt(5,5).sq.south===3),'a wall change numbered past the edge of a lone map is taken round into it (the Witch\'s Tower password)');ok(await pg.evaluate(()=>{if(!rulesOn())return false;const id=lab.area.id,m={cls:'Sorcerer'};try{lab.area.id=49;const all=guildOffer(m);lab.area.id=32;return all.length===76&&all[0]==='Acid Spray'&&guildOffer(m).length===17;}finally{lab.area.id=id;}}),'Shangri-La\'s guild teaches every spell, the other towns\' their own lists');}
   await pg.go(28,4,2);await pg.keyboard.press('Space');await pg.waitForTimeout(300);await pg.click('#msg button:has-text("Train Test Knight")');await pg.waitForTimeout(300);await pg.click('#msg button:has-text("Leave")');
   ok(await pg.P('(m=>[m.level,m.exp,m.maxHp].join())(P.party.members[2])')==='2,3500,24'&&await pg.P('P.gold')===790,'training: level 2 for 1500 experience and 10 gold');await pg.P('P.gold=800');
   await pg.go(28,12,2);await pg.keyboard.press('Space');await pg.waitForTimeout(300);await pg.click('#msg button:has-text("Test Cleric")');await pg.waitForTimeout(300);ok(/member/.test(await pg.textContent('#toast')),'the guild sells to members only');await pg.click('#msg button:has-text("Leave")');
   await pg.go(28,7,2);await pg.mouse.click(300,200);await pg.waitForTimeout(400);ok(await pg.P('P.gold+","+P.gems')==='900,15','a click on the view opens a chest');await pg.go(28,8,5);await pg.go(28,7,2);await pg.keyboard.press('Space');await pg.waitForTimeout(300);ok(await pg.P('P.gold')===900,'and only once');
   await pg.evaluate(()=>{lab.rest();});await pg.waitForTimeout(300);ok(await pg.P('P.food')===87&&await pg.P('P.minutes')>=960,'resting takes eight hours and a food each');
   await pg.evaluate(()=>{for(let i=0;i<3;i++)lab.play().minutes=1439;});await pg.go(28,8,8);await pg.step('ArrowUp');ok(await pg.P('P.day')===2,'midnight turns the day');
   await pg.evaluate(()=>lab.saveGame());await pg.enterWorld();await pg.click('#msg button:has-text("Continue")');await pg.waitForTimeout(500);
   ok(await pg.at()==='28,8,9'&&await pg.P('P.gold')===900&&await pg.P('P.day')===2,'a saved game comes back where it was');
   ok(await pg.evaluate(()=>{const P=lab.play();return Object.keys(P.seen||{}).length===1&&atob(Object.values(P.seen)[0]).split('').some(c=>c.charCodeAt(0));}),'explored squares are kept in the save');
   await pg.P('P.gold=5');await pg.go(28,9,2);await pg.keyboard.press('Space');await pg.waitForTimeout(400);ok(/fallen/.test(await pg.textContent('#msg')),'a deadly trap ends the game');
   await pg.click('#msg button:has-text("Load the saved game")');await pg.waitForTimeout(1200);ok(await pg.at()==='28,8,9'&&await pg.P('P.gold')===900&&await pg.P('P.party.members.every(m=>m.hp>0)'),'and the last save brings it back');
   ok(await pg.isHidden('#mini'),'the corner shows the game\'s name, not a map');await pg.click('.lay-hot[title="Map"]');await pg.waitForTimeout(200);ok(await pg.isVisible('#mini'),'and the map when clicked');
   await pg.skill(4,0);await pg.waitForTimeout(200);ok(await pg.isHidden('#mini'),'no Cartographer, no map');
   await pg.go(33,8,8);ok(await pg.evaluate(()=>!lab.world.root.visible),'a dark map shows nothing');await pg.P('P.light=1');await pg.waitForTimeout(200);ok(await pg.evaluate(()=>lab.world.root.visible),'until Light is cast');
   if(SHOTS)await pg.screenshot({path:path.join(SHOTS,'classic.png')});await pg.context().close();}
  for(const [name,set] of [['square by square',CLASSIC],['free walking',{...CLASSIC,move:'r',screen:'x'}]]){console.log('Water, '+name);
   const walk=async pg=>{await pg.go(1,6,3,1);if(set.move==='c')await pg.step('ArrowUp',7);else await pg.hold('ArrowUp',40000);return pg.at();};
   const pg=await open(FX.playable({at:[1,6,3,1]}),set);
   ok(await walk(pg)==='1,7,3','no swimmers: stopped at the shore');ok(/swim/.test(await pg.textContent('#toast')),'and told why');
   await pg.skill(14,2);ok(await walk(pg)==='1,7,3','two of three swim: still stopped');
   await pg.skill(14,'all');ok(await walk(pg)==='1,9,3','all swim: across the shallows, stopped by deep water');
   await pg.evaluate(()=>{lab.play().buffs={water:1};});await pg.go(1,6,3,1);if(set.move==='c')await pg.step('ArrowUp',9);else await pg.hold('ArrowUp',60000);ok(await pg.at()==='1,14,3','Walk on Water: across everything, stopped at the edge of the world');
   await pg.evaluate(()=>{lab.play().buffs={};});await pg.skill(14,0);await pg.go(1,9,3,3);if(set.move==='c')await pg.step('ArrowUp',3);else await pg.hold('ArrowUp',40000);{const at=await pg.at();ok(/^1,[0-7],3$/.test(at),'left in the water when the spell ends: wades out ('+at+')');};
   await pg.go(1,4,8,1);await pg.step('ArrowUp',2);ok(await pg.at()==='1,4,8','a mountain stops the party');await pg.skill(9,2);await pg.go(1,4,8,1);if(set.move==='c')await pg.step('ArrowUp',2);else await pg.hold('ArrowUp',40000);ok(/^1,[67],8$/.test(await pg.at()),'two Mountaineers climb it');
   if(SHOTS)await pg.screenshot({path:path.join(SHOTS,'water-'+set.move+'.png')});await pg.context().close();}
  console.log('Out of the water, walking freely, from many spots');
  {const pg=await open(FX.playable({at:[1,9,3,3]}),{...CLASSIC,move:'r',screen:'x'});
   /* step the walk itself, not the clock: small and large strides from different places in the square */
   const stuck=await pg.evaluate(()=>{const bad=[];for(const x of [8.1,8.5,8.9,9.05,9.5,9.95])for(const d of [.05,.11,.23,.4]){lab.player.x=x*4;lab.player.z=-3.5*4;for(let i=0;i<900;i++)lab.tryMove(-d,0);if(lab.player.x/4>=8)bad.push(x+'/'+d+' ended at '+(lab.player.x/4).toFixed(2));}return bad;});
   ok(!stuck.length,'never stuck at the edge of a square'+(stuck.length?': '+stuck[0]:''));
   const got=await pg.evaluate(()=>{const bad=[];for(const d of [.05,.23,.4,1]){lab.player.x=6.5*4;lab.player.z=-3.5*4;for(let i=0;i<900;i++)lab.tryMove(d,0);if(lab.player.x/4>=8)bad.push(d);}return bad;});ok(!got.length,'and still never let in from the shore');await pg.context().close();}
  console.log('Special places');
  {const pg=await open(FX.playable({at:[23,5,12,0]}),CLASSIC);await pg.step('ArrowUp');ok(await pg.at()==='23,5,13','at the mine');await pg.keyboard.press('Space');await pg.waitForTimeout(700);ok(await pg.at()==='33,7,1','and in: Dwarf Mine 1, where the original puts you');
   await pg.go(23,2,2);await pg.keyboard.press('Space');await pg.waitForTimeout(400);ok(/other half/.test(await pg.textContent('#msg')),'a pyramid without the Darkside files says so');await pg.context().close();}
  console.log('Doors');
  {const pg=await open(FX.playable({heroes:[['Test Robber',{cls:5,hp:40,skills:[0,4]}],['Test Knight',{cls:0,hp:40}]]}),CLASSIC);const north=async x=>{await pg.go(28,x,5,0);await pg.step('ArrowUp');return pg.at();};
   ok(await north(5)==='28,5,6','a door opens by walking');ok(await north(11)==='28,11,6','a secret way lets you through');ok(await north(7)==='28,7,5'&&await north(9)==='28,9,5'&&await north(13)==='28,13,5','a locked grate, a locked door and a thin wall do not');
   await pg.go(28,9,5,0);await pg.keyboard.press('Space');await pg.waitForTimeout(300);ok(/Who will try/.test(await pg.textContent('#msg')),'space at a lock: who will try?');await pg.keyboard.press('2');await pg.waitForTimeout(700);ok(await north(9)==='28,9,6','picked: the door is open');
   await pg.go(28,7,5,0);await pg.keyboard.press('b');await pg.waitForTimeout(700);ok(await north(7)==='28,7,6'&&await pg.P('P.party.members[0].hp')===38,'bashed: the grate is gone, and it hurt');
   await pg.go(28,13,5,0);await pg.click('.lay-hot[data-act="bash"]');await pg.waitForTimeout(700);ok(await north(13)==='28,13,6','the bash button works on a thin wall');
   await pg.evaluate(()=>lab.saveGame());await pg.enterWorld();await pg.click('#msg button:has-text("Continue")');await pg.waitForTimeout(600);ok(await north(9)==='28,9,6','opened doors stay open in the save');await pg.context().close();}
  {const pg=await open(FX.playable(),{...CLASSIC,move:'r',screen:'x'});await pg.go(28,7,5,0);await pg.keyboard.down('ArrowUp');await pg.waitForTimeout(1500);await pg.keyboard.up('ArrowUp');ok(/locked grate/i.test(await pg.textContent('#msg')),'walking freely into a locked grate asks what to do');await pg.context().close();}
  console.log('Monsters');
  {const pg=await open(FX.playable({monsters:[[8,12]]}),{...CLASSIC,move:'r',look:'r',fight:'r',screen:'x'}),gy=()=>pg.evaluate(()=>[...lab.world.mons.values()][0].userData.gy);await pg.waitForTimeout(3500);ok(await gy()===12,'by the clock too, monsters wait for the first move of a new game');await pg.keyboard.down('ArrowRight');await pg.waitForTimeout(250);await pg.keyboard.up('ArrowRight');await pg.waitForTimeout(5000);ok(await gy()<12,'and come once the party stirs');await pg.context().close();}
  {const pg=await open(FX.playable({monsters:[[8,12]]}),CLASSIC);await pg.waitForTimeout(4500);ok(await pg.evaluate(()=>!lab.game.busy&&[...lab.world.mons.values()][0].userData.gy===12),'Classic: monsters wait while the party stands still');
   await pg.step('ArrowUp');ok(await pg.evaluate(()=>[...lab.world.mons.values()][0].userData.gy===11),'and take a step when it does');await pg.step('ArrowUp');await pg.waitForTimeout(600);
   ok(/attack/i.test(await pg.textContent('#msg')),'then the fight starts');
   for(let i=0;i<80&&await pg.evaluate(()=>lab.game.busy);i++){const t=await pg.textContent('#msg');const w=/attack!|wins/.test(t)?1:1;await pg.keyboard.press(String(w));await pg.waitForTimeout(350);}
   ok(await pg.evaluate(()=>!lab.game.busy&&lab.play().party.members.some(m=>m.exp>0)),'and can be won');await pg.context().close();}
  {const pg=await open(FX.playable(),{...CLASSIC,screen:'x'});await pg.go(28,13,2);await pg.keyboard.press('Space');await pg.waitForTimeout(400);await pg.click('#msg button:has-text("Deposit all gold")');await pg.waitForTimeout(300);
   const r=await pg.evaluate(()=>{dispatchEvent(new Event('pagehide'));const d=JSON.parse(saves.auto('world')).plays.clouds;return [game.busy,d.gold,d.bank].join();});ok(r==='true,0,800','the page left while still in the bank: what was done there is kept ('+r+')');await pg.context().close();}
  {const pg=await open(FX.playable(),{...CLASSIC,screen:'x'});
  console.log('A find, and the page closed while the script waits');
  {const have=()=>pg.evaluate(()=>{const P=lab.play();return [P.gold,P.gems,P.party.members.reduce((n,m)=>n+m.gear.length,0)+(P.pack||[]).length];}),/* what the closed page leaves in the browser, played again once this one has come to rest */
    close=async()=>{await pg.evaluate(()=>{dispatchEvent(new Event('pagehide'));window.__left=saves.auto(advOf(lab.side.key));});await answer();await pg.evaluate(()=>loadSave(JSON.parse(__left,unpack),advOf(lab.side.key)));},search=async x=>{await pg.go(28,x,4);await pg.keyboard.press('Space',{delay:40});await pg.waitForTimeout(500);},
    answer=async()=>{await pg.keyboard.press('1',{delay:40});await pg.waitForTimeout(500);for(let i=0;i<8&&await pg.evaluate(()=>game.busy);i++){await pg.keyboard.press('Space',{delay:40});await pg.waitForTimeout(300);}},less=(a,b)=>b.map((v,i)=>v-a[i]).join();
   for(const [x,name,again] of [[8,'the place is marked at the end','50,5,1'],[9,'a quest flag marks it','50,5,1'],[10,'it is never marked','100,10,2']]){const was=await have();await pg.evaluate(()=>saveGame());
    for(let i=0;i<2;i++){await search(x);ok(await pg.evaluate(()=>game.busy),name+': the script waits');await close();ok(less(was,await have())==='0,0,0','  closed there: nothing yet, and nothing lost');}
    await search(x);await answer();await close();ok(less(was,await have())==='50,5,1','  searched to the end: 50 gold, 5 gems and a thing, once ('+less(was,await have())+')');await search(x);if(await pg.evaluate(()=>game.busy))await answer();ok(less(was,await have())===again,'  and searched again: '+again);}
   const was=await have();await search(11);await close();ok(less(was,await have())==='50,5,1','without a wait: had, and kept, even with the window still up');await search(11);await answer();ok(less(was,await have())==='50,5,1','  once');}
   await pg.context().close();}
  console.log('What a fall is worth, in every way of fighting (Classic, painted: xeen_classic_page.js)');
  for(const [name,set] of [['the fight menu',{...CLASSIC,screen:'x'}],['real time',{...CLASSIC,screen:'r',fight:'r'}],['taking turns',{...CLASSIC,screen:'r',fight:'r'}],['dice of ours, no rules',{...CLASSIC,screen:'r',fight:'r'}]]){
   const pg=await open(FX.playable({monsters:[[8,8]]}),set),r=await pg.evaluate(async name=>{const P=lab.play(),M=P.party.members,wait=ms=>new Promise(r=>setTimeout(r,ms));P.gold=0;P.gems=0;P.exp=0;P.killed=null;P.marks.set(0x68,new Set([23]));M.forEach(m=>{m.exp=0;m.awards=[];m.cond={};m.hp=m.maxHp=90;m.stats.forEach(s=>s.value=100);});if(/no rules/.test(name))XeenRules.data.characters=null;
    const sp=[...lab.world.mons.values()][0],u=sp.userData;u.key='clouds:78:8';u.hp=1;u.stats=Object.assign({},u.stats,{index:89,exp:600,gold:70,gems:3,drop:6,ac:0,strikes:0});lab.moveMonster(sp,8,8);if(name==='taking turns')lab.combat.toggleTurns();
    const B=()=>[...document.querySelectorAll('#msg button')].filter(b=>b.offsetParent);
    for(let i=0;i<80&&!u.dead;i++){if(name==='the fight menu'){if(!game.busy)lab.startFight([sp]);const b=B();if(b.length)(b.find(x=>/Fight/.test(x.textContent))||b[0]).click();}else lab.combat.attack(sp);await wait(250);}
    const c=P.marks.get(0x14)||new Set();fights.fell({sp,st:u.stats});   /* and never twice */
    return {dead:!!u.dead,flag:c.has(60),quest:P.marks.get(0x68).has(23),sceptre:(P.marks.get(0x15)||new Set()).has(90),n:(P.qcount||{})[90],awards:M.every(m=>m.awards.includes(42)),exp:P.exp,each:M.every(m=>m.exp>0),gold:P.gold,gems:P.gems,things:(P.pack||[]).length};},name);
   ok(r.dead&&r.flag&&!r.quest&&r.sceptre&&r.n===1&&r.awards,name+': Lord Xeen falls: remembered, his quest over, the sceptre with the party, an award for everyone '+JSON.stringify(r));
   ok(r.exp===600&&r.each&&r.gold===70&&r.gems===3&&r.things===1,'  and once: the lesson, the gold, the gems and the thing he carried');await pg.context().close();}
  {const pg=await open(FX.playable(),CLASSIC),r=await pg.evaluate(async()=>{const P=lab.play();const out=[];const go=async f=>{f(lab.play());saveGame();const a=advOf(lab.side.key);await loadSave(readSave(a),a);const Q=lab.play();out.push([11,60,104].filter(v=>(Q.marks.get(0x14)||new Set()).has(v)).join()+'|'+(Q.qcount||{})[90]+'|'+Q.party.members.filter(m=>m.awards.includes(42)).length);};
    P.endsKept=1;await go(P=>{P.killed=new Set(['clouds:41:28','clouds:29:27','clouds:78:8','dark:41:28']);P.party.members.forEach(m=>m.awards=[]);});await go(()=>{});
    await go(P=>{P.party.members[0].awards=[];});await go(P=>{P.marks.get(0x15).delete(90);P.qcount={};P.marks.get(0x14).add(75);});return out;});
   ok(r[0]==='11,60,104|1|3'&&r[1]===r[0],'a game played before this, already mended once or not, is put right as it is loaded, and only once '+r.slice(0,2).join(' '));ok(r[2]==='11,60,104|1|2'&&/undefined/.test(r[3]),'what was used up since is not given again');await pg.context().close();}
  console.log('Resting');
  {const pg=await open(FX.playable(),CLASSIC);await pg.evaluate(()=>{const m=lab.play().party.members;m[0].hp=0;m[1].hp=1;m[1].sp=0;m[2].hp=1;m[2].cond={poisoned:true,paralysed:true};Math.random=()=>.5;lab.rest();});await pg.waitForTimeout(300);
   ok(await pg.P('P.party.members.every(m=>m.hp===m.maxHp)&&P.party.members[1].sp===P.party.members[1].maxSp'),'food and eight hours: everyone whole, the unconscious too');ok(await pg.P('JSON.stringify(P.party.members[2].cond)')==='{"poisoned":2}','paralysis wears off, poison gets worse');
   await pg.evaluate(()=>{const P=lab.play();P.food=0;P.party.members[1].hp=1;P.party.members[1].sp=0;lab.rest();});await pg.waitForTimeout(200);await pg.click('#msg button:has-text("Rest")');await pg.waitForTimeout(300);ok(await pg.P('[P.party.members[1].hp,P.party.members[1].sp].join()')==='1,0','no food: nothing comes back');await pg.context().close();}
  console.log('Mods, and saves as files');
  {const cx=await b.newContext({viewport:{width:960,height:720},acceptDownloads:true}),pg=await cx.newPage(),w=FX.playable({monsters:[[14,14]]});pg.on('pageerror',e=>errs.push(String(e.stack||e)));await pg.addInitScript(s=>localStorage.getItem('xeenlab-settings')||localStorage.setItem('xeenlab-settings',s),JSON.stringify(CLASSIC));
   const go=async mod=>{await pg.goto(url);await pg.waitForFunction(()=>window.lab);await pg.setInputFiles('#files',[['XEEN.CC',w.cc],['XEEN.CUR',w.cur]].map(([name,x])=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(x)})));
    if(mod)await pg.evaluate(()=>{const f=(t,n)=>new File([t],n);loadScreen.add([{file:f('id: "big"\nname: "Bigger slimes"\nversion: 3\nruleset: 2\n','metadata.yaml'),path:'MODS/big~1/metadata.yaml'},{file:f('monsters:\n  - id: "clouds_1"\n    hit_points: 777\n','monsters.yaml'),path:'MODS/big~1/monsters.yaml'}]);});
    await pg.waitForFunction(m=>{const e=document.getElementById('enter');return !e.disabled&&(!m||/1 mod/.test(e.textContent));},mod);const says=await pg.innerText('#loadbox');await pg.click('#enter');await pg.waitForTimeout(900);return says;};
   const hp=()=>pg.evaluate(()=>lab.sides.clouds.monsters[1].hp),said=await go(true);ok(/Bigger slimes ~1 \(version 3\)/.test(said)&&await hp()===777,'a mod in the MODS layout changes a monster by its id');
   await pg.evaluate(()=>{lab.play().gold=4242;xeenMenu.open('saves');});const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#saveout')]);const file=fs.readFileSync(await dl.path());ok(/\.rabsave$/.test(dl.suggestedFilename())&&JSON.parse(file).mods[0].id==='big'&&JSON.parse(file).data.save.plays.clouds.gold===4242,'the game goes to a file, with its mods noted');
   await pg.setInputFiles('#savein',{name:'x.rabsave',mimeType:'application/json',buffer:file});await pg.waitForTimeout(300);ok(/Kept in place 1/.test(await pg.innerText('#savemsg')),'and comes back in');await pg.setInputFiles('#savein',{name:'y.rabsave',mimeType:'application/json',buffer:Buffer.from('nonsense')});await pg.waitForTimeout(200);ok(/not a saved game/.test(await pg.innerText('#savemsg')),'something else is refused in words');
   /* a mod that says monsters: 5, and one entry half wrong: what does not fit is left out and named, the rest of it counts */
   const L=await pg.evaluate(()=>{const Y=t=>RabYaml.parse(t),m=(name,y)=>({id:name,name,meta:{},yaml:y,resources:new Map()}),hp=()=>XeenRules.monsters('clouds',lab.sides.clouds.monsters).slice(0,3).map(x=>x.hp).join(),plain=(XeenRules.lay([]),hp());
     const a=XeenRules.lay([m('Five',{'monsters.yaml':Y('monsters: 5\n')})]),h1=hp(),b=XeenRules.lay([m('Half',{'monsters.yaml':Y('monsters:\n  - id: "clouds_1"\n    hit_points: lots\n    armour_class: 9\n  - 7\n  - id: "clouds_0"\n    hit_points: 55\n'),'items.yaml':Y('- 1\n- 2\n'),'spells.yaml':Y('spells: []\n')})]),h2=hp(),ac=XeenRules.monsters('clouds',lab.sides.clouds.monsters)[1].ac;XeenRules.lay(MODS);return {plain,a,h1,b,h2,ac};});
   ok(L.h1===L.plain&&/^Five\/monsters.yaml: monsters should be a list, not a number/.test(L.a[0]||''),'monsters: 5 is left out, and named');ok(L.h2.split(',')[0]==='55'&&L.h2.split(',')[1]===L.plain.split(',')[1]&&L.ac===9&&L.b.some(t=>/"clouds_1", hit_points should be a number, not words/.test(t))&&L.b.some(t=>/entry 2 has no id/.test(t))&&L.b.some(t=>/items.yaml/.test(t))&&L.b.some(t=>/empty list/.test(t)),'one wrong value costs only itself ('+[L.plain,L.h2,L.ac,...L.b].join(' | ')+')');
   await go(false);await pg.evaluate(()=>{const b=document.querySelector('#msg button');if(b)b.click();});await pg.waitForTimeout(700);ok(await hp()===2||await hp()!==777,'without the mod the game\'s own number');await pg.evaluate(()=>loadSlot(0));await pg.waitForTimeout(500);ok(await pg.evaluate(()=>lab.play().gold)===4242&&/mods that are not loaded now: big/.test(await pg.evaluate(()=>document.body.innerText)),'and the save says it was made with one');
   /* an imported save is somebody's file: its words and numbers must stay words */
   const bad=JSON.parse(file),X='<img src=x onerror="window.broken=1">';bad.mods=[];for(const m of bad.data.save.plays.clouds.party.members){m.name=X;m.quick=X;m.cls=X;}bad.label=X;
   const broken=JSON.parse(file);broken.mods=[];broken.data.save.plays.clouds.party.members[0].hp=X;const was=await pg.evaluate(()=>JSON.stringify(Object.assign({},localStorage)));await pg.evaluate(()=>xeenMenu.open('saves'));await pg.setInputFiles('#savein',{name:'b.rabsave',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(broken))});await pg.waitForTimeout(300);
   ok(/damaged/.test(await pg.innerText('#savemsg'))&&was===await pg.evaluate(()=>JSON.stringify(Object.assign({},localStorage))),'a save with words for hit points is refused, and changes nothing');
   await pg.evaluate(()=>xeenMenu.open('saves'));await pg.setInputFiles('#savein',{name:'z.rabsave',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});await pg.waitForTimeout(300);
   await pg.evaluate(()=>loadSlot(1));await pg.waitForTimeout(400);
   const HP=await pg.evaluate(()=>lab.play().party.members[0].name);for(const L of ['x','r','c'])await pg.evaluate(L=>{SET.screen=L;applySet('screen');showParty();},L),await pg.waitForTimeout(400);
   ok(HP===X&&!await pg.evaluate(()=>window.broken||document.querySelector('img[src="x"]')),'a save with markup in its names shows it as words');
   /* nothing worse is written over a good game, and a full browser says so once */
   const keep=await pg.evaluate(()=>{const P=lab.play(),M=P.party.members,g=()=>saves.auto('world');P.gold=60;saveGame();const a=g(),out=[];P.party.members=[];out.push(saveGame()===false&&g()===a);P.party.members=M;const hp=M[0].hp;M[0].hp=NaN;out.push(saveGame()===false&&g()===a);M[0].hp=hp;
     const set=Storage.prototype.setItem;let told=0;const T=document.getElementById('toast'),o=new MutationObserver(()=>{});Storage.prototype.setItem=function(){throw new Error('the quota has been exceeded');};T.textContent='';out.push(saveGame()===false&&/may be full/.test(T.textContent));T.textContent='';out.push(saveGame()===false&&T.textContent==='');Storage.prototype.setItem=set;out.push(saveGame()===true);return out.join();});
   ok(keep==='true,true,true,true,true','an empty party and a broken hero are never saved over a good game; a full browser is told of once ('+keep+')');await cx.close();}
  console.log('The engine page');
  {const pg=await (await b.newContext()).newPage();pg.on('pageerror',e=>errs.push(String(e.stack||e)));await pg.goto(url.replace('xeen/index.html','index.html'));const put=async n=>{await pg.setInputFiles('#files',{name:n,mimeType:'application/octet-stream',buffer:Buffer.from('nothing much')});await pg.waitForTimeout(200);return pg.innerText('#note');};
   ok(await put('XEEN.CC')==='Xeen now loads on its own page: press Open on its card.'&&/its own page/.test(await put('Dark.cur'))&&/its own page/.test(await put('GAME1.GOG')),'Xeen files dropped there are sent to its card');ok(!/own page/.test(await put('notes.txt')),'and nothing else is');
   ok(await pg.locator('a.go[href="xeen/index.html"]').count()===1,'its card opens the game');await pg.context().close();}
  console.log('The Rabblings menu');
  {const pg=await open(FX.playable({monsters:[[8,10]]}),{...CLASSIC,screen:'x',move:'r',look:'r',fight:'r'});
   ok(await pg.isVisible('.rab-badge')&&!await pg.evaluate(()=>document.querySelector('#setp,#setbtn')),'the badge is there, and the old settings screen is gone');
   await pg.evaluate(()=>{for(const m of lab.play().party.members)m.hp=m.maxHp=9000;unmoved=null;});await pg.keyboard.down('ArrowRight');await pg.waitForTimeout(250);await pg.keyboard.up('ArrowRight');await pg.waitForTimeout(900);
   const still=()=>pg.evaluate(()=>JSON.stringify([lab.play().party.members.map(m=>m.hp),[...lab.world.mons.values()].map(m=>[m.position.x,m.position.z,m.userData.hp,m.userData.next]),lab.player.x,lab.player.z,lab.player.yaw,XeenClock.now(),lab.play().minutes,lab.play().playedMs]));
   await pg.evaluate(()=>{window.__rang=0;XeenClock.later(()=>{__rang=XeenClock.now();},800);window.__due=XeenClock.now()+800;});await pg.keyboard.press('F10');await pg.waitForTimeout(150);ok(await pg.evaluate(()=>xeenMenu.isOpen()&&XeenClock.held),'F10 opens it and holds the game');
   const was=await still();await pg.keyboard.down('ArrowUp');await pg.waitForTimeout(2600);await pg.keyboard.up('ArrowUp');ok(await still()===was&&await pg.evaluate(()=>!__rang),'nothing moves, hurts or runs out behind it, and no key reaches the game');
   await pg.click('.rab-mtabs button[data-t=how]');await pg.click('.rab-mrow:has-text("Screen layout") button:text-is("Xeen frame")');ok(await pg.evaluate(()=>SET.screen==='x'),'nothing changes until Apply');await pg.click('.rab-apply');ok(await pg.evaluate(()=>SET.screen==='c'&&document.body.classList.contains('lay-classic')&&xeenMenu.isOpen()),'and then it changes at once, behind the menu');
   await pg.click('.rab-mtabs button[data-t=sound]');await pg.click('.rab-mrow:has(b:has-text("Music")) button:text-is("On")');await pg.click('.rab-apply');ok(await pg.evaluate(()=>SET.music==='r'&&JSON.parse(localStorage.getItem('rabblings.xeen.settings')).music==='r'),'sound choices too, and they are kept');
   ok(await still()===was,'still the same moment');ok(await pg.evaluate(()=>!__rang),'  what was to happen still waits');await pg.click('.rab-resume');await pg.waitForFunction(()=>__rang);ok(await pg.evaluate(()=>!XeenClock.held&&__rang>=__due&&__rang<__due+1500),'Resume: what was waiting goes on with what was left of its time');
   await pg.keyboard.press('KeyO');await pg.waitForTimeout(200);ok(!await pg.evaluate(()=>xeenMenu.isOpen()),'the old key opens nothing');
   await pg.evaluate(()=>{game.busy=true;});await pg.click('.rab-badge');await pg.click('.rab-mtabs button[data-t=how]');await pg.click('.rab-mrow:has(b:has-text("Combat")) button:text-is("Fight menu")');await pg.click('.rab-apply');
   ok(await pg.evaluate(()=>SET.fight==='r')&&/as soon as the party has finished/.test(await pg.innerText('.rab-mstate')),'in the middle of something, what cannot change yet says so');await pg.click('.rab-resume');await pg.evaluate(()=>{game.busy=false;});await pg.waitForTimeout(400);ok(await pg.evaluate(()=>SET.fight==='c'),'  and changes when that is over');await pg.context().close();}
  console.log('Modern looks, chosen on an earlier visit');
  for(const screen of ['c','r']){const pg=await open(FX.playable(),{...CLASSIC,screen,look:screen,looks:'r'});await pg.waitForTimeout(600);
   ok(await pg.evaluate(()=>{const G=RabGameLooks.current;return G.on&&!!G.looks;}),(screen==='c'?'Classic':'3D')+': the game starts with them on');
   await pg.evaluate(()=>{SET.looks='c';applySet('looks');});await pg.waitForTimeout(300);ok(await pg.evaluate(()=>!RabGameLooks.current.on),'  and they can be turned off again');await pg.context().close();}
  console.log('Phone');
  {const pg=await open(FX.playable(),null,{viewport:{width:390,height:780},hasTouch:true,isMobile:true});ok(await pg.isVisible('#castbtn')&&await pg.isVisible('#questbtn'),'cast and quest buttons to tap');
   await pg.tap('#castbtn');await pg.waitForTimeout(300);ok(/cast/i.test(await pg.textContent('#msg')),'the cast button opens the spells');if(SHOTS)await pg.screenshot({path:path.join(SHOTS,'phone.png')});await pg.context().close();}
  ok(errs.length===0,'no page errors in any run'+(errs[0]?': '+errs[0]:''));
  console.log('xeen page tests passed:',n);
 }catch(e){console.error('FAILED after',n,':',e.message);if(errs.length)console.error('page errors:',errs.slice(0,3).join('\n'));process.exitCode=1;}
 await b.close();srv.close();})();
