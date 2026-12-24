/* How World of Xeen plays: its options on the engine's shared panel (ui/options.js), from Classic (the game as it was made) to the full Rabblings Engine.
   Our own code. Three of the page's settings have a middle way, which the shared panel does not know, so two of them are two options here:
   the frame and what fills the window without it, and the dark and how it looks when there is light.
     const st=XeenSettings.create({levels, touch, apply(k)})
     st.set.screen 'c' Xeen's frame, 'r' widescreen, 'x' the simple toolbar; st.set.light 'c' dark, 'r' torchlight, 'x' even; the others 'c' or 'r'.
     Writing to st.set keeps it. st.draw() fills the panel and the start page's slider
     XeenSettings.get(name, otherwise), XeenSettings.keep(name, value): the few things that are not on the panel, in the same key */
(function(root){
'use strict';
/* one key for the whole game (RabOptions.store): the choices of the panel, whether sound and speech are on, which films were seen. What older versions kept under
   names of their own is folded in once and left where it was */
const BOX=root.RabOptions.store('xeen',{sound:'xeenlab-sound',speech:'xeenlab-speech',seenFilms:'xeenlab-films',fights:'xeenlab-fights',old:'xeenlab-settings'}),KEY=BOX.key;let live=null;
const get=(k,f)=>{const v=live?live[k]:BOX.get(k);return v===undefined?f:v;};
const keep=(k,v)=>{if(live){live[k]=v;try{localStorage.setItem(KEY,JSON.stringify(live));}catch(e){}}else BOX.set(k,v);};
const OPTS=[
 {k:'screen',name:'Screen layout',c:'Xeen\'s own frame',r:'The whole window',why:'Classic puts the view inside Xeen\'s own stone frame with its buttons, faces and gems, read from your game files, at the 4:3 shape the game was drawn for. The ☰ button opens the toolbar in the frame and in widescreen.'},
 {k:'art',name:'Pictures',c:'Original pixels',r:'Smoothed or upscaled',why:'The game\'s own pictures, or the same pictures drawn larger and smoother.'},
 {k:'look',name:'Looking',c:'Straight ahead',r:'Free look',why:'Classic keeps your view level. Free look lets you look up and down with the mouse or a drag.'},
 {k:'move',name:'Moving',c:'Square by square',r:'Free walking',why:'Classic steps one square and turns a quarter at a time, like the original; shops, chests, gates and levers wait for the space bar or a tap on the view, and monsters move when you do. Free walking glides, and things happen as you reach them.'},
 {k:'light',name:'Light in dungeons',c:'Dark until Light is cast',r:'Always enough to see',why:'Classic: mines, sewers and tombs are pitch black until someone casts Light, as in the original.'},
 {k:'looks',name:'Light and shadow',c:'As the game drew them',r:'Modern looks',why:'Lamps and sunlight that throw shadows, depth in the stone, glow and mist. It asks more of your device, and lowers its own detail if it has to.'},
 {k:'torch',name:'Torchlight',c:'Even light',r:'Torchlight',why:'Where there is enough light to see: everything alike, or darker with distance and flickering, as if lit by the party\'s torch.'},
 {k:'map',name:'Map',c:'Explored squares',r:'Whole map',why:'Classic: the map needs a hero with the Cartographer skill and shows only the squares you have stood on, as the original\'s did; in the Xeen frame, click the corner panel for it. Whole map shows everything.'},
 {k:'health',name:'Health',c:'Gems',r:'Numbers',why:'Classic shows each hero\'s health as a coloured gem. Numbers shows hit points.'},
 {k:'fight',name:'Combat',c:'Fight menu',r:'Day of the Destroyer style',why:'Classic: a monster that reaches you starts the fight menu, as in Xeen. Day of the Destroyer style (Might and Magic VI): fights happen in real time where the monsters are; archers and casters shoot from afar. Aim with the crosshair; Enter or a click attacks with whoever is ready (close up, or with a bow from afar), right-click casts the hero\'s Quick Spell (K picks it), and each hero then recovers. B switches turn-based on and off: time stands still and heroes and monsters act one at a time, the quickest most often.'},
 {k:'foes',name:'Monsters in a fight',c:'Line up in front of you',r:'Stay where they are',why:'Classic lines the monsters up in front of the party, as Xeen drew them. Otherwise they fight from where they stand, beside or behind you too. (Fight menu only.)'},
 {k:'face',name:'When something attacks',c:'Turn to face it',r:'Show where it is',why:'Turn to face it swings your view round to the attacker. Show where it is keeps your view and flashes a red marker on the side the hit came from (it flashes in both). T, or the ◎ button, faces the last attacker any time.'},
 {k:'films',name:'Films and title screen',c:'Shown',r:'Skipped',why:'Classic: the game opens with its own films, title picture and menus, and ends with its endings, read from your files (the CD\'s INTRO.CC holds most of them). A key, a click or a tap skips a film, but not the endings, which run to their end as in the game. In the other layouts only the endings are shown, and a key passes them.'},
 {k:'keys',name:'Keys',c:'Xeen keys (WASD)',r:'Day of the Destroyer keys',why:'Day of the Destroyer keys are Might and Magic VI\'s: arrow keys walk (Ctrl+arrows step sideways), Enter switches turn-based on and off, A attacks, S casts the Quick Spell, C casts a spell, Tab picks the next hero, Q shows the quests. With either, U uses an item (a wand, a potion, a scroll). Xeen keys walk with W A S D (Q and E turn), Enter attacks, B switches turn-based, Z casts the Quick Spell, K casts, J shows the quests.'},
 {k:'wide',name:'The whole window',c:'Simple toolbar',r:'Widescreen',why:'Outside Xeen\'s own frame: a toolbar along the top (best on phones), or the party down the left, a compass and buttons over the view, like Might and Magic IX.'},
];
const WHY='The monsters keep their own Xeen strength in every setting: difficulty changes how soon they come for you, how hard they hit, how many join in, whether they go round you (Expert), and how quickly the party recovers. Classic is closest to the original game.';
/* settings from before they were on the shared panel, and what a new player starts with: it plays as it always has until someone chooses */
function before(touch){if(BOX.get('panel'))return;let v=BOX.get('old',null);if(v&&typeof v==='object')v=Object.assign({},v);else v=null;
 if(v&&v.panel)return into(v);
 const NEW={films:'c',light:'x',fight:touch?'c':'r',foes:'r',face:'c',screen:'x',keys:touch?'c':'r',art:'c',music:'r'},had=!!v&&typeof v==='object';if(!had)v={};
 if(v.light==='c'&&!v.lightV&&v.move!=='c'&&had)v.light='x';if(v.fight==='x')v.fight='r';if(had&&v.keys===undefined)v.keys='c';
 for(const k of ['art','look','move','light','map','health','fight','foes','screen','face','music','films','keys'])if(v[k]!=='c'&&v[k]!=='r'&&!(v[k]==='x'&&(k==='light'||k==='screen')))v[k]=NEW[k]||'r';
 v.torch=v.light==='r'?'r':'c';if(v.light==='x')v.light='r';v.wide=v.screen==='r'?'r':'c';if(v.screen==='x')v.screen='r';v.panel=1;
 return into(v);}
function into(v){for(const k in v)BOX.set(k,v[k]);BOX.set('old',1);return v;}
function create(ctx){const seeded=before(ctx.touch);let kept=null;
 const levels={};for(const k in ctx.levels)levels[k]={name:ctx.levels[k].name,why:WHY};
 const P=root.RabOptions.create({key:KEY,opts:OPTS,difficulty:{levels,order:Object.keys(levels),start:'classic'},onChange(set,k){
  if(k===null&&ctx.touch&&kept){set.screen=kept.screen;set.wide=kept.wide;save();}   /* on phones the slider leaves the layout alone */
  kept={screen:set.screen,wide:set.wide};ctx.apply({wide:'screen',torch:'light'}[k]||k);setTimeout(draw,0);}}),O=live=P.set;
 if(seeded)for(const k in seeded)if(!(k in O)||seeded[k]!==O[k])O[k]=seeded[k];   /* where this browser keeps nothing */
 kept={screen:O.screen,wide:O.wide};
 function save(){try{localStorage.setItem(KEY,JSON.stringify(O));}catch(e){}}
 const set=new Proxy(O,{get:(o,k)=>k==='screen'?(o.screen==='c'?'c':o.wide==='r'?'r':'x'):k==='light'?(o.light==='c'?'c':o.torch==='r'?'r':'x'):o[k],
  set(o,k,v){if(k==='screen'){if(v==='c')o.screen='c';else{o.screen='r';o.wide=v==='r'?'r':'c';}}else if(k==='light'){if(v==='c')o.light='c';else{o.light='r';o.torch=v==='r'?'r':'c';}}else o[k]=v;save();return true;}});
 function draw(){for(const id of ['howplay','sethow'])P.draw(document.getElementById(id));}
 return {set,draw,panel:P};}
/* words and numbers from the player's files, a mod or an imported save are plain text: nothing in them may turn into part of the page */
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
root.XeenSettings={create,OPTS,KEY,get,keep,esc};
})(window);
