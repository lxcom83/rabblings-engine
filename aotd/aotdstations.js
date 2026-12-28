/* Rabblings Engine: Aces of the Deep, the boat's stations as the original draws them: its own screens (SIM/AOD.DYN:
   CONTROL0-2, SCOPE, BINOC, BRIDGE, MAP, TORPEDO, DAMAGE, LOG, LOGOLD, RADIO) in their own palettes, with the world seen
   through the periscope's and the binoculars' glass, the chart's plot, the tubes, the damaged parts, the log and the
   notes drawn over them in the game's own fonts and words. The places of the needles, the plot's colours and the bar of
   tabs along the foot (POPUP.BMP's own tabs) are matched to the original's screens by eye (reading). No DOM: the page
   puts the 320 by 200 picture over the 3D view (aotd/aotdmain.js); node draws it in the tests.

     RabAotdStations.create(A, {words: {menu, damage, parts, misc, sim}}) -> S
       S.draw(name, P, ui) -> {px, pal, clear: Uint8Array (1 where the world shows through)}
       S.hit(name, x, y, P, ui) -> action | null     what a press does: {order, value} | {station} | {menu} | {ui}
       S.STATIONS   the stations in the order of their keys, F1 to F10
     ui: {look (radians), zoom, pan (control room 0..2), chartZoom, menu (an open tab's index), status (the status line)} */
