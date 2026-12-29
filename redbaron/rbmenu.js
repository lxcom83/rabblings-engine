/* Rabblings Engine: Red Baron 3D's Rabblings menu, the one shared menu (ui/menu.js, RabMenu) with this game's entries. Our own
   code. It is reached by the corner badge, by F10, and by the Rabblings button in the game's own End Flight menu (Escape),
   which is there in Classic and in Rabblings alike (Master Rules, "The Rabblings badge and menu", 29 December 2026).
   Everything of ours that used to sit in the Rabblings bar under End Flight lives here now:

     How it plays       the Classic / Rabblings slider and the look's options (redbaron/rblook.js); Sky's weather and heaped
                        clouds behind its Customise; Flying and Enemy (the hangar's two quick realism choices, from the next flight)
     Controls           Keys (every key of the game as a button), Stick (ui/sticks.js), View (C), Hide (H), Pause (P)
     Sound and screen   Sound, Volume, Music, Films, Quality, and the game's in-flight preferences (a right-click)
     The game's own menu   End Flight in the air, the main menu's room elsewhere
     Leave game         back to Theatres of War (a flight under way is left as Abort Mission leaves it)

     RabRBMenu.install(env) -> the RabMenu (or null where ui/menu.js is not loaded)
   env: {flying(), free(), paused(), setPaused(v), view() / setView(v), hide(), back(abort), shell(), feel / foe: {get(), set(v)}} */
(function(root){
'use strict';
let M=null;
function install(env){if(M||!root.RabMenu||!root.document)return M;const L=()=>root.RabRBLook,K=()=>root.RabRBKeys,SND=()=>root.RabRBSound,SK=()=>L()&&L().sky;
  const keep={get(k,d){try{const v=localStorage.getItem('rb3d.'+k);return v===null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem('rb3d.'+k,v);}catch(e){}}};
  const air=()=>!!(env.flying&&env.flying()),inAir=()=>!air(),game=()=>air()&&!(env.free&&env.free());
  let was=false,stay=false;   /* paused before the menu opened; Pause chosen in the menu keeps it so */
  const SH=()=>root.RabRBShell,hold=v=>{try{if(root.RabClock)v?root.RabClock.pause():root.RabClock.resume();}catch(e){}
    try{if(SND()&&SND().hold)SND().hold(v);}catch(e){}try{if(SH()&&SH().hold)SH().hold(v);}catch(e){}};
  M=root.RabMenu.create({game:'redbaron3d',title:'Red Baron 3D',fade:true,how:L()?L().how:null,
    /* the game's own menu put away first: its pause is its own. Then everything held still, as the Master Rules have it:
       the flight, and with the page's clock (lib/clock.js) every timer and frame of the rooms, films and the debrief, and
       every sound; Apply changes the settings and leaves it all still, Resume lets it go on where it was */
    pause(){if(K()&&K().closeMenu)K().closeMenu();was=env.paused();stay=false;env.setPaused(true);hold(true);},
    resume(){hold(false);env.setPaused(stay||was);stay=false;},
    settings:[
      {id:'weather',tab:'how',under:'sky',label:'Weather',type:'choice',options:[['clear','Clear'],['overcast','Overcast'],['evening','Evening']],get:()=>SK()?SK().get():'clear',set:v=>{if(SK())SK().set(v);},def:'clear',turns:()=>'r',
       note:'The weather in the Rabblings sky.'},
      {id:'cumulus',tab:'how',under:'sky',label:'Low clouds',type:'toggle',get:()=>SK()&&SK().cumulus?SK().cumulus():true,set:v=>{if(SK()&&SK().cumulus)SK().cumulus(!!v);},def:true,turns:v=>v?'r':null,
       note:'Heaped clouds below the cloud deck, which you can fly through. Off is quicker on slow phones.'},
      {id:'feel',tab:'how',label:'Flying',type:'choice',options:[['easy','Easy'],['mid','Mid'],['real','Real']],get:()=>env.feel.get(),set:v=>env.feel.set(v),def:'easy',
       note:'How the planes fly, as the Realism options\' flight model. Easy: the gentler flight model. Mid: Intermediate. Real: Authentic. From the next flight.'},
      {id:'foe',tab:'how',label:'Enemy',type:'choice',options:[['novice','Novice'],['veteran','Veteran'],['ace','Ace']],get:()=>env.foe.get(),set:v=>env.foe.set(v),def:'veteran',
       note:'How good the computer\'s pilots are, as the game\'s own realism setting. From the next flight.'},
      {id:'keys',tab:'controls',label:'Keys',type:'action',button:'Show',act:()=>{if(K())K().keypad();},hide:()=>!game(),note:'Every key of the game as a button, with its key.'},
      {id:'stick',tab:'controls',label:'Stick',type:'action',button:'Set up',act:()=>{if(root.RabSticks)root.RabSticks.open();},note:'Set up a joystick, a stick and throttle, or a gamepad.'},
      {id:'view',tab:'controls',label:'View',type:'action',button:'Change',act:()=>env.setView(env.view()==='cockpit'?'chase':'cockpit'),hide:inAir,note:'Cockpit or outside (C).'},
      {id:'hide',tab:'controls',label:'Hide',type:'action',button:'Hide',act:()=>env.hide(),hide:inAir,note:'Hide the text and buttons of ours for a picture (H shows them again).'},
      {id:'pause',tab:'controls',label:'Pause',type:'action',button:'Pause',act:()=>{stay=true;env.setPaused(true);},close:true,hide:inAir,note:'Back to the flight, held still until you press P.'},
      {id:'sound',tab:'sound',label:'Sound',type:'toggle',get:()=>!SND()||SND().on!==false,set:v=>{if(SND()&&SND().setOn)SND().setOn(!!v);},def:true,note:'The game\'s own sounds in the air and on the buttons.'},
      {id:'volume',tab:'sound',label:'Volume',type:'range',min:0,max:100,step:5,get:()=>Math.round((SND()&&SND().volume!=null?SND().volume:.7)*100),set:v=>{if(SND()&&SND().setVolume)SND().setVolume(v/100);},def:70,note:'How loud the sounds are.'},
      {id:'music',tab:'sound',label:'Music',type:'toggle',get:()=>keep.get('music','on')!=='off',set:v=>keep.set('music',v?'on':'off'),def:true,note:'The menu\'s music. Takes effect when the menu\'s music next starts.'},
      {id:'films',tab:'sound',label:'Films',type:'toggle',get:()=>keep.get('films','on')!=='off',set:v=>keep.set('films',v?'on':'off'),def:true,note:'The game\'s films at the start and after missions.'},
      {id:'quality',tab:'sound',label:'Quality',type:'choice',options:[['low','Low'],['high','High']],get:()=>L()&&L().quality==='low'?'low':'high',set:v=>{if(L())L().quality=v;},
       note:'High: the sharpest picture, buildings far off, shadows. Low: quicker on phones and older computers.'},
      {id:'prefs',tab:'sound',label:'In-flight',type:'action',button:'Open',act:()=>{if(K())K().prefsMenu();},hide:()=>!game(),note:'The game\'s own in-flight preferences: sounds, terrain, objects, screen (a right-click).'}],
    ownMenu(){if(game()&&K())K().endMenu();else if(env.shell&&env.shell())env.shell().menu();},
    leave(){if(air())env.back(true);location.href='../skies/index.html';},
    });
  return M;}
root.RabRBMenu={install,get menu(){return M;}};
})(typeof window!=='undefined'?window:globalThis);
