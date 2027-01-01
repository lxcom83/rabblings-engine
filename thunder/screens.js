/* Thunderscape in the Rabblings engine: the Adventure Screen's own screens: the automap and journal (MAPBACK, MAPBTTS),
   options (OPTIONS, OPTBUTS) and load / save (LOADSAVE). Our own code. Button places are where the original paints
   them on each screen's picture; each button has plain and lit pictures.
   A screen is {draw(S), move(x,y), down(x,y,button), key(k)}; the page shows it over the game while it is open. */
(function(){
const inb=(x,y,b)=>x>=b[0]&&x<b[0]+b[2]&&y>=b[1]&&y<b[1]+b[3];
const SH={9:36,11:36},GOLD={9:114,11:115};
/* the screens' pictures leave their windows clear; the original shows them black */
function solid(S){for(let i=0;i<64000;i++)if(!S.px[i])S.px[i]=36;}
function shadowText(S,F,t,x,y,map){S.text(F,t,x+1,y+1,SH);S.text(F,t,x,y,map||null);}

/* ---------- the automap: the squares the party has seen, the walls beside them, the party's arrow ----------
   ctx: {map:{w,floor(i),wallN(i),wallW(i),door(i)}, seen:Set of square numbers, x, y, facing (radians, 0 = north), name, journal:[texts]} */
class AutoMap{
 constructor(art,ctx,done){this.A=art;this.F=art.font('SMALL');this.bg=art.shp('MAPBACK')[0];this.B=art.shp('MAPBTTS');this.c=ctx;this.done=done;
  this.zoom=1;this.walls=true;this.ox=0;this.oy=0;this.hot=null;this.journal=false;this.page=0;
  /* buttons: [id, picture, x, y]; MAPBTTS keeps plain, lit and pressed pictures for each */
  this.btn=[['walls',0,229,95],['updown',3,270,95],['zoom',7,229,109],['leftright',11,270,109],['turnl',14,270,123],['turnr',17,229,123],['centre',20,229,137],['exit',23,270,137],['journal',26,242,173]];
  this.area=[14,14,204,169];this.view=0;}
 draw(S){S.draw(this.bg,0,0);solid(S);for(const [id,k,x,y] of this.btn){const lit=this.hot===id||(id==='walls'&&!this.walls)||(id==='journal'&&this.journal);S.draw(this.B[k+(lit?1:0)],x,y);}
  const F=this.F,c=this.c;shadowText(S,F,c.name||'',230-((F.width(c.name||''))>>1)+38,18);shadowText(S,F,'Square '+Math.floor(c.x)+', '+Math.floor(c.y),232,32);
  if(this.journal){this.drawJournal(S);return;}
  const [ax,ay,aw,ah]=this.area,cell=[3,5,8][this.zoom],cx=ax+(aw>>1),cy=ay+(ah>>1);const M=c.map;
  const px=(X,Y)=>{/* square corner to screen, with the map turned by view quarter turns */let dx=X-c.x-this.ox,dy=Y-c.y-this.oy;for(let r=0;r<this.view;r++)[dx,dy]=[-dy,dx];return [Math.round(cx+dx*cell),Math.round(cy+dy*cell)];};
  const put=(x,y,v)=>{if(x>=ax&&x<ax+aw&&y>=ay&&y<ay+ah)S.px[y*320+x]=v;};
  for(const i of c.seen){const X=i%M.w,Y=Math.floor(i/M.w);const [x0,y0]=px(X,Y),[x1,y1]=px(X+1,Y+1);const xa=Math.min(x0,x1),xb=Math.max(x0,x1),ya=Math.min(y0,y1),yb=Math.max(y0,y1);
   const v=M.door(i)?217:M.water(i)?85:77;for(let y=ya;y<yb;y++)for(let x=xa;x<xb;x++)put(x,y,v);}
  if(this.walls)for(const i of c.seen){const X=i%M.w,Y=Math.floor(i/M.w);
   const line=(a,b,v)=>{const [x0,y0]=px(...a),[x1,y1]=px(...b);const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let k=0;k<=n;k++)put(Math.round(x0+(x1-x0)*k/n),Math.round(y0+(y1-y0)*k/n),v);};
   if(M.wallN(i))line([X,Y],[X+1,Y],65);if(M.wallW(i))line([X,Y],[X,Y+1],65);
   const e=i+1,s=i+M.w;if(X+1<M.w&&M.wallW(e))line([X+1,Y],[X+1,Y+1],65);if(Y+1<M.w&&M.wallN(s))line([X,Y+1],[X+1,Y+1],65);}
  /* the party: an arrow the way it faces */
  const [pxx,pyy]=px(c.x,c.y);let fx=-Math.sin(c.facing),fy=-Math.cos(c.facing);for(let r=0;r<this.view;r++)[fx,fy]=[-fy,fx];
  for(let k=-2;k<=4;k++)put(Math.round(pxx+fx*k),Math.round(pyy+fy*k),119);for(let k=1;k<=2;k++){put(Math.round(pxx+fx*(4-k)-fy*k),Math.round(pyy+fy*(4-k)+fx*k),119);put(Math.round(pxx+fx*(4-k)+fy*k),Math.round(pyy+fy*(4-k)-fx*k),119);}}
 drawJournal(S){const F=this.F,[ax,ay,aw,ah]=this.area,rows=Math.floor((ah-4)/8);const lines=[];for(const t of (this.c.journal||[]))lines.push(...F.wrap(t,aw-8),'');
  const top=Math.max(0,Math.min(this.page,lines.length-rows));this.page=top;lines.slice(top,top+rows).forEach((l,i)=>S.text(F,l,ax+4,ay+3+i*8));
  if(!lines.length)S.text(F,'Nothing written yet.',ax+4,ay+3);}
 hit(x,y){for(const [id,,bx,by] of this.btn){const w=id==='journal'?49:34;if(x>=bx&&x<bx+w&&y>=by&&y<by+12)return id;}return null;}
 move(x,y){this.hot=this.hit(x,y);}
 down(x,y,b){const h=this.hit(x,y);const back=b===2;
  if(h==='exit'){this.done();return;}if(h==='walls'){this.walls=!this.walls;return;}if(h==='zoom'){this.zoom=(this.zoom+(back?2:1))%3;return;}
  if(h==='journal'){this.journal=!this.journal;this.page=1e9;return;}
  if(this.journal&&h==='updown'){this.page+=back?8:-8;if(this.page<0)this.page=0;return;}
  if(h==='updown'){this.oy+=back?4:-4;return;}if(h==='leftright'){this.ox+=back?4:-4;return;}
  if(h==='turnl'){this.view=(this.view+3)%4;return;}if(h==='turnr'){this.view=(this.view+1)%4;return;}if(h==='centre'){this.ox=this.oy=0;this.view=0;return;}}
 key(k){if(k==='Escape'||k==='m'||k==='M'||k==='Tab')this.done();}}

/* ---------- options ----------
   o: {music, voice, sfx, help, anim (booleans), delay, volume, difficulty (0-100)}; save(o) is called on each change.
   The three sliders, as in MAIN.EXE (0x4842d-0x48554, read 29 Dec): a click on the line sets the value from where it lands,
   (x - start) x 100 / length; the word under it is the first of its three for less than 33, the second for less than 66,
   else the third. Delay starts at 50, volume at 78, difficulty at 50 (the program's own options.bin values). */
class Options{
 constructor(art,o,save,done){this.bg=art.shp('OPTIONS')[0];this.B=art.shp('OPTBUTS');this.o=o;this.save=save;this.done=done;this.hot=null;
  this.toggles=[['music',127,41],['voice',248,41],['help',127,63],['sfx',248,63],['anim',248,109]];
  /* the three sliders: their label (picture: first + value), and the line clicked left (lower) or right (higher) of the label */
  this.sliders=[['delay',12,49,95,[33,90,76,7],75],['volume',6,214,95,[193,90,76,7],75],['difficulty',9,50,143,[33,138,75,7],74]];}
 draw(S){S.draw(this.bg,0,0);solid(S);for(const [id,x,y] of this.toggles)S.draw(this.B[(this.o[id]?4:2)+(this.hot===id?1:0)],x,y);
  for(const [id,k,x,y] of this.sliders){const v=this.o[id]|0;S.draw(this.B[k+(v<33?0:v<66?1:2)],x,y);}S.draw(this.B[this.hot==='exit'?16:15],142,182);}
 hit(x,y){for(const [id,bx,by] of this.toggles)if(x>=bx&&x<bx+38&&y>=by&&y<by+15)return id;for(const [id,,,,r] of this.sliders)if(inb(x,y,r))return id;if(x>=142&&x<180&&y>=182&&y<197)return 'exit';return null;}
 move(x,y){this.hot=this.hit(x,y);}
 down(x,y){const h=this.hit(x,y);if(!h)return;if(h==='exit'){this.done();return;}
  const sl=this.sliders.find(s=>s[0]===h);if(sl){const r=sl[4];this.o[h]=Math.max(0,Math.min(100,Math.trunc((x-r[0])*100/sl[5])));}else this.o[h]=!this.o[h];this.save(this.o);}
 key(k){if(k==='Escape')this.done();}}

/* ---------- load and save: four places, each with a small picture of where the party stood ----------
   slots: [{pic: Uint8Array 108x54 palette picture, name, when} | null]; act(kind, slot) does the work and returns a promise */
class LoadSave{
 constructor(art,slots,act,done){this.A=art.shp('LOADSAVE');this.F=art.font('SMALL');this.slots=slots;this.act=act;this.done=done;this.sel=0;this.hot=null;this.msg='';
  this.boxes=[[14,11],[197,11],[14,98],[197,98]];this.btn=[['save',1,136,143],['load',4,136,154],['exit',7,136,165],['dos',10,136,177]];}
 draw(S){S.draw(this.A[0],0,0);solid(S);const F=this.F;
  this.boxes.forEach(([x,y],k)=>{const s=this.slots[k];if(s&&s.pic)for(let j=0;j<54;j++)for(let i=0;i<108;i++){const v=s.pic[j*108+i];if(v)S.px[(y+j)*320+x+i]=v;}
   const lab=s?s.name:'Empty';shadowText(S,F,lab,x+2,y+56,k===this.sel?GOLD:null);
   if(k===this.sel)for(let i=-1;i<109;i++){S.px[(y-1)*320+x+i]=S.px[(y+54)*320+x+i]=119;}if(k===this.sel)for(let j=-1;j<55;j++){S.px[(y+j)*320+x-1]=S.px[(y+j)*320+x+108]=119;}});
  for(const [id,k,x,y] of this.btn)S.draw(this.A[k+(this.hot===id?1:0)],x,y);
  if(this.msg)shadowText(S,F,this.msg,160-(F.width(this.msg)>>1),190,GOLD);}
 hit(x,y){for(const [id,,bx,by] of this.btn)if(x>=bx&&x<bx+46&&y>=by&&y<by+12)return id;const k=this.boxes.findIndex(([bx,by])=>x>=bx&&x<bx+108&&y>=by&&y<by+62);return k>=0?k:null;}
 move(x,y){const h=this.hit(x,y);this.hot=typeof h==='string'?h:null;}
 async down(x,y){const h=this.hit(x,y);if(typeof h==='number'){this.sel=h;this.msg='';return;}if(!h)return;if(h==='exit'){this.done();return;}
  const r=await this.act(h,this.sel);if(r&&r.msg)this.msg=r.msg;if(r&&r.close)this.done();}
 key(k){if(k==='Escape')this.done();}}

/* a small picture of the 3D view for a save place: the view's pixels matched to the nearest palette colours */
function thumb(canvas,rect,pal){const c=document.createElement('canvas');c.width=108;c.height=54;const g=c.getContext('2d');g.drawImage(canvas,rect[0],rect[1],rect[2],rect[3],0,0,108,54);
 const d=g.getImageData(0,0,108,54).data,out=new Uint8Array(108*54),cache=new Map();
 for(let i=0;i<out.length;i++){const r=d[i*4],gg=d[i*4+1],b=d[i*4+2],k=(r>>3)<<10|(gg>>3)<<5|(b>>3);let v=cache.get(k);
  if(v===undefined){let bd=1e9;v=36;for(let q=1;q<256;q++){const e=(pal[q*3]-r)**2+(pal[q*3+1]-gg)**2+(pal[q*3+2]-b)**2;if(e<bd){bd=e;v=q;}}cache.set(k,v);}out[i]=v;}return out;}

const api={AutoMap,Options,LoadSave,thumb};
if(typeof module!=='undefined')module.exports=api;else window.TSScreens=api;
})();
/* ---------- shops (STORE.SHP) ----------
   The shop's picture: the shelves are the kinds of goods (pointing at one lights it, clicking shows its goods in the six
   places above the portraits), the shopkeeper's face, Buy / Sell, Steal, Identify and Exit along the top.
   ctx: {keeper (0-2), stock: [item], party: [member], active, gold(), pay(n), earn(n), give(member,id), take(member,k),
   steal(member) -> true/false, price(item) -> buying price, worth(item) -> selling price, said(text)} */
