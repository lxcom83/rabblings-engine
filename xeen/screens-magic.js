/* Classic mode's magic, as the original draws it: the Cast window beside the view, the scroll of spells (to ready one, to buy one at the guild, or to
   read what one does), and the small questions some spells ask. Read by us from the CD's program (2b95:1f71 cast, 2e24:0e1d the scroll, 2964:03ba on
   whom, 2964:01d7 which element, 2964:0f9a Lloyd's Beacon, 2964:1648 Teleport, 2964:1954 Town Portal, 2964:0bf2 Identify Monster). Our own code. */
(function(root){
'use strict';
const O=root.XeenOurs;   /* our words where the game's own are missing (ours.js) */
const TICK=1000/18.2,FACES=[10,45,81,117,153,189].map((x,i)=>[x,150,32,32,'F'+(i+1)]);
function create(H){
 const s=H.screen,W=(a,b)=>H.word(a,b),F=root.XeenProgram.fmt,T=H.town;
 /* ---------- the scroll. use: 'ready' (choose one to cast), 'buy', 'info' ---------- */
 async function scroll(who,use){let top=0,sel=-1;const nameRow=()=>{s.open(25);};
  nameRow();let out=null;
  for(;;){const m=H.party()[who],L=use==='ready'?H.spellsOf(m):H.guildSpells(m,use==='info');if(top>Math.max(0,L.length-10))top=Math.max(0,L.length-10);
   
   T.faces();T.chosen(who);
   const none=!H.caster(m)?W('Not a spell caster',O.noMagic):use==='ready'?W("don't know any spells",O.noSpells):W('learned all we\n',O.allSpells);
   const say25=W('Spells for %s',O.spellsOf);s.text(25,F(say25,...(say25.split('%s').length>2?[L.length?W('\t0011\n2',O.rowNumbers):'']:[]),m.name));
   const rows=Array.from({length:10},(_,i)=>{const x=L[top+i];return [top+i===sel?15:9,x?(use==='ready'?F(W('%s\x03r\t000%u/%u',O.spellRow),x.name,x.sp,x.gems):F(W('\x03l%s\x03r\t000%u',O.spellPrice),x.name,x.price)):i===0&&!L.length?none:''];}).flat();
   s.text(37,F(W('%s - %lu',O.spellPage),...rows,use==='ready'?'Spell Pts':'Gold',use==='ready'?m.sp:H.purse().gold));
   s.draw('scroll.icn',4,39,26);s.draw('scroll.icn',0,187,26);s.draw('scroll.icn',2,187,111);if(use==='ready')s.draw('scroll.icn',5,132,123);
   s.setButtons([[187,26,11,10,'ArrowUp'],[187,111,11,10,'ArrowDown'],...Array.from({length:10},(_,i)=>[40,28+i*9,147,9,String((i+1)%10)]),[174,123,24,10,'Escape'],[187,36,11,37,'PageUp'],[187,74,11,37,'PageDown'],[132,123,36,10,'S'],...FACES]);s.show();
   const k=await s.key();if(k===null||k==='Escape'){sel=-1;break;}const f=/^F([1-6])$/.exec(k);
   if(k==='ArrowUp')top=Math.max(0,top-1);else if(k==='ArrowDown'){if(top+10<L.length)top++;}else if(k==='PageUp')top=Math.max(0,top-10);else if(k==='PageDown')top+=10;
   else if((k==='S'||k==='Enter')&&use==='ready'){if(sel>=0){out=L[sel];break;}}
   else if(f){if(+f[1]<=H.party().length&&!H.inFight()){who=+f[1]-1;top=0;sel=-1;}}
   else if(/^[0-9]$/.test(k)){const x=L[top+(+k+9)%10],i=top+(+k+9)%10;if(!x)continue;
    if(use==='ready'){if(sel===i){sel=-1;}else sel=i;}
    else if(use==='info'){s.open(22);s.text(22,F(W('Press a Key!',O.aboutSpell),x.name,H.spellWords(x.id).slice(0,199)));s.setButtons([]);s.show();await s.anyKey();s.close(22);}
    else if(await T.ask(F(W('you wish to purchase',O.learnThis),H.spellWords(x.id).slice(0,199),x.name,x.price),true)&&await T.pay(x.price)){H.learn(m,x.name);H.snd(H.side()==='clouds'?'guild12':'parrot2');}}}
  s.close(25);return {who,spell:out};}
 const guild=async(who,info)=>(await scroll(who,info?'info':'buy')).who;
 /* ---------- cast. Outside a fight any hero may, one after another; in a fight only who (a fight closes the window after a spell) ---------- */
 async function cast(who0,o={}){const party=H.party();let who=who0!=null?who0:party.findIndex(m=>m===H.lastCaster&&m)>=0?party.indexOf(H.lastCaster):0;
  s.start();s.open(10);let done=null;
  const paint=()=>{const m=H.party()[who];T.faces();T.chosen(who);const q=H.ready(m);
   s.text(10,F(W('Cast Spell\n\n%s',O.cast),m.name,q?q.name:W('None Ready','None Ready'),q?q.sp:0,q?q.gems:0,m.sp));
   [[234,'C'],[261,'N'],[288,'Escape']].forEach(([x],i)=>s.draw('cast.icn',i*2,x,108));s.setButtons([[234,108,24,20,'C'],[261,108,24,20,'N'],[288,108,24,20,'Escape'],...FACES]);s.show();};
  paint();
  for(;;){const k=await s.key();if(k===null||k==='Escape')break;const m=H.party()[who],f=/^F([1-6])$/.exec(k);
   if(f){if(!o.fight&&+f[1]<=H.party().length){who=+f[1]-1;paint();}}
   else if(k==='N'){const r=await scroll(who,'ready');if(!o.fight)who=r.who;if(r.spell)H.party()[who].quick=r.spell.name;paint();}
   else if(k==='C'){if(!H.ready(m)||!await H.canAct(m))continue;m.quick=H.ready(m).name;H.lastCaster=m;
    if(!o.fight&&H.fightSpell(m.quick)){await T.note(F(W('while engaged',O.notHere).replace(/engaged/,'engaged'),m.quick));continue;}
    const why=H.cannotPay(m,m.quick);if(why){await T.note(F(W('Not enough %s to Cast',O.tooLittle),why,m.quick));continue;}
    done={who,spell:m.quick};break;}}
  s.close(10);s.stop();return done;}
 /* ---------- small questions ---------- */
 async function window(f){s.start();try{return await f();}finally{s.stop();}}
 /* On whom? the hero's number, or -1 */
 const onWhom=()=>window(async()=>{s.open(16);s.text(16,W('On Whom?',O.forWhom));s.setButtons(FACES);s.show();let r=-1;for(;;){const k=await s.key();if(k===null||k==='Escape')break;const f=/^F([1-6])$/.exec(k);if(f&&+f[1]<=H.party().length){r=+f[1]-1;break;}}s.close(16);return r;});
 const element=()=>window(async()=>{s.open(15);s.text(15,W('\x01Which Element',O.whichKind));[[60,'F'],[90,'E'],[120,'C'],[150,'A']].forEach(([x],i)=>s.draw('element.icn',i*2,x,92));
  s.setButtons([[60,92,24,20,'F'],[90,92,24,20,'E'],[120,92,24,20,'C'],[150,92,24,20,'A']]);s.show();let r=null;for(;;){const k=await s.key();if(k===null||k==='Escape')break;r={F:'fire',E:'electricity',C:'cold',A:'poison'}[k];if(r)break;}s.close(15);return r;});
 const beacon=(name,x,y)=>window(async()=>{s.open(10);s.text(10,F(W("Lloyd's Beacon\n",O.beacon),name,x,y));
  s.draw('lloyds.icn',0,281,108);s.draw('lloyds.icn',2,242,108);s.setButtons([[281,108,24,20,'R'],[242,108,24,20,'S']]);s.show();let r=null;for(;;){const k=await s.key();if(k===null||k==='Escape')break;if(k==='R'||k==='S'){r=k;break;}if(k==='T'){r='S';break;}}s.close(10);return r;});
 const teleport=way=>window(async()=>{s.open(6);s.text(6,F(W('How many squares',O.howFar),way));s.show();const t=await s.line(6,{max:1,digits:true,just:1});s.close(6);return Number(t)||0;});
 const portal=names=>window(async()=>{s.open(20);s.text(20,F(W('Town Portal\x03l',O.portal),...names));s.setButtons(names.map((n,i)=>[80,65+i*10,160,10,String(i+1)]));s.show();
  let r=0;for(;;){const k=await s.key();if(k===null||k==='Escape')break;if(/^[1-5]$/.test(k)&&names[+k-1]){r=+k;break;}}s.close(20);return r;});
 const monsters=rows=>window(async()=>{s.open(17);s.text(17,F(W('Name\x03c\t100HP',O.foes),...[0,1,2].map(i=>rows[i]?F(W('%s\x03c\t100%s',O.foe),...rows[i]):'')));s.setButtons([]);s.show();await s.anyKey();s.close(17);});
 return {scroll,guild,cast,onWhom,element,beacon,teleport,portal,monsters};}
root.XeenMagic={create};
})(window);
