/* Rabblings Engine: Red Baron 3D's chalk boards and maps, drawn as the game draws them. Our own code. Every picture, font
   and word is the player's own (rbshell.vol, the Single folder, the maps); the places are the game's, found on the
   original's own screens run under Wine (see redbaron/FORMATS.md, "The books, boards and maps").

     RabRBBoard.create(env)   from rbrooms.js: {brief(R, m, o), debrief(R, log, o), planner(R, o), flightPlan(R, m, o), model(m)}
       brief       the briefing board (planchlk.bmp in planner.pal, chalk10.pft): the summary; Continue: the kneeboard
                   (kneebrd.dib) with the navigation chart (the region's map twice over, the route, its marks), the en route
                   and target formations (formatn.bmp, formicon.pba), the reconnaissance photograph (recon.dib); Replay, Done
       debrief     the map replaying the flight's events (the map twice over, mapicon2.pba, info12.pft; Enter for the next,
                   Escape to the board), then the blackboard: the score, the result and the flight's members; Replay, Done
       planner     the mission builder: the initial conditions board, then the region's map at half size with its marks and
                   legend, the Create Flight card, the start and target picked on the map, the flight's panel, and the
                   board of its pilots and their ordnance; Save (buildsav.pba) keeps it with the missions
   Every box is a button: a tap or click, Tab and Enter; Escape is Done (or Cancel). */
