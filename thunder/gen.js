/* Thunderscape: the character screen (SHAPE/GEN.SHP), used to make the party (Create Party) and, in play, as each
   character's inventory and sheet. Laid out as the original (measured against it in DOSBox). Our own code.
   new Gen(front, R): front = a TSFront.Front (screen, art, input); R = the ruleset (characters.yaml, items.yaml, spells.yaml). */
(function(root){
'use strict';
const BLUE={9:228,11:230},ORANGE={9:214,11:115};
const DOLL_ORDER=['right','legs','feet','chest','neck','head','left'];   /* paper doll pieces, drawn back to front */
const STATS=['str','dex','int','will','hlt'],LABEL={str:'Str',dex:'Dex',int:'Int',will:'Will',hlt:'Hlt'};
const L={
  tabs:[['skills',15,95,2,3],['spells',15,109,4,5],['status',15,123,33,34],['items',15,137,6,7]],   /* name, x, y, shape, lit shape */
  exit:[266,175,10,11],man:[202,13,29,30],slot:[56,171,35],slots:6,stats:[131,156,6],list:[70,98,172,8,8],slider:[61,99,61,154],pouch:[71,94,29,29,4,2],weaponUp:-11,   /* a weapon in the right hand sits 11 pixels higher than the other pieces (measured: Gonchar's short sword) */
  bags:[[15,151],[36,151],[15,167],[36,167]],drop:[71,152,12],use:[150,152,14],
  name:[250,145],
  congrats:[13,11,49,11,8],congratsExit:[12,42,30,11],   /* the level box (HUD ALL 43 at 30,30): face x, y, text x, y, line step; Exit x, y, w, h (measured in DOSBox) */
  points:[20,50],   /* the level steps' list panel (GEN 27), top left (measured in DOSBox) */
  bar:[86,171,35,[83,82,82,231,231,228,228,228,228,231,231,231,82,82,82,82,82,83,83,83,83,84,84,84,84,84]],   /* the health bar beside each slot: three columns, 26 high */
};
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));

