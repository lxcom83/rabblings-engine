// ---------- Blade of Destiny lab: a hero's sheet (values, things, skills, spells, new level) ----------
// Shares the page's names ($, S, items, texts, T, HT, MT, ...); all rules live in roa1heroes.js and roa1magic.js.
'use strict';
const Sheet={who:null,page:'Things',told:''};
const PLACES=['Head','Arms','Body','Right hand','Left hand','Legs','Feet'],GOODS=[0,1,2,3,4,5,6],POOR=[7,8,9,10,11,12,13];
const className=h=>title(texts[(h.female?593:9)+h.class]);
function showHero(i){if(!S.heroes[i]||BF)return;Sheet.who=S.heroes[i];Sheet.told='';sheet();$('hero').scrollIntoView({block:'nearest'});}
function hideHero(){Sheet.who=null;$('hero').hidden=true;closeStatus();}
$('party').onclick=e=>{const c=e.target.closest('[data-hero]');if(c)showHero(+c.dataset.hero);};
$('party').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){const c=e.target.closest('[data-hero]');if(c){e.preventDefault();showHero(+c.dataset.hero);}}};
const tellHero=t=>{Sheet.told=Array.isArray(t)?line(t):t||'';};
function sheet(){const h=Sheet.who,box=$('hero');if(!h||!S.heroes.includes(h))return hideHero();box.hidden=false;if(openStatus(h))return;
  const pages={Things:sheetThings,Values:sheetValues,Skills:sheetSkills};if(h.class>=7&&MT.spells)pages.Spells=sheetSpells;if(H.due(h,HT)||h.tries&&(h.tries.skills>0||h.tries.spells>0))pages['New level']=sheetRise;if(!pages[Sheet.page])Sheet.page='Things';
  box.innerHTML='<div class="row"><canvas id="face" width="32" height="32" style="width:64px;height:64px"></canvas><h2 style="margin-right:auto">'+esc(P.shown(h))+', '+esc(className(h).toLowerCase())+', level '+h.level+'</h2><span id="spages" class="row"></span></div><p id="stold" aria-live="polite" style="color:var(--ink);white-space:pre-line">'+esc(Sheet.told)+'</p><div id="sbody"></div>';
  const f=heads.get(h.name);if(f)$('face').getContext('2d').putImageData(new ImageData(R.toRGBA({w:32,h:32,pixels:f.pixels,palette:headColours()}),32,32),0,0);else $('face').hidden=true;
  for(const k of [...Object.keys(pages),'Close']){const b=document.createElement('button');b.textContent=k;b.classList.toggle('on',k===Sheet.page);b.onclick=()=>{Sheet.told='';if(k==='Close')return hideHero();Sheet.page=k;sheet();};$('spages').append(b);}
  pages[Sheet.page](h,$('sbody'));}
