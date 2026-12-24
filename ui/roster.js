/* The Rabblings hero roster: one screen, shared by every party game (Star Trail now, Blade of Destiny and Riva next).
   It shows the game's ready-made heroes and the player's own (kept in this browser), lets the player filter, inspect,
   create, rename, re-portrait, delete their own heroes and line up a party of up to six in the order it will have in
   the game. Everything game-specific comes from an adapter:
     adapter = {game, gameName, classes:[{id,name}], ready():[hero], create({classId,female,god,name}) -> hero,
       gods:[name], describe(h) -> {class, sex, level}, attributes(h) -> [{key,label,group:'good'|'bad',value}],
       derived(h) -> [[label,value]], skills(h) -> [[group,[[name,value]]]], figure(h) -> canvas|null,
       portrait(h) -> canvas|null, portraitCount, canSwap(h,a,b) -> true|'reason', swap(h,a,b),
       canLevel(h), levelUp(h,{attribute,negatives}|null) -> log|null, level:'novice'|'advanced',
       begin(party), back()}
   Rules (Lucas, 23 Dec): ready-made heroes can't be deleted, only left out; deleting your own asks first; new races and
   classes come only from mods (YAML), never from a button here; imported portraits are the player's own pictures.
   In Advanced the arrows beside an attribute do what the original's manual creation does: they move the rolls
   between attributes (swap with the next higher / lower roll of the same kind), for a new hero that has not played;
   when a hero can rise a level they place the level's points (one good quality up, two bad ones down).
     optional: check(hero) -> a clean copy of a hero that came from outside, or throws with a plain reason
   Heroes can be kept outside the browser: "Save my heroes to a file" writes them all (or one, from its sheet) to a
   .rabheroes file, and "Load heroes from a file" adds the ones in a file to this browser's.
   RabRoster.open(container, adapter) ; RabRoster.pack(entries) -> text ; RabRoster.unpack(text, adapter) -> {heroes, left} */
(function(root){
'use strict';
const KEY='rabblings-heroes',MAX=6;
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function store(){try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&Array.isArray(v.heroes))return v;}catch(e){}return {heroes:[]};}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));return true;}catch(e){return false;}}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone=h=>JSON.parse(JSON.stringify(h));
// a picture the player chose, made into a small square portrait (kept as a data URL with the hero)
function importPortrait(file,size){return new Promise((ok,no)=>{const r=new FileReader();r.onerror=()=>no(new Error('could not read the picture'));
  r.onload=()=>{const im=new Image();im.onerror=()=>no(new Error('not a picture this browser can show'));
    im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');g.imageSmoothingEnabled=im.width>size*2;
      const s=Math.min(im.width,im.height);g.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,size,size);ok(c.toDataURL('image/png'));};
    im.src=r.result;};r.readAsDataURL(file);});}

// ---------- heroes as a file ----------
const FORMAT='rabblings-heroes',MAX_FILE=4*1024*1024,MAX_HEROES=200;
function pack(entries){return JSON.stringify({format:FORMAT,version:1,saved:new Date().toISOString(),heroes:entries.map(e=>({id:e.id,game:e.game,made:e.made,hero:e.hero}))},null,1);}
// a file is somebody's text, not to be trusted: every hero goes through the game's own check, and a portrait may only
// be a small picture held in the file itself. left: how many were passed over, and why
function unpack(text,A){let d;try{d=JSON.parse(text);}catch(e){throw new Error('This is not a heroes file, or it is damaged.');}
  if(!d||d.format!==FORMAT||!Array.isArray(d.heroes))throw new Error('This is not a heroes file saved from here.');
  if(!(d.version<=1))throw new Error('This file was saved by a newer version of the engine.');
  if(d.heroes.length>MAX_HEROES)throw new Error('There are more than '+MAX_HEROES+' heroes in this file.');
  const heroes=[],left=[];
  for(const e of d.heroes){const n=e&&e.hero&&typeof e.hero.name==='string'?e.hero.name.slice(0,24):'A hero';
    if(!e||!e.hero||typeof e.hero!=='object'){left.push(n+' is damaged');continue;}
    if(e.game!==A.game){left.push(n+' was made in another game');continue;}
    try{const h=A.check?A.check(clone(e.hero)):clone(e.hero),p=e.hero.portraitImage;delete h.portraitImage;
      if(typeof p==='string'&&p.length<200000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p))h.portraitImage=p;
      heroes.push({id:typeof e.id==='string'&&/^[a-z0-9]{6,30}$/i.test(e.id)?e.id:uid(),game:A.game,made:typeof e.made==='string'?e.made.slice(0,30):'',hero:h});}
    catch(err){left.push(n+': '+err.message);}}
  return {heroes,left};}
