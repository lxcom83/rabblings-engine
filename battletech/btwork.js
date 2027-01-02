/* BattleTech: The Crescent Hawk's Inception: the work on 'Mechs: who sits in them, repairs, ammunition, refits, the sheet with everything on it, and what is gathered after
   a fight. Our own code; prices and rules are the original's, read in its program. Any 'Mech a mod brings works here as the original's own do.
     const K = RabBTWork.create(E)       E: what btgame.js lends, as for btfight.js
     await K.crews(afresh)  K.repair()  K.ammo()  K.refitAsk()  K.refit()  K.detail(mech, ours)  K.scavenge(W)  K.salvage(W)  K.loot(W) */
(function(root){
'use strict';
const need=n=>typeof module!=='undefined'&&module.exports?require('./'+n+'.js'):null,RU=need('btrules')||root.RabBTRules,R=RU.R;
const FULL=69,NOBODY=255;   /* a record holds its full armour and structure 69 further on */
function create(E){const {P,G,S,dice,say,names,money10}=E,W=E.fights,name=W.name,weapons=W.weapons,V=G.v,K={};const label=m=>name(m.rec);
  const arms=P.weapons(33),armName=w=>{let s='';for(let i=0;i<11&&arms[w*18+i];i++)s+=String.fromCharCode(arms[w*18+i]);return s;},sum=(r,a,b)=>{let n=0;for(let i=a;i<=b;i++)n+=Math.max(0,r[i+FULL]-r[i]);return n;},pay=n=>{G.money-=n;E.money();},cash=()=>money10(G.money);
  /* which of our 'Mechs, here or left outside; -> its place, or -1 */
  async function which(){const l=[0,1,2,3].filter(i=>G.mechs[i]||G.parked[i]);if(!l.length)return -1;const y=S.w.cy;for(const i of l){const m=G.mechs[i]||G.parked[i],p=m.rec[R.pilot];S.print((p<8&&G.men[p]?names(G.men[p].name)+"'s ":'')+label(m)+'\r');}who23=0;return l[who23=await E.rows(y-S.w.y*0,l.length)];}
  K.which=which;const at=i=>G.mechs[i]||G.parked[i];
  /* ---- who sits where ---- */
  const seat=()=>{G.mechs.forEach((m,i)=>{if(!m)return;for(const k of [R.pilot,R.rider]){const w=m.rec[k];if(w===NOBODY)continue;if(w<8&&G.men[w])G.men[w].in=i;else m.rec[k]=NOBODY;}});};
  /* each of the two lists opens on the row chosen last, until a list is asked for which 'Mech: they are one menu in the program (23), and that one starts it again */
  let who23=0,ride=0;
  K.crews=async afresh=>{if(afresh){for(const m of G.men)if(m)m.in=8;for(const m of G.mechs)if(m)m.rec[R.pilot]=m.rec[R.rider]=NOBODY;}else seat();
    for(;;){E.win(6);S.frame(0);S.w.ink=10;S.print('Assign pilots and passengers:');S.w.ink=15;S.print('\r');if(S.w.cx)S.print('\r');const y=S.w.cy,who=[];G.men.forEach((m,i)=>{if(!m)return;who.push(i);const c=G.mechs[m.in];S.print(names(m.name)+(c?' '+label(c)+(c.rec[R.pilot]===i?' pilot':' rider'):' on foot')+'\r');});S.print('Done\r');
      const at=S.w.cy;S.at(0,Math.max(10,at+1));for(const m of G.mechs)if(m){const q=k=>m.rec[k]===NOBODY?'None':names(G.men[m.rec[k]].name);S.w.ink=15;S.print(label(m)+'\r');S.print(say('\r\x06\x0fPilot:').slice(1)+q(R.pilot)+say('\r\x06\x0fRider:')+q(R.rider)+'\r');S.w.ink=15;}
      const k=who23=await E.rows(y,who.length+1,who23<=who.length?who23:0);
      if(k===who.length){if(!G.mechs.some(m=>m&&m.rec[R.pilot]===NOBODY))break;E.win(4);S.print(say("Not all of your 'Mechs"));if(G.men.filter(m=>m&&m.skill[4]).length>=G.mechs.filter(Boolean).length){S.print(say('Assign a pilot to each'));await E.pause();continue;}
        await E.pause();S.clear();S.print(say("You'll have to abandon"));await E.pause();S.clear();S.print(say('Are you ready to abandon'));if(await E.yesno(0))G.mechs.forEach((m,i)=>{if(m&&m.rec[R.pilot]===NOBODY){G.mechs[i]=null;for(const q of G.men)if(q&&q.in===i)q.in=8;}});continue;}
      const i=who[k],man=G.men[i],can=man.skill[4]>0;E.win(4);S.print(names(man.name)+' is ');if(!can){S.w.ink=10;S.print('not ');}S.w.ink=15;S.print(say("a qualified 'Mech pilot."));
      E.win(3);S.print(say('Assign to which vehicle?'));if(S.w.cx)S.print('\r');const y2=S.w.cy,l=[0,1,2,3].filter(i=>G.mechs[i]);for(const j of l)S.print(label(G.mechs[j])+'\r');S.print('None');for(const m of G.mechs)if(m)for(const q of [R.pilot,R.rider])if(m.rec[q]===i)m.rec[q]=NOBODY;
      const c=ride=await E.rows(y2,l.length+1,ride<=l.length?ride:0);if(c===l.length){man.in=8;S.clear();continue;}const m=G.mechs[l[c]],r=m.rec;let post=R.rider;if(can){if(r[R.pilot]===NOBODY)post=R.pilot;else{S.clear();S.print(say("Assign to this 'Mech as the pilot?"));if(await E.yesno(1))post=R.pilot;}}S.clear();
      const old=r[post];if(old!==NOBODY){if(post===R.pilot){if(r[R.rider]!==NOBODY)G.men[r[R.rider]].in=8;r[R.rider]=old;}else G.men[old].in=8;}
      if(V[39]&&i===V[37]){E.msg();S.print(say('Something about ')+names(man.name)+say(' makes you uneasy'));G.warned=true;await E.pause();}r[post]=i;man.in=l[c];}
    G.parked=[null,null,null,null];V[24]=0;};
  /* ---- the workshop ---- */
  K.repair=async()=>{S.clear();S.print(say("Fix which 'Mech?"));if(S.w.cx)S.print('\r');const i=await which();if(i<0)return;const r=at(i).rec;const skin=()=>sum(r,17,27),bone=()=>sum(r,28,35),sinks=()=>{let n=0;for(let k=51;k<86;k++)if(r[k]===(RU.SINK|128))n++;return n;},broken=()=>weapons(r).filter(w=>w.broken),joints=()=>r[R.left]!==r[R.maxLeft]||r[R.right]!==r[R.maxRight];
    if(!skin()&&!bone()&&!sinks()&&!broken().length&&!joints()){let bad=false;for(const [k,w] of [[R.engine,'engine.'],[R.gyro,'gyro.'],[R.sensors,'sensors.']])if(r[k]&&!bad){bad=true;S.print(say("Our facility doesn't")+say(w));}if(!bad)S.print(say("\r\rThat 'Mech looks shiny"));await E.pause();return;}
    if(!G.money){S.print(say("\r\rYou don't have any C")+say('Come back when you can afford it.'));await E.pause();return;}
    const mend=async(a,b,price,left)=>{for(let k=a;k<=b;k++)while(r[k]<r[k+FULL]&&G.money>=price){pay(price);r[k]++;}if(left()){S.clear();S.print(say('We fixed as much as'));await E.pause();}};
    if(skin()){S.clear();S.print(say("Looks like this 'Mech")+skin()+say(' pieces of armor.')+skin()*4+say(" C-bills.  You've got "));cash();S.print(say('  Want it fixed?'));if(await E.yesno(1))await mend(17,27,4,skin);}
    if(bone()){S.clear();S.print(say("This 'Mech has had some")+say('  If you want to fix any')+say(' If you want the structure')+bone()*9+say(" C-bills.  You've got "));cash();S.print(say('  Want it fixed?'));if(await E.yesno(1))await mend(28,35,9,bone);}
    if(sinks()){S.clear();S.print(say("You've had ")+sinks()+' heat sink'+(sinks()>1?'s':'')+say('   damaged.'));cash();S.print(say('  Want to fix some'));if(await E.yesno(1)){for(let k=51;k<86;k++)if(r[k]===(RU.SINK|128)&&G.money>=800){pay(800);r[k]=RU.SINK;}if(sinks()){S.clear();S.print(say("The job's not complete."));await E.pause();}}}
    while(broken().length){S.clear();S.print(say("Here's your weapons"));if(S.w.cx)S.print('\r');const y=S.w.cy,l=[...new Set(broken().map(w=>w.w))].sort((a,b)=>a-b);for(const w of l)S.print(broken().filter(b=>b.w===w).length+' '+armName(w)+'\r');S.print('Nothing\r\r'+say('At 300 C-bills per item').replace(/^\r+/,''));S.at(0,22);S.print('C-bills: ');cash();const k=await E.rows(y,l.length+1);if(k===l.length)break;if(G.money<300){S.print(say("You're out of cash.").replace(/^\r+/,'\r'));await E.pause();break;}pay(300);r[broken().find(b=>b.w===l[k]).slot]&=127;if(!broken().length){S.at(0,18);S.print(say('All your weapons are'));await E.pause();}}
    if(joints()){S.clear();S.print(say("You've got some damaged"));if(G.money>=200){S.print(say('For 200 C-bills')+'\r\r'+say('Is it a deal?'));if(await E.yesno(1)){S.print('\r\r'+say("They're all patched"));await E.pause();r[R.left]=r[R.maxLeft];r[R.right]=r[R.maxRight];pay(200);}}else{S.print(say("However, you don't have"));await E.pause();}}};
  /* a reload's price: the original lists those for weapons that fly; a weapon it never sold shots for costs what its damage would (ours, for mods) */
  const SHOT=P.bytes('reload',7),price=w=>w===23?2:w>=25&&w<=31?SHOT[w-25]:Math.max(2,arms[w*18+11]*2);
  K.ammo=async()=>{S.clear();S.print(say('Buy ammo for:'));if(S.w.cx)S.print('\r');const i=await which();if(i<0)return;const r=at(i).rec,l=weapons(r),uses=l.map((w,n)=>({...w,n})).filter(w=>w.n<10&&r[R.maxAmmo+w.n]!==255&&w.w!==15),bad=l.some(w=>w.broken);
    for(const w of uses){if(w.broken)continue;S.clear();S.print('Your '+armName(w.w));let lack=r[R.maxAmmo+w.n]-r[R.ammo+w.n];if(!lack){S.print(say(' has maximum ammunition'));await E.pause();continue;}S.print(say(' could use some ammunition'));money10(lack);S.print(say(' rounds.'));money10(price(w.w));S.print(say(' C-bills each.  How many'));const n=await E.amount();if(!n)continue;if(n>lack){S.print(say("That's more than you can carry"));await E.pause();}else lack=n;
      while(lack&&G.money>=price(w.w)){pay(price(w.w));r[R.ammo+w.n]++;lack--;}if(lack){S.print(say('You ran out of money'));await E.pause();}}
    if(!uses.some(w=>!w.broken)&&!bad){S.print(say("You don't have any functional"));await E.pause();}if(bad){S.print(say('Some of your weaponry is damaged'));await E.pause();}};
  /* ---- refits: one each for the original's four first kinds, and a second after it ---- */
  let chosen=0,cost=0;
  K.refitAsk=async()=>{S.clear();S.print(say("Modify which 'Mech?"));if(S.w.cx)S.print('\r');chosen=await which();if(chosen<0){V[18]=0;return;}const r=at(chosen).rec;if(r[R.refit]===3){S.clear();S.print(say('Hey, that thing is already'));V[18]=0;return;}V[18]=1;S.clear();S.at(0,22);S.print('C-bills: ');cash();S.at(0,0);let k=r[R.kind];if(k>3)k=8;else if(r[R.refit]===1)k+=4;V[17]=Math.min(8,k);cost=V[17]<8?P.words('refitPrice',8)[V[17]]:0;};
  K.refit=async()=>{S.print(say('All for the incredibly')+cost+say(" C-bills.  Want to modify"));if(!await E.yesno(1))return;if(G.money<cost){S.print('\r\r'+say('Come back when you can afford it.'));await E.pause();return;}pay(cost);const r=at(chosen).rec,locust=E.rules.mechs.get(E.rules.loan).rec,plate=P.bytes('refitArmour',11),none=(a,n)=>{for(let i=a;i<a+n;i++)r[i]=255;},suit=src=>{for(let i=17;i<28;i++){r[i]=src[i];r[i+FULL]=src[i+FULL];}};
    switch(V[17]){case 0:r[65]=r[51]=17;none(107,2);none(39,2);r[124]=1;break;case 1:r[79]=17;r[108]=255;r[40]=255;suit(locust);r[124]=1;break;case 2:r[67]=r[66]=r[52]=r[51]=16;none(107,5);none(39,5);r[124]=1;break;
      case 3:r[74]=r[65]=17;r[42]=r[41];r[110]=r[109];r[109]=r[108]=r[41]=r[40]=255;for(let i=0;i<11;i++)r[17+i]=r[86+i]=plate[i];r[124]=1;break;case 4:r[49]=7;r[117]=0;r[73]=r[59]=16;none(110,2);none(42,2);r[124]|=2;break;
      case 5:r[50]=0;r[83]=r[51]=r[85]=17;none(109,3);none(41,3);r[124]|=2;break;case 6:r[50]=0;suit(locust);r[84]=r[83]=17;none(112,2);none(44,2);r[124]|=2;break;case 7:for(let i=79;i<85;i++)r[i]=16;r[85]=17;none(107,10);none(39,10);r[124]|=2;break;}
    S.print(say("Your 'Mech is done."));await E.pause();};
  /* ---- the sheet ---- */
  const BARS=[[28,192,87],[29,192,55],[30,136,151],[31,176,31],[32,160,71],[33,272,87],[34,288,55],[35,304,151],[0,248,135],[0,208,143],[0,224,135]];
  const BARAT=P.words('bars',33),LOC=['LA','LT','RA','RT','LL','RL','CT','H'],locOf=i=>LOC[i<58?0:i<65?1:i<72?2:i<79?3:i<81?4:i<83?5:i<85?6:7];
  K.detail=async(m,own)=>{const r=m.rec,keep=S.px.slice(),look=S.look;S.look='BTSTATS';S.px.set(E.sheet());const put=(s,x,y,c)=>S.line(s,x,y,c==null?15:c,0);['Type :','Tons :','Pilot:','Rider:','','Armament   Loc'].forEach((s,i)=>put(s,0,i));put(label(m).slice(0,9),6,0,3);put(String(r[R.tons]),6,1,3);const who=k=>r[k]<8&&G.men[r[k]]?names(G.men[r[k]].name):'None';put(own?who(R.pilot):'Unknown',6,2,3);put(own?who(R.rider):'Unknown',6,3,3);
    const lamps=(x,y,n,lit)=>{let c=10;for(let i=0;i<n;i++){if(i===5){x-=5;y++;}if(i>=lit)c=2;S.rect(x*8+2,y*8+3,x*8+4,y*8+5,c);x++;}};lamps(37,0,3,3-r[R.engine]);lamps(37,1,2,2-r[R.gyro]);lamps(37,2,2,2-r[R.sensors]);let sinks=r[R.sinks];for(let i=51;i<86;i++)if(r[i]===RU.SINK)sinks++;lamps(34,6,10,sinks);
    weapons(r).forEach((w,i)=>{if(i>12)return;put(armName(w.w),0,6+i,w.broken?12:3);put(locOf(w.slot),11,6+i,w.broken?12:3);});put('Actuators',0,19);['Left Leg','Right Leg','Left Arm','Right Arm'].forEach((s,i)=>{put(s,0,20+i);const a=r[i&1?R.right:R.left],f=r[i&1?R.maxRight:R.maxLeft],k=i<2?15:240,v=a&k,full=i<2?15:f&k;put(v===full?' OK':v?'Hit':'Gone',10,20+i,v||v===full?15:12);});
    const bar=(x,foot,red,green)=>{let y=foot;if(green){y=green>1?foot-green+1:foot;S.rect(x,y,x+5,foot,2);foot=y-1;}if(red){y=red>1?foot-red+1:y;S.rect(x,Math.min(y,foot),x+5,Math.max(foot,y),10);}};
    for(let i=0;i<11;i++)bar(BARAT[11+i],BARAT[22+i],r[17+i],BARAT[i]?r[BARAT[i]]:0);const h=Math.max(0,Math.min(30,m.heat||0));bar(256,183,30-h,h);await E.pause();S.px.set(keep);S.look=look;};
  /* ---- after a fight ---- */
  const key=async()=>{S.print('\r'+say('Press a key.').trim());await E.pause();},best=()=>{let v=0,i=0;G.men.forEach((m,k)=>{if(m&&m.skill[5]>v){v=m.skill[5];i=k;}});return [i,v];};
  K.scavenge=async W=>{const [who,skill]=best(),dead=[4,5,6,7].filter(k=>W.units[k+8].dead&&W.wrecks[k]).map(k=>W.wrecks[k].rec),mine=G.mechs.filter(Boolean).map(m=>m.rec);S.print('\r'+names(G.men[who].name)+say(' uses his tech training'));if(skill>1)S.print(say([' and heat sinks',', heat sinks and weapons',', heat sinks, weapons and structure'][Math.min(3,skill)-2+(skill>3?1:0)]));S.print(say(" from the enemy 'Mechs."));await key();
    const share=(a,b)=>{let pool=0;for(const r of dead)for(let i=a;i<=b;i++)pool+=r[i];for(let i=b;i>=a;i--)for(const r of mine){const n=Math.min(pool,Math.max(0,r[i+FULL]-r[i]));pool-=n;r[i]+=n;}};share(17,27);if(skill>3)share(28,35);
    /* (the original counts the sinks it finds but never stops when they run out: kept) */
    if(skill>1)for(const r of mine)for(let i=51;i<86;i++)if(r[i]===(RU.SINK|128))r[i]=RU.SINK;
    if(skill>2){const have=Array(40).fill(0);for(const r of dead)for(let i=51;i<86;i++)if(r[i]>15&&r[i]<33)have[r[i]]++;for(const r of mine)for(let i=51;i<86;i++){const v=r[i]&127;if(r[i]>127&&v>15&&v<33&&have[v]){have[v]--;r[i]=v;}}}
    if(dead.length&&skill){let n=0;for(const _ of dead)n+=(dice()&127)+90;n*=skill;S.print(say('You are able to scrounge'));money10(n);S.print(say(" C-bills worth of scrap")+(dead.length>1?'s':'')+'.');await key();G.money+=n;E.money();}};
  K.salvage=async W=>{const [tech,skill]=best(),unit=k=>k<4?k:k+8,left=()=>[0,1,2,3,4,5,6,7].filter(k=>W.units[unit(k)].dead&&W.wrecks[k]);
    for(let i=0;i<8;i++){const m=G.men[i];if(!m||!m.skill[4]||m.in<8)continue;const free=G.mechs.findIndex(q=>!q);if(free<0)return;S.clear();S.print(names(m.name)+say(" is a qualified pilot without"));let none=false;
      if(await E.yesno(1)){S.clear();S.print(names(G.men[tech].name)+say(' is inspecting the wrecks'));E.show();await E.event(60);let got=false;while(!got){let u=(dice()&1)*12;u+=dice()&3;while(!(W.units[u].dead&&W.wrecks[u<4?u:u-8]))u=(u+1)%16;const k=u<4?u:u-8,c=W.wrecks[k],r=c.rec;W.units[u].dead=false;W.wrecks[k]=null;
          if((r[R.engine]===3||r[R.gyro]===2||!r[31])&&skill<4){S.print('\r'+say('No chance to salvage').replace(/X$/,'')+label(c)+'.');if(!left().length){none=true;break;}continue;}
          S.print(names(G.men[tech].name)+say(' is salvaging a ').replace(/X$/,'')+label(c)+'.');got=true;r[R.pilot]=i;r[R.rider]=NOBODY;r[R.gyro]=r[R.engine]=1;if(!r[32])r[32]=1;if(!r[31])r[31]=1;c.heat=c.burn=c.hot=0;c.way=-1;c.pace=0;c.step=0;G.mechs[free]=c;m.in=free;}
        await key();}
      if(none||!left().length){S.clear();S.print(say('There are no more salvageable'));await key();return;}}};
  K.loot=async W=>{const fell=[];for(let u=16;u<24;u++)if(W.units[u].dead)fell.push(W.spoils?W.spoils[u-16]:0);const ours=[4,5,6,7,8,9,10,11].some(u=>W.units[u].dead);if(!fell.length&&!ours)return;E.win(1);S.frame(0);S.print(say('You dig through the'));let n=0;for(const _ of fell)n+=(dice()&15)+3;n=Math.max(2,n);money10(n);S.print(say(' C-bills in cash'));G.money+=n;const armed=fell.some(Boolean);if(armed)S.print(say(', and confiscate their'));S.print('.');E.money();await E.pause();
    for(const w of fell){if(!w)continue;if(G.men.some((m,i)=>i&&m))await E.give('weapon',w);else{S.clear();S.print(say('Do you want to drop your ')+E.gun(G.men[0].weapon)+say(' in exchange for a ')+E.gun(w)+'?');if(await E.yesno(0))G.men[0].weapon=w;}}};
  return K;}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTWork=api;
})(typeof self!=='undefined'?self:this);
