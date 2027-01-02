/* Rabblings Engine: the game's manual, as a tab of the shared menu: the player's own file, found among their game files or chosen by hand, with a search. We never
   ship or keep a manual: it is read here and forgotten. Shared; our own code, over PDF.js (lib/pdf, fetched only when a manual is opened).
     const MAN=RabManual.create({
       found:()=>[{name, read:async()=>bytes}],     the manuals among the player's files (RabManual.pick(names) says which names look like one); [] for none
       subjects:async()=>({sheets, subjects}),      optional, our own list of subjects for a manual that is only pictures of pages: subjects [[printed page, 'Name', 'other
                                                    word', ...]], sheets [{count, first, each}] says on which sheet a printed page lies in a file of so many sheets
       title:'The manual'})
     RabMenu.create({..., manual:box=>MAN.tab(box)})
     MAN.open(page)   the reader at once;   MAN.close()
   RabManual.search(pages, subjects, sheets, words) is the search itself, for tests without a screen. */
(function(root){
'use strict';
/* where the engine lies, from this script's own address */
const base=(()=>{const d=root.document,s=d&&d.currentScript&&d.currentScript.src||'';return /ui\/manual\.js/.test(s)?s.replace(/ui\/manual\.js.*$/,''):'../';})();
const plain=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2018\u2019]/g,"'").replace(/\s+/g,' ').trim();
/* names that look like a manual, the likeliest first */
function pick(names){const mark=n=>{const t=n.toLowerCase();if(!/\.pdf$/.test(t))return -1;let m=1;if(/manual|rule ?_?book|handbook/.test(t))m+=4;if(/guide|instruction|readme/.test(t))m+=2;if(/clue|hint|walk|solution|licen[cs]e|eula|map\b|card/.test(t))m-=1;return m;};
  return names.filter(n=>mark(n)>=0).sort((a,b)=>mark(b)-mark(a)||a.localeCompare(b));}
const sheetOf=(sheets,count,page)=>{const s=(sheets||[]).find(q=>q.count===count);if(!s)return 0;const n=s.first+Math.floor(page/(s.each||1));return n>=1&&n<=count?n:0;};
/* pages: the words of each sheet ('' where there are only pictures) -> [{sheet, page, name, text}], the best first */
function search(pages,subjects,sheets,words){const q=plain(words);if(q.length<2)return [];const out=[],parts=q.split(' ');
  (subjects||[]).forEach(s=>{const all=s.slice(1).map(plain),name=all[0];const hit=name===q?4:name.startsWith(q)?3:parts.every(p=>all.some(a=>a.split(/[ -]/).some(w=>w.startsWith(p))))?(parts.every(p=>name.includes(p))?2:1):0;
    if(hit)out.push({sheet:sheetOf(sheets,pages.length,s[0]),page:s[0],name:String(s[1]),text:'',rank:hit+10});});
  pages.forEach((t,i)=>{const p=plain(t);let at=p.indexOf(q),n=0;while(at>=0&&n<3){out.push({sheet:i+1,page:null,name:'',text:(at>40?'\u2026':'')+p.slice(Math.max(0,at-40),at+q.length+60)+'\u2026',rank:5});n++;at=p.indexOf(q,at+q.length+60);}});
  return out.sort((a,b)=>b.rank-a.rank||a.sheet-b.sheet).slice(0,60);}

