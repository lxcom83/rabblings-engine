/* Star Trail's own screens for the Classic play screen: walking a square at a time, the brown scroll boxes, the places
   (temple, tavern, inn, shop, healer, smith, houses) with their picture in the view and their own icons, conversations,
   buying and selling, camping, splitting the party and the hero sheet. Drawn with roa2screen.js on the 320 x 200 screen.
   Layouts, colours and icon lists were measured from the original in DOSBox and read from STAR.EXE (roa2/FORMATS.md,
   "The play screen"). It uses the game page's own state (roa2lab.html: evState, getParty, placeLinks, player ...), so it
   is loaded after that page's script. Amounts the program's rules are not known for are marked OUR READING. */
(function(){
'use strict';
const WHITE=[255,255,255],DIMTEXT=[255,203,162],RED=[255,0,0],YELLOW=[255,255,0],PALE=[174,219,219],OFFTEXT=[162,89,48];
const D4=[[0,-1],[1,0],[0,1],[-1,0]];            // north, east, south, west
const CL={m:null,place:null,scene:null,title:null,mouse:[160,100],queue:[],anim:null};
const on=()=>document.body.classList.contains('pscreen')&&!!PS;
const T=()=>ROA2TOWNS,font=()=>PS.gfx.font;
const txt=(f,n)=>evText(f+'.LTX#'+n)||'';
// the game's texts: @ a new row, ^ a space that does not break, ~ a tab, carriage returns where the source wrapped,
// and two marks that switch colour (left out here)
const fix=t=>String(t==null?'':t).replace(/\r?\n(?=\S)/g,'@').replace(/\r/g,' ').replace(/\^-\^?/g,'-').replace(/\^/g,'\u00a0').replace(/~/g,' ').replace(/[\u00f1\u00f0\u00f2]/g,'');
const fillIn=(t,...v)=>{let i=0;return fix(t).replace(/%-?l?[ds]/g,()=>String(v[i++]??''));};
const d6=()=>1+Math.floor(Math.random()*6);
const dirNow=()=>((Math.round(-player.yaw/(Math.PI/2))%4)+4)%4;
const redraw=()=>{psLast=0;};

// ---------- pictures ----------
const sets=new Map();
function pics(file){if(sets.has(file))return sets.get(file);let out=[];try{const b=star.get(file);let v=null;try{v=ROA2BATTLE.readNVF(b);}catch(e){v=ROA2ART.readNVF24(b);}
    out=v.pictures.map(p=>p&&p.pixels?PS.gfx.pic(p,v.palette,false):null);}catch(e){}sets.set(file,out);return out;}
let talkBack=null;function talkMask(){if(!talkBack){try{const a=ROA2BATTLE.readAIF(star.get('TALKMASK.AIF'));talkBack=PS.gfx.pic(a,a.palette,false);}catch(e){}}return talkBack;}
let sheetBack=null;function sheetMask(){if(!sheetBack){try{const a=ROA2BATTLE.readAIF(star.get('CMASK1.AIF'));sheetBack=PS.gfx.pic(a,a.palette,false);}catch(e){}}return sheetBack;}
let itemDat=null;function itemPic(id){if(!itemDat)itemDat=star.get('ITEMS.DAT');const k=itemDat[id*14]|itemDat[id*14+1]<<8;return pics('ITEMS.NVF')[k]||null;}
// the place's animated picture, drawn into its own small canvas; the page puts it in the view
// god: the emblem over a temple's altar (TSYMBOLS.NVF, one for each god), at the round window of the picture
function setScene(name,god){if(CL.anim2){CL.anim2.stop();CL.anim2=null;}CL.scene=null;if(!name)return;
  try{const c=document.createElement('canvas');const bob=ROA2MEDIA.readBob(star.get(name));if(god)emblem(bob,god);CL.anim2=ROA2SCENE.animate(bob,c);CL.scene=c;}catch(e){console.warn('scene',name,e);}}

const EMBLEM=[83,0];
function emblem(bob,god){try{const v=ROA2BATTLE.readNVF(star.get('TSYMBOLS.NVF')),p=v.pictures[god-1],P=bob.palette;if(!p)return;const px=bob.pixels=bob.pixels.slice(),near=new Map();
    const like=c=>{if(!near.has(c)){let b=0,bd=1e9;for(let i=0;i<256;i++){const d=(P[i*3]-v.palette[c*3])**2+(P[i*3+1]-v.palette[c*3+1])**2+(P[i*3+2]-v.palette[c*3+2])**2;if(d<bd){bd=d;b=i;}}near.set(c,b);}return near.get(c);};
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++)px[(EMBLEM[1]+y)*bob.w+EMBLEM[0]+x]=like(p.pixels[y*p.w+x]);}catch(e){}}

// ---------- the scroll box ----------
// {text, options, number:{max,value}, input, head, name, wide} -> true | option index (-1: cancelled) | the number | the words
const wrapNarrow=(t,w)=>font().wrap(fix(t),w);
function layout(m){const portrait=!!m.head,kind=m.options?'list':m.number?'number':m.input!=null?'input':'say';
  const long=fix(m.text).length;let n=m.wide||(portrait?8:kind==='list'?Math.max(5,Math.min(9,Math.ceil((Math.max(0,...m.options.map(o=>font().width(fix(o))))+44)/32))):long>330?9:long>120?8:long>74?6:5);
  let rows=[];const make=()=>{const W=32*n-34;rows=[];
    if(portrait){const all=[];let rest=fix(m.text).split('@').flatMap(p=>p.split(/ +/).filter(Boolean).concat('@'));rest.pop();
      const beside=Math.max(1,Math.ceil((m.name?66-13:66)/8));let row='';
      const width=()=>all.length<beside?W-68:W;
      for(const w of rest){if(w==='@'){all.push(row);row='';continue;}const next=row?row+' '+w:w;if(row&&font().width(next)>width()){all.push(row);row=w;}else row=next;}
      if(row)all.push(row);rows=all.map((r,i)=>({t:r,in:i<beside}));}
    else rows=(m.raw?fix(m.text).replace(/ /g,'\u00a0').split('@'):wrapNarrow(m.text,W)).map(t=>({t}));};   // raw: the rows as they are written, blank ones and double spaces too
  make();const maxRows=()=>Math.floor((196-28-(m.options?Math.min(14,m.options.length)*8:0)-(m.number?40:0)-(kind==='input'?16:0)-(m.name?16:0))/8);
  while(rows.length>maxRows()&&n<10){n++;make();}
  m.first=m.first||0;const show=Math.min(rows.length,maxRows());m.more=rows.length>m.first+show;m.show=show;
  let opts=m.options||[],vis=opts.length;const room=Math.floor((196-28)/8)-show;if(vis>room&&m.options){vis=Math.max(3,room);}
  m.vis=vis;m.top=m.top||0;
  let h=28+8*(show+(m.options?vis:0))+(m.number?40:0)+(kind==='input'?16:0)+(m.name?16:0);if(portrait)h=Math.max(h,100);
  const [mx,my]=m.at||(m.at=CL.mouse.slice());let x=m.edge>0?m.edge-32*n:m.edge<0?0:Math.min(319,mx+16)-32*n;if(x<0)x=Math.max(0,Math.min(320-32*n,Math.round((320-32*n)/2)));
  let y=Math.round(my-h/2);y=Math.max(0,Math.min(200-h,y));
  Object.assign(m,{n,w:32*n,h,x,y,rows:rows.slice(m.first,m.first+show),kind});}
function drawBox(g,m){layout(m);const {x,y,w,h}=m;g.box(x,y,m.n,h);let ty=y+(m.head?14:15);
  if(m.head){const p=m.head;g.fill(x+15,y+15,p.w+2,p.h+2,DIMTEXT);g.put(p,x+16,y+16);if(m.name){g.text(fix(m.name),x+84,y+14,RED);ty=y+29;}}
  m.rows.forEach((r,i)=>{const tw=font().width(r.t),tx=m.head?(r.in?x+84:x+14):m.kind==='list'||m.left?x+15:x+Math.round((w-tw)/2);g.text(r.t,tx,ty+8*i-(m.head?1:0),WHITE);});
  let oy=ty+8*m.rows.length;m.oy=oy;
  if(m.options)for(let i=0;i<m.vis;i++){const k=m.top+i;if(k>=m.options.length)break;const sel=k===m.sel;g.put(g.pop[sel?12:13],x+15,oy+8*i+1);const col=m.off&&m.off[k]?OFFTEXT:sel?WHITE:DIMTEXT;g.text(fix(m.options[k]),x+28,oy+8*i,col,w-44);if(m.costs&&m.costs[k])g.text(m.costs[k],x+w-36,oy+8*i,col);}
  if(m.options&&m.options.length>m.vis){if(m.top>0)g.put(g.pop[15],x+w-28,oy);if(m.top+m.vis<m.options.length)g.put(g.pop[16],x+w-28,oy+8*m.vis-8);}
  if(m.number){const N=m.number,k=String(N.max).length;const total=14*k+16+34;const sx=x+Math.max(12,Math.round((w-total)/2)-4);m.dx=sx;m.dy=oy+15;m.okx=sx+14*k+16;const s=String(N.value).padStart(k,'0');
    for(let i=0;i<k;i++){const X=sx+14*i;g.put(g.pop[14],X,m.dy);g.put(g.pop[15],X,m.dy-8);g.put(g.pop[16],X,m.dy+17);g.text(s[i],X+4,m.dy+4,i===N.cur?RED:WHITE);}
    g.put(g.pop[19],m.okx,m.dy);}
  if(m.kind==='input'){g.fill(x+14,oy+2,w-32,11,[40,12,0]);g.text(m.input+(Math.floor(performance.now()/400)%2?'_':''),x+17,oy+4,YELLOW,w-40);}
  if(m.more)g.put(g.pop[16],x+Math.round(w/2)-6,y+h-14);}
const ask=o=>new Promise(res=>{const m=CL.m={type:'box',sel:0,...o,res};if(m.number)m.number={max:Math.max(0,m.number.max),value:Math.max(0,Math.min(m.number.max,m.number.value||0)),cur:0,fresh:true};
  if(m.input!=null)startInput(m);redraw();});
CL.say=(text,o)=>text?ask({text,...o}):Promise.resolve(true);
CL.list=(text,options,o)=>ask({text,options,...o});
const yesNo=async(t,o)=>await CL.list(t,[txt('GLOBLTXT',446)||'Yes',txt('GLOBLTXT',447)||'No'],o)===0;
CL.number=(text,max,value)=>ask({text,number:{max,value}});
CL.input=text=>ask({text,input:''});
const pickHero=async(t,list=getParty().filter(h=>h.life>0))=>{if(!list.length)return null;const i=await CL.list(t,list.map(h=>h.name));return i<0?null:list[i];};
function done(v){const m=CL.m;if(!m)return;if(m.off&&m.off[v])return;CL.m=null;if(inp)inp.remove(),inp=null;redraw();m.res(v);}
// typed words come through a real text field (so phones show their keyboard), mirrored in the box
let inp=null;function startInput(m){inp=document.createElement('input');inp.style.cssText='position:fixed;left:0;bottom:0;opacity:0;width:1px;height:1px';inp.maxLength=24;document.body.appendChild(inp);inp.focus();
  inp.oninput=()=>{m.input=inp.value;redraw();};inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')done(inp.value);else if(e.key==='Escape')done('');};}

// ---------- the icons of a place ----------
CL.icon=list=>new Promise(res=>{CL.m={type:'icons',list,res};redraw();});
// ---------- the conversation screen (TALKMASK.AIF) ----------
function drawTalk(g,m){const bg=talkMask();if(bg)g.put(bg,0,0);else g.clear([80,60,48]);const c=m.conv,hd=c.talk.picture!=null?pics('HEADS.NVF')[c.talk.picture-1]:null;
  if(hd){g.fill(9,9,34,34,WHITE);g.put(hd,10,10);}g.text(fix(c.talk.name),45,8,RED,120);
  let y=46;for(const l of m.lines){const rows=font().wrap(fix(l.text),200);for(const r of rows){if(y>190)break;g.text(r,9,y,l.who==='party'?YELLOW:WHITE);y+=8;}y+=4;}
  m.items.forEach((t,i)=>{if(i<m.top||i>=m.top+24)return;g.text(t,224,3+8*(i-m.top),i===m.sel?WHITE:PALE,94);});}
CL.talk=async conv=>{const K=ROA2TALK,m={type:'talk',conv,sel:0,top:0};
  const last=n=>conv.lines.slice(n).filter(l=>l.who!=='note');m.lines=last(0);
  for(;;){const keys=conv.over?[]:conv.available();m.keys=keys;m.items=conv.over?['End of Dialog']:keys.map(k=>K.label(conv,k)).concat('End of Dialog');m.sel=Math.min(m.sel,m.items.length-1);
    const i=await new Promise(res=>{m.res=res;CL.m=m;redraw();});
    if(conv.over)return conv;const n=conv.lines.length;
    if(i<0||i>=keys.length)K.leave(conv);else K.ask(conv,keys[i]);
    const l=last(n);if(l.length)m.lines=l;}};
// an event's own trader or a shop: the wares in three columns of five
function drawWares(g,m){waresIn(g,m);g.reframe();}
function waresIn(g,m){g.fill(15,2,208,135,[0,0,0]);const P=getParty(),B=m.buy,sum=m.sum();
  if(B){g.put(g.icons[22],47,5);g.text(coins(sum),74,5,WHITE);const right=(t,y,c)=>g.text(t,202-font().width(t),y,c);right(coins(T().purse(P)),5,YELLOW);
    const wt=m.basket.reduce((a,o)=>a+(rules.items[o.item-1]||{}).weight*o.n,0),n=m.basket.reduce((a,o)=>a+o.n,0);g.text('Weight:',74,13,WHITE);right(wt+'oz / '+room(P)+'oz',13,WHITE);g.text('Items:',74,21,WHITE);right(n+' / '+slots(P),21,WHITE);}
  else{g.put(g.icons[24],107,5);const t=coins(T().purse(P));g.text(t,103-font().width(t),13,WHITE);const s=coins(sum);g.text(s,202-font().width(s),13,YELLOW);}
  g.fill(87,34,1,97,WHITE);g.fill(152,34,1,97,WHITE);
  const page=m.offers.slice(m.page*15,m.page*15+15);page.forEach((o,i)=>{const x=29+65*Math.floor(i/5),y=35+20*(i%5),k=m.page*15+i;if(k===m.sel){g.fill(x-1,y-1,18,18,WHITE);g.fill(x,y,16,16,[0,0,0]);}
    const p=itemPic(o.item);if(p)g.put(p,x,y);const pr=o.price>=100&&o.price%100===0?'D '+o.price/100:o.price>=10?'S '+Math.round(o.price/10):'B '+o.price;
    g.text(pr,x+20,B?y:y+4,WHITE);if(B)g.text('oz '+((rules.items[o.item-1]||{}).weight||0),x+20,y+9,WHITE);const n=(m.basket.find(b=>b===o||b.item===o.item&&b.slot===o.slot)||{}).n;if(n){const t=B?String(n):'*';g.text(t,x+13,y+9,YELLOW);}});}
const coins=b=>Math.floor(b/100)+'D '+Math.floor(b%100/10)+'S '+b%10+'B';
const slots=P=>P.reduce((a,h)=>{let n=0;for(let s=15;s<=30;s++)if(!h.items.some(x=>x.slot===s))n++;return a+n;},0);
const load=h=>h.items.reduce((a,x)=>a+((rules.items[x.item-1]||{}).weight||0),0);
const room=P=>Math.max(0,P.reduce((a,h)=>a+(h.attributes.strength.now||10)*100-load(h),0));
async function wares(m){for(;;){const id=await new Promise(res=>{m.type='wares';m.res=res;CL.m=m;redraw();});
    if(id==='next')m.page=Math.min(Math.max(0,Math.ceil(m.offers.length/15)-1),m.page+1),m.sel=m.page*15;else if(id==='prev')m.page=Math.max(0,m.page-1),m.sel=m.page*15;
    else return id;}}
// haggling: the hero's Haggle test, each point left takes 2 percent off, five at least, at most 25 (OUR READING)
async function haggle(sum,selling,ask){const h=await pickHero(ask||txt('SHOP',20));if(!h)return null;const k=(rules.skills||[]).findIndex(s=>/haggle/i.test(s.name||s)),t=k>=0&&skillTests&&skillTests[k];let off=0;
  if(t&&t.test)try{const r=ROA2CAMP.skillTest(h,{...t,id:k},0,Math.random);if(r.ok)off=Math.min(25,5+2*r.left);}catch(e){}
  const pay=Math.max(1,Math.round(sum*(selling?100+off:100-off)/100));return {h,off,pay};}
CL.buy=async shop=>{const offers=T().stock(shop,rules.items).sort((a,b)=>a.price-b.price),m={buy:true,offers,basket:[],page:0,sel:0,icons:ROA2SCREEN.PLACE_ICONS.buy};
  m.sum=()=>m.basket.reduce((a,o)=>a+o.price*o.n,0);
  for(;;){const id=await wares(m);if(id==='leave')return;if(id!=='done')continue;
    if(!m.basket.length){await CL.say(txt('SHOP',21));continue;}const P=getParty(),sum=m.sum(),r=await haggle(sum,false);if(!r)continue;
    if(T().purse(P)<r.pay){await CL.say(txt('SHOP',15));continue;}T().pay(P,r.pay);
    for(const o of m.basket)for(let k=0;k<o.n;k++){const h=P.find(h=>ROA2CHARS.freePackSlot(h)>=0);if(h)h.items.push({slot:ROA2CHARS.freePackSlot(h),item:o.item,extra:0});}
    await CL.say(r.off?fillIn(txt('SHOP',18),r.h.name,r.off,coins(r.pay)):fillIn(txt('SHOP',17),r.h.name,coins(r.pay)));m.basket=[];}};
CL.sell=async change=>{let hero=await pickHero(txt('SHOP',23));if(!hero)return;const m={offers:[],basket:[],page:0,sel:0,icons:ROA2SCREEN.PLACE_ICONS.sell};m.sum=()=>m.basket.reduce((a,o)=>a+o.price,0);
  const fillOffers=()=>{m.basket=[];m.page=0;m.sel=0;m.hero=hero;m.offers=hero.items.filter(x=>x.slot>=15).map(x=>({item:x.item,slot:x.slot,name:(rules.items[x.item-1]||{}).name,price:T().sellPrice((rules.items[x.item-1]||{}).price||0,change)}));};
  fillOffers();for(;;){const id=await wares(m);if(id==='leave')return;
    if(id==='hero'){const P=getParty();hero=P[(P.indexOf(hero)+1)%P.length];fillOffers();continue;}if(id!=='done')continue;
    if(!m.basket.length){await CL.say(txt('SHOP',21));continue;}const r=await haggle(m.sum(),true);if(!r)continue;
    for(const o of m.basket){const k=hero.items.findIndex(x=>x.slot===o.slot);if(k>=0)hero.items.splice(k,1);}hero.money+=r.pay;
    await CL.say(r.off?fillIn(txt('SHOP',27),r.h.name,r.off,coins(r.pay)):fillIn(txt('SHOP',26),r.h.name,coins(r.pay)));fillOffers();}};
// ---------- the hero sheet (CMASK1.AIF, its values page) ----------
function drawSheet(g,m){const bg=sheetMask();if(bg)g.put(bg,0,0);else g.clear([48,20,8]);const h=getParty()[m.i]||getParty()[0],W=WHITE,hd=psHead(h);if(hd)g.put(hd,12,16);
  g.text(h.name,88,6,YELLOW);g.text(((ROA2CHARS.describeHero(h,rules)||{}).class)||className(h),88,15,W);
  for(let s=15;s<=30;s++){const it=h.items.find(x=>x.slot===s);if(it){const k=s-15,p=itemPic(it.item);if(p)g.put(p,11+19*(k%2),51+18*Math.floor(k/2));}}
  const row=(a,b,x,y,x2)=>{g.text(a,x,y,W);g.text(String(b),x2,y,W);};
  // hunger and thirst (CMASK.LTX 39, 40): full bars for a sated hero, eaten away from the left (s148:2ee)
  const bar=(v,y,c)=>{const d=Math.floor((v||0)/2);g.fill(130,y,50,6,[40,12,0]);g.fill(130+d,y,50-d,6,c);};
  g.text(txt('CMASK',39)||'Hunger',89,65,W);bar(h.hunger,66,[170,28,0]);g.text(txt('CMASK',40)||'Thirst',89,72,W);bar(h.thirst,73,[0,28,130]);
  row('EP:',h.experience,88,85,134);row('Level:',h.level,88,92,134);g.text('Money:',88,106,W);g.text(coins(h.money),88,114,W);row('Height:',h.height+' cm',88,127,134);row('Weight:',h.weight+' oz',88,134,134);
  const A=Object.keys(h.attributes),s=['CR','WD','CH','DX','AG','IN','ST'],b=['SN','AC','CL','AV','NE','CU','VT'],v=k=>{const a=h.attributes[A[k]];return a&&typeof a==='object'?a.now+'/'+a.normal:a;};
  g.text('Deity',214,44,W);g.text(rules.gods[(h.god||1)-1]||'',269,44,W);for(let k=0;k<7;k++){row(s[k],v(k),214,58+8*k,234);row(b[k],v(k+7),269,58+8*k,289);}
  row('LP',h.life+'/'+h.lifeMax,214,121,234);row('AP',(h.astral||0)+'/'+(h.astralMax||0),214,129,234);
  let f=null;try{f=ROA2FIGHT.heroFighter(JSON.parse(JSON.stringify(h)),fightCtx());}catch(e){}
  if(f){row('AT',f.attack,214,145,234);row('PA',f.parry,269,145,289);row('MR',h.magic_resistance,214,153,234);row('AC',f.armour,269,153,289);}
  row('Endurance',h.lifeMax+(h.attributes.strength.now||0),214,169,269);row('Load',load(h)+' oz',214,177,269);row('MP',ROA2BATTLE.heroPoints(h,fightRules(),{items:rules.items}),214,185,269);
  if(h.life<=0)g.text(fix(txt('CMASK',32)),160,15,RED);else{const ill=[ROA2POISON.asleep(h)&&33,ROA2POISON.poisoned(h)&&35,ROA2CHARS.illnessesOf(h).length&&36].filter(Boolean);if(ill.length)g.text(ill.map(n=>fix(txt('CMASK',n))).join(', '),160,15,RED);}
  if(m.slot!=null&&h.items.some(x=>x.slot===m.slot)){const s=m.slot-15,x=10+19*(s%2),y=50+18*Math.floor(s/2);g.fill(x,y,18,1,YELLOW);g.fill(x,y+17,18,1,YELLOW);g.fill(x,y,1,18,YELLOW);g.fill(x+17,y,1,18,YELLOW);}
  if(m.note)g.text(m.note,88,186,YELLOW,120);}
const className=h=>{const c=(rules.classes||[])[h.class-1]||{};return h.female?(c.female||c.name||''):(c.name||'');};
CL.sheet=async i=>{const m={type:'sheet',i};for(;;){const r=await new Promise(res=>{m.res=res;CL.m=m;redraw();});if(r==='panel'){$('sheet').hidden=false;const h=getParty()[m.i],k=heroes.findIndex(x=>x.name===h.name);showHero(k>=0?k:0);return;}return;}};

// ---------- drawing ----------
CL.draw=g=>{const m=CL.m;if(!m)return;if(m.under)m.under(g);if(m.type==='box')drawBox(g,m);else if(m.type==='talk')drawTalk(g,m);else if(m.type==='wares')drawWares(g,m);else if(m.type==='sheet')drawSheet(g,m);};
CL.icons=()=>{const m=CL.m;if(m&&(m.type==='wares'||m.type==='icons'))return m.type==='wares'?m.icons:m.list;if(CL.lastIcons)return CL.lastIcons;
  const away=(evState.away||[]).length,here=away&&evState.away.some(together);
  return [{icon:12,id:'split'},{icon:here?15:45,id:'join'},{icon:away?29:68,id:'next'},{icon:39,id:'automap'},{icon:11,id:'magic'},{icon:65,id:'camp'},{icon:40,id:'disk'},null,null];};
// the places' own names (GLOBLTXT.LTX 456-464 for the dungeons)
const NAMES={FINSTER:'Finsterkoppen',TIEFHUS:'Tiefhusen',FINAL1:456,FINAL2:457,FINAL3:458,NATURE:459,PHEXTEMP:460,BLUT1:461,BLUT2:462,BLUT3:463};
CL.levelName=()=>{if(window.ROA2ROAD&&ROA2ROAD.state())return ROA2ROAD.placeName();const k=mapKey(level),v=/^BINGE/.test(k)?464:NAMES[k];return typeof v==='number'?txt('GLOBLTXT',v):v||k.charAt(0)+k.slice(1).toLowerCase();};
CL.text=()=>{const m=CL.m;if(m&&m.type==='wares'){const o=m.offers[m.sel];return o?o.name:'';}return CL.title;};
CL.busy=()=>!!(CL.m||CL.place);
CL.party=()=>[...getParty().map(h=>[h,false]),...(evState.away||[]).flatMap(a=>a.party.map(h=>[h,true]))];

// ---------- pointer and keys ----------
const wareAt=(m,x,y)=>{for(let i=0;i<15;i++){const wx=29+65*Math.floor(i/5),wy=35+20*(i%5);if(x>=wx-2&&x<wx+58&&y>=wy-1&&y<wy+19){const k=m.page*15+i;return k<m.offers.length?k:-1;}}return -1;};
function toggle(m,k,less){const o=m.offers[k];if(!o)return;m.sel=k;const b=m.basket.indexOf(o);
  if(m.buy){if(less){if(b>=0&&--o.n<=0)m.basket.splice(b,1);}else{const P=getParty(),n=m.basket.reduce((a,x)=>a+x.n,0),w=m.basket.reduce((a,x)=>a+(rules.items[x.item-1]||{}).weight*x.n,0);
      if(n>=slots(P)||w+((rules.items[o.item-1]||{}).weight||0)>room(P)){psSay(fix(txt('SHOP',16)));return;}if(b<0){o.n=0;m.basket.push(o);}o.n++;}}
  else if(b>=0){m.basket.splice(b,1);o.n=0;}else{o.n=1;m.basket.push(o);}}
CL.move=(x,y)=>{CL.mouse=[Math.round(x),Math.round(y)];const m=CL.m;if(!m)return;let k=null;
  if(m.type==='box'&&m.options&&m.oy!=null&&x>=m.x&&x<m.x+m.w){k=m.top+Math.floor((y-m.oy)/8);if(k>=m.top&&k<Math.min(m.options.length,m.top+m.vis)&&k!==m.sel){m.sel=k;redraw();}}
  if(m.type==='talk'&&x>=221){k=m.top+Math.floor((y-3)/8);if(k>=0&&k<m.items.length&&k!==m.sel){m.sel=k;redraw();}}
  if(m.type==='wares'){k=wareAt(m,x,y);if(k>=0&&k!==m.sel){m.sel=k;redraw();}}};
CL.click=(x,y,right)=>{const m=CL.m;CL.move(x,y);redraw();if(!m)return false;
  if(right&&m.type!=='wares'){escape();return true;}
  if(m.type==='box'){
    if(m.options){if(x<m.x||x>=m.x+m.w||y<m.y||y>=m.y+m.h)return true;if(m.options.length>m.vis&&x>m.x+m.w-32){if(y<m.oy+8*m.vis/2)m.top=Math.max(0,m.top-1);else m.top=Math.min(m.options.length-m.vis,m.top+1);return true;}
      const k=m.top+Math.floor((y-m.oy)/8);if(y>=m.oy&&k<Math.min(m.options.length,m.top+m.vis))done(k);return true;}
    if(m.number){const N=m.number,k=String(N.max).length,i=Math.floor((x-m.dx)/14);if(x>=m.okx&&x<m.okx+34&&y>=m.dy-2&&y<m.dy+18){done(N.value);return true;}
      if(i>=0&&i<k&&x>=m.dx){N.cur=i;const step=10**(k-1-i);if(y>=m.dy-10&&y<m.dy)N.value=Math.min(N.max,N.value+step);else if(y>=m.dy+16&&y<m.dy+27)N.value=Math.max(0,N.value-step);}return true;}
    if(m.kind==='input'){if(inp)inp.focus();if(y>m.oy+13)done(m.input);return true;}
    nextPage(m);return true;}
  if(m.type==='talk'){if(m.conv.over)done(0);else if(x>=221&&m.sel>=0&&Math.floor((y-3)/8)+m.top<m.items.length)done(m.sel);return true;}
  if(m.type==='sheet'){if(x<56&&y<48){const n=getParty().length;m.i=(m.i+(x<20?n-1:1))%n;m.note='';m.slot=null;}
    else if(x>=9&&x<48&&y>=50&&y<196){const k=Math.floor((y-51)/18)*2+(x>=29?1:0),h=getParty()[m.i],it=h.items.find(q=>q.slot===15+k);m.note=it?(rules.items[it.item-1]||{}).name+(it.broken?' (broken)':''):'';const again=it&&m.slot===it.slot;m.slot=it?it.slot:null;if(again)sheetMenu(m);}
    else sheetMenu(m);return true;}
  if(m.type==='wait'){done(true);return true;}
  const h=PS.hit(x,y);
  if(m.type==='wares'){const k=wareAt(m,x,y);if(k>=0){toggle(m,k,right);return true;}if(h&&h.icon!=null&&m.icons[h.icon])done(m.icons[h.icon].id);return true;}
  if(m.type==='icons'&&h&&h.logo){CL.logo();return true;}
  if(m.type==='icons'){if(h&&h.icon!=null&&m.list[h.icon])done(m.list[h.icon].id);else if(h&&h.hero!=null&&getParty()[h.hero]){CL.sheetOver(h.hero);}return true;}
  return true;};
function nextPage(m){if(m.more){m.first+=m.show;redraw();}else done(true);}
// the original's words for it (CMASK.LTX 5, 7 to 10). Click a thing twice, or once and then beside it, to use or drop it
async function sheetMenu(m){const under=g=>drawSheet(g,m),res=m.res,h=getParty()[m.i],x=m.slot!=null&&h.items.find(q=>q.slot===m.slot),O=[];
  const back=()=>{m.res=res;CL.m=m;redraw();},then=f=>async()=>{try{await f();}finally{if(x&&!h.items.includes(x)){m.slot=null;m.note='';}back();}};
  if(x){O.push([txt('CMASK',7),then(()=>CL.useItem(h,x))],[txt('CMASK',8),then(()=>CL.dropItem(h,x))]);}
  O.push(['Equipment, skills, spells, levels',()=>{CL.m=m;m.res=res;done('panel');}],['Next hero',()=>{m.i=(m.i+1)%getParty().length;m.note='';m.slot=null;back();}],[txt('CMASK',5)||'Return',()=>{CL.m=m;m.res=res;done(null);}]);
  const i=await CL.list(h.name,O.map(o=>o[0]),{under});if(i<0)back();else await O[i][1]();}
// the sheet over a place's icons: comes back to them afterwards
CL.sheetOver=async i=>{const keep=CL.m;await CL.sheet(i);if(!CL.m&&keep){CL.m=keep;redraw();}};
function escape(){const m=CL.m;if(!m)return;if(m.type==='box')m.options?(m.must?0:done(-1)):m.number?done(0):nextPage(m);else if(m.type==='talk')done(m.conv.over?0:m.items.length-1);else if(m.type==='sheet')done(null);else done('leave');}
CL.key=e=>{const m=CL.m,k=e.key;if(!m)return false;redraw();if(m.kind==='input')return false;
  if(k==='Escape'){escape();return true;}const enter=k==='Enter'||k===' ';
  if(m.type==='box'){if(m.options){const n=m.options.length;if(k==='ArrowUp')m.sel=(m.sel+n-1)%n;else if(k==='ArrowDown')m.sel=(m.sel+1)%n;else if(enter){done(m.sel);return true;}
      if(m.sel<m.top)m.top=m.sel;if(m.sel>=m.top+m.vis)m.top=m.sel-m.vis+1;return true;}
    if(m.number){const N=m.number,L=String(N.max).length,step=10**(L-1-N.cur);if(k==='ArrowUp')N.value=Math.min(N.max,N.value+step);else if(k==='ArrowDown')N.value=Math.max(0,N.value-step);
      else if(k==='ArrowLeft')N.cur=Math.max(0,N.cur-1);else if(k==='ArrowRight')N.cur=Math.min(L-1,N.cur+1);else if(/^\d$/.test(k)){const s=String(N.value).padStart(L,'0').split('');s[N.cur]=k;N.value=Math.min(N.max,+s.join(''));N.cur=Math.min(L-1,N.cur+1);}
      else if(k==='Enter')done(N.value);return true;}
    if(enter)nextPage(m);return true;}
  if(m.type==='talk'){const n=m.items.length;if(k==='ArrowUp')m.sel=(m.sel+n-1)%n;else if(k==='ArrowDown')m.sel=(m.sel+1)%n;else if(enter)done(m.sel);return true;}
  if(m.type==='wares'){const n=m.offers.length;if(!n)return true;const go={ArrowUp:-1,ArrowDown:1,ArrowLeft:-5,ArrowRight:5}[k];if(go){m.sel=Math.max(0,Math.min(n-1,m.sel+go));m.page=Math.floor(m.sel/15);}else if(k===' ')done('done');else if(k==='PageDown')done('next');else if(k==='PageUp')done('prev');else if(k==='Enter'||k==='+')toggle(m,m.sel);else if(k==='-'||k==='Backspace')toggle(m,m.sel,true);return true;}
  if(m.type==='sheet'){if(k==='ArrowRight'||k==='ArrowLeft'){const n=getParty().length;m.i=(m.i+(k==='ArrowRight'?1:n-1))%n;m.note='';m.slot=null;}else if(enter)sheetMenu(m);return true;}
  if(m.type==='wait'){done(true);return true;}
  if(m.type==='icons'){if(/^[1-9]$/.test(k)&&m.list[+k-1])done(m.list[+k-1].id);return true;}
  return true;};

// ---------- walking a square at a time ----------
const centre=(c,r)=>{const C=built.cell*S;return [c*C,r*C];};
const turnOf=(c,r)=>((built.kinds[built.map.cells[r*built.w+c]&255]||{}).turn||0)&3;
const modelAt=(c,r)=>{const k=built.kinds[built.map.cells[r*built.w+c]&255],m=k&&level.models.find(x=>x.id===k.model);return m?m.name.replace(/\.3D$/i,''):'';};
// a building's door is on its north side turned by its square's quarter turns (checked against the original in Kvirasim)
const doorFaces=(c,r,d)=>turnOf(c,r)===(d+2)%4;
const HOUSE=/^(STONEH\d|DWARF\d|NOBLE\d|MILL)$/i;
CL.moving=()=>!!CL.anim;
function begin(to,yaw){CL.anim={x0:player.x,z0:player.z,y0:player.yaw,x1:to?to[0]:player.x,z1:to?to[1]:player.z,y1:yaw==null?player.yaw:yaw,t:0,len:to?.2:.22};}
// the party, those away in another party, and those left behind
function everybody(){const out=new Set(getParty());(function walk(v,d){if(!v||typeof v!=='object'||d>4)return;if(v.attributes&&v.items){out.add(v);return;}for(const k of Object.keys(v))walk(v[k],d+1);})([evState.away,evState.benched],0);return [...out];}
function tick(minutes){if(evState.clock==null)evState.clock=485;evState.clock+=minutes;ROA2MAGIC.wearOff(everybody(),evState.clock);ROA2USE.wearOff(everybody(),evState.clock);}
CL.step=dt=>{player.pitch=0;if(psBusy()){keys.clear();CL.queue.length=0;return;}
  if(CL.anim){const a=CL.anim;a.t=Math.min(1,a.t+dt/a.len);player.x=a.x0+(a.x1-a.x0)*a.t;player.z=a.z0+(a.z1-a.z0)*a.t;player.yaw=a.y0+(a.y1-a.y0)*a.t;if(a.t>=1){CL.anim=null;player.yaw=-dirNow()*Math.PI/2;tick(a.x0===a.x1&&a.z0===a.z1?0:2);}return;}
  if(CL.busy()){CL.queue.length=0;return;}
  let act=CL.queue.shift();
  if(!act){if(keys.has('KeyW')||keys.has('ArrowUp'))act='f';else if(keys.has('KeyS')||keys.has('ArrowDown'))act='b';else if(keys.has('ArrowLeft'))act='l';else if(keys.has('ArrowRight'))act='r';else if(keys.has('KeyA'))act='sl';else if(keys.has('KeyD'))act='sr';}
  if(!act)return;const d=dirNow(),[c,r]=squareAt(player.x,player.z);
  if(act==='l'){begin(null,-d*Math.PI/2+Math.PI/2);return;}if(act==='r'){begin(null,-d*Math.PI/2-Math.PI/2);return;}
  const go=(d+{f:0,b:2,sl:3,sr:1}[act])%4,nc=c+D4[go][0],nr=r+D4[go][1],[x,z]=centre(nc,nr);
  if(nc<0||nr<0||nc>=built.w||nr>=built.h)return;
  if(solidAt(x,z)){if(act==='f')bump(nc,nr,d);return;}
  begin([x,z]);};
// walking into a building's door goes in; nothing happens at its other sides
function bump(c,r,d){keys.clear();const l=placeLinks.find(l=>l.x===c&&l.y===r),fe=evFind('face',[[c,r]]);
  if(!built.sky){if(!l&&!fe)return;}
  if(l&&(l.by==='program'||doorFaces(c,r,d))){use();return;}
  if(fe&&built.sky&&(doorFaces(c,r,d)||!HOUSE.test(modelAt(c,r)))){use();return;}
  if(!l&&HOUSE.test(modelAt(c,r))&&doorFaces(c,r,d))CL.house(c,r);}
// out of a building again: the party stands before the door with its back to it
function faceAway(){player.yaw=-((dirNow()+2)%4)*Math.PI/2;CL.anim=null;}
// somebody opens the door and sends the party away (GETOFF.LTX; who says what is OUR CHOICE by the house's square)
CL.house=async(c,r)=>{const k=(c*7+r*13)%64;await visit('GETOFF_'+(1+k%4)+'.BOB',fix(txt('GETOFF',(k*5)%16)),async()=>{await new Promise(res=>{CL.m={type:'box',text:'',res,quiet:true};const m=CL.m;m.type='wait';});});faceAway();tick(5);};
async function visit(scene,title,fn,god){CL.place={};running=false;keys.clear();setScene(scene,god);CL.title=title;redraw();try{await fn();}finally{setScene(null);CL.title=null;CL.place=null;CL.lastIcons=null;running=true;redraw();}}

// ---------- the places ----------
const hour=()=>((evState.clock==null?485:evState.clock)%1440)/60;
// opening hours as the signs say (SHOP.LTX 0, SMITH.LTX 0, TAVERN.LTX 11)
const closed=k=>{const h=hour();return k==='shop'?(h<8||h>=19?txt('SHOP',0):''):k==='smith'?(h<6||h>=20?txt('SMITH',0):''):k==='tavern'?(h>=3&&h<11?txt('TAVERN',11):''):'';};
CL.openPlace=(l,opt)=>{const k=l.place.kind,shut=!(opt&&opt.always)&&closed(k);if(shut){CL.place={};running=false;CL.say(shut).then(()=>{CL.place=null;running=true;});return true;}
  run(l,k,opt);return true;};
async function run(l,k,opt){openLink=l;const inner=(/<([^>]+)>/.exec(l.name)||[])[1]||l.name,nice=CL.levelName();
  const d=l.detail||{},name=ROA2SCENE.placeScene(k,{number:l.place.number,god:k==='temple'?templeGod(l):0,sells:d.sells,flag:d.flags?d.flags[0]:d.flag})||'GETOFF_1.BOB';
  const st={l,d,town:nice,name:inner,room:false};let after=null;SND.place(k);
  try{await visit(name,k==='temple'?fillIn(txt('TEMPLE',0),rules.gods[templeGod(l)-1]||'',nice):inner,async()=>{
    if(!ROA2SCREEN.PLACE_ICONS[k]){const t=talksAt(l);if(t.length)await talkTo(l,t);return;}
    for(;;){CL.lastIcons=ROA2SCREEN.PLACE_ICONS[k==='inn'&&st.room?'innRoom':k];const id=await CL.icon(CL.lastIcons);if(id==='leave'||id==null){if(k==='tavern')await CL.say(st.quiet?'':'When you leave the tavern, the tavernkeeper bids you a safe journey home.');
          if(k==='temple'&&!getParty().length){await CL.say(txt('TEMPLE',11));continue;}break;}
      const f=(DO[k]||{})[id]||COMMON[id];if(f){const r=await f(st);tick(5);if(typeof r==='function'){after=r;break;}if(r==='out')break;}}},k==='temple'?templeGod(l):0);}
  catch(e){console.error('place',e);CL.m=null;}
  openLink=null;conv=null;SND.back();if(!opt||!opt.stay)faceAway();const f=placeThen;placeThen=null;if(after)after();else if(opt&&opt.then)opt.then();else if(f)f();}
async function talkTo(l,list){let x=list[0];const sc=evScript(),reg=l.place.kind==='tavern'&&sc&&sc.tavern;
  if(list.length>1||reg&&list.length){const i=await CL.list('',list.map(t=>t.talk.name).concat(reg?['The regulars']:[]));if(i<0)return;if(i===list.length)return ()=>runEvent({at:[],do:sc.tavern},'Tavern');x=list[i];}
  else if(reg)return ()=>runEvent({at:[],do:sc.tavern},'Tavern');
  if(!x||!talkData){await CL.say('Nobody here wants to talk.');return;}
  await CL.talk(ROA2TALK.startTalk(x.talk,talkData.std,talkData.topics,{state:talkData.state,hidden:talkData.hidden,town:String(level.map).replace(/\.MAD$/i,'').toUpperCase(),...talkBridge(x.file),extra:topics()}));}
// what anyone can be asked about: the seven everyday topics, and the Salamander Stone once the party has heard of it
const topics=()=>['ELVES','DWARVES','ORCS','WEATHER','LODGE','FOOD','TRAVEL'].concat(evState.flags.includes('kvirasim elsurion')?talkData.topics.filter(t=>/^Salamander ?Stones?$/i.test(t.label)).map(t=>t.key):[]);
const healWords=['Treat Wounds','Treat Disease','Treat Poison'];
// Treat Poison as the program does it (overlay 104): first find out which poison it is, then draw it, once in four hours. A
// failure with the wounds afterwards costs three points.
async function treatPoison(h,who,k,t){const S=(n,...a)=>CL.say(fillIn(txt('SPELLS',n),...a)),now=()=>evState.clock==null?485:evState.clock,his=who===h?(h.female?'her':'his'):who.name+"'s",p=ROA2POISON.poisoned(who);
  const test=mod=>{try{return ROA2CAMP.skillTest(h,{...t,id:k},mod,Math.random).ok;}catch(e){return Math.random()<.5;}};
  if(!p){await S(127,who.name);return;}if((who.treated_until||0)>now()){await S(129,who.name);return;}who.treated_until=now()+240;const st=who.poisons[p];
  if(!st.known&&!test(0)){tick(20);await S(128,h.name,his);return;}st.known=1;tick(20);
  if(!test(ROA2POISON.POISONS[p].level-5)){await S(133,h.name,his);return;}
  ROA2POISON.cure(who);await S(134,h.name,his);const lost=who.lifeMax-who.life;if(lost<=0||who.life<=0||!await yesNo(fillIn(txt('SPELLS',135),h.name,who.name)))return;
  const n=await CL.number(txt('SPELLS',132),lost,Math.min(5,lost));if(!(n>0))return;
  if(test(n-5)){who.life=Math.min(who.lifeMax,who.life+n);await S(131,h.name,who.name,n,n===1?'':'s');}else{const d=Math.max(0,Math.min(3,who.life-1));who.life-=d;await S(130,who.name,d,d===1?'':'s');}}
// "Use Item" (roa2use.js), and dropping one for good
CL.useItem=async(h,x)=>{return ROA2USE.use(h,x,{say:t=>CL.say(t),line:(n,...a)=>fillIn(txt('USE',n),...a),other:n=>txt('GLOBLTXT',n),items:rules.items,clock:()=>evState.clock==null?485:evState.clock,rng:Math.random,ask:(t,L)=>CL.list(t,L),him:h=>h.female?'she':'he',freeSlot:ROA2CHARS.freePackSlot});};
CL.dropItem=async(h,x)=>{const it=rules.items[x.item-1]||{};if((it.type&64)&&it.type<256){await CL.say(fillIn(txt('SPELLS',261),'the '+it.name));return;}if(await yesNo('Drop '+((x.count||1)>1?'all '+x.count+' '+(it.plural||it.name):'the '+it.name)+'?'))h.items.splice(h.items.indexOf(x),1);};
const COMMON={
  talk:st=>talkTo(st.l,talksAt(st.l)),
  disk:()=>CL.menu(),
  // Use a talent: treating wounds and disease with the game's own three-dice test; what a success brings is OUR READING
  talent:async()=>{const h=await pickHero(txt('CAMP',9));if(!h)return;const S2=rules.skills||[],ks=healWords.map(w=>S2.findIndex(s=>String(s.name||s).toLowerCase()===w.toLowerCase())).filter(k=>k>=0);
    const i=await CL.list(h.name,ks.map(k=>S2[k].name||S2[k]));if(i<0)return;const who=await pickHero(ks.length>2&&i===2?txt('SPELLS',126):txt('HEALER',6));if(!who)return;const k=ks[i],t=skillTests&&skillTests[k];if(i===2){await treatPoison(h,who,k,t);return;}tick(60);
    let r={ok:Math.random()<.5,left:2};if(t&&t.test)try{r=ROA2CAMP.skillTest(h,{...t,id:k},0,Math.random);}catch(e){}
    if(i===0){if(who.life>=who.lifeMax){await CL.say(fillIn(txt('HEALER',7),who.name));return;}if(r.ok){const n=Math.min(who.lifeMax-who.life,1+Math.max(1,r.left));who.life+=n;await CL.say(who.name+' regains '+n+' life points.');}else await CL.say('The treatment does not help '+who.name+'.');}
    else{const ill=ROA2CHARS.illnessesOf(who);if(!ill.length){await CL.say(fillIn(txt('HEALER',8),who.name));return;}if(r.ok){ROA2CHARS.cure(who,ill[0]);await CL.say(fillIn(txt('HEALER',13),who.name));}else await CL.say('The treatment does not help '+who.name+'.');}},
  // magic outside a fight: any spell the hero knows that the game lets them cast here (roa2magic.js)
  magic:async()=>{const P=getParty().filter(h=>h.life>0),h=await pickHero(txt('CAMP',32),P);if(!h)return;if(!h.astralMax){await CL.say(txt('INN',27));return;}
    const known=spellBook?ROA2MAGIC.known(h,spellBook.spells,ROA2SPELLS.DEFAULT_SPELL_RULES.worst_value):[];if(!known.length){await CL.say(fillIn(txt('SPELLS',183),h.name));return;}
    const i=await CL.list(h.name,known.map(s=>s.name));if(i<0)return;
    await ROA2MAGIC.cast(h,known[i],P,{say:t=>CL.say(t),number:(t,m,v)=>CL.number(t,m,v),pick:k=>pickHero(k==='heal'?txt('HEALER',6):txt('SPELLS',126),P),line:(n,...a)=>fillIn(txt('SPELLS',n),...a),clock:()=>evState.clock==null?485:evState.clock,test:(x,s)=>evCast(x,s.name,true),
      choose:async(t,L,name)=>{const i=await CL.list(t,L.map(name));return i<0?null:L[i];},other:n=>txt('GLOBLTXT',n),items:rules.items,rnd:n=>1+Math.floor(Math.random()*n),state:evState,party:P.length,dungeon:built.sky?0:dungeonNo(),teleport:()=>CL.teleport(),uncover:n=>ROA2STORY.look(n)});tick(5);}};
const meal=async(st,f)=>{const P=getParty(),n=T().priced(T().PLACE_RULES.meal_price,st.d.price_change)*P.length;
  if(!await yesNo(fillIn(f,Math.max(1,Math.ceil(n/10)),st.name)))return;const paid=T().pay(P,n);await CL.say(paid?txt('INN',21):'The party cannot pay for that.');if(paid){ROA2NEEDS.meal(P);tick(45);}};
// the dungeon's number in the program's own order: the levels without a sky, from 1
const dungeonNo=()=>levels.filter(l=>!l.sky).indexOf(level)+1||17;
const DO={
  temple:{
    add:async()=>{if(CL.party().length>=6){await CL.say(txt('TEMPLE',15));return;}const L=waiting();if(!L.length){await CL.say(txt('TEMPLE',28));return;}
      const i=await CL.list('Add which character?',L.map(h=>h.name));if(i<0)return;const h=JSON.parse(JSON.stringify(L[i]));if(!h.items||!h.items.length)ROA2CHARS.giveKit(h,rules);getParty().push(h);if(!heroes.some(x=>x.name===h.name))heroes.push(h);await CL.say(fillIn(txt('TEMPLE',30),h.name,className(h)));evState.benched=(evState.benched||[]).filter(x=>x.name!==h.name);},
    remove:async()=>{const h=await pickHero(txt('TEMPLE',17),getParty());if(!h)return;const P=getParty();P.splice(P.indexOf(h),1);(evState.benched=evState.benched||[]).push(h);},
    create:async()=>{await CL.makeHeroes();},
    erase:async()=>{const L=(evState.benched||[]);if(!L.length){await CL.say(txt('TEMPLE',16));return;}const h=await pickHero(txt('TEMPLE',4),L);if(h&&await yesNo(fillIn(txt('TEMPLE',19),h.name)))evState.benched=L.filter(x=>x!==h);},
    give:async st=>{const g=templeGod(st.l),P=getParty(),have=T().purse(P);const n=await CL.number(fillIn(txt('TEMPLE',13),rules.gods[g-1]||'',coins(have)),Math.min(9999,Math.floor(have/10)),0);if(!n)return;
      T().pay(P,n*10);setFavour(g,godFavour(g)+Math.max(1,Math.floor(n/10)));await CL.say(fillIn(txt('TEMPLE',14),'The'));},
    pray:async st=>{const g=templeGod(st.l),P=getParty(),h=P[0];if(!g||!h)return;const fav=godFavour(g),r=T().pray(g,fav,Math.random);setFavour(g,Math.max(0,fav-r.cost));
      let m=fix(txt('MIRACLE',r.text)).replace(/%s/g,h.name).replace(/%d/g,'');if(r.heard)m=miracle(r.text,P,h)||m;await CL.say(m||txt('MIRACLE',0));tick(30);}},
  shop:{buy:st=>CL.buy(st.d),sell:st=>CL.sell(st.d.price_change2)},
  tavern:{eat:st=>order(st),bar:async st=>{await CL.say(txt('TAVERN',15));await order(st);},seat:async()=>{const i=await CL.list(txt('TAVERN',6),[8,9,10].map(n=>txt('TAVERN',n)));if(i>=0)await CL.say(txt('TAVERN',[15,16,17][i]));}},
  inn:{eat:st=>meal(st,txt('INN',19)),
    rent:async st=>{if(st.room&&!await yesNo(txt('INN',9)))return;const P=getParty(),n=T().priced(T().PLACE_RULES.night_price,st.d.price_change),pr=[n,n*2,n*4];   // dormitory, single room, suite: 1, 2 and 4 times (OUR READING)
      const i=await CL.list(txt('INN',10),[11,12,13].map((k,j)=>fillIn(txt('INN',k),pr[j])));if(i<0)return;if(!T().pay(P,pr[i]*P.length)){await CL.say('The party cannot pay for that.');return;}st.room=i+1;},
    sleep:async st=>{if(!await yesNo(txt('INN',28)))return;await CL.say(txt('INN',24));rest(8+Math.random()*2|0,st.room);const sc=evScript();st.room=false;if(sc&&sc.night&&!(window.ROA2ROAD&&ROA2ROAD.on()))return ()=>runEvent({at:[],do:sc.night},'Night');}},
  healer:{wounds:async st=>{const h=await pickHero(txt('HEALER',6));if(!h)return;if(h.life>=h.lifeMax){await CL.say(fillIn(txt('HEALER',7),h.name));return;}const P=getParty(),n=T().priced(T().PLACE_RULES.heal_price,st.d.price_change)*(h.lifeMax-h.life);
      if(!await yesNo(fillIn(txt('HEALER',10),h.name+"'s",Math.ceil(n/10))))return;const r=T().heal(P,h,st.d);await CL.say(r==null?'The party cannot pay for that.':fillIn(txt('HEALER',30),h.name+"'s"));tick(60);},
    illness:async st=>{const h=await pickHero(txt('HEALER',6));if(!h)return;const ill=ROA2CHARS.illnessesOf(h);if(!ill.length){await CL.say(fillIn(txt('HEALER',8),h.name));return;}const fee=T().priced(T().PLACE_RULES.heal_price,st.d.price_change)*20;
      if(!await yesNo(fillIn(txt('HEALER',11),h.name,rules.illnesses[ill[0]-1],Math.ceil(fee/10))))return;if(!T().pay(getParty(),fee)){await CL.say('The party cannot pay for that.');return;}ROA2CHARS.cure(h,ill[0]);await CL.say(fillIn(txt('HEALER',13),h.name));tick(60);},
    // the healer's price and luck are the program's (overlay 245): 20 Silver Crowns a level of the poison, half of it for a failure
    poison:async st=>{const h=await pickHero(txt('HEALER',6));if(!h)return;const p=ROA2POISON.poisoned(h);if(!p){await CL.say(fillIn(txt('HEALER',9),h.name));return;}const V=ROA2POISON.POISONS[p],fee=T().priced(V.level*200,st.d.price_change);
      if(!await yesNo(fillIn(txt('HEALER',12),Math.ceil(fee/10),h.name+"'s")))return;const P=getParty();if(T().purse(P)<fee){await CL.say('The party cannot pay for that.');return;}
      const ok=Math.ceil(Math.random()*100)<=120-5*(st.d.quality||0)+V.healer;if(ok)ROA2POISON.cure(h);T().pay(P,ok?fee:Math.floor(fee/2));await CL.say(ok?fillIn(txt('HEALER',28),h.name):txt('HEALER',14));tick(60);}},
  // the lines are the game's; what it costs (half the thing's price) and the six hours it takes are OUR READING of them
  smith:{repair:async st=>{const P=getParty(),L=evState.mending=Array.isArray(evState.mending)?evState.mending:[],clock=evState.clock==null?485:evState.clock,at=mapKey(level)+':'+st.l.x+','+st.l.y,name=x=>(rules.items.find(i=>i.id===x.item)||{}).name||'';
    const done=L.filter(m=>m.at===at&&m.ready<=clock);if(done.length){for(const m of done){const own=P.find(h=>h.name===m.who),room=[own,...P].filter(Boolean).find(h=>h===own&&!h.items.some(x=>x.slot===m.thing.slot)||ROA2CHARS.freePackSlot(h)>=0);
        if(!room){await CL.say('Nobody has room for the '+name(m.thing)+'. The smith keeps it for now.');continue;}
        if(room!==own||room.items.some(x=>x.slot===m.thing.slot))m.thing.slot=ROA2CHARS.freePackSlot(room);L.splice(L.indexOf(m),1);room.items.push(m.thing);await CL.say(fillIn(txt('SMITH',6),st.name||txt('SMITH',40),'the '+name(m.thing)));}return;}
    const broken=P.flatMap(h=>(h.items||[]).filter(x=>x.broken).map(x=>({h,x})));if(!broken.length){await CL.say(txt('SMITH',L.some(m=>m.at===at)?5:8).replace('%s',st.name||txt('SMITH',38)));return;}
    const i=broken.length>1?await CL.list(txt('SMITH',7),broken.map(b=>b.h.name+': '+name(b.x))):0;if(i<0)return;const {h,x}=broken[i],it=rules.items.find(k=>k.id===x.item)||{},cost=Math.max(1,T().priced((it.price||0)*T().PLACE_RULES.mend_share,st.d.price_change)),smith=st.name||txt('SMITH',40);
    const r=await haggle(cost,false,fillIn(txt('SMITH',9),coins(cost),'the '+name(x),smith,smith));if(!r)return;await CL.say(r.off?fillIn(txt('SMITH',19),r.h.name,r.off,coins(r.pay)):fillIn(txt('SMITH',20),r.h.name));
    if(!T().pay(P,r.pay)){await CL.say(fillIn(txt('SMITH',18),smith));return;}h.items.splice(h.items.indexOf(x),1);const mended={...x};delete mended.broken;delete mended.wear;L.push({at,who:h.name,thing:mended,ready:clock+360});await CL.say(fillIn(txt('SMITH',11),smith));}}};
async function order(st){const P=getParty(),each=T().priced(T().PLACE_RULES.meal_price,st.d.price_change);const i=await CL.list(fillIn(txt('TAVERN',46),st.name),[txt('TAVERN',48),txt('TAVERN',49),txt('TAVERN',50)]);if(i<0)return;
  const cost=[Math.max(1,Math.round(each/4)),each*P.length,each*5][i];if(!await yesNo('That will be '+coins(cost)+'.')){await CL.say(txt('TAVERN',25));return;}if(!T().pay(P,cost)){await CL.say('The party cannot pay for that.');return;}
  if(i===1)ROA2NEEDS.meal(P);else if(i===0)for(const h of P)h.thirst=Math.max(0,(h.thirst||0)-40);tick(30);await CL.say(i===0?fillIn(txt('TAVERN',51),'the tavernkeeper'):i===1?txt('TAVERN',38):fillIn(txt('TAVERN',28),'The tavernkeeper'));}
// everyone the temple can hand over: heroes let go earlier, the ready-made ones and the player's own from the roster
function waiting(){const inP=new Set(CL.party().map(([h])=>h.name)),out=[...(evState.benched||[])];
  for(const h of CL.ready||[])out.push(h);try{for(const x of (JSON.parse(localStorage.getItem(RabRoster.KEY)||'{}').heroes||[]))if(x.hero&&x.hero.attributes&&(!x.game||/roa2|star/i.test(x.game)))out.push(x.hero);}catch(e){}
  const seen=new Set();return out.filter(h=>h&&!inP.has(h.name)&&!seen.has(h.name)&&seen.add(h.name));}
// a night's rest: a d6 of life and astral points for six hours or more, half for less; guards rest badly; a better room
// gives one more (OUR READING, on the camp rules' amounts)
// a sleeping potion or tarnele: a better night (ours: that many life points more)
function rest(hours,extra,guards){passNeeds(false);tick(hours*60);passNeeds(true);for(const h of getParty()){if(h.life<=0)continue;if(ROA2CHARS.illnessesOf(h).length){h.life=Math.max(1,h.life-1);continue;}
    const f=(hours>=6?1:.5)*(guards&&guards.has(h.name)?.5:1),n=()=>Math.floor((d6()+(extra?extra-1:0))*f);h.life=Math.min(h.lifeMax,h.life+n()+(h.sound_sleep||0));delete h.sound_sleep;if(h.astralMax)h.astral=Math.min(h.astralMax,h.astral+n());}}
// ---------- camp ----------
// the pictures: CAMP2 is the one beside the road in the original, and 1 has a night sky too, 3 and 4 have none. OUR READING: 1 in a
// town and 3 below ground
CL.camp=async()=>{const guards=new Set();SND.song&&SND.place('camp');await visit('CAMP'+(built.sky?1:3)+'.BOB',txt('CAMP',0),async()=>{CL.lastIcons=ROA2SCREEN.PLACE_ICONS.camp;for(;;){const id=await CL.icon(CL.lastIcons);
    if(id==='leave')return;
    if(id==='guard'){guards.clear();for(let i=1;i<=3;i++){const h=await pickHero(fillIn(txt('CAMP',11),i),getParty().filter(h=>h.life>0&&!guards.has(h.name)));if(!h)break;guards.add(h.name);}continue;}
    if(id==='sleep'){if(!await yesNo(txt('CAMP',27)))continue;let n=await CL.number(fillIn(txt('CAMP',31),3,11),11,8);if(!n)continue;n=Math.max(3,n);const ate=ROA2NEEDS.camp(getParty(),rules.items);if(ate.length)await CL.say(ate.map(o=>o.who.name+(o.kind==='eat'?' eats: ':' drinks: ')+o.name+'.').join('@'),{wide:7});rest(n,0,guards);return;}
    await COMMON[id]({});}});SND.back();};
// ---------- splitting and joining the party (GLOBLTXT.LTX 26, 27, 419, 424) ----------
const spot=()=>{const [c,r]=squareAt(player.x,player.z);return {map:mapKey(level),c,r,d:dirNow()};};
const together=a=>{const s=spot();return a.map===s.map&&a.c===s.c&&a.r===s.r;};
CL.split=async()=>{const P=getParty(),out=[];if(P.length<2)return;for(;;){const L=P.filter(h=>!out.includes(h));const awake=L.filter(h=>h.life>0);if(L.length<2)break;const i=await CL.list(txt('GLOBLTXT',26),L.map(h=>h.name));if(i<0)break;if(awake.length===1&&awake[0]===L[i]){await CL.say('Someone has to stay on their feet here.');continue;}out.push(L[i]);}
  if(!out.length)return;townParty=P.filter(h=>!out.includes(h));(evState.away=evState.away||[]).push({...spot(),party:out});};
CL.join=async()=>{const A=evState.away||[],here=A.filter(together);if(!here.length){await CL.say(txt('GLOBLTXT',27),{wide:6});return;}for(const a of here)townParty.push(...a.party);evState.away=A.filter(a=>!here.includes(a));};
CL.next=async()=>{const A=evState.away||[];if(!A.length){psSay('The party is all together.');return;}const names=p=>p.map(h=>h.name).join(', ')+'.',i=await CL.list(txt('GLOBLTXT',424),[...A.map(a=>a.party),getParty()].map((p,k)=>fillIn(txt('GLOBLTXT',419),k+1)+' '+names(p)));
  if(i<0||i>=A.length)return;const a=A[i],me={...spot(),party:getParty()};A.splice(i,1);A.push(me);townParty=a.party;if(a.map!==mapKey(level)){const k=levels.findIndex(l=>mapKey(l)===a.map);if(k>=0)load(k);}
  const [x,z]=centre(a.c,a.r);player.x=x;player.z=z;player.yaw=-a.d*Math.PI/2;lastSquare=[a.c,a.r].join(',');CL.anim=null;};
// ---------- the disk icon ----------
CL.menu=async()=>{const O=[['Save game',()=>{const g=saveGame();return CL.say(g?'The game has been saved.':fix(txt('DISKMENU',20)));}],['Load game',()=>{const g=loadGame();return g?new Promise(()=>{}):CL.say('There is no saved game.');}],
    ['Heroes: gear, skills, levels',()=>{$('partybtn').click();}],['Use an item',()=>openUse()],
    ['Options',()=>showSettings()],['Keys',()=>CL.say(KEYS,{wide:8})],[fix(txt('DISKMENU',10))||'Back',()=>{}]];
  if(CL.place)O.splice(2,2);const keep=CL.place;if(!keep)CL.place={},running=false;const i=await CL.list(txt('DISKMENU',4),O.map(o=>o[0]));if(!keep){CL.place=null;running=true;}if(i>=0)await O[i][1]();};
// ---------- the menu behind the logo (or F9): Game Options, Diary and Credits in the original, and the Rabblings options ----------
CL.logo=async()=>{const over=CL.m&&CL.m.type==='icons'?CL.m:null;if(CL.m&&!over)return;CL.m=null;try{await logoMenu();}finally{if(over&&!CL.m&&CL.place){CL.m=over;redraw();}}};
const logoMenu=async()=>{const keep=CL.place;if(!keep)CL.place={},running=false;const O=[['Rabblings menu',()=>showSettings()],[fix(txt('GLOBLTXT',436))||'Disk Options',()=>CL.menu()],['Keys',()=>CL.say(KEYS,{wide:8})]];
  const i=await CL.list(txt('GLOBLTXT',404)||'Game Options',O.map(o=>o[0]));if(!keep){CL.place=null;running=true;}if(i>=0)await O[i][1]();};
// a right click in the view: the same choices as the icons, by name (GLOBLTXT.LTX 427-436)
CL.options=async()=>{const S2=built.sky?427:434,O=[['split',428],['next',429],['join',430],['automap',431],['magic',432],['camp',433],['disk',436]];CL.place={};running=false;
  const i=await CL.list(txt('GLOBLTXT',S2),O.map(o=>txt('GLOBLTXT',o[1])));CL.place=null;running=true;if(i>=0)await CL.act(O[i][0]);};
const KEYS='Arrows or W and S walk, left and right turn, A and D step sideways. Walk into a door to go in, or out through a town gate to travel. Space or E opens doors and looks. A click in the view walks or turns, a right click lists what the icons do, the number keys pick icons. In a town, a click on a street on the map takes the party there. On the hero page, click a thing twice to use or drop it. Esc goes back, M opens the game disk, and F9 or a click on the logo opens the options.';
CL.act=async id=>{const f={split:CL.split,join:CL.join,next:CL.next,magic:COMMON.magic,camp:CL.camp,disk:CL.menu}[id];if(!f){psAct(id);return;}
  if(id==='camp'||id==='disk'){await f();return;}CL.place={};running=false;try{await f();}finally{CL.place=null;running=true;redraw();}};

// everything open is dropped at once: a saved game was loaded, or the screen was changed. Whoever waited on a box or an
// icon simply never hears back, so nothing of the old place runs on.
CL.cancel=()=>{if(inp)inp.remove(),inp=null;CL.m=null;setScene(null);CL.place=null;CL.title=null;CL.lastIcons=null;CL.anim=null;CL.queue.length=0;openLink=null;conv=null;placeThen=null;running=true;redraw();};
// the Rabblings view has no icons for a split party: the groups come together
CL.leaveClassic=()=>{if(battle||window.ROA2ROAD&&ROA2ROAD.on())return;   // a fight on the road hides the travel screen for a while
  if((CL.m||CL.place)&&!evRun)CL.cancel();if((evState.away||[]).length){for(const a of evState.away)getParty().push(...a.party);evState.away=[];}};
CL.use=async u=>{CL.place={};running=false;const i=await CL.list('Use an item',u.map(x=>x.name));CL.place=null;running=true;if(i>=0)runSteps(u[i].steps,'Use '+u[i].name,()=>{running=true;});};

// ---------- a story event's steps in scroll boxes ----------
// the two men of the opening have their portraits in DIALOG.NVF (pictures 2 and 3)
CL.event=async(y,log)=>{const notes=log.map(String).filter(t=>t&&!/minutes pass\.?$/.test(t)&&!/^Diary:/.test(t));if(notes.length)await CL.say(notes.join('@'),{wide:7});
  const face=y.face!=null?pics('DIALOG.NVF')[y.face]:null,o=face?{head:face,name:y.who}:{};
  if(y.kind==='say'){await CL.say(y.text,o);return;}
  if(y.kind==='ask')return CL.list(y.text,y.options,{...o,must:true,wide:face?8:Math.max(6,Math.min(9,Math.ceil(font().width(fix(y.options.reduce((a,b)=>a.length>b.length?a:b,'')))/32)+2))});
  if(y.kind==='pick')return CL.list('Who?',y.heroes,{must:true});
  if(y.kind==='number')return CL.number(y.text,y.max,y.default);
  if(y.kind==='text')return CL.input(y.text);
  if(y.kind==='item'){const i=await CL.list(y.text,y.items.map(x=>x.name).concat('Nothing'));return i>=y.items.length?-1:i;}};
CL.trader=async shop=>{const icons=[{icon:22,id:'buy'},{icon:24,id:'sell'},{icon:8,id:'leave'}];for(;;){CL.lastIcons=icons;const id=await CL.icon(icons);if(id==='buy')await CL.buy(shop);else if(id==='sell')await CL.sell(shop.price_change2);else break;}CL.lastIcons=null;};
// the travel screen (roa2journey.js) uses the same boxes, places and small helpers
CL.kit={txt,fix,fillIn,yesNo,pickHero,visit,pics,common:COMMON,done,redraw};
CL.on=on;CL.faceAway=faceAway;CL.setTitle=t=>{CL.title=t;};
CL.tick=tick;
window.CL=CL;
})();
