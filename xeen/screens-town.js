/* Classic mode's town screens, as the original draws them: the bank, smith, guild, tavern, temple and training ground, each with its keeper.
   Everything seen comes from the player's own files; the order of things (153c:2425 services, 153c:15b8 keepers, 153c:00a4 keys, 153c:1dd8 words
   in the CD's WORLD/XEEN.DAT) was read by us. Built on screen.js; H is what the page hands in. Our own code. */
(function(root){
'use strict';
const ROOMS=['bnkr','blck','gild','tvrn','tmpl','trng'];
/* how many picture files each keeper has, and how many pictures the loop runs through (Clouds, then the rest) */
const FILES=[[3,2,4,2,4,2],[5,3,7,5,4,6]],LOOP=[[23,13,32,16,26,16],[26,19,48,27,26,37]];
const ESC=[261,108,24,20,'Escape'],LINES=(...k)=>k.map((x,i)=>x&&[234,54+i*10,74,8,x]).filter(Boolean),FACES=[10,45,81,117,153,189].map((x,i)=>[x,150,32,32,'F'+(i+1)]);
const BUTTONS=[{pic:'bank.icn',at:[[234,108,'D'],[261,108,'W'],[288,108,'Escape']],lines:[]},{pic:'esc.icn',at:[[261,108,'Escape']],lines:LINES(0,'B')},{pic:'esc.icn',at:[[261,108,'Escape']],lines:LINES(0,'B','S')},
 {pic:'tavern.icn',at:[[281,108,'Escape'],[242,108,'S']],lines:LINES('D','F','T','R')},{pic:'esc.icn',at:[[261,108,'Escape']],lines:LINES('H','D','U')},{pic:'train.icn',at:[[281,108,'Escape'],[242,108,'T']],lines:[]}];
const VOICE=[['banker','bank1'],['whaddayo','see2'],['guild10','parrot1'],['hello','hello1'],['maywe2','help2'],['training','youtrn1']];
const TICK=1000/18.2;
function create(H){
 const s=H.screen,say=(piece,ours,start)=>H.word(piece,ours,start),fmt=root.XeenProgram.fmt;
 const money=n=>n>=1000000?fmt(say('%lu mil','%lu mil'),Math.floor(n/1000000)):String(Math.floor(n));
 const dark=()=>H.side()==='clouds'?0:1;
 /* ---------- the faces along the bottom, and the box round the one chosen ---------- */
 function faces(){s.draw('restorex.icn',0,8,149);H.party().slice(0,6).forEach((m,i)=>{const x=[10,45,81,117,153,189][i],f=H.faceOf(m);s.draw(f[0],f[1],x,150);s.draw('hpbars.icn',H.gemOf(m),[13,50,86,122,158,194][i],182);});}
 function chosen(i){if(i>=0)s.draw('global.icn',8,[10,45,81,117,153,189][i]-1,149);}
 /* a line over everything, until a key */
 async function note(t,n=6){s.open(n);s.text(n,'\x03c\x0b010\t000'+t);s.show();await s.anyKey();s.close(n);s.show();}
 async function ask(t){s.open(21);s.draw('confirm.icn',0,129,112);s.draw('confirm.icn',2,185,112);s.text(21,t);s.setButtons([[129,112,24,20,'Y'],[185,112,24,20,'N']]);s.show();
  let r;for(;;){const k=await s.key();if(k==='Y'||k==='N'||k==='Escape'||k===null){r=k==='Y';break;}}s.close(21);s.show();return r;}
 /* pay from the purse: false, with the game's words, when there isn't enough */
 async function pay(n,gems,bank){const P=H.purse(),k=gems?(bank?'bankGems':'gems'):(bank?'bank':'gold');if((P[k]|0)<n){H.fx(21);await note(fmt(say('Not enough %s in the','\x03c\x0b012There is too little %s in the %s.\x03l'),gems?'Gems':'Gold',bank?'Bank':'Party'));return false;}P[k]-=n;return true;}
 /* ---------- one visit ---------- */
 async function visit(id){const only=id>=14&&id<=17?id-14:null;if(only!==null)id=1;   /* Swords' four shops: the smith's room, but one kind of goods */
  const d=dark(),name=ROOMS[id],n=FILES[d][id],loop=LOOP[d][id],B=BUTTONS[id];if(!s.sprite(name+'1.twn'))return false;
  const pic=i=>name+(i+1)+'.twn';let f=0,talk=0,who=Math.max(0,H.party().findIndex(m=>H.able(m))),out=false,extra=0,drank=false,gifts=0,given=false,trained=new Set(),moved=null;
  s.start();s.open(10);
  const rnd=H.rnd,heard=()=>H.speaking();
  const voice=(c,k)=>{H.snd(d?k:c);};
  /* the keeper: a loop of pictures, and a mouth that moves while the voice plays */
  function keeper(){if(id===1||!(d&&id===5)){const i=Math.floor(f/8);if(i<n)s.draw(pic(i),f%8,8,8);}
   const on=heard();
   if(id===1&&on){if(d){s.draw(pic(2),(rnd(0,11)===1?0:1)+9,34,33);s.draw(pic(2),rnd(0,5)+3,34,54);}else s.draw(pic(1),rnd(5,7),8,8);}
   else if(id===1&&d)s.draw(pic(2),(rnd(0,11)===1?0:1)+9,34,33);
   else if(id===2&&on&&d)s.draw(pic(6),rnd(0,3),161,48);
   else if(id===0){if(d){if(on||talk===1)s.draw(pic(4),rnd(13,18),8,30);else if(talk>1){s.draw(pic(4),13-talk,8,30);if(++talk>13)talk=0;}}else if(on)s.draw(pic(2),rnd(7,11),8,8);}
   else if(id===4&&on)s.draw(pic(3),rnd(2,4),8,8);
   else if(id===5){if(on){if(d){extra=(extra+1)%8;s.draw(pic(0),extra,8,8);s.draw(pic(5),rnd(0,5),61,74);}else s.draw(pic(1),rnd(8,12),8,8);}else if(d){const i=Math.floor(f/8);s.draw(pic(i),f%8,8,8);}}
   else if(id===3&&on&&d)s.draw(pic(4),rnd(0,7),153,49);
   if(talk===1&&!on)talk=2;
   H.ornaments(s,{tick:f});
   f=(f+1)%loop;if(!d&&loop===32&&!f)f=17;if(!d&&loop===26&&!f)f=20;
   if(id===1&&(d?f===4||f===13:f===3||f===9))H.fx(45);}
  function buttons(){for(let i=0;i<B.at.length;i++)s.draw(B.pic,i*2,B.at[i][0],B.at[i][1]);s.setButtons([...B.at.map(b=>[b[0],b[1],24,20,b[2]]),...B.lines,...FACES]);}
  /* ---------- the words on the right ---------- */
  const m=()=>H.party()[who];let lines='';
  function words(){const P=H.purse(),g=money(P.gold);
   if(id===0)return fmt(say('Bank of Xeen','\r\x03c\x0b000\t000Bank of Xeen\x0b015\nBank\x03l\nGold\x03r\t000%s\x03l\nGems\x03r\t000%s\x03c\n\nParty\x03l\nGold\x03r\t000%s\x03l\nGems\x03r\t000%s\x02\x03c\x0b122\t013Dep\t040With\t067ESC\x01'),money(P.bank|0),money(P.bankGems|0),g,money(P.gems));
   if(id===1)return fmt(say('Store Options','\x01\r\x03c\x0b000\t000Store for\t039\x0b027%s\x03l\x0b046\n\t011Browse\n\t000\x0b090Gold\x03r\t000%s\x02\x03c\x0b122\t040ESC\x01'),m().name,g);
   if(id===2)return fmt(say('Guild Options','\r\x0c00\x03c\x0b000\t000Guild for%s\x03l\t000\x0b090Gold\x03r\t000%s\x02\x03c\x0b122\t040ESC\x01'),H.guildMember(m())?fmt(say('uy Spells\n','\x03c\x0b027\t039%s\x03l\x0b046\n\t012Buy Spells\n\t012Spell Info'),m().name):say('to be a member','\n\nMembers only.'),g);
   if(id===3)return fmt(say('Tavern Options','\r\x03c\x0b000\t000Tavern for\t039\x0b027%s%s\x03l\t000\x0b090Gold\x03r\t000%s\x02\x03c\x0b122\t021Sign in\t060ESC\x01'),m().name,lines||say('ip\n\t017','\x03l\t017\x0b046Drink\n\t017Food\n\t017Tip\n\t017Rumors'),g);
   if(id===4){const T=H.temple(m(),given);return fmt(say('Temple Options','\r\x03c\x0b000\t000Temple for\t039\x0b027%s\x03l\t000\x0b046Heal\x03r\t000%lu\x03l\nDonation\x03r\t000%lu\x03l\nUnCurse\x03r\t000%s\x03l\t000\x0b090Gold\x03r\t000%s\x02\x03c\x0b122\t040ESC\x01'),m().name,T.heal,T.gift,T.curse>9999?Math.floor(T.curse/1000)+'k':T.curse,g);}
   const t=H.training(m());let w;if(t.full)w=fmt(say('has learned all we','%s has nothing left to learn here.'),m().name);else if(t.need>0)w=fmt(say('%s needs %lu exp','%s wants %lu more experience for level %u.'),m().name,t.need,m().level+1);
   else w=fmt(say('is eligible for level','%s is ready for level %d.\x03l\n\x0b081Cost\x03r\t000%lu'),m().name,m().level+1,t.cost);
   return fmt(say('Training Options','\r\x03cTraining\n\n%s\x03l\x0b090\t000Gold\x03r\t000%s\x02\x03c\x0b122\t021Train\t060ESC\x01'),w,g);}
  function panel(){s.text(10,words());buttons();}
  const paint=()=>{faces();chosen(who);panel();s.show();};
  /* keys, with the keeper going on moving meanwhile */
  async function key(){for(;;){const k=await s.key(3*TICK);if(k)return k;keeper();s.show();}}
  async function over(t){s.close(10);s.open(12);s.text(12,t);s.show();await key();s.close(12);s.open(10);paint();}
  voice(...VOICE[id]);if(id===0)talk=1;keeper();paint();
  const greet=async ok=>{if(!ok){voice('guild11','skull1');}};
  while(!out&&!moved){const k=await key();if(k===null)break;
   const fk=/^F([1-6])$/.exec(k);
   if(k==='Escape'){out=true;break;}
   if(fk){if(+fk[1]<=H.party().length){who=+fk[1]-1;drank=false;lines='';gifts=0;if(id===2)await greet(H.guildMember(m()));paint();}continue;}
   if(id===0&&(k==='D'||k==='W')){await bank(k==='W');paint();}
   else if(id===1&&k==='B'){const w=await H.items(who,'buy',only);if(w>=0)who=w;paint();}
   else if(id===2&&(k==='B'||k==='S')){if(k==='B'&&!await H.canAct(m()))continue;if(H.guildMember(m())){await H.guild(who,k==='S');paint();}}
   else if(id===3)await tavern(k);
   else if(id===4)await temple(k);
   else if(id===5&&k==='T')await train();}
  if(id===3&&!moved)voice('goodbye','gdluck1');else if(id===1&&d)voice('come1','come1');
  s.close(10);s.stop();
  if(!moved){H.pass(1440+(trained.extra||0));}
  return moved||true;
  /* ---------- what each one does ---------- */
  async function bank(out){const P=H.purse(),from=out?['bank','bankGems']:['gold','gems'],to=out?['gold','gems']:['bank','bankGems'],title=out?'Withdrawal':'Deposit';
   s.open(35);const B2=s.sprite('bank2.icn')?'bank2.icn':'bank.icn';
   const list=first=>s.text(35,fmt(first?say('G\x0c37o\x0cdld','\x03c\x0b000\t000%s\x03l\n\nGold\x03r\t000%s\x03l\nGems\x03r\t000%s\x02\x03c\x0b096\t013Gold\t040Gems\t067ESC\x01'):say('\x04077Gold','\t000\x0b000\x03c%s\x03l\n\n\x04077Gold\x03r\t000%s\x03l\n\x04077Gems\x03r\t000%s\x03l\t000\x0b051\x04077\n\x04077'),title,money(P[from[0]]|0),money(P[from[1]]|0)));
   list(true);BUTTONS[0].at.forEach((q,i)=>s.draw(B2,i*2,q[0],q[1]));s.setButtons([[234,108,24,20,'O'],[261,108,24,20,'E'],[288,108,24,20,'Escape']]);s.show();
   for(;;){const k=await key();if(k===null||k==='Escape')break;const g=k==='E'?1:k==='O'||k==='G'?0:-1;if(g<0)continue;
    if(!(P[from[g]]|0)){await note(fmt(say('No %s in the','\x03c\x0b012There is no %s in the %s.\x03l'),g?'Gems':'Gold',out?'Bank':'Party'),6);continue;}
    s.text(35,say('\x0b051Amount','\x03c\t000\x0b051Amount\x03l\n'));s.show();const v=Math.min(Number(await s.line(35,{max:10,digits:true,just:1}))||0,4e9);
    if(v&&await pay(v,g===1,out)){P[to[g]]=(P[to[g]]|0)+v;H.snd('coina');}list(false);s.show();}
   s.close(35);}
  async function tavern(k){const P=H.purse(),T=H.tavern();
   if(k==='D'){if(!await H.canAct(m()))return;if(!await pay(1))return;H.snd('gulp');drank=true;lines=H.word('Good Stuff','\n\nThat went down well\n\nAny key goes on');paint();
     if(rnd(1,100)<26){H.condition(m(),'drunk',1);H.fx(28);}paint();await key();lines='';paint();}
   else if(k==='F'){const full=T.food,cost=T.cost;s.close(10);s.open(12);s.text(12,H.town(T.foodText));s.draw('confirm.icn',0,235,75);s.draw('confirm.icn',2,260,75);s.setButtons([[235,75,24,20,'Y'],[260,75,24,20,'N']]);s.show();
     let y;for(;;){const q=await key();if(q==='Y'||q==='N'||q==='Escape'||q===null){y=q==='Y';break;}}
     if(y){if((P.food|0)>=full)await note(H.word('food packs are already','\x0b007You can carry no more food.'));else if(await pay(cost)){P.food=full;voice('thankyou','thanks2');}}
     s.close(12);s.open(10);paint();}
   else if(k==='T'){if(!await H.canAct(m()))return;if(!drank){lines=H.word('Have a Drink','\n\nDrink first\n\nAny key goes on');paint();await key();lines='';paint();return;}
     drank=false;if((m().cond||{}).drunk){lines=H.word("You're Drunk","\n\nYou're Drunk\n\nAny key goes on");paint();await key();lines='';paint();return;}
     if(!await pay(1))return;voice('thankyou','thanks2');P.tips=(P.tips|0);const t=H.town(T.tips+P.tips);P.tips=(P.tips+1)%(d?10:15);await over('\x03c\x0b012'+t);}
   else if(k==='R')await over('\x03c\x0b012'+H.town(T.rumours+((P.day|0)%10)));
   else if(k==='S'){s.close(10);s.stop();await H.signIn(d);moved=true;}}
  async function temple(k){const T=H.temple(m(),given),P=H.purse();
   if(k==='H'&&T.heal){if(!await pay(T.heal))return;H.healAll(m());trained.extra=(trained.extra||0)+1440;H.snd('ahh');paint();}
   else if(k==='U'&&T.curse){if(!await pay(T.curse))return;H.uncurse(m());trained.extra=(trained.extra||0)+1440;H.snd('ahh');paint();}
   else if(k==='D'&&T.gift){if(!await pay(T.gift))return;H.snd('coina');gifts=(gifts+1)%10;if(gifts===(P.day|0)%10){H.blessing(gifts||10);given=true;H.snd('ahh');}paint();}}
  async function train(){const t=H.training(m());if(t.full||t.need>0){voice(t.full?'trainin1':'trainin0','gtlost');return;}if(!await H.canAct(m()))return;
   if(!await pay(t.cost)){voice('trainin1','gtlost');return;}voice('trainin2','prtygd');H.trainUp(m());if(!trained.has(m())){trained.add(m());H.pass(1440);}paint();}}
 return {FACES,visit,faces,chosen,note,ask,pay,money};}
root.XeenTown={create};
})(window);