class Gen{constructor(F,R){this.F=F;this.R=R;this.S=F.S;this.I=F.art.shp('GEN');this.doll=F.art.shp('PAPRDOLL');this.icon=F.art.shp('ICON');this.items=new Map((R.items||[]).map(i=>[i.id,i]));this.big=F.art.shp('LARGEPRT');this.small=F.art.shp('SMALLPRT');
    this.font=F.art.font('SMALL');this.stone=F.art.font('STONE');this.tab='skills';this.scroll=0;}
  get C(){return this.R.characters||{};}
  race(id){return (this.C.races||[]).find(r=>r.id===id);}
  /* ---------- drawing ---------- */
  frame(x,y,w,h){const P=this.I[27],S=this.S;if(!P)return;   /* a panel of any size, cut from the list panel: its corners, edges and stone */
    const put=(sx,sy,dx,dy)=>{const v=P.px[sy*P.w+sx];if(v&&dx>=0&&dx<320&&dy>=0&&dy<200)S.px[dy*320+dx]=v;};
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const sx=i<8?i:i>=w-8?P.w-(w-i):30+((i-8)%60),sy=j<8?j:j>=h-8?P.h-(h-j):30+((j-8)%60);put(sx,sy,x+i,y+j);}}
  popupText(lines,x,y,hot){const F=this.font;lines.forEach((t,i)=>this.S.text(F,t,x,y+i*8,i===0?BLUE:i===hot?ORANGE:null));}
  drawSheet(c,opts){const S=this.S,I=this.I,F=this.font;opts=opts||{};S.clear();S.draw(I[0],0,0);
    S.draw(this.big[c&&c.portrait!=null?c.portrait:0],0,0);
    const [lx,vx,y0]=L.stats;STATS.forEach((k,i)=>{S.text(F,LABEL[k],lx,y0+i*8);S.text(F,String(c?c[k]|0:0),vx,y0+i*8,BLUE);});
    const R=c&&this.race(c.race),y=y0+40;S.text(F,(c&&c.gender?(c.gender==='f'?'Female':'Male'):'None')+' '+(R?R.name:'None'),lx,y);
    S.text(F,'HP '+(c?c.hp|0:0)+' / '+(c?c.maxhp|0:0),lx,y+8);S.text(F,'MP '+(c?c.mp|0:0)+' / '+(c?c.maxmp|0:0),lx,y+16);
    S.text(F,'Level '+(c?c.level|0:0),lx,y+24);S.text(F,'Exp '+(c?c.exp|0:0),lx,y+32);if(!opts.noGold)S.text(F,'Gold '+(opts.gold!=null?opts.gold:c?c.gold|0:0),lx,y+40);
    S.draw(I[c&&c.gender==='f'?L.man[3]:L.man[2]],L.man[0],L.man[1]);
    if(c&&c.equip)for(const k of DOLL_ORDER){const it=this.items.get(c.equip[k]);const d=it&&this.doll[it.doll];if(d)S.draw(d,L.man[0],L.man[1]+(k==='right'&&it.kind==='weapon'?L.weaponUp:0));}   /* what the character wears and holds, on the paper doll */
    if(c&&c.name)S.text(this.stone,c.name,L.name[0],L.name[1],null,'c');
    for(const [t,x,yy,s,lit] of L.tabs)S.draw(I[t===this.tab?lit:s],x,yy);
    S.draw(I[opts.exitHot?L.exit[3]:L.exit[2]],L.exit[0],L.exit[1]);
    this.drawTab(c);
    S.draw(I[20],L.slider[0],L.slider[1]+(this.tab==='items'?(this.bag|0)*16:0));S.draw(I[18],L.slider[2],L.slider[3]);   /* on the Items page the knob shows which pouch: top for the first, at the bottom for the fourth (DOSBox, 1 Jan) */
    const party=opts.party||[];for(let i=0;i<L.slots;i++){const p=party[i];if(p&&p.portrait!=null)S.draw(this.small[p.portrait],L.slot[0]+i*L.slot[2],L.slot[1]);this.bar(i,p&&p.maxhp?p.hp/p.maxhp:1);}
    if(opts.active!=null){const x=L.slot[0]+opts.active*L.slot[2],y=L.slot[1];for(let i=0;i<28;i++){S.px[y*320+x+i]=S.px[(y+25)*320+x+i]=121;}for(let j=0;j<26;j++){S.px[(y+j)*320+x]=S.px[(y+j)*320+x+27]=121;}}
    if(this.held){const it=this.items.get(this.held),ic=it&&this.icon[it.doll];if(ic)S.draw(ic,(this.mx|0)-(ic.w>>1),(this.my|0)-(ic.h>>1));}}   /* the item in the hand follows the pointer */
  /* the bar beside a slot: blue for the health left, from the bottom up */
  bar(i,f){const [x0,y0,dx,mid]=L.bar,x=x0+i*dx,S=this.S,n=mid.length,keep=Math.round(n*Math.max(0,Math.min(1,f)));
    for(let j=0;j<n;j++){const on=j>=n-keep,Y=y0+j;S.px[Y*320+x]=on?85:16;S.px[Y*320+x+1]=on?mid[j]:16;S.px[Y*320+x+2]=on?88:16;}}
  /* the list beside the buttons: skills with their points, spells, status or the pouches */
  drawTab(c){const S=this.S,F=this.font,[x,y,vx,rows,step]=L.list;let lines=[];
    if(this.tab==='skills'&&c)lines=(this.C.skills||[]).map(k=>[k.name,c.skills&&c.skills[k.id]|0]).filter(([n,v],i)=>v||c.made===undefined||c.made===false?true:true);
    if(this.tab==='skills'&&c&&c.made)lines=lines.filter(([,v])=>v>0);
    if(this.tab==='spells'&&c)lines=(c.spells||[]).map(id=>{const s=(this.R.spells||[]).find(z=>z.id===id);return [s?s.name:id,s?s.cost:''];});
    if(this.tab==='status'&&c)lines=(c.status||[]).map(s=>[s,'']);
    if(this.tab==='items'&&!this.inGame){S.draw(this.I[1],66,103);return;}
    if(this.tab==='items'){S.draw(this.I[1],L.pouch[0],L.pouch[1]);const [px,py,cw,ch,cols,rows]=L.pouch;const pack=(c&&c.pack)||[];
      /* four pouches of eight; the bag pictures choose which is shown; Drop and Use under the pouch */
      L.bags.forEach(([bx,by],k)=>S.draw(this.I[k===(this.bag|0)?24:23],bx,by));   /* the chosen pouch's bag is shown open, the others shut (DOSBox, 1 Jan) */S.draw(this.I[L.drop[2]],L.drop[0],L.drop[1]);S.draw(this.I[L.use[2]],L.use[0],L.use[1]);
      for(let i=0;i<cols*rows;i++){const it=this.items.get(pack[(this.bag|0)*cols*rows+i]);const ic=it&&this.icon[it.doll];if(!ic)continue;const cx=px+(i%cols)*cw,cy=py+Math.floor(i/cols)*ch;
        /* a picture bigger than its pouch is cut at the pouch's edge, as in the original (a bow shows its top end) */const ox=cx+Math.max(1,(cw-ic.w)>>1),oy=cy+Math.max(1,(ch-ic.h)>>1);
        for(let j=0;j<ic.h&&oy+j<cy+ch-1;j++)for(let q=0;q<ic.w&&ox+q<cx+cw-1;q++){const v=ic.px[j*ic.w+q];if(v)S.px[(oy+j)*320+ox+q]=v;}}
      /* the name of the item under the pointer, over its pouch (as the original, seen in DOSBox 1 Jan: 'Theros Note' across the
         pouch's lower edge, in the light colour) */
      if(!this.held&&this.mx!=null){const i=Math.floor((this.mx-px)/cw)+Math.floor((this.my-py)/ch)*cols;
        if(this.mx>=px&&this.my>=py&&this.mx<px+cols*cw&&this.my<py+rows*ch){const it=this.items.get(pack[(this.bag|0)*cols*rows+i]);
          if(it&&it.name){const F=this.font,w=F.width(it.name),cx=px+(i%cols)*cw+(cw>>1),cy=py+Math.floor(i/cols)*ch+ch-8;S.text(F,it.name,Math.max(1,Math.min(319-w,cx-(w>>1))),cy,ORANGE);}}}
      return;}
    lines.slice(this.scroll,this.scroll+rows).forEach(([n,v],i)=>{S.text(F,n,x,y+i*step);if(v!==''&&v!=null)S.text(F,String(v),vx,y+i*step,null,'r');});}
  /* ---------- the original's popups: a framed list where the pointer is; the word under the pointer lights; pick with a click ---------- */
  async popup(title,items,at){const S=this.S,F=this.font,io=this.F.io,w=Math.max(F.width(title),...items.map(t=>F.width(t)))+16,h=items.length*8+20;
    const x=Math.max(0,Math.min(320-w,(at?at[0]:100)-w/2|0)),y=Math.max(0,Math.min(200-h,(at?at[1]:80)-10));const under=S.px.slice();let hot=-1;
    const draw=()=>{S.px.set(under);this.frame(x,y,w,h);this.popupText([title,...items],x+8,y+8,hot+1);this.F.show();};draw();
    for(;;){const e=await io.input();if(!e)continue;const k=Math.floor((e.y-(y+8))/8)-1,inside=e.x>=x&&e.x<x+w&&k>=0&&k<items.length;
      if(e.type==='move'){const h2=inside?k:-1;if(h2!==hot){hot=h2;draw();}}
      else if(e.type==='down'){if(inside){S.px.set(under);return k;}if(!(e.x>=x&&e.x<x+w&&e.y>=y&&e.y<y+h)){S.px.set(under);return -1;}}
      else if(e.type==='key'){if(e.key==='Escape'){S.px.set(under);return -1;}if(e.key==='ArrowDown'||e.key==='ArrowUp'){hot=(hot+(e.key==='ArrowDown'?1:items.length-1)+items.length)%items.length;draw();}if(e.key==='Enter'&&hot>=0){S.px.set(under);return hot;}}}}
  /* ---------- panels ---------- */
  /* the statistics panel (GEN 25): left click adds a point, right click takes one away */
  async stats(c,points,at){const S=this.S,F=this.font,io=this.F.io,P=this.I[25],x=Math.max(0,Math.min(320-P.w,at[0]-P.w/2|0)),y=Math.max(0,Math.min(200-P.h,at[1]-20)),base={...c.base},max=this.C.making.stat_above_base||9;
    const under=S.px.slice();const draw=()=>{S.px.set(under);S.draw(P,x,y);STATS.forEach((k,i)=>{S.text(F,LABEL[k],x+14,y+17+i*10);S.text(F,String(c[k]),x+40,y+17+i*10,BLUE);});S.text(F,String(points),x+48,y+71,BLUE);this.F.show();};
    for(;;){draw();const e=await io.input();if(!e)continue;if(e.type==='key'&&(e.key==='Enter'||e.key==='Escape')){S.px.set(under);return points;}
      if(e.type!=='down')continue;if(e.x>=x+35&&e.x<x+63&&e.y>=y+84&&e.y<y+97){S.px.set(under);return points;}
      const r=Math.floor((e.y-(y+15))/10);if(e.x>=x+36&&e.x<x+68&&r>=0&&r<5){const k=STATS[r];
        if(e.button===2){if(c[k]>base[k]-(this.C.making.stat_below_base|0)){c[k]--;points++;}}else if(points>0&&c[k]<base[k]+max){c[k]++;points--;}this.derive(c);}}}
  /* a list panel (GEN 27): rows of a name and a number, scrolled with the slider; click a row to take it */
  async list(rows,opts,at){const S=this.S,F=this.font,io=this.F.io,P=this.I[27],x=Math.max(0,Math.min(320-P.w,at[0]-P.w/2|0)),y=Math.max(0,Math.min(200-P.h,at[1]-60));let top=0;const under=S.px.slice();
    const draw=()=>{S.px.set(under);S.draw(P,x,y);rows.slice(top,top+10).forEach((r,i)=>{S.text(F,r.name,x+19,y+17+i*10,r.dim?null:null);S.text(F,String(r.value),x+128,y+17+i*10,null,'r');});
      S.text(F,String(opts.left()),x+128,y+121,null,'r');this.F.show();};
    for(;;){draw();const e=await io.input();if(!e)continue;if(e.type==='key'){if(e.key==='Enter'||e.key==='Escape'){S.px.set(under);return;}if(e.key==='ArrowDown')top=Math.min(Math.max(0,rows.length-10),top+1);if(e.key==='ArrowUp')top=Math.max(0,top-1);continue;}
      if(e.type==='wheel'){top=Math.max(0,Math.min(Math.max(0,rows.length-10),top+(e.dy>0?1:-1)));continue;}
      if(e.type!=='down')continue;if(e.x>=x+106&&e.x<x+137&&e.y>=y+128&&e.y<y+142){S.px.set(under);return;}
      if(e.x>=x+4&&e.x<x+17&&e.y>=y+10&&e.y<y+116){top=e.y<y+60?Math.max(0,top-5):Math.min(Math.max(0,rows.length-10),top+5);continue;}   /* the slider */
      const r=Math.floor((e.y-(y+15))/10);if(r>=0&&r<10&&rows[top+r]&&e.x>=x+15&&e.x<x+140)opts.pick(rows[top+r],e.button===2);}}
  /* the portrait picker (GEN 26): the slider underneath runs through the faces */
  async portrait(c,at){const S=this.S,io=this.F.io,P=this.I[26],n=this.big.length,x=Math.max(0,Math.min(320-P.w,at[0]-P.w/2|0)),y=Math.max(0,Math.min(200-P.h,at[1]-50));const under=S.px.slice();if(c.portrait==null)c.portrait=0;
    const draw=()=>{S.px.set(under);S.draw(P,x,y);const B=this.big[c.portrait];if(B){/* the face is drawn for the sheet's hole; show it in the panel's */for(let j=0;j<B.h;j++)for(let i=0;i<B.w;i++){const v=B.px[j*B.w+i];if(!v)continue;const X=x+i-12,Y=y+j-6;if(X>=x+20&&X<x+P.w-20&&Y>=y+8&&Y<y+86)S.px[Y*320+X]=v;}}
      const kx=x+30+Math.round((c.portrait/(n-1))*(P.w-70));for(let j=0;j<5;j++)for(let i=0;i<4;i++)S.px[(y+92+j)*320+kx+i]=15;this.F.show();};
    for(;;){draw();const e=await io.input();if(!e)continue;if(e.type==='key'){if(e.key==='ArrowRight')c.portrait=(c.portrait+1)%n;else if(e.key==='ArrowLeft')c.portrait=(c.portrait+n-1)%n;else if(e.key==='Enter'||e.key==='Escape'){S.px.set(under);return;}continue;}
      if(e.type!=='down')continue;if(e.x>=x+88&&e.x<x+122&&e.y>=y+97&&e.y<y+111){S.px.set(under);return;}
      if(e.y>=y+86&&e.y<y+98&&e.x>=x+24&&e.x<x+P.w-24)c.portrait=Math.max(0,Math.min(n-1,Math.round((e.x-(x+30))/(P.w-70)*(n-1))));
      else if(e.y<y+86&&e.x>=x&&e.x<x+P.w)c.portrait=(c.portrait+(e.button===2?n-1:1))%n;}}
  /* typing the name in a framed box */
  async askName(c){const S=this.S,F=this.font,io=this.F.io,x=101,y=85,w=119,h=30;const under=S.px.slice();let s=c.name||'';
    for(;;){S.px.set(under);this.frame(x,y,w,h);const e1=S.text(F,s,x+8,y+11);S.box(e1+1,y+10,2,9,11);this.F.show();
      const e=await io.input();if(!e||e.type!=='key')continue;if(e.key==='Enter'&&s.trim()){S.px.set(under);c.name=s.trim();return;}if(e.key==='Escape'){S.px.set(under);c.name=s.trim()||c.name||'';return;}
      if(e.key==='Backspace')s=s.slice(0,-1);else if(e.key.length===1&&s.length<14&&F.width(s+e.key)<w-20)s+=e.key;}}
  /* ---------- the rules of making a character ---------- */
  derive(c){const M=this.C.making||{};c.maxhp=c[M.hp_from||'hlt'];c.hp=c.maxhp;c.maxmp=c[M.mana_from||'int'];c.mp=c.maxmp;}
  fresh(race,gender){const R=this.race(race),c={race,gender,level:0,exp:0,skills:{},spells:[],status:[],items:[],gold:0,base:{}};for(const k of STATS){c[k]=R[k];c.base[k]=R[k];}this.derive(c);return c;}
  /* a quick character, as the program makes one: five rolls of 2d6+6, best first into the archetype's statistics in
     its order, plus the race's adds; a skill pool (180 less the rolls' total, if under 74, else 100) shared out by the
     archetype's percentages; and the archetype's spells */
  quickRoll(c,arc){const M=this.C.making,[n,d,p]=M.quick_roll||[2,6,6],A=(this.C.archetypes||[]).find(a=>a.id===arc);
    const rolls=[0,1,2,3,4].map(()=>{let t=p;for(let i=0;i<n;i++)t+=rnd(1,d);return t;}).sort((x,y)=>y-x),total=rolls.reduce((a,b)=>a+b,0);
    const order=(A&&A.stat_order)||STATS;order.forEach((k,i)=>{c[k]=(c.base[k]-9)+rolls[i];});this.derive(c);
    const [lim,top,flat]=M.quick_pool||[74,180,100],pool=total<lim?top-total:flat;let left=pool;c.skills={};
    for(const [k,pc] of Object.entries((A&&A.skill_share)||{})){const v=Math.min(left,Math.trunc(pc*pool/100));if(v>0)c.skills[k]=v;left-=v;}
    c.spells=((A&&A.spells)||[]).slice();
    c.archetype=arc;}
  /* spells come with the Cast spells skill: every spell whose minimum the skill reaches (rule book) */
  learn(c){const k=c.skills.cast_spells|0;c.spells=k?(this.R.spells||[]).filter(s=>s.min_skill<=Math.max(1,k)).map(s=>s.id):[];}

  /* ---------- in play: a character's sheet; the portraits below switch between them ---------- */
  async sheet(party,i){const io=this.F.io;let active=i||0;this.inGame=true;this.bag=0;
    for(;;){this.drawSheet(party[active],{party,active,gold:party.reduce((a,c)=>a+(c&&c.gold|0),0)});this.F.show();const e=await io.input();if(!e)continue;
      if(e.type==='move'){this.mx=e.x;this.my=e.y;if(this.held)continue;}
      if(e.type==='key'&&(e.key==='Escape'||e.key==='i'||e.key==='I')){this.giveBack(party[active]);return;}if(e.type!=='down')continue;
      if(e.x>=L.exit[0]&&e.x<L.exit[0]+37&&e.y>=L.exit[1]&&e.y<L.exit[1]+15){/* leaving with an item in the hand keeps it on the pointer, to use on the world (MAIN.EXE: the held item 0xa6bb1) */if(this.keepHeld&&this.held){this.out={id:this.held,from:active};this.held=null;return;}this.giveBack(party[active]);return;}
      const tb=L.tabs.find(([,x,y])=>e.x>=x&&e.x<x+34&&e.y>=y&&e.y<y+12);if(tb){this.tab=tb[0];this.scroll=0;continue;}
      if(this.tab==='items'&&party[active]&&this.equipClick(party[active],e))continue;
      const s=Math.floor((e.x-L.slot[0])/L.slot[2]);if(e.y>=L.slot[1]&&e.y<L.slot[1]+26&&s>=0&&s<L.slots&&party[s]){if(this.held){party[s].pack=party[s].pack||[];party[s].pack.push(this.held);this.held=null;}active=s;}}}
  /* ---------- rising a level, as the original after a won fight (MAIN.EXE 0x60b98 steps 13, 10, 11, 12; checked in DOSBox) ----------
     The sheet of the one who rose, with the talk box "Congratulations! / name / has made level n" and its Exit; then the list
     of combat skills (the program's skills 0 to 11) with the points to give, then the other skills (12 to 17), then, for one
     who can cast and has a spell left to learn, the spells to learn, of which one may be taken. A left click gives a point and
     held keeps giving (about 28 a second, measured); a right click takes one back, never under the value the step began with.
     Exit goes on; points not given are lost, as in the original. up = {level, combat, other, cast} (cast: Cast spells now). */
  async levelUp(party,idx,up){const c=party[idx];this.inGame=true;this.tab='skills';this.scroll=0;
    this.drawSheet(c,{party,active:idx});await this.congrats(c,up.level);
    const SK=(this.R.characters&&this.R.characters.skills)||[];c.skills=c.skills||{};
    for(const [from,to,pts] of [[0,12,up.combat|0],[12,18,up.other|0]]){this.drawSheet(c,{party,active:idx});
      const rows=SK.slice(from,to).map(k=>({id:k.id,name:k.name,start:c.skills[k.id]|0,get value(){return c.skills[k.id]|0;}}));let left=pts;
      await this.pointsList(rows,{left:()=>left,give:(r,back)=>{if(back){if(c.skills[r.id]>r.start){c.skills[r.id]--;left++;}}else if(left>0){c.skills[r.id]=(c.skills[r.id]|0)+1;left--;}}});}
    const can=(this.R.spells||[]).filter(s=>!(c.spells||[]).includes(s.id)&&(s.min_skill|0)<=(up.cast|0));
    if((up.cast|0)>0&&can.length){this.drawSheet(c,{party,active:idx});let took=null;c.spells=c.spells||[];
      const rows=can.map(s=>({id:s.id,name:s.name,get value(){return took===s.id?'KNOW':'LEARN';}}));
      await this.pointsList(rows,{left:()=>took?0:1,give:(r,back)=>{if(back){if(took===r.id)took=null;}else if(!took)took=r.id;},once:true});
      if(took)c.spells.push(took);}}
  /* the talk box (HUD ALL 43) at 30,30: the face, three lines, Exit under the face */
  async congrats(c,level){const S=this.S,F=this.font,io=this.F.io,B=this.F.art.shp('ALL')[43],x=30,y=30;
    if(B)S.draw(B,x,y);else this.frame(x,y,135,63);if(c.portrait!=null&&this.small[c.portrait])S.draw(this.small[c.portrait],x+L.congrats[0],y+L.congrats[1]);
    ['Congratulations!',c.name,'has made level '+level].forEach((t,i)=>S.text(F,t,x+L.congrats[2],y+L.congrats[3]+i*L.congrats[4]));this.F.show();
    const [ex,ey,ew,eh]=L.congratsExit;
    for(;;){const e=await io.input();if(!e)continue;if(e.type==='key'&&(e.key==='Enter'||e.key==='Escape'||e.key===' '))return;
      if(e.type==='down'&&e.x>=x+ex&&e.x<x+ex+ew&&e.y>=y+ey&&e.y<y+ey+eh)return;}}
  /* the list panel (GEN 27) at 20,50 for the level steps: the row under the pointer lights, a held button repeats */
  async pointsList(rows,opts){const S=this.S,F=this.font,io=this.F.io,P=this.I[27],x=L.points[0],y=L.points[1];let top=0,hot=-1,held=null;const under=S.px.slice();
    const max=()=>Math.max(0,rows.length-10);
    /* rows as measured in DOSBox: names at +21, values from +113, the points left at +126 (right edge), the knob at +10 */
    const draw=()=>{S.px.set(under);S.draw(P,x,y);rows.slice(top,top+10).forEach((r,i)=>{const lit=i===hot?ORANGE:null;S.text(F,r.name,x+21,y+15+i*10,lit);S.text(F,String(r.value),x+113,y+15+i*10,lit);});
      S.text(F,String(opts.left()),x+126,y+119,null,'r');if(this.I[20])S.draw(this.I[20],x+10,y+20+(max()?Math.round(top/max()*84):0));this.F.show();};   /* (ours) where the knob runs to when scrolled */
    const rowAt=e=>{const r=Math.floor((e.y-(y+15))/10);return r>=0&&r<10&&rows[top+r]&&e.x>=x+15&&e.x<x+140?r:-1;};
    for(;;){draw();const e=held&&io.poll?await io.poll(36):await io.input();
      if(!e){if(held){if(held.once)held=null;else opts.give(rows[top+held.r],held.back);}continue;}
      if(e.type==='up'){held=null;continue;}
      if(e.type==='move'){hot=rowAt(e);if(held&&hot!==held.r)held=null;continue;}
      if(e.type==='key'){if(e.key==='Enter'||e.key==='Escape'){S.px.set(under);return;}if(e.key==='ArrowDown')top=Math.min(max(),top+1);if(e.key==='ArrowUp')top=Math.max(0,top-1);continue;}
      if(e.type==='wheel'){top=Math.max(0,Math.min(max(),top+(e.dy>0?1:-1)));continue;}
      if(e.type!=='down')continue;if(e.x>=x+106&&e.x<x+137&&e.y>=y+128&&e.y<y+142){S.px.set(under);return;}
      if(e.x>=x+4&&e.x<x+17&&e.y>=y+10&&e.y<y+116){top=e.y<y+60?Math.max(0,top-1):Math.min(max(),top+1);continue;}   /* the slider: a step each way */
      const r=rowAt(e);if(r<0)continue;hot=r;opts.give(rows[top+r],e.button===2);held=opts.once?null:{r,back:e.button===2};}}
  /* Items: click a pouch to take its item into the hand (the pointer), click the doll to put it on or in a hand, the doll's
     piece comes off into the hand; click a pouch to put the held item back. The original's rule book page 9. */
  equipClick(c,e){const [px,py,cw,ch,cols,rows]=L.pouch;c.pack=c.pack||[];c.equip=c.equip||{};
    const inb=(x,y,w,h)=>e.x>=x&&e.x<x+w&&e.y>=y&&e.y<y+h;const bg=L.bags.findIndex(([x,y])=>inb(x,y,14,15));if(bg>=0){this.bag=bg;return true;}
    if(inb(L.slider[0]-2,L.slider[1]-4,13,L.slider[3]-L.slider[1]+12)){this.bag=Math.max(0,Math.min(3,(this.bag|0)+(e.y<L.slider[1]+(this.bag|0)*16+4?-1:1)));return true;}   /* (ours) a click above the knob goes a pouch up, below it a pouch down */
    if(inb(L.drop[0],L.drop[1],38,16)){if(this.held){this.dropped=(this.dropped||[]);this.dropped.push(this.held);this.held=null;}return true;}
    if(inb(L.use[0],L.use[1],38,16)){if(this.held&&this.onUse){const keep=this.onUse(c,this.held);if(!keep)this.held=null;}return true;}
    if(e.x>=px&&e.x<px+cw*cols&&e.y>=py&&e.y<py+ch*rows){const k=(this.bag|0)*cols*rows+Math.floor((e.x-px)/cw)+cols*Math.floor((e.y-py)/ch);
      while(c.pack.length<k)c.pack.push(null);if(this.held){const was=c.pack[k];c.pack[k]=this.held;this.held=was||null;}else if(c.pack[k]){this.held=c.pack[k];c.pack[k]=null;}return true;}
    const [mx,my]=L.man;if(e.x>=mx&&e.x<mx+98&&e.y>=my&&e.y<my+140){
      if(this.held){const it=this.items.get(this.held),slot=this.slotFor(it,c,e.x<mx+49?'right':'left');if(!slot)return true;const old=c.equip[slot];c.equip[slot]=this.held;this.held=old||null;
        if(it.hands===2&&slot==='right'&&c.equip.left){c.pack.push(c.equip.left);delete c.equip.left;}return true;}
      /* take off: the hand on that side first, then the piece under the pointer by height */
      const y=e.y-my,side=e.x<mx+49?'right':'left';const order=y<30?['head',side]:y<75?[side,'chest','neck']:y<115?['legs',side]:['feet','legs'];
      for(const k of order)if(c.equip[k]){this.held=c.equip[k];delete c.equip[k];return true;}return true;}
    return false;}
  giveBack(c){if(this.held&&c){c.pack=c.pack||[];const k=c.pack.indexOf(null);if(k>=0)c.pack[k]=this.held;else c.pack.push(this.held);}this.held=null;}
  slotFor(it,c,side){if(!it)return null;if(it.kind==='weapon'||it.kind==='shield'||it.kind==='wand'){if(it.kind==='shield'){const w=this.items.get(c.equip.right);return w&&w.hands===2?null:'left';}const w=this.items.get(c.equip.right);if(side==='left'&&!(w&&w.hands===2)&&it.hands!==2)return 'left';return 'right';}
    if(it.kind==='armour'){if(it.slot==='neck')return 'neck';const n=(it.id+' '+it.name).toLowerCase();if(/boot/.test(n))return 'feet';if(/leg/.test(n))return 'legs';if(/cap|coif|helm|hat|casque/.test(n))return 'head';if(/ring\b/.test(n))return null;return 'chest';}
    return null;}
  /* ---------- Create Party ---------- */
  async createParty(party){const io=this.F.io;party=party||[];let active=0;this.tab='skills';this.inGame=false;
    const show=(exitHot)=>{this.drawSheet(party[active],{party,active,exitHot});this.F.show();};
    for(;;){show();const e=await io.input();if(!e)continue;
      if(e.type==='key'&&e.key==='Escape')return party;
      if(e.type!=='down')continue;
      if(e.x>=L.exit[0]&&e.x<L.exit[0]+37&&e.y>=L.exit[1]&&e.y<L.exit[1]+15)return party;
      const tb=L.tabs.find(([,x,y])=>e.x>=x&&e.x<x+34&&e.y>=y&&e.y<y+12);if(tb){this.tab=tb[0];this.scroll=0;continue;}
      const s=Math.floor((e.x-L.slot[0])/L.slot[2]);if(e.y>=L.slot[1]&&e.y<L.slot[1]+26&&s>=0&&s<L.slots&&e.x-L.slot[0]-s*L.slot[2]<28){
        active=s;if(!party[s]){if(s>=(this.C.making.party_size||4)){continue;}show();const c=await this.make([e.x,e.y]);if(c)party[s]=c;}continue;}}}
  /* make one character: Quick (race, gender, archetype, roll) or Detailed (race, gender, statistics, skills, equipment); then the face and the name */
  async make(at){const C=this.C,P=k=>this.popup(...k);
    const how=await this.popup('Create Character',['Quick','Detailed','Exit'],at);if(how<0||how===2)return null;
    const races=C.races||[];const r=await this.popup('Pick A Race',[...races.map(x=>x.name),'Exit'],at);if(r<0||r>=races.length)return null;
    const g=await this.popup('Choose Gender',['Male','Female','Exit'],at);if(g<0||g>1)return null;
    const c=this.fresh(races[r].id,g?'f':'m');const view=()=>{this.drawSheet(c,{noGold:true});this.F.show();};view();
    if(how===0){const A=C.archetypes||[];const a=await this.popup('Archetype',[...A.map(x=>x.name)],[at[0]+120,at[1]]);if(a<0)return null;
      for(;;){this.quickRoll(c,A[a].id);view();const k=await this.popup('Choose:',['Reroll','Accept','Reject'],[at[0]+120,20]);if(k===1)break;if(k!==0)return null;}c.gold=0;}
    else{const M=C.making;let pts=M.detailed_stat_points||25;pts=await this.stats(c,pts,at);c.gold=M.detailed_gold||500;
      /* skills: 100 points, at most 75 in one; Cast spells brings the spells it reaches */
      let sp=M.detailed_skill_points||100;view();await this.list((C.skills||[]).map(k=>({id:k.id,name:k.name,get value(){return c.skills[k.id]|0;}})),{left:()=>sp,
        pick:(row,back)=>{const v=c.skills[row.id]|0;if(back){if(v>0){c.skills[row.id]=v-1;sp++;}}else if(sp>0&&v<(M.skill_most_at_start||75)){c.skills[row.id]=v+1;sp--;}this.learn(c);view();}},at);
      /* equipment: what the shop offers a new character, bought with the 500 crests */
      view();const shop=(this.R.items||[]).filter(i=>i.creation_shop).sort((a,b)=>a.name.localeCompare(b.name));
      await this.list(shop.map(i=>({id:i.id,name:i.name,value:i.cost})),{left:()=>c.gold,pick:(row,back)=>{const it=shop.find(i=>i.id===row.id);
        if(back){const k=c.items.lastIndexOf(it.id);if(k>=0){c.items.splice(k,1);c.gold+=it.cost;}}else if(c.gold>=it.cost&&c.items.length<32){c.items.push(it.id);c.gold-=it.cost;}view();}},at);}
    view();await this.portrait(c,at);view();await this.askName(c);if(!c.name)c.name=races[r].name;
    c.level=1;c.made=true;delete c.base;return c;}
}
const api={Gen,LAYOUT:L};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TSGen=api;
})(typeof self!=='undefined'?self:this);
