// ---------- buying, selling and repairs on the game's own screen, and the menus of the right button ----------
// Places, colours and order of the boxes as measured in the original. FORMATS.md, "The goods".
'use strict';
const TR={on:null,parts:null,things:null,at:0,page:0};
const GOODS_X=[30,95,160],GOODS_Y=[35,55,75,95,115],YELLOW=201;
function readyTrade(){if(TR.tried)return !!TR.parts;TR.tried=true;try{const green=SC.findBox(G.exe);if(!green||!SF||!T.skills)return false;TR.things=R.openNVF(G.arc.get('GGSTS.NVF'));TR.parts=R.unpack(G.arc.get('POPUP.DAT'));}catch(e){console.warn('trade',e);}return !!TR.parts;}
// The screen's palette gets the colours of the box and of the things
function tradeColours(){const p=SF.palette,c=thingColours(G.exe);SC.boxColours(p,SC.findBox(G.exe));p.set([243,243,243],765);p.set([195,195,0],3*YELLOW);if(c)R.setColours(p,64,c);SF.trade=true;}
const FD=boxDeck({low:true,screen:()=>SF,parts:()=>TR.parts,draw:()=>paintFrame(),says:t=>{$('fsays').textContent=t;},field:$('ftype'),focus:()=>$('frame').focus({preventScroll:true})});
const onFrame=()=>!!SF&&framed()&&!!S&&!BF&&!document.body.classList.contains('front')&&readyTrade();
const tradeOn=()=>!!TR.on&&onFrame();
const coinsLine=n=>Math.floor(n/100)+'D^'+Math.floor(n/10)%10+'S^'+n%10+'B';
const members=()=>S.heroes.filter(h=>P.alive(h)&&(h.group||0)===(S.group||0));
const fdTell=(t,...fill)=>FD.tell(fillIn(typeof t==='number'?texts[t]:t,fill));
const plural=(item,n=2)=>n===1?items[item].name:items[item].plural;

// ---------- the wares ----------
// A ware: {item, price (bits), unit, count, entry}. The unit decides the letter: bits, silver crowns or ducats
const wareOf=(item,price,more)=>({item,price,unit:price?items[item].unit:1,...more});
function wares(){const t=TR.on;if(t.kind==='buy')return P.stock(here.row,items).map(g=>wareOf(g.item,g.price));
  return t.hero.items.map(e=>{const p=t.kind==='sell'?P.offer(here.row,e,items):P.mend(here.row,e,items);return {...wareOf(e.item,p,{entry:e}),unit:p===1?1:p?items[e.item].unit:1};});}
const countOf=w=>TR.on.kind==='buy'?TR.on.cart.get(w.item)||0:TR.on.cart.get(w.entry)||0;
function openTrade(kind){if(!onFrame())return false;if(!SF.trade)tradeColours();TR.on={kind,cart:new Map(),sum:0,hero:null,list:[],last:100};TR.at=0;TR.page=0;$('frame').focus({preventScroll:true});
  if(kind==='buy')TR.on.list=wares();else void tradeDo(anotherHero);paintFrame();return true;}
function closeTrade(){TR.on=null;FD.close(-1);paintFrame();}
function showWares(h){const t=TR.on;t.hero=h;t.list=wares();TR.at=0;TR.page=0;t.last=100;if(!t.list.length)closeTrade();}
async function anotherHero(){const L=members(),i=await FD.ask(texts[TR.on.kind==='sell'?448:495],L.map(h=>P.shown(h)));if(!TR.on)return;if(i<0||!L[i].items.length)return closeTrade();showWares(L[i]);}
const tradeDo=go=>FD.run(async()=>{await go();paintFrame();drawParty();});
// What the wares and the letters look like: painted over the empty view
function paintTrade(px){const t=TR.on,F=SF,w=(s,x,y,c=255)=>SC.write(F,px,s,x,y,c),right=(s,x,y,c)=>w(s,x-SC.widthOf(F,s),y,c),icon=F.icons.subarray(({buy:22,sell:24,repair:18})[t.kind]*576);
  const pic=(q,W,x,y,H,see)=>{for(let r=0;r<H;r++)for(let c=0;c<W;c++){const v=q[r*W+c];px[(y+r)*320+x+c]=v||(see?0:0xe0);}};pic(icon,24,108,5,24);
  if(t.kind!=='buy'&&!t.hero)return;right(coinsLine(t.kind==='repair'?t.hero.money||0:P.money(S)),104,26);if(t.kind!=='repair')w(coinsLine(t.sum),135,26);
  for(let y=34;y<134;y++)px.fill(0,y*320+29,y*320+215);for(let y=35;y<=131;y++)px[y*320+87]=px[y*320+152]=255;
  for(let i=0;i<15;i++){const v=t.list[TR.page+i];if(!v)break;const x=GOODS_X[i/5|0],y=GOODS_Y[i%5],it=items[v.item],n=countOf(v),q=TR.things.get(it.picture);if(q)pic(q.pixels,16,x,y,16,true);
    if(v.entry&&it.stacks&&v.entry.count>1){const small=(k,at,colour)=>writePage(F,px,k,x+16-SC.widthOf(F,String(k)),at,{colour,under:0});small(v.entry.count,y+9,255);if(n)small(n,y+1,YELLOW);}
    w((v.unit===1?'B':v.unit===10?'S':'D')+' '+v.price/v.unit,x+20,y+5,n&&v.entry?YELLOW:255);
    if(i===TR.at)for(let k=-1;k<17;k++){px[(y-1)*320+x+k]=px[(y+16)*320+x+k]=px[(y+k)*320+x-1]=px[(y+k)*320+x+16]=255;}}}
