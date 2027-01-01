/* The Rabblings "How it plays" panel, shared by the party games: a slider from Classic (the game exactly as it was made)
   to the full Rabblings Engine, one row per option (its classic way and its Rabblings way), and a difficulty row.
   Classic changes nothing, and nothing is on until the player chooses it.
   RabOptions.create({key, opts:[{k,name,c,r,why}], difficulty:{levels:{k:{name,why}}, order:[k], start:'classic'},
                      onChange(set, changedKey)}) -> {set, draw(box), level()}   (set is kept in this browser under key) */
(function(root){
'use strict';
function create(cfg){
  const opts=cfg.opts||[],D=cfg.difficulty;
  let set=(()=>{try{const v=JSON.parse(localStorage.getItem(cfg.key)||'null');if(v&&typeof v==='object')return v;}catch(e){}return {};})();
  for(const o of opts)if(set[o.k]!=='c'&&set[o.k]!=='r')set[o.k]=o.start==='r'?'r':'c';   /* nothing kept yet: the side the option starts on */
  if(D&&!D.levels[set.diff])set.diff=D.start||'classic';
  const save=()=>{try{localStorage.setItem(cfg.key,JSON.stringify(set));}catch(e){}};
  const change=k=>{save();if(cfg.onChange)cfg.onChange(set,k);};
  // the slider reads as a level only when the chosen ways are a prefix of the list
  const SL=opts.filter(o=>o.slider!==false);   /* an option with slider:false (e.g. historical markings) is only ever the player's own choice, never moved by the slider */
  const level=()=>{let n=0;for(const o of SL){if(set[o.k]==='r')n++;else break;}return SL.every((o,i)=>(i<n)===(set[o.k]==='r'))?n:null;};
  const text=()=>(level()===null?'Your own mix. ':'')+opts.map(o=>o.name+': '+(set[o.k]==='r'?o.r:o.c)).join(' \u00b7 ');
  function draw(box){if(!box)return;box.innerHTML='';box.classList.add('rab-opts');
    const ends=document.createElement('div');ends.className='rab-ends';ends.innerHTML='<span>Classic</span><span>Full Rabblings Engine</span>';
    const r=document.createElement('input');r.type='range';r.min=0;r.max=SL.length;r.step=1;r.setAttribute('aria-label','How it plays, from Classic to the full Rabblings Engine');
    const n=level();r.value=n===null?SL.filter(o=>set[o.k]==='r').length:n;
    const now=document.createElement('div');now.className='rab-now';now.textContent=text();
    r.oninput=()=>{SL.forEach((o,i)=>{set[o.k]=i<+r.value?'r':'c';});change(null);draw(box);};
    box.append(ends,r,now);
    if(D){const h=document.createElement('h4');h.textContent='Difficulty';const w=document.createElement('div');w.className='rab-why';w.textContent=D.levels[set.diff].why;
      const row=document.createElement('div');row.className='rab-row';
      for(const k of D.order){const b=document.createElement('button');b.textContent=D.levels[k].name;b.className=set.diff===k?'on':'';b.onclick=()=>{set.diff=k;change('diff');draw(box);};row.appendChild(b);}
      box.append(h,w,row);}
    for(const o of opts){const h=document.createElement('h4');h.textContent=o.name;const w=document.createElement('div');w.className='rab-why';w.textContent=o.why;
      const row=document.createElement('div');row.className='rab-row';
      for(const [v,l] of [['c','Classic: '+o.c],['r','Rabblings: '+o.r]]){const b=document.createElement('button');b.textContent=l;b.title=o.why||'';b.className=set[o.k]===v?'on':'';
        b.onclick=()=>{set[o.k]=v;change(o.k);draw(box);};row.appendChild(b);}
      box.append(h,w,row);}}
  return {get set(){return set;},draw,level};}
/* A game's Classic / Rabblings options, kept and put into effect: RabOptions.game(game, opts, apply) -> {set, get(k), choose(k, 'c'|'r'), level(), mode(), all('c'|'r'), opts}
   opts as for create; apply(set, changedKey) is called once at once and again on every change, so the game only has to
   do what each setting says. An option starts on Classic unless it says start:'r' (new graphics start on: the engine
   owner's decision of 27 December 2026); what the player has chosen is kept either way. The panel that shows them (create's draw) is opened by the game. */
function game(name,opts,apply){const P=create({key:'rabblings.'+name+'.how',opts,onChange:(s,k)=>{if(apply)apply(s,k);}});
  if(apply)try{apply(P.set,null);}catch(e){console.error(e);}
  return {opts,get set(){return P.set;},get:k=>P.set[k]==='r',choose(k,v){if(!opts.some(o=>o.k===k)||(v!=='c'&&v!=='r'))return false;P.set[k]=v;try{localStorage.setItem('rabblings.'+name+'.how',JSON.stringify(P.set));}catch(e){}if(apply)apply(P.set,k);return true;},level:P.level,draw:P.draw,
    /* the two ends at once, for the loading screen's Original / Rabblings toggle */
    mode(){const L=opts.filter(o=>o.slider!==false),n=L.filter(o=>P.set[o.k]==='r').length;return n===0?'c':n===L.length?'r':'mix';},all(v){for(const o of opts)if(o.slider!==false)this.choose(o.k,v);}};}
/* The same two ends for a game whose options are not set up until it starts: RabOptions.ends(game, keys) -> {mode(), set('c'|'r')}
   reads and writes the same kept settings as RabOptions.game(game, ...), which picks them up when the game starts. */
function ends(name,keys){const key='rabblings.'+name+'.how',read=()=>{try{const v=JSON.parse(localStorage.getItem(key)||'null');if(v&&typeof v==='object')return v;}catch(e){}return {};};
  return {mode(){const s=read(),n=keys.filter(k=>s[k]==='r').length;return n===0?'c':n===keys.length?'r':'mix';},
    set(v){if(v!=='c'&&v!=='r')return;const s=read();for(const k of keys)s[k]=v;try{localStorage.setItem(key,JSON.stringify(s));}catch(e){}}};}
/* One settings key per game: RabOptions.store(game, legacyKeys) -> {get(name, fallback), set(name, value) -> kept or not, all()}
   kept under "rabblings.<game>.settings". Older keys a game used before are read once and folded in. */
function store(game,legacy){const key='rabblings.'+game+'.settings',read=()=>{try{const x=JSON.parse(localStorage.getItem(key)||'null');return x&&typeof x==='object'?x:null;}catch(e){return null;}};let v=read()||{};
  if(legacy&&!v._moved){for(const [name,old] of Object.entries(legacy)){try{const raw=localStorage.getItem(old);if(raw!=null&&!(name in v)){let x;try{x=JSON.parse(raw);}catch(e){x=raw;}v[name]=x;}}catch(e){}}
    v._moved=1;try{localStorage.setItem(key,JSON.stringify(v));}catch(e){}}
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(v));return true;}catch(e){return false;}};
  /* several parts of a page may each open the same game's settings: what another one kept meanwhile is taken in before writing.
     set says whether the browser kept it (false: its storage is full or switched off), for a game to tell the player */
  return {key,get:(n,f)=>n in v?v[n]:f,set:(n,x)=>{v={...v,...read(),[n]:x};return save();},all:()=>Object.assign({},v)};}
root.RabOptions={create,store,game,ends};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RabOptions;
})(typeof window!=='undefined'?window:globalThis);
