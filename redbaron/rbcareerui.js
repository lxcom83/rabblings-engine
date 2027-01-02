/* Rabblings Engine: Red Baron 3D, the career's screens. Our own code; the rules are redbaron/rbcareer.js.

     RabRBCareerUI.create({bar, world() -> Promise of the career world, store() -> RabSaves, names() -> plane names,
                           fly(next) (starts the next mission), back() (to the hangar), flying() -> a mission is up}) -> {
       open()             the pilots' list (Career on the hangar's bar opens it)
       debrief(mission)   after a career mission: the mission's debrief and what it did to the pilot; saved at once
       get pilot          the pilot being flown, or null
       mount(el), flyNext(), squadron(), record(), transfer(), newPilot(), world()   for the campaign's rooms (rbrooms.js)
     }
   Every action is a button with a short label and its explanation as a hover title. Pilots are kept with RabSaves, one
   place each (pilot-1, pilot-2 ...), in this browser and in a .rabsave file the player keeps. */
(function(root){
'use strict';
const K=root.RabRBCareer,C=root.RabRBCampaign;
const MAPS=['the Marne','Flanders','Verdun','Alsace'];
const KIND={patrol:['Patrol','Offensive patrol along the front'],intercept:['Intercept','Bring down enemy two-seaters over our lines'],escort:['Escort','Take our two-seaters over the lines and back'],balloon:['Balloons','Burn the enemy\'s observation balloon'],ground:['Ground attack','Bomb and strafe a target behind his lines']};
const TARGET={3:'rail yard',4:'bridge',5:'factory',0:'aerodrome',2:'supply dump'};
const STATUS={active:'On active service',killed:'Killed in action',maimed:'Disabled, sent home',pow:'Prisoner of war',prison:'Imprisoned',executed:'Executed',retired:'Home after the Armistice'};
const QUALITY=['Novice','Junior','Veteran','Ace','Elite'];
function create(o){if(typeof document==='undefined')return null;
  const st=document.createElement('style');st.textContent='#rbcareer{position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:7;background:#0b0d10f0;border:1px solid #d8b25a;border-radius:8px;padding:12px 16px;width:min(620px,94vw);max-height:calc(100vh - 72px);overflow:auto;color:#ddd;font:14px/1.45 system-ui,sans-serif}'+
    '#rbcareer[hidden]{display:none}#rbcareer h3{margin:0 0 8px;color:#d8b25a;font-size:17px}#rbcareer h4{margin:10px 0 4px;color:#d8b25a;font-size:14px}#rbcareer button{background:#151a20;color:#ddd;border:1px solid #5b6470;border-radius:6px;padding:7px 14px;font:inherit;margin:6px 6px 0 0;min-height:36px;cursor:pointer}'+
    '#rbcareer button.go{background:#d8b25a;color:#201a0c;font-weight:700}#rbcareer button.on{background:#d8b25a;color:#201a0c}#rbcareer button:disabled{opacity:.45;cursor:default}#rbcareer select,#rbcareer input{background:#151a20;color:#ddd;border:1px solid #5b6470;border-radius:6px;padding:6px 8px;font:inherit;min-height:34px;max-width:100%}'+
    '#rbcareer table{border-collapse:collapse;margin:4px 0}#rbcareer td{padding:2px 12px 2px 0;vertical-align:top}#rbcareer td:first-child{color:#9aa}#rbcareer .row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid #2a3038}'+
    '#rbcareer .row b{flex:1 1 150px}#rbcareer .row span.dim{flex:2 1 150px}#rbcareer .row button{margin:0}#rbcareer .note{color:#e9c;margin:4px 0}#rbcareer .letter{white-space:pre-wrap;background:#e8dcc0;color:#2a2010;font:13px/1.4 Georgia,serif;padding:10px 12px;border-radius:4px;margin:6px 0}#rbcareer .ev{margin:2px 0}#rbcareer .dim{color:#9aa}';
  document.head.append(st);
  const box=document.createElement('div');box.id='rbcareer';box.hidden=true;document.body.append(box);
  /* the Rabblings side of the look (redbaron/rblook.js): Rooms puts the squadron office behind these screens, a picture of
     how he came down behind the debrief and letter paper under the letters; Medals shows our own medals and rank badges.
     Classic keeps the plain screens. The pictures are ours (redbaron/art/README.md). */
  const LOOK=()=>root.RabRBLook,on=k=>{const L=LOOK();return !!(L&&L.on&&L.on(k));},ART=(LOOK()&&LOOK().ART)||'art/';
  const st2=document.createElement('style');st2.textContent='#rbroom{position:fixed;inset:0;z-index:6;background:#000 center/cover no-repeat}#rbroom[hidden]{display:none}'+
    '#rbcareer.rooms{background:#0b0d10d8;box-shadow:0 8px 30px #000c}#rbcareer.rooms .letter{background:#e8dcc0 center/cover;padding:16px 18px;box-shadow:0 3px 10px #0008;border-radius:2px}'+
    '#rbcareer img.medal{height:40px;vertical-align:middle;margin-right:6px}#rbcareer img.rank{height:26px;vertical-align:middle;margin-right:6px;border-radius:3px}#rbcareer .medals{display:flex;flex-wrap:wrap;gap:4px 10px}#rbcareer .medals span{display:inline-flex;align-items:center}';
  document.head.append(st2);
  const room=document.createElement('div');room.id='rbroom';room.hidden=true;document.body.insertBefore(room,box);let roomPic='office';
  const setRoom=n=>{roomPic=n;show();};
  const show=()=>{const r=on('rooms');box.classList.toggle('rooms',r);room.hidden=box.hidden||!r;if(!room.hidden){const u='url("'+ART+roomPic+'.jpg")';if(room.style.backgroundImage!==u)room.style.backgroundImage=u;}};
  new MutationObserver(show).observe(box,{attributes:true,attributeFilter:['hidden']});
  /* our medal for the game's medal n (career.yaml's picture), our rank badge for rank r (the services' ranks in order) */
  const medalPic=n=>{const m=W&&W.rules&&(W.rules.medals||[]).find(x=>x.id===n);return m&&m.picture?ART+'medals-'+String(m.picture).padStart(2,'0')+'.png':null;};
  const img=(src,cls,title)=>{const i=document.createElement('img');i.src=src;i.className=cls;i.alt='';if(title)i.title=title;return i;};
  const medalEl=n=>{const s=el('span');const u=on('medals')&&medalPic(n);if(u)s.append(img(u,'medal',K.medalName(W,n)));s.append(document.createTextNode(K.medalName(W,n)));return s;};
  const rankEl=(p,r)=>{const s=el('span');const nm=K.ranks(W,p.nation)[r];if(on('medals')&&r>=0&&r<5)s.append(img(ART+'rank-'+String(r+1).padStart(2,'0')+'.png','rank',nm));s.append(document.createTextNode(nm));return s;};
  const PAPER={medal:'02',promotion:'02',reprimand:'01',warning:'01',cleared:'01',demoted:'01',prison:'01',executed:'01',armistice:'04'};
  const AFTER={wounded:'after-resting',maimed:'after-resting',escaped:'after-helped-home'};
  const el=(t,x,title)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(title)e.title=title;return e;};
  const btn=(x,title,f,cls)=>{const b=el('button',x,title);b.type='button';if(cls)b.className=cls;b.onclick=f;return b;};
  const add=(t,x,cls,where)=>{const e=el(t,x);if(cls)e.className=cls;(where||box).append(e);return e;};
  const head=(t,pic)=>{box.innerHTML='';roomPic=pic||'office';box.hidden=false;show();box.append(el('h3',t));};
  const table=rows=>{const tb=el('table');for(const [a,b,t] of rows){const tr=el('tr');const td=b instanceof Node?el('td',null,t):el('td',b,t);if(b instanceof Node)td.append(b);tr.append(el('td',a),td);tb.append(tr);}return tb;};
  const bar=(...b)=>{const d=el('div');d.append(...b);box.append(d);return d;};
  let W=null,P=null,slot=null,said='',broke='';
  const world=async()=>{if(W)return W;try{W=await o.world();broke='';}catch(e){W=null;broke=e&&e.message||'The career could not be opened.';}return W;};
  const names=()=>o.names()||[];
  const pname=id=>names()[id]||('Plane '+id);
  const S=()=>o.store();
  const title=p=>K.abbr(W,p.nation,p.rank)+'. '+p.name;
  const squad=p=>{const sq=W.sq.get(p.squadron);return sq?K.sqName(sq):'none';};
  function save(){const s=S();if(!s||!P)return 'This browser cannot keep the pilot.';const r=s.save(slot,P,P.name+', '+squad(P));return r.ok?'':r.error;}
  /* ---------- the pilots ---------- */
  async function open(){await world();P=null;const s=S();head('Career');
    if(broke){add('p',broke,'note');bar(btn('Close','Back to the hangar',()=>{box.hidden=true;}));return;}
    if(!W||!W.squadrons.length){box.append(el('p','The career needs squadron.dat and Pilots.dat from the game\'s Data folder, and rbshell.vol. Choose the whole folder.','')); bar(btn('Close','Back to the hangar',()=>{box.hidden=true;}));return;}
    if(said){add('p',said,'note');said='';}
    const list=s?s.list().filter(r=>/^pilot-/.test(r.slot)):[];
    if(!list.length)add('p','No pilots yet. Make one with New pilot.','dim');
    for(const r of list){const row=el('div');row.className='row';const L=s.load(r.slot);const p=L.ok?L.data:null;
      row.append(el('b',p?title(p):r.label||r.slot,p?STATUS[p.status]:L.error));
      if(p)add('span',(p.status!=='active'?STATUS[p.status]+'. ':'')+squad(p)+', '+C.dateText(p.day)+', '+p.victories.length+' victories','dim',row);
      row.append(btn(p&&p.status!=='active'?'View':'Fly on',p&&p.status!=='active'?'See this pilot\'s record':'Carry on with this pilot\'s career',()=>{if(p)pick(r.slot,p);},p&&p.status==='active'&&'go'),btn('To file','Save this pilot to a file you keep (.rabsave)',()=>{const x=s.download(r.slot);if(!x.ok){said=x.error;open();}}),
        btn('Delete','Delete this pilot',()=>ask('Delete '+(p?p.name:r.slot)+' for good?','Delete',()=>{s.remove(r.slot);open();})));
      if(!p)row.querySelector('button').disabled=true;box.append(row);}
    const f=el('input');f.type='file';f.accept='.rabsave,.json';f.hidden=true;f.onchange=async()=>{if(!f.files[0]||!s)return;const r=await s.importFile(f.files[0],freeSlot());said=r.ok?'Pilot added.':r.error;open();};box.append(f);
    /* (game) the original's own pilot files (campaign\campgnNN.dat): brought in, and written back later for the original */
    const g=el('input');g.type='file';g.accept='.dat';g.hidden=true;g.onchange=async()=>{const G=root.RabRBCampgn;if(!g.files[0]||!s||!G)return;const fr=G.read(new Uint8Array(await g.files[0].arrayBuffer())),p=fr&&G.toCareer(W,fr,K);
      if(!p){said='That is not one of the original game\'s pilot files (campaign, campgnNN.dat).';open();return;}p.original.name=g.files[0].name;slot=freeSlot();P=p;said=save()||'Pilot brought in from the original game.';open();};box.append(g);
    bar(btn('New pilot','Make a new pilot: his service, date of enlistment, squadron and rank',newPilot,'go'),btn('Open a file','Add a pilot from a .rabsave file',()=>f.click()),btn('Original','Bring in a pilot of the original game (its campaign folder, campgnNN.dat)',()=>g.click()),btn('Close','Back to the hangar',()=>{box.hidden=true;}));
    if(s&&s.temporary)add('p','This browser keeps nothing: put your pilot in a file before you leave.','note');}
  function freeSlot(){const s=S(),have=new Set(s?s.list().map(r=>r.slot):[]);let i=1;while(have.has('pilot-'+i))i++;return 'pilot-'+i;}
  function ask(q,yes,go){const n=el('p',q+' ');n.className='note';n.append(btn(yes,yes,go),btn('No','Leave it',()=>n.remove()));box.append(n);n.scrollIntoView({block:'nearest'});}
  function pick(s,p){slot=s;P=K.migrate(W,p);if(P.status==='active'&&!P.next)P.next=K.next(W,P);squadron();}
  /* ---------- a new pilot: the game's dossier, in a few choices ---------- */
  function newPilot(){head('New pilot');const f=el('input'),l=el('input');f.placeholder='First name';l.placeholder='Surname';f.maxLength=21;l.maxLength=26;f.title='First name';l.title='Surname';
    const nm=el('div');nm.className='row';nm.append(f,l);box.append(nm);
    let nation='german';const seg=el('div');seg.className='row';seg.append(el('b','Service'));
    const svc=K.NATIONS.map(n=>{const b=btn(n[0].toUpperCase()+n.slice(1),'Fly for the '+n+' air service',()=>{nation=n;svc.forEach(x=>x.classList.toggle('on',x===b));if(K.dossier(W,n,+date.value).lafayette){const own=K.enlistDates(W).find(d=>!K.dossier(W,n,d).lafayette);if(own)date.value=String(own);}fill();});return b;});svc[0].classList.add('on');seg.append(...svc);box.append(seg);
    const dr=el('div');dr.className='row';dr.append(el('b','Enlisted'));const date=el('select'),dates=K.enlistDates(W);date.title='Date of enlistment: the first of a month, '+C.dateText(dates[0])+' to '+C.dateText(dates[dates.length-1]);for(const d of dates){const op=el('option',C.dateText(d));op.value=d;date.append(op);}date.value=String(C.day(...W.rules.enlist.start));if(!date.value)date.value=String(dates[0]);dr.append(date);box.append(dr);
    const sr=el('div');sr.className='row';sr.append(el('b','Squadron'));const sq=el('select');sr.append(sq);box.append(sr);
    const rr=el('div');rr.className='row';rr.append(el('b','Rank'));const rk=el('select');rk.title='Start at any rank of the service. At the lowest you fly the older machines; at the highest you lead the squadron';rr.append(rk);box.append(rr);
    const info=el('p','');info.className='dim';box.append(info);let laf='';
    function fill(){const d=+date.value,ds=K.dossier(W,nation,d),list=ds.squadrons;sq.innerHTML='';
      for(const s of list){const op=el('option',s.name+' ('+s.aerodrome+')');op.value=s.id;op.title=QUALITY[s.quality]+', '+MAPS[s.map]+', '+s.planes.map(pname).join(', ');sq.append(op);}
      sq.title='The fighter squadrons of the service at the front that day';sq.disabled=ds.lafayette;
      rk.innerHTML='';ds.ranks.slice(0,K.thresholds(W)[nation].length+1).forEach((r,i)=>{const op=el('option',r);op.value=i;rk.append(op);});
      laf=ds.lafayette?'Americans enlisting before '+C.dateText(ds.until)+' fly with the French, in the Lafayette Escadrille. ':'';show();}
    function show(){const s=K.dossier(W,nation,+date.value).squadrons.find(x=>x.id===+sq.value);info.textContent=laf+(s?QUALITY[s.quality]+' squadron at '+s.aerodrome+' ('+MAPS[s.map]+'), flying the '+s.planes.map(pname).join(' and ')+'.':'');}
    date.onchange=fill;sq.onchange=show;fill();
    bar(btn('Enlist','Make this pilot and go to his squadron',()=>{if(!sq.value){info.textContent='No squadron of this service is at the front on that date.';return;}
      const p=K.create(W,{first:f.value,surname:l.value||'Smith',nation,day:+date.value,squadron:+sq.value,rank:+rk.value,seed:Date.now()%100000});p.next=K.next(W,p);slot=freeSlot();P=p;const e=save();if(e)said=e;squadron();},'go'),btn('Back','Back to the pilots',open));
    f.focus();}
  /* ---------- the squadron: the pilot's record and the next mission ---------- */
  function squadron(){const p=P;head(title(p));if(said){add('p',said,'note');said='';}
    const sq=W.sq.get(p.squadron),a=sq&&K.baseOf(W,sq,p.day),TH=K.thresholds(W),t=TH[p.nation]||TH.british,rk=K.ranks(W,p.nation);
    box.append(table([['Status',STATUS[p.status]],['Date',C.dateText(p.day)],['Service',p.nation[0].toUpperCase()+p.nation.slice(1)+(p.born!==p.nation?' (American)':''),''],['Rank',rankEl(p,p.rank),p.rank<t.length?Math.max(0,Math.round(t[p.rank]-p.points))+' points to '+rk[p.rank+1]:'The highest rank this service promotes to'],['Conduct',String(Math.round(p.conduct||0)),'What HQ makes of him. Kills raise it; an inquiry or a warning lowers it. A high figure brings a better squadron, a low one a poorer, and a transfer you ask for goes by it'],
      ['Squadron',squad(p)+(sq?', '+QUALITY[sq.qualityNo]:''),'Its quality, from SQUADRON.DAT'],['Aerodrome',a?a.name+', '+MAPS[a.map]:'none'],['Missions',String(p.missions)],['Victories',String(p.victories.length)],['Medals',p.medals.length?medalRow(p):'none']]));
    const aces=W.pilots.filter(x=>{let q=null;for(const s of x.postings)if(s.day<=p.day&&(!q||s.day>=q.day))q=s;return q&&q.squadron===p.squadron;});if(aces.length)add('p','Aces here: '+aces.map(x=>x.name).join(', '),'dim');
    if(p.offer){const to=W.sq.get(p.offer.to),n=el('p',(p.offer.why==='record'?'HQ offers you a transfer to ':'Your transfer to ')+K.sqName(to)+(p.offer.why==='record'?' for your record. ':' has been approved. ')+'Accept or decline?');n.className='note';
      n.append(btn('Accept','Go to '+K.sqName(to),()=>{K.accept(W,p);said=save()||'Transferred to '+K.sqName(to)+'.';squadron();},'go'),btn('Decline','Stay with '+squad(p),()=>{K.decline(p);save();squadron();}));box.append(n);}
    if(p.pending)add('p','Transfer asked for: '+K.sqName(W.sq.get(p.pending.to))+'. HQ decides after your next mission.','dim');
    if(W.mods&&W.mods.length)add('p','Rules changed by: '+W.mods.join(', '),'dim');
    const nx=p.status==='active'?p.next:null;
    if(nx){box.append(el('h4','Next mission'));const k=KIND[nx.kind]||[nx.kind,''];
      box.append(table([['Mission',k[0]+(nx.kind==='ground'?': '+TARGET[nx.target]:''),k[1]],['Date',C.dateText(nx.day)],['Plane',pname(nx.plane)],['From',nx.aerodromeName+', '+MAPS[nx.map]],...(nx.offensive?[['Offensive',(nx.offensive.ours?'Ours':'The enemy\'s')+', on this front']]:[])]));}
    else if(p.status==='active')add('p','No mission can be flown from here today.','note');
    bar(...(nx?[btn('Fly','Fly the next mission (the brief comes first)',()=>{box.hidden=true;o.fly(nx,p);},'go')]:[]),btn('Record','Victories, medals and the pilot\'s log',record),
      ...(p.status==='active'?[btn('Transfer','Ask HQ for a transfer to another squadron',transfer)]:[]),btn('To file','Save this pilot to a file you keep (.rabsave)',()=>{const r=S().download(slot);if(!r.ok){said=r.error;squadron();}}),...(p.original&&root.RabRBCampgn?[btn('For original','Write this pilot back as the original game\'s own file, for its campaign folder',()=>{const b=root.RabRBCampgn.write(p);if(!b){said='This pilot cannot be written for the original.';squadron();return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b]));a.download=p.original.name||'campgn00.dat';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);})]:[]),btn('Pilots','Back to the list of pilots',open));}
  function medalRow(p){const d=el('div');d.className='medals';const seen=new Set();for(const m of p.medals){if(seen.has(m.medal))continue;seen.add(m.medal);const n=p.medals.filter(x=>x.medal===m.medal).length;const s=medalEl(m.medal);if(n>1)s.append(document.createTextNode(' x'+n));d.append(s);}return d;}
  function record(){const p=P;head('Record: '+title(p));box.append(el('h4','Victories ('+p.victories.length+')'));
    if(!p.victories.length)add('p','None yet.','dim');else box.append(table(p.victories.map((v,i)=>[String(i+1),C.dateText(v.day)+'  '+pname(v.plane)])));
    add('h4','Medals');if(!p.medals.length)add('p','None yet.','dim');else box.append(table(p.medals.map(m=>[C.dateText(m.day),medalEl(m.medal)])));
    box.append(el('h4','Log'));box.append(table(p.log.slice(-20).reverse().map(l=>[C.dateText(l.day),l.text])));bar(btn('Back','Back to the squadron',squadron));}
  function transfer(){const p=P;head('Transfer request');const list=K.squadrons(W,p.nation,p.day).filter(s=>s.id!==p.squadron);
    const sel=el('select');sel.title='The fighter squadrons of your service at the front today. HQ never approves a move to a better squadron; to an equal or a poorer one, the better your conduct the likelier';for(const s of list){const op=el('option',s.name+', '+QUALITY[s.quality]+', '+s.aerodrome+' ('+MAPS[s.map]+')');op.value=s.id;op.title=s.planes.map(pname).join(', ');sel.append(op);}
    const r=el('div');r.className='row';r.append(el('b','To'),sel);box.append(r);add('p','HQ decides after your next mission.','dim');
    bar(btn('Ask','Send the request to HQ',()=>{K.requestTransfer(W,p,+sel.value);said=save();squadron();},'go'),btn('Back','Back to the squadron',squadron));}
  /* ---------- what became of him, as the game shows it after the board (0x4f5710, 0x4f5ab0): its picture, its film and
     its words (debrfstr.dat) ---------- */
  function fateScreens(ev,p){const has=k=>ev.some(e=>e.kind===k),Wd=k=>W.words.get(k)||'',ally=p.side!=='german',who=K.ranks(W,p.nation)[p.rank]+' '+p.name,out=[];
    const back=ev.find(e=>e.kind==='back'),date=back?(()=>{const t=C2().dateOf(p.day);return (W.strings.get(1000+t.m-1)||'')+' '+t.d+', '+t.y;})():'',hurt=has('wounded')||has('maimed'),cap=has('pow')||has('escaped'),down=ev.find(e=>e.kind==='down'),crashed=cap||down&&!/away/.test(down.text)||has('killed');
    const rejoin=back?[Wd(59)+' '+date]:[];
    if(crashed){const f=cap?(ally?(hurt?'ahospg':'alyjail'):(hurt?'ghospa':'gerjail')):(ally?(hurt?'ahospa':'acrsha'):(hurt?'ghospg':'gcrshg'));
      out.push({bmp:(cap?!ally:ally)?'alycrash.bmp':'gercrash.bmp',flc:f+'.flc',lines:[who+' '+Wd(45)+(cap?' '+Wd(48):hurt?' '+Wd(47):has('killed')?'':'')+'.'].concat(cap||has('killed')||has('maimed')?[]:rejoin)});}
    else if(down&&/away/.test(down.text)){out.push({bmp:ally?'alyland.bmp':'gerland.bmp',flc:(ally?'aly':'ger')+(hurt?'landi':'evade')+'.flc',lines:[who+' '+Wd(44),Wd(66)+'.'].concat(rejoin)});}
    else if(hurt&&!has('killed')){out.push({bmp:ally?'alyhosp.bmp':'gerhosp.bmp',flc:(ally?'aly':'ger')+'hosp.flc',lines:[who+' '+Wd(47).replace(/^and /,'')+'.'].concat(has('maimed')?[]:rejoin)});}
    if(has('pow'))out.push({bmp:'prison.bmp',flc:(ally?'aly':'ger')+'prisn.flc',lines:[who+' '+Wd(52)+'.']});
    if(has('escaped')){const e=ev.find(x=>x.kind==='escaped'),m=Math.max(1,Math.round(((p.day-(e.day||p.day))||30)/30));out.push({bmp:'prison.bmp',flc:'escape.flc',lines:['After '+(m===1?Wd(56):m+' '+Wd(57))+', '+who+' '+Wd(58)+'.'].concat(rejoin)});}
    if(has('maimed'))out.push({bmp:ally?'alydisab.bmp':'gerdisab.bmp',flc:(ally?'aly':'ger')+'hosp.flc',lines:[who+' '+Wd(50)+'.',Wd(51)+'.']});
    if(has('killed'))out.push({bmp:ally?'alydeath.bmp':'gerdeath.bmp',flc:p.nation==='american'?'usdeath.flc':(ally?'aly':'ger')+'death.flc',lines:[who+' '+(Wd(46)||'was killed')+'.']});
    /* then what HQ sends him, as the program's own scenes: his medals, his promotion, or the court's letter */
    return awardScreens(ev,p).concat(out.filter(s=>s.lines.every(Boolean)));}
  /* (game, 0x4f37d0) each medal's films by who wears it: the ceremony, the medal's own and its place, its palette, how it is worded
     (1 achievements in air combat, 2 above and beyond the call of duty, 3 outstanding valor: debrfstr.dat 61, 64, 65) */
  const CEREMONY={british:{b:'brmedbr',f:'usmedfr',a:'usmedus'},french:{b:'frmedfr',f:'frmedfr',a:'usmedus'},american:{b:'usmedus',f:'usmedfr',a:'usmedus'}};
  const MEDAL=[['brmed4','b',257,70,3],['brmed3','b',250,73,2],['brmed2','b',244,65,1],['brmed1','b',250,67,1],['usmed2','a',259,71,3],['usmed1','a',247,71,1],['frmed3','f',211,73,2],['frmed2','f',251,71,1],['frmed1','f',247,73,1],
    ['grmed5','g',196,79,2],['grmed6','g',226,76,3],['grmed4','g',200,82,2],['grmed3','g',197,73,1],['grmed2','g',212,142,1],['grmed1','g',235,86,1]];
  /* each letter's scene: the picture behind, the sheet, the film on Continue */
  const LETTER={promotion:['medal.bmp','prompage.bmp','promo.flc'],reprimand:['disp.bmp','discpage.bmp',null],warning:['disp.bmp','discpage.bmp',null],cleared:['court.bmp','discpage.bmp',null],demoted:['court.bmp','discpage.bmp',null],prison:['court.bmp','discpage.bmp','labor.flc'],executed:['court.bmp','discpage.bmp','shot.flc']};
  function awardScreens(ev,p){const out=[],Wd=k=>W.words.get(k)||'',G=p.side==='german',pre=G?'ger':'aly',say=d=>C2().longDate(d,W.strings);
    const B=root.RabRBBoard,flown=B&&B.LOG.last&&B.LOG.last.day!=null?B.LOG.last.day:p.day;
    for(const e of ev)if(e.kind==='medal'&&MEDAL[e.medal]&&W.words.get(60)){const [m,who,x,y,w]=MEDAL[e.medal],had=p.medals.filter(z=>z.medal===e.medal).length>1;let f=m;
      if(e.medal===8&&had)f='frmed12';if(e.medal===1)f+=p.nation==='french'?'f':p.nation==='american'?'u':'';if((e.medal===6||e.medal===8)&&p.nation!=='french')f+='u';
      out.push({award:true,bmp:pre+'medal.bmp',flc:(who==='g'?'germed':(CEREMONY[p.nation]||CEREMONY.british)[who])+'.flc',flc2:f+'.flc',at2:e.medal===8&&had?[244,73]:[x,y],pal:f.replace(/[fu]$/,'')+'.pal',
        lines:[Wd(62)+' '+say(flown)+', '+K.ranks(W,p.nation)[p.rank]+' '+p.name+' '+Wd(60),Wd(63)+' '+K.medalName(W,e.medal),Wd([0,61,64,65][w])+'.']});}
    for(const e of ev){const L=LETTER[e.kind],t=L&&K.letter(W,p,e);if(!t)continue;const fl=L[2]==='shot.flc'&&/^disexch/.test(e.letter||'')?'hang.flc':L[2];
      out.push({letter:t,bmp:pre+L[0],page:L[1],flc:fl?pre+fl:null,tint:fl?null:pre+'labor.flc'});}
    return out;}
  const C2=()=>root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null);
  /* ---------- after a mission ---------- */
  function debrief(M){if(!P||!M||!M.result||M.careerDone)return;M.careerDone=true;const p=P,o2=M.outcome||M.result.outcome||{grade:M.result.grade,kills:[]};
    if(o.settings&&!o2.realism)o2.realism=o.settings();const ev=K.debrief(W,p,o2);const err=save();
    /* the board's line for him says what the career made of it: Wounded, Maimed, Captured (escaped or not), Killed (debrfstr.dat 700 to 704) */
    {const B=root.RabRBBoard,me=B&&B.LOG.last&&B.LOG.last.crew&&(B.LOG.last.crew.find(c=>c.me)||B.LOG.last.crew[0]),has=(...k)=>ev.some(e=>k.includes(e.kind));if(me)me.status=has('killed')?4:has('pow','escaped')?3:has('maimed')?2:has('wounded')?1:0;
      /* (game) and its score and result are the career's: the points he was given, the verdict by the game's rating tables */
      const pt=ev.find(e=>e.kind==='points');if(B&&B.LOG.last&&pt){B.LOG.last.score=pt.score&&pt.score.shown!=null?pt.score.shown:Math.round(pt.points);const w=pt.result!=null&&W.words.get(401+pt.result);if(w&&!B.LOG.last.plan)B.LOG.last.result=w[0].toUpperCase()+w.slice(1)+'.';}
      if(B&&B.LOG.last)B.LOG.last.fate=fateScreens(ev,p);}
    /* the picture behind it: how he came down, if he came down and lived (the hospital first, then helped home, then a rough landing) */
    let pic='office';for(const k of ['wounded','maimed','escaped','down']){const e=ev.find(x=>x.kind===k);if(e){pic=AFTER[k]||(/away/.test(e.text)?'after-helped-home':'after-rough-landing');break;}}
    head('Debrief: '+(KIND[M.kind]||[M.label])[0]+(M.date?', '+M.date:''),pic);
    /* the verdict is the career's own, by the game's rating tables (its words: debrfstr.dat 400 to 403); the flight's other lines follow */
    {const pt=ev.find(e=>e.kind==='points'),own=['Mission failed','Mission ineffective','Mission successful','Excellent'];if(pt&&pt.result!=null){const w=W.words.get(401+pt.result);add('div',w?w[0].toUpperCase()+w.slice(1)+'.':own[pt.result+1]+'.','ev');}
     for(const l of M.result.lines.slice(pt&&pt.result!=null?1:0))add('div',l,'ev');}box.append(table(M.result.numbers.map(([a,b])=>[a,String(b)])));
    add('h4',title(p));for(const e of ev){const d=add('div',e.text+(e.plane!=null&&/plane/.test(e.kind)?' ('+pname(e.plane)+')':''),'ev');
      if(on('medals')&&e.kind==='medal'&&medalPic(e.medal))d.prepend(img(medalPic(e.medal),'medal'));if(on('medals')&&(e.kind==='promotion'||e.kind==='demoted')&&e.rank>=0&&e.rank<5)d.prepend(img(ART+'rank-'+String(e.rank+1).padStart(2,'0')+'.png','rank'));if(e.score){const x=e.score,r=v=>Math.round(v);d.title='Kills and damage '+r(x.air+x.kills)+', ground targets '+r(x.ground)+', the result '+r(x.result)+', times '+Math.round(x.modifier*100)+'% for the settings flown with';}}
    for(const e of ev){const L=K.letter(W,p,e);if(L){const d=add('div',L,'letter');if(on('rooms'))d.style.backgroundImage='url("'+ART+'letter-'+(PAPER[e.kind]||'03')+'.jpg")';}}
    if(err)add('p',err,'note');
    bar(btn('Continue',p.status==='active'?'Back to the squadron':'His career is over: his last record, with the other pilots one button away',()=>{if(o.flying())o.back();squadron();},'go'));}   /* kept chosen when his career ends, so his record and medals can still be seen */
  /* the rooms (rbrooms.js) show these screens inside their own pictures: mount(el) puts the box there, mount(null) back */
  function mount(at){if(at){at.append(box);box.classList.add('inroom');}else{if(box.parentNode!==document.body)document.body.append(box);box.classList.remove('inroom');box.hidden=true;}}
  function flyNext(){const p=P;if(p&&p.status==='active'&&p.next){box.hidden=true;o.fly(p.next,p);return true;}return false;}
  return {screens:(ev,p)=>awardScreens(ev,p),save,open,debrief,mount,flyNext,medalPic:n=>{const u=medalPic(n);return u&&!/^(https?:|data:|\/)/.test(u)&&typeof location!=='undefined'?new URL(u,location.href).href:u;},squadron:()=>P?squadron():open(),record:()=>P?record():open(),transfer:()=>P?transfer():open(),newPilot:async()=>{await world();if(W)newPilot();else open();},world,get pilot(){return P;},get box(){return box;},get room(){return room.hidden?null:roomPic;},
    /* for the game's own books (rbbooks.js): the kept pilots, one chosen, a new one enlisted, one deleted */
    pilots(){const s=S();if(!s)return [];return s.list().filter(r=>/^pilot-/.test(r.slot)).map(r=>{const L=s.load(r.slot);return {slot:r.slot,pilot:L.ok?L.data:null};}).filter(r=>r.pilot).sort((a,b)=>a.slot.localeCompare(b.slot,undefined,{numeric:true}));},
    choose(sl){const s=S(),L=s&&s.load(sl);if(!L||!L.ok)return false;slot=sl;P=K.migrate(W,L.data);if(P.status==='active'&&!P.next)P.next=K.next(W,P);save();return true;},
    enlist(spec){if(!W)return null;const p=K.create(W,Object.assign({seed:Date.now()%100000},spec));p.next=K.next(W,p);slot=freeSlot();P=p;const e=save();return e?{error:e}:{slot,pilot:p};},
    remove(sl){const s=S();if(!s)return;s.remove(sl);if(sl===slot){slot=null;P=null;}},get slot(){return slot;}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBCareerUI=api;
})(typeof window!=='undefined'?window:globalThis);
