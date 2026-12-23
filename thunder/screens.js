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
   o: {music, voice, sfx, help, anim (booleans), volume, delay, difficulty (0-100, as the program keeps them)};
   save(o) is called on each change.
   (game) As the original draws it (MAIN.EXE 0x1f6b16): each slider is a knob (OPTBUTS 0, 1 while dragged) the player
   slides along its line, and a label beside it that changes at a third and two thirds of the way. Where each sits,
   and the line the knob moves along, were read from the program. */
class Options{
 constructor(art,o,save,done){this.bg=art.shp('OPTIONS')[0];this.B=art.shp('OPTBUTS');this.o=o;this.save=save;this.done=done;this.hot=null;this.drag=null;
  this.toggles=[['music',127,41],['voice',248,41],['help',127,63],['sfx',248,63],['anim',248,109]];
  /* [setting, first label picture, label x, y, knob line from x, to x, knob y] */
  this.sliders=[['difficulty',9,54,144,33,107,138],['volume',6,219,96,193,268,90],['delay',12,53,95,33,108,90]];}
 knobX(s){return s[4]+Math.round((this.o[s[0]]|0)*(s[5]-s[4])/100);}
 draw(S){S.draw(this.bg,0,0);solid(S);for(const [id,x,y] of this.toggles)S.draw(this.B[(this.o[id]?4:2)+(this.hot===id?1:0)],x,y);
  for(const s of this.sliders){const v=this.o[s[0]]|0;S.draw(this.B[s[1]+(v<33?0:v<66?1:2)],s[2],s[3]);S.draw(this.B[this.drag===s[0]?1:0],this.knobX(s),s[6]);}
  S.draw(this.B[this.hot==='exit'?16:15],142,182);}
 slider(x,y){return this.sliders.find(s=>x>=s[4]&&x<=s[5]&&y>=s[6]&&y<=s[6]+6);}
 hit(x,y){for(const [id,bx,by] of this.toggles)if(x>=bx&&x<bx+38&&y>=by&&y<by+15)return id;const s=this.slider(x,y);if(s)return s[0];if(x>=142&&x<180&&y>=182&&y<197)return 'exit';return null;}
 setFrom(s,x){const v=Math.max(0,Math.min(100,Math.trunc((Math.max(s[4],Math.min(s[5],x))-s[4])*100/(s[5]-s[4]))));if(v!==this.o[s[0]]){this.o[s[0]]=v;this.save(this.o);}}
 move(x,y){this.hot=this.hit(x,y);if(this.drag){const s=this.sliders.find(q=>q[0]===this.drag);this.setFrom(s,x);}}
 down(x,y){const h=this.hit(x,y);if(!h)return;if(h==='exit'){this.done();return;}
  const s=this.sliders.find(q=>q[0]===h);if(s){this.drag=h;this.setFrom(s,x);return;}this.o[h]=!this.o[h];this.save(this.o);}
 up(){this.drag=null;}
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
 constructor(art,ctx,done){this.A=art.shp('STORE');this.F=art.font('SMALL');this.small=art.shp('SMALLPRT');this.icon=art.shp('ICON');this.c=ctx;this.done=done;
  this.mode='buy';this.shelf=null;this.hot=null;this.page=0;this.msg=ctx.hello||'';
  this.btn=[['buysell',11,12,3],['steal',20,59,3],['identify',23,217,3],['exit',17,264,3]];this.cells=[0,1,2,3,4,5].map(i=>[103+i*34,141,31,25]);this.ports=[0,1,2,3,4,5].map(i=>[103+i*34,170,28,26]);}
 goods(){const c=this.c;if(this.mode==='sell'){const m=c.party[c.active];return (m&&m.pack||[]).map((id,k)=>({it:c.item(id),k})).filter(x=>x.it);}
  return c.stock.filter(it=>!this.shelf||shelfOf(it)===this.shelf).map(it=>({it}));}
 draw(S){const A=this.A,F=this.F,c=this.c;S.draw(A[0],0,0);for(let i=0;i<64000;i++)if(!S.px[i])S.px[i]=36;S.draw(A[1+(c.keeper|0)],0,140);
  for(const [id,k,x,y] of SHELVES)if(this.hot===id||this.shelf===id)S.draw(A[k],x,y);
  for(const [id,k,x,y] of this.btn){const kk=id==='buysell'?(this.mode==='buy'?11:14):k;S.draw(A[kk+(this.hot===id?1:0)],x,y);}
  const g=this.goods(),top=this.page*6;g.slice(top,top+6).forEach((x,i)=>{const ic=this.icon[x.it.doll];if(!ic)return;const [cx,cy,cw,ch]=this.cells[i];
   const ox=cx+Math.max(0,(cw-ic.w)>>1),oy=cy+Math.max(0,(ch-ic.h)>>1);for(let j=0;j<ic.h&&oy+j<cy+ch;j++)for(let q=0;q<ic.w&&ox+q<cx+cw;q++){const v=ic.px[j*ic.w+q];if(v)S.px[(oy+j)*320+ox+q]=v;}});
  c.party.forEach((m,i)=>{if(i<6&&m.portrait!=null&&this.small[m.portrait])S.draw(this.small[m.portrait],this.ports[i][0],this.ports[i][1]);});
  {const [x,y]=this.ports[c.active|0]||[0,0];for(let i=-1;i<29;i++){S.px[(y-1)*320+x+i]=S.px[(y+26)*320+x+i]=119;}for(let j=-1;j<27;j++){S.px[(y+j)*320+x-1]=S.px[(y+j)*320+x+28]=119;}}
  const line=this.msg||('Party gold '+c.gold());S.text(F,line.length>27?line.slice(0,27):line,107,4);
  if(this.tip){const t=this.tip;S.text(F,t,104,132+1,{9:36,11:36});S.text(F,t,103,132,{9:114,11:115});}}
 hitIn(x,y){for(const [id,,bx,by] of this.btn)if(x>=bx&&x<bx+44&&y>=by&&y<by+11)return id;let k=this.cells.findIndex(([cx,cy,w,h])=>x>=cx&&x<cx+w&&y>=cy&&y<cy+h);if(k>=0)return 'cell'+k;
  k=this.ports.findIndex(([cx,cy,w,h])=>x>=cx&&x<cx+w&&y>=cy&&y<cy+h);if(k>=0)return 'port'+k;
  for(const [id,k2,sx,sy] of SHELVES){const s=this.A[k2];if(x>=sx&&x<sx+s.w&&y>=sy&&y<sy+s.h&&s.px[(y-sy)*s.w+x-sx])return id;}if(x>=103&&x<305&&y>=128&&y<140)return 'more';return null;}
 move(x,y){this.hot=this.hitIn(x,y);this.tip='';if(this.hot&&this.hot.startsWith('cell')){const g=this.goods()[this.page*6+ +this.hot.slice(4)];if(g){const p=this.mode==='buy'?this.c.price(g.it):this.c.worth(g.it);this.tip=g.it.name+'  '+p;}}}
 down(x,y,b){const h=this.hitIn(x,y),c=this.c;if(!h)return;
  if(h==='exit'){this.done();return;}if(h==='buysell'){this.mode=this.mode==='buy'?'sell':'buy';this.page=0;this.msg=this.mode==='buy'?'Buying':'Selling';return;}
  if(SHELVES.some(s=>s[0]===h)){this.shelf=h;this.page=0;this.mode='buy';this.msg='';return;}
  if(h==='more'){const n=this.goods().length;this.page=(this.page+1)*6<n?this.page+1:0;return;}
  if(h.startsWith('port')){const k=+h.slice(4);if(c.party[k])c.active=k;return;}
  if(h==='identify'){this.msg='Everything here is known.';return;}
  if(h.startsWith('cell')){const g=this.goods()[this.page*6+ +h.slice(4)];if(!g)return;const m=c.party[c.active];if(!m)return;
   if(this.stealing){this.stealing=false;const ok=c.steal(m,g.it);if(ok==='out'){this.done();return;}this.msg=ok?'Got it!':'Caught!';return;}
   if(this.mode==='buy'){const p=c.price(g.it);if(c.gold()<p){this.msg='Not enough gold.';return;}c.pay(p);c.give(m,g.it.id);this.msg='Bought: '+g.it.name;}
   else{const p=c.worth(g.it);c.take(m,g.k);c.earn(p);this.msg='Sold for '+p;}return;}
  if(h==='steal'){const m=c.party[c.active];if(!m||!c.canSteal(m)){this.msg='Needs pick pockets.';return;}this.stealing=true;this.mode='buy';this.msg='Pick what to steal';return;}}
 key(k){if(k==='Escape')this.done();}}
{const host=typeof module!=="undefined"?module.exports:window.TSScreens;host.Store=Store;host.shelfOf=shelfOf;}
})();