const again=t=>{tellHero(t);draw();sheet();};
const headColours=()=>{const c=new Uint8Array(768);if(HT.colours)for(let i=0;i<96;i++)c[i]=c[96+i]=HT.colours[i]*255/63|0;return c;};
const choice=(label,L,go)=>{const s=document.createElement('select');s.setAttribute('aria-label',label);s.innerHTML='<option value="">'+esc(label)+'</option>'+L.map(([v,t])=>'<option value="'+v+'">'+esc(t)+'</option>').join('');s.onchange=()=>{if(s.value!=='')go(s.value);};return s;};
const others=h=>S.heroes.map((g,i)=>[i,g]).filter(([,g])=>g!==h&&!g.gone&&(g.group||0)===(h.group||0));
const thingName=e=>{const it=items[e.item];return title(it.stacks&&e.count>1?e.count+' '+it.plural:it.name);};
const thingNotes=e=>[e.flags&1&&'broken',e.flags&8&&e.flags&128&&'magical',e.lost>0&&'worn',(e.poison||e.sick||e.vomit)&&'poisoned',e.item===30&&(e.flags&4?'empty':e.flags&2?'half full':'full'),items[e.item].usable&&!items[e.item].herb&&e.count>0&&!items[e.item].stacks&&e.count+' charges',(e.item===22||e.item===249)&&'burns for '+Math.max(0,e.burn||0)*15+' minutes'].filter(Boolean).join(', ');
function sheetThings(h,box){const t=document.createElement('table');box.append(t);t.innerHTML='<tr><th>Thing</th><th>Where</th><th></th></tr>';
  const btn=(td,label,go)=>{const b=document.createElement('button');b.textContent=label;b.onclick=go;td.append(b,' ');};
  for(const e of h.items){const it=items[e.item],tr=t.insertRow(),notes=thingNotes(e);tr.insertCell().textContent=thingName(e)+(notes?' ('+notes+')':'');tr.insertCell().textContent=PLACES[e.slot]||'Pack';const td=tr.insertCell();
    if(!P.alive(h))continue;
    if(e.slot<7)btn(td,'Take off',()=>again(H.takeOff(h,e)));else for(let s=0;s<7;s++)if((it.armour||it.weapon||it.id===22||it.id===249||[217,171,245].includes(it.id)||it.id===165&&s===4)&&H.fits(it,s)&&!(it.weapon&&s===4))btn(td,s===3?'Take in hand':s===4?'Left hand':'Wear',()=>again(H.wear(h,e,s,HT,items)));
    if(e.item===22||e.item===249)btn(td,'Put out',()=>{P.putOut(h,e);again('');});
    if(it.food||it.herb||it.usable&&it.id!==85)btn(td,it.food?(it.group===1?'Eat':'Drink'):'Use',()=>useThing(h,e));
    if(others(h).length&&!it.personal)td.append(choice('Give to',others(h).map(([i,g])=>[i,P.shown(g)]),i=>again(H.pass(h,e,S.heroes[i],it.stacks?e.count:1,items))),' ');
    if(!it.personal)btn(td,'Drop',()=>{if(btn.sure!==e){btn.sure=e;return again('Press Drop once more to leave the '+thingName(e)+' behind.');}again(H.drop(h,e,Math.max(1,e.count),items));});}
  const brews=HT.recipes?H.recipesOf(h,HT):[];if(brews.length&&T.skills&&P.alive(h)){const r=document.createElement('div');r.className='row';r.style.marginTop='8px';r.append('Brew: ');for(const b of brews)btn(r,title(items[b.makes].name)+' ('+b.hours+' hours)',()=>{
      if(!h.items.some(e=>e.item===47))return again(['s42']);const m=H.missing(h,b);if(m)return again(['s49',title(items[m].name)]);if(h.astral<b.astral&&b.astral)return again([607,P.shown(h)]);P.pass(S,b.hours*60,true);const ok=H.brew(h,b,T,items);again([ok?731:732,P.shown(h),items[b.makes].name]);});box.append(r);}
  const w=P.load(h,items),p=document.createElement('p');p.textContent='Carries '+w+' ounces of '+100*P.value(h,6)+'.';box.append(p);}
const useContext=()=>({state:S,items,T,magic:MT,bag:G.kind==='dungeon'&&G.map.number===7&&G.level===0?()=>{G.map.levels[0][3*16+10]=1;}:null});
function useThing(h,e){const c=useContext(),r=H.use(c,h,e);
  if(!r.needs)return again(r.text||['s'+r.spell.line,...r.spell.fill]);const box=$('sbody');box.textContent='';const row=document.createElement('div');row.className='row';row.append(pretty(texts[637])+' ');for(const g of S.heroes){const b=document.createElement('button');b.textContent=P.shown(g);b.onclick=()=>{const q=H.use({...c,target:g},h,e);again(q.text||['s'+q.spell.line,...q.spell.fill]);};row.append(b);}box.append(row);}
function sheetValues(h,box){const a=k=>h.attributes[R.ATTRIBUTES[k]],w=BT.weapons&&h.items.find(e=>e.slot===3),g=w&&items[w.item].weapon&&items[w.item].group<7?items[w.item].group:0,worn=BT.armours?B.worn({items,T:BT},h):{armour:0,burden:0};
  box.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:24px"><table>'+GOODS.map(k=>'<tr><td>'+esc(title(texts[412+k]))+'</td><td>'+(a(k).now+a(k).change)+(a(k).now!==a(k).normal?' (normally '+a(k).normal+')':'')+'</td></tr>').join('')+'</table><table>'+POOR.map(k=>'<tr><td>'+esc(title(texts[412+k]))+'</td><td>'+(a(k).now+a(k).change)+'</td></tr>').join('')+'</table><table>'+
    [['Life',h.life+' of '+h.lifeMax],h.astralMax&&['Astral points',h.astral+' of '+h.astralMax],['Magic resistance',h.magic_resistance],['Armour',worn.armour],['Burden',worn.burden],['Attack and parry in hand',h.attack[g]+' / '+h.parry[g]],['Experience',h.experience+(HT.levels&&h.level<20?' (next level above '+HT.levels[h.level]+')':'')],['God',title(texts[21+h.god]||'')],h.class===9&&['Wand spells',h.wand||0]].filter(Boolean).map(r=>'<tr><td>'+r[0]+'</td><td>'+esc(r[1])+'</td></tr>').join('')+'</table></div>';}
