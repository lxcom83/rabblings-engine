/* Rabblings Engine, shared by every game: which detail level of a model is drawn, by how big it looks on the screen, not
   by its distance in metres, so binoculars, a periscope or a zoomed gun sight show the proper detail. Our own code.
   The rules are docs/MODEL-QUALITY.md's ("Detail levels" and "The battle budget").

     RabDetail.pixels(camera, worldPos, radius, viewportHeight) -> how many pixels tall a ball of that radius looks, by
                         the camera's own fov and zoom (a narrower fov, a bigger picture)
     RabDetail.pixelsAt(camera, distance, radius, viewportHeight)   the same, the distance known
     RabDetail.choose(px, prev, o) -> 0 LOD0, 1 _lod1, 2 _lod2, 3 the dot or card. o: {scale (1) the budget's multiplier on
                         the switch sizes, bias (1) a kind's own multiplier on them, min (0) the most detail allowed}.
                         prev, the level it had last frame, holds it a little past each switch, so it does not flicker
     RabDetail.fallback(have, level) -> the level drawn: have [lod0, lod1, lod2] (any missing); no _lod2, the _lod1;
                         no _lod1, the full model. A dot (3) falls to the lowest copy there is
     RabDetail.lods(folder) -> Promise of {has(name, 'lod1' | 'lod2')}: the folder's lods.json, the far copies it has, so
                         a missing one is never fetched (and never a 404); the first missing copy asked for, one console note
     RabDetail.note(text) one console note, however often it is said
     RabDetail.SIZES     {lod0: 150, lod1: 40, lod2: 8}   pixels tall: above lod0 the full model, above lod1 the _lod1 ..
     RabDetail.SETTINGS  {low, medium, high}: {tris, heroes}: the scene's budget of visible triangles and its hero slots
     RabDetail.page()    the page's one D (every game makes its own page, so one each), made on first asking
     RabDetail.create(o) -> D   o: {quality()  'low' | 'medium' | 'high': the game's own setting (flight/look.js quality)}
       D.set(o)                   the quality setting given later
       D.begin(camera, renderer | height)   once a frame, the camera placed: the view the sizes are measured in
       D.px(worldPos, radius)     RabDetail.pixels in that view;  D.height the screen's height in pixels
       D.level(px, prev, o)       RabDetail.choose with the budget's multiplier (none for o.important)
       D.track(object, o) -> h    a model drawn one at a time (a plane, a ship): o {levels [lod0, lod1, lod2] (Object3Ds
                                  under it, any missing), radius, player (always LOD0), important (a number, more matters
                                  more: the target 2, a wingman or a ship under attack 1), dot ('keep' the lowest copy, or
                                  'hide' where the game draws its own dot)}. h.important may be changed each frame
       D.untrack(h | object);  D.handles   the tracked models' handles (h.px, h.level, h.shown, h.hero), for tests
       D.update()                 after begin: the hero slots filled and each tracked model's level shown
       D.end(renderer | triangles)   after the frame is drawn: the budget eased (renderer.info's triangles)
       D.scale, D.step            the budget's multiplier on the switch sizes (1 within budget), and that in steps of a
                                  quarter, for a crowd that refills its draws only when it changes
       D.stats() -> {quality, budget, tris, scale, heroes, levels: [n0, n1, n2, dots], tracked}

   The hero slots: the player's own craft always LOD0, then (Low 1, Medium 4, High 8, counting the player) the most
   important, then the biggest on the screen; every other tracked model is never above _lod1. Crowds drawn many to one
   draw (scenery, traffic, men) are cheap kinds and go by screen size and the budget alone.
   The budget: a frame over its triangles raises the multiplier a little (things fall to the next level sooner); well
   under, it eases back to 1. Nothing important is ever hidden by it. */
