/* Rabblings Engine: Aces of the Deep, the menus as the original moves between them. Our own code. Each screen is one of
   the game's own layouts (aotd/aotdshell.js draws it); a button leads to the screen whose number it carries, as the
   layouts say, and what each screen does with its choices is followed from the original running (DOSBox, the player's
   own copy) and its program. The words are the game's own (SHELL/SW/SHELL.TXT, the word lists, the articles), never ours.
   No DOM: the page gives it a canvas's pixels and the pointer and keys (aotd/aotdmain.js); node walks it in the tests.

     RabAotdRooms.create({A, words: SHELL.TXT's lines, game: RabAotdGame.read(...), rules: {career, realism, sea}, keep, start(mission), leave(),
                          rabblings() (ours: the main menu's Rabblings button), badge(D, item) (lays its badge on the drawn screen)})
       -> rooms: {screen, draw() -> {px, pal}, click(x, y, button), key(code, ch), move(x, y), go(name), back(), state, career}
     mission given to start(): {kind: 'convoy'|'warship'|'historic'|'training'|'patrol', choices, realism, career, orders}
     rooms.result(report)   the mission's end, from the sea (aotd/aotdsea.js): {sinkings, days, lost, early, score}
   keep: {get(k), set(k, v)} the page's store (careers, hall of fame, realism) */