(function(){
const SHELVES=[['axes',7,14,41],['swords',4,77,44],['polearms',8,107,36],['shields',5,141,51],['armour',9,192,58],['potions',6,220,25],['guns',10,213,120]];
function shelfOf(it){if(it.kind==='armour')return 'armour';if(it.kind==='shield')return 'shields';if(it.kind==='weapon'){if(it.ranged||it.skill==='firearms'||it.skill==='bow')return 'guns';if(it.skill==='axe_mace')return 'axes';if(it.skill==='pole_arm')return 'polearms';return 'swords';}return 'potions';}
class Store{
 constructor(art,ctx,done){this.A=art.shp('STORE');this.all=art.shp('ALL');this.F=art.font('SMALL');this.small=art.shp('SMALLPRT');this.icon=art.shp('ICON');this.c=ctx;this.done=done;
  this.mode='buy';this.shelf=null;this.hot=null;this.page=0;this.msg=ctx.hello||'';
  this.btn=[['buysell',11,12,3],['steal',20,59,3],['identify',23,217,3],['exit',17,264,3]];this.cells=[0,1,2,3,4,5].map(i=>[103+i*34,141,31,25]);this.ports=[0,1,2,3,4,5].map(i=>[103+i*34,170,28,26]);}
 goods(){const c=this.c;if(this.mode==='sell'||this.mode==='identify'){const m=c.party[c.active];return (m&&m.pack||[]).map((id,k)=>({it:c.item(id),k})).filter(x=>x.it);}
  return c.stock.filter(it=>!this.shelf||shelfOf(it)===this.shelf).map(it=>({it}));}
 draw(S){const A=this.A,F=this.F,c=this.c;S.draw(A[0],0,0);for(let i=0;i<64000;i++)if(!S.px[i])S.px[i]=36;S.draw(A[1+(c.keeper|0)],0,140);
  for(const [id,k,x,y] of SHELVES)if(this.hot===id||this.shelf===id)S.draw(A[k],x,y);
  for(const [id,k,x,y] of this.btn){const kk=id==='buysell'?(this.mode==='buy'?11:14):k;S.draw(A[kk+(this.hot===id?1:0)],x,y);}
  const g=this.goods(),top=this.page*6;g.slice(top,top+6).forEach((x,i)=>{const ic=this.icon[x.it.doll];if(!ic)return;const [cx,cy,cw,ch]=this.cells[i];
   const ox=cx+Math.max(0,(cw-ic.w)>>1),oy=cy+Math.max(0,(ch-ic.h)>>1);for(let j=0;j<ic.h&&oy+j<cy+ch;j++)for(let q=0;q<ic.w&&ox+q<cx+cw;q++){const v=ic.px[j*ic.w+q];if(v)S.px[(oy+j)*320+ox+q]=v;}});
  c.party.forEach((m,i)=>{if(i<6&&m.portrait!=null&&this.small[m.portrait])S.draw(this.small[m.portrait],this.ports[i][0],this.ports[i][1]);});
  {const [x,y]=this.ports[c.active|0]||[0,0];for(let i=-1;i<29;i++){S.px[(y-1)*320+x+i]=S.px[(y+26)*320+x+i]=119;}for(let j=-1;j<27;j++){S.px[(y+j)*320+x-1]=S.px[(y+j)*320+x+28]=119;}}
  const line='Gold : '+c.gold();S.text(F,line,107,4);   /* MAIN.EXE "Gold : %d" */
  if(this.tip){const t=this.tip;S.text(F,t,104,132+1,{9:36,11:36});S.text(F,t,103,132,{9:114,11:115});}
  if(this.box)this.drawBox(S);}
 hitIn(x,y){for(const [id,,bx,by] of this.btn)if(x>=bx&&x<bx+44&&y>=by&&y<by+11)return id;let k=this.cells.findIndex(([cx,cy,w,h])=>x>=cx&&x<cx+w&&y>=cy&&y<cy+h);if(k>=0)return 'cell'+k;
  k=this.ports.findIndex(([cx,cy,w,h])=>x>=cx&&x<cx+w&&y>=cy&&y<cy+h);if(k>=0)return 'port'+k;
  for(const [id,k2,sx,sy] of SHELVES){const s=this.A[k2];if(x>=sx&&x<sx+s.w&&y>=sy&&y<sy+s.h&&s.px[(y-sy)*s.w+x-sx])return id;}if(x>=103&&x<305&&y>=128&&y<140)return 'more';return null;}
 move(x,y){if(this.box){this.hot=null;return;}this.hot=this.hitIn(x,y);this.tip='';if(this.hot&&this.hot.startsWith('cell')){const g=this.goods()[this.page*6+ +this.hot.slice(4)];if(g){const p=this.mode==='buy'?this.c.price(g.it):this.c.worth(g.it);this.tip=g.it.name;}}}   /* the item's name, as the program's "~s%s" */
 down(x,y,b){const c=this.c;if(this.box){const h=this.boxHit(x,y);if(!h)return;const bx=this.box;this.box=null;if(h==='yes'&&bx.yes)bx.yes();return;}
  const h=this.hitIn(x,y);if(!h)return;
  if(h==='exit'){this.done();return;}if(h==='buysell'){this.mode=this.mode==='buy'?'sell':'buy';this.page=0;return;}
  if(SHELVES.some(s=>s[0]===h)){this.shelf=h;this.page=0;this.mode='buy';return;}
  if(h==='more'){const n=this.goods().length;this.page=(this.page+1)*6<n?this.page+1:0;return;}
  if(h.startsWith('port')){const k=+h.slice(4);if(c.party[k])c.active=k;return;}
  /* Identify (0x71a06): the next item of the pack clicked is shown for $50 */
  if(h==='identify'){this.mode='identify';this.page=0;return;}
  if(h.startsWith('cell')){const g=this.goods()[this.page*6+ +h.slice(4)];if(!g)return;const m=c.party[c.active];if(!m)return;
   if(this.stealing){this.stealing=false;const ok=c.steal(m,g.it);if(ok==='out'){this.done();return;}
    this.say(ok?m.name+' has successfully stolen a '+g.it.name:m.name+' has failed to steal but was not caught');return;}
   if(this.mode==='identify'){if(c.gold()<50){this.say('Sorry! You do need $50 to identify your items.');return;}
    this.ask('Will you pay $50 to identify your item?',()=>{c.pay(50);this.box={t:c.describe(g.it),ask:false,big:true};});return;}
   if(this.mode==='buy'){const p=c.price(g.it);if(c.gold()<p){this.say('Sorry! You do not have enough money to buy the '+g.it.name+'. It costs '+p+' gold');return;}
    if(!c.room(m)){this.say('Sorry! You have no space in your pack');return;}
    c.pay(p);c.give(m,g.it.id);this.say('Congratulations '+m.name+'! You have bought a fine '+g.it.name);return;}
   const p=c.worth(g.it);if(p<=0){this.say('Sorry! I am not interested in that item.');return;}
   this.ask("I'll buy your "+g.it.name+' for $'+p,()=>{c.take(m,g.k);c.earn(p);});return;}
  if(h==='steal'){const m=c.party[c.active];if(!m||!c.canSteal(m))return;this.stealing=true;this.mode='buy';return;}}
 key(k){if(this.box){if(k==='Enter'||k==='Escape'){const b=this.box;this.box=null;if(b.ask&&k==='Enter'&&b.yes)b.yes();}return;}if(k==='Escape')this.done();}
 /* the talk box the shop speaks in (MAIN.EXE 0x6f847, and 0x6f9a7 with Yes and No): HUD ALL 43 or 45 at 30,30, the face of the
    one trading, the words beside it; it waits for Exit (or Yes / No) */
 say(t){this.box={t,ask:false};}
 ask(t,yes){this.box={t,ask:true,yes};}
 drawBox(S){const b=this.box,c=this.c,A=this.all;
  if(b.big){/* (ours, until laid beside the original) the item's details in a plain panel with Exit */const x0=16,y0=16,w=288,h=112;
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)S.px[(y0+j)*320+x0+i]=(i<2||j<2||i>=w-2||j>=h-2)?119:36;
   const L=[];for(const part of b.t.split(/(?<=\.) /))L.push(...wrap(this.F,part,w-16));L.slice(0,12).forEach((l,i)=>S.text(this.F,l,x0+8,y0+6+i*8));
   S.text(this.F,'Exit',x0+w-30,y0+h-11,{});return;}const x=30,y=30,B=A&&A[b.ask?45:43];if(B)S.draw(B,x,y);
  const m=c.party[c.active|0];if(m&&m.portrait!=null&&this.small[m.portrait])S.draw(this.small[m.portrait],x+13,y+11);
  wrap(this.F,b.t,92).forEach((l,i)=>S.text(this.F,l,x+49,y+11+i*8));}
 boxHit(x,y){const b=this.box,X=x-30,Y=y-30;if(b.big)return x>=274&&x<302&&y>=114&&y<126?'exit':null;if(!b.ask)return X>=12&&X<42&&Y>=42&&Y<53?'exit':null;
  if(Y>=56&&Y<67){if(X>=13&&X<45)return 'yes';if(X>=60&&X<92)return 'no';if(X>=106&&X<140)return 'exit';}return null;}}
/* words broken into lines that fit w pixels */
function wrap(F,t,w){const out=[];let line='';for(const word of String(t).split(/\s+/)){const tryL=line?line+' '+word:word;if(line&&F.width(tryL)>w){out.push(line);line=word;}else line=tryL;}if(line)out.push(line);return out;}
{const host=typeof module!=="undefined"?module.exports:window.TSScreens;host.Store=Store;host.shelfOf=shelfOf;}
})();
