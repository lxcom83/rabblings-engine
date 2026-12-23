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
   o: {music, voice, sfx, help, anim (booleans), volume 0-2, difficulty 0-2, delay 0-2}; save(o) is called on each change */
class Options{
 constructor(art,o,save,done){this.bg=art.shp('OPTIONS')[0];this.B=art.shp('OPTBUTS');this.o=o;this.save=save;this.done=done;this.hot=null;
  this.toggles=[['music',127,41],['voice',248,41],['help',127,63],['sfx',248,63],['anim',248,109]];
  /* the three sliders: their label (picture: first + value), and the line clicked left (lower) or right (higher) of the label */
  this.sliders=[['delay',12,49,95,[16,86,148,12]],['volume',6,214,95,[196,86,148,12]],['difficulty',9,50,143,[16,134,148,12]]];}
 draw(S){S.draw(this.bg,0,0);solid(S);for(const [id,x,y] of this.toggles)S.draw(this.B[(this.o[id]?4:2)+(this.hot===id?1:0)],x,y);
  for(const [id,k,x,y] of this.sliders)S.draw(this.B[k+(this.o[id]|0)],x,y);S.draw(this.B[this.hot==='exit'?16:15],142,182);}
 hit(x,y){for(const [id,bx,by] of this.toggles)if(x>=bx&&x<bx+38&&y>=by&&y<by+15)return id;for(const [id,,,,r] of this.sliders)if(inb(x,y,r))return id;if(x>=142&&x<180&&y>=182&&y<197)return 'exit';return null;}
 move(x,y){this.hot=this.hit(x,y);}
 down(x,y){const h=this.hit(x,y);if(!h)return;if(h==='exit'){this.done();return;}
  const sl=this.sliders.find(s=>s[0]===h);if(sl){const r=sl[4],v=(this.o[h]|0)+(x<r[0]+r[2]/2?-1:1);this.o[h]=Math.max(0,Math.min(2,v));}else this.o[h]=!this.o[h];this.save(this.o);}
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