(function(root){
'use strict';
const PG=()=>root.RabRBPage||(typeof require!=='undefined'?require('./rbpage.js'):null);
const pad=n=>String(n).padStart(2,'0'),hh=ms=>{const m=Math.floor(ms/6e4);return pad(Math.floor(m/60)%24)+':'+pad(m%60);};
const MILE=1609.344,MU=26.2;
/* (game) where things stand on the boards, found on the original's screens */
const TABS=[[55,'FRONT'],[149,'FLANDERS'],[246,'MARNE'],[349,'VERDUN'],[448,'ALSACE']],RING_X=[66,159,256,359,458,559];
const LINE=[57,94,128,162];   /* the chalk summary: x, then the rows of its lines (Mission, Flight, Leader) */
const KNEE={board:[330,15],map:[338,31,284,368],form:[340,31],photo:[340,30],tabs:{nav:[345,372,165,18],en:[341,401,138,18],tg:[482,401,138,18],photo:[341,424,280,18]}};
const NEAR_MILES=4;   /* (ours) the debrief's map shows the places within so many miles of his route */
const KIND_ICON={0:0,2:2,3:4,4:5,5:6,7:14,8:15};   /* a landmark's kind to its mark in mapicons.pba (three sizes each, 8, 16 and 32 dots) */
function create(env){
  const doc=document,vol=env.vol,C=root.RabRBCampaign,K=root.RabRBCareer,SG=root.RabRBSingle,P_=PG();
  const cache={};const once=(k,f)=>k in cache?cache[k]:(cache[k]=f());
  const pic=n=>once('p:'+n,()=>{const b=vol.get(n);try{return b?root.RabRB.bitmap(b):null;}catch(e){return null;}});
  const pba=n=>once('a:'+n,()=>{const b=vol.get(n);try{return b?root.RabRBShell.pictures(b):[];}catch(e){return [];}});
  const pal=n=>once('l:'+n,()=>{const b=vol.get(n);return b?root.RabRB.palette(b):null;});
  const font=n=>once('f:'+n,()=>{const b=vol.get(n);try{return b?P_.font(b):null;}catch(e){return null;}});
  const strings=n=>once('s:'+n,()=>{const b=vol.get(n);try{return b?C.strings(b):new Map();}catch(e){return new Map();}});
  const BS=k=>strings('briefstr.dat').get(k)||'',DS=k=>strings('debrfstr.dat').get(k)||'',PS=k=>strings('planrstr.dat').get(k)||'';
  const pct=(v,of)=>(v/of*100)+'%';
  const wrap=(F,t,w,ind)=>{if(!F)return [t];const out=[];let cur='',first=true;for(const wd of String(t).split(' ')){const tr=cur?cur+' '+wd:wd;if(F.width(tr)>(first?w:w-(ind||0))&&cur){out.push(cur);cur=wd;first=false;}else cur=tr;}if(cur)out.push(cur);return out;};
  const dateWords=d=>{const t=C.dateOf(d);return (PS(1000+t.m-1)||'')+' '+t.d+', '+t.y;};
  const files=()=>{const r=env.rb();return r&&r.files;};
  /* where a map lies on the globe: the map's own fit (rbfly.js fitGeo, from its landmarks and aerodromes), kept */
  const geos={};async function geo(map){if(geos[map])return geos[map];const F=files(),T=root.RabRBTed,FL=root.RabRBFly;if(!F||!T||!FL)return null;
    const b=await env.read('BARON'+map+'.TED');if(!b)return null;try{const m=T.read(b),L=root.RabRB.landmarks(F.get('lndmrks'+map+'.dat'));geos[map]={g:FL.fitGeo(m,F,L),L,cell:m.grid(4).cell};}catch(e){geos[map]=null;}return geos[map];}
  /* a single mission's place (its units: 26.2 to the metre) on its region's map, in the map's dots */
  const unitsXY=(G,map,x,y)=>{if(!G)return null;const xc=x/G.cell,yc=y/G.cell,lon=(xc-G.g.bx)/G.g.kx,lat=(yc-G.g.by)/G.g.ky;return P_.mapXY(map,lat,lon);};
  const worldXY=(G,map,X,Z)=>G?unitsXY(G,map,X*MU,-Z*MU):null;
  const marks=map=>once('lm:'+map,()=>{const F=files();try{return F?root.RabRB.landmarks(F.get('lndmrks'+map+'.dat')):[];}catch(e){return [];}});
  const divisions=map=>once('dv:'+map,()=>{const F=files();try{return F&&F.has('brigade'+map+'.dat')?C.divisions(F.get('brigade'+map+'.dat')):[];}catch(e){return [];}});
  /* the page and its buttons, as the books' (rbbooks.js) */
  function page(R,palName){const PL=pal(palName||'planner.pal'),pg=P_.page(640,480),hot=[];
    const B={pg,PL,ink:P_.near(PL,0,0,0),white:P_.near(PL,255,255,255),red:P_.near(PL,200,30,20),yellow:P_.near(PL,240,200,20),blue:P_.near(PL,40,60,200),grey:P_.near(PL,200,200,200),
      clear(){pg.fill(0,0,640,480,0);for(const h of hot)h.remove();hot.length=0;R.chalk=[];},show(){pg.paint(env.sc,B.PL);},   /* R.chalk: the words written, for rblayout.js */
      hot(id,x,y,w,h,tip,fn,o={}){const b=doc.createElement('button');b.type='button';b.className='rhot'+(o.cls?' '+o.cls:'');b.dataset.id=id;b.title=tip;b.setAttribute('aria-label',tip);
        b.style.cssText='position:absolute;padding:0;margin:0;border:0;background:transparent;cursor:pointer;z-index:3;left:'+pct(x,640)+';top:'+pct(y,480)+';width:'+pct(w,640)+';height:'+pct(h,480);
        b.onclick=e=>{env.click();fn(e,b);};R.append(b);hot.push(b);return b;},
      text:(f,s,x,y,c,o)=>{(R.chalk||(R.chalk=[])).push({s:String(s),x,y});return pg.text(typeof f==='string'?font(f):f,s,x,y,c==null?B.ink:c,o);},
      centre(f,s,cx,y,c,o){const F=typeof f==='string'?font(f):f;if(!F)return;(R.chalk||(R.chalk=[])).push({s:String(s),x:cx,y});pg.text(F,s,cx-Math.floor(F.width(s)*((o&&o.zoom)||1)/2),y,c==null?B.ink:c,o);},
      keys(map){if(R.boardKeys)removeEventListener('keydown',R.boardKeys,true);   /* one set of keys a room: a page drawn over another takes them over */const keyH=e=>{if(!R.isConnected){removeEventListener('keydown',keyH,true);return;}if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName)&&!/Escape|Enter/.test(e.code))return;const f=map[e.code];if(f){e.preventDefault();e.stopImmediatePropagation();f();}};R.boardKeys=keyH;addEventListener('keydown',keyH,true);}};
    return B;}
  /* the board: planchlk.bmp (with its rings), the region tabs along the top (planbrd.dib), the region's ring red */
  function board(B,region){B.pg.blit(pic('planchlk.bmp'),-1,1,{solid:true});B.pg.blit(pic('planbrd.dib'),0,0,{solid:true});const S=pba('buttons.pba');if(region!=null&&S[10])B.pg.blit(S[10],RING_X[region],22);}
  /* a chalk box button (game: drawn, with chalk words) */
  const chalkBox=(B,id,x,y,w,label,tip,fn)=>{B.pg.rect(x,y,w,20,B.white);B.pg.rect(x+1,y+1,w-2,18,B.grey);B.centre('chalk10.pft',label,x+w/2,y+2);return B.hot(id,x,y,w,20,tip,fn,{cls:'plate'});};

  /* ---------------- the brief: what the board says, from the mission ---------------- */
  async function model(m){const w=await env.W(),out={squadron:'',day:null,kind:'',target:'',miles:null,flight:1,takeoff:'',crew:[],wps:[],map:m&&m.map!=null?m.map:0,formEn:0,formTg:0,targetKind:null};
    if(!m)return out;const sqs=strings('snames.dat');
    /* a career's mission as the game's mission generator made it (rbplan.js): briefed as a mission of the game's own */
    if(m.career&&!m.plan&&root.RabRBCareerPlan){const pl=env.pilot&&env.pilot();if(pl&&pl.next){m.plan=await root.RabRBCareerPlan(pl.next,pl);}}
    if((m.file||m.plan)&&SG){let f;if(m.plan&&root.RabRBPlan){f=root.RabRBPlan.file(m.plan,env.pilot&&env.pilot());f.problems=[];}else{const got={};for(const e of ['dat','mis','dsc'])got[e]=await env.read((m.file+'.'+e).toUpperCase());f=SG.read(got);}if(f.problems.length)return Object.assign(out,{error:f.problems.join(' ')});
      const FT=SG.playerFlight(f.mis),G=await geo(f.dat.map),L=marks(f.dat.map),nDiv=divisions(f.dat.map).length;
      out.map=f.dat.map;out.day=C.fromJulian(f.dat.day);{const q=w&&w.sq.get(FT.squadron);out.squadron=(q?q.name.replace(/\s+/g,' ').trim():'')+' '+(BS(200+(q?q.roleNo:1))||'');}   /* (game) the squadron's own short name and its role: 1 Fighter Squadron */
      /* (game) a French or German machine's boards are in kilometres and metres, as its dials (cockpit.dat's panel) */
      {const pn=env.panelOf?env.panelOf(FT.planes[f.mis.player.position]):'';out.metric=/^panel[fg]/i.test(pn||'');out.unit=BS(out.metric?1011:1010)||(out.metric?'kilometers':'miles');out.hUnit=BS(out.metric?1031:1030)||(out.metric?'m':'ft');}
      out.kind=BS(300+FT.type);out.flight=m.plan&&m.plan.flightNo?m.plan.flightNo:f.mis.flights.indexOf(FT)+1;if(m.plan){const g=m.plan.flights.find(x=>x.id===FT.id);FT.crew0=g&&g.crew;}out.takeoff=hh(FT.start);
      const kindOf=wp=>{const at=SG.place(wp.place,nDiv);if(at.division!=null)return 6;const l=L[at.landmark];return l?l.kindNo:null;};
      FT.waypoints.forEach((wp,i)=>{const k=kindOf(wp);out.wps.push({n:i+1,time:hh(wp.ms),ft:Math.round(wp.alt/8*(out.metric?.3048:1)),kind:k,action:wp.action,target:wp.action===3||wp.action===4&&i===1||[5,7,8,13].includes(wp.action),form:wp.formation,en:wp.enroute,xy:unitsXY(G,f.dat.map,wp.x,wp.y)});});
      const tg=out.wps.find(x=>x.target)||out.wps[1];if(tg){out.targetKind=FT.reach>0?FT.targetKind:tg.kind;out.target=BS(400+(out.targetKind==null?6:out.targetKind));out.miles=SG.away(FT,out.metric);tg.target=true;out.formTg=tg.form;}
      out.formEn=(FT.waypoints[1]||FT.waypoints[0]).enroute||0;
      const pl=f.dat.pilot||{};const rankOf=()=>{const n=w&&w.sq.get(FT.squadron)?w.sq.get(FT.squadron).nation:'british';return (K&&w?K.ranks(w,n)[pl.rank|0]:'')||'';};
      for(let i=0;i<FT.count;i++){const pid=FT.pilots[i];let who='',short='';if(i===f.mis.player.position){who=rankOf()+' '+(pl.surname||'Doe');const n=w&&w.sq.get(FT.squadron)?w.sq.get(FT.squadron).nation:'british';short=(K&&w?K.abbr(w,n,pl.rank|0):'')+' '+(pl.surname||'Doe');}else if(m.plan&&FT.crew0){const c=FT.crew0[i]||{},n=w&&w.sq.get(FT.squadron)?w.sq.get(FT.squadron).nation:'british',sn=String(c.name||'').split(' ').pop();who=((K&&w?K.ranks(w,n)[c.rank|0]:'')||'')+' '+sn;short=((K&&w?K.abbr(w,n,c.rank|0):'')||'')+' '+sn;}   /* (game) a squadron pilot by his rank and surname */
          else{const p=SG.pilot?SG.pilot(pid,{pilots:w?w.pilots:[],extras:f.dat.extras,side:w&&w.sq.get(FT.squadron)?w.sq.get(FT.squadron).side:null,nation:w&&w.sq.get(FT.squadron)?w.sq.get(FT.squadron).nation:null}):null;who=p&&p.name?p.name:'';if(p&&p.kind==='ace'&&p.pilot&&K&&w){const n=w.sq.get(FT.squadron)?w.sq.get(FT.squadron).nation:'british',d=C.fromJulian(f.dat.day),r=(p.pilot.ranks||[]).filter(x=>x.day<=d).pop(),k=r?r.rank:0,sn=p.pilot.surname||p.name.split(' ').pop();who=(K.ranks(w,n)[k]||'')+' '+sn;short=(K.abbr(w,n,k)||'')+' '+sn;}}   /* (game) an ace by his rank that day and his surname */
        out.crew.push({who:who.trim(),short:short.trim(),plane:env.pname(FT.planes[i]),me:i===f.mis.player.position});}
      return out;}
    /* one of ours or the career's: what it says of itself */
    const w2=w,pl=env.pilot&&env.pilot();out.day=m.day!=null?m.day:pl?pl.day:null;const q=m.squadron!=null&&w2?w2.sq.get(m.squadron):pl&&w2?w2.sq.get(pl.squadron):null;
    out.squadron=q?q.name.replace(/\s+/g,' ').trim()+' '+BS(200+(q.roleNo|0)):'';{const KD=root.RabRBMission&&root.RabRBMission.KINDS.find(k=>k.id===m.kind);out.kind=m.type!=null?BS(300+m.type):KD&&KD.game?BS(KD.game):m.kind==='dog'?BS(313):m.kind||'';}   /* the game's own word for the kind of mission (briefstr.dat 300 + type) */
    out.takeoff=m.hour||'';const nm=pl?(K.ranks(w2,pl.nation)[pl.rank]||'')+' '+(pl.surname||pl.name.split(' ').pop()):(BS(152)||'Pilot');
    out.crew.push({who:nm,plane:env.pname(m.plane),me:true});const RM=root.RabRBMission,nw=m.wingmen!=null?m.wingmen|0:RM&&RM.wingmenFor?RM.wingmenFor(m.kind):0;for(let i=0;i<nw;i++)out.crew.push({who:'',plane:env.pname(m.plane)});
    /* the career's mission keeps no route before it is flown: the chart is laid over its aerodrome */
    if(m.aerodrome!=null){const a=marks(out.map).find(l=>l.id===m.aerodrome),q=a&&P_.mapXY(out.map,a.lat,a.lon);if(q)out.home=q;}return out;}

  /* the briefing (game: summary, then the kneeboard's pages; Continue, Replay on the last, Done) */
  async function brief(R,m,o={}){const M=await model(m);if(!R.isConnected)return;const B=page(R,'rmbrief.pal'),F=font('chalk10.pft');let at=0;
    const crewLine=(c,i)=>(i===0?BS(106):BS(107)+' '+(i+1))+' : '+(c.who?c.who+', ':'')+c.plane+(c.me?'  '+BS(161):'');
    const head=()=>{B.centre(F,M.squadron,328,43);B.centre(F,BS(100)+' - '+(M.day!=null?dateWords(M.day):''),328,60);};   /* (game) centred on the slate, not the screen */
    const pages=['sum','nav','en','tg'].concat(M.targetKind!=null?['photo']:[]);
    function draw(){B.clear();board(B,null);const p=pages[at];   /* (game) no region ringed on the briefing */
      if(p==='sum'){head();B.text(F,BS(104)+' : '+M.kind+(M.target?'   '+BS(109)+' : '+M.target+(M.miles!=null?' '+BS(114)+' '+M.miles+' '+(M.unit||BS(115)):''):''),LINE[0],LINE[1]);
        B.text(F,BS(116)+' '+M.flight+' : '+BS(103)+(M.takeoff?' '+M.takeoff:''),LINE[0],LINE[2]);M.crew.forEach((c,i)=>B.text(F,crewLine(c,i),LINE[0],LINE[3]+17*i));}
      else{/* the left half: the board's words, narrow; the right: the kneeboard */B.text(F,M.squadron,57,43);B.text(F,BS(100)+' - '+(M.day!=null?dateWords(M.day):''),57,60);
        if(p==='nav'){B.text(F,BS(104)+' : '+M.kind+' - '+BS(117)+' :',30,94);let y=111;for(const w of M.wps.slice(1)){B.text(F,'  '+w.n+' : '+w.time+' , '+BS(114)+' '+w.ft+' '+(M.hUnit||'ft')+'., '+(w.kind!=null?BS(400+w.kind):'')+(w.target?' ('+BS(91)+')':''),30,y);y+=17;if(y>380)break;}}
        else{B.text(F,BS(104)+' : '+M.kind,30,94);if(M.target)B.text(F,BS(109)+' : '+M.target+(M.miles!=null?' '+BS(114)+' '+M.miles+' '+(M.unit||BS(115)):''),30,111);B.text(F,BS(116)+' '+M.flight+' : '+BS(103)+(M.takeoff?' '+M.takeoff:''),30,128);
          M.crew.forEach((c,i)=>B.text(F,(i===0?BS(92)||'Leader':BS(107)+' '+(i+1))+' : '+(c.short||c.who?(c.short||c.who)+', ':'')+c.plane+(c.me?'  '+BS(161):''),30,162+17*i));}
        knee(B,M,p);}
      const last=at===pages.length-1;chalkBox(B,'b-next',27,404,78,last?BS(133)||'Replay':BS(134)||'Continue',last?'From the start again':'The next page (Enter)',()=>{at=last?0:at+1;draw();});
      chalkBox(B,'cancel',27,427,78,BS(135)||'Done',o.then==='fly'?'Done: on to the flight (Escape)':'Done (Escape)',()=>env.done('brief',o));R.dataset.page='brief-'+p;B.show();}
    B.keys({Enter:()=>{at=(at+1)%pages.length;draw();},Escape:()=>env.done('brief',o),ArrowRight:()=>{at=Math.min(pages.length-1,at+1);draw();},ArrowLeft:()=>{at=Math.max(0,at-1);draw();}});
    if(o.page&&pages.includes(o.page))at=pages.indexOf(o.page);draw();return {get page(){return pages[at];},pages,model:M};}
  /* the kneeboard (game: kneebrd.dib at the right, its pages: the navigation chart, the formations, the photograph; the
     tabs' words on the pages) */
  function knee(B,M,p){const pg=B.pg;pg.blit(pic('kneebrd.dib'),...KNEE.board,{solid:true});const T=font('times12.pft')||font('planinfo.pft');
    if(p==='nav'){const [x0,y0,w0,h0]=KNEE.map;pg.blit(pic('kneemap.dib'),x0,y0,{solid:true});const pts=M.wps.map(w=>w.xy).filter(Boolean);if(!pts.length&&M.home)pts.push(M.home);
      const reg=P_.REGIONS[P_.regionOf(M.map)],mp=reg&&pic(reg.pic);if(mp&&pts.length){/* the route's middle, the region's map twice over (game: 5 miles a grid square) */const cx=pts.reduce((s,q)=>s+q.x,0)/pts.length,cy=pts.reduce((s,q)=>s+q.y,0)/pts.length,
        sx=Math.max(0,Math.min(mp.w-w0/2,Math.round(cx-w0/4))),sy=Math.max(0,Math.min(mp.h-h0/2,Math.round(cy-h0/4)));pg.blit(mp,x0,y0,{zoom:2,src:[sx,sy,Math.ceil(w0/2),Math.ceil(h0/2)],solid:true});
        const S=(q)=>[x0+(q.x-sx)*2,y0+(q.y-sy)*2],inK=([a,b])=>a>=x0&&b>=y0&&a<x0+w0&&b<y0+h0;
        const grid=5*MILE/(193.6/2);for(let gx=x0+((-sx*2)%grid+grid)%grid;gx<x0+w0;gx+=grid)pg.fill(Math.round(gx),y0,1,h0,B.ink);for(let gy=y0+((-sy*2)%grid+grid)%grid;gy<y0+h0;gy+=grid)pg.fill(x0,Math.round(gy),w0,1,B.ink);
        landmarksOn(B,M.map,{x:x0,y:y0,w:w0,h:h0,sx,sy,z:2,size:2});
        for(let i=1;i<pts.length;i++){const a=S(pts[i-1]),b=S(pts[i]);pg.line(a[0],a[1],b[0],b[1],B.ink);}
        /* (game) the chart is all in the board's sepia: every colour of it to the grey of its brightness */const ramp=once('sepia',()=>{const r=[];for(let i=0;i<256;i++){const k=i*4,l=(B.PL[k]*.3+B.PL[k+1]*.59+B.PL[k+2]*.11);r.push(P_.near(B.PL,l,l*.93,l*.95));}return r;});
        for(let y=y0;y<y0+h0;y++)for(let x=x0;x<x0+w0;x++){const i=y*640+x;pg.px[i]=ramp[pg.px[i]];}
        B.text('planinfo.pft','0 mi',x0+136,y0+4);B.text('planinfo.pft','5 mi',x0+136+Math.round(grid),y0+4);}
      B.pg.fill(345,372,165,18,B.white);B.text(T,BS(144)||'Navigation chart',350,373);}
    if(p==='en'||p==='tg'){const f=pic('formatn.bmp');pg.blit(f,...KNEE.form,{solid:true});const n=p==='en'?M.formEn:M.formTg;B.centre(T,BS(500+(n|0))||'',482,50);
      const I=pba('formicon.pba'),FS=root.rb&&root.rb.formations?root.rb.formations(n):null;const pos=FS||[[0,0],[1,1],[2,2],[3,3]];
      for(let i=0;i<4;i++){const q=pos[i]||[i,i],x=380+q[0]*55,y=119+q[1]*54;pg.blit(I[0],x,y);if(i===0)B.text('planinfo.pft',BS(146)||'Lead',x+26,y+11);else{B.text('planinfo.pft',String(i+1),x+26,y+11);if(!M.crew[i])pg.blit(I[4],x+2,y-4);}
        if(i<3){const n2=pos[i+1]||[i+1,i+1];for(let k=1;k<5;k++){const t=k/5;pg.fill(Math.round(x+20+(n2[0]-q[0])*55*t),Math.round(y+22+(n2[1]-q[1])*54*t),2,1,B.ink);}}}
      pg.blit(I[4],380+4*55-14,119+4*54-24);}
    if(p==='photo'){pg.blit(pic('recon.dib'),...KNEE.photo,{solid:true});const reg=P_.REGIONS[P_.regionOf(M.map)],mp=reg&&pic(reg.pic),t=M.wps.find(w=>w.target);
      if(mp&&t&&t.xy){/* (ours) the target's ground from the region's map, close to and in greys: the game photographs its own 3D ground */const sx=Math.max(0,Math.round(t.xy.x-34)),sy=Math.max(0,Math.round(t.xy.y-47));const tmp=P_.page(268,376);tmp.blit(mp,0,0,{zoom:4,src:[sx,sy,67,94],solid:true});
        const gl=[];for(let i=0;i<256;i++){const k=i*4,l=(B.PL[k]*.3+B.PL[k+1]*.59+B.PL[k+2]*.11)|0;gl.push(P_.near(B.PL,l,l,l));}for(let i=0;i<tmp.px.length;i++)tmp.px[i]=gl[tmp.px[i]]||1;pg.blit({w:268,h:376,px:tmp.px},348,38,{solid:true});pg.blit(pic('recon.dib'),...KNEE.photo);}
      B.text(T,BS(120)||'Reconnaissance photo',350,426);}
    if(p!=='photo'){B.text(T,BS(1200)||'Enroute Formation',346,402);B.text(T,BS(1202)||'Target Formation',488,402);B.pg.fill(341,424,280,18,B.white);B.text(T,BS(120)||'Reconnaissance photo',350,426);}}
  /* the marks of a map's landmarks and divisions on a view of its region's map (game: mapicons.pba; size 0, 1, 2: 8, 16, 32
     dots), and the cities' names (small6.pft, haloed) */
  function landmarksOn(B,map,v){const S=pba('mapicons.pba'),pg=B.pg,X=q=>v.x+(q.x-v.sx)*v.z,Y=q=>v.y+(q.y-v.sy)*v.z,inV=(a,b)=>a>=v.x&&b>=v.y&&a<v.x+v.w&&b<v.y+v.h,half=[4,8,16][v.size];
    const put=(i,q)=>{const a=X(q),b=Y(q);if(!inV(a,b))return;const ic=S[i*3+v.size];if(ic)pg.blit(ic,Math.round(a-half),Math.round(b-half));};
    for(const l of marks(map)){const q=P_.mapXY(map,l.lat,l.lon);if(!q)continue;if(l.kindNo===1)continue;if(v.near&&!v.near(q))continue;   /* (game) the cities' names are in the region's picture itself */
      if(v.only&&!v.only.has(l.kindNo))continue;let i=KIND_ICON[l.kindNo];if(i==null)continue;if((l.kindNo===0||l.kindNo===2)&&l.side==='allied')i+=1;put(i,q);}
    if(!v.only||v.only.has(6))for(const d of divisions(map)){const q=P_.mapXY(map,d.lat,d.lon);if(q&&(!v.near||v.near(q)))put(d.side==='allied'?8:7,q);}}

  /* ---------------- the debrief: the map replay, then the blackboard ---------------- */
  /* log (rbmain.js): {map, t0 (ms of the day), events: [{t, kind, x, z, what}], track: [[t, x, z]], flyNow, score, result, crew} */
  async function debrief(R,log,o={}){const G=log&&log.map!=null?await geo(log.map):null;if(!R.isConnected)return;const B=page(R);const events=(log&&log.events||[]).slice();let at=0,phase=events.length&&G?'map':'board';
    const reg=log?P_.REGIONS[P_.regionOf(log.map)]:null,mp=reg&&pic(reg.pic),I2=pba('mapicon2.pba'),I1=pba('mapicons.pba');
    const after=()=>{if(log&&log.fate&&log.fate.length)fate(R,log.fate,o,()=>debrief(R,log,o));else env.done('debrief',o);};
    const evIcon={start:[I1,5],end:[I1,5],kill:[I2,13],down:[I2,2],crash:[I2,13],bomb:[I2,10],balloon:[I2,46],hit:[I2,24]};
    function drawMap(){B.clear();const e=events[at],q=worldXY(G,log.map,e.x,e.z);if(!mp||!q){phase='board';return drawBoard();}
      const sx=Math.max(0,Math.min(mp.w-320,Math.round(q.x-160))),sy=Math.max(0,Math.min(mp.h-240,Math.round(q.y-120)));B.pg.blit(mp,0,0,{zoom:2,src:[sx,sy,320,240],solid:true});
      /* (game) the route he was given in blue, the way he flew in yellow, and only the places near the route (ours: within
         a few miles of a leg; the program's own reach for them was not followed) */
      const PR=log.plan&&log.plan.route?log.plan.route.map(p=>unitsXY(G,log.map,p[0],p[1])).filter(Boolean):null,T=(log.track||[]).filter(t=>t[0]<=e.t).map(t=>worldXY(G,log.map,t[1],t[2])).filter(Boolean);
      let near=null;if(PR&&PR.length>1){const a0=log.plan.route[0],q0=unitsXY(G,log.map,a0[0],a0[1]),q1=unitsXY(G,log.map,a0[0]+NEAR_MILES*MU*1609.344,a0[1]),r=q0&&q1?Math.hypot(q1.x-q0.x,q1.y-q0.y):40;
        const dSeg=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/L)):0;return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
        near=q=>{for(let i=1;i<PR.length;i++)if(dSeg(q,PR[i-1],PR[i])<=r)return true;return false;};}
      landmarksOn(B,log.map,{x:0,y:0,w:640,h:480,sx,sy,z:2,size:2,near});
      if(PR)for(let i=1;i<PR.length;i++)B.pg.line((PR[i-1].x-sx)*2,(PR[i-1].y-sy)*2,(PR[i].x-sx)*2,(PR[i].y-sy)*2,B.blue);
      for(let i=1;i<T.length;i++)B.pg.line((T[i-1].x-sx)*2,(T[i-1].y-sy)*2,(T[i].x-sx)*2,(T[i].y-sy)*2,PR?B.yellow:B.blue);
      const px=(q.x-sx)*2,py=(q.y-sy)*2,[set,ix]=evIcon[e.kind]||evIcon.hit;if(set[ix])B.pg.blit(set[ix],Math.round(px-16),Math.round(py-16));
      /* (game) the words in lines of at most about 200 pixels, those after the first set in, on the side of the mark with room */
      const F=font('info12.pft'),T0=hh(e.t)+' - ',ind=F?F.width(T0):40,tl=wrap(F,T0+e.what,ind+190,ind),tw=Math.max(...tl.map((l,i)=>(i?ind:0)+(F?F.width(l):100))),lh=F?22:16,bh=lh*tl.length+2,rt=px+28+tw<630,bx=Math.round(rt?px+20:px-28-tw),by=Math.round(Math.max(4,py-34-lh*(tl.length-1)));
      B.pg.line(px+(rt?6:-6),py-6,px+(rt?20:-20),py-20,B.ink);B.pg.fill(bx,by,tw+8,bh,B.grey);tl.forEach((l,i)=>B.text(F,l,bx+4+(i?ind:0),by+2+lh*i));
      const sb=Math.round(5*MILE/(193.6/2)*(log.km?1.609344:1));   /* (game) a French or German machine's map is marked in kilometres, on a bar 134 pixels long */B.pg.fill(49,405,sb,1,B.ink);B.pg.fill(49,401,1,5,B.ink);B.pg.fill(49+sb,401,1,5,B.ink);B.pg.fill(49,408,sb+6,12,B.grey);B.text('small6.pft',log.km?(LOG.brief&&LOG.brief(1011))||'kilometers':DS(92)||'miles',50,410);B.text('small6.pft','5',47+sb,410);
      const hint=DS(90)||'Hit Enter to Continue',HF=font('planinfo.pft');B.pg.fill(269,416,HF?HF.width(hint)+4:100,14,B.grey);B.text(HF,hint,271,418);
      B.hot('ev-next',0,0,640,480,hint+' (Escape: the board)',()=>{if(at<events.length-1){at++;drawMap();}else{phase='board';drawBoard();}});R.dataset.page='debrief-map-'+at;B.show();}
    function drawBoard(){B.clear();board(B,reg?P_.regionOf(log.map):null);const F=font('chalk10.pft');
      if(log&&log.flyNow){B.centre(F,(DS(7)||'Fly Now Mode - Score :')+(log.score|0),320,60);B.text(F,(DS(29)||'Flight Details')+' :',57,145);let y=168;for(const l of log.lines||[]){B.text(F,l,57,y);y+=17;}}
      else if(log){B.centre(F,log.squadron||'',320,43);B.centre(F,(DS(3)||'MISSION DEBRIEFING')+' - '+hh(log.endT||0)+'  '+(log.day!=null?dateWords(log.day):''),320,60);B.centre(F,(DS(95)||'Mission Score :')+' '+(log.score|0),320,77);
        B.text(F,BS(104)+' : '+(log.kind||''),57,94);if(log.target)B.text(F,BS(109)+' : '+log.target,57,111);const RL=wrap(F,(DS(27)||'Result')+' : '+(log.result||''),560,F.width((DS(27)||'Result')+' : '));RL.forEach((l,i)=>B.text(F,l,i?107:57,128+17*i));const dy=17*Math.max(0,RL.length-1);   /* (game) the verdict's sentences run on, indented */
        B.text(F,DS(85)||'Flight Members',57,162+dy);B.text(F,DS(86)||'Kills',280,162+dy);B.text(F,DS(87)||'Status',390,162+dy);B.text(F,DS(88)||'Aircraft Status',500,162+dy);
        (log.crew||[]).forEach((c,i)=>{const y=179+dy+17*i;B.text(F,(i===0?BS(106):BS(107)+' '+(i+1))+' :  '+c.who,57,y);B.text(F,String(c.kills|0),280,y);B.text(F,DS(700+(c.status|0))||'OK',390,y);B.text(F,DS(720+(c.plane|0))||'OK',500,y);});}
      chalkBox(B,'b-replay',27,404,78,DS(8)||'Replay','See the flight\'s events again',()=>{at=0;phase=events.length&&G?'map':'board';phase==='map'?drawMap():drawBoard();});
      chalkBox(B,'cancel',27,427,78,DS(22)||'Done','Done (Escape)',after);R.dataset.page='debrief-board';B.show();}
    B.keys({Enter:()=>{if(phase==='map'){if(at<events.length-1){at++;drawMap();}else{phase='board';drawBoard();}}},NumpadEnter:()=>{if(phase==='map'){phase='board';drawBoard();}},Escape:()=>{if(phase==='map'){phase='board';drawBoard();}else after();}});
    phase==='map'?drawMap():drawBoard();return {get phase(){return phase;},get at(){return at;}};}

  /* ---------------- after the board: what became of him (game, 0x4f5710 and 0x4f5ab0) ----------------
     a picture of the game's own over the whole screen, its film playing in the middle (Data\Video), and the game's words
     for it (debrfstr.dat); Replay (the debrief again), Continue (the next of them), Done. screens: [{bmp, flc, lines}] */
  /* a screen: {bmp, flc, lines} what became of him; {award: true, bmp, flc, flc2, at2, pal, lines} a medal: the ceremony's film,
     then the medal's own unrolling over it, then the words; {letter, bmp, flc, pal, page} a letter from HQ on its sheet, and
     on Continue its film (game, 0x4f5dc0, 0x4f37d0, 0x4f34e0, 0x4f31a0; seen under Wine, 2 January 2027) */
  const plateUrl=new Map();function plateOf(k){if(!plateUrl.has(k)){const p=(pba('book.pba')||[])[k],P=pal('blotter.pal');let u=null;if(p&&P){const c=document.createElement('canvas');c.width=p.w;c.height=p.h;const x=c.getContext('2d'),im=x.createImageData(p.w,p.h);
      for(let i=0;i<p.w*p.h;i++){const q=p.px[i]*4;im.data[i*4]=P[q];im.data[i*4+1]=P[q+1];im.data[i*4+2]=P[q+2];im.data[i*4+3]=255;}x.putImageData(im,0,0);u=c.toDataURL();}plateUrl.set(k,u);}return plateUrl.get(k);}
  async function fate(R,screens,o={},again){let at=0,stop=false,run0=0;const over=()=>{stop=true;env.done('debrief',o);};
    const film=async n=>{if(!n)return null;try{const b=await env.read(String(n).toUpperCase());if(b&&root.RabFLI){const f=root.RabFLI.open(b);f.next();return f;}}catch(e){}return null;};
    const run=async()=>{if(!R.isConnected)return;const S=screens[at],id=++run0,B=page(R),f=await film(S.flc),f2=await film(S.flc2),ft=f||await film(S.tint);if(id!==run0||!R.isConnected)return;stop=false;   /* S.tint: a letter with no film of its own borrows the one set of browns all these films share */
      const own=S.pal&&pal(S.pal);if(own||ft){let P=own;if(!P){P=new Uint8Array(1024);for(let i=0;i<256;i++){P[i*4]=ft.pal[i*3];P[i*4+1]=ft.pal[i*3+1];P[i*4+2]=ft.pal[i*3+2];P[i*4+3]=255;}}B.PL=P;B.ink=P_.near(P,10,10,10);B.white=P_.near(P,255,255,255);B.grey=P_.near(P,170,170,170);}
      const bg=ft||own?pic(S.bmp):null,   /* the picture shares its film's colours: without the film only the words */F=font('times14b.pft')||font('times12.pft'),last=at===screens.length-1,fx=(640-(f?f.w:0))>>1,fy=(480-(f?f.h:0))>>1;
      let letter=!!S.letter,words=!S.award,medal=null;
      const draw=()=>{B.pg.fill(0,0,640,480,0);for(const h of R.querySelectorAll('.rhot'))h.remove();if(bg)B.pg.blit(bg,0,0,{solid:true});if(f&&!letter)B.pg.blit({w:f.w,h:f.h,px:f.px},fx,fy,{solid:true});if(medal)B.pg.blit({w:medal.w,h:medal.h,px:medal.px},S.at2[0],S.at2[1]);
        if(letter){const sh=pic(S.page),T=font('times9.pft')||F;if(sh)B.pg.blit(sh,162,81,{solid:true});else B.pg.fill(162,81,279,351,B.grey);let y=121;for(const l0 of S.letter.split('\n'))for(const l of l0?wrap(T,l0,252):['']){if(l)B.text(T,l,177,y,B.ink);y+=15;}}
        else if(words){let y=S.award?13:22;for(const t of S.lines||[])for(const l of wrap(F,t,S.award?560:340)){B.centre(F,l,320,y,B.ink);y+=19;}}   /* (game) a short block of words at the top, centred */
        const replay=S.award||S.letter?()=>{run();}:()=>{stop=true;if(again)again();else env.done('debrief',o);},on=letter&&f||!last,next=()=>{if(letter&&f){letter=false;draw();play();}else{stop=true;at++;run();}};
        const btns=[['f-replay',DS(8)||'Replay',S.award||S.letter?'See it again':'The debrief again',replay,8]].concat(on?[['f-next',DS(2)||'Continue','On',next,14]]:[]).concat([['f-done',DS(22)||'Done',last?'Done (Escape)':'On to the next',last?over:()=>{stop=true;at++;run();},6]]);
        const xs=btns.length===3?[103,263,423]:[158,370];   /* (game) the silver plates, where it puts them */
        btns.forEach(([bid,t,tip,fn,pl],i)=>{const x=xs[i],y=445,u=plateOf(pl);if(!u){B.pg.fill(x,y,112,22,B.grey);B.pg.rect(x,y,112,22,B.ink);B.centre(F,t,x+56,y+3,B.ink);}const h=B.hot(bid,x,y,119,34,tip,fn,{cls:'plate'});if(h&&u){h.style.background='url('+u+') 0 0/100% 100%';h.setAttribute('aria-label',t);}});
        R.dataset.page='fate-'+at+(S.award?'-medal':S.letter?letter?'-letter':'-film':'');B.show();};
      B.keys({Escape:()=>{if(last)over();else{stop=true;at++;run();}},Enter:()=>{const n=R.querySelector('.rhot[data-id=f-next]')||R.querySelector('.rhot[data-id=f-done]');if(n)n.click();}});
      /* one film to its end, then what follows it */
      const roll=(q,show,then)=>{const t0=performance.now();let shown=0;const tick=now=>{if(stop||id!==run0||!R.isConnected)return;const want=Math.min(q.frames-1,Math.floor((now-t0)/(q.speed||70)));if(want>shown){while(shown<want){shown++;q.next();}show();B.show();}if(shown>=q.frames-1){if(then)then();return;}requestAnimationFrame(tick);};requestAnimationFrame(tick);};
      const play=()=>{if(f)roll(f,()=>B.pg.blit({w:f.w,h:f.h,px:f.px},fx,fy,{solid:true}),()=>{if(f2){medal=f2;roll(f2,draw,()=>{words=true;draw();});}else if(!words){words=true;draw();}});else{words=true;medal=f2;draw();}};
      draw();if(!letter)play();};
    await run();return {get at(){return at;}};}

  /* ---------------- the mission builder (the planner) ---------------- */
  const MTYPES=[[2,'Attack Target','ground'],[6,'Attack Balloon','balloon'],[4,'Combat Air Patrol','intercept'],[7,'Escort','escort'],[1,'Barrage Patrol','patrol'],[13,'Lone Wolf','dog'],[11,'Offensive Patrol','patrol']];   /* (game) the mission types the card offers a fighter flight, in the help's words */
  const WEATHER=['Clear','High Clouds','Partly Cloudy','Cloudy','Storm Pending'],SEASON=['Summer','Autumn','Winter','Spring'];
  async function planner(R,o={}){const w=await env.W();if(!R.isConnected)return;if(!w){env.done('planner',{none:true});return;}const B=page(R);const F=font('chalk10.pft'),PI=font('planinfo.pft'),P1=font('planinf1.pft');
    const s=Object.assign({first:'Default',last:'Player',region:2,weather:0,season:3,hour:6,minute:0,historical:true,generate:false,day:C.day(1918,6,1)},o.init||{});
    /* (game) up to six flights, one of them the player's; fl is the one on the card */
    const MOST=6,fresh=f=>Object.assign({service:0,sqi:0,plane:0,count:2,type:0,hour:6,minute:0,start:null,target:null,player:false,ord:[]},f||{}),fls=[fresh({player:true})];let fl=fls[0],stage='init',msg='',list=null;
    const made=()=>fls.filter(f=>f.start&&f.target),show=i=>{fl=fls[(i+fls.length)%fls.length];stage=fl.start&&fl.target?'flight':'card';msg='';draw();};
    const regMap=()=>P_.REGIONS[s.region].map,nat=()=>['german','french','british','american'][fl.service];
    const squads=()=>{const m=regMap();if(m==null)return [];return w.squadrons.filter(q=>q.nation===nat()).map(q=>({q,b:K.baseOf(w,q,s.day)})).filter(x=>x.b&&x.b.map===m&&C.planesOn(x.q,s.day).length).sort((a,b)=>(a.q.role==='fighter'?0:1)-(b.q.role==='fighter'?0:1)||a.q.id-b.q.id);};   /* (game) the fighter squadrons first: Jasta 2 on the Marne */
    const curSq=()=>squads()[fl.sqi%Math.max(1,squads().length)]||null,planesOf=()=>{const x=curSq();return x?C.planesOn(x.q,s.day).filter(k=>env.flyable(k)):[];};
    const arrows=(id,x,y,tip,f)=>{const S=pba('buttons.pba');if(S[12])B.pg.blit(S[12],x,y);if(S[13])B.pg.blit(S[13],x+13,y);B.hot(id+'-l',x,y,13,13,tip+': back',()=>{f(-1);draw();});B.hot(id+'-r',x+13,y,13,13,tip+': on',()=>{f(1);draw();});};
    const tick=(id,x,y,on,tip,f)=>{const S=pba('buttons.pba');if(S[22])B.pg.blit(S[22],x,y);if(on&&S[23])B.pg.blit(S[23],x,y);B.hot(id,x,y,18,18,tip,()=>{f();draw();});};
    function draw(){B.clear();if(stage==='init')drawInit();else if(stage==='map'||stage==='card'||stage==='start'||stage==='target'||stage==='flight')drawMap();else if(stage==='roster'||stage==='save'||stage==='saved')drawRoster();if(list)drawList();if(msg)B.centre(PI,msg,320,384,B.white);B.show();R.dataset.page='planner-'+stage;}
    function drawInit(){board(B,s.region);B.centre(F,(PS(60)?'MISSION BUILDER':'MISSION BUILDER')+' - Historical Squadron locations',320,55);B.centre(F,'Set initial conditions',320,83);
      const ul=(t,cx,y)=>{const ww=F.width(t);B.text(F,t,cx-ww/2,y);B.pg.fill(Math.round(cx-ww/2-6),y+18,ww+12,1,B.grey);};
      ul('Player pilot name',110,125);B.text(F,'First : '+s.first,56,153);B.text(F,'Last : '+s.last,56,181);
      ul(PS(199)||'Region',328,125);B.centre(F,PS(200+regMap())||P_.REGIONS[s.region].name,328,153);arrows('region',313,172,'Region',d=>{s.region=((s.region-1+d+4)%4)+1;});
      ul('Weather',520,125);B.centre(F,WEATHER[s.weather],520,153);arrows('weather',507,172,'Weather',d=>{s.weather=(s.weather+d+5)%5;});
      ul('Season',328,209);B.centre(F,SEASON[s.season],328,237);arrows('season',313,254,'Season',d=>{s.season=(s.season+d+4)%4;});
      ul('Time of day',520,209);B.centre(F,pad(s.hour)+' : '+pad(s.minute),520,237);arrows('hour',487,254,'The hour',d=>{s.hour=(s.hour+d+24)%24;});arrows('minute',525,254,'The minutes',d=>{s.minute=(s.minute+d*15+60)%60;});
      tick('historical',63,262,s.historical,'Set Historical mode: the squadrons where they were that day',()=>{s.historical=!s.historical;});B.text(F,'Set Historical mode',91,263);
      B.pg.rect(49,286,537,84,B.grey);tick('generate',63,293,s.generate,'The squadrons round about send out flights of their own too',()=>{s.generate=!s.generate;});B.text(F,'Generate flights',91,293);B.text(F,'for all active squadrons',91,307);
      ul('Mission date',418,293);const t=C.dateOf(s.day);B.text(F,PS(1000+t.m-1),361,321);B.text(F,String(t.d),412,321);B.text(F,String(t.y),449,321);
      arrows('month',362,339,'The month',d=>{s.day=C.day(t.y,Math.max(1,Math.min(12,t.m+d)),1);});arrows('dday',405,339,'The day',d=>{s.day+=d;});arrows('year',449,339,'The year',d=>{s.day=C.day(Math.max(1916,Math.min(1918,t.y+d)),t.m,1);});
      chalkBox(B,'b-continue',27,404,96,PS(139)||'Continue','On to the map',()=>{stage='card';msg='';draw();});chalkBox(B,'cancel',27,427,96,'Cancel','Leave the builder (Escape)',()=>env.done('planner',{none:true}));
      chalkBox(B,'b-ace',508,404,96,'Locate Ace','Find an ace: his squadron and where it was that day',()=>locate('ace'));chalkBox(B,'b-squad',508,427,96,'Locate Squad','Find a squadron: where it was that day',()=>locate('squad'));
      if(o.quick)chalkBox(B,'b-quick',404,427,96,'Quick','Our own quick builder: your plane, the enemy\'s, how many, how good (Rabblings)',()=>env.done('planner',{quick:true}));}
    /* Locate Ace and Locate Squad: a list of those at the front that day; one chosen turns the board to his region and puts
       his squadron on the card. (ours: how the list looks; the program's was not seen) */
    function locate(kind){const at=q=>{const b=q&&K.baseOf(w,q,s.day);return b&&b.map!=null?b:null;},reg=m=>P_.REGIONS.findIndex(r=>r&&r.map===m),rows=[];
      const sqn=q=>(strings('snames.dat').get(q.id)||q.name).replace(/\s+/g,' ').trim();
      if(kind==='ace')for(const a of w.pilots||[]){let p=null;for(const x of a.postings||[])if(x.day<=s.day&&(!p||x.day>=p.day))p=x;const q=p&&p.squadron!=null&&w.sq.get(p.squadron),b=at(q);if(b&&reg(b.map)>0)rows.push({t:a.surname+', '+a.first,u:sqn(q),q,b});}
      else for(const q of w.squadrons){const b=at(q);if(b&&reg(b.map)>0&&C.planesOn(q,s.day).length)rows.push({t:sqn(q)+' '+BS(200+q.roleNo),u:P_.REGIONS[reg(b.map)].name,q,b});}
      rows.sort((a,b)=>a.t.localeCompare(b.t,undefined,{numeric:true}));list={kind,rows,at:0,pick(r){s.region=reg(r.b.map);fl.service=Math.max(0,['german','french','british','american'].indexOf(r.q.nation));fl.sqi=Math.max(0,squads().findIndex(x=>x.q===r.q));fl.plane=0;list=null;msg=r.t+': '+(kind==='ace'?r.u+', ':'')+P_.REGIONS[s.region].name;draw();}};draw();}
    function drawList(){const pg=B.pg,x=150,y=70,ww=340,N=14,L=list;B.hot('list-back',0,0,640,480,'Close the list',()=>{list=null;draw();});pg.fill(x,y,ww,300,B.ink);pg.rect(x,y,ww,300,B.white);B.centre('times12.pft',L.kind==='ace'?'Locate Ace':'Locate Squad',x+ww/2,y+6);
      if(!L.rows.length)B.centre('times12.pft','None at the front that day',x+ww/2,y+120);
      L.rows.slice(L.at,L.at+N).forEach((r,i)=>{const yy=y+28+i*17;B.text('times12.pft',r.t,x+12,yy);B.text('times12.pft',r.u,x+190,yy);B.hot('list-'+i,x+6,yy,ww-12,16,r.t+', '+r.u,()=>L.pick(r));});
      const go=(id,t,bx,f)=>{pg.rect(bx,y+272,90,18,B.grey);B.centre('times12.pft',t,bx+45,y+273);B.hot(id,bx,y+272,90,18,t,f);};if(L.at>0)go('list-prev','Prev',x+12,()=>{L.at=Math.max(0,L.at-N);draw();});go('list-cancel','Cancel',x+125,()=>{list=null;draw();});if(L.at+N<L.rows.length)go('list-next','Next',x+238,()=>{L.at+=N;draw();});}
    function view(){const reg=P_.REGIONS[s.region];return {x:10,y:10,w:610,h:450,sx:0,sy:0,z:.5,size:0,pic:pic(reg.pic)};}
    function drawMap(){const v=view(),pg=B.pg;pg.blit(v.pic,10,10,{scale:2,solid:true});pg.blit(pic('planchlk.bmp'),-1,1,{src:[0,0,642,10]});pg.blit(pic('planbrd.dib'),0,0,{solid:true});const S=pba('buttons.pba');if(S[10])pg.blit(S[10],RING_X[s.region],22);
      if(regMap()!=null)landmarksOn(B,regMap(),v);{const S3=pba('buttons.pba');if(S3[8])for(let i=0;i<14;i++)pg.blit(S3[8],30,208+10.45*i);}   /* (game) every kind in the legend shown, ticked */
      const P=q=>[10+q.x/2,10+q.y/2];for(const f of fls)if(f.start&&f.target){const a=P(f.start),b=P(f.target);pg.line(a[0],a[1],b[0],b[1],f.player?B.red:B.yellow,f===fl?2:1);}
      for(const q of [fl.start,fl.target])if(q){const [a,b]=P(q);pg.rect(Math.round(a-5),Math.round(b-5),11,11,B.red);}
      if(stage!=='card'&&stage!=='flight'){B.hot('map',10,22,610,438,'The map: pick the '+(stage==='start'?'START':stage==='target'?'TARGET':'')+' point',e=>{if(stage!=='start'&&stage!=='target')return;const r=R.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*640,y=(e.clientY-r.top)/r.height*480;pick((x-10)*2,(y-10)*2);});}
      const card1=pic('plancrd1.bmp');pg.blit(card1,20,25,{solid:true});const sq=curSq(),pls=planesOf(),plane=pls[fl.plane%Math.max(1,pls.length)];
      const mt=MTYPES[fl.type];
      if(stage==='flight'){B.centre(PI,(sq?strings('snames.dat').get(sq.q.id)||sq.q.name:'')+': '+BS(200+(sq?sq.q.roleNo:1)),145,35);B.text(PI,'Flight: '+(fls.indexOf(fl)+1)+(fls.length>1?' of '+fls.length:''),26,50);B.text(PI,'Takeoff: '+pad(fl.hour)+':'+pad(fl.minute),126,50);
        B.text(PI,'Mission:  '+(BS(300+mt[0])||mt[1].toLowerCase()),26,65);B.text(PI,'Target :  '+(fl.tkind!=null?BS(400+fl.tkind):'')+' at '+fl.miles+' miles',26,80);B.text(PI,fl.count+' aircraft',26,95);B.text(PI,'2 waypoints',126,95);
        B.text(PI,"Player's Flight",30,110);pg.rect(102,108,14,13,B.ink);if(fl.player)B.text(PI,'v',106,108);B.hot('f-player',100,107,18,15,"Player's flight: you fly in it",()=>{const on=!fl.player;for(const f of fls)f.player=false;fl.player=on;draw();});
        for(const [id,x,y,ww,t,f] of [['f-delete',30,124,110,'Delete Flight',()=>{if(fls.length>1){const i=fls.indexOf(fl),was=fl.player;fls.splice(i,1);if(was)fls[0].player=true;show(Math.max(0,i-1));}else{fl.start=fl.target=null;stage='card';draw();}}],['f-create',150,124,110,'Create Flight',()=>{if(fls.length>=MOST){msg='Six flights at most';draw();return;}fls.push(fresh({service:fl.service?0:2,hour:fl.hour,minute:fl.minute}));fl=fls[fls.length-1];stage='card';msg='';draw();}],['f-done',30,143,70,'Done',()=>{const me=made().find(f=>f.player);if(!me){msg='No assigned flight for player';draw();return;}for(let i=fls.length-1;i>=0;i--)if(!fls[i].start||!fls[i].target)fls.splice(i,1);fl=me;stage='roster';msg='';draw();}],['f-prev',108,143,70,'Prev',()=>show(fls.indexOf(fl)-1)],['f-next',186,143,70,'Next',()=>show(fls.indexOf(fl)+1)]]){pg.rect(x,y,ww,14,B.ink);B.centre(PI,t,x+ww/2,y);B.hot(id,x,y,ww,14,t,f);}}
      else{B.centre(PI,'Create Flight',145,35);B.text(PI,'Service :  '+(PS(300+fl.service)),26,50);B.text(PI,'Squadron :  '+(sq?(strings('snames.dat').get(sq.q.id)||sq.q.name)+' '+BS(200+sq.q.roleNo):'none'),26,65);
        B.text(PI,'Aircraft :  '+(plane!=null?env.pname(plane):''),26,80);B.text(PI,'Number :  '+fl.count,180,80);B.text(PI,'Mission type :  '+mt[1],26,95);B.text(PI,'Start time :  '+pad(fl.hour)+' : '+pad(fl.minute),26,110);
        if(stage==='start'||stage==='target'){B.centre(PI,'Select '+(stage==='start'?'START':'TARGET')+' point on map',145,125);pg.rect(40,143,85,14,B.ink);B.centre(PI,PS(122)||'Back',82,143);B.hot('f-back',40,143,85,14,'Back to the card',()=>{stage='card';fl.start=fl.target=null;draw();});}}
      if(stage==='card'){const c2=pic('plancrd2.bmp');pg.blit(c2,100,100,{solid:true});B.centre(P1,'Create Flight  -  Select options',315,118);
        const row=(l,v,y)=>{B.text(P1,l,106,y);B.text(P1,v,203,y);};row('Service :',PS(300+fl.service),146);row('Squadron :',sq?(strings('snames.dat').get(sq.q.id)||sq.q.name)+'  '+BS(200+sq.q.roleNo):'none',174);
        row('Aircraft :',plane!=null?env.pname(plane):'',202);B.text(P1,'Number :  '+fl.count,386,202);row('Mission type :','     '+mt[1],230);row('Start time :','       '+pad(fl.hour)+' : '+pad(fl.minute),258);
        const S2=pba('buttons.pba'),ud=(id,x,y,tip,f)=>{if(S2[6])pg.blit(S2[6],x,y);if(S2[7])pg.blit(S2[7],x,y+13);B.hot(id+'-u',x,y,13,13,tip+': up',()=>{f(-1);draw();});B.hot(id+'-d',x,y+13,13,13,tip+': down',()=>{f(1);draw();});};
        ud('svc',506,139,'Service',d=>{fl.service=(fl.service+d+4)%4;fl.sqi=0;fl.plane=0;});ud('sq',506,193,'Squadron',d=>{const n=squads().length||1;fl.sqi=(fl.sqi+d+n)%n;fl.plane=0;});ud('ac',506,205,'Aircraft',d=>{const n=pls.length||1;fl.plane=(fl.plane+d+n)%n;});
        ud('num',490,205,'Number',d=>{fl.count=Math.max(1,Math.min(4,fl.count-d));});ud('type',506,221,'Mission type',d=>{fl.type=(fl.type+d+MTYPES.length)%MTYPES.length;});
        arrows('fh',227,277,'Start hour',d=>{fl.hour=(fl.hour+d+24)%24;});arrows('fm',263,277,'Start minutes',d=>{fl.minute=(fl.minute+d*15+60)%60;});
        for(const [id,x,t,f] of [['c-cancel',150,'Cancel',()=>{if(fls.length>1){const i=fls.indexOf(fl),was=fl.player;fls.splice(i,1);if(was)fls[0].player=true;show(Math.max(0,i-1));return;}stage='init';draw();}],['c-continue',338,'Continue',()=>{if(!sq||plane==null){msg=PS(150)||'No available aircraft';draw();return;}stage='start';msg='';draw();}]]){pg.rect(x,337,138,22,B.ink);B.centre(P1,t,x+69,337);B.hot(id,x,337,138,22,t,f);}}
      R.dataset.page='planner-'+stage;}
    /* a point picked on the map: the start, an aerodrome of the flight's side near it; the target, the nearest landmark or division */
    function pick(X,Y){const m=regMap();if(m==null)return;let best=null,bd=40*40;const side=fl.service===0?'german':'allied';
      const cand=marks(m).map(l=>({l,q:P_.mapXY(m,l.lat,l.lon),kind:l.kindNo,side:l.side})).concat(divisions(m).map(d=>({l:d,q:P_.mapXY(m,d.lat,d.lon),kind:6,side:d.side})));
      for(const c of cand){if(!c.q)continue;if(stage==='start'&&!(c.kind===0&&c.side===side))continue;if(stage==='target'&&(c.kind===1||c.l===fl.startL))continue;const d=(c.q.x-X)**2+(c.q.y-Y)**2;if(d<bd){bd=d;best=c;}}
      if(!best){msg=stage==='start'?'Pick one of your own side\'s aerodromes':'Pick a landmark or the front';draw();return;}msg='';
      if(stage==='start'){fl.start=best.q;fl.startL=best.l;stage='target';}else{fl.target=best.q;fl.targetL=best.l;fl.tkind=best.kind;fl.miles=Math.round(Math.hypot(fl.target.x-fl.start.x,fl.target.y-fl.start.y)*193.6/MILE);stage='flight';}draw();}
    function drawRoster(){board(B,s.region);const sq=curSq(),pls=planesOf(),plane=pls[fl.plane%Math.max(1,pls.length)],mt=MTYPES[fl.type],nm=sq?(strings('snames.dat').get(sq.q.id)||sq.q.name)+' '+BS(200+sq.q.roleNo):'';
      B.centre(F,nm+' (Player squadron)',320,43);B.centre(F,'MISSION BUILDER - '+dateWords(s.day)+' (Historical Squadron locations)',320,60);
      B.text(F,BS(104)+' : '+(BS(300+mt[0])||mt[1].toLowerCase())+'   '+BS(109)+' : '+(fl.tkind!=null?BS(400+fl.tkind):'')+' at '+fl.miles+' miles',57,94);B.text(F,BS(116)+' 1 : '+BS(103)+' '+pad(fl.hour)+':'+pad(fl.minute),57,128);
      B.centre(F,PS(150)+' :',475,111);const COLS=[[379,PS(151)],[444,PS(152)],[511,PS(153)],[577,PS(154)]];for(const [cx,t] of COLS)B.centre(F,t,cx,128);B.pg.rect(346,124,265,1,B.grey);
      const spec=k=>{const r=env.rb();return r&&r.specs?r.specs[k]:null;},rockets=k=>{const x=spec(k);return !!(x&&x.rockets);},bombs=k=>{const x=spec(k);return !!(x&&x.bombs);};
      for(let i=0;i<fl.count;i++){const y=162+17*i;fl.ord[i]=fl.ord[i]||{std:true,inc:true,bomb:false,rocket:false};const od=fl.ord[i];
        B.text(F,(i===0?BS(106):BS(107)+' '+(i+1))+' : '+(i===(fl.count>1?1:0)?s.last:'Pilot '+(i+1)),57,y);B.text(F,plane!=null?env.pname(plane):'',271,y);
        tick('o-std-'+i,372,y,od.std,'Standard rounds',()=>{od.std=!od.std;});tick('o-inc-'+i,437,y,od.inc,'Incendiary rounds',()=>{od.inc=!od.inc;});
        if(bombs(plane))tick('o-bomb-'+i,504,y,od.bomb,'Bombs',()=>{od.bomb=!od.bomb;});else{const S=pba('buttons.pba');if(S[9])B.pg.blit(S[9],504,y);}
        if(rockets(plane))tick('o-rocket-'+i,570,y,od.rocket,'Rockets (Le Prieur)',()=>{od.rocket=!od.rocket;});else{const S=pba('buttons.pba');if(S[9])B.pg.blit(S[9],570,y);}}
      chalkBox(B,'b-save',27,404,96,PS(125)||'Save','Keep this mission with the single missions',()=>{stage='save';draw();});chalkBox(B,'cancel',27,427,96,'Done','Back to the single missions (Escape)',()=>env.done('planner',{none:true}));
      chalkBox(B,'b-squadron',127,427,96,PS(147)||'Squadron','Back to the map',()=>{stage='flight';draw();});
      if(stage==='save'||stage==='saved')saveBox();}
    let nameIn=null,descIn=null;
    function saveBox(){const S=pba('buildsav.pba');const x0=151,y0=126;if(S[0])B.pg.blit(S[0],x0,y0);B.centre('times12.pft','File Name',320,y0+16);B.centre('times12.pft','Mission Description (128 character maximum)',320,y0+84);
      if(stage==='saved'){B.pg.rect(x0+46,y0+50,246,120,B.ink);B.centre('times12.pft','Mission Saved',320,y0+80);B.hot('s-ok',x0+130,y0+135,80,22,'Continue',()=>{stage='roster';draw();});return;}
      if(!nameIn){nameIn=doc.createElement('input');nameIn.maxLength=8;nameIn.dataset.id='s-name';nameIn.title='File name (8 letters)';descIn=doc.createElement('textarea');descIn.maxLength=128;descIn.dataset.id='s-desc';descIn.title='Mission description';
        for(const [e,x,y,ww,h] of [[nameIn,x0+80,y0+46,180,20],[descIn,x0+12,y0+108,315,70]]){e.style.cssText='position:absolute;z-index:4;background:#0000;border:0;outline:0;color:#f3ead2;font:calc(13px*var(--k,1)) "Times New Roman",serif;resize:none;left:'+pct(x,640)+';top:'+pct(y,480)+';width:'+pct(ww,640)+';height:'+pct(h,480);R.append(e);}setTimeout(()=>nameIn.focus(),0);}
      if(S[1])B.pg.blit(S[1],x0+30,y0+190);if(S[3])B.pg.blit(S[3],x0+200,y0+190);
      B.hot('s-save',x0+30,y0+190,S[1]?S[1].w:110,S[1]?S[1].h:28,'Save',()=>{const n=(nameIn.value||'MISSION').replace(/[^A-Za-z0-9]/g,'').slice(0,8).toUpperCase()||'MISSION';save(n,descIn.value.slice(0,128));nameIn.remove();descIn.remove();nameIn=descIn=null;stage='saved';draw();});
      B.hot('s-cancel',x0+200,y0+190,S[3]?S[3].w:110,S[3]?S[3].h:28,'Cancel',()=>{nameIn.remove();descIn.remove();nameIn=descIn=null;stage='roster';draw();});}
    /* kept as one of ours (the builder's form: what our flight code flies), with the game's own words for its list */
    function save(name,text){const sq=curSq(),pls=planesOf(),plane=pls[fl.plane%Math.max(1,pls.length)],mt=MTYPES[fl.type];
      /* the other flights as they were set, and whether the squadrons round about send out theirs */
      const mine=fl,others=fls.filter(f=>f!==mine&&f.start&&f.target).map(f=>{fl=f;const q=curSq(),pl=planesOf(),r={squadron:q?q.q.id:null,plane:pl[f.plane%Math.max(1,pl.length)],type:MTYPES[f.type][0],count:f.count,hour:pad(f.hour)+':'+pad(f.minute),start:f.startL&&f.startL.name,target:f.targetL&&f.targetL.name,startAt:f.startL?[f.startL.lat,f.startL.lon]:null,targetAt:f.targetL?[f.targetL.lat,f.targetL.lon]:null};fl=mine;return r;}).filter(r=>r.squadron!=null&&r.plane!=null);
      const m={own:true,id:'p'+Date.now().toString(36),name,text:text||'',kind:mt[2],type:mt[0],plane,foePlane:null,foes:2,wingmen:Math.max(0,fl.count-1),skill:'veteran',map:regMap(),target:fl.tkind==null?3:[0,2,3,4,5].includes(fl.tkind)?fl.tkind:3,
        squadron:sq?sq.q.id:null,day:s.day,hour:pad(fl.hour)+':'+pad(fl.minute),weather:s.weather,rockets:fl.ord.some(x=>x&&x.rocket),planner:{start:fl.startL&&fl.startL.name,target:fl.targetL&&fl.targetL.name,startAt:fl.startL?[fl.startL.lat,fl.startL.lon]:null,targetAt:fl.targetL?[fl.targetL.lat,fl.targetL.lon]:null,count:fl.count,others,generate:!!s.generate}};
      env.saveMission(m);}
    B.keys({Escape:()=>{if(list){list=null;draw();return;}if(stage==='save'){if(nameIn){nameIn.remove();descIn.remove();nameIn=descIn=null;}stage='roster';draw();}else if(stage==='init')env.done('planner',{none:true});else if(stage==='card')stage='init',draw();else if(stage==='start'||stage==='target'){stage='card';draw();}else if(stage==='flight'){stage='card';draw();}else env.done('planner',{none:true});}});
    draw();return {get stage(){return stage;},s,get fl(){return fl;},fls,pick};}
  return {brief,debrief,planner,model,geo,unitsXY,worldXY};}
