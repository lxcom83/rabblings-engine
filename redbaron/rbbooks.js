/* Rabblings Engine: Red Baron 3D's books, drawn as the game draws them. Our own code. Every picture, font and word is the
   player's own, read from rbshell.vol in the page; the places are the game's, found on the original's own screens run
   under Wine (see redbaron/FORMATS.md, "The books, boards and maps").

     RabRBBooks.create(env)   from rbrooms.js, for a room of its own: {aces(R), dossier(R, o), stats(R), squadPilots(R), squadInfo(R)}
   The books (all on blotter.bmp in blotter.pal, the buttons from book.pba):
     aces         the Historical Aces book (dosace.pba): the index with its tabs (I, G, F, B, A), each nation's index of its
                  aces (Pilots.dat), and each ace: his dossier and victories (aceNN.bmp, cour8.pft), more victories, his
                  history (acehstNN.txt); Previous, Next Page, Done
     dossier      the pilots' dossiers (pilotlog.pba): a page each, the New Pilot Dossier last, with its Service, Enlistment
                  Date, Squadrons and Rank tabs and their lists; Delete, Previous, Next Page, Done (planinfo.pft)
     stats        the personal stats (statbook.pba): his dossier, squadrons, medals and victories
     squadPilots  the squadron's pilot dossiers (dosace.pba): the squadron's insignia (insigNN.bmp), its pilots, each one's page
     squadInfo    the squadron's book (airbook.pba): its insignia, aerodrome, region, quality and aces, its planes, each
                  plane's specifications and three views (the plane's own picture, planespc.dat)
   Every button and name is a button on the page: a tap or click, Tab and Enter; Left and Right turn the pages, Escape is
   Done. */