(function(root){
'use strict';
const SH=root.RabAotdShell||require('./aotdshell.js');
const TAU=Math.PI*2,W=320,H=200,clamp=(v,a,b)=>v<a?a:v>b?b:v;
function RabWrap(A,t,w){const out=[];let line='';for(const word of String(t).split(' ')){const n=line?line+' '+word:word;if(SH.measure(A,'sw_log.fnt',n)>w&&line){out.push(line);line='  '+word;}else line=n;}out.push(line);return out;}
const STATIONS=['control','scope','uzo','bridge','chart','torpedo','damage','log','notes','radio'];
/* the captain's log (F8) is the radio room's picture, the patrol's notes (F9) the log's, as the original shows them; the radio's
   own messages (0) the older log's */
const SCR={camera:'bridge',control:['control0','control1','control2'],scope:'scope',uzo:'binoc',bridge:'bridge',chart:'map',torpedo:'torpedo',damage:'damage',log:'radio',notes:'log',radio:'logold'};
const PAL={camera:'clear',control:'control',scope:'scope',uzo:'binoc',bridge:'clear',chart:'map',torpedo:'torpedo',damage:'damage',log:'radio',notes:'log',radio:'logold'};
/* the bar's tabs: POPUP.BMP holds each tab twice (up, pressed); what each opens is ours, in the game's own words where
   SIM/LANGUAGE.TXT has them ("MENU:") */
/* as the original's chart and periscope bar has them (seen in it running): the control room, the crew's voice tubes, the
   telegraph, the compass and rudder, the clock, the depth, and the globe (the chart's other map); the control room's own bar
   is the voice tubes, the stopwatch and the clock. What each holds: the game's MENU: words for the voice tubes; the
   instruments' popups are ours as menus */
const TABS=[{pic:0,id:'control'},{pic:8,id:'crew'},{pic:12,id:'speed'},{pic:14,id:'course'},{pic:16,id:'time'},{pic:18,id:'depth'},{pic:22,id:'map'}];
const TABS_CONTROL=[{pic:8,id:'crew'},{pic:10,id:'watch'},{pic:16,id:'time'}];
const deg=a=>((Math.round(a*180/Math.PI)%360)+360)%360;
function create(A,o){o=o||{};const WD=o.words||{},menuW=WD.menu||[],misc=WD.misc||[];
  const near=(pal,rgb)=>{let best=0,bd=1e9;for(let i=1;i<256;i++){const d=(pal[i*4]-rgb[0])**2+(pal[i*4+1]-rgb[1])**2+(pal[i*4+2]-rgb[2])**2;if(d<bd){bd=d;best=i;}}return best;};
  const inkCache=new Map();const ink=(pal,rgb)=>{const k=pal.byteOffset+':'+rgb.join(',')+':'+pal[30]+pal[300];if(!inkCache.has(k))inkCache.set(k,near(pal,rgb));return inkCache.get(k);};
  const W8=n=>menuW[n]||'';
  /* the tabs' menus: the game's own words by their place in MENU: (reading), ours where it has none */
  const MENUS={depth:[[W8(10),'surface'],[W8(8),'periscope'],[W8(9),'crash'],[W8(11),'blow'],['30 m',30],['60 m',60],['100 m',100],['150 m',150]],
    speed:[['Flank','flank'],['Full','full'],['2/3','2/3'],['1/3','1/3'],['Stop','stop'],['Back','back']],
    course:[['<< 10','l10'],['10 >>','r10'],['Hard port','hl'],['Hard stbd','hr'],['Amidships','mid']],
    time:[['x1',1],['Faster',2],['Slower',-2]],
    attack:[['Lock target','lock'],['Fire','fire'],['Fire stern','stern'],['Deck gun','gun'],['Unman gun','unman'],['Silent','silent']],
    report:[[W8(28)||'Status Report','status'],[W8(12)||'Damage Report','damage'],[W8(16)||'Battery Level','battery'],[W8(17)||'Fuel Level','fuel'],[W8(13)||'Oxygen Remaining','air'],[W8(24)||'Report Contacts','contacts']],
    sound:[['Listen','listen']],
    crew:[[W8(0)||'Chief Engineer',{sub:'depth'}],[W8(1)||'Engine Room',{sub:'engine'}],[W8(2)||'Sound Room',{sub:'sound'}],[W8(3)||'Torpedo Room',{sub:'torpedoes'}],[W8(4)||'Watch Officer',{sub:'attack'}],[W8(5)||'All Stations',{sub:'report'}],[W8(6)||'Radio Room',{sub:'radio'}]],
    engine:[['Flank','flank'],['Full','full'],['2/3','2/3'],['1/3','1/3'],['Stop','stop'],[W8(14)||'Battery Level','battery'],[W8(15)||'Fuel Level','fuel']],
    torpedoes:[['Fire','fire'],['Fire stern','stern'],['Torpedo room','torpedo']],
    radio:[['Radio room','radio'],[W8(27)||'Status Report','status']],
    watch:[['Start','start'],['Stop','stop']],
    map:[['Zoom out','out'],['Zoom in','in']],
    stations:[['Control','control'],['Periscope','scope'],['UZO','uzo'],['Bridge','bridge'],['Chart','chart'],['Torpedoes','torpedo'],['Damage','damage'],['Log','log'],['Notes','notes'],['Radio','radio']]};
  const tabX=i=>13+i*42,tabsOf=name=>name==='control'?TABS_CONTROL:TABS,cx0=name=>name==='control'?(W-3*42)>>1:13,tx=(name,i)=>cx0(name)+i*42;
  function bar(px,pal,ui,name){const P=A.pics('popup.bmp');if(!P)return;const TB=tabsOf(name);TB.forEach((t,i)=>{const p=P[t.pic+(ui.menu===i?1:0)];if(p)SH.blit(px,p,tx(name,i),H-p.h-1);});
    if(ui.menu>=0&&ui.menu<TB.length&&MENUS[ui.sub||TB[ui.menu].id]){const L=MENUS[ui.sub||TB[ui.menu].id],x=(W-90)>>1,h=L.length*10+4,y=H-16-h,bg=ink(pal,[168,168,190]),fg=ink(pal,[30,30,50]),hi=ink(pal,[230,230,245]);
      SH.rect(px,x,y,90,h,bg);SH.ring(px,x,y,90,h,[hi,hi,fg,fg]);L.forEach(([w],k)=>SH.text(A,px,'sw_sml4.fnt',w,x+((90-SH.measure(A,'sw_sml4.fnt',w))>>1),y+3+k*10,[0,hi,fg,fg]));   /* centred on the screen, each line centred, as the original's */}}
  /* the status line as the original prints it (Ctrl+I): "Course 025 Speed 11 Depth 000 DUK 999 Comp 0008x, 0008x", in one
     green line in the control room, in two red lines over the chart (seen in it running) */
  function status(px,pal,P,ui,name){if(!ui.status)return;const s=P.status(),c=name==='control'?ink(pal,[80,220,80]):ink(pal,[220,20,20]),z=(v,n)=>String(Math.max(0,Math.round(v||0))).padStart(n,'0');
    const a='Course '+z(s.course,3)+' Speed '+z(s.kn,2)+' Depth '+z(s.depth,3),b='DUK '+(s.duk===null?'999':z(s.duk,3))+' Comp '+z(s.speed,4)+'x, '+z(ui.want||s.speed,4)+'x';
    if(name==='chart'){SH.text(A,px,'sw_sml4.fnt',a,10,4,[0,c,c,c]);SH.text(A,px,'sw_sml4.fnt',b,10,12,[0,c,c,c]);}else SH.text(A,px,'sw_sml4.fnt',a+' '+b,8,1,[0,c,c,c]);}
  const words=(px,t,x,y,c,font)=>SH.text(A,px,font||'sw_sml4.fnt',t,x,y,[0,c,c,c]);
  function line(px,x0,y0,x1,y1,c){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let k=0;k<=n;k++){const x=Math.round(x0+(x1-x0)*k/n),y=Math.round(y0+(y1-y0)*k/n);if(x>=0&&y>=0&&x<W&&y<H)px[y*W+x]=c;}}
  function needle(px,cx,cy,r,a,c){line(px,cx,cy,cx+Math.sin(a)*r,cy-Math.cos(a)*r,c);}
  function circle(px,cx,cy,r,c,clip){const n=Math.max(16,Math.round(r*6));for(let k=0;k<n;k++){const a=k/n*TAU,x=Math.round(cx+Math.cos(a)*r),y=Math.round(cy+Math.sin(a)*r);if(!clip||x>=clip[0]&&y>=clip[1]&&x<clip[2]&&y<clip[3])if(x>=0&&y>=0&&x<W&&y<H)px[y*W+x]=c;}}
  const CHART=[5,5,250,186];
  function draw(name,P,ui){ui=ui||{};const B=P.world.boat,WW=P.world;let scr=SCR[name];if(Array.isArray(scr))scr=scr[clamp(ui.pan===undefined?2:ui.pan,0,2)];
    const S=A.scr(scr),pal=A.pal(PAL[name])||A.pal('clear')||new Uint8Array(1024),px=new Uint8Array(W*H),clear=new Uint8Array(W*H);if(S)px.set(S.px);
    const white=ink(pal,[235,235,235]),dark=ink(pal,[20,20,24]),red=ink(pal,[210,30,30]),yel=ink(pal,[240,230,60]),grn=ink(pal,[40,200,60]),ink2=ink(pal,[40,40,70]);
    if(name==='scope'||name==='uzo'){/* the glass: the screen's own black inside its rims (reading: colour 0) */
      const box=name==='scope'?[150,10,315,145]:[110,30,312,150];for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++)if(px[y*W+x]===0)clear[y*W+x]=1;
      const cx=name==='scope'?229:212,cy=name==='scope'?78:85;
      for(let x=box[0];x<box[2];x++)if(clear[cy*W+x])px[cy*W+x]=dark,clear[cy*W+x]=0;for(let y=box[1];y<box[3];y++)if(clear[y*W+cx])px[y*W+cx]=dark,clear[y*W+cx]=0;
      for(let k=-6;k<=6;k++){const x=cx+k*12;for(let j=-2;j<=2;j++){const i=(cy+j)*W+x;if(clear[i]){px[i]=dark;clear[i]=0;}}}
      const brg=deg(B.heading+(ui.look||0));words(px,String(brg).padStart(3,'0'),cx-8,name==='scope'?132:141,name==='scope'?white:white);
      if(name==='scope'){words(px,ui.zoom>3?'6x':'1.5x',8,ui.zoom>3?104:120,yel);if(!B.scope.up&&!B.surfaced){for(let i=0;i<W*H;i++)if(clear[i]){clear[i]=0;px[i]=dark;}words(px,'Scope down',190,70,white);}}
      if(WW.tdc.id){const e=WW.tdc.estimate(B);if(e)words(px,'R '+Math.round(e.range)+' m',box[0]+8,box[1]+4,yel);}}
    if(name==='camera'){/* the torpedo camera (the original's F10): the world alone */px.fill(0);clear.fill(1);}
    if(name==='bridge'){/* the open bridge (F4): the world itself, as the original shows it, with no picture over it (reading) */px.fill(0);clear.fill(1);}
    if(name==='control'){const p=clamp(ui.pan===undefined?2:ui.pan,0,2);
      if(p===2){/* the original's F1 is CONTROL2 (matched on its screen) with the periscope's tube in front, as the original's control room has it (ours: drawn to match its picture, which
           is in none of the game's pictures: the program draws it): two rails, the shaded tube, its cap and its collar */
        const G=v=>ink(pal,[v,v,Math.max(0,v-8)]),rail=G(4),cap=G(28),col=G(10),sh=[56,72,96,118,140,150,146,132,118,104,92,82,72,64,58];
        for(let y=0;y<186;y++){px[y*W+145]=rail;px[y*W+177]=rail;}
        for(let y=19;y<176;y++)for(let x=150;x<174;x++)px[y*W+x]=G(sh[Math.min(sh.length-1,Math.floor((x-150)/24*sh.length))]+((y*7+x*3)%5===0?6:0));
        for(let y=0;y<19;y++)for(let x=148;x<176;x++)px[y*W+x]=y>15?G(48):cap;for(let y=176;y<186;y++)for(let x=146;x<177;x++)px[y*W+x]=col;
        /* the depth gauge (0 to 250 m round its face), the small ones: speed and the battery (reading: their places) */
        needle(px,285,55,22,-2.4+clamp((B.depth-B.spec.draft)/250,0,1)*4.8,dark);needle(px,230,66,9,-2.4+clamp(B.kn/18,0,1)*4.8,dark);needle(px,232,87,8,-2.4+clamp(B.battery,0,1)*2.4,dark);needle(px,195,86,11,B.heading,dark);}}
    if(name==='chart')chart(px,pal,P,ui,{white,dark,red,yel,grn,ink2});
    if(name==='torpedo')tubes(px,pal,P,ui,{white,dark,red,yel,grn,ink2});
    if(name==='damage'){const L=P.damage.parts.filter(p=>p.damage>0).sort((a,b)=>b.damage-a.damage),sev=[misc[25]||'MINOR',misc[26]||'MODERATE',misc[27]||'SERIOUS',misc[28]||'CRITICAL'];
      SH.rect(px,8,8,186,Math.max(14,12+L.length*10),ink(pal,[235,230,225]));words(px,misc[24]||'Damage severity',12,10,ink2);
      if(!L.length)words(px,'-',12,22,ink2);L.slice(0,14).forEach((p,k)=>{words(px,(p.name||p.id).slice(0,28),12,22+k*10,ink2);words(px,sev[P.damage.severity(p)],150,22+k*10,p.damage>=50?red:ink2);});}
    if(name==='log'||name==='radio'){const L=P.log.filter(l=>name==='radio'?l.kind==='radio':true),c=ink(pal,name==='log'?[40,40,50]:[30,30,40]),x0=name==='log'?58:116,w=name==='log'?120:180,rows=[];
      for(const l of L){const h=Math.floor(l.hour),m=Math.floor((l.hour-h)*60);for(const t of RabWrap(A,(String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+' '+l.text),w))rows.push(t);}
      if(!rows.length)words(px,misc[143]||'No log entries.',x0+12,175,c,'sw_log.fnt');rows.slice(-15).forEach((t,k)=>words(px,t,x0,22+k*10,c,'sw_log.fnt'));}
    if(name==='notes'){const c=ink(pal,[30,30,40]),N=o.notes?o.notes(P):[];N.forEach((l,k)=>{if(Array.isArray(l)){words(px,l[0],56,56+k*11,c,'sw_log.fnt');words(px,l[1],266-SH.measure(A,'sw_log.fnt',l[1]),56+k*11,c,'sw_log.fnt');}else words(px,l,56,56+k*11,c,'sw_log.fnt');});}
    status(px,pal,P,ui,name);bar(px,pal,ui,name);
    if(ui.toast){const tw=Math.min(300,SH.measure(A,'sw_sml4.fnt',ui.toast)+8);SH.rect(px,(W-tw)>>1,12,tw,11,dark);words(px,ui.toast,((W-tw)>>1)+4,13,white);}
    for(let i=0;i<W*H;i++)if(clear[i]&&px[i]!==0)clear[i]=0;
    return {px,pal,clear};}
  /* ---- the chart: the plot around the boat (the tactical world), or the game's own chart of the ocean (a war patrol) */
  function chart(px,pal,P,ui,c){const [x0,y0,x1,y1]=CHART,B=P.world.boat,WW=P.world,cx=(x0+x1)>>1,cy=(y0+y1)>>1,z=ui.chartZoom===undefined?4:ui.chartZoom;
    if(z>=5&&o.chartPx&&P.lat){/* the game's chart: 2240 by 1400, its own codes in our colours (docs/AOTD-FORMATS.md) */
      const C=o.chartPx(),Ra=root.RabAotd,[bx,by]=Ra.project(P.lat,P.lon),k=z===5?1:.5;const sea=[ink(pal,[60,110,170]),ink(pal,[80,140,195]),ink(pal,[105,165,210])],land=ink(pal,[150,140,100]),ice=white(pal);
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const qx=Math.round(bx+(x-cx)/k),qy=Math.round(by+(y-cy)/k);if(qx<0||qy<0||qx>=C.w||qy>=C.h)continue;const v=C.px[qy*C.w+qx];
        px[y*W+x]=Ra.CHART_LAND.includes(v)?land:v===Ra.CHART_ICE?ice:sea[Math.min(2,Ra.CHART_SEA.indexOf(v)>3?2:Ra.CHART_SEA.indexOf(v)>1?1:0)];}
      for(const g of (o.G&&o.G.grid)||[]){const [gx,gy]=Ra.project(g.lat,g.lon),sx=Math.round(cx+(gx-bx)*k),sy=Math.round(cy+(gy-by)*k);if(sx>x0&&sx<x1-12&&sy>y0&&sy<y1-8)words(px,g.name,sx+1,sy+1,c.ink2);}
      if(P.mission&&P.mission.orders&&P.mission.orders.centre){const [ox,oy]=Ra.project(...P.mission.orders.centre);circle(px,cx+(ox-bx)*k,cy+(oy-by)*k,6,c.red,[x0,y0,x1,y1]);}
      line(px,cx-3,cy,cx+3,cy,c.yel);line(px,cx,cy-3,cx,cy+3,c.yel);words(px,(P.lat>=0?'N ':'S ')+P.lat.toFixed(1)+'  '+(P.lon<0?'W ':'E ')+Math.abs(P.lon).toFixed(1),x0+4,y1-12,c.white);}
    else{const m=[1500,4000,10000,24400,48800][z]||48800,k=(x1-x0)/2/m,to=(x,y)=>[Math.round(cx+(x-B.x)*k),Math.round(cy+(y-B.z)*k)],inC=(x,y)=>x>x0&&y>y0&&x<x1&&y<y1;
      circle(px,cx,cy,28000*k*WW.vis,c.red,[x0,y0,x1,y1]);   /* the original's red ring: 28 km in clear weather (reading, matched on its chart) */
      for(const t of WW.torps){if(t.done)continue;const [a,b]=to(t.x,t.z);if(inC(a,b))line(px,a,b,a-Math.round(Math.sin(t.heading)*4),b+Math.round(Math.cos(t.heading)*4),c.white);}
      for(const s of WW.ships){if(s.gone)continue;let cn=WW.contacts.get(s.id);const det=P.chartDetail||'contacts';if(!cn&&det!=='sight'&&(det==='all'||det==='convoy'&&s.kind!=='escort')&&(WW.contacts.has('convoy')||P.mission&&P.mission.kind!=='patrol')&&Math.hypot(s.x-B.x,s.z-B.z)<60000)cn={via:'sight'};   /* the Combat Level's chart detail (sea.yaml combat_level.chart): all plots the escorts too, sight only what is seen */   /* a reported convoy is plotted whole, as the original plots it (reading) */
        if(!cn)continue;if(cn.via==='sight'){const [a,b]=to(s.x,s.z);if(inC(a,b)){/* a ship as a short stroke along her heading, white, as the original plots her; the target yellow */const col=s.id===WW.tdc.id?c.yel:c.white,L=Math.max(2,Math.min(5,s.length*k*2));line(px,a-Math.round(Math.sin(s.heading)*L/2),b+Math.round(Math.cos(s.heading)*L/2),a+Math.round(Math.sin(s.heading)*L/2),b-Math.round(Math.cos(s.heading)*L/2),col);}}
        else if(det!=='sight'){line(px,cx,cy,Math.round(cx+Math.sin(cn.bearing)*80),Math.round(cy-Math.cos(cn.bearing)*80),c.grn);}}
      for(const p of WW.planes){const [a,b]=to(p.x,p.z);if(inC(a,b))words(px,'+',a-2,b-4,c.red);}
      line(px,cx-2,cy,cx+2,cy,c.dark);line(px,cx,cy-2,cx,cy+2,c.dark);
      {const bl=[1000,2000,5000,10000,20000,50000].reduce((a,v)=>v*k<=60?v:a,1000),w=Math.round(bl*k);line(px,x0+13,y1-30,x0+13+w,y1-30,c.dark);line(px,x0+13,y1-32,x0+13,y1-28,c.dark);line(px,x0+13+w,y1-32,x0+13+w,y1-28,c.dark);words(px,bl+' M',x0+18,y1-27,c.dark);}}
    /* the panel: U-BOAT speed, course, depth; TARGET speed, course, range (the TDC's estimate) */
    /* the labels (LANGUAGE.TXT's own words) and the figures in counter cells, 7 pixels a cell, as the original draws them
       (placed and coloured from its chart screen) */
    const s=P.status(),mw=(o.words&&o.words.misc)||[],lab=(i,d)=>mw[i]||d,K={C:ink(pal,[105,105,130]),B:ink(pal,[154,154,178]),D:ink(pal,[121,121,150]),E:ink(pal,[134,134,158]),H:ink(pal,[81,81,101]),F:ink(pal,[60,60,85])};
    const counter=(X,Y,n,v)=>{const t=v===null||v===undefined?'':String(Math.max(0,Math.round(v))).slice(-n).padStart(n,' ');
      for(let k=0;k<n;k++){const x0=X+k*7;for(let y=Y;y<=Y+8;y++)for(let x=x0;x<x0+7;x++){const col=y===Y+8?K.F:x===x0?K.C:y===Y?K.B:y===Y+7?K.H:(x===x0+1||x===x0+6)?K.D:K.E;px[y*W+x]=col;}
        if(t[k]&&t[k]!==' ')words(px,t[k],x0+2,Y+1,K.F,F46);}};
    const F46=A.font('4x6.fnt')?'4x6.fnt':undefined,LB=(t,x,y)=>words(px,t,x,y,K.F,F46);   /* the simulator's own small font (SIM/4X6.FNT) */
    LB(lab(43,'U-BOAT'),270,36);LB(lab(44,'SPEED'),258,45);LB(lab(45,'COURSE'),258,63);LB(lab(46,'DEPTH'),258,81);
    LB(lab(47,'TARGET'),270,108);LB(lab(44,'SPEED'),258,118);LB(lab(45,'COURSE'),258,136);LB(lab(48,'RANGE'),258,154);
    counter(285,51,3,B.kn);counter(285,69,3,s.course);counter(285,87,3,s.depth);
    const e=WW.tdc.id?WW.tdc.estimate(B):null;counter(285,124,3,e?e.speed/0.5144:null);counter(285,142,3,e?deg(e.course):null);counter(271,160,5,e?e.range:null);}
  const white=pal=>ink(pal,[240,240,240]);
  /* ---- the torpedo room: the tubes and what is in them, the reloads, and the two kinds the boat carries */
  function tubes(px,pal,P,ui,c){const WW=P.world,TT=WW.TYPES;const bow=WW.tubes.filter(t=>t.bow),st=WW.tubes.filter(t=>!t.bow);
    const box=(x,y,t)=>{SH.rect(px,x,y,34,6,c.dark);SH.ring(px,x,y,34,6,[c.grn,c.grn,c.grn,c.grn]);if(t.load)SH.rect(px,x+2,y+2,30*(1),2,TT[t.load]&&TT[t.load].wake?c.white:c.yel);else if(t.reload>0)SH.rect(px,x+2,y+2,Math.round(30*t.reload/WW.reloadTime),2,c.red);};
    bow.forEach((t,k)=>box(198,44+k*8,t));st.forEach((t,k)=>box(16,44+k*8,t));
    const kinds=Object.keys(Object.assign({},WW.stock.bow,WW.stock.stern));kinds.slice(0,2).forEach((k,i)=>{const T=TT[k]||{},x=i?158:80,y=112;
      words(px,'Type: '+k,x+4,y,c.ink2);(T.settings||[]).slice(-1).forEach(s=>{words(px,'Range: '+s.range+' m',x+4,y+10,c.ink2);words(px,'Speed: '+s.kn+' kt',x+4,y+20,c.ink2);});
      words(px,'Bow '+((WW.stock.bow[k])|0)+', stern '+((WW.stock.stern[k])|0),x+4,y+30,c.ink2);if(WW.set.type===k)SH.ring(px,x,y-2,74,68,[c.yel,c.yel,c.yel,c.yel]);});}
  function hit(name,x,y,P,ui){ui=ui||{};
    const TB=tabsOf(name);
    if(y>=H-16){const i=Math.floor((x-cx0(name))/42);if(i>=0&&i<TB.length){if(TB[i].id==='control')return {pick:'stations',value:'control',menu:-1,ui:{sub:null}};return {menu:ui.menu===i?-1:i,ui:{sub:null}};}}
    if(ui.menu>=0&&ui.menu<TB.length){const id=ui.sub||TB[ui.menu].id,L=MENUS[id];if(!L)return {menu:-1,ui:{sub:null}};const mx=(W-90)>>1,h=L.length*10+4,my=H-16-h;
      if(x>=mx&&x<mx+90&&y>=my&&y<my+h){const k=Math.floor((y-my-3)/10),it=L[clamp(k,0,L.length-1)];if(it[1]&&it[1].sub)return {ui:{sub:it[1].sub}};return {pick:id,value:it[1],menu:-1,ui:{sub:null}};}return {menu:-1,ui:{sub:null}};}
    if(name==='scope'&&x<40&&y>95&&y<130)return {ui:{zoom:y<114?6:1.5}};
    if(name==='scope'&&x>=40&&x<80&&y>100&&y<140)return {order:'scope',value:!P.world.boat.orders.scope};
    if(name==='chart'){if(x>=258&&x<278&&y<24)return {ui:{chartZoom:Math.max(0,(ui.chartZoom===undefined?4:ui.chartZoom)-1)}};if(x>=280&&x<302&&y<24)return {ui:{chartZoom:Math.min(6,(ui.chartZoom===undefined?4:ui.chartZoom)+1)}};
      const [x0,y0,x1,y1]=CHART;if(x>x0&&x<x1&&y>y0&&y<y1)return {order:'course',value:(Math.atan2(x-((x0+x1)>>1),-(y-((y0+y1)>>1)))+TAU)%TAU};}
    if(name==='torpedo'){if(y>=108&&y<182){if(x>=80&&x<155)return {torp:0};if(x>=158&&x<232)return {torp:1};}}
    if(name==='control'){if(x<24)return {ui:{pan:Math.max(0,(ui.pan===undefined?2:ui.pan)-1)}};if(x>W-24)return {ui:{pan:Math.min(2,(ui.pan===undefined?2:ui.pan)+1)}};}
    return null;}
  return {draw,hit,STATIONS,TABS,TABS_CONTROL,MENUS};}
const api={create,STATIONS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdStations=api;
})(typeof window!=='undefined'?window:globalThis);
