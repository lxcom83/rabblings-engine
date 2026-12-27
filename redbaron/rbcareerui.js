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
  const el=(t,x,title)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(title)e.title=title;return e;};
  const btn=(x,title,f,cls)=>{const b=el('button',x,title);b.type='button';if(cls)b.className=cls;b.onclick=f;return b;};
  const add=(t,x,cls,where)=>{const e=el(t,x);if(cls)e.className=cls;(where||box).append(e);return e;};
  const head=t=>{box.innerHTML='';box.hidden=false;box.append(el('h3',t));};
  const table=rows=>{const tb=el('table');for(const [a,b,t] of rows){const tr=el('tr');tr.append(el('td',a),el('td',b,t));tb.append(tr);}return tb;};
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
    bar(btn('New pilot','Make a new pilot: his service, date of enlistment, squadron and rank',newPilot,'go'),btn('Open a file','Add a pilot from a .rabsave file',()=>f.click()),btn('Close','Back to the hangar',()=>{box.hidden=true;}));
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
    box.append(table([['Status',STATUS[p.status]],['Date',C.dateText(p.day)],['Service',p.nation[0].toUpperCase()+p.nation.slice(1)+(p.born!==p.nation?' (American)':''),''],['Rank',rk[p.rank],p.rank<t.length?Math.max(0,Math.round(t[p.rank]-p.points))+' points to '+rk[p.rank+1]:'The highest rank this service promotes to'],['Conduct',String(Math.round(p.conduct||0)),'What HQ makes of him. Kills raise it; an inquiry or a warning lowers it. A high figure brings a better squadron, a low one a poorer, and a transfer you ask for goes by it'],
      ['Squadron',squad(p)+(sq?', '+QUALITY[sq.qualityNo]:''),'Its quality, from SQUADRON.DAT'],['Aerodrome',a?a.name+', '+MAPS[a.map]:'none'],['Missions',String(p.missions)],['Victories',String(p.victories.length)],['Medals',p.medals.length?p.medals.map(m=>K.medalName(W,m.medal)).join(', '):'none']]));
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
      ...(p.status==='active'?[btn('Transfer','Ask HQ for a transfer to another squadron',transfer)]:[]),btn('To file','Save this pilot to a file you keep (.rabsave)',()=>{const r=S().download(slot);if(!r.ok){said=r.error;squadron();}}),btn('Pilots','Back to the list of pilots',open));}
  function record(){const p=P;head('Record: '+title(p));box.append(el('h4','Victories ('+p.victories.length+')'));
    if(!p.victories.length)add('p','None yet.','dim');else box.append(table(p.victories.map((v,i)=>[String(i+1),C.dateText(v.day)+'  '+pname(v.plane)])));
    add('h4','Medals');if(!p.medals.length)add('p','None yet.','dim');else box.append(table(p.medals.map(m=>[C.dateText(m.day),K.medalName(W,m.medal)])));
    box.append(el('h4','Log'));box.append(table(p.log.slice(-20).reverse().map(l=>[C.dateText(l.day),l.text])));bar(btn('Back','Back to the squadron',squadron));}
  function transfer(){const p=P;head('Transfer request');const list=K.squadrons(W,p.nation,p.day).filter(s=>s.id!==p.squadron);
    const sel=el('select');sel.title='The fighter squadrons of your service at the front today. HQ never approves a move to a better squadron; to an equal or a poorer one, the better your conduct the likelier';for(const s of list){const op=el('option',s.name+', '+QUALITY[s.quality]+', '+s.aerodrome+' ('+MAPS[s.map]+')');op.value=s.id;op.title=s.planes.map(pname).join(', ');sel.append(op);}
    const r=el('div');r.className='row';r.append(el('b','To'),sel);box.append(r);add('p','HQ decides after your next mission.','dim');
    bar(btn('Ask','Send the request to HQ',()=>{K.requestTransfer(W,p,+sel.value);said=save();squadron();},'go'),btn('Back','Back to the squadron',squadron));}
  /* ---------- after a mission ---------- */
  function debrief(M){if(!P||!M||!M.result||M.careerDone)return;M.careerDone=true;const p=P,o2=M.outcome||M.result.outcome||{grade:M.result.grade,kills:[]};
    if(o.settings&&!o2.realism)o2.realism=o.settings();const ev=K.debrief(W,p,o2);const err=save();head('Debrief: '+(KIND[M.kind]||[M.label])[0]+', '+(M.date||''));
    /* the verdict is the career's own, by the game's rating tables (its words: debrfstr.dat 400 to 403); the flight's other lines follow */
    {const pt=ev.find(e=>e.kind==='points'),own=['Mission failed','Mission ineffective','Mission successful','Excellent'];if(pt&&pt.result!=null){const w=W.words.get(401+pt.result);add('div',w?w[0].toUpperCase()+w.slice(1)+'.':own[pt.result+1]+'.','ev');}
     for(const l of M.result.lines.slice(pt&&pt.result!=null?1:0))add('div',l,'ev');}box.append(table(M.result.numbers.map(([a,b])=>[a,String(b)])));
    add('h4',title(p));for(const e of ev){const d=add('div',e.text+(e.plane!=null&&/plane/.test(e.kind)?' ('+pname(e.plane)+')':''),'ev');if(e.score){const x=e.score,r=v=>Math.round(v);d.title='Kills and damage '+r(x.air+x.kills)+', ground targets '+r(x.ground)+', the result '+r(x.result)+', times '+Math.round(x.modifier*100)+'% for the settings flown with';}}
    for(const e of ev){const L=K.letter(W,p,e);if(L)add('div',L,'letter');}
    if(err)add('p',err,'note');
    bar(btn('Continue',p.status==='active'?'Back to the squadron':'Back to the pilots',()=>{if(o.flying())o.back();if(p.status==='active')squadron();else open();},'go'));}
  /* the rooms (rbrooms.js) show these screens inside their own pictures: mount(el) puts the box there, mount(null) back */
  function mount(at){if(at){at.append(box);box.classList.add('inroom');}else{if(box.parentNode!==document.body)document.body.append(box);box.classList.remove('inroom');box.hidden=true;}}
  function flyNext(){const p=P;if(p&&p.status==='active'&&p.next){box.hidden=true;o.fly(p.next,p);return true;}return false;}
  return {open,debrief,mount,flyNext,squadron:()=>P?squadron():open(),record:()=>P?record():open(),transfer:()=>P?transfer():open(),newPilot:async()=>{await world();if(W)newPilot();else open();},world,get pilot(){return P;},get box(){return box;}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBCareerUI=api;
})(typeof window!=='undefined'?window:globalThis);
