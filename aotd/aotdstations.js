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
const MONS=['JAN','FEB','MAR','APR','MAI','JUN','JUL','AUG','SEP','OKT','NOV','DEZ'],   /* the F8 page's dates in the German months' short forms, as the simulator writes them (seen in DOSBox, round 14: "06 DEZ 39") */
  TAU=Math.PI*2,W=320,H=200,clamp=(v,a,b)=>v<a?a:v>b?b:v;
function RabWrap(A,t,w,f){f=f||'sw_log.fnt';const out=[];let line='';for(const word of String(t).split(' ')){const n=line?line+' '+word:word;if(SH.measure(A,f,n)>w&&line){out.push(line);line='  '+word;}else line=n;}out.push(line);return out;}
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
   instruments open as the original's popups (INSTR below), the menus kept for a copy without their pictures */
const TABS=[{pic:0,id:'control'},{pic:8,id:'crew'},{pic:12,id:'speed'},{pic:14,id:'course'},{pic:16,id:'time'},{pic:18,id:'depth'},{pic:22,id:'map'}];
/* each control room's dials (centre x, y, needle length): depth, speed, battery, course; placed by eye on the original's screens (each room seen running in DOSBox) */
const DIALS_AT=[[[259,66,21],[222,67,7],[229,89,6],[194,86,10]],[[287,70,22],[230,67,7],[232,87,6],[195,85,10]],[[285,55,22],[230,66,9],[232,87,8],[195,86,11]]];
const TABS_CONTROL=[{pic:8,id:'crew'},{pic:10,id:'watch'},{pic:16,id:'time'}];
/* each station's own bar, as seen in DOSBox (POPUP.BMP's pictures: 0 the stations, 2 the binoculars, 4 the deck gun, 6 a torpedo, 8 the voice tubes,
   10 the stopwatch, 12 the telegraph, 14 the compass, 16 the clock, 18 depth, 20 the radio, 22 the globe), centred on the screen */
const TAB_OF={0:'control',2:'uzo',4:'gun',6:'torpedoes',8:'crew',10:'watch',12:'speed',14:'course',16:'time',18:'depth',20:'radio',22:'map'};
const STATION_TABS={control:[8,10,16],scope:[0,6,8,10,12,14,18],uzo:[4,6,8,10,12,14,18],bridge:[0,2,8,10,12,14,16],chart:[0,8,12,14,16,18,22],torpedo:[0,8,12,14,16,18],
  damage:[0,8,10,16,18],log:[0,8,16,18,20],notes:[0,8,10,16,20]};
