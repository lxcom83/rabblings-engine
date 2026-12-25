/* Rabblings Engine, shared by the flight games: a mission's panels and buttons on the page. Our own code.

     RabFlyMissionUI.create({flybar, again, back, prefix, buttons}) -> {
       show(mission, pause)      the brief (mission.label, mission.brief: lines) with a Fly button; pause(true) until it is pressed
       debrief(mission)          the debrief (mission.result: {lines, numbers}) with Again, Hangar and Look
       hide()                    everything away
       briefing                  is the brief up
     }
   flybar: where the buttons go while flying: Bomb (B) when the mission has bombs (mission.bombsFull, mission.drop()), End
   (mission.finish()), and any more a game asks for: buttons: [{id, label, title, key (a key's code), show(mission), act(mission)}].
   prefix names the elements (prefix 'rb': #rbbomb, #rbend, #rbbrief, #rbdebrief, class rbpanel), so a page's own styles
   and tests can find them. Every key has its button. */
(function(root){
'use strict';
function create(ui){if(typeof document==='undefined'||!ui||!ui.flybar)return null;const px=ui.prefix||'fly';
  const st=document.createElement('style');st.textContent='.'+px+'panel{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:6;background:#0b0d10e8;border:1px solid #d8b25a;border-radius:8px;padding:12px 16px;max-width:min(560px,92vw);max-height:calc(100vh - 90px);overflow:auto;color:#ddd;font:14px/1.45 system-ui,sans-serif}'+
    '.'+px+'panel h3{margin:0 0 6px;color:#d8b25a;font-size:16px}.'+px+'panel table{border-collapse:collapse;margin:6px 0}.'+px+'panel td{padding:1px 10px 1px 0}.'+px+'panel button{background:#151a20;color:#ddd;border:1px solid #5b6470;border-radius:6px;padding:6px 14px;font:inherit;margin:6px 6px 0 0}.'+px+'panel[hidden]{display:none}';
  document.head.append(st);
  const mk=(id,txt,title)=>{const b=document.createElement('button');b.id=id;b.textContent=txt;b.title=title;b.hidden=true;ui.flybar.append(b);return b;};
  const bomb=mk(px+'bomb','Bomb','Drop a bomb (B)'),end=mk(px+'end','End','End the mission and see how it went');
  const more=(ui.buttons||[]).map(b=>({b,el:mk(px+b.id,b.label,b.title)}));
  const brief=document.createElement('div');brief.className=px+'panel';brief.id=px+'brief';brief.hidden=true;document.body.append(brief);
  const deb=document.createElement('div');deb.className=px+'panel';deb.id=px+'debrief';deb.hidden=true;document.body.append(deb);
  let cur=null,hold=null;
  const api={
    show(M,pause){cur=M;bomb.hidden=!(M.bombsFull>0);end.hidden=false;for(const m of more)m.el.hidden=m.b.show?!m.b.show(M):false;deb.hidden=true;brief.innerHTML='';const h=document.createElement('h3');h.textContent=M.label;brief.append(h);
      for(const l of M.brief){const p=document.createElement('div');p.textContent=l;brief.append(p);}const go=document.createElement('button');go.textContent='Fly';go.title='Start the mission (Enter)';brief.append(go);
      brief.hidden=false;hold=pause;if(pause)pause(true);go.onclick=()=>{brief.hidden=true;if(hold)hold(false);hold=null;};},
    debrief(M){bomb.hidden=true;end.hidden=true;for(const m of more)m.el.hidden=true;brief.hidden=true;deb.innerHTML='';const h=document.createElement('h3');h.textContent='Debrief: '+M.label+(M.date?', '+M.date:'');deb.append(h);
      for(const l of M.result.lines){const p=document.createElement('div');p.textContent=l;deb.append(p);}
      const tb=document.createElement('table');for(const [a,b] of M.result.numbers){const tr=document.createElement('tr');const x=document.createElement('td'),y=document.createElement('td');x.textContent=a;y.textContent=b;tr.append(x,y);tb.append(tr);}deb.append(tb);
      for(const [txt,title,fn] of [['Again','Fly this mission again (R)',ui.again],['Hangar','Back to the hangar (Escape)',ui.back],['Look','Hide this and look about',()=>{deb.hidden=true;}]]){const b=document.createElement('button');b.textContent=txt;b.title=title;b.onclick=fn;deb.append(b);}
      deb.hidden=false;},
    hide(){cur=null;bomb.hidden=end.hidden=true;for(const m of more)m.el.hidden=true;brief.hidden=deb.hidden=true;if(hold){hold(false);hold=null;}},
    get briefing(){return !brief.hidden;}};
  bomb.addEventListener('click',()=>{if(cur&&!cur.over)cur.drop();});end.addEventListener('click',()=>{if(cur)cur.finish();});
  for(const m of more)m.el.addEventListener('click',()=>{if(cur&&!cur.over&&brief.hidden)m.b.act(cur);});
  addEventListener('keydown',e=>{if(!cur||/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||''))return;if(e.code==='KeyB'&&!cur.over)cur.drop();if(e.code==='Enter'&&!brief.hidden){brief.querySelector('button').click();e.preventDefault();}
    for(const m of more)if(m.b.key&&e.code===m.b.key&&!cur.over&&brief.hidden)m.b.act(cur);});
  return api;}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyMissionUI=api;
})(typeof window!=='undefined'?window:globalThis);