function create(c){c=c||{};const doc=root.document,el=(t,text,css)=>{const e=doc.createElement(t);if(text!=null)e.textContent=text;if(css)e.style.cssText=css;return e;},btn=(t,f,label)=>{const b=el('button',t);b.type='button';b.onclick=f;if(label){b.title=label;b.setAttribute('aria-label',label);}return b;};
  let chosen=null,pdf=null,lib=null,texts=null,subj=null,box=null,asked='',view=null,zoom=1,drawn=new Map(),loading=null,back=null;
  const list=()=>{const l=c.found?c.found():[];return chosen?[chosen,...l]:l;};
  let busy=null;/* the opening of a file under way, so that closing the reader ends it */
  async function load(src){if(pdf&&pdf.from===src)return pdf;if(loading)return loading;const mine=loading=(async()=>{if(!lib){const m=await import(base+'lib/pdf/pdf.min.mjs');lib=m.GlobalWorkerOptions?m:root.pdfjsLib;lib.GlobalWorkerOptions.workerSrc=base+'lib/pdf/pdf.worker.min.mjs';}
      if(pdf)pdf.doc.destroy();pdf=null;texts=null;drawn.clear();const task=busy=lib.getDocument({data:await src.read(),isEvalSupported:false,enableXfa:false,disableFontFace:false,useSystemFonts:true,maxImageSize:96e6});let d;try{d=await task.promise;}catch(e){task.destroy();throw e;}finally{if(busy===task)busy=null;}
      pdf={doc:d,from:src,count:d.numPages};if(c.subjects&&!subj)try{subj=await c.subjects();}catch(e){subj=null;}return pdf;})().finally(()=>{if(loading===mine)loading=null;});return mine;}
  async function words(){if(texts)return texts;const t=[];for(let i=1;i<=pdf.count;i++){const p=await pdf.doc.getPage(i),q=await p.getTextContent();t.push(q.items.map(x=>x.str+(x.hasEOL?' ':'')).join(' ').replace(/- +/g,'-'));}return texts=t;}

  /* ---- the reader, over everything ---- */
  function reader(){if(view)return view;const w=el('div',null,'position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;background:#14100c;color:#e8d8b8;font:15px/1.35 Georgia,serif');w.id='rabmanual';w.setAttribute('role','dialog');w.setAttribute('aria-label',c.title||'Manual');
    const css=el('style','#rabmanual button,#rabmanual input{font:inherit;color:#f0dfba;background:#33261a;border:1px solid #8a6a3a;border-radius:8px;min-height:40px;padding:0 12px}#rabmanual button{min-width:40px;cursor:pointer}#rabmanual button:hover{background:#4a3724}#rabmanual .hit{display:block;width:100%;text-align:left;margin:0 0 6px;padding:8px 10px;height:auto}#rabmanual .hit small{display:block;opacity:.8}#rabmanual .hit.on{border-color:#ffcf6a}#rabmanual .sheet{position:relative;margin:10px auto;background:#fff;box-shadow:0 2px 12px #000}#rabmanual .sheet canvas{display:block;width:100%;height:100%}#rabmanual .mark{position:absolute;background:#ffd000;opacity:.4;border-radius:2px;pointer-events:none}#rabmanual .side{width:min(300px,34vw);overflow:auto;padding:10px;border-right:1px solid #5a4528}@media(max-width:700px){#rabmanual .mid{flex-direction:column}#rabmanual .side{width:auto;max-height:34%;border-right:0;border-bottom:1px solid #5a4528}#rabmanual .side:empty{display:none}}');
    const top=el('div',null,'display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px;border-bottom:1px solid #5a4528'),q=el('input',null,'flex:1 1 160px;min-width:0'),where=el('span',null,'min-width:70px;text-align:center'),mid=el('div',null,'flex:1;display:flex;min-height:0'),side=el('div'),pages=el('div',null,'flex:1;overflow:auto;padding:0 10px');
    mid.className='mid';side.className='side';q.type='search';q.placeholder='Search';q.setAttribute('aria-label','Search the manual');
    let timer=0;q.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{asked=q.value;find();},250);};
    top.append(q,btn('\u2212',()=>size(zoom/1.25),'Smaller'),btn('+',()=>size(zoom*1.25),'Larger'),btn('\u25C0',()=>go(now()-1),'Page back'),where,btn('\u25B6',()=>go(now()+1),'Page on'),btn('Close',()=>close()));mid.append(side,pages);w.append(css,top,mid);
    /* keys are the reader's while it is open */
    const key=e=>{if(e.type==='keydown'){if(e.key==='Escape'){e.preventDefault();close();}else if(e.target!==q){if(e.key==='PageDown'||e.key==='ArrowRight'){go(now()+1);e.preventDefault();}if(e.key==='PageUp'||e.key==='ArrowLeft'){go(now()-1);e.preventDefault();}}}e.stopPropagation();};
    for(const k of ['keydown','keyup','keypress'])root.addEventListener(k,key,true);
    pages.onscroll=()=>{tell();show();};const re=()=>layout();root.addEventListener('resize',re);doc.body.appendChild(w);
    return view={w,q,side,pages,where,sheets:[],off(){for(const k of ['keydown','keyup','keypress'])root.removeEventListener(k,key,true);root.removeEventListener('resize',re);w.remove();}};}
  const now=()=>{if(!view)return 1;const t=view.pages.scrollTop+view.pages.clientHeight*.35;let n=1;view.sheets.forEach((s,i)=>{if(s.offsetTop-view.pages.offsetTop<=t)n=i+1;});return n;},tell=()=>{if(view&&pdf)view.where.textContent=now()+' / '+pdf.count;};
  async function layout(){if(!view||!pdf)return;const at=now(),room=Math.max(200,view.pages.clientWidth-24),high=view.pages.clientHeight-20;if(!view.sheets.length){for(let i=1;i<=pdf.count;i++){const s=el('div');s.className='sheet';view.pages.appendChild(s);view.sheets.push(s);}}
    for(let i=0;i<pdf.count;i++){const p=await pdf.doc.getPage(i+1);if(!view)return;const v=p.getViewport({scale:1}),fit=Math.min(room/v.width,Math.max(high/v.height,room/v.width*.55));const s=view.sheets[i];s.k=fit*zoom;s.style.width=v.width*s.k+'px';s.style.height=v.height*s.k+'px';}
    drawn.clear();go(at);show();}
  function size(z){zoom=Math.max(.5,Math.min(5,z));layout();}
  function go(n){if(!view||!pdf)return;n=Math.max(1,Math.min(pdf.count,n));const s=view.sheets[n-1];if(s)view.pages.scrollTop=s.offsetTop-view.pages.offsetTop-6;tell();show();}
  /* only the sheets in sight are drawn, and those far off are let go again: a manual can be very large */
  function show(){if(!view||!pdf)return;const a=view.pages.scrollTop-200,b=a+view.pages.clientHeight+400;view.sheets.forEach((s,i)=>{const y=s.offsetTop-view.pages.offsetTop,near=y<b&&y+s.offsetHeight>a;if(near&&!drawn.has(i))draw(i);else if(!near&&drawn.has(i)&&drawn.get(i)!=='busy'){s.textContent='';drawn.delete(i);}});}
  async function draw(i){const s=view.sheets[i],k=s.k,mine=view;drawn.set(i,'busy');try{const p=await pdf.doc.getPage(i+1),most=Math.sqrt(12e6/(p.view[2]*p.view[3]||1)),v=p.getViewport({scale:Math.min(k*Math.min(2,root.devicePixelRatio||1),most)}),cv=el('canvas');cv.width=v.width|0;cv.height=v.height|0;await p.render({canvasContext:cv.getContext('2d'),viewport:v}).promise;
      if(view!==mine||s.k!==k)return;s.textContent='';s.appendChild(cv);drawn.set(i,'done');if(bare(cv))s.appendChild(el('div','Nothing to show here: an empty page, or a picture too large for a browser.','position:absolute;inset:auto 0 12px;text-align:center;color:#776'));light(i);}catch(e){if(view===mine){s.textContent='This page could not be drawn: '+(e&&e.message||e);s.style.color='#333';drawn.set(i,'done');}}}
  const bare=cv=>{const t=el('canvas');t.width=t.height=32;const x=t.getContext('2d');x.drawImage(cv,0,0,32,32);const d=x.getImageData(0,0,32,32).data;for(let i=0;i<d.length;i+=4)if(d[i]<250||d[i+1]<250||d[i+2]<250)return false;return true;};
  async function light(i){const q=plain(asked),s=view&&view.sheets[i];if(!s)return;s.querySelectorAll('.mark').forEach(m=>m.remove());if(q.length<2)return;const p=await pdf.doc.getPage(i+1),t=await p.getTextContent(),v=p.getViewport({scale:s.k});if(!view||drawn.get(i)!=='done')return;
    for(const x of t.items){const str=plain(x.str);let at=str.indexOf(q);while(at>=0){const m=lib.Util.transform(v.transform,x.transform),h=Math.hypot(m[2],m[3]),W=x.width*s.k,b=el('div');b.className='mark';Object.assign(b.style,{left:m[4]+W*at/str.length+'px',top:m[5]-h+'px',width:W*q.length/str.length+'px',height:h*1.15+'px'});s.appendChild(b);at=str.indexOf(q,at+q.length);}}}
  async function find(){if(!view||!pdf)return;const ask=asked,side=view.side;if(plain(ask).length<2){side.textContent='';layout();for(const i of drawn.keys())light(i);return;}const t=await words();if(!view||ask!==asked)return;const r=search(t,subj&&subj.subjects,subj&&subj.sheets,ask);side.textContent='';
    if(!r.length)side.appendChild(el('div',t.some(x=>x.length>40)?'Nothing found.':'Nothing found. This copy holds only pictures of its pages, so only our list of subjects can be searched.'));
    for(const h of r){const b=btn('',()=>{side.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));b.classList.add('on');if(h.sheet)go(h.sheet);});b.className='hit';b.appendChild(el('span',h.name||'Page '+h.sheet));b.appendChild(el('small',h.name?'Page '+(h.page||'i')+' of the book'+(h.sheet?'':': look for the number at its edge'):h.text));side.appendChild(b);}
    for(const i of drawn.keys())light(i);}
  async function open(page,ask){const src=list()[0];if(!src)return false;back=doc.activeElement;const v=reader();v.where.textContent='Opening';v.q.value=asked=ask||asked;try{await load(src);if(!view){free();return false;}await layout();tell();if(page)go(page);if(asked)await find();return true;}
    catch(e){if(view){v.pages.textContent='This manual could not be opened: '+(e&&e.message||e)+'.';v.where.textContent='';}return false;}}
  function free(){drawn.clear();if(pdf){pdf.doc.destroy();pdf=null;texts=null;}}
  function close(){if(!view)return;view.off();view=null;if(busy){busy.destroy();busy=null;loading=null;}free();if(back&&back.focus)back.focus();}

  /* ---- the tab ---- */
  function tab(b){const l=list(),f=el('input');f.type='file';f.accept='.pdf,application/pdf';f.hidden=true;f.onchange=()=>{const x=f.files[0];f.value='';if(!x)return;chosen={name:x.name,read:async()=>new Uint8Array(await x.arrayBuffer())};b.textContent='';tab(b);open();};
    const row=el('div',null,'display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 12px');
    if(l.length){const q=el('input',null,'flex:1 1 180px;min-width:0;min-height:40px;font:inherit;padding:0 10px;border-radius:8px;border:1px solid #8a6a3a;background:#1c150e;color:inherit');q.type='search';q.placeholder='Search the manual';q.setAttribute('aria-label','Search the manual');q.value=asked;const go=()=>open(0,q.value.trim());q.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')go();};row.append(q,btn('Search',go),btn('Read',()=>{asked='';open();}));b.append(row,el('p','Your own copy: '+l[0].name+'. It stays on this device.'));}
    else b.appendChild(el('p','No manual was found among your game files. Choose your own copy (a PDF); shops such as GOG give one with the game. It stays on this device and is not kept.'));
    b.append(btn(l.length?'Another file':'Choose a file',()=>f.click()),f);}
  return {tab,open,close,get isOpen(){return !!view;},list};}
const api={create,pick,search,sheetOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabManual=api;
})(typeof window!=='undefined'?window:globalThis);
