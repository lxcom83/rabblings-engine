/* Classic mode's magic, as the original draws it: the Cast window beside the view, the scroll of spells (to ready one, to buy one at the guild, or to
   read what one does), and the small questions some spells ask. Read by us from the CD's program (2b95:1f71 cast, 2e24:0e1d the scroll, 2964:03ba on
   whom, 2964:01d7 which element, 2964:0f9a Lloyd's Beacon, 2964:1648 Teleport, 2964:1954 Town Portal, 2964:0bf2 Identify Monster). Our own code. */
(function(root){
'use strict';
const TICK=1000/18.2,FACES=[10,45,81,117,153,189].map((x,i)=>[x,150,32,32,'F'+(i+1)]);
function create(H){
 const s=H.screen,W=(a,b)=>H.word(a,b),F=root.XeenProgram.fmt,T=H.town;
 /* ---------- the scroll. use: 'ready' (choose one to cast), 'buy', 'info' ---------- */
 async function scroll(who,use){let top=0,sel=-1;const nameRow=()=>{s.open(25);};
  nameRow();let out=null;
  for(;;){const m=H.party()[who],L=use==='ready'?H.spellsOf(m):H.guildSpells(m,use==='info');if(top>Math.max(0,L.length-10))top=Math.max(0,L.length-10);
   
   T.faces();T.chosen(who);
   const none=!H.caster(m)?W('Not a spell caster','Not a spell caster...'):use==='ready'?W("don't know any spells","You don't know any spells..."):W('learned all we\n','You have learned all we\n\t010can teach you.');
   const say25=W('Spells for %s','\r%s\x03c\t000\x0b002Spells for %s');s.text(25,F(say25,...(say25.split('%s').length>2?[L.length?W('\t0011\n2','\x03l\x0b015\t0011\n2\n3\n4\n5\n6\n7\n8\n9\n0'):'']:[]),m.name));
   const rows=Array.from({length:10},(_,i)=>{const x=L[top+i];return [top+i===sel?15:9,x?(use==='ready'?F(W('%s\x03r\t000%u/%u','\x03l%s\x03r\t000%u/%u'),x.name,x.sp,x.gems):F(W('\x03l%s\x03r\t000%u','\x03l%s\x03r\t000%u'),x.name,x.price)):i===0&&!L.length?none:''];}).flat();
   s.text(37,F(W('%s - %lu','\x03l\x0b015\t011\x0c%2u%s\x0cd'+'\x03l\n\t010\x0c%2u%s\x0cd'.repeat(9)+'\x03l\t004\x0b110%s - %lu\x01'),...rows,use==='ready'?'Spell Pts':'Gold',use==='ready'?m.sp:H.purse().gold));
   s.draw('scroll.icn',4,39,26);s.draw('scroll.icn',0,187,26);s.draw('scroll.icn',2,187,111);if(use==='ready')s.draw('scroll.icn',5,132,123);
   s.setButtons([[187,26,11,10,'ArrowUp'],[187,111,11,10,'ArrowDown'],...Array.from({length:10},(_,i)=>[40,28+i*9,147,9,String((i+1)%10)]),[174,123,24,10,'Escape'],[187,36,11,37,'PageUp'],[187,74,11,37,'PageDown'],[132,123,36,10,'S'],...FACES]);s.show();
   const k=await s.key();if(k===null||k==='Escape'){sel=-1;break;}const f=/^F([1-6])$/.exec(k);
   if(k==='ArrowUp')top=Math.max(0,top-1);else if(k==='ArrowDown'){if(top+10<L.length)top++;}else if(k==='PageUp')top=Math.max(0,top-10);else if(k==='PageDown')top+=10;
   else if((k==='S'||k==='Enter')&&use==='ready'){if(sel>=0){out=L[sel];break;}}
   else if(f){if(+f[1]<=H.party().length&&!H.inFight()){who=+f[1]-1;top=0;sel=-1;}}
   else if(/^[0-9]$/.test(k)){const x=L[top+(+k+9)%10],i=top+(+k+9)%10;if(!x)continue;
    if(use==='ready'){if(sel===i){sel=-1;}else sel=i;}
    else if(use==='info'){s.open(21);s.text(21,F(W('Press a Key!','\x03c\x0c09%s\x0cd\x03l\n\n%s\x03c\t000\x0b100Press a Key!'),x.name,H.spellWords(x.id)));s.setButtons([]);s.show();await s.anyKey();s.close(21);}
    else if(await T.ask(F(W('Do you wish to purchase','\x03l\x0b000\t000\x0cd%s  Do you wish to purchase \x0c09%s\x0cd for %u?'),H.spellWords(x.id),x.name,x.price))&&await T.pay(x.price)){H.learn(m,x.name);H.snd(H.side()==='clouds'?'guild12':'parrot2');}}}
  s.close(25);return {who,spell:out};}
 const guild=async(who,info)=>(await scroll(who,info?'info':'buy')).who;
 /* ---------- cast. Outside a fight any hero may, one after another; in a fight only who (a fight closes the window after a spell) ---------- */
 async function cast(who0,o={}){const party=H.party();let who=who0!=null?who0:party.findIndex(m=>m===H.lastCaster&&m)>=0?party.indexOf(H.lastCaster):0;
  s.start();s.open(10);let done=null;
  const paint=()=>{const m=H.party()[who];T.faces();T.chosen(who);const q=H.ready(m);
   s.text(10,F(W('Cast Spell\n\n%s','\r\x02\x03c\x0b122\t013\x0c37C\x0cdast\t040\x0c37N\x0cdew\t067ESC\x01\t000\x0b000\x03cCast Spell\n\n%s\x03l\n\nSpell Ready:\x03c\n\n\x0c09%s\x0cd\x02\x03l\n\x0b082Cost\x03r\t000%u/%u\x03l\nCur SP\x03r\t000%u\x01'),m.name,q?q.name:W('None Ready','None Ready'),q?q.sp:0,q?q.gems:0,m.sp));
   [[234,'C'],[261,'N'],[288,'Escape']].forEach(([x],i)=>s.draw('cast.icn',i*2,x,108));s.setButtons([[234,108,24,20,'C'],[261,108,24,20,'N'],[288,108,24,20,'Escape'],...FACES]);s.show();};
  paint();
  for(;;){const k=await s.key();if(k===null||k==='Escape')break;const m=H.party()[who],f=/^F([1-6])$/.exec(k);
   if(f){if(!o.fight&&+f[1]<=H.party().length){who=+f[1]-1;paint();}}
   else if(k==='N'){const r=await scroll(who,'ready');if(!o.fight)who=r.who;if(r.spell)H.party()[who].quick=r.spell.name;paint();}
   else if(k==='C'){if(!H.ready(m)||!await H.canAct(m))continue;m.quick=H.ready(m).name;H.lastCaster=m;
    if(!o.fight&&H.fightSpell(m.quick)){await T.note(F(W('while engaged','\x03c\x0b007Can\'t cast %s while engaged!').replace(/engaged/,'engaged'),m.quick));continue;}
    const why=H.cannotPay(m,m.quick);if(why){await T.note(F(W('Not enough %s to Cast','\x03c\x0b010Not enough %s to Cast %s'),why,m.quick));continue;}
    done={who,spell:m.quick};break;}}
  s.close(10);s.stop();return done;}
 /* ---------- small questions ---------- */
 async function window(f){s.start();try{return await f();}finally{s.stop();}}
 /* On whom? the hero's number, or -1 */
 const onWhom=()=>window(async()=>{s.open(16);s.text(16,W('On Whom?','\x03c\x0b009On Whom?'));s.setButtons(FACES);s.show();let r=-1;for(;;){const k=await s.key();if(k===null||k==='Escape')break;const f=/^F([1-6])$/.exec(k);if(f&&+f[1]<=H.party().length){r=+f[1]-1;break;}}s.close(16);return r;});
 const element=()=>window(async()=>{s.open(15);s.text(15,W('\x01Which Element','\r\x03c\x01Which Element?\x02\x0b034\t014Fire\t044Elec\t074Cold\t104Acid\x01'));[[60,'F'],[90,'E'],[120,'C'],[150,'A']].forEach(([x],i)=>s.draw('belement.icn',i*2,x,92));
  s.setButtons([[60,92,24,20,'F'],[90,92,24,20,'E'],[120,92,24,20,'C'],[150,92,24,20,'A']]);s.show();let r=null;for(;;){const k=await s.key();if(k===null||k==='Escape')break;r={F:'fire',E:'electricity',C:'cold',A:'poison'}[k];if(r)break;}s.close(15);return r;});
 const beacon=(name,x,y)=>window(async()=>{s.open(10);s.text(10,F(W("Lloyd's Beacon\n","\r\x03c\x0b000\t000\x01Lloyd's Beacon\n\nLast Location\n\n%s\x03l\nx = %d\x03r\t000y = %d\x03c\x02\x0b122\t021\x0c15S\x0cdet\t060\x0c15R\x0cdeturn\x01"),name,x,y));
  s.draw('lloyds.icn',0,281,108);s.draw('lloyds.icn',2,242,108);s.setButtons([[281,108,24,20,'R'],[242,108,24,20,'S']]);s.show();let r=null;for(;;){const k=await s.key();if(k===null||k==='Escape')break;if(k==='R'||k==='S'){r=k;break;}if(k==='T'){r='S';break;}}s.close(10);return r;});
 const teleport=way=>window(async()=>{s.open(6);s.text(6,F(W('How many squares','\x03cTeleport\nHow many squares %s (1-9)\n'),way));s.show();const t=await s.line(6,{max:1,digits:true,just:1});s.close(6);return Number(t)||0;});
 const portal=names=>window(async()=>{s.open(20);s.text(20,F(W('Town Portal\x03l','\x03cTown Portal\x03l\n\n\t0101. %s\n\t0102. %s\n\t0103. %s\n\t0104. %s\n\t0105. %s\x03c\n\nTo which Town (1-5)\n\n'),...names));s.setButtons(names.map((n,i)=>[80,65+i*10,160,10,String(i+1)]));s.show();
  let r=0;for(;;){const k=await s.key();if(k===null||k==='Escape')break;if(/^[1-5]$/.test(k)&&names[+k-1]){r=+k;break;}}s.close(20);return r;});
 const monsters=rows=>window(async()=>{s.open(17);s.text(17,F(W('Name\x03c\t100HP','Name\x03c\t100HP\t140AC\t177#Atks\x03r\t000Special%s%s%s'),...[0,1,2].map(i=>rows[i]?F(W('%s\x03c\t100%s','\x03l\n%s\x03c\t100%s\t140%u\t180%u\x03r\t000%s'),...rows[i]):'')));s.setButtons([]);s.show();await s.anyKey();s.close(17);});
 return {scroll,guild,cast,onWhom,element,beacon,teleport,portal,monsters};}
root.XeenMagic={create};
})(window);
