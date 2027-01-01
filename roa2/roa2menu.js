/* Star Trail behind the Rabblings badge (ui/menu.js): what the shared menu shows for this game. It uses the game page's own
   state (roa2lab.html), its saved games (roa2story.js) and its clock (lib/clock.js), which holds everything still while the
   menu is open. This is the game's only settings screen. */
// Called once by the page, before it listens to any key itself: while the menu is open, keys must reach the menu alone.
window.ROA2MENUMAKE=function(){
'use strict';
const pick=(id,label,note,options,get,set,def,under)=>({id,tab:'how',type:'choice',label,note,options,get,set,def,under});
const keep=(k,v)=>{SET[k]=v;saveSet();if(battle)drawBattle();};
// two kinds of picture, each with a style of its own; Pictures is on Original when both are
const styleNow=(k,def)=>SET.art==='r'?SET[k]||def:'orig';
const style=(k,v)=>{if(SET.art!=='r')SET.wpix=SET.bpix='orig';SET[k]=v;SET.art=SET.wpix==='orig'&&SET.bpix==='orig'?'c':'r';saveSet();applySet('art');if(battle)drawBattle();};
// a choice of wear shows at once, so it brings the worn surfaces with it; several choices applied together redraw the place once
let redraw=false;const plain=o=>!o||(!o.amount||o.amount==='normal')&&!Object.values(o).includes(false);
const worn=(o,chosen)=>{SET.wear=plain(o)?undefined:o;if(chosen)SET.surf='r';saveSet();if(redraw)return;redraw=true;Promise.resolve().then(()=>{redraw=false;if(SET.surf!=='r')return;if(!weatherOn)applySet('surf');else reloadLooks();});};
const HOW={opts:OPTS,set:SET,choose(k,v){if(k==='art'&&v==='r'&&SET.wpix==='orig'&&SET.bpix==='orig'){delete SET.wpix;delete SET.bpix;}setOpt(k,v);},
  waits:k=>k==='fight'&&battle&&!battle.over?'The battle screen changes now, the rules from the next fight on.':''};
const settings=[
  pick('diff','Difficulty',ROA2DIFF.ORDER.map(k=>ROA2DIFF.LEVELS[k].name+': '+ROA2DIFF.LEVELS[k].why).join(' '),ROA2DIFF.ORDER.map(k=>[k,ROA2DIFF.LEVELS[k].name]),()=>SET.diff,v=>{SET.diff=v;saveSet();},'classic'),
  pick('walk','Walking','By squares, as the original does, or freely. For the original\'s own play screen.',[['step','Squares'],['free','Free']],()=>SET.walk||'step',v=>keep('walk',v),'step','ui'),
  pick('aspeed','Battle speed','How fast blows, steps and spells play out in a fight.',[['slow','Slow'],['normal','Normal'],['fast','Fast'],['faster','Faster'],['off','Off']],()=>SET.aspeed||'normal',v=>keep('aspeed',v),'normal','fight'),
  pick('quick','Quicker fights','Rabblings combat only. Everyone hits easier (+3) and parries worse (-2), power blows come more often and beaten monsters give up sooner: about 8 rounds a fight instead of about 12.',[[false,'Off'],[true,'On']],()=>SET.quick!==false,v=>{SET.quick=v;saveSet();applySet('fight');},true,'fight'),
  pick('shadow','Shadows','Rabblings combat only.',[['cast','Cast'],['round','Round'],['off','None']],()=>SET.shadow||'cast',v=>keep('shadow',v),'cast','fight'),
  pick('rings','Team rings','Rabblings combat only. Coloured rings under every fighter, or only when two people play.',[['mp','Two players'],['on','Always']],()=>SET.rings||'mp',v=>keep('rings',v),'mp','fight'),
  // how pictures are made larger, for the walls and for the battles: a matter of taste, so all of them can be chosen
  RabUpscale.setting({turns:v=>v==='orig'?null:'r',id:'wpix',under:'art',label:'World',get:()=>styleNow('wpix','scale2x'),set:v=>style('wpix',v)}),
  RabUpscale.setting({turns:v=>v==='orig'?null:'r',id:'bpix',under:'art',label:'Battles',styles:[['orig','Original'],['crisp','Crisp'],['sharp','Pixels'],['soft','Soft'],['scale2x','Finer'],['smooth','Smooth']],get:()=>styleNow('bpix','crisp'),set:v=>style('bpix',v),
    note:'How fighters and the battlefield are drawn. Crisp rounds the corners and keeps hard edges, Pixels keeps every pixel, Soft is Pixels with softer edges, Finer smooths twice, Smooth blends the pixels.'}),
  // the overlays on walls, floors and doors: how much, and which
  ...RabWeather.settings({under:'surf',get:()=>SET.wear,set:worn}),
  {id:'music',tab:'sound',label:'Music',type:'toggle',note:'From your own FX.DAT.',get:()=>SET.music,set:v=>{SET.music=v;saveSet();applySound();if(v&&level&&!document.body.classList.contains('booting')&&!battle)SND.back();},def:true},
  {id:'sfx',tab:'sound',label:'Sounds',type:'toggle',note:'Sounds and voices, from your own FX.DAT and SPEECH.DAT.',get:()=>SET.sfx,set:v=>{SET.sfx=v;saveSet();applySound();},def:true},
  {id:'vol',tab:'sound',label:'Volume',type:'range',min:0,max:10,get:()=>Math.round(SET.vol*10),set:v=>{SET.vol=v/10;saveSet();applySound();},def:7}];

// ---- saved games
const playing=()=>!!(level&&rules&&heroes.length)&&!document.body.classList.contains('booting')&&!document.body.classList.contains('creating')&&!document.body.classList.contains('instant');
const filming=()=>$('films').classList.contains('on');
const mayKeep=()=>playing()&&!battle&&!evRun&&!filming()&&!trip&&$('travel').hidden;
const SV=()=>CL.saves;
function open(g,say){if(!goodSave(g)){say('This saved game cannot be read. It has been kept.');return;}const fresh=JSON.parse(JSON.stringify(g));menu.close();if(menu.isOpen())return;
  if(battle){const b=battle;if(window.ROA2ARENA&&ROA2ARENA.on())ROA2ARENA.stop();b.onEnd=null;ROA2ANIM.stop();battle=null;$('battle').hidden=true;$('panel').style.display='';if(window.ROA2HUD)ROA2HUD.refresh();}
  // whatever stood in front of the game goes: the start menu, making a hero, choosing heroes, setting up an instant battle
  plainFight=false;document.body.classList.remove('booting','creating','instant');$('groster').classList.remove('on');$('groster').innerHTML='';if($('ginst').classList.contains('on'))ROA2INSTANTUI.close();closePlace();if(!$('travel').hidden)closeTravel();$('sheet').hidden=true;
  if(loadGame(fresh))running=true;}
function saves(box){box.textContent='';const el=(t,text)=>{const e=document.createElement(t);if(text!=null)e.textContent=text;return e;},btn=(text,fn,off)=>{const b=el('button',text);b.type='button';b.disabled=!!off;b.onclick=fn;return b;};
  const note=el('p');note.className='rab-mnote';note.setAttribute('role','status');const say=t=>{saves(box);box.querySelector('.rab-mnote').textContent=t;};
  const ready=!!(rules&&levels&&levels.length&&heroes.length),L=SV().names(),row=(...x)=>{const r=el('div');r.className='rab-mrow';r.append(...x);return r;};
  if(playing()){const name=el('input');name.maxLength=16;name.value=SV().town().slice(0,16);name.setAttribute('aria-label','Name');name.style.cssText='flex:1 1 150px;min-width:0;height:44px;font:inherit;background:#17110b;color:#efe2c4;border:1px solid #8a6a3a;padding:0 8px';
    const go=over=>{const n=name.value.trim();if(!n){say('Give it a name.');return;}if(L.includes(n)&&!over){saves(box);const a=box.querySelector('.rab-mnote');a.textContent='"'+n+'" is there already. ';a.append(btn('Replace',()=>put(n)),' ',btn('Back',()=>saves(box)));return;}put(n);};
    const put=n=>{if(!SV().names().includes(n)&&SV().names().length>=SV().max){say('There are '+SV().max+' saved games. Erase one first.');return;}const g=saveGame();if(!g){say('There is nothing to save yet.');return;}g.town=SV().town();say(SV().write(n,g)?'Saved.':'No room left for another saved game. Erase one, or save to a file.');};
    box.append(row(name,btn('Save',()=>go(),!mayKeep()),btn('To file',()=>SV().toFile(),!mayKeep())));
    if(!mayKeep())note.textContent='You can save again after this '+(battle?'fight.':evRun?'conversation.':'journey.');}
  box.append(note);
  for(const n of L){const g=SV().read()[n],w=el('b',n),d=el('span',[g&&g.town,g&&g.saved&&new Date(g.saved).toLocaleString()].filter(Boolean).join(', '));d.style.cssText='flex:1 1 150px;opacity:.8;font-size:.88em';
    box.append(row(w,d,btn('Load',()=>open(SV().read()[n],say),!ready),btn('Erase',()=>{saves(box);const a=box.querySelector('.rab-mnote');a.textContent='Erase "'+n+'"? ';a.append(btn('Erase',()=>{SV().remove(n);say('Erased.');}),' ',btn('Back',()=>saves(box)));a.scrollIntoView({block:'nearest'});})));}
  const f=el('input');f.type='file';f.accept='.json,application/json';f.hidden=true;f.onchange=()=>{const x=f.files[0];if(x)SV().fromFile(x).then(n=>say('"'+n+'" added.'),e=>say('Not opened: '+(e.message||e)+'.'));};
  box.append(f,row(btn('Open a file',()=>f.click())));}

// Leaving keeps the game: where the player is becomes what Continue opens, and the save it takes the place of stays in the list
function leave(){const out=()=>{location.href='../index.html';};if(!playing())return out();
  const what=battle?'A fight cannot be saved.':'This cannot be saved in the middle.',had=(()=>{try{const g=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');return goodSave(g)?g:null;}catch(e){return null;}})();
  if(!mayKeep())return had?{why:what+' Leave now, and you go on from your last save.',old:true,file(){SV().toFile(had);return true;},go:out}:{why:what+' There is no earlier save: leave now, and this game is lost.',go:out};
  // another party's save is never written over: it gets a place of its own in the list, and with no room there the player is asked
  const who=g=>(g.party||[]).map(h=>h&&h.name).sort().join('|'),keepNow=()=>{const g=saveGame();if(g&&!g.full)return out();return {why:'There is no room in this browser to save the game.',file(){SV().toFile();return true;},go:out};};
  if(had&&!Object.values(SV().read()).some(x=>x&&x.saved===had.saved)){const L=SV().read();let n='Before leaving',i=2;while(L[n]&&who(L[n])!==who(had))n='Before leaving '+i++;
    if(!L[n]&&SV().names().length>=SV().max||!SV().write(n,had)){if(who(had)!==who({party:getParty()}))return {why:'There is no room left to keep the last game saved here, with '+(had.party||[]).map(h=>h.name).join(', ')+'. Leave, and this game takes its place.',old:true,file(){SV().toFile(had);return true;},go(){if(keepNow())SV().toFile();}};}}
  return keepNow();}

// the right mouse button goes back wherever nothing of the game's own has taken it (its own screens do that themselves)
function cancel(){if(battle&&!$('battle').hidden){if(window.ROA2HUD&&ROA2HUD.on())ROA2HUD.act('cancel');return;}
  if(!$('sheet').hidden)$('sheet').hidden=true;else if($('ginst').classList.contains('on'))ROA2INSTANTUI.close();}
const menu=RabMenu.create({game:'startrail',title:'Star Trail',how:HOW,settings,saves,fade:true,leave,cancel,
  mods:{list:()=>(ruleInfo.mods||[]).map(m=>typeof m==='string'?m:m.name||String(m))},
  pause(){keys.clear();RabClock.pause();MIX.hold(true);},resume(){keys.clear();RabClock.resume();MIX.hold(false);}});
return menu;};