function tradeLine(){const t=TR.on,v=t.list[TR.page+TR.at];if(!v)return '';const it=items[v.item];if(t.kind!=='buy')return it.name;const n=countOf(v);return n+' '+(n>1?it.plural:it.name)+(it.weapon?', '+texts[48+it.group]:'');}
// Buying: the names of those who can use the thing are yellow. Selling: the one whose things are shown stands in blue
function tradeTint(h){const t=TR.on;if(!t||!h)return null;if(t.kind!=='buy')return t.hero===h?'chosen':null;const v=t.list[TR.page+TR.at];return v&&(h.group||0)===(S.group||0)&&!((HT.unfit||[])[h.class]||[]).includes(v.item)?YELLOW:null;}

// ---------- choosing ----------
const sumUp=()=>{const t=TR.on;t.sum=t.list.reduce((n,v)=>n+countOf(v)*v.price*(t.kind==='sell'?cheap():1),0);t.sum=Math.trunc(t.sum);};
const room=()=>members().reduce((n,h)=>n+Math.max(0,16-h.items.filter(e=>e.slot>=7).length),0);
async function moreOf(v){const t=TR.on,it=items[v.item];let n=1;if(it.stacks){n=await FD.number(fillIn(texts[441],[it.plural]),99);if(n<=0||!TR.on)return;}
  const slots=[...t.cart].reduce((k,[id,c])=>k+(items[id].stacks?Math.floor(c/100)+1:c),0);if(t.sum+n*v.price>P.money(S))return fdTell(401);if(room()<=slots&&!(it.stacks&&t.cart.has(v.item)))return fdTell(438);t.cart.set(v.item,(t.cart.get(v.item)||0)+n);sumUp();}
async function lessOf(v){const t=TR.on,it=items[v.item],have=t.cart.get(v.item)||0;if(!have)return;let n=1;if(it.stacks&&have>1){n=await FD.number(fillIn(texts[818],[it.plural]),99);if(n<=0||!TR.on)return;}if(n>=have)t.cart.delete(v.item);else t.cart.set(v.item,have-n);sumUp();}
async function markSale(v){const t=TR.on,it=items[v.item],e=v.entry;if(!v.price)return fdTell(452);if(it.personal)return fdTell(454,it.name);
  if(it.stacks&&e.count>1){const n=await FD.number(fillIn(texts[447],[it.plural]),99);if(!TR.on)return;if(n<=0)t.cart.delete(e);else t.cart.set(e,Math.min(n,e.count));}else if(t.cart.has(e))t.cart.delete(e);else t.cart.set(e,1);
  t.sum=0;for(const [x,c] of t.cart)t.sum+=P.offer(here.row,x,items)*c*cheap();t.sum=Math.trunc(t.sum);}