(function(root){
'use strict';
const PG=()=>root.RabRBPage||(typeof require!=='undefined'?require('./rbpage.js'):null);
const pad=n=>String(n).padStart(2,'0');
const mdy=(C,d)=>{const t=C.dateOf(d);return pad(t.m)+'/'+pad(t.d)+'/'+t.y;};
/* (game) the places of each book, found on the original's screens (Wine, 640 by 480) */
const BOOK={back:[64,34],left:[70,45],right:[320,45],prev:[81,426],next:[261,426],done:[441,426],tabL:50,tabR:570,tabY:{I:55,G:145,F:195,B:245,A:295}};
const DOSS={left:[64,60],right:[320,60],buttons:{del:[40,445],prev:[185,445],next:[335,445],done:[480,445]}};
const NAT=['german','french','british','american'],TAB='GFBA';
function create(env){
  const doc=document,vol=env.vol,K=root.RabRBCareer,C=root.RabRBCampaign,P_=PG();
  const cache={};const once=(k,f)=>k in cache?cache[k]:(cache[k]=f());
  const pic=n=>once('p:'+n,()=>{const b=vol.get(n);try{return b?root.RabRB.bitmap(b):null;}catch(e){return null;}});
  const pba=n=>once('a:'+n,()=>{const b=vol.get(n);try{return b?root.RabRBShell.pictures(b):[];}catch(e){return [];}});
  const pal=n=>once('l:'+n,()=>{const b=vol.get(n);return b?root.RabRB.palette(b):null;});
  const font=n=>once('f:'+n,()=>{const b=vol.get(n);try{return b?P_.font(b):null;}catch(e){return null;}});
  const strings=n=>once('s:'+n,()=>{const b=vol.get(n);try{return b?C.strings(b):new Map();}catch(e){return new Map();}});
  const sqLong=q=>q?(strings('snames.dat').get(q.id)||K.sqName(q)):'';   /* (game) a squadron's own long name, snames.dat by its id: Naval 1 Squadron */
  const txt=n=>{const b=vol.get(n);return b?String.fromCharCode(...b).replace(/\r/g,'').replace(/\t/g,' '):'';};
  const mirror=p=>p&&once('m:'+p.w+':'+p.h+':'+p.px[0]+':'+p.px[p.px.length-1]+':'+p.px.length,()=>{const px=new Uint8Array(p.w*p.h);for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++)px[y*p.w+x]=p.px[y*p.w+p.w-1-x];return {w:p.w,h:p.h,px};});
  const pct=(v,of)=>(v/of*100)+'%';
  /* a book: the page drawn on the room's own canvas, its buttons laid over it (transparent, with their titles) */
  function book(R,o){const PL=pal(o.pal||'blotter.pal'),bg=pic(o.bg||'blotter.bmp'),pg=P_.page(640,480),ink=P_.near(PL,0,0,0),white=P_.near(PL,255,255,255);
    const hot=[];let down=null,keyH=null;
    const B={pg,PL,ink,white,
      clear(){pg.fill(0,0,640,480,0);if(bg)pg.blit(bg,0,0,{solid:true});for(const h of hot)h.remove();hot.length=0;},
      show(){pg.paint(env.sc,PL);},
      hot(id,x,y,w,h,tip,fn,o2={}){const b=doc.createElement('button');b.type='button';b.className='rhot'+(o2.cls?' '+o2.cls:'');b.dataset.id=id;b.title=tip;b.setAttribute('aria-label',tip);
        b.style.cssText='position:absolute;padding:0;margin:0;border:0;background:transparent;cursor:pointer;z-index:3;left:'+pct(x,640)+';top:'+pct(y,480)+';width:'+pct(w,640)+';height:'+pct(h,480);
        if(o2.off){b.disabled=true;b.style.cursor='default';}
        b.onclick=()=>{if(b.disabled)return;env.click();fn();};
        if(o2.press)b.addEventListener('pointerdown',()=>{down=id;o2.press(true);B.show();});
        if(o2.press)for(const ev of ['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,()=>{if(down===id){down=null;o2.press(false);B.show();}});
        R.append(b);hot.push(b);return b;},
      /* a plate of book.pba (or another set): up, down and greyed pictures; its button over it */
      plate(id,set,x,y,[u,d,off],tip,fn,enabled=true){const S=pba(set||'book.pba'),U=S[enabled?u:(off!=null?off:u)];if(U)pg.blit(U,x,y);
        return B.hot(id,x,y,U?U.w:119,U?U.h:34,tip,fn,{off:!enabled,cls:'plate',press:enabled&&S[d]?(on=>{pg.blit(on?S[d]:S[u],x,y);}):null});},
      text:(f,s,x,y,c,o3)=>pg.text(typeof f==='string'?font(f):f,s,x,y,c==null?ink:c,o3),
      keys(map){keyH=e=>{if(!R.isConnected){removeEventListener('keydown',keyH,true);return;}if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&e.code!=='Escape'&&e.code!=='Enter')return;const f=map[e.code];if(f){e.preventDefault();e.stopImmediatePropagation();f();}};addEventListener('keydown',keyH,true);}};
    B.clear();return B;}
  const cancelOf=R=>R.querySelector('.rhot[data-id=cancel]');

  /* ---------------- the Historical Aces ---------------- */
  /* the spreads, in the book's order: the index, then each nation: its index of aces, then each ace (by surname, as the
     game's index): his dossier and victories, more victories, his history */
  async function aces(R){const w=await env.W();if(!R.isConnected)return;const set=pba('dosace.pba'),F=font('cour8.pft'),TF=font('tab.pft'),words=strings('planrstr.dat'),bk=strings('bookstr.dat');
    const B=book(R,{});const pilots=w&&w.pilots?w.pilots:[];
    const by=NAT.map(n=>pilots.filter(a=>a.nation===n).sort((a,b)=>(a.surname+', '+a.first).localeCompare(b.surname+', '+b.first)));
    const ROWS=22,LINES=24;
    const histOf=a=>{const t=txt('acehst'+pad(a.no-1)+'.txt').trim();return t?P_.page(1,1).wrap(F,t,228):[];};
    const spreads=[{k:'cover'}];
    by.forEach((L,n)=>{spreads.push({k:'nation',n});for(const a of L){spreads.push({k:'ace',a,n});for(let i=ROWS;i<a.kills.length;i+=ROWS*2)spreads.push({k:'kills',a,n,from:i});
      const h=histOf(a);for(let i=0;i<Math.max(1,h.length);i+=LINES*2)spreads.push({k:'hist',a,n,from:i,lines:h});}});
    let at=0;const sec=s=>s.k==='cover'?-1:s.n;
    const killName=k=>env.pname(k.plane);
    function draw(){const s=spreads[at],pg=B.pg;B.clear();const [bx,by0]=BOOK.back;
      if(s.k==='cover'){pg.blit(set[1],bx,by0);pg.blit(set[4],320,by0);pg.blit(set[10],...BOOK.right);
        NAT.forEach((n,i)=>{B.text('cour16.pft',words.get(2300+i)||n,450,145+50*i);B.hot('nation-'+n,370,132+50*i,200,46,(words.get(1300+i)||n)+': the index',()=>{go(spreads.findIndex(x=>x.k==='nation'&&x.n===i));});});}
      else{pg.blit(mirror(set[4]),bx,by0);pg.blit(set[4],320,by0);}
      if(s.k==='nation'){pg.blit(set[12+s.n],...BOOK.left);pg.blit(set[11],...BOOK.right);
        by[s.n].forEach((a,i)=>{B.text(F,a.surname+', '+a.first,355,90+14*i);B.hot('ace-'+a.no,352,89+14*i,214,14,a.first+' '+a.surname+': his page',()=>go(spreads.findIndex(x=>x.k==='ace'&&x.a===a)));});}
      if(s.k==='ace')acePage(s.a);
      if(s.k==='kills'){pg.blit(set[7],...BOOK.left);pg.blit(set[7],...BOOK.right);kills(s.a,s.from,79,152);kills(s.a,s.from+ROWS,340,415);}
      if(s.k==='hist'){pg.blit(set[9],...BOOK.left);pg.blit(set[8],...BOOK.right);
        s.lines.slice(s.from,s.from+LINES).forEach((l,i)=>B.text(F,l,77,49+14*i));s.lines.slice(s.from+LINES,s.from+LINES*2).forEach((l,i)=>B.text(F,l,340,50+14*i));}
      /* the tabs: those of the parts before this page on the left, the rest on the right (game) */
      const cur=sec(s);B.hot('tab-I',BOOK.tabL,BOOK.tabY.I,20,22,'The index',()=>go(0));pg.blit(set[5],BOOK.tabL,BOOK.tabY.I);B.text(TF,'I',BOOK.tabL+6,BOOK.tabY.I+4,B.white);
      TAB.split('').forEach((t,i)=>{const left=i<=cur,x=left?BOOK.tabL:BOOK.tabR,y=BOOK.tabY[t];pg.blit(set[left?5:6],x,y);B.text(TF,t,x+6,y+4,B.white);
        B.hot('tab-'+t,x,y,20,22,(words.get(1300+i)||NAT[i]),()=>go(spreads.findIndex(x2=>x2.k==='nation'&&x2.n===i)));});
      B.plate('prev','book.pba',...BOOK.prev,[0,1,16],'The page before (Left)',()=>go(at-1),at>0);
      B.plate('nextp','book.pba',...BOOK.next,[2,3,17],'The next page (Right)',()=>go(at+1),at<spreads.length-1);
      B.plate('cancel','book.pba',...BOOK.done,[6,7],'Close the book (Escape)',()=>env.done('aces'));
      R.dataset.page=s.k+(s.a?'-'+s.a.no:s.n!=null?'-'+s.n:'');B.show();}
    function kills(a,from,xd,xt){a.kills.slice(from,from+ROWS).forEach((k,i)=>{B.text(F,mdy(C,k.day),xd,77+14*i);B.text(F,killName(k),xt,77+14*i);});}
    function acePage(a){const pg=B.pg;pg.blit(set[2],...BOOK.left);pg.blit(set[3],...BOOK.right);
      const p=pic('ace'+pad(a.no-1)+'.bmp')||pic('ace.bmp');if(p)pg.blit(p,78,52,{solid:true});
      const first=Math.min(...a.ranks.map(r=>r.day),...a.postings.map(r=>r.day));
      const c=(s,cx,y)=>B.text(F,s,cx-Math.floor(F.width(s)/2),y);
      c(mdy(C,first),239,65);c(a.nation[0].toUpperCase()+a.nation.slice(1),239,99);
      const rk=a.ranks.slice().sort((x,y)=>x.day-y.day).pop();c(rk?K.ranks(w,a.nation)[rk.rank]||'':'',239,135);
      c(a.surname+', '+a.first,190,171);c(String(a.kills.length),133,204);
      const last=a.postings.slice().sort((x,y)=>x.day-y.day).pop(),dead=last&&last.squadron==null&&last.day<C.day(1918,11,11);
      c(dead?bk.get(101)||'Deceased':bk.get(102)||'Survived the War',247,204);
      if(dead)c((bk.get(103)||'Killed on')+' '+mdy(C,last.day),190,240);
      else{const q=a.postings.filter(x=>x.squadron!=null).sort((x,y)=>x.day-y.day).pop(),sq=q&&w.sq.get(q.squadron),b=sq&&K.baseOf(w,sq,q.day);B.text(F,bk.get(104)||'(Last assigned)',160,226);
        c([sq?K.sqName(sq):'',b?b.name:'',b?['Marne','Flanders','Verdun','Alsace','Island'][b.map]:''].filter(Boolean).join(' / '),190,240);}
      let y=279;for(const m of a.medals.slice().sort((x,y2)=>y2.day-x.day)){B.text(F,mdy(C,m.day),75,y);for(const l of P_.page(1,1).wrap(F,K.medalName(w,m.medal),155)){B.text(F,l,150,y);y+=14;}if(y>380)break;}
      kills(a,0,340,415);}
    const go=i=>{if(i<0||i>=spreads.length)return;at=i;draw();};
    B.keys({ArrowLeft:()=>go(at-1),ArrowRight:()=>go(at+1),PageUp:()=>go(at-1),PageDown:()=>go(at+1),Escape:()=>env.done('aces')});
    draw();return {go,get at(){return at;},spreads};}

  /* ---------------- the pilots' dossiers ---------------- */
  async function dossier(R,o={}){const w=await env.W();if(!R.isConnected)return;const CU=env.career();const set=pba('pilotlog.pba'),F=font('planinfo.pft'),F1=font('planinf1.pft'),words=strings('planrstr.dat');
    const B=book(R,{});const months=i=>words.get(1000+i)||C.dateText(C.day(1917,i+1,1)).split(' ')[1];
    const dText=d=>{const t=C.dateOf(d);return months(t.m-1)+' '+t.d+', '+t.y;};
    let list=CU&&CU.pilots?CU.pilots():[],at=Math.max(0,list.findIndex(r=>CU&&r.slot===CU.slot));if(o.fresh||!list.length)at=list.length;
    const fresh={nation:null,day:null,squadron:null,rank:0,first:'',surname:''};let pop=null,msg='',inputs=[];
    const svcName=n=>words.get(300+NAT.indexOf(n))||n;
    function field(c,s,cx,y){B.text(F,s,cx-Math.floor(F.width(s)/2),y);}
    function draw(){const pg=B.pg;B.clear();const rec=at<list.length?list[at].pilot:null;if(rec||pop){for(const i of inputs)i.remove();inputs=[];}
      pg.blit(set[1],...DOSS.left);pg.blit(set[2],...DOSS.right);
      const nation=rec?rec.nation:fresh.nation;if(rec)pg.blit(set[3+['british','french','german','american'].indexOf(nation)],94,268);
      if(rec){/* (game) the first name over the surname */const nm=rec.surname||rec.name.split(' ').pop(),two=rec.first?[rec.first,nm]:[nm];two.forEach((t,i)=>B.text(F1,t,186-Math.floor(F1.width(t)/2),(two.length>1?89:105)+17*i));}
      /* the right page: the dossier's fields (game: their places on the page) */
      const sq=rec?w.sq.get(rec.squadron):fresh.squadron!=null?w.sq.get(fresh.squadron):null,day=rec?rec.day:fresh.day,base=sq&&day!=null?K.baseOf(w,sq,day):null;
      if(!rec&&!fresh.nation){field(0,words.get(135)||'NEW PILOT',384,113);field(0,words.get(136)||'DOSSIER',384,131);}
      else{field(0,words.get(137)||'No Pilot Photo',384,113);field(0,words.get(138)||'Available',384,131);}
      if(day!=null)field(0,dText(day),492,101);if(nation)field(0,svcName(nation),492,137);
      const rank=rec?rec.rank:fresh.rank;if(nation)field(0,K.ranks(w,nation)[rank]||'',492,172);
      const last=rec?(rec.surname||rec.name.split(' ').pop()):fresh.surname,first=rec?(rec.first||''):fresh.first;
      if(rec){B.text(F,last,400,193);B.text(F,first,400,210);}
      const enl=rec?(rec.enlisted!=null?rec.enlisted:rec.day):fresh.day;if(enl!=null)field(0,dText(enl),384,240);
      if(sq)field(0,shortSq(sq.name.replace(/\s+/g,' ').trim()),492,240);if(base){field(0,base.name,384,269);field(0,['Marne','Flanders','Verdun','Alsace','Island'][base.map]||'',492,269);}
      if(nation){field(0,(rec?Math.round((rec.hours||0)*10)/10:0).toFixed(1),384,300);field(0,String(rec?rec.victories.length:0),492,300);}
      if(rec){let y=330;const seen=new Set();for(const m of rec.medals){if(seen.has(m.medal))continue;seen.add(m.medal);field(0,K.medalName(w,m.medal),438,y);y+=15;if(y>395)break;}}
      field(0,(words.get(134)||'Page')+' '+(at+1),438,410);
      if(msg){const L=P_.page(1,1).wrap(F,msg,220);L.forEach((l,i)=>field(0,l,438,345+15*i));}
      if(!rec){/* the names, typed on the page: what is typed is drawn in the page's own font */B.text(F,fresh.surname,400,193);B.text(F,fresh.first,400,210);
        if(!inputs.length)for(const [k,y,tip] of [['surname',190,'Last name'],['first',207,'First name']]){const i=doc.createElement('input');i.className='rname';i.dataset.id='d-'+k;i.maxLength=k==='first'?21:26;i.value=fresh[k];i.title=tip;i.setAttribute('aria-label',tip);
          i.style.cssText='position:absolute;z-index:4;border:0;outline:0;background:transparent;color:transparent;caret-color:#222;padding:0;font:calc(11px*var(--k,1)) monospace;left:'+pct(396,640)+';top:'+pct(y,480)+';width:'+pct(158,640)+';height:'+pct(16,480);
          i.oninput=()=>{fresh[k]=i.value;draw();};R.append(i);inputs.push(i);}
        /* the tabs in the pocket (game) */
        B.hot('tab-service',100,171,220,17,'Service: the air service he flies for',()=>popup('service'));
        B.hot('tab-date',84,189,210,18,'Enlistment Date: the first of a month',()=>{if(fresh.nation)popup('date');});
        B.hot('tab-squadrons',84,207,210,18,'Squadrons: the fighter squadrons at the front that day',()=>{if(fresh.day!=null)popup('squadrons');});
        B.hot('tab-rank',80,225,215,17,'Rank: his rank to start',()=>{if(fresh.nation)popup('rank');});}
      const b=DOSS.buttons;
      B.plate('delete','book.pba',...b.del,[10,11],'Delete this pilot',()=>{if(rec)confirmDel(rec);else{Object.assign(fresh,{nation:null,day:null,squadron:null,rank:0,first:'',surname:''});draw();}});
      B.plate('prev','book.pba',...b.prev,[0,1,16],'The page before (Left)',()=>go(at-1),at>0);
      B.plate('nextp','book.pba',...b.next,[2,3,17],'The next page (Right)',()=>go(at+1),at<list.length);
      B.plate('cancel','book.pba',...b.done,[6,7],'Done: this pilot (Escape)',done);
      if(pop)drawPop();R.dataset.page=rec?'pilot-'+(at+1):'new';B.show();}
    function popup(k){pop=k;msg='';draw();}
    function drawPop(){const pg=B.pg,s=pba('pilotlog.pba'),close=()=>{pop=null;draw();};
      const cancel=(x,y,ww)=>B.hot('pop-cancel',x,y,ww,15,'Cancel (Escape)',close);
      if(pop==='service'){pg.blit(s[11],95,110);['british','german','french','american'].forEach((n,i)=>B.hot('svc-'+n,100,130+56*i,176,55,svcName(n),()=>{if(fresh.nation!==n){fresh.nation=n;fresh.day=C.day(...w.rules.enlist.start);fresh.squadron=null;fresh.rank=0;}pop=null;draw();}));cancel(150,363,77);}
      if(pop==='date'){pg.blit(s[14],85,75);const D=K.enlistDates(w);const per=19;
        const shown=D.slice(popPage*per,popPage*per+per);shown.forEach((d,i)=>{B.text(F,dText(d),100,100+15*i);B.hot('doe-'+(popPage*per+i),95,99+15*i,180,15,dText(d),()=>{const ds=K.dossier(w,fresh.nation,d);if(ds.lafayette&&!fresh.warned){fresh.warned=1;}fresh.day=d;fresh.squadron=null;pop=null;msg=ds.lafayette?(words.get(179)||''):'';draw();});});
        if(D.length>per){const t='- More -';pg.rect(188,389,70,12,B.ink);B.text(F,t,223-Math.floor(F.width(t)/2),388);B.hot('doe-more',188,388,70,14,'More dates',()=>{popPage=(popPage+1)*per>=D.length?0:popPage+1;draw();});}
        pg.rect(184,405,76,13,B.ink);B.text(F,'Cancel',222-Math.floor(F.width('Cancel')/2),404);cancel(184,404,76);}
      if(pop==='squadrons'){pg.blit(s[12],85,75);const full=q=>w.sq.get(q.id)?w.sq.get(q.id).name.replace(/\s+/g,' ').trim():q.name,L=K.dossier(w,fresh.nation,fresh.day).squadrons.slice().sort((a,b)=>{const x=shortSq(full(a)),y=shortSq(full(b));return x<y?-1:x>y?1:0;});   /* (game) listed as names sort letter by letter: 1, 1 RNAS, 23 ... 60, 8 RNAS */
        L.slice(0,19).forEach((q,i)=>{const nm=full(q);
          B.text(F,shortSq(nm),97,100+15*i);B.hot('sq-'+q.id,92,99+15*i,180,15,q.name+', '+q.aerodrome,()=>{fresh.squadron=q.id;pop=null;draw();});});
        pg.rect(144,400,76,13,B.ink);B.text(F,'Cancel',182-Math.floor(F.width('Cancel')/2),399);cancel(144,399,76);}
      if(pop==='rank'){const i=['british','french','german','american'].indexOf(fresh.nation);pg.blit(s[7+i],95,110);const rk=K.ranks(w,fresh.nation),n=Math.min(rk.length,(K.thresholds?K.thresholds(w)[fresh.nation].length+1:4));
        for(let r=0;r<n;r++)B.hot('rank-'+r,100,193+31*r,176,30,rk[r],()=>{fresh.rank=r;pop=null;draw();});const ch=s[7+i]?s[7+i].h:229;cancel(150,110+ch-17,77);}}
    let popPage=0;
    const shortSq=n=>n.replace(/ Squadron$/,'').replace(/^Naval (\d+)$/,'$1 RNAS');
    function confirmDel(rec){if(!CU)return;CU.remove(list[at].slot);list=CU.pilots();at=Math.min(at,list.length);draw();}
    function done(){if(pop){pop=null;draw();return;}const rec=at<list.length?list[at]:null;
      if(rec){if(CU.choose(rec.slot)){if(rec.pilot.status!=='active'){msg=words.get(rec.pilot.status==='maimed'?92:rec.pilot.status==='killed'?94:93)||'';draw();return;}env.done('dossier');}return;}
      if(!fresh.nation&&!fresh.day&&!fresh.surname){if(list.length){go(list.length-1);return;}env.done('dossier',{none:true});return;}
      if(fresh.day==null){msg=words.get(91)||'';draw();return;}if(fresh.squadron==null){msg=words.get(90)||'';draw();return;}
      const r=CU.enlist({first:fresh.first,surname:fresh.surname||'Smith',nation:fresh.nation,day:fresh.day,squadron:fresh.squadron,rank:fresh.rank});if(!r||r.error){msg=r?r.error:'';draw();return;}env.done('dossier');}
    const go=i=>{if(i<0||i>list.length)return;at=i;pop=null;msg='';draw();};
    B.keys({ArrowLeft:()=>go(at-1),ArrowRight:()=>go(at+1),Escape:()=>{if(pop){pop=null;draw();}else done();}});
    draw();return {go,get at(){return at;},fresh};}

  /* ---------------- the personal stats ---------------- */
  async function stats(R){const w=await env.W(),pl=env.pilot();if(!R.isConnected)return;const set=pba('statbook.pba'),F=font('cour8.pft'),B=book(R,{});
    if(!w||!pl){env.done('stats',{none:true});return;}let at=0;const ROWS=21;
    const sqs=[];{let prev=null;for(const s of (pl.postings||[{day:pl.enlisted!=null?pl.enlisted:pl.day,squadron:pl.squadron}])){if(s.squadron!==prev){sqs.push(s);prev=s.squadron;}}if(!sqs.length)sqs.push({day:pl.day,squadron:pl.squadron});}
    const vic=pl.victories||[];const pages=Math.max(2,1+Math.ceil(vic.length/ROWS));
    function draw(){const pg=B.pg;B.clear();pg.blit(set[1],64,34);pg.blit(mirror(set[1]),320,34);
      if(at===0){pg.blit(set[1],64,34);pg.blit(set[7],320,48);B.text(F,(pl.photo?'':'Photo Not'),76,55);B.text(F,'Available',76,69);
        const c=(s,cx,y)=>B.text(F,s,cx-Math.floor(F.width(s)/2),y);c(mdy(C,pl.day),240,69);c(pl.surname||pl.name.split(' ').pop(),240,105);c(pl.first||'',240,141);c(pl.nation[0].toUpperCase()+pl.nation.slice(1),186,177);
        (pl.ranks||[{day:pl.enlisted!=null?pl.enlisted:pl.day,rank:pl.rank}]).forEach((r,i)=>{B.text(F,K.ranks(w,pl.nation)[r.rank]||'',79,212+14*i);B.text(F,mdy(C,r.day),191,212+14*i);});
        sqs.forEach((s,i)=>{const q=w.sq.get(s.squadron),b=q&&K.baseOf(w,q,s.day);B.text(F,sqLong(q),340,67+14*i);B.text(F,b?b.name.slice(0,16):'',453,67+14*i);});}
      else{pg.blit(set[8],70,48);pg.blit(set[3],320,48);const i0=(at-1)*ROWS;
        if(at===1){let y=67;for(const m of pl.medals){B.text(F,K.medalName(w,m.medal).slice(0,19),76,y);B.text(F,mdy(C,m.day),218,y);y+=14;if(y>370)break;}}
        vic.slice(i0,i0+ROWS).forEach((v,i)=>{B.text(F,mdy(C,v.day),341,81+14*i);B.text(F,env.pname(v.plane),415,81+14*i);});
        B.text(F,String(vic.length),359,362);B.text(F,mdy(C,pl.day),442,362);}
      B.plate('prev','book.pba',...BOOK.prev,[0,1,16],'The page before (Left)',()=>go(at-1),at>0);
      B.plate('nextp','book.pba',...BOOK.next,[2,3,17],'The next page (Right)',()=>go(at+1),at<pages-1);
      B.plate('cancel','book.pba',...BOOK.done,[6,7],'Close the book (Escape)',()=>env.done('stats'));R.dataset.page='stats-'+(at+1);B.show();}
    const go=i=>{if(i<0||i>=pages)return;at=i;draw();};B.keys({ArrowLeft:()=>go(at-1),ArrowRight:()=>go(at+1),Escape:()=>env.done('stats')});draw();return {go};}

  /* ---------------- the squadron's books ---------------- */
  /* (game) both lie open over the squadron's room (rmsquad.bmp, rmsquad.pal, its heading and plates), not the blotter */
  const insig=q=>pic('insig'+(q?q.id:0).toString(16).padStart(2,'0')+'.bmp')||pic('insignia.bmp');
  function squadRoom(R){const B=book(R,{bg:'rmsquad.bmp',pal:'rmsquad.pal'}),S=pba('rmsquad.pba');const base=B.clear;
    B.clear=()=>{base();if(S[0])B.pg.blit(S[0],160,0);for(let i=0;i<6;i++)if(S[1+2*i])B.pg.blit(S[1+2*i],0,78+44*i);};B.clear();return B;}
  const hx=v=>v.toString(16).padStart(2,'0');
  /* planespc.dat (game: a dated table of 84-byte records, read from the file): i32 the plane, its horsepower, top speed in
     mph, f32 hours of fuel, i32 stall speed, weight in pounds, f32 span and length in feet, i32 guns fore and aft, 16 bytes
     the rounds (as words), i32, the bomb load, the country (0 German, 1 French, 2 British, 3 American), the crew, and the
     month, day and year it came to the front */
  const SPECS=()=>once('planespc',()=>{const b=vol.get('planespc.dat');const m=new Map();if(!b)return m;const v=new DataView(b.buffer,b.byteOffset,b.length),n=v.getUint16(20,true),z=v.getUint16(22,true);
    for(let r=0;r<n;r++){const o=100+r*z,I=k=>v.getInt32(o+k,true),F=k=>v.getFloat32(o+k,true);let t='';for(let k=40;k<56&&b[o+k];k++)t+=String.fromCharCode(b[o+k]);
      m.set(I(0),{hp:I(4),mph:I(8),hours:F(12),stall:I(16),weight:I(20),span:F(24),length:F(28),fore:I(32),aft:I(36),rounds:t,bombs:I(60),country:I(64),crew:I(68),date:[I(72),I(76),I(80)]});}return m;});
  async function squadPilots(R){const w=await env.W(),pl=env.pilot();if(!R.isConnected)return;if(!w||!pl){env.done('squad',{none:true});return;}
    const set=pba('dossquad.pba'),F=font('cour8.pft'),B=squadRoom(R),sq=w.sq.get(pl.squadron),aces=env.mates?await env.mates():[];
    const people=[{you:true,surname:pl.surname||pl.name.split(' ').pop(),first:pl.first||''}].concat(aces).sort((a,b)=>(a.surname+a.first).localeCompare(b.surname+b.first));let at=0;
    function draw(){const pg=B.pg;B.clear();pg.blit(set[4],320,34);const c=(s,cx,y)=>B.text(F,s,cx-Math.floor(F.width(s)/2),y);
      if(at===0){pg.blit(set[1],64,34);pg.blit(set[10],...BOOK.right);B.text(F,sqLong(sq),118,67);const ip=insig(sq);if(ip)pg.blit(ip,143,123,{solid:true});
        people.forEach((a,i)=>{B.text(F,a.surname+', '+a.first,355,92+14*i);B.hot('pilot-'+i,352,91+14*i,214,14,a.first+' '+a.surname,()=>go(i+1));});}
      else{const a=people[at-1];pg.blit(mirror(set[4]),64,34);pg.blit(set[2],...BOOK.left);pg.blit(set[3],...BOOK.right);
        const b=K.baseOf(w,sq,pl.day),where=b?b.name+' / '+(['Marne','Flanders','Verdun','Alsace','Island'][b.map]||''):'';
        const fill=(enl,nation,rank,kills,med)=>{c(mdy(C,enl),239,65);c(nation[0].toUpperCase()+nation.slice(1),239,99);c(rank,239,135);c(a.surname+', '+a.first,190,171);c(String(kills.length),133,204);c(sqLong(sq),247,204);c(where,190,240);
          kills.slice(0,22).forEach((k,i)=>{B.text(F,mdy(C,k.day),340,77+14*i);B.text(F,env.pname(k.plane),415,77+14*i);});
          let y=279;for(const m of med.slice().sort((x,y2)=>y2.day-x.day)){B.text(F,mdy(C,m.day),75,y);for(const l of P_.page(1,1).wrap(F,K.medalName(w,m.medal),155)){B.text(F,l,150,y);y+=14;}if(y>380)break;}};
        if(a.you)fill(pl.enlisted!=null?pl.enlisted:pl.day,pl.nation,K.ranks(w,pl.nation)[pl.rank]||'',pl.victories,pl.medals);
        else{const p=pic('ace'+pad(a.no-1)+'.bmp');if(p)pg.blit(p,78,52,{solid:true});const rk=a.ranks.filter(r=>r.day<=pl.day).sort((x,y)=>x.day-y.day).pop();
          fill(Math.min(...a.ranks.map(r=>r.day),...a.postings.map(r=>r.day)),a.nation,rk?K.ranks(w,a.nation)[rk.rank]||'':'',a.kills.filter(k=>k.day<=pl.day),a.medals.filter(m=>m.day<=pl.day));}}
      B.hot('tab-I',BOOK.tabL,BOOK.tabY.I,20,22,'The index',()=>go(0));pg.blit(set[5],BOOK.tabL,BOOK.tabY.I);B.text(font('tab.pft'),'I',BOOK.tabL+6,BOOK.tabY.I+4,B.white);
      B.plate('prev','book.pba',...BOOK.prev,[0,1,16],'The page before (Left)',()=>go(at-1),at>0);
      B.plate('nextp','book.pba',...BOOK.next,[2,3,17],'The next page (Right)',()=>go(at+1),at<people.length);
      B.plate('cancel','book.pba',...BOOK.done,[6,7],'Close the book (Escape)',()=>env.done('squad'));R.dataset.page='sqpilots-'+at;B.show();}
    const go=i=>{if(i<0||i>people.length)return;at=i;draw();};B.keys({ArrowLeft:()=>go(at-1),ArrowRight:()=>go(at+1),Escape:()=>env.done('squad')});draw();return {go};}
  async function squadInfo(R,o={}){const w=await env.W(),pl=env.pilot();if(!R.isConnected)return;if(!w||!pl){env.done('squad',{none:true});return;}
    const set=pba('sqinfo.pba'),F=font('cour8.pft'),B=o.book||squadRoom(R),sq=o.sq||w.sq.get(pl.squadron),bk=strings('bookstr.dat'),words=strings('planrstr.dat'),planes=sq?C.planesOn(sq,pl.day):[],
      aces=o.sq?(w.pilots||[]).filter(a=>postedOn(a,pl.day)===sq.id):env.mates?await env.mates():[],close=o.close||(()=>env.done('squad'));
    let at=0;const base=sq&&K.baseOf(w,sq,pl.day),SP=SPECS();
    function draw(){const pg=B.pg;B.clear();pg.blit(set[4],320,34);const c=(s,cx,y)=>B.text(F,s,cx-Math.floor(F.width(s)/2),y);
      if(at===0){pg.blit(set[1],64,34);pg.blit(set[14],...BOOK.right);B.text(F,sqLong(sq),118,67);const ip=insig(sq);if(ip)pg.blit(ip,143,123,{solid:true});
        const f=(n,v)=>(bk.get(n)||'%s').replace('%s',v);B.text(F,f(1001,base?base.name:bk.get(106)),90,247);B.text(F,f(1002,base?['Marne','Flanders','Verdun','Alsace','Island'][base.map]:bk.get(107)),90,261);
        B.text(F,f(1003,sq?(bk.get(2000+sq.qualityNo)||sq.quality):''),90,275);B.text(F,(bk.get(1004)||'Aces:')+'  '+(aces.length?aces.map(a=>a.surname).join(', '):bk.get(108)||'None'),90,289);
        planes.forEach((k,i)=>{const n=env.pname(k);B.text(F,n,398,206+14*i);B.hot('plane-'+k,395,205+14*i,170,14,n+': its page',()=>go(i+1));});}
      else{const k=planes[at-1],s=SP.get(k),n=env.pname(k);pg.blit(mirror(set[4]),64,34);pg.blit(set[7],...BOOK.left);
        const fm=(id,v)=>(bk.get(id)||'%d').replace(/%[\d.]*[du]/,Math.round(v)).replace(/%[\d.]*f/,(+v).toFixed(id===3002?1:2));
        B.text(F,n,145,60);if(s){c(fm(3000,s.hp),132,80);c(fm(3001,s.mph),245,80);c(fm(3002,s.hours),132,100);c(fm(3003,s.stall),245,100);c(fm(3004,s.weight),132,120);c(fm(3005,s.span),245,120);
          c(fm(3006,s.length),132,140);c(s.fore&&s.aft?(bk.get(3019)||'').replace('%d',s.fore).replace('%d',s.aft):s.aft?(bk.get(3021)||'').replace('%d',s.aft):(bk.get(3020)||'').replace('%d',s.fore),245,140);
          c(s.rounds,132,160);c(String(s.bombs),245,160);c(words.get(300+s.country)||'',132,180);c(String(s.crew),245,180);c((words.get(1000+s.date[0]-1)||'')+' '+s.date[1]+', '+s.date[2],245,194);}
        const t=txt('acdesc'+hx(k)+'.txt').trim();P_.page(1,1).wrap(F,t,228).slice(0,12).forEach((l,i)=>B.text(F,l,76,217+14*i));
        /* (game) the plane in the squadron's own paint (pl PP SS.bmp), else in its country's (pl ff/fe/fd/fc PP.bmp) */
        const pp=pic('pl'+hx(k)+hx(sq.id)+'.bmp')||pic('pl'+['ff','fe','fd','fc'][s?s.country:0]+hx(k)+'.bmp');if(pp)pg.blit(pp,320,45,{solid:true});else pg.blit(set[8],...BOOK.right);c(n,450,50);}
      B.hot('tab-I',BOOK.tabL,BOOK.tabY.I,20,22,'The index',()=>go(0));pg.blit(set[5],BOOK.tabL,BOOK.tabY.I);B.text(font('tab.pft'),'I',BOOK.tabL+6,BOOK.tabY.I+4,B.white);
      B.plate('prev','book.pba',...BOOK.prev,[0,1,16],'The page before (Left)',()=>go(at-1),at>0);
      B.plate('nextp','book.pba',...BOOK.next,[2,3,17],'The next page (Right)',()=>go(at+1),at<planes.length);
      B.plate('cancel','book.pba',...BOOK.done,[6,7],'Close the book (Escape)',close);R.dataset.page=(o.sq?'intel-sq':'sqinfo-')+at;B.show();}
    const go=i=>{if(i<0||i>planes.length)return;at=i;draw();};B.keys({ArrowLeft:()=>go(at-1),ArrowRight:()=>go(at+1),Escape:close});draw();return {go};}
  /* ---------------- the Intelligence room's books (they lie open over the room: rmintel.bmp, its heading and plates) ---------------- */
  const postedOn=(a,d)=>{let q=null;for(const x of a.postings)if(x.day<=d&&(!q||x.day>=q.day))q=x;return q&&q.squadron;};
  function intelRoom(R){const B=book(R,{bg:'rmintel.bmp',pal:'rmintel.pal'}),S=pba('rmintel.pba');const base=B.clear;
    B.clear=()=>{base();if(S[0])B.pg.blit(S[0],166,0);for(let i=0;i<5;i++)if(S[1+2*i])B.pg.blit(S[1+2*i],0,78+44*i);};B.clear();return B;}
  /* the pilot's front: the map his squadron's aerodrome is on; a squadron is local when it has one there that day */
  const front=(w,pl)=>{const q=w.sq.get(pl.squadron),b=q&&K.baseOf(w,q,pl.day);return b?b.map:null;};
  const localSq=(w,pl,q)=>{const b=q&&K.baseOf(w,q,pl.day);return !!b&&(front(w,pl)==null||b.map===front(w,pl));};
  const NATWORD={german:'German',french:'French',british:'British',american:'American'};
  /* (game) Ace Dossiers: the Pilot Profiles (dosintel.pba): the index of nations, each nation's aces at the front, each ace's
     page and victories. Which aces are listed (those posted to a squadron on his front that day) is ours */
  async function intelAces(R){const w=await env.W(),pl=env.pilot();if(!R.isConnected)return;if(!w||!pl){env.done('intel',{none:true});return;}
    const set=pba('dosintel.pba'),F=font('cour8.pft'),F2=font('cour16.pft'),B=intelRoom(R);
    const here=(w.pilots||[]).filter(a=>localSq(w,pl,w.sq.get(postedOn(a,pl.day)))),nats=NAT.filter(n=>here.some(a=>a.nation===n));
    const spreads=[{k:'index'}];for(const n of nats){const L=here.filter(a=>a.nation===n).sort((a,b)=>(a.surname+a.first).localeCompare(b.surname+b.first));spreads.push({k:'nation',n,L});for(const a of L)spreads.push({k:'ace',a});}
    let at=0;const close=()=>env.done('intel');
    function draw(){const pg=B.pg,s=spreads[at];B.clear();const c=(t,cx,y)=>B.text(F,t,cx-Math.floor(F.width(t)/2),y);
      pg.blit(mirror(set[4]),64,34);pg.blit(set[4],320,34);
      if(s.k==='index'){pg.blit(set[1],...BOOK.left);pg.blit(set[10],...BOOK.right);
        nats.forEach((n,i)=>{B.text(F2,NATWORD[n],450-Math.floor(F2.width(NATWORD[n])/2),131+50*i);B.hot('nation-'+n,330,120+50*i,230,40,'The '+NATWORD[n]+' aces at the front',()=>go(spreads.findIndex(x=>x.k==='nation'&&x.n===n)));});}
      else if(s.k==='nation'){pg.blit(set[1],...BOOK.left);pg.blit(set[11],...BOOK.right);c(NATWORD[s.n],445,75);
        s.L.slice(0,22).forEach((a,i)=>{B.text(F,a.surname+', '+a.first,355,92+14*i);B.hot('ace-'+a.no,352,91+14*i,214,14,a.first+' '+a.surname+': his page',()=>go(spreads.findIndex(x=>x.k==='ace'&&x.a===a)));});}
      else{const a=s.a,q=w.sq.get(postedOn(a,pl.day)),b=q&&K.baseOf(w,q,pl.day),kills=a.kills.filter(k=>k.day<=pl.day),rk=a.ranks.filter(r=>r.day<=pl.day).sort((x,y)=>x.day-y.day).pop();
        pg.blit(set[2],...BOOK.left);pg.blit(set[3],...BOOK.right);const p=pic('ace'+pad(a.no-1)+'.bmp');if(p)pg.blit(p,78,52,{solid:true});
        c(mdy(C,Math.min(...a.ranks.map(r=>r.day),...a.postings.map(r=>r.day))),239,65);c(NATWORD[a.nation],239,99);c(rk?K.ranks(w,a.nation)[rk.rank]||'':'',239,135);c(a.surname+', '+a.first,190,171);c(String(kills.length),133,204);c(sqLong(q),247,204);c(b?b.name+' / '+(['Marne','Flanders','Verdun','Alsace','Island'][b.map]||''):'',190,240);
        kills.slice(0,22).forEach((k,i)=>{B.text(F,mdy(C,k.day),340,77+14*i);B.text(F,env.pname(k.plane),415,77+14*i);});
        let y=279;for(const m of a.medals.filter(m=>m.day<=pl.day).sort((x,y2)=>y2.day-x.day)){B.text(F,mdy(C,m.day),75,y);for(const l of P_.page(1,1).wrap(F,K.medalName(w,m.medal),155)){B.text(F,l,150,y);y+=14;}if(y>380)break;}}
      B.plate('prev','book.pba',...BOOK.prev,[0,1,16],'The page before (Left)',()=>go(at-1),at>0);
      B.plate('nextp','book.pba',...BOOK.next,[2,3,17],'The next page (Right)',()=>go(at+1),at<spreads.length-1);
      B.plate('cancel','book.pba',...BOOK.done,[6,7],'Close the book (Escape)',close);R.dataset.page='intel-aces-'+at;B.show();}
    const go=i=>{if(i<0||i>=spreads.length)return;at=i;draw();};B.keys({ArrowLeft:()=>go(at-1),ArrowRight:()=>go(at+1),Escape:close});draw();return {go};}
  /* (game) Local Squads: the index by nation with its badges (dosace.pba's), each nation's squadrons on his front, and each
     squadron's book (ours: that the squadron's own book is what opens) */
  async function intelSquads(R){const w=await env.W(),pl=env.pilot();if(!R.isConnected)return;if(!w||!pl){env.done('intel',{none:true});return;}
    const set=pba('dosace.pba'),F=font('cour8.pft'),F2=font('cour16.pft'),B=intelRoom(R),close=()=>env.done('intel');
    const all=NAT.map(n=>K.squadrons(w,n,pl.day).filter(e=>front(w,pl)==null||e.map===front(w,pl)).map(e=>w.sq.get(e.id))),nats=NAT.filter((n,i)=>all[i].length);let at=null;
    function draw(){const pg=B.pg;B.clear();pg.blit(mirror(set[4]),64,34);pg.blit(set[4],320,34);
      if(!at){const ix=set[10];pg.blit(set[11],...BOOK.right);pg.blit(nats.includes('american')?ix:{w:ix.w,h:246,px:ix.px.subarray(0,ix.w*246)},...BOOK.right);nats.forEach((n,i)=>{B.text(F2,NATWORD[n],450,145+50*i);B.hot('nation-'+n,330,132+50*i,240,46,'The '+NATWORD[n]+' squadrons at the front',()=>{at=n;draw();});});}
      else{pg.blit(set[11],...BOOK.right);B.text(F,NATWORD[at]+' squadrons',355,70);
        all[NAT.indexOf(at)].slice(0,21).forEach((q,i)=>{const n=sqLong(q);B.text(F,n,355,92+14*i);B.hot('sq-'+q.id,352,91+14*i,214,14,n+': its book',()=>{for(const b of [...R.querySelectorAll('.rhot')])b.remove();squadInfo(R,{sq:q,book:intelRoom(R),close:()=>env.done('intel-squads')});});});}
      B.plate('prev','book.pba',...BOOK.prev,[0,1,16],'The index (Left)',()=>{at=null;draw();},!!at);
      B.plate('cancel','book.pba',...BOOK.done,[6,7],'Close the book (Escape)',close);R.dataset.page='intel-squads'+(at?'-'+at:'');B.show();}
    B.keys({ArrowLeft:()=>{at=null;draw();},Escape:close});draw();}
  /* ---------------- the Transfer Request form ---------------- */
  /* (game) transfer.bmp on the blotter, its boxes filled in (the places measured on the original's screen), New Squadron:
     Select, Cancel; the squadrons on a list (tranlist.pba). Send (the plate that appears once one is chosen) and the
     list's place are ours */
  async function transfer(R){const w=await env.W(),pl=env.pilot(),CU=env.career();if(!R.isConnected)return;const close=()=>env.done('squad');if(!w||!pl){close();return;}
    const F=font('cour8.pft'),B=book(R,{}),form=pic('transfer.bmp'),list=pba('tranlist.pba'),REG=['Marne','Flanders','Verdun','Alsace','Island'];
    const sq=w.sq.get(pl.squadron),base=sq&&K.baseOf(w,sq,pl.day),L=K.squadrons(w,pl.nation,pl.day).filter(q=>q.id!==pl.squadron),short=q=>q?q.name.replace(/\s+/g,' ').trim().replace(/ Squadron$/,''):'';
    let chosen=null,open=false,top=0,msg='';const ROWS=12;
    function draw(){const pg=B.pg;B.clear();if(form)pg.blit(form,176,67,{solid:true});const c=(t,cx,y)=>B.text(F,t,cx-Math.floor(F.width(t)/2),y);
      B.text(F,pl.surname||pl.name.split(' ').pop(),258,126);B.text(F,pl.first||'',258,136);
      c(pl.nation[0].toUpperCase()+pl.nation.slice(1),229,156);c(K.ranks(w,pl.nation)[pl.rank]||'',382,156);c(short(sq),229,176);c(mdy(C,pl.day),382,176);c(base?base.name:'',229,196);c(base?REG[base.map]||'':'',382,196);
      c(chosen?short(chosen):'Select',250,246);if(chosen){c(chosen.aerodrome,250,266);c(REG[chosen.map]||'',382,246);}
      if(msg)c(msg,316,320);
      if(!open){B.hot('t-select',182,245,137,13,'New squadron: choose one',()=>{open=true;draw();});
        if(chosen)B.plate('send','book.pba',382,425,[6,7],'Send the request',()=>{if(K.requestTransfer(w,pl,chosen.id)){if(CU.save)CU.save();close();}else{msg='The request cannot be made';chosen=null;draw();}});
        B.plate('cancel','book.pba',chosen?142:262,425,[4,5],'Put the form away (Escape)',close);}
      else{if(list[0])pg.blit(list[0],208,90,{solid:true});
        L.slice(top,top+ROWS).forEach((q,i)=>{const y=132+13*i;B.text(F,short(q),240,y,B.white);B.hot('t-sq-'+q.id,232,y-1,182,13,short(q)+', '+q.aerodrome+' ('+(REG[q.map]||'')+')',()=>{chosen=q;open=false;msg='';draw();});});
        if(top>0){pg.blit(list[1],214,128,{solid:true});B.hot('t-up',214,128,20,20,'Further up',()=>{top=Math.max(0,top-ROWS);draw();});}
        if(top+ROWS<L.length){pg.blit(list[3],214,268,{solid:true});B.hot('t-down',214,268,20,20,'Further down',()=>{top+=ROWS;draw();});}
        B.plate('cancel','tranlist.pba',271,335,[7,8],'Close the list (Escape)',()=>{open=false;draw();});}
      R.dataset.page=open?'transfer-list':'transfer';B.show();}
    B.keys({Escape:()=>{if(open){open=false;draw();}else close();}});draw();}
  return {aces,dossier,stats,squadPilots,squadInfo,intelAces,intelSquads,transfer,book,font,pba,pic,pal,strings,txt};}
const api={create,BOOK,DOSS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBBooks=api;
})(typeof window!=='undefined'?window:globalThis);
