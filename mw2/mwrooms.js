/* Rabblings engine: MechWarrior 2: Ghost Bear's Legacy, the screens its front end has and the first game's has not: the
   rooms with their moving pictures, the mission computer, the combat simulator, the debriefing, and films on the whole
   screen. Our own code; where things stand was read from the original (game: rulesets/mechwarrior2-gbl/shell.yaml).
   Pictures, films, voices and words are the player's own (DATABASE.MW2, SMK/, DBSOUND.MW2, MW2.PRJ).
     MWROOMS.screens(kit) -> {title, hall, briefing, ...} to lay over those of MWSHELL. kit is what MWSHELL lends: its
     drawing, its boxes, the pilot and the star under way.
   o.fetch(NAME) -> a promise of a file's bytes or null; o.noise(samples, rate) -> {stop} or null; o.speak(n) the same */
(function(root){
'use strict';
/* the films' own clock: it stands still while a menu is open over them */
let lag=0,held=0;const real=()=>(root.performance||Date).now(),clock=()=>(held||real())-lag,wait=on=>{if(on){if(!held)held=real();}else if(held){lag+=real()-held;held=0;}};
/* ---------- films, for both games' front ends: kit {o, g, W, H, show} -> {reel, clip, turns, cinema, hush, hold} ---------- */
function films(kit){const {o,g,W,H,show}=kit;
  const reels=new Map();
  /* a film's reader, or null while it is on its way or when the player's files do not hold it */
  function reel(n){let r=reels.get(n);if(!r){r={m:null,gone:false,wait:null};reels.set(n,r);r.wait=Promise.resolve(o.fetch?o.fetch(n+'.SMK'):null).then(b=>{if(b)r.m=root.RabSmk.openSmk(b);else r.gone=true;}).catch(e=>{r.gone=true;console.warn('Film '+n+': '+e.message);}).then(()=>r);}return r;}
  const sheet=document.createElement('canvas');
  function still(m,i,x,y,w,h){const f=m.frame(i);if(sheet.width!==m.w||sheet.height!==m.h){sheet.width=m.w;sheet.height=m.h;}const c=sheet.getContext('2d'),d=c.createImageData(m.w,m.h);for(let k=0;k<f.px.length;k++){const p=f.px[k]*3;d.data[k*4]=f.pal[p];d.data[k*4+1]=f.pal[p+1];d.data[k*4+2]=f.pal[p+2];d.data[k*4+3]=255;}c.putImageData(d,0,0);g.drawImage(sheet,x,y,w||m.w,h||m.h);}
  /* a clip in a picture: runs round, or once and stands at its last picture. `then`: the clip that comes after it, on top of it.
     `still`: it stands at its first picture until start() */
  function clip(q){const name=q.film,next=q.then?clip(q.then):null;let from=0,held=!!q.still,heard=null,kept=0;
    const end=m=>from&&(clock()-from)/1000*m.fps>=m.frames;
    let round=-1;
    return {q,there(){return !!reel(name).m;},wait(){return reel(name).wait;},start(){from=0;held=false;round=-1;if(next)next.start();},
      stop(){if(heard){heard.stop();heard=null;}if(next)next.stop();},
      /* stands still where it is, or goes on from there */
      pause(p){const t=clock();if(held&&!p){from=t-(kept||0);held=false;}else if(!held&&p&&from){kept=t-from;held=true;}},
      done(){const r=reel(name);return r.gone||!!(r.m&&end(r.m));},
      paint(){const r=reel(name),m=r.m;if(!m){if(r.gone&&next)next.paint();return;}if(!from&&!held){from=clock();if(m.hasAudio&&q.once&&o.noise)try{heard=o.noise(m.audio(),m.rate*m.channels);}catch(e){console.warn(e.message);}}
        const over=end(m),i=held?Math.floor(kept/1000*m.fps):Math.floor((clock()-from)/1000*m.fps);if(q.heard&&!held&&m.hasAudio&&o.noise&&Math.floor(i/m.frames)!==round){round=Math.floor(i/m.frames);try{heard=o.noise(m.audio(),m.rate*m.channels);}catch(e){console.warn(e.message);}}still(m,over&&(q.once||next)?m.frames-1:i%m.frames,q.at[0],q.at[1],q.size&&q.size[0],q.size&&q.size[1]);if(over&&next)next.paint();}};}
  /* clips that take turns: all those of one turn at once, and when the last of them is through, the next turn's */
  function turns(l){const L=l.map(t=>t.map(clip));let k=0;return {paint(){if(L[k].every(c=>c.done())){k=(k+1)%L.length;L[k].forEach(c=>c.start());}L[k].forEach(c=>c.paint());}};}
  let noise=null;const hush=()=>{if(noise){noise.stop();noise=null;}};
  /* films on the whole screen, one after another; a click or a key goes on to the next. Those that are not there are passed over */
  let running=null;const drop=()=>{if(running){running();running=null;}};
  function cinema(list,then){drop();const L=(list||[]).map(n=>String(n).toUpperCase());let i=-1,from=0,m=null,done=false;hush();
    const next=()=>{hush();m=null;from=0;if(++i>=L.length){if(!done){done=true;running=null;then();}return;}const no=i;reel(L[i]).wait.then(r=>{if(done||no!==i)return;if(!r.m){next();return;}m=r.m;from=clock();if(m.hasAudio&&o.noise)try{noise=o.noise(m.audio(),m.rate*m.channels);}catch(e){console.warn(e.message);}});};
    if(!L.length||!o.fetch){then();return;}
    show({back:null,film:true,live:40,draw(){g.fillStyle='#000';g.fillRect(0,0,W,H);if(!m)return;const k=Math.floor((clock()-from)/1000*m.fps);if(k>=m.frames){next();return;}still(m,k,0,0,W,H);},items:()=>[{at:[0,0,W,H],name:'Go on',act:next,paint(){}}]});running=()=>{done=true;hush();};next();}
  const api={reel,clip,turns,cinema,hush,drop,hold:h=>{noise=h;},held:()=>noise};if(kit.made)kit.made(api);return api;}
function screens(kit){const {o,g,W,H,WHITE,GREY,GOLD,GREEN,SH,LAB,C,K,put,size,spot,big,plate,lay,lines,bit,mech,show,go,question,tellBox,pilot,kind,variants,label,offered}=kit;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v,R=SH.rooms,PC=SH.computer,Q=SH.simulator,DB=SH.debriefing,{clip,turns,cinema,hush,hold,held}=films(kit);
  /* ---------- the voice that reads the orders out ---------- */
  function say(n){hush();if(n==null||!o.speak)return;const vol=(SH.sounds&&SH.sounds.voice||127)/127;const mine={stop(){mine.off=true;}};hold(mine);Promise.resolve(o.speak(n,vol)).then(h=>{if(!h)return;if(mine.off||held()!==mine){h.stop();return;}hold(h);}).catch(e=>console.warn(e.message));}
  /* ---------- the pilot and his mech ---------- */
  const name=()=>{const p=pilot();return p?SH.ranks[p.rank]+' '+C.called(p):'MechWarrior';},room=()=>{const p=pilot();return R.find(r=>p&&r.id===p.room)||R[0];};
  const keepStar=()=>{const p=pilot(),r=kit.ready();if(p&&r&&r.star.length){p.star=r.star.map(x=>({design:x.design,file:x.file}));o.save();}};
  const S={};
  const still0=l=>{live.forEach(c=>c.stop());live=l;return l;};let live=[];/* the clips of a room fall silent when it is left */if(kit.made)kit.made({drop(){},quit(){live.forEach(c=>c.stop());live=[];hush();}});
  S.title=()=>{hush();kit.forget();const T=SH.title,clips=still0(T.clips.map(clip));
    show({back:SH.pictures.title,live:60,draw(){clips.forEach(c=>c.paint());},items:()=>T.spots.map(h=>spot(h.at,h.name,()=>{if(h.go==='leave')question('Leave the front end for the plain list of missions?','Yes','No',()=>{kit.close();o.leave();});else go(h.go);},{...h,centre:true}))});};
  /* the register comes up out of the globe */
  S.roster=()=>{hush();still0([]);cinema(SH.sounds&&SH.sounds.roster_film,kit.base.roster);};
  S.hall=()=>{hush();if(!pilot()){go('roster');return;}const r=room(),clips=still0(r.clips.map(clip)),A=r.emblem,wake=A&&clip(A.wake),open=A&&clip(A.open);let lit=false,off=null;
    /* pointing at the computer raises the clan's emblem over it; it stays. Going there opens it (game) */
    const rest=A&&A.rest&&clip(A.rest),light=()=>{if(!A||lit)return;lit=true;wake.start();kit.once(A.sound);};
    show({noise:r.id,back:r.back,live:60,draw(){clips.forEach(c=>c.paint());if(A&&!lit&&A.rest)rest.paint();if(off){open.paint();if(open.done()){const f=off;off=null;f();}}else if(lit)wake.paint();},items:()=>r.spots.map(h=>({...spot(h.at,h.name,()=>{if(off)return;
      if(h.go==='computer'){const m=C.next(pilot());if(!m){tellBox('You have retired. There is no mission left to fly.');return;}const on=()=>go('briefing',m);if(!A){on();return;}light();open.start();off=on;return;}go(h.go);},{...h,centre:true}),over:h.go==='computer'?light:null}))});};
  S.bay=S.hall;S.star=()=>go('briefing',kit.ready()&&kit.ready().m);
  /* ---------- the mission computer ---------- */
  const paper=(list,q,part,who)=>lines(list.slice(part*q.rows,(part+1)*q.rows),q.at[0],q.at[1],q.width,WHITE,[],null);
  const words=(t,w)=>lay(t,w,name());
  const box=(q,act,paint,nm)=>({at:q,name:nm,act,paint:paint||(on=>{if(on){g.strokeStyle=WHITE;g.strokeRect(q[0]+.5,q[1]+.5,q[2]-q[0],q[3]-q[1]);}})});
  let linked=null;
  S.briefing=m=>{hush();if(m&&m.mission)m=m.mission;if(!m){go('hall');return;}const t=kit.prepare(m),code=(m.film||m.file.slice(0,4)).toUpperCase(),parts=kit.story(m.file.slice(0,4)+'BRF1');let row=0;
    const fresh=linked!==m.id;linked=m.id;still0([]);
    const film=clip({film:code+'BRF1',at:PC.film,once:true,still:true});live.push(film);/* the transmission waits for its button (game) */const view=()=>{film.start();say(m.spoken);};
    const page=()=>show({back:SH.pictures.computer,live:70,over(){paper(words(parts[0]||m.name,PC.text.width),PC.text,0);},draw(frame){film.paint();
          for(let i=0;i<3;i++){const x=t.star[i];bit(PC.row,PC.mechs[i][0],PC.mechs[i][1],SH.pictures.computer);put(x?kind(x.file).name:'None',PC.mechs[i][0]+9,PC.mechs[i][1]+5,WHITE);}
          const x=t.star[row];if(x)mech(PC.mech.look,x.file,PC.mech.at[0],PC.mech.at[1],SH.pictures.computer,Math.floor(clock()/70)%60,true);},
        items:()=>[plate(PC.details,'Details',()=>go('details',m)),plate(PC.logoff,'Logoff',()=>{linked=null;go('hall');}),plate(PC.launch,'Launch',()=>launch(m)),plate(PC.view,'View the transmission',view),
          ...(t.fixed?[]:PC.mechs.slice(0,t.most).flatMap((q,i)=>{const turn=by=>()=>{row=i;change(t,i,by);keepStar();};return [box([q[0]+2,q[1],q[2],q[3]],()=>{if(!t.star[i]){change(t,i,1);keepStar();return;}row=i;go('lab',{no:i,from:'briefing',mission:m});},on=>{if(on)put(t.star[i]?kind(t.star[i].file).name:'None',q[0]+9,q[1]+5,GOLD);},'Mech '+(i+1)+': '+(t.star[i]?kind(t.star[i].file).name+', open the lab':'none')),
            box([q[0]+61,q[1]+18,q[0]+87,q[1]+27],turn(1),null,'Mech '+(i+1)+': the next'),box([q[0],q[1]+18,q[0]+26,q[1]+27],turn(-1),null,'Mech '+(i+1)+': the one before')];}))]});
    kit.quiet();const enter=()=>{still0([]);if(kit.where()==='briefing'){kit.room('briefing');page();kit.tick();}};if(!fresh){page();kit.tick();return;}
    /* the link comes up first: a film, or its last words for a while where there is none */
    const link=clip({film:PC.link.film,at:PC.link.film_at,once:true}),until=clock()+PC.link.for*1000;still0([link]);
    show({back:SH.pictures.link,live:60,draw(){link.paint();if(link.there()?link.done():clock()>=until){enter();return;}if(!link.there())put(PC.link.name,PC.link.at[0],PC.link.at[1],WHITE,'button',true);},items:()=>[{at:[0,0,W,H],name:PC.link.name,act:enter,paint(){}}]});};
  /* the arrows of a row: another chassis, and past the ends of the list no mech at all, but for the pilot's own (game) */
  function change(t,i,by){const l=offered().filter(c=>c.tons<=t.tons);if(!l.length)return;const x=t.star[i];let k=x?l.findIndex(c=>c.file===x.file)+by:by>0?0:l.length-1;if(!x&&i>t.star.length)i=t.star.length;
    if(k<0||k>=l.length){if(i>0&&x){t.star.splice(i,1);return;}k=(k+l.length)%l.length;}
    const w=!x&&t.bench&&t.bench[i],c=l[k];t.star[i]=w&&kit.design(w.design)?{...w}:{pilot:i?SH.star.friends[i-1]:pilot()?C.called(pilot()):'MechWarrior',...(x||{}),file:c.file,design:variants(c)[0]};}
  function launch(m){hush();keepStar();const q=kit.setup();if(q.star&&q.star[0]&&pilot())q.star[0].pilot=C.called(pilot());cinema(m.fly,()=>{linked=null;kit.close();o.play(m,{...q,list:'career'});});}
  S.details=m=>{const parts=kit.story(m.file.slice(0,4)+'BRF1'),t=kit.prepare(m),D=PC.pages;let part=0;const text=()=>words(parts.slice(1).join('\\n\\n')||parts[0],D.width);
    show({back:SH.pictures.details,draw(){paper(text(),D,part);},items:()=>pager(D,()=>Math.ceil(text().length/D.rows),()=>part,n=>{part=n;},()=>go('briefing',m))});};
  /* previous, exit and next under a page of words */
  const pager=(D,count,at,to,out)=>[plate(D.exit,'Exit',out),...count()<2?[]:/* one page has no such buttons (game) */[plate(D.prev,'Prev Page',()=>to(at()-1),{off:at()<=0}),plate(D.next,'Next Page',()=>to(at()+1),{off:at()+1>=count()})]];
  /* ---------- the combat simulator: it draws the ground and the enemies by lot (game) ---------- */
  let sim=null;
  const some=(a,b)=>a+Math.floor(kit.rnd()*(b-a+1));
  function draw(){const L=o.rules.missions.filter(m=>m.list==='grievance'),m=L[some(0,L.length-1)];let brief=null;const b=kit.prj.get('BWD',m.file.slice(0,4)+'BRF2');try{brief=b&&root.MWARCH.brief(b);}catch(e){console.warn(e.message);}
    /* each wave has its own number of mechs of its own kinds */
    const names=[...Q.pilots],waves=Array.from({length:Q.waves},()=>Array.from({length:some(Q.mechs[0],Q.mechs[1])},()=>{const c=LAB.chassis[some(0,Math.min(Q.chassis,LAB.chassis.length)-1)];return {file:c.file,design:c.code+Q.design,pilot:names[some(0,names.length-1)]};}).filter(x=>kit.prj.get('MEK',x.design)));
    return {m,planet:brief?brief.planet:-1,skill:brief&&brief.stars[1]?brief.stars[1].skill:brief&&brief.stars[0]?brief.stars[0].skill:5,waves};}
  /* any mech, those of the Inner Sphere too */
  const all=()=>LAB.chassis.filter(c=>(c.offered||c.simulator)&&variants(c).length);
  S.simulator=()=>{hush();const p=pilot(),D=sim&&sim.d||draw(),was=p&&p.star&&p.star[0]&&kit.design(p.star[0].design)?p.star[0]:null,first=all()[0];
    if(!sim)sim={d:D,t:{star:[was?{...was,pilot:C.called(p)}:{file:first.file,design:variants(first)[0],pilot:p?C.called(p):'MechWarrior'}],tons:Q.tons,most:1,form:SH.formations[0].id,all:true}};
    kit.set('ready',null);const n=String(Math.max(1,D.planet)).padStart(2,'0'),clips=[clip({film:'APLAN'+n,at:Q.planet}),...Q.clips.map(clip),turns(Q.turns)],T0=sim.t,x=()=>T0.star[0];
    const turn=by=>()=>{const l=all(),k=l.findIndex(c=>c.file===x().file),c=l[((k+by)%l.length+l.length)%l.length];T0.star[0]={...x(),file:c.file,design:variants(c)[0]};};
    show({back:SH.pictures.simulator,live:70,draw(){clips.forEach(c=>c.paint());for(const [f,x0,y0,n] of Q.bits)bit(f,x0,y0,SH.pictures.simulator,n?Math.floor(clock()/100)%n:0);mech(Q.look.look,x().file,Q.look.at[0],Q.look.at[1],SH.pictures.simulator,Math.floor(clock()/70)%60,true);put(kind(x().file).name,(Q.mech[0]+Q.mech[2])/2,Q.mech[1]+7,WHITE,'plain',true);},
      items:()=>[plate(Q.launch,'Launch',()=>{const s=sim;sim=null;hush();kit.close();kit.once(SH.sounds&&SH.sounds.launch);const own=l=>l.map(q=>({...q,bytes:K.designs[q.design]?kit.design(q.design):null}));o.play(s.d.m,{list:'grievance',star:own(s.t.star),foes:[],waves:s.d.waves,skill:s.d.skill,form:SH.formations[0].id,mine:clan().id,theirs:Q.theirs,mass:0,most:0});}),
        plate(Q.exit,'Exit',()=>{sim=null;go('hall');}),box(Q.mech,()=>{kit.set('trial',{mine:T0,theirs:T0});kit.set('side','mine');go('lab',{trial:true,from:'simulator',no:0});},on=>{if(on)put(kind(x().file).name,(Q.mech[0]+Q.mech[2])/2,Q.mech[1]+7,GOLD,'plain',true);},kind(x().file).name+': open the lab'),box(Q.next,turn(1),null,'Next mech'),box(Q.prev,turn(-1),null,'Previous mech')]});};
  S.grievance=S.simulator;const clan=()=>SH.clans[0];
  /* ---------- after a mission ---------- */
  S.debrief=f=>{hush();const p=pilot(),m=f.mission,here=p&&C.next(p),career=!!here&&here.id===m.id&&m.list!=='grievance',code=(m.film||m.file.slice(0,4)).toUpperCase(),who=name(),old=p&&m.list!=='grievance'&&!career;
    const q=career?C.settle(p,m,f):C.score(f),won=career||old?C.passed(m,f):f.won;if(q.moved){if(m.room)p.room=m.room;kit.forget();}o.save();
    const parts=m.list==='grievance'?['']:kit.story(m.file.slice(0,4)+(won?'DBFS':'DBFF')),fell=career&&q.fell&&p.lost===1&&!f.alive&&SH.line&&!SH.line.spared.includes(m.id)&&m.list!==SH.line.blood;
    const words=(t,w)=>lay(t,w,who),flat=t=>String(t).replace(/(\\n)+$/,'');
    if(career&&q.rankWas!==p.rank)parts[0]+='\\n\\nYou have earned the rank of '+SH.ranks[p.rank]+'.';
    const film=clip({film:won?m.trial&&career?SH.rank_films[p.rank]:code+'DBFS':code+'DBFF',at:DB.film,once:true,still:true});let page=0;
    const out=()=>{hush();const next=()=>go(m.list==='grievance'?'simulator':'hall');if(fell)cinema([SH.line.fell],next);else if(q.moved)cinema(m.after,next);else next();};
    const T=DB.stats,sheet=()=>C.sheet(f,q,career?p.honor:null).slice(0,17).forEach((r,i)=>r.forEach(([x,t,how])=>put(t,T.at[0]+x-(how===1?size(String(t)):0),T.at[1]+12*i,WHITE,'plain',how===2)));
    const main=()=>show({back:SH.pictures.debriefing,live:70,draw(){film.paint();},over(){const l=words(flat(parts[0]),DB.text.width);lines(l.slice(page*DB.text.rows,(page+1)*DB.text.rows),DB.text.at[0],DB.text.at[1],DB.text.width,WHITE,[],null);if(l.length>DB.text.rows)put('more',DB.text.at[0]+DB.text.width-30,DB.text.at[1]+12*DB.text.rows,GREY);sheet();},
      items:()=>{const many=Math.ceil(words(flat(parts[0]),DB.text.width).length/DB.text.rows);return [plate(DB.logoff,'Logoff',out),...(won?(parts[1]?[plate(DB.aftermath,'Aftermath',()=>later())]:[]):[plate(DB.replay,'Replay',()=>{kit.close();o.play(m,f.setup);})]),...(film.there()?[plate(DB.view,'View the transmission',()=>{film.start();if(won)say(m.told);})]:[]),...(many>1?[box([DB.text.at[0],DB.text.at[1],DB.text.at[0]+DB.text.width,DB.text.at[1]+12*DB.text.rows+12],()=>{page=(page+1)%many;},()=>{},'More of the debriefing')]:[])];}});
    const later=()=>{const D=PC.pages;let part=0;const t=()=>words(parts.slice(1).join('\\n\\n'),D.width);show({back:SH.pictures.aftermath,draw(){paper(t(),D,part);},items:()=>pager(D,()=>Math.ceil(t().length/D.rows),()=>part,n=>{part=n;},main)});};
    cinema(q.moved?m.won:[],()=>{main();kit.tick();film.wait().then(()=>kit.render());});};
  return S;}
root.MWROOMS={screens,films,wait};
})(typeof window!=='undefined'?window:globalThis);