(function(root){
'use strict';
const S=root.RabAotdShell||require('./aotdshell.js');
const C=root.RabAotdCareer||require('./aotdcareer.js');
const NAMES={1000:'MAIN',1001:'MAIN_CD',2000:'SINGLE',2010:'TRAINING',2100:'HISTORIC',2200:'CONVOY',2300:'WARSHIP',2500:'REALISM',2600:'ORDERS',2700:'DEBRIEF',2800:'PATROLB',
  3000:'CARDIALO',3050:'NEWCARE',3100:'CAREER',3110:'TONNAGE',3200:'SAVECAR',3300:'STARTCA',3350:'CAREERC',3500:'RUMORS',4000:'BEST',4200:'TOPSCOR',4210:'DETAIL',4300:'TOPCOMM',5000:'VEHICLE',6000:'OPTIONS'};
const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
/* words wrapped to a width in the small font, for the briefings and summaries */
/* words wrapped to a width, the original's spaces kept (two after a full stop, as seen in DOSBox) */
function wrap(A,font,t,w){const out=[];for(const para of String(t).split('\n')){let line=null;for(const word of para.split(' ')){const tryL=line===null?word:line+' '+word;if(line!==null&&line.trim()&&S.measure(A,font,tryL)>w){out.push(line.replace(/ +$/,''));line=word;}else line=tryL;}out.push((line||'').replace(/ +$/,''));}return out;}
function create(o){const A=o.A,G=o.game,RU=o.rules||{},keep=o.keep||{get:()=>null,set:()=>{}},T=n=>(o.words||[])[n-1]||'';
  const HOME=o.main||'MAIN';   /* the CD's main menu (MAIN_CD, with its On-Line Manual) when the player's copy has the manual */
  const R={screen:HOME,stack:[],state:{},hover:-1,down:-1,dialog:null,career:null,mission:null,last:null};
  /* (ours) the main menu's last button, Rabblings, under the game's own, in their own box, button and font; it opens the Rabblings
     menu (o.rabblings; Master Rules, "The Rabblings badge and menu", 29 December 2026). On the floppy's main menu it takes the
     pin's place under the five, as the CD's own main menu puts its sixth there; on the CD's, whose six already fill the panel,
     the seven are set a little closer (the original's step of 26 pixels made 24) to fit. Its badge is laid on by the page
     (o.badge), which has the picture. The Options screen (OPTIONS), which no button of the original leads to, is left as it is */
  /* (ours, Rabblings side only: the Training option) the Single Mission menu takes a fifth button, TRAINING, to the Training
     screen the original ships and never leads to (TRAINING.TEM, 2010): it goes where Return was, Return goes under it in the
     picture's place. Classic leaves the menu as the original's */
  const LS=Ly=>{if(!Ly||Ly.name!=='SINGLE'||!(o.training&&o.training()))return Ly;const k='l:SINGLE+train';if(A.cache.has(k))return A.cache.get(k);
    const boxes=Ly.items.filter(x=>x.type===8).sort((a,b)=>a.y-b.y),btn=b=>Ly.items.find(x=>x.type===1&&x.y>=b.y&&x.y<b.y+b.h);if(boxes.length<2||!boxes.every(btn)){A.cache.set(k,Ly);return Ly;}
    const last=boxes[boxes.length-1],step=boxes[1].y-boxes[0].y,ret=btn(last),pin=Ly.items.find(x=>x.type===4&&x.y>=last.y+last.h);
    const items=Ly.items.filter(x=>x!==pin&&x!==ret).concat([Object.assign({},ret,{words:['TRAINING'],text:'TRAINING',action:2010,key:0,train:true}),Object.assign({},last,{y:last.y+step}),Object.assign({},ret,{y:ret.y+step})]);
    const out=Object.assign({},Ly,{items});A.cache.set(k,out);return out;};
  const L=n=>{const Ly=LS(S.layout(A,n));if(!Ly||!o.rabblings||!/^MAIN(_CD)?$/.test(Ly.name))return Ly;const k='l:'+Ly.name+'+rab';if(A.cache.has(k))return A.cache.get(k);
    const boxes=Ly.items.filter(x=>x.type===8).sort((a,b)=>a.y-b.y),btn=b=>Ly.items.find(x=>x.type===1&&x.y>=b.y&&x.y<b.y+b.h);if(boxes.length<2||!boxes.every(btn)){A.cache.set(k,Ly);return Ly;}
    const step=boxes[1].y-boxes[0].y,last=boxes[boxes.length-1],pin=Ly.items.find(x=>x.type===4&&x.y>=last.y+last.h),BOT=197;
    let items=Ly.items.filter(x=>x!==pin),st=step;if(last.y+step+last.h>BOT){st=Math.floor((BOT-boxes[0].y-last.h)/boxes.length);
      const moved=new Map();boxes.forEach((b,i)=>{const d=boxes[0].y+i*st-b.y;moved.set(b,d);moved.set(btn(b),d);});items=items.map(x=>moved.has(x)?Object.assign({},x,{y:x.y+moved.get(x)}):x);}
    const y=boxes[0].y+boxes.length*st,bt=btn(last);
    items=items.concat([Object.assign({},last,{y,rab:true}),Object.assign({},bt,{y:y+(bt.y-last.y),words:['RABBLINGS'],text:'RABBLINGS',action:0,key:0,rab:true})]);
    const out=Object.assign({},Ly,{items,rab:items[items.length-1]});A.cache.set(k,out);return out;};
  const choices=it=>A.words(it.list)||[];
  const fmt=(s,...a)=>{let i=0;return String(s).replace(/%(\d*)l?[sdi]/g,()=>{const v=a[i++];return v===undefined?'':String(v);});};
  /* the realism settings, kept (rulesets/aotd/realism.yaml) */
  const REAL=RU.realism||{boxes:[],combat_level:[100],sailing_model:[100]};
  const realGet=()=>{const k=keep.get('realism');if(k)return k;const d=(REAL.defaults||[]).find(x=>x.id===REAL.start)||{boxes:[],combat:0,sailing:0};return {boxes:Object.fromEntries((d.boxes||[]).map(b=>[b,true])),combat:d.combat,sailing:d.sailing};};
  R.realism=realGet;
  const picks={};   /* the single missions' choices, kept as the original keeps them while it runs */
  /* the player's last choices, as the original's menus read them back from SIMIN.DAT (PS.EXE 0xBE96 reads it into its
     mission record; the screens' choices are its +0x41 the boat (a byte), +0x47 crew, +0x49 convoy, +0x4B warship, +0x4D
     escort, +0x4F air, +0x51 pack, +0x53 time, +0x55 weather and +0x06 the part of the war, words) */
  {const f=A.file&&A.file('simin.dat');if(f&&f.length>=0x6f){const w=o=>f[o]|f[o+1]<<8;const v={sub:f[0x41],crew:w(0x47),convoy:w(0x49),warship:w(0x4b),escort:w(0x4d),air:w(0x4f),pack:w(0x51),time:w(0x53),weather:w(0x55),period:w(6)};
    for(const scr of ['CONVOY','WARSHIP'])for(const [k,x] of Object.entries(v))if(x>=0&&x<20)picks[scr+'.'+k]=x;}}
  function enter(name,state){R.bare=false;R.screen=name;R.state=state||{};R.hover=-1;R.down=-1;const Ly=L(name);if(!Ly){R.screen=HOME;return;}
    const st=R.state;st.picks=st.picks||{};st.checks=st.checks||{};st.texts=st.texts||{};st.lists=st.lists||{};
    for(const it of Ly.items)if(it.type===17&&st.picks[it.name]===undefined){const v=picks[name+'.'+it.name],n=choices(it).length;st.picks[it.name]=v!==undefined&&(!n||v<n)?v:it.pick||0;}
    (ON[name]||{}).enter&&ON[name].enter(st,Ly);}
  R.go=(name,state)=>{R.stack.push({screen:R.screen,state:R.state});enter(name,state);};
  R.back=()=>{const p=R.stack.pop();if(p){R.screen=p.screen;R.state=p.state;R.hover=-1;R.down=-1;const h=ON[p.screen];if(h&&h.back)h.back(R.state);}else enter(HOME);};
  R.home=n=>{R.stack.length=0;enter(!n||n==='MAIN'?HOME:n);};
  /* the careers: the shared saves where the page gives them (o.careers: aotd/aotdsaves.js), else the page's own store */
  const CS=o.careers||null,careers=()=>CS?CS.list():keep.get('careers')||[];
  /* the ten places for careers, as the shell lists them (PS.EXE 0x75AD: "%d - %s", an empty one "[%s]") */
  /* the player's own saved careers (GAME00.SAV to GAME09.SAV in his copy) fill the places ours leave empty; loaded, one becomes ours */
  const theirSave=i=>{const f=A.file&&A.file('game'+String(i).padStart(2,'0')+'.sav');if(!f)return null;try{return (root.RabAotd||require('./aotdfiles.js')).careerSave(f);}catch(e){return null;}};
  /* the port a loaded career's boat lies at: the save has none, so the shell's is the last SIMOUT.DAT's (+0xE), which it writes back for the
     simulator before each patrol (0xC2C6; seen in round 13: a St Nazaire career sailed from Kiel, the port in the player's SIMOUT.DAT) */
  const simoutPort=base=>{try{const f=A.file&&A.file('simout.dat');if(f&&f.length>0x10){const v=f[0xE]|f[0xF]<<8;if(v>=0&&v<9)return v;}}catch(e){}return base;};
  const fromSave=(sv,i)=>{const c=C.create(RU.career||{},{name:sv.name,period:0,seed:(sv.day*7919+i)&0x7fffffff});const P=(RU.career&&RU.career.periods)||[];let per=0;P.forEach((q,k)=>{if(sv.day>=C.dayOf(...q.start))per=k;});
    return Object.assign(c,{name:sv.name,rank:sv.rank,type:sv.type,number:sv.number,flotilla:sv.flotilla,base:sv.base,port:simoutPort(sv.base),period:per,day:sv.day,startDay:sv.startDay,tons:sv.tons,score:sv.score,
      sunk:sv.sunk.map(q=>({kind:q.kind===10?'escort':q.kind===11?'warship':'merchant',clsN:q.cls,tons:q.tons,day:q.day})),saveBytes:Array.from(A.file('game'+String(i).padStart(2,'0')+'.sav')),first:!sv.portDays,portDays:sv.portDays,boatPatrols:sv.boatPatrols,fromSave:'game'+String(i).padStart(2,'0')+'.sav'});};
  R.theirSave=theirSave;R.fromSave=fromSave;
  const slots=()=>{const l=careers(),n=Math.max(10,l.length),o=[];for(let i=0;i<n;i++){const c=l[i],sv=c?null:theirSave(i);o.push((i+1)+' - '+(c?c.name+' - '+rankName(c.rank)+' U-'+c.number:sv?sv.title:'['+T(123)+']'));}return o;};
  const saveCareers=l=>{if(!CS){keep.set('careers',l);return;}const e=CS.set(l);if(e&&o.told)o.told([e]);};
  /* a career brought in from the shared saves (the Saves tab) */
  R.loadCareer=(c,i)=>{R.career=c;R.careerSlot=i;R.saved=JSON.stringify(c);R.dialog=null;R.home('CAREER');};
  R.refresh=()=>{if(R.screen==='CARDIALO'||R.screen==='SAVECAR')enter(R.screen,R.state);};
  const portCls=c=>[0,0,1,1,1,2,2][c.type]||0,portOf=c=>c.port===undefined||c.port<0?c.base:c.port,portRegion=c=>{const k=portOf(c);return k===undefined||k<0?1:k<2?0:k<4?1:2;};
  /* the quay (0xD9ED): by the port the boat lies at (SIMOUT +0xE: 0, 1 Norway; 2, 3 Germany; else France), not her flotilla's base: the
     shell sets it to the base only when a career begins (0x7D74) and leaves it to the simulator after (round 13), so a boat whose flotilla
     moves still sails from, and comes home to, the port she lies at until a patrol ends at another */
  /* the medals' names: step 1 is the Knight's Cross (seen in DOSBox, round 12: the first step's ceremony, the career's award and its
     save byte 1); SHELL.TXT's "Iron Cross" (line 32) stands for none */
  const rankName=r=>T(27+r),medalName=m=>m>0?T(32+m):'',typeName=t=>T(20+t),baseName=b=>T(37+b),flotName=f=>T(46+f),periodName=p=>T(12+p);
  const when=d=>{const D=C.date(d);return MON[D.m-1]+' '+D.d+', '+D.y;};
  R.names={rankName,medalName,typeName,baseName,flotName,periodName,when};
  /* ---- what each screen does: its items by name or by words */
  const textOf=it=>it.text||'';
  const ON={
    MAIN:{},MAIN_CD:{},
    REALISM:{enter(st,Ly){const r=realGet();st.r=JSON.parse(JSON.stringify(r));for(const b of REAL.boxes||[])st.checks[b.tem]=!!st.r.boxes[b.id];st.picks.COM_LEV=st.r.combat;st.picks.SAI_MOD=st.r.sailing;upd(st);},
      pick(st,it){if(it.name==='COM_LEV')st.r.combat=st.picks.COM_LEV;if(it.name==='SAI_MOD')st.r.sailing=st.picks.SAI_MOD;
        if(it.name==='REA_DEF'){const d=(REAL.defaults||[])[st.picks.REA_DEF];if(d){st.r={boxes:Object.fromEntries(d.boxes.map(b=>[b,true])),combat:d.combat,sailing:d.sailing};for(const b of REAL.boxes)st.checks[b.tem]=!!st.r.boxes[b.id];st.picks.COM_LEV=d.combat;st.picks.SAI_MOD=d.sailing;}}upd(st);},
      check(st,it){const b=(REAL.boxes||[]).find(x=>x.tem===it.name);if(b)st.r.boxes[b.id]=!!st.checks[it.name];upd(st);},
      button(st,it){if(it.text==='Accept')keep.set('realism',st.r);R.back();return true;}},
    CONVOY:{enter(st){diff(st);},pick(st){diff(st);},button(st,it){if(it.action===2600){R.mission={kind:'convoy',choices:mineOf(st,'CONVOY')};R.go('ORDERS');return true;}}},
    WARSHIP:{enter(st){diff(st);},pick(st){diff(st);},button(st,it){if(it.action===2600){R.mission={kind:'warship',choices:mineOf(st,'WARSHIP')};R.go('ORDERS');return true;}}},
    HISTORIC:{enter(st,Ly){const a=A.file('historic.lst')?(root.RabAotd||require('./aotdfiles.js')).articles(A.file('historic.lst')):[];st.arts=a;st.lists.list={rows:a.map(x=>x.title),top:0,sel:0};show(st);},
      list(st){show(st);},button(st,it){if(it.name==='Up'){st.lists.list.sel=Math.max(0,st.lists.list.sel-1);fit(st.lists.list,5);show(st);return true;}if(it.name==='Down'){st.lists.list.sel=Math.min(st.arts.length-1,st.lists.list.sel+1);fit(st.lists.list,5);show(st);return true;}
        if(it.action===2600){const k=st.lists.list.sel,art=st.arts[k]||{},GMx=root.RabAotdGame||require('./aotdgame.js'),h=GMx.historic(art.text),P=(o.rules&&o.rules.career&&o.rules.career.periods)||[];
          /* the part of the war from the article's date, else by its place in the list (ours) */
          let period=Math.min(7,Math.floor(k*8/Math.max(1,st.arts.length)));if(h.date&&P.length){period=0;P.forEach((q,i)=>{const s0=q.start;if(h.date[0]*10000+h.date[1]*100+h.date[2]>=s0[0]*10000+s0[1]*100+s0[2])period=i;});}
          /* the CD's own saved set-up for this mission (SIM/SAVE/HISTnn.SAV): its boat, date, part of the war, convoy and escorts */
          let save=null;const sv=A.file('hist'+String(k).padStart(2,'0')+'.sav');if(sv)try{save=(root.RabAotd||require('./aotdfiles.js')).histSave(sv);}catch(e){save=null;}
          if(save){period=Math.min(7,save.period);if(save.date)h.date=save.date;}
          R.mission={kind:'historic',save,choices:{mission:k,title:art.title,sub:save&&save.boat?save.boat.type:h.sub,period,bearing:h.bearing,course:h.course,date:h.date}};R.go('ORDERS');return true;}}},
    /* (ours) the Training screen as the original lays it out: TRAIN.ST#'s titles in the roster, TRAINTXT.ST#'s words under it;
       the missions themselves are ours (rulesets/aotd/training.yaml) */
    TRAINING:{enter(st){const t=A.words('train')||[],x=A.words('traintxt')||[];st.arts=t.map((title,i)=>({title,text:x[i]||''}));st.lists.list={rows:t.slice(),top:0,sel:0};show(st);},
      list(st){show(st);},button(st,it){const Ls=st.lists.list;if(it.name==='Up'){Ls.sel=Math.max(0,Ls.sel-1);fit(Ls,5);show(st);return true;}if(it.name==='Down'){Ls.sel=Math.min(st.arts.length-1,Ls.sel+1);fit(Ls,5);show(st);return true;}
        if(it.action===2600){const k=Ls.sel,a=st.arts[k]||{};R.mission={kind:'training',choices:{lesson:k,title:a.title,brief:a.text}};R.go('ORDERS');return true;}}},
    ORDERS:{enter(st){const M=R.mission||{kind:'convoy',choices:{}},ch=M.choices||{};const day=C.dayOf(...((RU.career&&RU.career.periods||[])[ch.period|0]||{start:[1940,4,1]}).start)+Math.floor(Math.random()*60);
        M.day=day;const grid=(G&&G.grid.length?G.grid[Math.floor(Math.random()*G.grid.length)].name:'AL')+String(Math.floor(Math.random()*90+10));M.grid=grid;
        const D=C.date(day),what=M.kind==='warship'?T(89+(ch.target|0)):T(145);
        st.brief=M.kind==='historic'&&st.arts?'':fmt(T(6),MON[D.m-1],D.d,D.y%100,what,grid,M.kind==='warship'?T(147):T(146),T(56),rankName(1));
        if(M.kind==='historic'){const a=(R.stack.find(x=>x.screen==='HISTORIC')||{}).state;st.brief=a&&a.arts?(a.arts[ch.mission|0]||{}).text||'':'';}
        if(M.kind==='training')st.brief=ch.brief||'';
        st.lines=wrap(A,'sw_sml4.fnt',st.brief,132);},
      button(st,it){if(it.text==='Accept'){o.start(Object.assign({},R.mission,{realism:realGet()}));return true;}}},
    /* ---- the career */
    CARDIALO:{enter(st){st.lists.saved={rows:slots(),top:0,sel:0};},
      button(st,it){const l=careers(),sel=st.lists.saved.sel;
        if(it.text==='New'){R.go('NEWCARE');return true;}
        if(it.text==='Load'&&!l[sel]&&theirSave(sel)){R.career=fromSave(theirSave(sel),sel);R.careerSlot=sel;R.saved=JSON.stringify(R.career);R.home('CAREER');return true;}
        if(it.text==='Load'&&l[sel]){R.career=l[sel];R.careerSlot=sel;R.saved=JSON.stringify(R.career);R.home('CAREER');return true;}
        if(it.name==='Up'){st.lists.saved.sel=Math.max(0,sel-1);return true;}if(it.name==='Down'){st.lists.saved.sel=Math.min(st.lists.saved.rows.length-1,sel+1);return true;}
        if(it.text==='Detail'&&l[sel]){R.career=l[sel];R.careerSlot=sel;R.go('DETAIL');return true;}}},
    NEWCARE:{enter(st){st.texts['Player Name']=st.texts['Player Name']||'';st.caretItem='Player Name';st.emblem=0;},
      button(st,it,i,Ly){const btns=Ly.items.filter(x=>x.type===1&&!x.text);if(it===btns[0]){st.emblem=(st.emblem+22)%23;return true;}if(it===btns[1]){st.emblem=(st.emblem+1)%23;return true;}
        if(it.text==='Select'){const name=(st.texts['Player Name']||'').trim()||'Kaleun';R.career=C.create(RU.career||{},{name,period:st.picks.Period|0,emblem:st.emblem,seed:(Date.now()&0x7fffffff)});R.careerSlot=undefined;R.saved=null;
          const l=careers();let slot=0;while(l[slot]||CS&&CS.taken(slot))slot++;l[slot]=R.career;R.careerSlot=slot;saveCareers(l);R.home('STARTCA');return true;}}},
    STARTCA:{enter(st){const c=R.career;st.lines=c?wrap(A,'sw_sml4.fnt',fmt(T(3),rankName(c.rank),c.name,c.number,typeName(c.type),flotName(c.flotilla),baseName(c.base)),118):[];},
      button(st,it){if(it.text==='Continue'){R.home('CAREER');return true;}if(it.text==='Cancel'){R.home('CARDIALO');return true;}}},
    CAREERC:{enter(st){st.lines=wrap(A,'sw_sml4.fnt',R.newOrders||'',118);},button(st,it){R.home('CAREER');return true;}},
    CAREER:{button(st,it){const t=it.text;if(t==='WAR PATROL'){if(R.saved===JSON.stringify(R.career))R.go('PATROLB');else R.ask(T(176),T(178),()=>R.go('PATROLB'));return true;}if(t==='TONNAGE LEADERS'){R.go('TONNAGE');return true;}if(t==='NIGHTCLUB'){R.go('RUMORS');return true;}
        if(t==='SAVE GAME'){store();R.go('SAVECAR');return true;}if(t==='VIEW CAREER'){R.go('DETAIL');return true;}if(t==='RETURN TO MAIN'){store();R.home('MAIN');return true;}}},
    PATROLB:{enter(st){const c=R.career;if(!c)return;const Gm=root.RabAotdGame||require('./aotdgame.js');const area=G?Gm.patrolArea(G,c.type,Math.min(7,c.period),Math.random):{grid:'AM'};
        const BQ=root.RabAotdBdu||(typeof require!=='undefined'?require('./aotdbdu.js'):null),sq=G&&BQ&&area.centre?BQ.grid(G,area.centre[0],area.centre[1]).slice(0,4):'';   /* the square as the saves keep it (+0x24): two letters, two figures (seen: AN65) */
        c.orders={area:area.id,grid:/^[A-Z]{2}\d\d$/.test(sq)?sq:(area.grid||'AM').slice(0,2)+String(Math.floor(Math.random()*90+10)),centre:area.centre};
        /* PS.EXE 0x6271: the first part by the career's days in port (+0x37) and the boat's patrols (+0x42): none, SHELL MISC line 9; a new
           boat, line 8 with the days; damage at the last patrol's end, line 7; else line 11; then the orders' line with no second part, the square, and one of the part of the war's four remarks (0x47748) */
        const days=c.portDays===undefined?(c.first?0:14):c.portDays|0,first=days===0?T(9):!(c.boatPatrols|0)?fmt(T(8),days):(c.lastDamage|0)?fmt(T(7),days):fmt(T(11),days);
        const rem=T(57+4*Math.min(7,c.period)+Math.floor(Math.random()*4));
        st.lines=wrap(A,'sw_sml4.fnt',fmt(T(10),first,'',c.orders.grid,rem),135);},   /* as seen in DOSBox: line 9, the orders' line 10, the remark last */
      button(st,it){if(it.text==='Accept'){R.mission={kind:'patrol'};const go=()=>o.start({kind:'patrol',career:R.career,orders:R.career.orders,realism:realGet()});   /* going out: the port film first (0xCA04, cf9a(0)), then the sea */
        if(o.films&&o.films.port){o.films.port(false,portCls(R.career),portRegion(R.career),R.career.emblem|0);R.afterFilm=go;}else go();return true;}if(it.text==='Realism'){R.go('REALISM');return true;}}},
    DEBRIEF:{enter(st){st.lines=wrap(A,'sw_sml4.fnt',R.summary||'',134);},button(st){const n=R.after||'CAREER';R.after=null;R.home(n);return true;}},
    TONNAGE:{enter(st){const l=careers().filter(Boolean).sort((a,b)=>b.tons-a.tons).slice(0,9);for(let k=0;k<9;k++){st.texts['N'+(k+1)]=l[k]?rankName(l[k].rank).slice(0,3)+'. '+l[k].name:'';st.texts['T'+(k+1)]=l[k]?String(l[k].tons):'';}
        const d=R.career?C.date(R.career.day):null;st.texts.D1=d?MON[d.m-1]:'';st.texts.D2=d?String(d.d):'';st.texts.D3=d?String(d.y):'';}},
    /* the nightclub (seen in DOSBox): the rumours of the last weeks (RUMORLOG.DAT, those within 45 days before the career's day: ours,
       matched on what it showed), oldest first; Next the following one, staying on the last; none, "It's quiet at the bar tonight" */
    RUMORS:{enter(st){const f=A.file('rumorlog.dat'),D=root.RabDyn||(typeof require!=='undefined'?require('../dynamix/files.js'):null);let L=[];
        try{if(f&&D)L=(root.RabAotd||require('./aotdfiles.js')).rumors(f,D.unpack);}catch(e){L=[];}const today=R.career?R.career.day:0;
        st.rum=L.filter(q=>{const d=C.dayOf(q.y,q.m,q.d);return d<=today&&d>today-45;});st.k=0;showR(st);},
      button(st,it){if(it.name==='next'){if(st.k<st.rum.length-1){st.k++;showR(st);}return true;}}},
    SAVECAR:{enter(st){st.lists.saved={rows:slots(),top:0,sel:R.careerSlot||0};},
      /* Save: kept in the browser, and written back in the shell's own format for the player's folder (SHELL\SW GAMEnn.SAV, a file to download),
         over the save it came from or another of his as the pattern for the bytes not read; the original loads it (checked in DOSBox) */
      button(st,it){if(it.text==='Save'){store();const c=R.career,sel=st.lists.saved.sel|0;let base=c&&c.saveBytes?new Uint8Array(c.saveBytes):null;
          for(let i=0;!base&&i<10;i++){const f=A.file&&A.file('game'+String(i).padStart(2,'0')+'.sav');if(f)base=f;}
          if(c&&c.fromSave&&base&&o.download){   /* only for a career that came from his own saves: no file nobody asked for */
           const D=C.date(c.day),RA=root.RabAotd||require('./aotdfiles.js');o.download('GAME'+String(sel).padStart(2,'0')+'.SAV',RA.careerSaveWrite(base,c,c.name+' in port '+D.m+'/'+D.d+'/'+String(D.y).slice(2)));}
          R.back();return true;}if(it.text==='Delete'){const l=careers();l[st.lists.saved.sel]=null;saveCareers(l);ON.SAVECAR.enter(st);return true;}}},
    /* the career's record as the original's (seen in DOSBox with a career saved in its own format): rank and name in the title, the
       patrols, tonnage, ships sunk and score in their boxes, each ship sunk (date, kind, tons) in the list, his award's picture */
    DETAIL:{enter(st){const c=R.career;if(!c)return;st.texts.rank=rankName(c.rank);st.texts.name=c.name;st.texts.patrols=String(c.patrols|0);st.texts.tonnage=String(c.tons|0);st.texts.sunk=String((c.sunk||[]).length);st.texts.score=String(c.score|0);
        const L=c.sunk||[],dt=q=>{const D=C.date(q.day||c.day);return D.m+'/'+D.d+'/'+String(D.y).slice(2);},kw=q=>q.kind==='escort'?T(154+Math.min(3,q.clsN|0)):q.kind==='warship'?T(158+Math.min(3,q.clsN|0)):T(163+(q.cls==='tanker'||q.clsN===1?1:q.cls==='troopship'||q.clsN===2?2:0));
        st.lists.date={rows:L.map(dt),top:0,sel:0};st.lists.ship={rows:L.map(kw),top:0,sel:0};st.lists.tons={rows:L.map(q=>String(q.tons|0)),top:0,sel:0};st.medal=Math.max(0,Math.min(4,c.medal|0));},
      button(st,it){const n=(R.career&&R.career.sunk||[]).length;for(const k of ['date','ship','tons']){const Ls=st.lists[k];if(!Ls)continue;if(it.text==='u')Ls.top=Math.max(0,(Ls.top|0)-1);if(it.text==='d')Ls.top=Math.min(Math.max(0,n-7),(Ls.top|0)+1);}return it.text==='u'||it.text==='d';}},
    BEST:{button(st,it){if(it.text==='BEST MISSIONS'){R.go('TOPSCOR',{top:'missions'});return true;}if(it.text==='TOP CAREERS'){R.go('TOPSCOR',{top:'careers'});return true;}if(it.text==='HISTORIC ACES'){R.go('TOPCOMM');return true;}}},
    /* the hall of fame: the player's own (TOP_MISS.DAT, TOP_CAR.DAT, from his copy) with ours, ten rows, the empty ones "---", the first lit (as seen) */
    TOPSCOR:{enter(st){const RA=root.RabAotd||require('./aotdfiles.js'),fl=A.file(st.top==='careers'?'top_car.dat':'top_miss.dat');let theirs=[];try{theirs=fl?RA.hallOfFame(fl):[];}catch(e){theirs=[];}
        const l=theirs.concat(st.top==='careers'?(careers().filter(Boolean).map(c=>({name:c.name,tons:c.tons,sunk:(c.sunk||[]).length,score:c.score}))):(keep.get('topMissions')||[])).sort((a,b)=>b.score-a.score).slice(0,10);
        st.texts.top=st.top==='careers'?T(149):T(150);for(const [k,f] of [['name','name'],['tonnage','tons'],['sunk','sunk'],['score','score']]){const rows=l.map(x=>String(x[f]));while(rows.length<10)rows.push(k==='name'?'---':'');st.lists[k]={rows,top:0,sel:0};}}},
    /* the top commanders as the original's (seen in DOSBox): their names in the tight list, the first lit; his own words wrapped to the box; his picture */
    TOPCOMM:{enter(st){const f=A.file('top_comm.lst'),a=f?(root.RabAotd||require('./aotdfiles.js')).articles(f):[];st.arts=a;st.lists.list={rows:a.map(x=>x.title),top:0,sel:0};showC(st);},
      list(st){showC(st);},button(st,it){const Ls=st.lists.list;if(it.name==='Button'&&it.text==='u'){Ls.sel=Math.max(0,Ls.sel-1);fit(Ls,7);showC(st);return true;}if(it.name==='Button'&&it.text==='d'){Ls.sel=Math.min(st.arts.length-1,Ls.sel+1);fit(Ls,7);showC(st);return true;}}},
    VEHICLE:{enter(st){const f=A.file('vehicle.lst');st.arts=f?(root.RabAotd||require('./aotdfiles.js')).articles(f):[];st.k=st.k||0;st.stats=false;st.view={yaw:0,pitch:0,zoom:1};showV(st);},
      /* as the original's (seen in DOSBox): the first's Previous and the last's Next greyed; the pad turns the shape (left, right, up, down), + and - bring it near and far */
      button(st,it){const n=st.arts.length;if(it.name==='next'){if(st.k<n-1){st.k++;showV(st);}return true;}if(it.name==='previous'){if(st.k>0){st.k--;showV(st);}return true;}
        if(it.name==='stats'){st.stats=!st.stats;showV(st);return true;}if(it.text==='Done'){R.back();return true;}
        const v=st.view||(st.view={yaw:0,pitch:0,zoom:1});if(it.name==='Button'){const cx=it.x+it.w/2,cy=it.y+it.h/2;
          if(cx>60)v.zoom=Math.max(.5,Math.min(4,v.zoom*(cy<150?1.25:.8)));else if(cx<30)v.yaw-=Math.PI/8;else if(cx>45)v.yaw+=Math.PI/8;else v.pitch=Math.max(-1.2,Math.min(1.2,v.pitch+(cy<145?-Math.PI/12:Math.PI/12)));return true;}}},
    OPTIONS:{}};
  function showV(st){const a=st.arts[st.k];if(!a)return;const L2=a.text.split('\n');st.texts.name=(L2[0]||a.title).trim();st.vehicle=a.title.toLowerCase();
    const body=st.stats?(L2[1]||'').split('|').join('\n'):L2.slice(2).join(' ');st.lines=wrap(A,'sw_sml4.fnt',body,212);st.texts.description='';}
  function fit(Ls,n){if(Ls.sel<Ls.top)Ls.top=Ls.sel;if(Ls.sel>=Ls.top+n)Ls.top=Ls.sel-n+1;}
  function showC(st){const a=st.arts[st.lists.list.sel];st.lines=a?wrap(A,'sw_sml4.fnt',a.text,274):[];st.pic=st.lists.list.sel;}
  function showR(st){st.lines=wrap(A,'sw_sml4.fnt',st.rum&&st.rum.length?st.rum[st.k].text:T(168),245);}
  function show(st){const a=st.arts[st.lists.list.sel];st.lines=a?wrap(A,'sw_sml4.fnt',a.text,258):[];}
  function mineOf(st,name){const ch={};for(const [k,v] of Object.entries(st.picks)){picks[name+'.'+k]=v;}const p=st.picks;
    return {sub:p.sub,crew:p.crew,pack:p.pack,convoy:p.convoy,escort:p.escort,air:p.air,time:p.time,weather:p.weather,period:p.period,target:p.target!==undefined?p.target:p.warship};}
  /* the mission's difficulty (game, PS.EXE 0x5164): 100, then for each choice times its share (career.yaml
     mission_difficulty), each step cut to a whole number; the convoy's size and the pack for a convoy, the target for a warship */
  function difficulty(p,convoy){const D=(RU.career&&RU.career.mission_difficulty)||{};let d=100;const by=(t,k)=>{const v=(D[t]||[])[k|0];d=Math.trunc(d*(v===undefined?100:v)/100);};
    by('sub',p.sub);by('crew',p.crew);if(convoy)by('convoy',p.convoy);else by('warship',p.target!==undefined?p.target:p.warship);by('escort',p.escort);by('air',p.air);
    if(convoy)by('pack',p.pack);by('time',p.time);by('weather',p.weather);by('period',p.period);return d;}
  R.difficulty=difficulty;
  function diff(st){st.texts.difficulty=difficulty(st.picks,R.screen==='CONVOY')+'%';}
  function upd(st){st.texts.difficulty=C.factor(REAL,st.r)+'%';}
  function store(){if(!R.career)return;const l=careers();if(R.careerSlot===undefined)R.careerSlot=l.length;l[R.careerSlot]=R.career;saveCareers(l);R.saved=JSON.stringify(R.career);}
  R.store=store;
  /* the end of a mission or a patrol (aotd/aotdsea.js) */
  R.result=rep=>{rep=rep||{};const f=C.factor(REAL,realGet());
    if(R.mission&&R.mission.kind!=='patrol'||!R.career){const sc=C.score(RU.career||{},rep.sinkings||[]),M=R.mission||{};let s=Math.trunc(sc.score*f/100);   /* the realism factor, then (PS.EXE 0x6C2E) the mission's difficulty; half for a boat lost, a quarter off one ended early */
      if(M.kind==='convoy'||M.kind==='warship'){s=Math.trunc(s*difficulty(M.choices||{},M.kind==='convoy')/100);if(rep.lost)s>>=1;else if(rep.early)s-=s>>2;}
      if(M.kind!=='training'){const top=keep.get('topMissions')||[];top.push({name:R.career?R.career.name:'Kaleun',tons:sc.tons,sunk:(rep.sinkings||[]).length,score:s});keep.set('topMissions',top.sort((a,b)=>b.score-a.score).slice(0,10));}   /* a training mission (ours) goes in no hall of fame */
      /* the shell's own summary (PS.EXE 0x46051: "%d %s %d\nU-%d, %s U-boat\n\n%s: %d\n%s: %ld\n%s: %ld\n%s"), KILLED IN ACTION! for a boat lost (as seen in DOSBox) */
      const Dd=C.date((M.day||14805)+Math.max(0,(rep.days||1)-1)),hd=Dd.d+' '+MON[Dd.m-1]+' '+String(Dd.y).slice(2)+'\nU-'+(M.number||64)+', '+typeName(M.choices&&M.choices.sub!==undefined?M.choices.sub:3)+' U-boat\n\n';
      R.summary=hd+T(140)+': '+(rep.sinkings||[]).length+'\n'+T(141)+': '+sc.tons+'\n'+T(142)+': '+s+(rep.lost?'\n'+T(rep.captured?136:137):'')+(C.singleMedal(RU.career||{},s,rep.lost&&!(M.kind==='convoy'||M.kind==='warship'))>0?'\n'+medalName(C.singleMedal(RU.career||{},s,rep.lost&&!(M.kind==='convoy'||M.kind==='warship'))):'');
      /* the shell plays the port coming home after a single mission too (seen in DOSBox, round 13: a convoy encounter's "broken contact"
         end, then the quay and the summary; 0xCA1A takes every mission's report alike), unless the boat was lost or the mission cut short */
      if(o.films&&o.films.port&&!rep.lost&&!rep.early){const ty=M.choices&&M.choices.sub!==undefined?M.choices.sub|0:3;o.films.port(true,portCls({type:ty}),portRegion({port:simoutPort(2)}),0,(rep.sinkings||[]).reduce((n,q)=>{n[q.kind==='warship'?'warships':q.kind==='escort'?'escorts':'merchants']++;return n;},{warships:0,escorts:0,merchants:0}));}
      R.after='SINGLE';R.home('DEBRIEF');return;}
    const c=R.career;if(rep.port!==undefined&&rep.port>=0)c.port=rep.port;else if(c.port===undefined)c.port=c.base;const r=C.endPatrol(RU.career||{},c,{sinkings:rep.sinkings,days:rep.ended!==undefined?rep.ended:rep.days,lost:rep.lost,early:rep.early,factor:f,damage:rep.damage});R.lastReport=r;
    const sc=C.score(RU.career||{},rep.sinkings||[]);
    /* the shell's own (PS.EXE 0x46005): the date, the commander, his boat; the patrol's ships, tonnage and score; the career's tonnage and score */
    const ended=((r.lines||[]).find(l=>l[0]==='ended')||[0,c.day])[1],Dc=C.date(ended),psc=((r.lines||[]).find(l=>l[0]==='score')||[0,0,0])[2];
    let s=Dc.d+' '+MON[Dc.m-1]+' '+String(Dc.y).slice(2)+'\n'+rankName(c.rank)+' '+c.name+'\nU-'+c.number+', '+typeName(c.type)+' U-boat\n\n'+T(140)+': '+(rep.sinkings||[]).length+'\n'+T(141)+': '+sc.tons+'\n'+T(142)+': '+psc+'\n\n'+T(143)+': '+c.tons+'\n'+T(144)+': '+c.score+'\n';
    /* the format's last line (seen in DOSBox, rounds 12 and 16: after a whole patrol, after a medal, after a promotion): the crew's
       quality, nothing else; the date is the day the patrol ended (seen: 23 JUL 42 for a patrol begun and ended that day), the
       days in port are told by the next orders */
    /* the last line by the patrol's outcome (PS.EXE 0x8142, read in round 18): home (3) the crew's quality; the war over (4, set at
       0x6EFD when the part of the war passes 7) WAR OVER!; captured (2) CAPTURED!; lost (0), by aircraft (1) or a fatal error (5)
       KILLED IN ACTION! (SHELL.TXT 135 to 137) */
    if(r.over==='lost with the boat')s+=T(rep.captured?136:137);else if(r.over)s+=T(135);else s+=T(104)+': '+T(105+Math.max(0,Math.min(2,c.crew|0)));
    R.summary=s;store();
    /* the newspaper and the ceremonies, as the shell plays them after a patrol (PS.EXE 0xCA1A): lost (by aircraft, captured) the paper;
       a medal the paper (Victorious) and the medal's ceremony; else a promotion the paper (Promoted) and the rank's */
    if(o.films){const FL=o.films,nm=rankName(c.rank)+' '+c.name;
      if(r.over!=='lost with the boat'&&!rep.early)FL.port(true,portCls(c),portRegion(c),c.emblem|0,(rep.sinkings||[]).reduce((n,q)=>{n[q.kind==='warship'?'warships':q.kind==='escort'?'escorts':'merchants']++;return n;},{warships:0,escorts:0,merchants:0}));   /* home: the port first (0xCA68: unless the patrol was cut short) */
      if(r.over==='lost with the boat'){const ev=rep.captured?1:rep.byAir?2:0;FL.paper(ev,T([115,116,115][ev]),nm+T(108+ev));}
      else if(r.over&&/war/i.test(r.over)){FL.paper(5,T(119),T(113));}   /* the war over (outcome 4, 0xCA31): the port and this paper only, no ceremony */
      else if(r.medal>0){FL.paper(3,T(117),nm+T(111));FL.medal(r.medal,medalName(r.medal));}
      else if(r.rank>0){FL.paper(4,T(118),nm+T(112)+' '+rankName(r.rank)+'.');FL.rank(rankName(r.rank),r.rank);}}
    R.newOrders=r.boat>=0?fmt(T(4),c.number,typeName(c.type)):'';if(r.lines.find(l=>l[0]==='flotilla'&&l[1]!==l[2]))R.newOrders+=(R.newOrders?'  ':'')+fmt(T(121),flotName(c.flotilla),baseName(c.base));
    R.after=c.over?'MAIN':R.newOrders?'CAREERC':'CAREER';R.home('DEBRIEF');};
  /* ---- input */
  const items=()=>{if(R.dialog){const DL=L(R.dialog.tem);if(DL)return DL.items.map((q,k)=>q.name==='button_1'?Object.assign({},q,{text:R.dialog.b1}):q.name==='button_2'?Object.assign({},q,{text:R.dialog.b2}):q);}return (L(R.screen)||{items:[]}).items;};
  /* a film playing (aotd/aotdfilms.js): drawn over everything, with our Skip button (the original skips on a key) */
  const SKIP={x:262,y:184,w:52,h:13};R.filmNow=null;R.films=o.films||null;
  R.afterFilm=null;R.filmDraw=()=>{const FL=o.films;if(FL&&!FL.active&&R.afterFilm){const f=R.afterFilm;R.afterFilm=null;f();return null;}if(!FL||!FL.active)return null;const D=FL.draw(R.filmNow!==null?R.filmNow:Date.now());if(!D)return FL.active?R.filmDraw():null;
    const B=S.LOOKS.button[2000],near=c=>{let k=0,b=1e9;for(let i=0;i<256;i++){const d=Math.abs(D.pal[i*4]-c[0])+Math.abs(D.pal[i*4+1]-c[1])+Math.abs(D.pal[i*4+2]-c[2]);if(d<b){b=d;k=i;}}return k;};
    const fc=near([89,89,89]),lt=near([150,150,150]),dk=near([30,30,30]);S.rect(D.px,SKIP.x,SKIP.y,SKIP.w,SKIP.h,fc);S.ring(D.px,SKIP.x,SKIP.y,SKIP.w,SKIP.h,[lt,lt,dk,dk]);
    const t='Skip',tw=S.measure(A,'sw_sml4.fnt',t);S.text(A,D.px,'sw_sml4.fnt',t,SKIP.x+((SKIP.w-tw)>>1),SKIP.y+2,[0,lt,lt,lt]);return D;};
  R.draw=()=>{const FD=R.filmDraw();if(FD)return FD;const Ly=L(R.screen);if(!Ly)return null;const st=R.state;const extra=[];
    const D=S.draw(A,Ly,{hide:R.bare?Ly.items.map((q,k)=>k):[],disabled:R.screen==='VEHICLE'&&st.arts?[st.k<=0?'previous':'',st.k>=st.arts.length-1?'next':'']:R.screen==='RUMORS'&&st.rum&&st.k>=st.rum.length-1?['next']:[],texts:st.texts,picks:st.picks,checks:st.checks,lists:st.lists,hover:R.hover,down:R.down,caret:st.caretItem?Ly.items.findIndex(x=>x.name===st.caretItem):-1,
      after(px,pal){if(st.lines){const box=Ly.items.find(x=>x.type===2&&/brief|summary|Orders|text|description|rumor/i.test(x.name))||Ly.items.find(x=>x.type===8&&x.w>100&&x.h>60);
          if(box){const lab=box.type===2,ox=lab?0:3,oy=lab?2:3;st.lines.forEach((l,k)=>{const y=box.y+oy+k*10;if(y+9<=box.y+box.h+(R.screen==='VEHICLE'?4:0))S.text(A,px,'sw_sml4.fnt',l,box.x+ox,y,[0,188,184,178]);});}}   /* in a label at its corner, two down; in a box three in (as seen in DOSBox) */
        if(R.screen==='VEHICLE'&&st.vehicle){/* the screen's 100 m bar under the shape, the original's (seen in DOSBox): 287 pixels at y 109, its ends' ticks, "100 meters" */
          let k=1,b=1e9;for(let i=1;i<256;i++){const v=pal[i*4]+pal[i*4+1]+pal[i*4+2];if(v<b){b=v;k=i;}}R.barInk=k;S.rect(px,17,109,286,1,k);S.rect(px,17,106,1,7,k);S.rect(px,302,106,1,7,k);const t='100 '+T(175);const F='sw_sml4.fnt',tw=S.measure(A,F,t);S.text(A,px,F,t,160-(tw>>1),F==='sw_sml4.fnt'?110:113,[0,k,k,k]);
          }
        /* the menus' films in their boxes (CONV, WARS, HIST.DDA, read in round 10), looping at the film's own rate */
        {const FILM={CONVOY:'conv.dda',WARSHIP:'wars.dda',HISTORIC:'hist.dda'}[R.screen],box=FILM&&Ly.items.find(x=>x.name==='anim_box');
          if(box){const k='dda:'+FILM;if(!A.cache.has(k)){let F=null;try{const f=A.file(FILM);F=f?(root.RabAotd||require('./aotdfiles.js')).dda(f):null;}catch(e){F=null;}A.cache.set(k,F);}
            const F=A.cache.get(k);if(F&&F.frames.length){const n=R.filmFrame!==undefined?R.filmFrame:Math.floor(Date.now()/1000*F.rate),fr=F.frames[((n%F.frames.length)+F.frames.length)%F.frames.length],bx=box.x+2,by=box.y+2,w=Math.min(F.w,box.w-4),h=Math.min(F.h,box.h-4);
              for(let y=0;y<h;y++)for(let x=0;x<w;x++)px[(by+y)*320+bx+x]=fr[y*F.w+x];}}}
        if(R.screen==='DETAIL'&&st.medal!==undefined){const it=Ly.items.find(x=>x.type===4&&x.name==='medal'),P=it&&A.pics(it.file),p=P&&P[st.medal];if(p){S.rect(px,it.x,it.y,it.w,it.h,0);S.blit(px,p,it.x+Math.floor((it.w-p.w)/2),it.y+Math.floor((it.h-p.h)/2));}}
        if(R.screen==='TOPCOMM'&&st.pic!==undefined){const it=Ly.items.find(x=>x.type===5&&x.name==='Picture'),P=it&&A.pics(it.file),p=P&&P[st.pic];if(p)S.blit(px,p,it.x+Math.floor((it.w-p.w)/2),it.y+Math.floor((it.h-p.h)/2));}
        if(R.screen==='NEWCARE'){const P=A.pics('emblem2.bmp'),p=P&&P[st.emblem|0],it=Ly.items.find(x=>x.name==='Emblem');if(p&&it){S.rect(px,it.x,it.y,it.w,it.h,180);S.blit(px,p,it.x+Math.round((it.w-p.w)/2),it.y+Math.round((it.h-p.h)/2));}}
        if(o.decorate)o.decorate(R.screen,px,st,Ly);}});
    if(D&&Ly.rab&&o.badge&&!R.bare&&!R.dialog)o.badge(D,Ly.rab);
    if(D&&R.dialog){const Q=R.dialog,DL=L(Q.tem);if(DL){const tx={title:Q.title,Label:Q.title};DL.items.forEach((q,k)=>{if(q.name==='button_1')tx[k]=Q.b1;if(q.name==='button_2')tx[k]=Q.b2;});
      const box=DL.items.find(q=>q.name==='text'),lines=box?wrap(A,'sw_sml4.fnt',Q.text,box.w-2):[];
      const D2=S.draw(A,DL,{texts:tx,lists:Q.list?{Roster:Q.list}:{},hover:R.hover,down:R.down,after(px){lines.forEach((l,k)=>{if(box&&box.y+2+k*10+9<=box.y+box.h+2)S.text(A,px,'sw_sml4.fnt',l,box.x,box.y+2+k*10,[0,188,184,178]);});}},D);D2.pal=D.pal;return D2;}}   /* one palette: the screen's under it */
    return D;};
  /* the shell's own question (TWOBUTTO.TEM, ONEBUTTO.TEM) over the screen: yes and no, or one button (as seen in DOSBox) */
  R.ask=(title,text,yes,no,one)=>{R.dialog={tem:one?'ONEBUTTO':'TWOBUTTO',title,text,yes,no,b1:one?T(129):T(125),b2:T(126)};R.hover=-1;R.down=-1;};
  R.move=(x,y)=>{R.hover=S.hit((R.dialog?L(R.dialog.tem):L(R.screen))||{items:[]},x,y);};
  /* a press off the panel shows the whole painting, the next press anywhere brings the panel back (as seen in DOSBox) */
  R.bare=false;
  const answer=yes=>{const Q=R.dialog;R.dialog=null;const f=yes?Q.yes:Q.no;if(f)f();};
  R.click=(x,y,btn)=>{if(o.films&&o.films.active){o.films.skip();return;}if(R.dialog){const DL=L(R.dialog.tem),i=DL?S.hit(DL,x,y):-1;if(i>=0){const q=DL.items[i],n=q.name,Ls=R.dialog.list;
      if(Ls&&q.type===9){const k=(Ls.top||0)+Math.floor((y-q.y-1)/9);if(k>=0&&k<Ls.rows.length){if(k===Ls.sel&&R.dialogLast&&Date.now()-R.dialogLast<400){R.dialogSel=k;answer(true);return;}Ls.sel=k;R.dialogLast=Date.now();}return;}
      if(Ls&&(n==='Up'||n==='Down')){Ls.sel=Math.max(0,Math.min(Ls.rows.length-1,Ls.sel+(n==='Up'?-1:1)));if(Ls.sel<Ls.top)Ls.top=Ls.sel;if(Ls.sel>=Ls.top+6)Ls.top=Ls.sel-5;return;}
      if(Ls&&n==='OK'){R.dialogSel=Ls.sel;answer(true);return;}if(n==='button_1')answer(true);else if(n==='button_2'||n==='Cancel')answer(false);}return;}
    const Ly=L(R.screen);if(!Ly)return;if(R.bare){R.bare=false;return;}const i=S.hit(Ly,x,y);
    if(i<0){if(Ly.scr&&!Ly.items.some(q=>q.type!==6&&x>=q.x&&y>=q.y&&x<q.x+q.w&&y<q.y+q.h))R.bare=true;return;}const it=Ly.items[i],st=R.state,h=ON[R.screen]||{};
    if(it.type===17){const rows=choices(it);if(rows.length<2||!L('GETFROML')){const n=rows.length||1;st.picks[it.name]=((st.picks[it.name]|0)+(btn===2?n-1:1))%n;if(h.pick)h.pick(st,it);return;}
      /* a choice opens the shell's list to choose from (GETFROML.TEM), as seen in DOSBox: Select or Cancel */
      const sel=st.picks[it.name]|0;R.dialog={tem:'GETFROML',title:(it.title||'').replace(/^U-boat/,'Uboat'),rows,list:{rows,top:Math.max(0,sel-5),sel},yes:()=>{st.picks[it.name]=R.dialogSel;if(h.pick)h.pick(st,it);}};R.hover=-1;R.down=-1;return;}
    if(it.type===14){st.checks[it.name]=!(st.checks[it.name]!==undefined?st.checks[it.name]:it.checked);if(h.check)h.check(st,it);return;}
    if(it.type===15){st.caretItem=it.name;return;}
    if(it.type===9){const Ls=st.lists[it.name];if(Ls){const F=A.font('sw_sml4.fnt'),k=Math.floor((y-it.y)/(it.look===1010?9:F?F.h:10))+(Ls.top||0);if(k<Ls.rows.length){Ls.sel=k;if(h.list)h.list(st,it);}}return;}
    if(it.type===1)press(it,i,Ly);};
  function press(it,i,Ly){const st=R.state,h=ON[R.screen]||{};if(it.rab){o.rabblings();return;}if(h.button&&h.button(st,it,i,Ly))return;
    if(it.action===104){if(o.leave)o.leave();return;}
    if(it.action===7000){if(o.library)o.library();return;}   /* ON-LINE MANUAL: our Library */
    if(/^(Cancel|Done|RETURN TO MAIN|Return)$/i.test(it.text||'')){R.back();return;}
    const to=NAMES[it.action];if(to&&L(to)){if(to==='MAIN')R.home('MAIN');else R.go(to);}}
  R.key=(code,ch)=>{const num={Enter:13,Escape:27,' ':32,Space:32,ArrowUp:38,ArrowDown:40}[code]||code;if(o.films&&o.films.active){if(num===27||num===13||num===32)o.films.skip();return;}if(R.dialog){const Ls=R.dialog.list;if(Ls&&(num===38||num===40)){Ls.sel=Math.max(0,Math.min(Ls.rows.length-1,Ls.sel+(num===38?-1:1)));if(Ls.sel<Ls.top)Ls.top=Ls.sel;if(Ls.sel>=Ls.top+6)Ls.top=Ls.sel-5;return;}if(Ls&&num===13)R.dialogSel=Ls.sel;if(num===13)answer(true);else if(num===27)answer(R.dialog.tem==='ONEBUTTO');return;}const Ly=L(R.screen);if(!Ly)return;if(R.bare){R.bare=false;return;}const st=R.state;
    if(st.caretItem&&(ch&&ch.length===1&&/[ -~]/.test(ch)||code==='Backspace')){const k=st.caretItem,v=st.texts[k]||'';st.texts[k]=code==='Backspace'?v.slice(0,-1):(v+ch).slice(0,20);return;}
    const want=code==='Enter'?13:code==='Escape'?27:0;
    if(want){const b=Ly.items.find(x=>x.type===1&&x.key===want);if(b){press(b,Ly.items.indexOf(b),Ly);return;}
      if(want===27){if(R.screen!==HOME)R.back();return;}
      if(want===13&&st.caretItem){const s=Ly.items.find(x=>x.type===1&&/^(Select|OK|Accept)$/.test(x.text||''));if(s)press(s,Ly.items.indexOf(s),Ly);return;}}
    /* arrows and Enter walk the buttons, for a keyboard alone */
    const btns=Ly.items.map((x,i)=>[x,i]).filter(([x])=>x.type===1||x.type===17||x.type===14);if(!btns.length)return;
    if(code==='ArrowDown'||code==='ArrowUp'||code==='Tab'){let k=btns.findIndex(([,i])=>i===R.hover);k=(k+(code==='ArrowUp'?btns.length-1:1))%btns.length;if(k<0)k=0;R.hover=btns[k][1];return;}
    if((code==='Enter'||code===' ')&&R.hover>=0){const it=Ly.items[R.hover];R.click(it.x+1,it.y+1,1);}};
  R.items=items;R.enter=enter;R.ON=ON;R.T=T;
  enter(HOME);
  return R;}
const api={create,NAMES,wrap};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdRooms=api;
})(typeof window!=='undefined'?window:globalThis);