/* the flight's log for the debrief (rbmain.js calls these): where the player flew, a point a second, and what happened, with
   the time of day; kept until the debrief has been shown */
const LOG={cur:null,last:null,
  start(o){LOG.cur={map:o.map,t0:o.t0||12*3.6e6,day:o.day,flyNow:!!o.flyNow,kind:o.kind||'',squadron:o.squadron||'',track:[],events:[],seen:new Set(),acc:1,el:0};},
  step(fight,me,dt){const L=LOG.cur;if(!L||!me||!me.pos)return;L.el+=dt;const t=L.t0+L.el*1000;
    if(!L.events.length)L.events.push({t,kind:'start',x:me.pos.x,z:me.pos.z,what:LOG.word(74,'Start of mission')});
    L.acc+=dt;if(L.acc>=1){L.acc=0;L.track.push([t,me.pos.x,me.pos.z]);if(L.track.length>4000)L.track.splice(0,1000);}
    if(L.who&&fight&&fight.planes){LOG.tell(L,fight,me,t);return;}
    if(fight&&fight.planes)fight.planes.forEach((e,i)=>{if(!e.dead||L.seen.has(e))return;L.seen.add(e);const P=e.p&&e.p.pos;if(!P)return;
      if(i===0)L.events.push({t,kind:me.crashed?'crash':'down',x:P.x,z:P.z,what:(LOG.word(200,'Player'))+' '+(me.crashed?LOG.word(319,'crashed'):LOG.word(327,'shot')+' '+LOG.word(80,'by')+' '+(e.by&&e.by.name||LOG.word(206,'Enemy fighter')))});
      else L.events.push({t,kind:'kill',x:P.x,z:P.z,what:(e.by&&!e.by.ai?LOG.word(200,'Player')+' '+LOG.word(327,'shot')+' ':'')+(e.name||'')+(e.by&&!e.by.ai?'':' '+LOG.word(43,'').replace(/.*/,'down'))});});},
  end(o={}){const L=LOG.cur;if(!L)return;if(L.who&&o.fight){L.look=14;L.over=true;LOG.tell(L,o.fight,o.me||{},L.t0+L.el*1000);}const tr=L.track[L.track.length-1];if(o.km!=null)L.km=!!o.km;const t=L.t0+L.el*1000;if(tr||L.events.length){const p=o.me&&o.me.pos?o.me.pos:{x:tr?tr[1]:0,z:tr?tr[2]:0};L.events.push({t,kind:'end',x:p.x,z:p.z,what:LOG.word(0,'End of mission.')});}
    Object.assign(L,{endT:t,score:o.score|0,result:o.result||'',target:o.target||'',crew:o.crew||[],lines:o.lines||[]});LOG.last=L;LOG.cur=null;},
  /* (game) the map tells what befell his flight, and what it did: who damaged whom, a pilot hit, an oil leak, an engine gone,
     a plane down, in the game's own words (debrfstr.dat). A pair's hits are told once, and again after a minute (ours) */
  tell(L,fight,me,t){if((L.look=(L.look||0)+1)%15)return;const W=LOG.word,S=L.st||(L.st=new Map()),put=(kind,e,what)=>{const P=e.p&&e.p.pos;if(P)L.events.push({t,kind,x:P.x,z:P.z,what:what.trim()+'.'});};
    for(const e of fight.planes){if(e.still)continue;let s=S.get(e);if(!s){s={by:new Map()};S.set(e,s);}const w=()=>L.who(e),D=e.dmg;
      if(e.dealt&&!s.gone)for(const [q,d] of e.dealt){const was=s.by.get(q);if(was&&(d.share-was.share<.05||t-was.t<6e4))continue;if(d.share<.02&&!was)continue;s.by.set(q,{share:d.share,t});const a=w(),b=L.who(q);if(!a.mine&&!b.mine)continue;
        put('hit',e,b.mine&&!a.mine?b.text+' '+W(41,'damaged')+' '+a.text:a.text+' '+W(41,'damaged')+' '+W(80,'by')+' '+b.text);}
      if(D){const a=w();if(a.mine){if(D.pilot.wound&&D.pilot.wound!==s.wound&&D.pilot.wound!=='dead')put('hit',e,a.text+' '+W(302,'wounded'));s.wound=D.pilot.wound;
          if(D.leak&&!s.leak){s.leak=true;put('hit',e,a.text+' '+W(308,'had an oil leak'));}if(D.fire&&!s.fire){s.fire=true;put('hit',e,a.text+' '+W(316,'had an engine fire'));}
          if(D.engines.every(x=>x.output<=0)&&!s.engine){s.engine=true;put('hit',e,a.text+' '+W(309,'had an engine failure'));}}}
      const crash=e===fight.planes[0]&&me.crashed;if((e.dead||crash)&&!s.gone){s.gone=true;const a=w(),by=e.by,b=by?L.who(by):null;
        if(a.mine){if(b)put('hit',e,a.text+' '+W(324,'shot')+' '+W(80,'by')+' '+b.text);s.fell=true;}else if(b&&b.mine)put('kill',e,b.text+' '+W(603,'destroyed')+' '+a.text);}
      if(s.fell&&(crash||!e.falling||L.over)&&!s.told){s.told=true;put('crash',e,w().text+' '+W(319,'crashed'));}}},
  word:(k,d)=>{const s=LOG.words&&LOG.words.get(k);return s||d;},words:null,briefWords:null,brief:k=>LOG.briefWords&&LOG.briefWords.get(k)||null};
const api={create,KNEE,TABS,RING_X,LOG};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBBoard=api;
})(typeof window!=='undefined'?window:globalThis);