// two records of one hero are the same when what they hold is, in whatever order
const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v,same=(a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
function download(name,text){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);}
const fileName=t=>(String(t).replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'hero')+'.rabheroes';

function open(box,A){   // box: the element the roster fills (it adds its own inner .ros)
  const st=store();
  const ready=A.ready().map((h,i)=>({id:'ready-'+i,ready:true,game:A.game,hero:h}));
  const own=()=>st.heroes.filter(e=>e&&e.hero);
  const all=()=>ready.concat(own());
  let filt={src:'all',made:'all',classes:new Set()},sel=null,party=[],pend=null,confirmDel=null,lv=null,showSkills=false,editing=false,note='';
  const shown=()=>all().filter(e=>(filt.src==='all'||(filt.src==='ready')===!!e.ready)&&(filt.made==='all'||e.game===filt.made)&&(!filt.classes.size||filt.classes.has(e.hero.class)));
  const byId=id=>all().find(e=>e.id===id);
  const inParty=id=>party.includes(id);
  const persist=()=>{if(!save(st))note='Your heroes could not be saved in this browser (storage is full or switched off).';};
  const host=box;host.innerHTML='';box=document.createElement('div');box.className='ros';host.appendChild(box);
  const games=[...new Set(all().map(e=>e.game))];
  function picOf(e){if(e.hero.portraitImage){const im=new Image();im.src=e.hero.portraitImage;im.className='ros-pimg';return im;}return A.portrait(e.hero);}
  function draw(){
    const list=shown();if(sel&&!byId(sel))sel=null;if(!sel&&list.length)sel=list[0].id;
    const e=sel&&byId(sel),h=e&&e.hero;
    let html='<div class="ros-top"><div class="ros-file"><span><button class="ros-out"'+(own().length?'':' disabled')+'>Save my heroes to a file</button><label class="ros-in" tabindex="0">Load heroes from a file<input type="file" accept=".rabheroes,.json,application/json" hidden></label></span>'+
      '<small>Your own heroes are kept in this browser only. A file keeps them safe, or takes them to another device.</small></div><h2>Choose your heroes</h2><div class="ros-chips">'+
      [['all','All'],['ready','Ready-made'],['own','Yours']].map(([k,l])=>'<button data-src="'+k+'" class="'+(filt.src===k?'on':'')+'">'+l+'</button>').join('')+
      (games.length>1?' <select class="ros-made"><option value="all">Made in: any game</option>'+games.map(g=>'<option value="'+esc(g)+'"'+(filt.made===g?' selected':'')+'>Made in '+esc(g===A.game?A.gameName:g)+'</option>').join('')+'</select>':'')+
      '</div><div class="ros-chips ros-cls"><button data-cls="all" class="'+(filt.classes.size?'':'on')+'">All classes</button>'+
      A.classes.map(c=>'<button data-cls="'+c.id+'" class="'+(filt.classes.has(c.id)?'on':'')+'">'+esc(c.name)+'</button>').join('')+
      '<span class="ros-note">More races and classes come from mods</span></div></div>';
    html+='<div class="ros-mid"><div class="ros-list">'+(list.length?list.map(x=>{const d=A.describe(x.hero);
        return '<button class="ros-item'+(x.id===sel?' on':'')+'" data-id="'+esc(x.id)+'"><span class="ros-pic" data-pic="'+esc(x.id)+'"></span><span><b>'+esc(x.hero.name)+'</b><small>'+esc(d.class)+' \u00b7 level '+d.level+(x.ready?' \u00b7 ready-made':'')+'</small></span>'+(inParty(x.id)?'<i>in party</i>':'')+'</button>';}).join(''):'<p class="ros-empty">No heroes match. Change the filters, or create one.</p>')+
      '<button class="ros-new">+ Create a new hero</button>'+'</div>';
    html+='<div class="ros-sheet">'+(pend?newHeroForm():h?sheet(e):'<p class="ros-empty">Pick a hero on the left.</p>')+'</div></div>';
    html+='<div class="ros-bottom"><h3>Your party, as it will look in the game <small>('+party.length+'/'+MAX+')</small></h3><div class="ros-bar">'+
      [...Array(MAX)].map((_,i)=>{const p=party[i]&&byId(party[i]);if(!p)return '<div class="ros-slot empty"></div>';const x=p.hero;
        const lf=x.lifeMax?Math.max(0,Math.min(1,x.life/x.lifeMax)):0,as=x.astralMax?Math.max(0,Math.min(1,x.astral/x.astralMax)):0;
        return '<div class="ros-slot"><span class="ros-pic" data-pic="'+esc(p.id)+'"></span><span class="ros-bars"><i style="height:'+Math.round(lf*100)+'%"></i>'+(x.astralMax?'<i class="a" style="height:'+Math.round(as*100)+'%"></i>':'')+'</span>'+
          '<b>'+esc(x.name)+'</b><span class="ros-mv"><button data-mv="'+i+'" data-d="-1" title="Move left"'+(i?'':' disabled')+'>\u25c0</button><button data-out="'+i+'" title="Take out of party">\u00d7</button><button data-mv="'+i+'" data-d="1" title="Move right"'+(i<party.length-1?'':' disabled')+'>\u25b6</button></span></div>';}).join('')+
      '</div><div class="ros-go">'+(note?'<span class="ros-warn">'+esc(note)+'</span>':'')+'<button class="ros-back">Back</button><button class="ros-begin"'+(party.length?'':' disabled')+'>Begin</button></div></div>';
    box.innerHTML=html;note='';
    box.querySelectorAll('[data-pic]').forEach(s=>{const x=byId(s.dataset.pic);const c=x&&picOf(x);if(c)s.appendChild(c);});
    const fig=box.querySelector('.ros-fig');if(fig&&h){const c=A.figure(h);if(c)fig.appendChild(c);}
    const big=box.querySelector('.ros-port');if(big&&h){const c=picOf(e);if(c)big.appendChild(c);}
    wire(e);}
  function attrRows(e,group){const h=e.hero,adv=A.level==='advanced',swap=adv&&!e.ready&&!h.played&&(h.level||1)===1&&!(h.experience>0),lev=adv&&lv;
    return A.attributes(h).filter(a=>a.group===group).map(a=>{let v=a.value,mark='';
        if(lev){if(group==='good'&&lv.attribute===a.key){v+=1;mark=' up';}if(group==='bad'&&lv.negatives.includes(a.key)){v-=1;mark=' down';}}
        const arrows=swap||lev;
        return '<div class="ros-at'+mark+'"><span>'+esc(a.label)+'</span>'+(arrows?'<button data-at="'+a.key+'" data-g="'+group+'" data-d="-1">\u25c0</button>':'')+'<b>'+v+'</b>'+(arrows?'<button data-at="'+a.key+'" data-g="'+group+'" data-d="1">\u25b6</button>':'')+'</div>';}).join('');}
  function sheet(e){const h=e.hero,d=A.describe(h),list=shown(),i=list.findIndex(x=>x.id===e.id);
    const adv=A.level==='advanced',canLv=A.canLevel(h);
    let s='<div class="ros-head"><button class="ros-prev" title="Previous hero"'+(i>0?'':' disabled')+'>\u25c0</button><div><h3>'+(editing?'<input class="ros-name" maxlength="15" value="'+esc(h.name)+'">':esc(h.name))+'</h3><small>'+esc(d.class)+' \u00b7 '+esc(d.sex)+' \u00b7 level '+d.level+' \u00b7 '+(e.ready?'ready-made':'made in '+esc(e.game===A.game?A.gameName:e.game))+'</small></div>'+
      '<button class="ros-next" title="Next hero"'+(i>=0&&i<list.length-1?'':' disabled')+'>\u25b6</button>'+
      '<span class="ros-lvl"><button data-lvl="novice" class="'+(adv?'':'on')+'">Novice</button><button data-lvl="advanced" class="'+(adv?'on':'')+'">Advanced</button></span></div>';
    s+='<div class="ros-body"><div class="ros-art"><div class="ros-fig"></div><div class="ros-portrow">'+(e.ready?'':'<button class="ros-pp" data-d="-1" title="Previous portrait">\u25c0</button>')+'<span class="ros-port"></span>'+(e.ready?'':'<button class="ros-pp" data-d="1" title="Next portrait">\u25b6</button>')+'</div>'+
      (e.ready?'':'<label class="ros-imp">Import a portrait<input type="file" accept="image/*" hidden></label>'+(h.portraitImage?'<button class="ros-unimp">Use the game\'s portraits</button>':''))+'</div>';
    const swapNote=adv&&!e.ready&&!h.played&&(h.level||1)===1?'Use the arrows to move the rolls between qualities, as the original\'s own creation lets you.':'';
    const lvNote=lv?('Points to place: '+(lv.attribute?0:1)+' good, '+(2-lv.negatives.length)+' bad'):'';
    s+='<div class="ros-stats">'+((swapNote||lvNote)?'<p class="ros-hint">'+esc(lvNote||swapNote)+'</p>':'')+'<div class="ros-cols"><div><h4>Good qualities</h4>'+attrRows(e,'good')+'</div><div><h4>Bad qualities</h4>'+attrRows(e,'bad')+'</div></div>'+
      '<div class="ros-der">'+A.derived(h).map(([k,v])=>'<span>'+esc(k)+' <b>'+esc(v)+'</b></span>').join('')+'</div>';
    if(canLv)s+='<div class="ros-row">'+(adv?(lv?'<button class="ros-rise go"'+(lv.attribute&&lv.negatives.length===2?'':' disabled')+'>Rise to level '+((h.level||1)+1)+'</button><button class="ros-cancel">Cancel</button>':'<button class="ros-place go">Place the points for level '+((h.level||1)+1)+'</button>'):'<button class="ros-rise go">Rise to level '+((h.level||1)+1)+'</button>')+'</div>';
    if(showSkills)s+='<div class="ros-skills">'+A.skills(h).map(([g,rows])=>'<div><h4>'+esc(g)+'</h4>'+rows.map(([n,v])=>'<span>'+esc(n)+' <b>'+v+'</b></span>').join('')+'</div>').join('')+'</div>';
    s+='</div></div><div class="ros-row ros-acts"><button class="ros-sk">'+(showSkills?'Hide skills and spells':'Skills and spells')+'</button>'+
      (e.ready?'':editing?'<button class="ros-nameok">Keep the name</button>':'<button class="ros-edit">Edit name</button>')+
      (inParty(e.id)?'<button class="ros-take">Take out of party</button>':'<button class="ros-add go"'+(party.length>=MAX?' disabled title="The party is full"':'')+'>Add to party</button>')+
      (e.ready?'':'<button class="ros-one">Save to a file</button>')+
      (e.ready?'':confirmDel===e.id?'<span class="ros-warn">Delete '+esc(h.name)+' for good?</span><button class="ros-delyes">Delete</button><button class="ros-delno">Keep</button>':'<button class="ros-del">Delete</button>')+'</div>';
    return s;}
  function newHeroForm(){const p=pend;
    return '<div class="ros-head"><div><h3>A new hero</h3><small>Rolled with the game\'s own rules</small></div></div><div class="ros-row ros-form">'+
      '<label>Class <select class="nf-cls">'+A.classes.map(c=>'<option value="'+c.id+'"'+(p.classId===c.id?' selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>'+
      '<label>Sex <select class="nf-sex"><option value="0"'+(p.female?'':' selected')+'>Male</option><option value="1"'+(p.female?' selected':'')+'>Female</option></select></label>'+
      '<label>God <select class="nf-god">'+A.gods.map((g,i)=>'<option value="'+(i+1)+'"'+(p.god===i+1?' selected':'')+'>'+esc(g)+'</option>').join('')+'</select></label>'+
      '<label>Name <input class="nf-name" maxlength="15" value="'+esc(p.name||'')+'"></label></div>'+
      (p.hero?'<div class="ros-stats"><div class="ros-cols"><div><h4>Good qualities</h4>'+A.attributes(p.hero).filter(a=>a.group==='good').map(a=>'<div class="ros-at"><span>'+esc(a.label)+'</span><b>'+a.value+'</b></div>').join('')+'</div><div><h4>Bad qualities</h4>'+
        A.attributes(p.hero).filter(a=>a.group==='bad').map(a=>'<div class="ros-at"><span>'+esc(a.label)+'</span><b>'+a.value+'</b></div>').join('')+'</div></div><div class="ros-der">'+A.derived(p.hero).map(([k,v])=>'<span>'+esc(k)+' <b>'+esc(v)+'</b></span>').join('')+'</div></div>':'')+
      '<div class="ros-row"><button class="nf-roll">'+(p.hero?'Roll again':'Roll')+'</button>'+(p.hero?'<button class="nf-keep go">Keep this hero</button>':'')+'<button class="nf-cancel">Cancel</button></div>';}
  function wire(e){const q=s=>box.querySelector(s),qa=s=>box.querySelectorAll(s),h=e&&e.hero;
    qa('[data-src]').forEach(b=>b.onclick=()=>{filt.src=b.dataset.src;draw();});
    const mk=q('.ros-made');if(mk)mk.onchange=()=>{filt.made=mk.value;draw();};
    qa('[data-cls]').forEach(b=>b.onclick=()=>{const v=b.dataset.cls;if(v==='all')filt.classes.clear();else{const n=+v;filt.classes.has(n)?filt.classes.delete(n):filt.classes.add(n);}draw();});
    qa('.ros-item').forEach(b=>b.onclick=()=>{sel=b.dataset.id;pend=null;lv=null;confirmDel=null;editing=false;draw();});
    q('.ros-new').onclick=()=>{pend={classId:(A.classes[0]||{}).id,female:false,god:1,name:''};lv=null;draw();};
    q('.ros-out').onclick=()=>{const L=own().filter(x=>x.game===A.game);if(!L.length)return;download(fileName('My '+A.gameName+' heroes'),pack(L));note=L.length+(L.length>1?' heroes':' hero')+' saved to a file. Look in your downloads.';draw();};
    const one=q('.ros-one');if(one)one.onclick=()=>{download(fileName(h.name),pack([e]));note=h.name+' saved to a file. Look in your downloads.';draw();};
    const inn=q('.ros-in');inn.onkeydown=k=>{if(k.key==='Enter'||k.key===' '){k.preventDefault();inn.querySelector('input').click();}};
    inn.querySelector('input').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;
      const plain=h=>{let c=clone(h);try{if(A.check)c=A.check(c);}catch(e){}return {...c,portraitImage:h.portraitImage||0,played:0};};
      try{if(f.size>MAX_FILE)throw new Error('This file is too large to be a heroes file.');const r=unpack(await f.text(),A);let added=0,had=0,last=null;
        for(const x of r.heroes){const mine=st.heroes.find(y=>y&&y.id===x.id);if(mine&&same(plain(mine.hero),plain(x.hero))){had++;last=last||mine.id;continue;}if(mine)x.id=uid();st.heroes.push(x);last=x.id;added++;}
        if(last){sel=last;pend=null;filt={src:'own',made:'all',classes:new Set()};}
        note=[added?added+(added>1?' heroes':' hero')+' added.':'',had?had+(had>1?' were':' was')+' already here.':'',r.left.length?'Left out: '+r.left.slice(0,3).join('; ')+(r.left.length>3?' and '+(r.left.length-3)+' more':'')+'.':''].filter(Boolean).join(' ')||'There are no heroes in this file.';
        if(added){const n=note;persist();if(note===n)note=n;}}
      catch(err){note=err.message;}draw();};
    const list=shown(),i=e?list.findIndex(x=>x.id===e.id):-1;
    const pv=q('.ros-prev');if(pv)pv.onclick=()=>{if(i>0){sel=list[i-1].id;lv=null;editing=false;draw();}};
    const nx=q('.ros-next');if(nx)nx.onclick=()=>{if(i<list.length-1){sel=list[i+1].id;lv=null;editing=false;draw();}};
    qa('[data-lvl]').forEach(b=>b.onclick=()=>{A.level=b.dataset.lvl;lv=null;draw();});
    qa('.ros-pp').forEach(b=>b.onclick=()=>{const n=A.portraitCount||1;h.picture=(((h.picture|0)+ +b.dataset.d)%n+n)%n;delete h.portraitImage;persist();draw();});
    const imp=q('.ros-imp input');if(imp)imp.onchange=async()=>{const f=imp.files[0];if(!f)return;try{h.portraitImage=await importPortrait(f,64);persist();}catch(err){note=err.message;}draw();};
    const un=q('.ros-unimp');if(un)un.onclick=()=>{delete h.portraitImage;persist();draw();};
    qa('[data-at]').forEach(b=>b.onclick=()=>{const key=b.dataset.at,g=b.dataset.g,d=+b.dataset.d;
      if(lv){if(g==='good'){lv.attribute=d>0?key:(lv.attribute===key?null:lv.attribute);}
        else if(d<0){if(!lv.negatives.includes(key)&&lv.negatives.length<2)lv.negatives.push(key);}else lv.negatives=lv.negatives.filter(k=>k!==key);
        draw();return;}
      // swap with the next higher (d>0) or lower (d<0) roll of the same kind
      const at=A.attributes(h).filter(a=>a.group===g),me=at.find(a=>a.key===key);
      const other=at.filter(a=>a.key!==key&&(d>0?a.value>me.value:a.value<me.value)).sort((x,y)=>d>0?x.value-y.value:y.value-x.value)[0];
      if(!other){note='No '+(d>0?'higher':'lower')+' roll to swap with.';draw();return;}
      const ok=A.canSwap(h,key,other.key);if(ok!==true){note=ok;draw();return;}
      A.swap(h,key,other.key);persist();draw();});
    const pl=q('.ros-place');if(pl)pl.onclick=()=>{lv={attribute:null,negatives:[]};draw();};
    const cn=q('.ros-cancel');if(cn)cn.onclick=()=>{lv=null;draw();};
    const rs=q('.ros-rise');if(rs)rs.onclick=()=>{const log=A.levelUp(h,A.level==='advanced'?lv:null);lv=null;if(log)note=log;if(!e.ready)persist();draw();};
    const sk=q('.ros-sk');if(sk)sk.onclick=()=>{showSkills=!showSkills;draw();};
    const ed=q('.ros-edit');if(ed)ed.onclick=()=>{editing=true;draw();const n=q('.ros-name');if(n)n.focus();};
    const nk=q('.ros-nameok');if(nk)nk.onclick=()=>{const n=q('.ros-name').value.trim();if(n){h.name=n;h.alias=n;persist();}editing=false;draw();};
    const ad=q('.ros-add');if(ad)ad.onclick=()=>{if(party.length<MAX&&!inParty(e.id))party.push(e.id);draw();};
    const tk=q('.ros-take');if(tk)tk.onclick=()=>{party=party.filter(x=>x!==e.id);draw();};
    const dl=q('.ros-del');if(dl)dl.onclick=()=>{confirmDel=e.id;draw();};
    const dn=q('.ros-delno');if(dn)dn.onclick=()=>{confirmDel=null;draw();};
    const dy=q('.ros-delyes');if(dy)dy.onclick=()=>{st.heroes=st.heroes.filter(x=>x.id!==e.id);party=party.filter(x=>x!==e.id);confirmDel=null;sel=null;persist();draw();};
    qa('[data-mv]').forEach(b=>b.onclick=()=>{const i=+b.dataset.mv,j=i+ +b.dataset.d;if(j<0||j>=party.length)return;[party[i],party[j]]=[party[j],party[i]];draw();});
    qa('[data-out]').forEach(b=>b.onclick=()=>{party.splice(+b.dataset.out,1);draw();});
    // the new-hero form
    if(pend){const rd=()=>{pend.classId=+q('.nf-cls').value;pend.female=q('.nf-sex').value==='1';pend.god=+q('.nf-god').value;pend.name=q('.nf-name').value.trim();};
      ['.nf-cls','.nf-sex','.nf-god'].forEach(s=>{q(s).onchange=()=>{rd();pend.hero=null;draw();};});
      q('.nf-roll').onclick=()=>{rd();pend.hero=A.create({classId:pend.classId,female:pend.female,god:pend.god,name:pend.name});draw();};
      q('.nf-cancel').onclick=()=>{pend=null;draw();};
      const kp=q('.nf-keep');if(kp)kp.onclick=()=>{rd();const hero=pend.hero;if(pend.name){hero.name=pend.name;hero.alias=pend.name;}
        const ent={id:uid(),game:A.game,made:new Date().toISOString(),hero};st.heroes.push(ent);persist();sel=ent.id;pend=null;filt.src=filt.src==='ready'?'all':filt.src;draw();};}
    q('.ros-back').onclick=()=>A.back();
    q('.ros-begin').onclick=()=>{if(!party.length)return;
      // the game plays with its own copies, so the roster keeps each hero as they were made
      const out=party.map(id=>{const x=byId(id);const c=clone(x.hero);c.from=x.ready?'ready-made':'created';c.rosterId=x.id;return c;});
      for(const id of party){const x=byId(id);if(x&&!x.ready)x.hero.played=true;}persist();A.begin(out);};}
  draw();
  return {redraw:draw,get party(){return party.slice();}};}
root.RabRoster={open,KEY,pack,unpack};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RabRoster;
})(typeof window!=='undefined'?window:globalThis);