const chooseWare=()=>{const t=TR.on,v=t.list[TR.page+TR.at];if(!v)return;return t.kind==='buy'?moreOf(v):t.kind==='sell'?markSale(v):mendIt(v);};
function turnWares(way){const n=TR.page+15*way;if(n<0||n>=TR.on.list.length)return;TR.page=n;TR.at=0;paintFrame();}
// Who haggles: the best at it stands in yellow and is marked
async function haggler(kinds,bits,more){const L=members(),odds=h=>P.chance(h,21,P.haggle(kinds,bits,10)+more,T.skills);let best=0;L.forEach((h,i)=>{if(odds(h)>odds(L[best]))best=i;});const i=await FD.ask(texts[442],L.map(h=>P.shown(h)),{tint:{[best]:YELLOW}});return i<0?null:L[i];}
// The three tries. Answers with the percent agreed on, null if called off, false if the keeper has had enough
async function haggleFor(text,kinds,bits,more,again){const t=TR.on;for(let k=0;k<3;){let n;do{n=await FD.number(text,99);if(n<0||TR.on!==t)return null;}while(n>50);if(n===0)return 0;
    if(n>=t.last)return false;const h=await haggler(kinds,bits,more);if(!h||TR.on!==t)return null;if(P.testSkill(h,21,P.haggle(kinds,bits,n)+more,T.skills)>0)return n;
    if(++k===3)return false;await fdTell(again);t.last=n;}return false;}
function offended(line){const keep=here.kind==='shop'&&!here.stall;return fdTell(line).then(()=>{if(keep)S.banned[keyOf()]=9;closeTrade();acts({Leave:()=>{leave();draw();}});});}
async function strike(){const t=TR.on;if(!t.sum)return;if(t.kind==='buy'){const n=await haggleFor(fillIn(texts[439],[coinsLine(t.sum)]),t.cart.size,t.sum,0,443);if(n===null)return;if(n===false)return offended(445);
    await fdTell(n?444:440);const basket=t.list.filter(v=>t.cart.has(v.item)).map(v=>({item:v.item,price:v.price,count:t.cart.get(v.item)})),r=P.buy(S,basket,n,items);if(r.ok){await fdTell(819,coinsLine(r.paid));if(r.left)await fdTell(566);}else await fdTell(r.why==='money'?401:566);closeTrade();return;}
  const kinds=[...t.cart.values()].reduce((a,b)=>a+b,0),n=await haggleFor(fillIn(texts[449],[coinsLine(t.sum)]),kinds,t.sum,0,450);if(n===null)return;if(n===false)return offended(453);
  const basket=[...t.cart].map(([e,count])=>({hero:S.heroes.find(h=>h.items.includes(e)),entry:e,count,price:P.offer(here.row,e,items)*cheap()})),r=P.sell(S,basket,n,items);t.cart.clear();t.sum=0;
  if(n){await fdTell(451);await fdTell(819,coinsLine(r.paid));}else await fdTell(440);showWares(t.hero);}
async function mendIt(v){if(!v.price)return fdTell(487);const t=TR.on,bits=Math.trunc(v.price*cheap()),n=await haggleFor(fillIn(texts[488],[items[v.item].name,coinsLine(bits)]),1,bits,2,494);if(n===null)return;if(n===false)return offended(493);
  const cost=bits-Math.trunc(bits*n/100);if(cost>P.money(S)){await fdTell(401);return closeTrade();}await fdTell(n?492:489);const late=S.minutes>14*60;P.setMoney(S,P.money(S)-cost);P.take(t.hero,v.entry,1,items);S.repairs[here.index]={item:v.item,ready:late?(S.day+1)*1440:S.day*1440+S.minutes+360};await fdTell(late?490:491);closeTrade();}
// A thing left with the smith; true if there was one
function fetchRepair(){const r=S.repairs[here.index];if(!r)return false;if(!onFrame())return false;if(!SF.trade)tradeColours();void tradeDo(async()=>{if(S.day*1440+S.minutes<r.ready)return fdTell(485);if(!P.fit(S).some(h=>P.give(h,r.item,1,items)))return fdTell(438);delete S.repairs[here.index];await fdTell(486,items[r.item].name);});return true;}

// ---------- icons, menus, hands and keys ----------
function tradeIcons(){const t=TR.on,L=[[()=>void tradeDo(t.kind==='repair'?chooseWare:strike),SC.ICON.haggle,texts[433]],[()=>turnWares(1),SC.ICON.onward,texts[435]],[()=>turnWares(-1),SC.ICON.backward,texts[436]]];if(t.kind!=='buy')L.push([()=>void tradeDo(anotherHero),SC.ICON.hero,texts[446]]);L.push([closeTrade,SC.ICON.leave,texts[437]]);return L;}
// The right button lists what the icons do, under the name the game gives the place
async function frameMenu(){if(!onFrame()||telling()||!$('scene').hidden)return;if(!SF.trade)tradeColours();const L=iconButtons().filter(Boolean);if(!L.length)return;const k=here&&!$('place').hidden?here.kind:G.kind,head=TR.on?'':texts[({shop:430,market:430,smith:496,healer:459,inn:345,temple:225,dungeon:534,town:570})[k]]||'';
  const i=await FD.ask(head,L.map(v=>gameWords(v[2],k)),{wide:!TR.on&&(k==='smith'||k==='healer')?4:3});if(i>=0)return L[i][0];}