const SKILL_GROUPS=[[100,0,9],[101,9,10],[102,19,7],[105,26,6],[103,32,9],[104,41,9],[106,50,2]];
function sheetSkills(h,box){box.innerHTML='<div class="row" id="heal"></div><div style="display:flex;flex-wrap:wrap;gap:20px">'+SKILL_GROUPS.map(([n,from,count])=>'<table><tr><th colspan="2">'+esc(title(texts[n]))+'</th></tr>'+Array.from({length:count},(_,i)=>'<tr><td>'+esc(title(texts[48+from+i]))+'</td><td>'+h.skills[from+i]+(from+i<7?' ('+h.attack[from+i]+' / '+h.parry[from+i]+')':'')+'</td></tr>').join('')+'</table>').join('')+'</div>';
  if(P.alive(h)&&T.skills)for(const k of [46,45,44])$('heal').append(choice(title(texts[48+k]),others(h).filter(([,g])=>P.alive(g)).map(([i,g])=>[i,P.shown(g)]),i=>{const L=H.treat(S,h,S.heroes[i],k,0,T,T,items);again(L.map(line).join('\n'));}));}
function sheetSpells(h,box){const all=MT.spells.filter(s=>s.id&&h.spells[s.id-1]>-20).sort((a,b)=>h.spells[b.id-1]-h.spells[a.id-1]),t=document.createElement('table');
  if(h.class===9){const w=document.createElement('button');w.textContent='Charge the wand';w.onclick=()=>{const r=M.chargeWand(h,MT,S);again(r.ok?[339,r.number]:r.why==='done'?[335]:r.why==='short'?[337]:[338]);};box.append(w,' ');}
  t.innerHTML='<tr><th>Spell</th><th>Value</th><th>Astral points</th><th>Chance</th><th></th></tr>';for(const s of all){const tr=t.insertRow();for(const v of [MT.names[s.id],h.spells[s.id-1],s.cost<0?'varies':s.cost,M.chance(h,s,0,0)+'%'])tr.insertCell().textContent=v;const td=tr.insertCell();if(!P.alive(h)||!M.knows(h,s.id))continue;
    if(s.where===1){td.textContent='in battle';continue;}if(s.where!==0&&s.where!==-1)continue;const b=document.createElement('button');b.textContent='Cast';b.disabled=s.cost>h.astral;b.onclick=()=>castAway(h,s);td.append(b);}
  const wrap=document.createElement('div');wrap.className='scroll';wrap.append(t);box.append(wrap);}
// Casting outside battle: first the target, then the number or thing the spell asks for.
function castAway(h,s,target,ask,entry){const box=$('sbody'),row=(q,L)=>{box.textContent='';const r=document.createElement('div');r.className='row';r.append(q+' ');for(const [t,go] of L){const b=document.createElement('button');b.textContent=t;b.onclick=go;r.append(b);}box.append(r);return r;};
  if(s.target>1&&!target)return row(pretty(texts[637]),S.heroes.filter(P.alive).map(g=>[P.shown(g),()=>castAway(h,s,g,ask,entry)]));
  if(M.ASKS[s.id]&&ask===undefined){const r=row(line(['s'+M.ASKS[s.id],P.shown(h),target?P.shown(target):'']),[['Cast',()=>castAway(h,s,target,Math.max(0,Math.trunc(+n.value)||0),entry)]]),n=document.createElement('input');n.type='number';n.min=0;n.max=99;n.value=s.id===33&&target?Math.min(h.astral,target.lifeMax-target.life):5;n.style.width='70px';r.insertBefore(n,r.lastChild);return;}
  if(M.WITH_ITEM.includes(s.id)&&!entry){const L=S.heroes.flatMap(g=>g.items.map(e=>[thingName(e)+' ('+P.shown(g)+')',()=>castAway(h,s,target,ask,e)]));return row('Which thing?',L);}
  again(castNow(h,s,target,ask,entry));}
// The spell itself: what the game says about it
function castNow(h,s,target,ask,entry){const c={T:MT,state:S,items,armours:BT.armours,poison:T.poison,hero:h,target:{hero:target||h},ask,entry,bonus:0,jump:G.map?()=>jump(h):null,openDoor:()=>doorSpell(),lookAround:n=>lookAround(n)},r=M.cast(c,s.id);P.pass(S,1);
  return r.why==='short'?line([607,P.shown(h)]):r.why==='failed'?line([606]):[r.line!==null&&r.line!==undefined?pretty(M.phrase(MT.lines,texts,r.line,r.fill)):r.points?P.shown(target||h)+': '+r.points+' life.':r.dead?texts[571]:'',''].filter(Boolean).join('\n')||'Done.';}
