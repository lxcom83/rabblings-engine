/* How World of Xeen plays: its options on the engine's shared panel (ui/options.js), from Classic (the game as it was made) to the full Rabblings Engine.
   Our own code. One of the page's settings has a middle way, which the shared panel does not know, so it is two options here: the dark, and how it looks
   when there is light. Retired: 'wide', which chose between a toolbar and the panels. A choice kept or sent under that name, or the old third way 'x' of
   'screen', still counts: the toolbar became the panels, floating.
     const st=XeenSettings.create({levels, touch, apply(k), busy()})
     st.set.screen 'c' Xeen's frame, 'r' the panels; st.set.light 'c' dark, 'r' torchlight, 'x' even; the others 'c' or 'r'.
     Writing to st.set keeps it. st.how is what the Rabblings menu and the loading screen's toggle ask for; st.settle() puts what had to wait into effect
     st.mods(wishes,key) lays what the loaded mods ask for over the player's own, st.meant() puts it back the way they ask, st.from(k) says whose choice k is
     XeenSettings.get(name, otherwise), XeenSettings.keep(name, value): the few things that are not on the panel, in the same key */
(function(root){
'use strict';
/* one key for the whole game (RabOptions.store): the choices of the panel, whether sound and speech are on, which films were seen. What older versions kept under
   names of their own is folded in once and left where it was */
const BOX=root.RabOptions.store('xeen',{sound:'xeenlab-sound',speech:'xeenlab-speech',seenFilms:'xeenlab-films',fights:'xeenlab-fights',old:'xeenlab-settings'}),KEY=BOX.key;let live=null,layer=null;   /* layer: what the loaded mods ask for, while they are loaded */
const has=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k),slot=key=>String(key) in {}?'mod '+key:String(key);   /* a mod may be called constructor */
const noted=(k,v)=>{if(layer&&has(layer.values,k)){const W=live.withMods||(live.withMods={}),T=W[layer.key]||(W[layer.key]={});if(v===layer.values[k])delete T[k];else T[k]=v;}};
const get=(k,f)=>{const v=live?live[k]:BOX.get(k);return v===undefined?f:v;};
const keep=(k,v)=>{if(live){live[k]=v;noted(k,v);try{localStorage.setItem(KEY,JSON.stringify(live));}catch(e){}}else BOX.set(k,v);};
const OPTS=[
 {k:'screen',name:'Screen layout',c:'Xeen frame',r:'Panels',why:'Classic puts the view inside Xeen\'s own stone frame with its buttons, faces and gems, read from your game files, at the 4:3 shape the game was drawn for. Panels are bronze: the heroes, the map and every button. Under Panels, further down, choose whether they stand round the view or float over it.'},
 {k:'art',name:'Pictures',c:'Original',r:'Sharper',why:'The game\'s own pictures, or the same pictures drawn larger and smoother.'},
 {k:'wear',name:'Surfaces',c:'As drawn',r:'Weathered',why:'Pits, cracks, moss and grime laid over the game\'s own walls and floors. The original art is never replaced. The original\'s own painted view (Xeen frame, fixed, by square) always stays as drawn.'},
 {k:'look',name:'Looking',c:'Fixed',r:'Free look',why:'Classic keeps your view level. Free look lets you look up and down with the mouse or a drag.'},
 {k:'move',name:'Moving',c:'By square',r:'Free walk',why:'Classic steps one square and turns a quarter at a time, like the original; shops, chests, gates and levers wait for the space bar or a tap on the view, and monsters move when you do. Free walking glides, and things happen as you reach them.'},
 {k:'light',name:'Light in dungeons',c:'Dark',r:'Lit',why:'Classic: mines, sewers and tombs are pitch black until someone casts Light, as in the original.'},
 {k:'looks',name:'Light and shadow',c:'Original',r:'Modern',why:'Lamps and sunlight that throw shadows, depth in the stone, glow and mist. It asks more of your device, and lowers its own detail if it has to.'},
 {k:'torch',name:'Torchlight',c:'Even',r:'Torchlight',why:'Where there is enough light to see: everything alike, or darker with distance and flickering, as if lit by the party\'s torch.'},
 {k:'map',name:'Map',c:'Explored',r:'Whole map',why:'Classic: the map needs a hero with the Cartographer skill and shows only the squares you have stood on, as the original\'s did; in the Xeen frame, click the corner panel for it. Whole map shows everything.'},
 {k:'health',name:'Health',c:'Gems',r:'Numbers',why:'Classic shows each hero\'s health as a coloured gem. Numbers shows hit points.'},
 {k:'fight',name:'Combat',c:'Fight menu',r:'Alt-combat system',why:'Classic: a monster that reaches you starts the fight menu, as in Xeen. Alt-combat system (the way Might and Magic VI fights): fights happen in real time where the monsters are; archers and casters shoot from afar. Aim with the crosshair; Enter or a click attacks with whoever is ready (close up, or with a bow from afar), right-click casts the hero\'s Quick Spell (K picks it), and each hero then recovers. B switches turn-based on and off: time stands still and heroes and monsters act one at a time, about once each a round. In both, on Classic and Expert difficulty, some monsters strike the whole party, as in Xeen.'},
 {k:'foes',name:'Monsters in a fight',c:'Line up',r:'Stay put',why:'Classic lines the monsters up in front of the party, as Xeen drew them. Otherwise they fight from where they stand, beside or behind you too. (Fight menu only.)'},
 {k:'face',name:'When something attacks',c:'Turn to face',r:'Show where',why:'Turn to face it swings your view round to the attacker. Show where it is keeps your view and flashes a red marker on the side the hit came from (it flashes in both). T, or the round button with four points, faces the last attacker any time.'},
 {k:'films',name:'Films and title screen',c:'Shown',r:'Skipped',why:'Classic: the game opens with its own films, title picture and menus, and ends with its endings, read from your files (the CD\'s INTRO.CC holds most of them). A key, a click or a tap skips a film, but not the endings, which run to their end as in the game. In the other layouts only the endings are shown, and a key passes them.'},
 {k:'keys',name:'Keys',c:'Xeen keys',r:'Alt-combat keys',why:'Alt-combat keys are Might and Magic VI\'s: arrow keys walk (Ctrl+arrows step sideways), Enter switches turn-based on and off, A attacks, S casts the Quick Spell, C casts a spell, Tab picks the next hero, Q shows the quests. With either, U uses an item (a wand, a potion, a scroll). Xeen keys walk with W A S D (Q and E turn), Enter attacks, B switches turn-based, Z casts the Quick Spell, K casts, J shows the quests.'},
];
const WHY='The monsters keep their own Xeen strength in every setting: difficulty changes how soon they come for you, how hard they hit, how many join in, whether they go round you (Expert), and how quickly the party recovers. Monsters that strike the whole party in the original (dragons, devils) do so on Classic and Expert; on Story and Adventurer they strike one hero. Classic is closest to the original game.';
/* settings from before they were on the shared panel, and what a new player starts with: it plays as it always has until someone chooses */
function before(touch){if(BOX.get('panel'))return;let v=BOX.get('old',null);if(v&&typeof v==='object')v=Object.assign({},v);else v=null;
 if(v&&v.panel)return into(v);
 const NEW={films:'c',light:'x',fight:touch?'c':'r',foes:'r',face:'c',screen:'r',keys:touch?'c':'r',art:'c',music:'r'},had=!!v&&typeof v==='object';if(!had)v={};
 if(v.light==='c'&&!v.lightV&&v.move!=='c'&&had)v.light='x';if(v.fight==='x')v.fight='r';if(had&&v.keys===undefined)v.keys='c';
 for(const k of ['art','look','move','light','map','health','fight','foes','screen','face','music','films','keys'])if(v[k]!=='c'&&v[k]!=='r'&&!(v[k]==='x'&&(k==='light'||k==='screen')))v[k]=NEW[k]||'r';
 v.torch=v.light==='r'?'r':'c';if(v.light==='x')v.light='r';if(v.screen==='x'){v.screen='r';v.panels='floating';}delete v.wide;v.panel=1;
 return into(v);}
function into(v){for(const k in v)BOX.set(k,v[k]);BOX.set('old',1);return v;}
function create(ctx){const seeded=before(ctx.touch);
 const levels={};for(const k in ctx.levels)levels[k]={name:ctx.levels[k].name,why:WHY};
 const O=live=root.RabOptions.create({key:KEY,opts:OPTS,difficulty:{levels,order:Object.keys(levels),start:'classic'}}).set;
 if(seeded)for(const k in seeded)if(!(k in O)||seeded[k]!==O[k])O[k]=seeded[k];   /* where this browser keeps nothing */
 /* whoever had the toolbar has the panels now, floating */
 if('wide' in O){if(O.wide==='c'&&O.screen==='r')O.panels='floating';delete O.wide;try{localStorage.setItem(KEY,JSON.stringify(O));}catch(e){}}
 ownAgain(O);
 /* choices that were still waiting when the page was closed */
 if(O.later&&typeof O.later==='object'){for(const [k,v] of Object.entries(O.later))if(k==='wide'){if(v==='c')O.panels='floating';}else if(OPTS.some(o=>o.k===k)&&(v==='c'||v==='r'))O[k]=v;delete O.later;try{localStorage.setItem(KEY,JSON.stringify(O));}catch(e){}}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(O));}catch(e){}}
 const set=new Proxy(O,{get:(o,k)=>k==='light'?(o.light==='c'?'c':o.torch==='r'?'r':'x'):o[k],
  set(o,k,v){if(k==='screen'){o.screen=v==='c'?'c':'r';if(v==='x')o.panels='floating';}else if(k==='light'){if(v==='c')o.light='c';else{o.light='r';o.torch=v==='r'?'r':'c';}}else o[k]=v;noted(k,o[k]);save();return true;}});
 /* one choice of the menu (ui/menu.js) or both ends at once (the loading screen's toggle), kept and put into effect. Some cannot change in the middle of a
    fight or a conversation: they are shown as chosen, and wait (settle) until the page says it is free */
 const later=new Map(),WAITS=['screen','art','wear','look','move','fight'];
 const put=(k,v)=>{O[k]=v;noted(k,v);save();ctx.apply({torch:'light'}[k]||k);};
 function choose(k,v){if(k==='wide'&&(v==='c'||v==='r')){O.panels=v==='c'?'floating':'framed';save();return true;}if(!OPTS.some(o=>o.k===k)||(v!=='c'&&v!=='r'))return false;later.delete(k);if(v===O[k]){keepLater();return true;}if(WAITS.includes(k)&&ctx.busy&&ctx.busy()){later.set(k,v);
   keepLater();return missed(k,v)||LATER;}
  keepLater();put(k,v);return missed(k,v)||true;}
 const LATER='Applied. What cannot change in a fight or a talk follows when it is over.',keepLater=()=>{if(later.size)O.later=Object.fromEntries(later);else delete O.later;save();};   /* kept too, so that closing the page first loses nothing */
 const waits=k=>WAITS.includes(k)&&ctx.busy&&ctx.busy()?'Changes when this fight or talk is over.':'';
 function settle(){if(!later.size)return;const L=[...later];later.clear();keepLater();for(const [k,v] of L)put(k,v);}
 const now=()=>Object.assign({},O,Object.fromEntries(later));
 /* the settings the loaded mods ask for (RabMods.settings): defaults laid over the player's own, which are kept apart (own) and come back untouched when the mods are gone.
    What he changes meanwhile is kept with these mods (withMods), and back() is the mods' own way again */
 const missed=(k,v)=>layer&&has(layer.required,k)&&v!==layer.values[k]?layer.required[k]+' was built for the other way of this setting: it may not work as its maker meant.':'';
 function mods(S,key){const was=Object.assign({},O);ownAgain(O);layer=S&&Object.keys(S.values).length?{values:S.values,from:S.from,required:S.required,key:slot(key)}:null;
  if(layer){const T=(O.withMods||{})[layer.key]||{};O.own={};for(const k in layer.values){O.own[k]=O[k]===undefined?null:O[k];O[k]=has(T,k)?T[k]:layer.values[k];}}save();
  for(const k of new Set([...Object.keys(was),...Object.keys(O)]))if(has(ALL,k)&&was[k]!==O[k])ctx.apply({torch:'light'}[k]||k);}
 const from=k=>layer&&has(layer.values,k)?(O[k]===layer.values[k]?'Set by the mod ':'Changed by you. The mod would have it the other way: ')+layer.from[k]+'.':'';
 const meant=()=>{if(layer)for(const k in layer.values)if(O[k]!==layer.values[k])put(k,layer.values[k]);};
 const how={from,opts:OPTS,get set(){return now();},choose,waits,mode(){const s=now(),n=OPTS.filter(o=>s[o.k]==='r').length;return n===0?'c':n===OPTS.length?'r':'mix';},all(v){for(const o of OPTS)try{choose(o.k,v);}catch(e){}}};
 return {set,how,settle,mods,meant,from,layered:()=>!!layer};}
/* what a mod may ask for, with the values of each (OPTIONS.md), and what stays the player's own */
const ALL=Object.assign(Object.fromEntries(OPTS.map(o=>[o.k,['c','r']])),{panels:['framed','floating'],diff:['story','adventurer','classic','expert']}),NEVER=['keys','controls','sound','music','speech','volume','text','subtitles','touch','access','performance'];
for(const k of NEVER)delete ALL[k];
function ownAgain(O){if(O.own&&typeof O.own==='object')for(const k in O.own)if(has(ALL,k)){if(O.own[k]==null)delete O[k];else O[k]=O.own[k];}delete O.own;}
/* words and numbers from the player's files, a mod or an imported save are plain text: nothing in them may turn into part of the page */
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
root.XeenSettings={ALL,NEVER,create,OPTS,WHY,KEY,get,keep,esc};
})(window);