const WORDS={'Buy':431,'Sell':432,'Talk':343,'Repair':497,'Split the party':535,'Join the groups':536,'Next group':537,'Options':538,'Map':539,'Magic':213,'Camp':306,'Market':569,'Open the door':540,'Open the chest':541,'Take a hero along':226,'Leave a hero here':227,'Load the saved game':228,'Save the game':229,'Pray':620,'Donate':296,'Treatment':455,'Illness':456,'Poison':457,'Eat':470,'Rooms':344,'Sleep':316,'Look after a hero':212};
const LEAVES={shop:434,market:434,smith:498,healer:458,inn:347,temple:231};
const gameWords=(name,kind)=>texts[name==='Leave'?LEAVES[kind]:WORDS[name]]||name;
const wareAt=(x,y)=>{for(let i=0;i<15;i++)if(TR.on.list[TR.page+i]&&x>=GOODS_X[i/5|0]-1&&x<=GOODS_X[i/5|0]+50&&y>=GOODS_Y[i%5]-1&&y<=GOODS_Y[i%5]+17)return i;return -1;};
// True if a box or the wares took the click
function tradeClick(x,y){if(!onFrame())return false;if(FD.box)return FD.click(x,y);if(FD.busy)return true;if(!TR.on)return false;const i=wareAt(x,y);if(i>=0){TR.at=i;void tradeDo(chooseWare);return true;}
  if(x>=240)return false;const h=y>=157&&paintFrame.people&&paintFrame.people[SC.hit(x,y).hero];if(h&&TR.on.kind!=='buy'&&(h.group||0)===(S.group||0))showWares(h);paintFrame();return true;}
function tradeOver(x,y){if(!onFrame())return;if(FD.box)return FD.over(x,y);if(!TR.on||FD.busy)return;const i=wareAt(x,y);if(i>=0&&i!==TR.at){TR.at=i;paintFrame();}}
$('frame').oncontextmenu=e=>{e.preventDefault();if(FD.box)return FD.close(-1);if(FD.busy)return;const [x,y]=pointOf($('frame'),e);if(TR.on&&TR.on.kind==='buy'){const i=wareAt(x,y);if(i>=0){TR.at=i;return void tradeDo(()=>lessOf(TR.on.list[TR.page+i]));}}openMenu();};
function openMenu(){let then;void FD.run(async()=>{then=await frameMenu();}).then(()=>{if(then)then();});}
function tradeKey(k){if(!onFrame())return false;if(FD.box)return FD.key(k);if(FD.busy)return false;if(k==='PageUp'&&(TR.on||!$('place').hidden||document.activeElement===$('frame'))){openMenu();return true;}
  if(!TR.on)return false;const n=Math.min(15,TR.on.list.length-TR.page);if(!n)return false;const v=TR.on.list[TR.page+TR.at];
  if(k==='ArrowDown')TR.at=(TR.at+1)%n;else if(k==='ArrowUp')TR.at=(TR.at+n-1)%n;else if(k==='ArrowRight')TR.at=TR.at+5<n?TR.at+5:TR.at%5;else if(k==='ArrowLeft')TR.at=TR.at>4?TR.at-5:TR.at+10<n?TR.at+10:TR.at+5<n?TR.at+5:TR.at;
  else if(k==='Enter'||k===' '||k==='+'||k===']')void tradeDo(chooseWare);else if((k==='-'||k==='/')&&TR.on.kind==='buy')void tradeDo(()=>lessOf(v));else if(k==='PageDown')turnWares(TR.page+15<TR.on.list.length?1:-1);else if(k==='Escape')closeTrade();else return false;paintFrame();if(!FD.box&&TR.on)$('fsays').textContent=tradeLine();return true;}
addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||!$('status').hidden)return;const t=e.target;if(t!==$('frame')&&/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(t.tagName))return;if(tradeKey(e.key)){e.preventDefault();e.stopImmediatePropagation();}},true);
Object.assign(window.lab,{TR,FD,openTrade});