/* a tab's menu box: centred on the screen above the bar; the radio's as measured in DOSBox (round 15: 84 by 66 at 122,117, its own greys) */
const menuBox=(id,L)=>id==='radio'?{x:122,y:117,w:84,h:65,bg:[134,134,158],ring:[[174,174,199],[105,105,130],[60,60,85],[105,105,130]],ring2:[[154,154,178],[121,121,150],[81,81,101],[121,121,150]],ink:[[154,154,178],[97,97,121],[60,60,85]],dy:2}:{x:(320-90)>>1,w:90,h:L.length*10+4,y:200-16-(L.length*10+4),bg:[168,168,190]};
const tabsFor=name=>(STATION_TABS[name]||STATION_TABS.chart).map(pic=>({pic,id:TAB_OF[pic]}));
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
    crew:[[W8(0)||'Chief Engineer',{sub:'depth'}],[W8(1)||'Engine Room',{sub:'engine'}],[W8(2)||'Sound Room',{sub:'sound'}],[W8(3)||'Torpedo Room',{sub:'torpedoes'}],[W8(4)||'Watch Officer',{sub:'attack'}],[W8(5)||'All Stations',{sub:'report'}],[W8(6)||'Radio Room','radio']],   /* the Radio Room straight to the F8 page, no menu first (as the original, round 13) */
    engine:[['Flank','flank'],['Full','full'],['2/3','2/3'],['1/3','1/3'],['Stop','stop'],[W8(14)||'Battery Level','battery'],[W8(15)||'Fuel Level','fuel']],
    torpedoes:[['Fire','fire'],['Fire stern','stern'],['Torpedo room','torpedo']],
    radio:[[W8(27)||'Status report',{radio:0}],[W8(28)||'Ask for orders',{radio:1}],[W8(29)||'Contact report',{radio:2}],[W8(30)||'Results so far',{radio:3}],[W8(31)||'Distress call',{radio:4}],[W8(32)||'Ask for an escort',{radio:5}]],   /* the radio tab's menu: the program's six messages (0x24D36 menu 0x78F10 -> 0x35ABC) */
    watch:[['Start','start'],['Stop','stop']],
    gun:[['Deck gun','gun'],['Unman gun','unman']],
    map:[['Zoom out','out'],['Zoom in','in']],
    stations:[['Control','control'],['Periscope','scope'],['UZO','uzo'],['Bridge','bridge'],['Chart','chart'],['Torpedoes','torpedo'],['Damage','damage'],['Log','log'],['Notes','notes'],['Radio','radio']]};
  const tabX=i=>13+i*42,tabsOf=tabsFor,cx0=name=>(W-tabsFor(name).length*42)>>1,tx=(name,i)=>cx0(name)+i*42;
  /* the instruments' popups, as the original opens them from the bar (seen in it running: the telegraph and speed at 40,70
     over the chart; the clock at 8,20): SPEEDIND, HEADIND, DEPTHIND (192 by 90) and CLOCK (96 by 103) from SIM/AOD.DYN,
     with their needles drawn over them; a press on a dial gives the order (the dials' centres and scales: placed by eye on
     the pictures, reading) */
  const INSTR={speed:{pic:'speedind.bmp',x:40,y:70},course:{pic:'headind.bmp',x:40,y:70},depth:{pic:'depthind.bmp',x:40,y:70},time:{pic:'clock.bmp',x:8,y:20}};
  const DIAL={tele:[52,43,38],speedo:[145,44,34],compass:[52,44,38],rudder:[146,44,36],depth:[53,40,38],incl:[144,43,30],clock:[47,33,30],slower:[13,85,10],faster:[80,85,10]};
  const TELE=[['flank',20,90],['full',90,140],['2/3',140,180],['1/3',180,225],['stop',225,270],['back',270,380]];
  const teleAngle=v=>{const t=TELE.find(q=>q[0]===v)||TELE[4];return ((t[1]+t[2])/2)*Math.PI/180;};
  function instrument(px,pal,P,id){const I=INSTR[id],pic=A.pics(I.pic);if(!pic||!pic[0])return false;SH.blit(px,pic[0],I.x,I.y);const B=P.world.boat,red=ink(pal,[200,20,10]),dk=ink(pal,[40,30,30]);
    const nd=(d,a,c,k)=>needle(px,I.x+DIAL[d][0],I.y+DIAL[d][1],DIAL[d][2]*(k||.85),a,c);const D2=Math.PI/180;
    if(id==='speed'){nd('tele',teleAngle(B.orders.telegraph),dk,.8);nd('speedo',(-132+11.8*clamp(Math.abs(B.kn),0,22))*D2,red);}
    if(id==='course'){nd('compass',B.heading,red);nd('rudder',clamp(B.rudder,-1,1)*60*D2,red);}
    if(id==='depth'){nd('depth',(-140+clamp(B.depth-B.spec.draft,0,260)*280/260)*D2,red);nd('incl',clamp(B.pitch||0,-.5,.5)*2.4,red);}
    if(id==='time'){const h=P.world.hour||0;if(h>=12&&pic[1])SH.blit(px,pic[1],I.x+DIAL.clock[0]-(pic[1].w>>1),I.y+DIAL.clock[1]-(pic[1].h>>1)+1);   /* the afternoon's ring of 13 to 24 (CLOCK.BMP's second picture), as the original shows it */
      nd('clock',(h%12)/12*TAU,red,.55);nd('clock',(h%1)*TAU,red,.85);const t=(P.speed|0)+'x';{const c=ink(pal,[60,60,85]);SH.text(A,px,'sw_sml4.fnt',t,I.x+48-(SH.measure(A,'sw_sml4.fnt',t)>>1),I.y+82,[0,c,c,c]);}}
    return true;}
  /* the crew's report as the original shows it (seen in it running: the contact-broken report): the speaker's face (SIM's
     FACES.BMP, two to each of the nine crew in LANGUAGE.TXT's CREW: order) at 15,121, a band across the screen and the words'
     box over it, 40 to 280 by 128 to 170, the words in the small font. Who speaks for what: ours (by the report's words) */
  const CREW_FACE={second:0,navigator:1,chief:2,sound:3,radio:4,electric:5,diesel:6,first:7,torpedo:8};
  const crewName=i=>(WD.crew&&WD.crew[i])||['Second Watch Officer','Navigator','Chief Engineer','Sound Man','Radio Mate','Electric engine mate','Diesel engine mate','First Watch Officer','Torpedo mate'][i]||'';
  function faceFor(text,kind){const t=String(text||'');if(kind==='radio')return CREW_FACE.sound;   /* a radio message: the Sound Man's popup (seen in DOSBox, round 13) */if(kind==='damage'||/water|hull|pump|damaged|leak|depth|rammed|hit!/i.test(t))return CREW_FACE.chief;
    if(/hydrophone|screws|audible|Contact bearing|No contacts/i.test(t))return CREW_FACE.sound;if(/torpedo|tube|Dud/i.test(t))return CREW_FACE.torpedo;if(/batter/i.test(t))return CREW_FACE.electric;
    if(/fuel|diesel/i.test(t))return CREW_FACE.diesel;if(/course|aground|patrol area|Destination|too deep/i.test(t))return CREW_FACE.navigator;if(/Smoke|Escort|sighted|spotted|Plane|Aircraft|radar/i.test(t))return CREW_FACE.first;return CREW_FACE.first;}   /* seen: the first watch officer reports a plane, the navigator "We are too deep sir." */
  function report(px,pal,R){const F=A.pics('faces.bmp'),c=v=>ink(pal,v),fill=c([121,121,150]),lite=c([174,174,199]),lite2=c([154,154,178]),dk=c([60,60,85]),dk2=c([81,81,101]),boxc=c([134,134,158]);
    const f=F&&F[(R.face|0)*2+(R.talk?1:0)],rows=[];const wrapW=R.title?220:200;for(const part of String(R.text).split('\n')){let ln='';for(const w of part.split(' ')){if(!w&&!ln)continue;const n=ln?ln+' '+w:w;if(SH.measure(A,'sw_sml4.fnt',n)>wrapW&&ln){rows.push(ln);ln=w;}else ln=n;}if(ln)rows.push(ln);}   /* a double space kept (seen: 'AN46  -- BdU') */
    const hline=(y,col,x0,x1)=>{for(let x=x0||0;x<(x1||W);x++)px[y*W+x]=col;};
    if(R.title){/* a crew member's report (seen in it running: "First Watch Officer" over "Plane spotted!  Bearing 89!"): the band 127 to 164, his
         title centred, the words in a sunk strip 5 to 315 by 143 to 158 beside his face */
      /* more lines (a radio message's own lines, seen in DOSBox round 14: three lines make the band 117 to 174) grow it 10 a line,
         half up and half down, the face kept where it was */
      const L3=rows.slice(0,3),extra=Math.max(0,L3.length-1)*10,e=extra>>1,top=127-e;SH.rect(px,0,top,W,38+extra,boxc);hline(top,lite);hline(top+1,lite2);hline(142-e,dk);hline(143-e,dk2);hline(158+e,lite2);hline(159+e,lite);hline(163+e,dk2);hline(164+e,dk);
      SH.rect(px,5,144-e,310,14+extra,fill);const tw=SH.measure(A,'sw_sml4.fnt',R.title);SH.text(A,px,'sw_sml4.fnt',R.title,160-(tw>>1),130-e,[0,dk,dk,lite2]);
      /* the band's and the strip's sides (measured, round 14): x 0 and 319 the dark edge, 1 and 318 the band's fill, 5 and 314 the strip's frame */
      const edge=c([105,105,130]);for(let y=top+1;y<164+e;y++){px[y*W]=edge;px[y*W+319]=edge;}for(let y=top+2;y<163+e;y++){px[y*W+1]=fill;px[y*W+318]=fill;}px[(top+1)*W+1]=lite2;px[(top+1)*W+318]=lite2;for(let y=143-e;y<159+e;y++){px[y*W+5]=edge;px[y*W+314]=edge;}
      L3.forEach((t,k)=>SH.text(A,px,'sw_sml4.fnt',t,86,145-e+k*10,[0,dk,dk,lite2]));if(f)SH.blit(px,f,15,122);return;}   /* words from x 86, the face at 15,122 (measured, round 14) */
    /* the mission's end (as seen in the original): the band, the face, the words in a raised box 40 to 280; the boat lost (Game Over),
       the raised box alone, 42 to 253 by 131 to 170, over the red screen (seen in DOSBox) */
    if(R.lost){SH.rect(px,42,131,212,40,boxc);hline(131,lite,42,254);hline(170,dk,42,254);for(let y=131;y<171;y++){px[y*W+42]=lite;px[y*W+253]=dk;}
      const rr=[];rr.gameWord=(((o.words&&o.words.odd)||[])[9]||'Game Over.').split(' ')[0];let l2='';for(const w of String(R.text).split(' ').filter(Boolean)){const n=l2?l2+' '+w:w;if((SH.measure(A,'sw_sml4.fnt',n)>200||w===rr.gameWord&&/[.!]$/.test(l2))&&l2){rr.push(l2);l2=w;}else l2=n;}if(l2)rr.push(l2);
      rr.slice(0,3).forEach((t,k)=>SH.text(A,px,'sw_sml4.fnt',t.trim(),52,140+k*10,[0,dk,dk,lite2]));return;}
    SH.rect(px,0,129,W,34,fill);hline(128,lite2);hline(142,dk);hline(163,dk);
    if(f)SH.blit(px,f,15,121);
    SH.rect(px,40,128,240,42,boxc);hline(128,lite,40,280);hline(169,dk,40,280);for(let y=128;y<170;y++){px[y*W+40]=lite;px[y*W+279]=dk;}
    rows.slice(0,3).forEach((t,k)=>SH.text(A,px,'sw_sml4.fnt',t,50,139+k*10,[0,dk,dk,lite2]));}
  /* the mission's end (seen in DOSBox, round 16: "You have returned safely to port."): a raised box 40 to 279 from y 130, 30 high for
     a line and 10 more for each line after; two light rows at its top (174, 154), two dark at its foot (81, 60), its sides 105 and 121;
     the words from 50,140; drawn over any crew popup that is up (seen over the Sound Man's) */
  function endBox(px,pal,R){const c=v=>ink(pal,v),boxc=c([134,134,158]),dk=c([60,60,85]),lite2=c([154,154,178]),rows=[];
    for(const part of String(R.text).split('\n')){let ln='';for(const w of part.split(' ')){if(!w&&!ln)continue;const n=ln?ln+' '+w:w;if(SH.measure(A,'sw_sml4.fnt',n)>220&&ln){rows.push(ln);ln=w;}else ln=n;}if(ln)rows.push(ln);}
    const n=Math.max(1,Math.min(3,rows.length)),y0=130,h=30+(n-1)*10,y1=y0+h-1;SH.rect(px,40,y0,240,h,boxc);
    for(let x=40;x<280;x++){px[y0*W+x]=c([174,174,199]);px[(y0+1)*W+x]=c([154,154,178]);px[(y1-1)*W+x]=c([81,81,101]);px[y1*W+x]=dk;}
    for(let y=y0+2;y<y1-1;y++){px[y*W+40]=c([105,105,130]);px[y*W+41]=c([121,121,150]);px[y*W+278]=c([121,121,150]);px[y*W+279]=c([105,105,130]);}
    rows.slice(0,3).forEach((t,k)=>SH.text(A,px,'sw_sml4.fnt',t,50,140+k*10,[0,dk,dk,lite2]));}
  function instrumentHit(id,x,y,P){const I=INSTR[id],lx=x-I.x,ly=y-I.y,pic=A.pics(I.pic),w=pic&&pic[0]?pic[0].w:192,h=pic&&pic[0]?pic[0].h:90;if(lx<0||ly<0||lx>=w||ly>=h)return null;
    const at=d=>{const [cx,cy,r]=DIAL[d],dx=lx-cx,dy=ly-cy;return Math.hypot(dx,dy)<=r?((Math.atan2(dx,-dy)*180/Math.PI)+360)%360:null;};
    if(id==='speed'){const a=at('tele');if(a!==null){const t=TELE.find(q=>a>=q[1]&&a<q[2]||a+360>=q[1]&&a+360<q[2]);if(t)return {pick:'speed',value:t[0]};}return {};}
    if(id==='course'){let a=at('compass');if(a!==null)return {order:'course',value:a*Math.PI/180};a=at('rudder');if(a!==null){const r=a>180?a-360:a;return {order:'rudder',value:clamp(r/60,-1,1)};}return {};}
    if(id==='depth'){let a=at('depth');if(a!==null){const r=a>180?a-360:a;if(r<-140||r>140)return {};return {order:'depth',value:Math.round((r+140)/280*260)+P.world.boat.spec.draft};}return {};}
    if(id==='time'){if(at('slower')!==null)return {pick:'time',value:-2};if(at('faster')!==null)return {pick:'time',value:2};return {};}
    return {};}
  function bar(px,pal,ui,name,P){const PP=A.pics('popup.bmp');if(!PP)return;const TB=tabsOf(name);TB.forEach((t,i)=>{const p=PP[t.pic+(ui.menu===i?1:0)];if(p)SH.blit(px,p,tx(name,i),H-p.h);   /* flush with the foot: rows 186 to 199 (measured, round 16) */});
    if(ui.menu>=0&&ui.menu<TB.length&&!ui.sub&&INSTR[TB[ui.menu].id]&&P&&instrument(px,pal,P,TB[ui.menu].id))return;
    if(ui.menu>=0&&ui.menu<TB.length&&MENUS[ui.sub||TB[ui.menu].id]){const id0=ui.sub||TB[ui.menu].id,L=MENUS[id0],G0=menuBox(id0,L),x=G0.x,h=G0.h,y=G0.y,mw=G0.w,bg=ink(pal,G0.bg),fg=ink(pal,[30,30,50]),hi=ink(pal,[230,230,245]);
      SH.rect(px,x,y,mw,h,bg);SH.ring(px,x,y,mw,h,G0.ring?G0.ring.map(c=>ink(pal,c)):[hi,hi,fg,fg]);if(G0.ring2)SH.ring(px,x+1,y+1,mw-2,h-2,G0.ring2.map(c=>ink(pal,c)));const ramp=G0.ink?[0].concat(G0.ink.map(c=>ink(pal,c))):[0,hi,fg,fg];L.forEach(([w],k)=>SH.text(A,px,'sw_sml4.fnt',w,x+((mw-SH.measure(A,'sw_sml4.fnt',w))>>1),y+(G0.dy===undefined?3:G0.dy)+k*10,ramp));   /* centred on the screen, each line centred, as the original's */}}
  /* the status line as the original prints it (Ctrl+I): "Course 025 Speed 11 Depth 000 DUK 999 Comp 0008x, 0008x", in one
     green line (the simulator's palettes' 247) on every station, in two red lines (254) over the chart (seen in it running) */
  function status(px,pal,P,ui,name){if(!ui.status)return;const s=P.status(),c=name==='chart'?254:247,z=(v,n)=>String(Math.max(0,Math.round(v||0))).padStart(n,'0');
    const a='Course '+z(s.course,3)+' Speed '+z(s.kn,2)+' Depth '+z(s.depth,3),b='DUK '+(s.duk===null?'999':z(s.duk,3))+' Comp '+z(s.speed,4)+'x, '+z(s.want||ui.want||s.speed,4)+'x';
    /* the font's 1 and 2 in the line's colour, its 3 (the light under them) left out (measured, round 16) */
    if(name==='chart'){SH.text(A,px,'sw_sml4.fnt',a,10,8,[0,c,c,0]);SH.text(A,px,'sw_sml4.fnt',b,10,16,[0,c,c,0]);}else SH.text(A,px,'sw_sml4.fnt',a+' '+b,8,1,[0,c,c,0]);}
  const words=(px,t,x,y,c,font)=>SH.text(A,px,font||'sw_sml4.fnt',t,x,y,[0,c,c,c]);
  function line(px,x0,y0,x1,y1,c){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let k=0;k<=n;k++){const x=Math.round(x0+(x1-x0)*k/n),y=Math.round(y0+(y1-y0)*k/n);if(x>=0&&y>=0&&x<W&&y<H)px[y*W+x]=c;}}
  function needle(px,cx,cy,r,a,c){line(px,cx,cy,cx+Math.sin(a)*r,cy-Math.cos(a)*r,c);}
  function circle(px,cx,cy,r,c,clip,ky){ky=ky||1;const n=Math.max(16,Math.round(r*6));for(let k=0;k<n;k++){const a=k/n*TAU,x=Math.round(cx+Math.cos(a)*r),y=Math.round(cy+Math.sin(a)*r*ky);if(!clip||x>=clip[0]&&y>=clip[1]&&x<clip[2]&&y<clip[3])if(x>=0&&y>=0&&x<W&&y<H)px[y*W+x]=c;}}
  const CHART=[5,5,248,170];   /* the plot's blue, as the original's chart has it (x 5 to 247, y 5 to 169) */
  /* the plot's north-south scale: 7/8 of its east-west, as the original's rings are (measured on its chart: 137 by 121 pixels) */
  const CHART_KY=7/8,CHART_C=[128,89];   /* and the boat at 128,89 */
  /* the control room is the boat's own: CONTROL0 the Type II, CONTROL1 the Type VII, CONTROL2 the Type IX (as seen in DOSBox: the original does not pan; game boat_class) */
  const roomOf=P=>{const t=P.type===undefined?3:P.type;return [0,0,1,1,1,2,2][t]===undefined?1:[0,0,1,1,1,2,2][t];};
  function draw(name,P,ui){ui=ui||{};const B=P.world.boat,WW=P.world;let scr=SCR[name];if(Array.isArray(scr))scr=scr[roomOf(P)];
    const S=A.scr(scr),pal=A.pal(PAL[name])||A.pal('clear')||new Uint8Array(1024),px=new Uint8Array(W*H),clear=new Uint8Array(W*H);if(S)px.set(S.px);
    const white=ink(pal,[235,235,235]),dark=ink(pal,[20,20,24]),red=ink(pal,[210,30,30]),yel=ink(pal,[240,230,60]),grn=ink(pal,[40,200,60]),ink2=ink(pal,[40,40,70]);
    if(name==='scope'||name==='uzo'){/* the glass: the screen's own black inside its rims (reading: colour 0) */
      const box=name==='scope'?[150,10,315,145]:[110,30,312,150];for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++)if(px[y*W+x]===0)clear[y*W+x]=1;
      /* the reticle and the bearing tape as the original's (read pixel by pixel on its screens in DOSBox; the same at both powers): a stadia
         line along the top with a tick each 3 pixels and a long one each 15, a scale down its left end (a tick each 2 rows, a long one each 10),
         the cross (the periscope's whole, the UZO's upright only), and the bearing off the bow on a dark tape, 2 pixels a degree */
      const S=name==='scope'?{cx:227,top:34,x0:171,x1:285,v1:120,hy:77,tape:[190,266,132],long:[171,182,197,212,227,241,256,271],odd:1}
                            :{cx:212,top:68,x0:116,x1:307,v1:126,hy:-1,tape:[196,230,140],long:[137,152,167,182,197,212,226,241,256,271,286,301],odd:0,vx:121};
      const put=(x,y,c)=>{const i=y*W+x;if(x>=0&&x<W&&y>=0&&y<H&&clear[i]){px[i]=c;clear[i]=0;}};const vx=S.vx||S.x0;
      for(let x=S.x0;x<S.x1;x++)put(x,S.top,dark);for(let x=S.x0+2;x<S.x1-2;x+=3){put(x,S.top-1,dark);put(x,S.top+1,dark);}
      for(const x of S.long)for(let y=S.top-2;y<=S.top+4;y++)put(x,y,dark);
      for(let y=S.top;y<=S.v1;y++)put(vx,y,dark);for(let y=S.top+5;y<S.v1-4;y++){const k=y-S.top-3;if(k%10===0)for(let x=vx-4;x<=vx+7;x++)put(x,y,dark);else if((y-S.top)%2===(S.odd?1:0))for(let x=vx-2;x<=vx+2;x++)put(x,y,dark);}
      for(let y=0;y<(name==='scope'?132:S.v1-4);y++)put(S.cx,y,dark);if(S.hy>=0)for(let x=0;x<W;x++)put(x,S.hy,dark);
      {const tick=ink(pal,[121,121,150]),mark=ink(pal,[162,162,186]),[t0,t1,ty]=S.tape,rel=((ui.look||0)*180/Math.PI%360+540)%360-180,F46=A.font('4x6.fnt')?'4x6.fnt':undefined;
        if(name==='uzo'){SH.rect(px,t0-2,ty,1,10,white);SH.rect(px,t1+1,ty,1,10,white);SH.rect(px,t0-2,ty+9,t1-t0+4,1,white);}
        for(let y=ty;y<ty+(name==='uzo'?9:8);y++)for(let x=t0;x<t1;x++){const i=y*W+x;if(name==='uzo'||clear[i]||(x===S.cx&&clear[i-1])){px[i]=dark;clear[i]=0;}}
        for(let x=t0;x<t1;x++){const d=(x-S.cx)/2+rel;if(Math.abs(d-Math.round(d/2)*2)<.26)px[ty*W+x]=tick;if(Math.abs(d-Math.round(d/10)*10)<.26){px[(ty+1)*W+x]=mark;px[(ty+2)*W+x]=mark;}}
        for(let k=-3;k<=3;k++){const d=Math.round(rel/10)*10+k*10;if(Math.abs(d-rel)>(name==='uzo'?14:16))continue;const x=Math.round(S.cx+(d-rel)*2),t=String(((d%360)+360)%360),tw=SH.measure(A,F46||'sw_sml4.fnt',t);
          SH.text(A,px,F46||'sw_sml4.fnt',t,x-(tw>>1),ty+3,[0,white,white,white],{clip:[t0,ty,t1,ty+9]});}}
      if(name==='scope'){words(px,ui.zoom>3?'6x':'1.5x',8,ui.zoom>3?104:120,yel);if(!B.scope.up&&!B.surfaced){for(let i=0;i<W*H;i++)if(clear[i]){clear[i]=0;px[i]=dark;}words(px,'Scope down',190,70,white);}}
      if(WW.tdc.id){const e=WW.tdc.estimate(B);if(e)words(px,'R '+Math.round(e.range)+' m',box[0]+8,box[1]+4,yel);}}
    if(name==='camera'){/* the torpedo camera (the original's F10): the world alone */px.fill(0);clear.fill(1);}
    if(name==='bridge'){/* the open bridge (F4): the world itself, as the original shows it, with no picture over it (reading) */px.fill(0);clear.fill(1);}
    if(name==='control'){const p=roomOf(P);
      {/* the original's F1 is CONTROL2 (matched on its screen) with the periscope's tube in front, as the original's control room has it (ours: drawn to match its picture, which
           is in none of the game's pictures: the program draws it): two rails, the shaded tube, its cap and its collar */
        /* shaded as the original's (its columns' and rows' mean brightness measured on its screens, the same in every room) */
        const G=v=>ink(pal,[v,v,Math.max(0,v-12)]),rail=G(0),cap=G(0),col=G(8),sh=[27,48,54,70,75,90,103,99,97,94,109,128,126,114,93,75,64,62,75,88,114,141,86];
        for(let y=0;y<186;y++){px[y*W+145]=rail;px[y*W+177]=rail;}
        for(let y=18;y<176;y++){const f=(80+56*Math.max(0,y-20)/155)/90;for(let x=150;x<173;x++)px[y*W+x]=G(Math.min(255,Math.round(sh[x-150]*f+((y*7+x*3)%5===0?6:0))));}
        for(let y=14;y<18;y++)for(let x=150;x<173;x++)px[y*W+x]=cap;for(let y=176;y<186;y++)for(let x=149;x<175;x++)px[y*W+x]=col;
        /* the depth gauge (0 to 250 m round its face), the small ones: speed and the battery (reading: their places) */
        const N=DIALS_AT[p]||DIALS_AT[2];needle(px,N[0][0],N[0][1],N[0][2],-2.4+clamp((B.depth-B.spec.draft)/250,0,1)*4.8,dark);needle(px,N[1][0],N[1][1],N[1][2],-2.4+clamp(B.kn/18,0,1)*4.8,dark);needle(px,N[2][0],N[2][1],N[2][2],-2.4+clamp(B.battery,0,1)*2.4,dark);needle(px,N[3][0],N[3][1],N[3][2],B.heading,dark);}}
    if(name==='chart'){if(ui.nav)nav(px,pal,P,ui);else chart(px,pal,P,ui,{white,dark,red,yel,grn,ink2});}
    if(name==='torpedo')tubes(px,pal,P,ui,{white,dark,red,yel,grn,ink2});
    if(name==='damage'){const L=P.damage.parts.filter(p=>p.damage>0).sort((a,b)=>b.damage-a.damage),sev=[misc[25]||'MINOR',misc[26]||'MODERATE',misc[27]||'SERIOUS',misc[28]||'CRITICAL'];
      if(L.length){SH.rect(px,8,8,186,Math.max(14,12+L.length*10),ink(pal,[235,230,225]));words(px,misc[24]||'Severity',12,10,ink2);}   /* nothing over the picture while she is unhurt (as seen) */
L.slice(0,14).forEach((p,k)=>{words(px,(p.name||p.id).slice(0,28),12,22+k*10,ink2);words(px,sev[P.damage.severity(p)],150,22+k*10,p.damage>=50?red:ink2);});}
    /* F8 (seen in DOSBox, round 13): the radio's messages only (round 14: a lookout's "Ship sighted" is his popup alone, the page stays
       "No log entries."); one entry a page in SW_SML4 shaded light to dark, its date and time at 70,19 (the time at 130),
       its words from 70,39 a line each 10 pixels; "Last Log entry." at 70,169 under the newest (each drawn a pixel lower, round 16); a press on the left page goes back one entry, on the right page on one */
    if(name==='log'){const L=P.log.filter(l=>l.kind==='radio'||l.kind==='sent'),c=ink(pal,[40,40,50]),F8F='sw_sml4.fnt',F8R=[[60,60,85],[97,97,121],[154,154,178]].map(q=>ink(pal,q)),fw=(t,x,y)=>SH.text(A,px,F8F,t,x,y+1,[0].concat(F8R));   /* the font's 1 is the dark, 3 the light below it; every line one pixel lower than its place (round 16, pixel by pixel) */
      if(!L.length)fw(misc[143]||'Log empty.',70,169);
      else{const k=ui.logN!==L.length||ui.logPage===undefined||ui.logPage===null||ui.logPage>=L.length?L.length-1:Math.max(0,ui.logPage|0),l=L[k];   /* a new entry: the newest shown (seen) */
        if(l.at!==undefined){const day=Math.floor(l.at/1440),mn=Math.floor(l.at-day*1440),D=(root.RabAotdCareer||require('./aotdcareer.js')).date(day);
          fw(String(D.d).padStart(2,'0')+' '+MONS[D.m-1]+' '+String(D.y).slice(2),70,19);fw(String(Math.floor(mn/60)).padStart(2,'0')+':'+String(mn%60).padStart(2,'0'),130,19);}
        const rows=[];for(const part of String(l.text).split('\n'))for(const t of RabWrap(A,part,140,F8F))rows.push(t.trim());rows.slice(0,12).forEach((t,j)=>fw(t,70,39+j*10));
        if(k===L.length-1)fw(misc[142]||'Latest entry.',70,169);}}
    if(name==='radio'){const L=P.log.filter(l=>name==='radio'?l.kind==='radio':l.kind!=='crew'),c=ink(pal,name==='log'?[40,40,50]:[30,30,40]),x0=name==='log'?58:30,w=name==='log'?120:205,rows=[];
      for(const l of L){const h=Math.floor(l.hour),m=Math.floor((l.hour-h)*60);for(const t of RabWrap(A,(String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+' '+l.text),w))rows.push(t);}
      if(!rows.length)words(px,misc[143]||'Log empty.',x0+12,170,c,'sw_log.fnt');(name==='radio'?rows.slice(-13):rows.slice(-15)).forEach((t,k)=>words(px,t,x0,(name==='radio'?50:22)+k*10,c,'sw_log.fnt'));   /* the radio page's on the pad */}
    if(name==='notes'){const c=ink(pal,[30,30,40]),N=o.notes?o.notes(P):[];N.forEach((l,k)=>{if(Array.isArray(l)){words(px,l[0],56,51+k*11,c,'sw_log.fnt');words(px,l[1],266-SH.measure(A,'sw_log.fnt',l[1]),51+k*11,c,'sw_log.fnt');}else words(px,l,56,51+k*11,c,'sw_log.fnt');});}
    status(px,pal,P,ui,name);bar(px,pal,ui,name,P);
    if(ui.report)report(px,pal,ui.report);if(ui.endBox)endBox(px,pal,ui.endBox);
    /* Ctrl+D's question (seen in DOSBox): ABORT MISSION? over YES and NO, a raised box 112 to 208 by 78 to 128 */
    if(ui.ask){const c=v=>ink(pal,v),f=c([134,134,158]),lt=c([174,174,199]),l2=c([154,154,178]),dk=c([60,60,85]),d2=c([105,105,130]),tx=c([97,97,121]);
      SH.rect(px,112,78,97,51,f);SH.ring(px,112,78,97,51,[l2,l2,dk,d2]);
      const row=(y,h,t)=>{SH.rect(px,116,y,89,h,f);SH.ring(px,116,y,89,h,[lt,lt,d2,d2]);const tw=SH.measure(A,'sw_sml4.fnt',t);SH.text(A,px,'sw_sml4.fnt',t,160-(tw>>1),y+2,[0,tx,tx,tx]);};
      {const tw=SH.measure(A,'sw_sml4.fnt',ui.ask.title);SH.text(A,px,'sw_sml4.fnt',ui.ask.title,160-(tw>>1),82,[0,tx,tx,tx]);}row(96,12,ui.ask.yes);row(109,13,ui.ask.no);}
    if(ui.toast){const tw=Math.min(300,SH.measure(A,'sw_sml4.fnt',ui.toast)+8);SH.rect(px,(W-tw)>>1,12,tw,11,dark);words(px,ui.toast,((W-tw)>>1)+4,13,white);}
    for(let i=0;i<W*H;i++)if(clear[i]&&px[i]!==0)clear[i]=0;
    return {px,pal,clear};}
  /* ---- the chart: the plot around the boat (the tactical world), or the game's own chart of the ocean (a war patrol) */
  function chart(px,pal,P,ui,c){const [x0,y0,x1,y1]=CHART,B=P.world.boat,WW=P.world,cx=CHART_C[0],cy=CHART_C[1],z=ui.chartZoom===undefined?4:ui.chartZoom;
    if(z>=5&&o.chartPx&&P.lat){/* the game's chart: 2240 by 1400, its own codes in our colours (docs/AOTD-FORMATS.md) */
      const C=o.chartPx(),Ra=root.RabAotd,[bx,by]=Ra.project(P.lat,P.lon),k=z===5?1:.5;const sea=[ink(pal,[60,110,170]),ink(pal,[80,140,195]),ink(pal,[105,165,210])],land=ink(pal,[150,140,100]),ice=white(pal);
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const qx=Math.round(bx+(x-cx)/k),qy=Math.round(by+(y-cy)/k);if(qx<0||qy<0||qx>=C.w||qy>=C.h)continue;const v=C.px[qy*C.w+qx];
        px[y*W+x]=Ra.CHART_LAND.includes(v)?land:v===Ra.CHART_ICE?ice:sea[Math.min(2,Ra.CHART_SEA.indexOf(v)>3?2:Ra.CHART_SEA.indexOf(v)>1?1:0)];}
      for(const g of (o.G&&o.G.grid)||[]){const [gx,gy]=Ra.project(g.lat,g.lon),sx=Math.round(cx+(gx-bx)*k),sy=Math.round(cy+(gy-by)*k);if(sx>x0&&sx<x1-12&&sy>y0&&sy<y1-8)words(px,g.name,sx+1,sy+1,c.ink2);}
      if(P.mission&&P.mission.orders&&P.mission.orders.centre){const [ox,oy]=Ra.project(...P.mission.orders.centre);circle(px,cx+(ox-bx)*k,cy+(oy-by)*k,6,c.red,[x0,y0,x1,y1]);}
      line(px,cx-3,cy,cx+3,cy,c.yel);line(px,cx,cy-3,cx,cy+3,c.yel);words(px,(P.lat>=0?'N ':'S ')+P.lat.toFixed(1)+'  '+(P.lon<0?'W ':'E ')+Math.abs(P.lon).toFixed(1),x0+4,y1-12,c.white);}
    else{const m=[1500,4000,10000,24400,48800][z]||48800,k=(x1-x0)/2/m,to=(x,y)=>[Math.round(cx+(x-B.x)*k),Math.round(cy+(y-B.z)*k*CHART_KY)],inC=(x,y)=>x>x0&&y>y0&&x<x1&&y<y1;
      circle(px,cx,cy,28000*k*WW.vis,c.red,[x0,y0,x1,y1],CHART_KY);   /* the original's red ring: 28 km in clear weather (reading, matched on its chart) */
      for(const t of WW.torps){if(t.done)continue;const [a,b]=to(t.x,t.z);if(inC(a,b))line(px,a,b,a-Math.round(Math.sin(t.heading)*4),b+Math.round(Math.cos(t.heading)*4),c.white);}
      for(const s of WW.ships){if(s.gone)continue;let cn=WW.contacts.get(s.id);const det=P.chartDetail||'contacts';if(!cn&&det!=='sight'&&(det==='all'||det==='convoy'&&s.kind!=='escort')&&(WW.contacts.has('convoy')||P.mission&&P.mission.kind!=='patrol')&&Math.hypot(s.x-B.x,s.z-B.z)<60000)cn={via:'sight'};   /* the Combat Level's chart detail (sea.yaml combat_level.chart): all plots the escorts too, sight only what is seen */   /* a reported convoy is plotted whole, as the original plots it (reading) */
        if(!cn)continue;if(cn.via==='sight'){const [a,b]=to(s.x,s.z);if(inC(a,b)){/* a ship as a short stroke along her heading, white, as the original plots her; the target yellow */const col=s.id===WW.tdc.id?c.yel:c.white,L=Math.max(2,Math.min(5,s.length*k*2));line(px,a-Math.round(Math.sin(s.heading)*L/2),b+Math.round(Math.cos(s.heading)*L/2),a+Math.round(Math.sin(s.heading)*L/2),b-Math.round(Math.cos(s.heading)*L/2),col);}}
        else if(det!=='sight'){/* a contact heard: a bearing line in orange (235,65,0) out to her range, as the original's (seen in DOSBox) */let Lr=Math.hypot(s.x-B.x,s.z-B.z)*k;const ux=Math.sin(cn.bearing),uy=-Math.cos(cn.bearing)*CHART_KY;for(const [d,lo,hi] of [[ux,x0+1-cx,x1-2-cx],[uy,y0+1-cy,y1-2-cy]])if(d>1e-9)Lr=Math.min(Lr,hi/d);else if(d<-1e-9)Lr=Math.min(Lr,lo/d);line(px,cx,cy,Math.round(cx+Math.sin(cn.bearing)*Lr),Math.round(cy-Math.cos(cn.bearing)*Lr*CHART_KY),ink(pal,[235,65,0]));}}
      for(const p of WW.planes){const [a,b]=to(p.x,p.z);if(inC(a,b))words(px,'+',a-2,b-4,c.red);}
      line(px,cx-2,cy,cx+2,cy,c.dark);line(px,cx,cy-2,cx,cy+2,c.dark);
      {const bl=[1000,2000,5000,10000,20000,50000].reduce((a,v)=>v*k<=60?v:a,1000),w=Math.round(bl*k);line(px,x0+13,y1-15,x0+13+w,y1-15,c.dark);line(px,x0+13,y1-17,x0+13,y1-13,c.dark);line(px,x0+13+w,y1-17,x0+13+w,y1-13,c.dark);words(px,bl+' M',x0+18,y1-11,c.dark);}}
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
    let e=WW.tdc.id?WW.tdc.estimate(B):null;
    /* no target locked: the ship last pointed at on the chart (seen in DOSBox: the pointer over a plotted ship fills the panel with her speed,
       course and range, in whole kilometres, and it stays when the pointer moves on) */
    if(!e&&ui.pointed){const q=WW.ships.find(t=>t.id===ui.pointed&&!t.gone);if(q)e={speed:q.speed||0,course:q.heading||0,range:Math.round(Math.hypot(q.x-B.x,q.z-B.z)/1000)*1000};}
    counter(285,124,3,e?e.speed/0.5144:null);counter(285,142,3,e?deg(e.course):null);counter(271,160,5,e?e.range:null);}
  const white=pal=>ink(pal,[240,240,240]);
  /* ---- the navigation map (the bar's globe), as the original's (seen in it running): the game's chart (SIM's MAP00 to
     MAP66 are it in 49 tiles of 320 by 200; drawn from the chart's own codes) in the original's colours (sampled from its
     screen), the air bases' reach as its dark blue rings (reading), the boat a yellow point; the panel: zoom in and out, the
     arrows to move the map (one step or a screen), the centre on the boat, SET COURSE: PLOT (then press the map), RESUME,
     CLEAR (MAPICONS.BMP; the panel's boxes drawn to match its screen) */
  const NAV_SEA=[[56,195,251],[80,203,251],[105,211,251],[130,223,251],[154,235,251],[203,243,251]],NAV_LAND=[[65,170,130],[146,211,186],[146,211,186],[178,203,223],[158,158,158]];
  const NAVB={zin:[264,10,24,17],zout:[285,10,24,17],up2:[268,33,16,9],up:[268,43,16,9],dn:[268,71,16,9],dn2:[268,81,16,9],lf2:[253,53,8,14],lf:[262,53,8,14],rt:[290,53,8,14],rt2:[299,53,8,14],ctr:[275,53,16,14],plot:[258,119,50,10],resume:[258,136,50,10],clear:[258,153,50,10]};
  function navCentre(P,ui){const Ra=root.RabAotd;if(ui.navC)return ui.navC;if(P.lat&&Ra)return Ra.project(P.lat,P.lon);return [1120,700];}
  function nav(px,pal,P,ui){const Ra=root.RabAotd,[x0,y0,x1,y1]=CHART,C=o.chartPx?o.chartPx():null,k=ui.navZ||1,[ncx,ncy]=navCentre(P,ui),cx=(x0+x1)>>1,cy=(y0+y1)>>1,c=v=>ink(pal,v);
    const sea=NAV_SEA.map(c),land=NAV_LAND.map(c),ice=c([220,235,245]),river=c([28,28,142]),blue=c([28,28,142]),yel=c([251,251,0]),red=c([200,20,10]);
    if(C&&Ra)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const qx=Math.round(ncx+(x-cx)/k),qy=Math.round(ncy+(y-cy)/k);if(qx<0||qy<0||qx>=C.w||qy>=C.h){px[y*W+x]=sea[0];continue;}const v=C.px[qy*C.w+qx];
      const si=Ra.CHART_SEA.indexOf(v),li=Ra.CHART_LAND.indexOf(v);px[y*W+x]=si>=0?sea[si]:li>=0?land[li]:v===Ra.CHART_ICE?ice:v===Ra.CHART_RIVER?river:land[0];}
    const to=(lat,lon)=>{const [a,b]=Ra.project(lat,lon);return [cx+(a-ncx)*k,cy+(b-ncy)*k];},inC=(x,y)=>x>x0&&y>y0&&x<x1&&y<y1,dot=(x,y,col)=>{x=Math.round(x);y=Math.round(y);if(inC(x,y))px[y*W+x]=col;};
    if(Ra)for(const b of (o.G&&o.G.airbases)||[]){if(!(b.range>0))continue;const r=b.range/111;for(let t=0;t<360;t+=.5){const a=t*Math.PI/180,la=b.lat+r*Math.cos(a),lo=b.lon+r*Math.sin(a)/Math.max(.2,Math.cos(b.lat*Math.PI/180));const [x,y]=to(la,lo);dot(x,y,blue);}}
    if(P.navTarget&&Ra){const [tx,ty]=to(P.navTarget.lat,P.navTarget.lon);line(px,tx-3,ty,tx+3,ty,red);line(px,tx,ty-3,tx,ty+3,red);if(P.lat){const [bx,by]=to(P.lat,P.lon);line(px,Math.round(bx),Math.round(by),Math.round(tx),Math.round(ty),red);}}
    if(P.lat&&Ra){const [bx,by]=to(P.lat,P.lon);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)dot(bx+i,by+j,yel);}
    /* the panel */
    const pf=c([154,154,178]),pl=c([203,203,215]),pi=c([174,174,199]),pd=c([60,60,85]),bf=c([134,134,158]),bt=c([60,60,85]);
    SH.rect(px,250,5,65,168,pf);const box=(y,h)=>{SH.rect(px,253,y,61,h,pi);for(let x=253;x<314;x++){px[y*W+x]=pl;px[(y+h-1)*W+x]=pd;}};box(7,23);box(30,69);box(101,71);
    const MI=A.pics('mapicons.bmp')||[],ic=(n,b)=>{const p=MI[n];if(p)SH.blit(px,p,b[0],b[1]);};
    ic(0,NAVB.zin);ic(16,NAVB.zout);ic(2,NAVB.up2);ic(2,NAVB.up);ic(6,NAVB.dn);ic(6,NAVB.dn2);ic(8,NAVB.lf2);ic(8,NAVB.lf);ic(4,NAVB.rt);ic(4,NAVB.rt2);ic(10,NAVB.ctr);
    const F46=A.font('4x6.fnt')?'4x6.fnt':undefined,mw=(o.words&&o.words.misc)||[];SH.text(A,px,F46||'sw_sml4.fnt','SET COURSE',260,108,[0,pd,pd,pd]);
    for(const [kk,t] of [['plot','PLOT'],['resume','RESUME'],['clear','CLEAR']]){const b=NAVB[kk];SH.rect(px,b[0],b[1],b[2],b[3],ui.navPlot&&kk==='plot'?c([174,174,199]):bf);for(let x=b[0];x<b[0]+b[2];x++){px[b[1]*W+x]=pi;px[(b[1]+b[3]-1)*W+x]=bt;}
      SH.text(A,px,F46||'sw_sml4.fnt',t,b[0]+((b[2]-SH.measure(A,F46||'sw_sml4.fnt',t))>>1),b[1]+2,[0,bt,bt,bt]);}}
  function navHit(x,y,P,ui){const Ra=root.RabAotd,inB=b=>x>=b[0]&&y>=b[1]&&x<b[0]+b[2]&&y<b[1]+b[3],[ncx,ncy]=navCentre(P,ui),k=ui.navZ||1,step=40/k,screen=200/k,C=[ncx,ncy];
    if(inB(NAVB.zin))return {ui:{navZ:Math.min(4,k*2),navC:C}};if(inB(NAVB.zout))return {ui:{navZ:Math.max(.25,k/2),navC:C}};
    for(const [kk,dx,dy] of [['up',0,-step],['up2',0,-screen],['dn',0,step],['dn2',0,screen],['lf',-step,0],['lf2',-screen,0],['rt',step,0],['rt2',screen,0]])if(inB(NAVB[kk]))return {ui:{navC:[ncx+dx,ncy+dy]}};
    if(inB(NAVB.ctr))return {ui:{navC:null}};if(inB(NAVB.plot))return {ui:{navPlot:!ui.navPlot}};if(inB(NAVB.resume))return {nav:'resume'};if(inB(NAVB.clear))return {nav:'clear',ui:{navPlot:false}};
    const [x0,y0,x1,y1]=CHART;if(ui.navPlot&&Ra&&x>x0&&x<x1&&y>y0&&y<y1){const cx=(x0+x1)>>1,cy=(y0+y1)>>1,q=Ra.unproject(ncx+(x-cx)/k,ncy+(y-cy)/k);return {nav:'plot',value:{lat:q.lat,lon:q.lon},ui:{navPlot:false}};}
    return {};}
  /* ---- the torpedo room: the tubes and what is in them, the reloads, and the two kinds the boat carries */
  /* the torpedo room (F6) as the original's (seen in DOSBox): each tube and each torpedo carried a green-ringed slot with the type's own small
     picture (TORPEDO.BMP 0 to 3: the tip's colour), the bow's tubes in a column over the bow, its reloads in two more and one on deck, the
     stern's tube, reload and deck place; under the boat the types carried, each its big picture (12 to 15) over a raised card of its own words
     (LANGUAGE.TXT T1: to T4:) */
  function tubes(px,pal,P,ui,c){const WW=P.world,TT=WW.TYPES,TP=A.pics('torpedo.bmp')||[],ids=Object.keys(TT),num=k=>{const t=TT[k]||{};const m=/(\d)$/.exec(t.id||'');return m?(+m[1])-1:Math.max(0,ids.indexOf(k));};
    const bow=WW.tubes.filter(t=>t.bow),st=WW.tubes.filter(t=>!t.bow),g=ink(pal,[0,180,0]),bk=ink(pal,[8,8,8]);
    const slot=(x,y,k,frac)=>{SH.rect(px,x,y,30,7,bk);SH.ring(px,x,y,30,7,[g,g,g,g]);const p=k?TP[num(k)]:null;if(p)SH.blit(px,p,x+1,y+1);else if(frac>0)SH.rect(px,x+2,y+3,Math.round(26*frac),1,c.red);};
    bow.forEach((t,k)=>slot(197,42+k*7,t.load,t.reload>0?t.reload/WW.reloadTime:0));st.forEach((t,k)=>slot(17,42+k*7,t.load,t.reload>0?t.reload/WW.reloadTime:0));
    const list=s=>{const o=[];for(const k of Object.keys(s))for(let i=0;i<(s[k]|0);i++)o.push(k);return o;};
    const bowAt=[[268,42],[268,49],[268,56],[268,63],[229,42],[229,49],[229,26],[306,42],[306,49],[306,56]],sternAt=[[55,42],[23,26],[55,49],[55,56],[93,42],[93,49]];
    list(WW.stock.bow).forEach((k,i)=>{const q=bowAt[i];if(q)slot(q[0],q[1],k,0);});list(WW.stock.stern).forEach((k,i)=>{const q=sternAt[i];if(q)slot(q[0],q[1],k,0);});
    const carried=[...new Set([...bow.map(t=>t.load).filter(Boolean),...list(WW.stock.bow),...st.map(t=>t.load).filter(Boolean),...list(WW.stock.stern)])].sort((a,b)=>num(a)-num(b));
    const tw=(o.words&&o.words.torp)||[];carried.slice(0,2).forEach((k,i)=>{const x=i?158:80,y=109,T=TT[k]||{},n=num(k),big=TP[12+n];
      if(big)SH.blit(px,big,x+12,94);SH.rect(px,x,y,75,74,ink(pal,[134,134,158]));SH.ring(px,x,y,75,74,[ink(pal,[174,174,199]),ink(pal,[174,174,199]),ink(pal,[81,81,101]),ink(pal,[81,81,101])]);
      const L=tw[n]&&tw[n].length?tw[n]:['Type:  '+k].concat((T.settings||[]).slice(0,1).map(s=>'Range: '+s.range+' m'),(T.settings||[]).slice(0,1).map(s=>'Speed: '+s.kn+' kt'));
      L.forEach((l,j)=>SH.text(A,px,'sw_sml4.fnt',l,x+2,y+3+j*9,[0,ink(pal,[81,81,101]),ink(pal,[81,81,101]),ink(pal,[81,81,101])],{clip:[x+1,y+1,x+74,y+73]}));
      if(WW.set.type===k&&carried.length>1)SH.ring(px,x-1,y-1,77,76,[c.yel,c.yel,c.yel,c.yel]);});}   /* ours: the type to fire marked, as a press on its card chooses it */
  /* the ship plotted nearest the pointer on the tactical chart, within 6 pixels (for the target panel) */
  function point(name,x,y,P,ui,near){ui=ui||{};if(name!=='chart'||ui.nav)return null;const z=ui.chartZoom===undefined?4:ui.chartZoom;if(z>=5)return null;const B=P.world.boat,[x0,y0,x1,y1]=CHART,m=[1500,4000,10000,24400,48800][z]||48800,k=(x1-x0)/2/m;
    let best=null,bd=near||6;for(const s of P.world.ships){if(s.gone)continue;const a=CHART_C[0]+(s.x-B.x)*k,b=CHART_C[1]+(s.z-B.z)*k*CHART_KY,d=Math.hypot(a-x,b-y);if(d<bd){bd=d;best=s.id;}}return best;}
  function hit(name,x,y,P,ui){ui=ui||{};
    if(ui.ask){if(x>=116&&x<205&&y>=96&&y<109)return {ask:true};if(x>=116&&x<205&&y>=109&&y<122)return {ask:false};return {};}
    if(ui.report&&y>=121&&y<178)return {ui:{report:null}};   /* a press on the crew's report puts it away */
    const TB=tabsOf(name);
    if(y>=H-16){const i=Math.floor((x-cx0(name))/42);if(i>=0&&i<TB.length){if(TB[i].id==='control')return {pick:'stations',value:'control',menu:-1,ui:{sub:null,nav:false}};if(TB[i].id==='uzo')return {pick:'stations',value:'uzo',menu:-1,ui:{sub:null,nav:false}};if(TB[i].id==='map')return {pick:'stations',value:'chart',menu:-1,ui:{sub:null,nav:!(ui.nav&&name==='chart'),navC:null}};return {menu:ui.menu===i?-1:i,ui:{sub:null}};}}
    if(ui.menu>=0&&ui.menu<TB.length&&!ui.sub&&INSTR[TB[ui.menu].id]&&A.pics(INSTR[TB[ui.menu].id].pic)){const r=instrumentHit(TB[ui.menu].id,x,y,P);return r===null?{menu:-1,ui:{sub:null}}:r;}   /* a press outside the instrument closes it */
    if(ui.menu>=0&&ui.menu<TB.length){const id=ui.sub||TB[ui.menu].id,L=MENUS[id];if(!L)return {menu:-1,ui:{sub:null}};const MB=menuBox(id,L),mx=MB.x,h=MB.h,my=MB.y;
      if(x>=mx&&x<mx+MB.w&&y>=my&&y<my+h){const k=Math.floor((y-my-(MB.dy===undefined?3:MB.dy))/10),it=L[clamp(k,0,L.length-1)];if(it[1]&&it[1].sub)return {ui:{sub:it[1].sub}};return {pick:id,value:it[1],menu:-1,ui:{sub:null}};}return {menu:-1,ui:{sub:null}};}
    if(name==='log'&&P&&y>=16&&y<H-16&&x<215){const n=P.log.filter(l=>l.kind!=='crew').length,k=ui.logN!==n||ui.logPage===undefined||ui.logPage===null||ui.logPage>=n?n-1:ui.logPage;   /* F8's pages: the left goes back, the right on */
      if(n)return {ui:{logN:n,logPage:x<100?Math.max(0,k-1):Math.min(n-1,k+1)}};}
    if(name==='scope'&&x<40&&y>95&&y<130)return {ui:{zoom:y<114?6:1.5}};
    if(name==='scope'&&x>=40&&x<80&&y>100&&y<140)return {order:'scope',value:!P.world.boat.orders.scope};
    if(name==='chart'&&ui.nav)return navHit(x,y,P,ui);
    if(name==='chart'){if(x>=258&&x<278&&y<24)return {ui:{chartZoom:Math.max(0,(ui.chartZoom===undefined?4:ui.chartZoom)-1)}};if(x>=280&&x<302&&y<24)return {ui:{chartZoom:Math.min(6,(ui.chartZoom===undefined?4:ui.chartZoom)+1)}};
      const [x0,y0,x1,y1]=CHART;if(x>x0&&x<x1&&y>y0&&y<y1)return {order:'course',value:(Math.atan2(x-CHART_C[0],-(y-CHART_C[1])/CHART_KY)+TAU)%TAU};}
    if(name==='torpedo'){if(y>=108&&y<182){if(x>=80&&x<155)return {torp:0};if(x>=158&&x<232)return {torp:1};}}
    return null;}
  return {draw,hit,point,STATIONS,TABS,TABS_CONTROL,MENUS,INSTR,DIAL,faceFor,CREW_FACE,crewName};}
const api={create,STATIONS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdStations=api;
})(typeof window!=='undefined'?window:globalThis);