(function(root){
'use strict';
const SIZES={lod0:150,lod1:40,lod2:8},HOLD=.15,MAXSCALE=6;
const SETTINGS={low:{tris:300000,heroes:1},medium:{tris:800000,heroes:4},high:{tris:2000000,heroes:8}};
const TH=[SIZES.lod0,SIZES.lod1,SIZES.lod2];
let V=null;const vec=()=>V||(V=root.THREE?new root.THREE.Vector3():null);
function pixels(camera,p,r,H){H=H||1080;const c=camera.position||camera;const dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(camera.isOrthographicCamera)return 2*r*(camera.zoom||1)/Math.max(1e-6,camera.top-camera.bottom)*H;
  const t=Math.tan((camera.fov||60)*Math.PI/360)/(camera.zoom||1);if(d<=r)return Infinity;return r*H/(d*t);}
/* the same, for a thing at a distance already known (a crowd's piece of the world) */
function pixelsAt(camera,d,r,H){H=H||1080;if(camera.isOrthographicCamera)return 2*r*(camera.zoom||1)/Math.max(1e-6,camera.top-camera.bottom)*H;if(d<=r)return Infinity;return r*H/(d*Math.tan((camera.fov||60)*Math.PI/360)/(camera.zoom||1));}
function choose(px,prev,o){o=o||{};const s=(o.scale||1)*(o.bias||1);let lv=0;
  for(let i=0;i<3;i++){const T=TH[i]*s,cut=prev==null?T:prev<=i?T*(1-HOLD):T*(1+HOLD);if(px<cut)lv=i+1;else break;}
  return Math.max(lv,o.min||0);}
function fallback(have,lv){for(let i=Math.min(lv,2);i>=0;i--)if(have[i])return i;for(let i=0;i<3;i++)if(have[i])return i;return -1;}
let NOTED=new Set();const LISTS=new Map();
/* a model folder's list of the far copies it has (<folder>/lods.json: {lod1: [names], lod2: [names]}), so a missing copy
   is never asked for (no 404 in the console): -> Promise of {has(name, 'lod1' | 'lod2')}. No list: none of either */
function lods(base){base=String(base||'').replace(/\/?$/,'/');if(LISTS.has(base))return LISTS.get(base);
  const none={has:()=>false};const p=(root.fetch?root.fetch(base+'lods.json').then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null)).then(j=>{
    if(!j){note('no lods.json in '+base+': its models are drawn without far copies');return none;}const S={lod1:new Set(j.lod1||[]),lod2:new Set(j.lod2||[])};
    return {has:(n,k)=>!!(S[k]&&S[k].has(n)),list:j};});LISTS.set(base,p);return p;}
/* one console note for a missing detail copy, however often it is asked for: never an error */
function note(what){if(NOTED.has(what))return;NOTED.add(what);if(root.console)console.info('Detail: '+what);}

function create(o){o=o||{};let Q=o.quality||(()=>'high');const list=[];
  const D={camera:null,height:o.height||1080,scale:1,step:1,tris:0,heroes:0,counts:[0,0,0,0],
    set(x){if(x&&x.quality)Q=x.quality;return D;},
    quality(){const q=typeof Q==='function'?Q():Q;return SETTINGS[q]?q:'high';},
    begin(camera,r){D.camera=camera;if(typeof r==='number')D.height=r;else if(r&&r.getSize&&vec()){r.getSize(V);if(V.y>0)D.height=V.y;}return D;},
    px(p,r){return D.camera?pixels(D.camera,p,r,D.height):0;},
    level(px,prev,x){x=x||{};return choose(px,prev,{scale:x.important?1:D.step,bias:x.bias,min:x.min});},
    track(obj,x){const h=Object.assign({obj,levels:[],radius:1,player:false,important:0,dot:'keep',level:null,shown:null},x||{});
      if(!h.levels||!h.levels.some(Boolean))h.levels=[obj];list.push(h);return h;},
    untrack(h){const i=list.findIndex(x=>x===h||x.obj===h);if(i>=0)list.splice(i,1);},
    get tracked(){return list.length;},get handles(){return list.slice();},
    update(){if(!D.camera)return;const S=SETTINGS[D.quality()],at=[];D.counts=[0,0,0,0];
      for(const h of list){h.obj.updateWorldMatrix&&h.obj.updateWorldMatrix(true,false);const p=h.at?h.at():vec()?V.setFromMatrixPosition(h.obj.matrixWorld):h.obj.position;
        h.px=pixels(D.camera,p,h.radius,D.height);h.hero=false;if(h.obj.visible!==false)at.push(h);}
      /* the hero slots: the player first, then the most important, then the biggest on the screen */
      at.sort((a,b)=>(b.player-a.player)||((b.important||0)-(a.important||0))||(b.px-a.px));
      let slots=S.heroes;for(const h of at){if(slots<=0&&!h.player)break;h.hero=true;slots--;}
      D.heroes=at.filter(h=>h.hero).length;
      for(const h of list){let lv=h.player?0:choose(h.px,h.level,{scale:h.important?1:D.step,min:h.hero?0:1});
        if(h.important&&lv>2)lv=2;   /* never hidden by the budget */
        h.level=lv;D.counts[lv]++;const hide=lv===3&&h.dot==='hide'&&!h.important&&!h.player,show=hide?-1:fallback(h.levels,lv);
        if(show!==h.shown){h.levels.forEach((L,i)=>{if(L)L.visible=i===show;});h.shown=show;if(h.onLevel)h.onLevel(show,lv);}}},
    end(r){const t=typeof r==='number'?r:r&&r.info&&r.info.render?r.info.render.triangles:0;D.tris=t;const B=SETTINGS[D.quality()].tris;
      if(t>B)D.scale=Math.min(MAXSCALE,D.scale*(1+Math.min(.03,.01*t/B)));else if(t<B*.7)D.scale=Math.max(1,D.scale/1.005);
      const s=Math.pow(1.25,Math.round(Math.log(D.scale)/Math.log(1.25)));D.step=D.scale<=1.001?1:s;return D.scale;},
    stats(){return {quality:D.quality(),budget:SETTINGS[D.quality()].tris,tris:D.tris,scale:+D.scale.toFixed(3),step:D.step,heroes:D.heroes,levels:D.counts.slice(),tracked:list.length};}};
  return D;}
let PAGE=null;
function page(){return PAGE||(PAGE=create({}));}
const api={pixels,pixelsAt,choose,fallback,note,lods,create,page,SIZES,SETTINGS,HOLD,MAXSCALE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabDetail=api;
})(typeof window!=='undefined'?window:globalThis);
