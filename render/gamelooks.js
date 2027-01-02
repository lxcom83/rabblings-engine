/* Joins a game to the modern looks (render/looks.js): reads rulesets/<game>/looks.yaml, places its lamps, picks the mood of
   the place, and asks the game to stop darkening its own picture while the looks are on. Off unless the player (or a mod)
   turns it on: Classic is untouched and nothing here runs. Our own code; it knows no game by name.
     const G = RabGameLooks.start({V, rules:'../rulesets/x/looks.yaml', store, unit,
        lamps(kind) -> [{key, kind, x, y, z, level}]   what gives light here, in the 3D view's own places; kind finds its row in the file
        place() -> 'dungeon' | ...                     which row of "places" suits this map
        shade(draw)                                    optional: the game's own darkness kept as the base light (RabLooks shade)
        ownLight(on)                                   on: the game darkens its picture itself again; off: draws it bright })
     G.choose(true|false), G.on, G.refresh() (the map changed), G.looks
   looks.yaml:  places: - {id: "cave", base: "cave", ambient: 0.3, sun: {dir: [..], colour, power}}
                lamps:  - {id: "brazier", colour: "#ff9a40", range: 8, power: 1.4, flicker: 0.3, up: 0.8, shadow: true} */
(function(root){
'use strict';
function start(o){const store=o.store||{get:(k,f)=>f,set(){}},ask=typeof location!=='undefined'?/[?&]looks=([01])/.exec(location.search):null;let on=ask?ask[1]==='1':!!store.get('looks',false),L=null,rows=new Map(),places=new Map(),ready=null,timer=0,where=null;
  const load=()=>ready||(ready=fetch(o.rules).then(r=>r.ok?r.text():'').then(t=>{const y=t&&root.RabYaml?root.RabYaml.parse(t):{};use(y);}).catch(e=>{console.warn('looks',e);}));
  function use(y){for(const r of y&&Array.isArray(y.lamps)?y.lamps:[])rows.set(String(r.id),r);for(const r of y&&Array.isArray(y.places)?y.places:[])places.set(String(r.id),r);}
  function refresh(){if(!on||!L)return;const w=o.place?o.place():'dungeon';if(w!==where){where=w;const r=places.get(w)||{base:w};L.preset(r);L.sun(r.sun||null);}
    const list=[];for(const q of o.lamps?o.lamps():[]){const r=rows.get(String(q.kind));if(!r)continue;list.push({...r,key:q.key,x:q.x,y:q.y+(r.up||0)*(o.unit||1),z:q.z,power:(r.power==null?1:r.power)*(q.level==null?1:q.level),shadow:r.shadow!==false});}L.lamps(list);}
  async function apply(){if(on){await load();if(!on)return;if(!L){L=root.RabLooks.attach(o.V,{unit:o.unit||1});if(L&&o.shade)L.shade(o.shade);}if(!L){on=false;return;}where=null;L.set({on:true});if(o.ownLight)o.ownLight(false);refresh();clearInterval(timer);timer=setInterval(refresh,400);}
    else{clearInterval(timer);if(L){L.set({on:false});}if(o.ownLight&&L)o.ownLight(true);}}
  const api={get on(){return on;},get looks(){return L;},choose(v){on=!!v;store.set('looks',on);return apply();},refresh,use};
  root.RabGameLooks.current=api;if(on)apply();return api;}
/* the same words for this choice in every game's options (ui/options.js), and a store that keeps it there: RabGameLooks.kept(HOW) */
const OPTION={k:'looks',name:'Light and shadow',c:'Original',r:'Modern',why:'Lamps that light the walls and throw shadows, depth in the stone, glow and mist. It asks more of your device, and lowers its own detail if it has to.'};
const kept=how=>({get:(k,f)=>{const h=how();return h?h.get('looks'):f;},set(){}});
root.RabGameLooks={start,OPTION,kept};
})(typeof window!=='undefined'?window:globalThis);