function lookAround(n){G.seen=G.seen||{};for(let y=G.y-n;y<=G.y+n;y++)for(let x=G.x-n;x<=G.x+n;x++)G.seen[[G.kind,G.map.number,G.level,x,y]]=1;}
function doorSpell(){if(G.kind!=='dungeon')return false;const x=G.x+[0,1,0,-1][G.dir],y=G.y+[-1,0,1,0][G.dir],L=G.map.levels[G.level],i=y*16+x;if(x<0||y<0||x>15||y>15||L[i]>>4!==R.DTILE.DOOR)return false;L[i]=R.DTILE.OPEN_DOOR<<4|L[i]&15;return true;}
// The spell of moving: here one picks a free square on the small map with the next click.
function jump(){if(framed()){hideHero();document.body.classList.add('showmap');$('map').scrollIntoView({block:'nearest'});}const m=$('map'),old=m.onclick;m.style.cursor='crosshair';say('Click a free square on the small map to go there.');m.onclick=e=>{const r=m.getBoundingClientRect(),W=G.map.w,x=Math.floor((e.clientX-r.left)/r.width*W),y=Math.floor((e.clientY-r.top)/r.height*16),v=G.kind==='town'?R.townTile(G.map.cells[y*W+x]):G.map.levels[G.level][y*16+x]>>4;
    if(v!==0)return say(pretty(texts[611]));m.onclick=old;m.style.cursor='';G.x=x;G.y=y;say('');draw();};return true;}

// ---------- a new level ----------
function sheetRise(h,box){if(!HT.rise||!T.skills||!MT.spells){box.textContent='The tables for new levels were not found in the program.';return;}
  if(H.due(h,HT)&&!(h.tries&&(h.tries.skills>0||h.tries.spells>0))){const points=h.points||(h.points=roll(1,6)+(h.class>=7?2:0)),A=k=>h.attributes[R.ATTRIBUTES[k]];
    box.innerHTML='<p>'+esc(line([411,P.shown(h)]))+'</p><div class="row"><label>Raise <select id="up">'+GOODS.filter(k=>A(k).normal<20).map(k=>'<option value="'+k+'">'+esc(title(texts[412+k]))+' ('+A(k).normal+')</option>').join('')+'</select></label><label>Try to lower <select id="down">'+POOR.filter(k=>A(k).normal>2).map(k=>'<option value="'+k+'">'+esc(title(texts[412+k]))+' ('+A(k).normal+')</option>').join('')+'</select></label>'+(h.class>=7?'<label>Of '+points+' points, life gets <input type="number" id="lifept" min="0" max="'+points+'" value="'+Math.floor(points/2)+'" style="width:60px"></label>':'')+(h.class===9?'<label><input type="checkbox" id="conv"> 10 spell tries for 3 to 8 astral points</label>':'')+'<button id="risego">Rise to level '+(h.level+1)+'</button></div>';
    $('risego').onclick=()=>{const r=H.rise(h,{up:+$('up').value,down:$('down').value===''?-1:+$('down').value,points,life:h.class>=7?+$('lifept').value:undefined,convert:h.class===9&&$('conv').checked},HT);delete h.points;
      again([r.lowered?'The bad quality is lower now.':'The bad quality stays.','Life +'+r.life+(r.astral?', astral points +'+r.astral:'')+(r.converted?', and '+r.converted+' more for the tries':'')+'.',r.resistance!==null&&'Magic resistance is now '+r.resistance+'.',r.base&&line([8,H.baseOf(h)])].filter(Boolean).join(' '));};return;}
  const left=()=>'Tries left: '+h.tries.skills+' for skills'+(h.class>=7?', '+h.tries.spells+' for spells':'')+'.';
  box.innerHTML='<p>'+left()+' A value can fail three times and rise only so often at each level.</p><div class="row"><button id="allgo">Let the game spend them</button><button id="stopgo">Keep the rest for later</button></div><div class="scroll" id="rl"></div>';
  $('allgo').onclick=()=>{const n=H.spend(h,HT,T,MT,HT.plans||[]);again(n+' values have risen.');};$('stopgo').onclick=()=>{h.kept=h.tries;h.tries={skills:0,spells:0};again('');};
  const t=document.createElement('table'),add=(kind,k,name,v)=>{const tr=t.insertRow();tr.insertCell().textContent=name;tr.insertCell().textContent=v;const td=tr.insertCell(),sides=kind==='skills'&&k<7?['attack','parry']:[null];for(const side of sides){const b=document.createElement('button');b.textContent=side?'Try, for '+side:'Try';b.disabled=!(h.tries[kind]>0);b.onclick=()=>{const at=$('rl').scrollTop,r=H.raise(h,kind,k,HT,T,MT,Math.random,side);again(name+': '+(r.ok?'made it!':r.why==='roll'?'not this time.':r.why==='failed'?'it has failed three times.':'it can not rise further now.'));if($('rl'))$('rl').scrollTop=at;};td.append(b,' ');}};
  for(let k=0;k<52;k++)add('skills',k,title(texts[48+k]),h.skills[k]);if(h.class>=7)for(const s of MT.spells)if(s.id)add('spells',s.id,MT.names[s.id],h.spells[s.id-1]);$('rl').append(t);}
