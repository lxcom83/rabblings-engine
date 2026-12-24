// Classic's own painted screens in a real browser, worked with keys, mouse and a finger, on the hand-made world of xeen_fixture.js:
//   node tests/xeen_classic_page.js [folder for pictures]      Needs Playwright and a connection for three.js; says so and stops when it can't run.
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert'),FX=require('./xeen_fixture.js'),ROOT=path.join(__dirname,'..'),SHOTS=process.argv[2];
let chromium;for(const m of ['playwright',path.join(process.env.NODE_PATH||'/x','playwright'),'/opt/npm-tools/node_modules/playwright'])try{chromium=chromium||require(m).chromium;}catch(e){}
if(!chromium){console.log('SKIPPED: Playwright is not installed');process.exit(0);}
const TYPES={'.html':'text/html','.js':'text/javascript','.yaml':'text/plain','.png':'image/png'};
const CLASSIC=Object.fromEntries(['art','look','move','light','map','health','fight','foes','screen','face','keys','music'].map(k=>[k,'c']));
let n=0;const ok=(c,m)=>{assert(c,m);n++;console.log('  ok',m);};
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(ROOT,path.normalize(decodeURIComponent(q.url.split('?')[0])));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(e?'':b);});}).listen(0,'127.0.0.1');
 await new Promise(r=>srv.on('listening',r));const url='http://127.0.0.1:'+srv.address().port+'/xeen/index.html';
 const px=process.env.HTTPS_PROXY,b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(px?{proxy:{server:px,bypass:'127.0.0.1'}}:{})}),errs=[];
 async function open(world,phone){const cx=await b.newContext(phone?{viewport:{width:390,height:780},hasTouch:true,isMobile:true}:{viewport:{width:960,height:720}}),pg=await cx.newPage();
  pg.on('pageerror',e=>errs.push(String(e.stack||e)));await pg.addInitScript(s=>localStorage.getItem('xeenlab-settings')||localStorage.setItem('xeenlab-settings',s),JSON.stringify({...CLASSIC,films:'r'}));
  await pg.goto(url);await pg.waitForFunction(()=>window.lab,null,{timeout:20000});await pg.setInputFiles('#files',[['XEEN.CC',world.cc],['XEEN.CUR',world.cur]].map(([name,x])=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(x)})));
  await pg.waitForFunction(()=>!document.getElementById('enter').disabled);await pg.click('#enter');await pg.waitForTimeout(900);
  /* every word a painted window is given is noted as it is written */
  await pg.evaluate(()=>{const s=xeenClassic.screen,t=s.text;window.__said=[];s.text=(n,x)=>{window.__said.push(String(x));return t(n,x);};});
  pg.said=async()=>{const t=await pg.evaluate(()=>window.__said.splice(0).join('|'));return t.replace(/\x03[lcr]|[\x04\x07\x09\x0b]\d{3}|\x0c(?:d|\d\d)|[\x01\x02\r]/g,'').replace(/\n/g,' ');};
  pg.press=async(...k)=>{await pg.said();for(const x of k){await pg.keyboard.press(x,{delay:40});await pg.waitForTimeout(260);}return pg.said();};
  pg.at320=async(x,y)=>{const r=await pg.evaluate(()=>{const r=xeenLayout.rect();return [r.x,r.y,r.w,r.h];});const X=r[0]+x*r[2]/320,Y=r[1]+y*r[3]/200;if(phone)await pg.touchscreen.tap(X,Y);else await pg.mouse.click(X,Y);await pg.waitForTimeout(300);return pg.said();};
  pg.up=()=>pg.evaluate(()=>{const c=document.getElementById('xscreen');return !!c&&c.style.display!=='none';});pg.P=f=>pg.evaluate('(()=>{const P=lab.play();return '+f+';})()');
  pg.go=(x,y,f=0)=>pg.evaluate(([x,y,f])=>{lab.teleport(28,x,y);lab.player.yaw=-f*Math.PI/2;lab.game.lastSq='';lab.game.lastKey='';},[x,y,f]).then(()=>pg.waitForTimeout(300));
  pg.shot=async k=>{if(SHOTS)await pg.screenshot({path:path.join(SHOTS,'painted-'+k+'.png')});};return pg;}
 try{
  console.log('The window on the world');
  const pg=await open(FX.playable({painted:1,monsters:[[14,14]]}));
  ok(await pg.evaluate(()=>xeenClassic.on()&&lab.flat.on()),'Classic paints its own window and screens');
  await pg.press('ArrowUp','ArrowUp');ok(await pg.evaluate(()=>[Math.floor(lab.player.x/4),Math.floor(-lab.player.z/4)].join())==='8,10','the arrows walk, a square at a time');
  await pg.press('ArrowLeft');ok(await pg.evaluate(()=>lab.facing())===3,'and turn');await pg.press('ArrowRight');
  console.log('The heroes');
  let t=await pg.press('F1');ok(/Test Mage/.test(t)&&await pg.up(),'F1: the first hero\'s page');t=await pg.press('F3');ok(/Test Knight/.test(t),'F3 there: the third\'s');ok(await pg.evaluate(()=>{const e=new KeyboardEvent('keydown',{key:'F5',code:'F5',bubbles:true,cancelable:true});dispatchEvent(e);return e.defaultPrevented;}),'F5 there is the fifth hero, not the browser\'s reload');t=await pg.press('i');ok(t.length>10,'I: what the hero carries');await pg.shot('items');await pg.press('Escape','Escape');ok(!await pg.up(),'Escape puts it all away');
  t=await pg.at320(26,166);ok(/Test Mage/.test(t),'a click on a face opens the page too');await pg.press('Escape');
  t=await pg.press('q');ok(/Test Cleric/.test(t)&&/800/.test(t),'Q: everyone at a glance, and the gold');await pg.press('Escape');t=await pg.press('i');ok(/8:0\d/.test(t)&&/610/.test(t),'I: the time and the year');await pg.press('Escape');t=await pg.press('v');ok(t.length>5&&await pg.up(),'V: quests and notes');await pg.press('Escape');
  t=await pg.press('m');ok(await pg.up()&&/X = 8/.test(t)&&/Y = 10/.test(t),'M: the map, and where the party stands');await pg.shot('map');await pg.press('Escape');
  console.log('The control panel');
  t=await pg.press('Tab');ok(/Control Panel/.test(t),'Tab opens it');const was=await pg.evaluate(()=>SET.music);await pg.press('m');ok(await pg.evaluate(()=>SET.music)!==was,'M turns the music on or off');t=await pg.press('s');ok(/saved/i.test(t),'S saves and says so');await pg.press('Space','Escape');ok(!await pg.up(),'Escape closes it');
  console.log('A sign goes with the step');
  {await pg.go(8,8);const inks=()=>pg.evaluate(()=>{const d=document.querySelector('#lay-classic canvas').getContext('2d').getImageData(40,28,150,12).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n;}),none=await inks();await pg.evaluate(()=>xeenClassic.talk.sign(2,'Norman and sons'));const hung=await inks();await pg.press('ArrowRight');await pg.waitForTimeout(300);ok(hung>none+50&&await inks()===none,'it hangs over the view, and is gone when the party turns');}
  console.log('The quickest tap');
  {await pg.go(8,8);const turned=await pg.evaluate(async()=>{const y=lab.player.yaw,k=t=>window.dispatchEvent(new KeyboardEvent(t,{code:'ArrowRight',key:'ArrowRight',bubbles:true}));k('keydown');k('keyup');await new Promise(r=>setTimeout(r,900));return Math.round((y-lab.player.yaw)/(Math.PI/2));});ok(turned===1,'a key let go before the next frame turns the party once, and only once');}
  console.log('Resting and finding nothing');
  await pg.P('P.party.members.forEach(m=>{m.hp=1;})');await pg.said();await pg.keyboard.press('r');await pg.waitForTimeout(3200);t=await pg.said();ok(/8 hours pass/.test(t)&&/3 food consumed/.test(t),'R: eight hours, and what it cost');await pg.press('Space');ok(await pg.P('P.party.members.every(m=>m.hp===m.maxHp)')&&await pg.P('P.minutes')>=960&&await pg.P('P.food')===87,'everyone is whole again');
  console.log('Nobody left');
  {await pg.go(8,8);await pg.evaluate(()=>saveGame());const kept=await pg.evaluate(()=>{const M=lab.play().party.members;window.__was=M.map(m=>[m.hp,m.cond]);M.forEach((m,i)=>{m.cond=i?{dead:3}:{stone:1};m.hp=40;});return saveGame();});ok(kept===false,'a party of the dead is never kept over a living one, whatever their hit points');
   await pg.press('ArrowUp');for(let i=0;i<20;i++){await pg.waitForTimeout(200);t=await pg.textContent('#msg');if(/fallen/i.test(t))break;}ok(/fallen|Death|dead/i.test(t)||await pg.evaluate(()=>xeenOpening.player.on),'and at the next step the party has fallen');
   for(let i=0;i<8&&await pg.evaluate(()=>getComputedStyle(document.getElementById('msg')).display!=='none');i++){await pg.locator('#msg button').first().click();await pg.waitForTimeout(700);}ok(await pg.P('P.party.members.some(m=>!m.cond||!m.cond.dead)')&&!await pg.up(),'and the last save is played again');}
  console.log('Magic');
  await pg.P('P.party.members.forEach(m=>{m.sp=20;})');t=await pg.press('c');ok(/Cast|Spell/i.test(t)&&await pg.up(),'C: the page to cast from');await pg.shot('cast');await pg.press('Escape','Escape');ok(!await pg.up(),'and away again');
  console.log('The town');
  for(const [x,name,re] of [[13,'the bank',/Bank|Deposit|Gold/i],[3,'the smith',/Buy|Weapon|Browse|smith/i],[11,'the temple',/Heal|Temple|Donat/i],[12,'the guild',/member|Buy|Guild/i],[4,'the training grounds',/Train|level|experience/i],[5,'the tavern',/Drink|Sign|Tavern/i]]){
   await pg.go(x,2);await pg.said();await pg.keyboard.press('Space');await pg.waitForTimeout(900);t=await pg.said();if(!re.test(t))console.log('   it said: '+t.slice(0,200)+' '+(await pg.textContent('#msg')).slice(0,80));ok(re.test(t)&&await pg.up(),name+' has its own page');await pg.shot(name.replace(/the | /g,''));for(let i=0;i<6&&await pg.up();i++)await pg.press('Escape');ok(!await pg.up(),'  and lets the party go');}
  const g=await pg.P('P.gold');await pg.go(13,2);await pg.press('Space');await pg.waitForTimeout(600);await pg.press('d');await pg.press('g');await pg.keyboard.type('100',{delay:60});await pg.press('Enter');for(let i=0;i<6&&await pg.up();i++)await pg.press('Escape');ok(await pg.P('P.gold')===g-100&&await pg.P('P.bank')===100,'100 gold put in the bank');
  console.log('After the end');
  {await pg.go(8,8);await pg.evaluate(()=>{game.busy=true;gameEnding('clouds',game.gen).finally(()=>{game.busy=false;});});await pg.waitForTimeout(500);
   const r=await pg.evaluate(()=>{const d=JSON.parse(saves.data('world',lab.play().slot));return [d.map,d.lx,d.ly,Math.floor(lab.player.x/4),Math.floor(-lab.player.z/4),!!lab.play().won.clouds];});ok(r[5]&&r[1]===r[3]&&r[2]===r[4]&&!(r[1]===8&&r[2]===8),'the game kept at an ending stands in Vertigo, where the party is put down, not in the falling castle');await pg.click('#msg button');await pg.waitForTimeout(200);}
  console.log('Finds and a fight');
  await pg.go(7,2);await pg.said();await pg.keyboard.press('Space');await pg.waitForTimeout(500);t=await pg.said();ok(/The Party Found/.test(t)&&/100 Gold/.test(t)&&/5 Gems/.test(t),'gold and gems are counted out');await pg.press('Space');ok(await pg.P('P.gold')===g,'and kept');
  await pg.go(8,8);await pg.P('P.party.members.forEach(m=>{m.hp=m.maxHp=90;})');await pg.evaluate(()=>{const m=[...lab.world.mons.values()][0];lab.moveMonster(m,8,8);m.userData.hp=1;m.userData.key='clouds:78:8';});await pg.said();await pg.press('w');await pg.waitForTimeout(500);t=await pg.said();ok(await pg.evaluate(()=>xeenClassic.fight.on)||/Combat/.test(t),'a monster on the party\'s square: the fight screen');await pg.shot('fight');
  for(let i=0;i<60&&await pg.evaluate(()=>xeenClassic.fight.on);i++)await pg.press('a');ok(await pg.evaluate(()=>!xeenClassic.fight.on&&[...lab.world.mons.values()].every(m=>m.userData.dead||!m.visible)),'A until it falls');for(let i=0;i<8&&await pg.up();i++)await pg.press('Space');ok(!await pg.up()&&await pg.P('P.party.members.some(m=>m.exp>0)'),'and the lesson is shared out');ok(await pg.evaluate(()=>{const P=lab.play();return P.marks.get(0x14).has(60)&&P.party.members.every(m=>m.awards.includes(42));}),'Lord Xeen is known by his number in his map: his end is remembered, with an award for everyone');
  /* those who can still walk get away; whoever lies on the ground does not keep the fight going */
  await pg.go(8,8);await pg.evaluate(()=>{const P=lab.play(),M=P.party.members;M.forEach((m,i)=>{m.cond=i?{dead:1}:{};m.hp=i?0:90;});hereMaze().locks.run=100;const m=[...lab.world.mons.values()][0];m.visible=true;m.userData.dead=false;m.userData.hp=9999;m.userData.stats.hates=15;lab.moveMonster(m,8,8);});await pg.press('w');await pg.waitForTimeout(400);
  const began=await pg.evaluate(()=>xeenClassic.fight.on&&lab.game.fought);for(let i=0;i<30&&await pg.evaluate(n=>xeenClassic.fight.on&&lab.game.fought===n,began);i++)await pg.press('r');const over=await pg.evaluate(n=>!xeenClassic.fight.on||lab.game.fought>n,began);await pg.evaluate(()=>{for(const m of lab.world.mons.values())lab.moveMonster(m,14,14);});for(let i=0;i<9&&await pg.up();i++)await pg.press('Space');
  ok(began&&over,'the last one standing gets away: the fight is over, though others lie there');
  await pg.context().close();
  console.log('A town of two parts');
  {const p=await open(FX.playable({painted:1,wide:1,monsters:[[14,14],[20,8],[31,14],[40,3]]}));const L=await p.evaluate(()=>[...lab.world.mons.values()].map(s=>s.userData.gx+','+s.userData.gy).sort().join(' '));ok(L==='14,14 20,8 31,14','its one list of monsters fills both parts ('+L+')');
   const D=await p.evaluate(()=>{const C=XeenClassicView,px=new Uint8Array(64000),at=100*320+100,go=(look,c,back=0x35)=>{px[at]=back;return [C.dot(px,at,c,look,0,px)===at,px[at]].join();};
    return [go(0x100,0x2b),go(0x302,0x0c),go(0x401,0x06),go(0x401,0x08),go(0x603,0x11),C.lookOf(6,2,false),C.lookOf(0,3,false),[0,1,2,3,4,5].map(k=>C.lookOf(5,k)&3).join('')].join(' ');});
   ok(D==='true,59 true,53 false,53 true,8 true,25 770 0 012210','special monsters: other colours, ghosts, only the bright dots, colours exchanged ('+D+')');await p.context().close();}
  console.log('Save and load from the control panel');
  {const p=await open(FX.playable({painted:1})),g=await p.P('P.gold');await p.press('Tab','s','Space','Escape');for(let i=0;i<4&&await p.up();i++)await p.press('Escape');await p.P('(P.gold=5)');await p.press('Tab','l','1','Enter');await p.waitForTimeout(700);
   ok(await p.P('P.gold')===g&&g!==5&&!await p.up(),'a game saved with S is loaded again with its number and Enter');await p.press('Tab','l','1','1','Enter');ok(await p.up(),'its number a second time lets go of it, as in the original');await p.context().close();}
  console.log('A finger on a phone');
  {const p=await open(FX.playable({painted:1}),true);ok(await p.evaluate(()=>xeenClassic.on()),'the frame fits a phone');let q=await p.at320(26,166);ok(/Test Mage/.test(q),'a tap on a face opens the hero\'s page');await p.shot('phone');await p.at320(300,190);for(let i=0;i<4&&await p.up();i++)await p.press('Escape');q=await p.at320(272,85);ok(await p.up(),'a tap on the spell button opens the page to cast from');for(let i=0;i<4&&await p.up();i++)await p.press('Escape');
   const y=await p.evaluate(()=>-lab.player.z);await p.at320(272,158);ok(await p.evaluate(()=>-lab.player.z)>y,'a tap on the arrow takes a step');await p.context().close();}
  ok(errs.length===0,'no page errors'+(errs[0]?': '+errs[0]:''));console.log('painted screens passed: '+n);
 }catch(e){console.error('FAILED after '+n+': '+e.message+(errs[0]?'\n page error: '+errs[0]:''));process.exitCode=1;}finally{await b.close();srv.close();}
})();
