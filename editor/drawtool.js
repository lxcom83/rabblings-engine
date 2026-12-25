/* The map editor's Draw tool: rooms of any shape, made and changed on the plan. The rooms themselves, and every rule about
   them, are in drawn.js; this file is only the pointer, the picture on the plan and the panel.
     const T=RabDrawTool.create({map(), surf(), setSurf(k), colour(m,sid), toast(text), el, field, number, words, choice, pretty,
                                 changed(), dragBegin(), dragEnd(), redraw(), repanel()})
     T.down(p,e) T.drag(p,e) T.up(e,cancelled)      p: a point on the plan, in squares
     T.paint(g,X,Y,z,over,active)                   draws the drawn rooms; with active, the handles and what is being made
     T.panel() -> nodes     T.key(k) -> true when the key was used     T.reset()
   Four ways of working, chosen in the panel: draw (click corners), shape (drop a ready one), change (drag corners,
   sides and rooms) and split (a line across a room makes two). */
(function(root){
'use strict';
const D=root.RabDrawn;
const HELP={draw:'Click corner after corner. Click the first corner again, or press Enter, to close the room. Draw against another room to join them, or inside one to make a room within it.',
  shape:'Click on the plan to drop the shape there.',
  change:'Drag a corner to move it. Click a side to make it a wall, a door, a railing or open. Click a room to set its heights. Drag a room to move it.',
  split:'Click on one wall of a room, then on another wall of the same room. The line between cuts the room in two.'};
function create(h){
  const el=h.el,S={mode:'draw',path:[],room:-1,side:null,point:-1,drag:null,kind:'square',w:4,d:4,floor:0,ceiling:10,hover:null};
  const M=()=>h.map(),Dm=()=>M().drawn,tol=px=>px/h.zoom();
  const clear=()=>{S.room=-1;S.side=null;S.point=-1;};
  function reset(){S.path=[];S.drag=null;S.pick=null;clear();const m=M();if(m&&m.drawn&&S.room>=m.drawn.rooms.length)S.room=-1;}
  // where a click lands: an existing corner, the first corner of what is being drawn, a spot on a side, or the grid
  function snap(p,e){const m=M(),fine=e&&e.shiftKey,g=fine?16:2,q={x:Math.round(p.x*g)/g,y:Math.round(p.y*g)/g,on:'grid'};
    if(S.path.length>=3&&Math.hypot(p.x-S.path[0][0],p.y-S.path[0][1])<tol(11))return {x:S.path[0][0],y:S.path[0][1],on:'first'};
    if(D.has(m)){const i=D.pointAt(m,p.x,p.y,tol(10));if(i>=0)return {x:Dm().points[i][0],y:Dm().points[i][1],on:'corner',i};
      const s=D.sideAt(m,p.x,p.y,tol(7));if(s){const a=Dm().points[s.a],b=Dm().points[s.b],onSide=Math.abs((b[0]-a[0])*(q.y-a[1])-(b[1]-a[1])*(q.x-a[0]))<1e-9&&Math.min(a[0],b[0])-1e-9<=q.x&&q.x<=Math.max(a[0],b[0])+1e-9&&Math.min(a[1],b[1])-1e-9<=q.y&&q.y<=Math.max(a[1],b[1])+1e-9;
        return onSide?{...q,on:'side',a:s.a,b:s.b}:{x:D.snap(s.x),y:D.snap(s.y),on:'side',a:s.a,b:s.b};}}
    return q;}
  const said=r=>{if(r&&r.error){h.toast(r.error);return false;}return true;};
  function close(){if(S.path.length<3){h.toast(D.WORDS.few);return;}const r=D.addRoom(M(),S.path,{surface:h.surf(),floor:S.floor,ceiling:Math.max(S.floor+1,S.ceiling)});if(!said(r))return;S.path=[];clear();S.room=r.room;h.changed();}
  function down(p,e){const m=M(),q=snap(p,e);S.drag=null;
    if(S.mode==='draw'){const last=S.path[S.path.length-1];if(q.on==='first'||(last&&S.path.length>=3&&last[0]===q.x&&last[1]===q.y))return close();if(last&&last[0]===q.x&&last[1]===q.y)return;clear();S.path.push([q.x,q.y]);return h.redraw();}
    if(S.mode==='shape'){const r=D.addRoom(m,D.shape(S.kind,q.x,q.y,S.w,S.d),{surface:h.surf(),floor:S.floor,ceiling:Math.max(S.floor+1,S.ceiling)});if(said(r)){clear();S.room=r.room;h.changed();}return;}
    if(S.mode==='split'){if(!D.has(m))return h.toast('There is no drawn room to split yet.');if(!S.path.length){if(q.on!=='corner'&&q.on!=='side')return h.toast('Start the split on a wall of the room.');S.path.push([q.x,q.y]);return h.redraw();}
      S.path.push([q.x,q.y]);if(q.on==='corner'||q.on==='side'){const r=D.split(m,S.path);S.path=[];if(said(r)){clear();S.room=r.room;h.changed();}else h.redraw();}else h.redraw();return;}
    // change
    if(!D.has(m))return;
    if(S.pick){const r=D.locate(m,p.x,p.y);if(r>=0){const id=m.drawn.rooms[r].id,l=S.pick.rooms||(S.pick.rooms=[]),k=l.indexOf(id);if(k<0)l.push(id);else l.splice(k,1);h.changed();}return;}   /* choosing the rooms a step works */
    const i=D.pointAt(m,p.x,p.y,tol(10));
    if(i>=0){clear();S.point=i;S.drag={point:i,moved:false};return h.repanel();}
    const s=D.sideAt(m,p.x,p.y,tol(7));if(s){const again=S.side&&D.key(S.side.a,S.side.b)===D.key(s.a,s.b)&&e&&e.detail>1;clear();S.side={a:s.a,b:s.b};if(again){const k=D.addCorner(m,s.a,s.b,q.x,q.y);if(k>=0){clear();S.point=k;h.changed();return;}}return h.repanel();}
    const r=D.locate(m,p.x,p.y);clear();if(r>=0){S.room=r;S.drag={room:r,from:[Math.round(p.x*2)/2,Math.round(p.y*2)/2],done:[0,0],moved:false};}h.repanel();}
  function drag(p,e){const d=S.drag,m=M();if(!d)return;
    if(d.point!=null){const q=snap(p,e);const at=m.drawn.points[d.point];if(q.on==='corner'&&q.i===d.point)return;if(q.on==='corner')return;if(at[0]===q.x&&at[1]===q.y)return;if(!d.moved){d.moved=true;h.dragBegin();}D.movePoint(m,d.point,q.x,q.y);return h.redraw();}
    if(d.room!=null){const g=e&&e.shiftKey?16:2,want=[Math.round((p.x-d.from[0])*g)/g,Math.round((p.y-d.from[1])*g)/g],dx=want[0]-d.done[0],dy=want[1]-d.done[1];if(!dx&&!dy)return;if(!d.moved){d.moved=true;h.dragBegin();}if(D.moveRoom(m,d.room,dx,dy))d.done=want;h.redraw();}}
  function up(e,cancelled){const d=S.drag;S.drag=null;if(d&&d.moved)h.dragEnd(cancelled);}
  function key(k){const m=M();
    if(k==='enter'&&S.mode==='draw'&&S.path.length){close();return true;}
    if(k==='escape'){if(S.pick){S.pick=null;h.repanel();return true;}if(S.path.length){S.path=[];h.redraw();return true;}if(S.room>=0||S.side||S.point>=0){clear();h.repanel();return true;}return false;}
    if(k==='delete'||k==='backspace'){if(S.path.length){S.path.pop();h.redraw();return true;}
      if(S.point>=0){const ok=D.removePoint(m,S.point);if(!ok)h.toast('That corner cannot be taken out: the room would lose its shape.');clear();if(ok)h.changed();else h.repanel();return true;}
      if(S.room>=0){D.deleteRoom(m,S.room);clear();h.changed();return true;}}
    return false;}

  // ---------- the picture on the plan ----------
  function paint(g,X,Y,z,over,active){const m=M();if(!m)return;const has=D.has(m),t=Math.max(2,Math.min(7,z*.16));
    if(has){const P=m.drawn.points,Sd=D.sides(m);
      m.drawn.rooms.forEach((r,i)=>{g.beginPath();for(const l of D.loopsOf(r)){l.forEach((k,n)=>g[n?'lineTo':'moveTo'](X(P[k][0]),Y(P[k][1])));g.closePath();}g.fillStyle=h.colour(m,r.surface)||'#777';g.globalAlpha=r.ceiling<=r.floor?.35:1;g.fill('evenodd');
        if(r.floor>0){g.fillStyle='#fff';g.globalAlpha=Math.min(.4,.04+r.floor*.03);g.fill('evenodd');}g.globalAlpha=1;if(i===S.room&&active){g.fillStyle='rgba(255,216,96,.20)';g.fill('evenodd');}});
      const seen=new Set();for(const s of Sd.list){const k=D.key(s.a,s.b);if(seen.has(k))continue;seen.add(k);const a=P[s.a],b=P[s.b],kind=Sd.kind(s.a,s.b),line=(u,v,col,w,dash)=>{g.strokeStyle=col;g.lineWidth=w;g.setLineDash(dash||[]);g.beginPath();g.moveTo(X(a[0]+(b[0]-a[0])*u),Y(a[1]+(b[1]-a[1])*u));g.lineTo(X(a[0]+(b[0]-a[0])*v),Y(a[1]+(b[1]-a[1])*v));g.stroke();g.setLineDash([]);};
        if(kind==='wall')line(0,1,'#e9e3f5',t);else if(kind==='door'){line(0,.2,'#e9e3f5',t);line(.8,1,'#e9e3f5',t);line(.2,.8,'#ffa938',t*1.8);}else if(kind==='rail')line(0,1,'#6fd0a8',t);else line(0,1,'rgba(233,227,245,.45)',1.5,[5,4]);
        if(active&&S.side&&D.key(S.side.a,S.side.b)===k)line(0,1,'#ffd860',t+2);}
      if(active){const used=new Set();for(const r of m.drawn.rooms)for(const l of D.loopsOf(r))for(const k of l)used.add(k);const big=S.mode==='change'?4:2.5;for(const k of used){const on=k===S.point;g.fillStyle=on?'#ffd860':'#fff';g.strokeStyle='#1a1424';g.lineWidth=1;const R=on?big+2:big;g.fillRect(X(P[k][0])-R,Y(P[k][1])-R,R*2,R*2);g.strokeRect(X(P[k][0])-R,Y(P[k][1])-R,R*2,R*2);}
        if(S.room>=0&&m.drawn.rooms[S.room]&&z>9){const r=m.drawn.rooms[S.room],c=D.middle(m,S.room);g.fillStyle='#fff';g.font='600 12px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText((r.name?r.name+'  ':'')+'floor '+r.floor+', ceiling '+r.ceiling,X(c[0]),Y(c[1]));}}}
    if(!active)return;const q=over?snap(over,{shiftKey:S.fine}):null;
    if(S.path.length){g.strokeStyle='#d9c9ff';g.lineWidth=2;g.beginPath();S.path.forEach((c,n)=>g[n?'lineTo':'moveTo'](X(c[0]),Y(c[1])));if(q)g.lineTo(X(q.x),Y(q.y));g.stroke();
      if(S.mode==='draw'&&S.path.length>=2&&q){g.setLineDash([4,4]);g.strokeStyle='rgba(217,201,255,.5)';g.beginPath();g.moveTo(X(q.x),Y(q.y));g.lineTo(X(S.path[0][0]),Y(S.path[0][1]));g.stroke();g.setLineDash([]);}
      S.path.forEach((c,n)=>{g.fillStyle=n?'#d9c9ff':'#78f09a';g.beginPath();g.arc(X(c[0]),Y(c[1]),n?4:6,0,7);g.fill();});}
    if(q&&S.mode==='shape'){const sh=D.shape(S.kind,q.x,q.y,S.w,S.d);g.strokeStyle='#d9c9ff';g.fillStyle='rgba(200,182,255,.18)';g.lineWidth=2;g.beginPath();sh.forEach((c,n)=>g[n?'lineTo':'moveTo'](X(c[0]),Y(c[1])));g.closePath();g.fill();g.stroke();}
    else if(q&&S.mode!=='change'){g.strokeStyle=q.on==='first'?'#78f09a':q.on==='corner'||q.on==='side'?'#ffd860':'#d9c9ff';g.lineWidth=2;g.beginPath();g.arc(X(q.x),Y(q.y),q.on==='grid'?4:7,0,7);g.stroke();}}

  // ---------- the panel ----------
  /* what happens on the map: the triggers that pass `mine`, each with its steps; `add` is a list of [button words, what a new one starts as] */
  function happens(m,mine,add){const D0=m.drawn,T=D0.triggers||(D0.triggers=[]),out=[el('h2',{textContent:'What happens'})],names=new Map(D0.rooms.map((r,i)=>[r.id,r.name||'Drawn room '+(i+1)])),ROOMY=['open','shut','floor','ceiling','light','stop'];
    T.forEach((t,ti)=>{if(!mine(t))return;out.push(el('label',{textContent:D.TRIGGER.when[t.when]}),h.field('Called',h.words(t.name||'',v=>{t.name=v.trim().slice(0,60);h.changed();})));
      if(t.when==='use'||t.when==='take')out.push(h.field('The thing\'s trigger name',h.words(t.thing||'',v=>{t.thing=v.trim().slice(0,40);h.changed();})));
      if(t.when==='clear')out.push(h.field('The group',h.words(t.group||'',v=>{t.group=v.trim().slice(0,40);h.changed();})));
      (t.does||[]).forEach((d,di)=>{out.push(h.field('Step '+(di+1),h.choice(Object.entries(D.TRIGGER.act),d.act,v=>{d.act=v;if(v==='light'&&!(d.to>=0&&d.to<=255))d.to=128;if((v==='floor'||v==='ceiling')&&d.to===undefined)d.to=0;if(v==='say'&&!d.text)d.text='Something happens.';h.changed();})));
        if(ROOMY.includes(d.act))out.push(el('p',{className:'small',textContent:'Rooms: '+((d.rooms||[]).map(id=>names.get(id)||'a room that is gone').join(', ')||'none yet')}),el('div',{className:'chips'},el('button',{className:S.pick===d?'on':'',textContent:S.pick===d?'Click rooms on the plan. Done':'Choose rooms',onclick:()=>{S.pick=S.pick===d?null:d;S.mode='change';h.repanel();}})));
        if(d.act==='floor'||d.act==='ceiling')out.push(h.field('To height, in steps',h.number(d.to??0,-400,800,v=>{d.to=v;h.changed();})));
        if(d.act==='light')out.push(h.field('To light, 0 to 255',h.number(d.to??128,0,255,v=>{d.to=v;h.changed();})));
        if(d.act==='summon'||d.act==='wake')out.push(h.field('Group',h.words(d.group||'',v=>{d.group=v.trim().slice(0,40);h.changed();})));
        if(d.act==='say')out.push(h.field('Words',h.words(d.text||'',v=>{d.text=v.slice(0,120);h.changed();})));
        out.push(h.field('After, in seconds',h.number(d.after||0,0,60,v=>{if(v)d.after=v;else delete d.after;h.changed();})),el('div',{className:'chips'},el('button',{textContent:'Take step '+(di+1)+' out',onclick:()=>{if(S.pick===d)S.pick=null;t.does.splice(di,1);h.changed();}})));});
      out.push(el('div',{className:'chips',css:'margin-bottom:12px'},el('button',{textContent:'Add a step',onclick:()=>{t.does.push({act:'say',text:'Something happens.'});h.changed();}}),el('button',{textContent:'Remove all of this',onclick:()=>{S.pick=null;T.splice(ti,1);h.changed();}})));});
    out.push(el('div',{className:'chips'},add.map(([words,start])=>el('button',{textContent:words,onclick:()=>{T.push(Object.assign({id:'t'+Math.random().toString(36).slice(2,7),name:'',does:[{act:'say',text:'Something happens.'}]},start));h.changed();}}))));return out;}
  function panel(){const m=M(),out=[el('h2',{textContent:'Draw rooms'})],asc=h.asc&&h.asc();
    if(asc&&!D.has(m))out.push(el('p',{className:'small',css:'border:1px solid var(--line);border-radius:8px;padding:8px 10px',textContent:'A new Ascension map. 1: draw a room here, corner by corner. 2: pick Start and click inside it. 3: pick Things and add monsters, crystals and a rift to end at. 4: press Play. The Check tab says what is still missing.'}));
    const set=mode=>()=>{S.mode=mode;S.path=[];S.drag=null;h.repanel();};
    out.push(el('div',{className:'chips'},[['draw','Draw'],['shape','Shapes'],['change','Change'],['split','Split']].map(([k,t])=>el('button',{className:S.mode===k?'on':'',textContent:t,onclick:set(k)}))),el('p',{className:'small',textContent:HELP[S.mode]}));
    const heights=()=>[h.field('New room: floor height, in steps',h.number(S.floor,-400,400,v=>{S.floor=v;if(S.ceiling<=v)S.ceiling=v+10;h.repanel();})),h.field('New room: ceiling height, in steps',h.number(S.ceiling,-399,800,v=>{S.ceiling=Math.max(S.floor+1,v);h.repanel();}))];
    const floors=(now,f)=>el('div',{className:'chips'},m.surfaces.slice(0,24).map((q,k)=>k&&!q.blocks?el('button',{className:k===now?'on':'',onclick:()=>f(k)},el('span',{className:'dot',css:'background:'+(h.colour(m,k)||'#777')}),h.pretty(String(q.name).toLowerCase())):null));
    if(S.mode==='draw'){out.push(el('label',{textContent:'Floor'}),floors(h.surf(),k=>{h.setSurf(k);h.repanel();}),...heights());if(S.path.length)out.push(el('div',{className:'chips'},el('button',{textContent:'Close the room (Enter)',onclick:close}),el('button',{textContent:'Take back a corner',onclick:()=>{S.path.pop();h.repanel();}}),el('button',{textContent:'Start again (Esc)',onclick:()=>{S.path=[];h.repanel();}})));}
    if(S.mode==='shape'){out.push(el('div',{className:'chips'},[['square','Square'],['round','Round'],['corridor','Corridor']].map(([k,t])=>el('button',{className:S.kind===k?'on':'',textContent:t,onclick:()=>{S.kind=k;h.repanel();}}))),h.field(S.kind==='round'?'Across, in squares':'Wide, in squares',h.number(S.w,1,64,v=>{S.w=v;h.repanel();})));
      if(S.kind==='square')out.push(h.field('Deep, in squares',h.number(S.d,1,64,v=>{S.d=v;h.repanel();})));out.push(el('label',{textContent:'Floor'}),floors(h.surf(),k=>{h.setSurf(k);h.repanel();}),...heights());}
    if(S.mode==='split'&&S.path.length)out.push(el('div',{className:'chips'},el('button',{textContent:'Start again (Esc)',onclick:()=>{S.path=[];h.repanel();}})));
    const r=D.has(m)&&m.drawn.rooms[S.room];
    if(r){const put=(k,v)=>{r[k]=v;h.changed();},secA=[],secB=[],secC=[];secA.push(h.field('Name',h.words(r.name||'',v=>{if(v.trim())r.name=v.trim().slice(0,60);else delete r.name;h.changed();})),
        h.field('Floor height, in steps',h.number(r.floor,-400,400,v=>{r.floor=v;if(r.ceiling<=v)r.ceiling=v+1;h.changed();})),h.field('Ceiling height, in steps',h.number(r.ceiling,-399,800,v=>put('ceiling',Math.max(r.floor+1,v)))),
        el('p',{className:'small',textContent:'A step is '+(m.step*100).toFixed(0)+' cm. The room is '+((r.ceiling-r.floor)*m.step).toFixed(2)+' m high.'}),el('label',{textContent:'Floor'}),floors(r.surface,k=>put('surface',k)),
        el('div',{className:'chips',css:'margin-top:10px'},el('button',{textContent:'Raise one step',onclick:()=>{r.floor++;r.ceiling++;h.changed();}}),el('button',{textContent:'Lower one step',onclick:()=>{r.floor--;r.ceiling--;h.changed();}}),el('button',{textContent:'Delete this room',onclick:()=>{D.deleteRoom(m,S.room);clear();h.changed();}})));
      /* how a game treats the room: its light, what is above it, whether it moves, and what walking into it sets off */
      const opt=(k,v)=>{if(v===''||v==null||v===false)delete r[k];else r[k]=v;h.changed();},pics=[['','Brick'],['KOVEN','Brick with a row of oven mouths'],['KCARVE','Carved stone']];
      secB.push(h.field('Light, 0 dark to 255 bright',h.number(r.light??176,0,255,v=>opt('light',v))),
        h.field('Light effect',h.choice([['','Steady'],['flicker','Flicker'],['pulse','Pulse'],['strobe','Strobe'],['blink','Blink']],r.glow||'',v=>opt('glow',v))),
        h.field('Above it',h.choice([['','A ceiling'],['sky','Open sky']],r.sky?'sky':'',v=>opt('sky',v==='sky'))),h.field('Walls',h.choice(pics,r.wall||'',v=>opt('wall',v))),
        h.field('Moves',h.choice([['','Stays still'],['door','Door'],['lift','Lift'],['crusher','Crusher']],D.MOVES.includes(r.moves)?r.moves:'',v=>{if(v==='lift'&&!(r.low<r.floor))r.low=r.floor-4;opt('moves',v);})));
      if(r.moves==='lift')secB.push(h.field('Lift: its lowest floor, in steps',h.number(r.low??r.floor-4,-400,r.floor-1,v=>opt('low',v))));
      if(r.moves==='door')secB.push(h.field('It looks like',h.choice([['','A door'],['hidden','The wall round it (a secret door)']],r.hidden?'hidden':'',v=>opt('hidden',v==='hidden'))),h.field('It opens',h.choice([['','When someone uses it'],['held','Only when something opens it']],r.held?'held':'',v=>opt('held',v==='held'))),h.field('It needs',h.choice([['','Nothing'],['red','The red ward-stone'],['yellow','The yellow ward-stone'],['blue','The blue ward-stone']],r.key||'',v=>opt('key',v))),el('p',{className:'small',textContent:'Draw a door as it stands open. The game shuts it at the start.'}));
      secB.push(h.field('Secret',h.choice([['','No'],['yes','Yes: finding it counts']],r.secret?'yes':'',v=>opt('secret',v==='yes'))));
      const mine=(m.drawn.triggers||[]).filter(t=>t.when==='enter'&&t.room===r.id).length;secC.push(el('p',{className:'small',textContent:'What happens when someone walks into this room.'}),...happens(m,t=>t.when==='enter'&&t.room===r.id,[['Add something',{when:'enter',room:r.id}]]).slice(1));
      /* one room, three pages: its shape, how the game treats it, and what walking into it sets off */
      const sec=['shape','game','happens'].includes(S.sec)?S.sec:'shape';
      out.push(el('h2',{textContent:r.name||'Drawn room '+(S.room+1)}),el('div',{className:'chips'},[['shape','Shape'],['game','In the game'],['happens','What happens'+(mine?' ('+mine+')':'')]].map(([k,t])=>el('button',{className:sec===k?'on':'',textContent:t,onclick:()=>{S.sec=k;S.pick=null;h.repanel();}}))),...({shape:secA,game:secB,happens:secC})[sec]);}
    else if(D.has(m)&&S.mode==='change'&&!S.side&&S.point<0){const md=m.drawn.mood||{},put=(k,v)=>{const q=m.drawn.mood||(m.drawn.mood={});if(v===''||v===false)delete q[k];else q[k]=v;if(!Object.keys(q).length)delete m.drawn.mood;h.changed();};
      out.push(...happens(m,t=>t.when!=='enter',[['When a thing is used',{when:'use',thing:''}],['When a thing is taken',{when:'take',thing:''}],['When a group is beaten',{when:'clear',group:''}]]),el('p',{className:'small',textContent:'Things and groups get their names in the Select tool. Click a room to see what walking into it sets off.'}),
        el('h2',{textContent:'The air'}),h.field('Storm overhead',h.choice([['','No'],['yes','Yes: lightning under the open sky']],md.storm?'yes':'',v=>put('storm',v==='yes'))),h.field('Fog colour, as #rrggbb (empty: the usual)',h.words(md.fog||'',v=>{v=v.trim();if(v&&!/^#[0-9a-f]{6}$/i.test(v))return h.toast('A colour looks like #2a1410.');put('fog',v);})));}
    if(S.side&&D.has(m)){const Sd=D.sides(m),{a,b}=S.side,now=Sd.kind(a,b),two=Sd.list.filter(s=>D.key(s.a,s.b)===D.key(a,b)).length>1;
      if(two||Sd.list.some(s=>D.key(s.a,s.b)===D.key(a,b))){out.push(el('h2',{textContent:'This side'}),el('div',{className:'chips'},[['wall','Wall'],['open','Open'],['door','Door'],['rail','Railing']].map(([k,t])=>el('button',{className:now===k?'on':'',textContent:t,onclick:()=>{D.setWall(m,a,b,k);h.changed();}}))),
          ...(now==='door'&&two&&h.asc&&h.asc()?[el('p',{className:'small',textContent:'In Ascension this is a door that opens when used. For a gate that only a lever opens, a locked door or a secret door, draw a thin room instead and set it to move as a door.'})]:[]),
          el('p',{className:'small',textContent:two?'It stands between two drawn rooms.':'Nothing is drawn beyond it. Open or Door lets onto the squares beside it, where it runs along their edge.'}),
          el('div',{className:'chips'},el('button',{textContent:'Add a corner in the middle',onclick:()=>{const p=m.drawn.points,k=D.addCorner(m,a,b,(p[a][0]+p[b][0])/2,(p[a][1]+p[b][1])/2);if(k>=0){clear();S.point=k;S.mode='change';h.changed();}}})));}}
    if(S.point>=0&&D.has(m)&&m.drawn.points[S.point]){const p=m.drawn.points[S.point];out.push(el('h2',{textContent:'Corner'}),el('p',{className:'small',textContent:'At '+(+p[0].toFixed(2))+', '+(+(m.size[1]-p[1]).toFixed(2))+'. Drag it to move it.'}),
        el('div',{className:'chips'},el('button',{textContent:'Take this corner out',onclick:()=>{key('delete');}})));}
    if(D.has(m)&&h.play&&!(h.asc&&h.asc()))out.push(el('div',{className:'chips',css:'margin-top:12px'},el('button',{textContent:'Play this map in Ascension',onclick:()=>h.play()})));
    if(h.asc&&h.asc())out.push(el('p',{className:'small',textContent:'One square is 2 metres. A corridor wants 2 squares across or more; a hall, 10 or more. The player runs about 9 squares a second.'}));
    out.push(el('p',{className:'small',textContent:'Corners land on half squares. Hold Shift for fine steps.'+(D.has(m)?' '+m.drawn.rooms.length+' drawn room'+(m.drawn.rooms.length===1?'':'s')+' on this map.':'')}));
    return out;}
  return {heights(f,c){S.floor=f;S.ceiling=c;},down,drag,up,key,paint,panel,reset,get state(){return S;},set mode(v){if(HELP[v]){S.mode=v;S.path=[];}},close};}
root.RabDrawTool={create};
})(window);
