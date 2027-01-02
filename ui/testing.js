/* Rabblings Engine: the testing tools every game has (Master Rules, "Testing tools in every game"): Debug, God mode and Go to, on the Testing tab of the
   shared menu. Off every time a game is opened; never remembered as on. Shared; our own code.
     const TEST=RabTest.create({
       where:()=>'map 3  square 10,12',                       what Debug shows first (several lines may be joined with \n)
       god:{set:on=>{...}, note:'...'},                        set is told of every change; read TEST.god at any time
       go:{label:'Go to map', options:()=>[[value,'Name'],..], to:value=>{...}, note:'...'},      how the player gets there is the game's own affair
       more:[settings of the menu]})                           any further ones for the tab
     TEST.settings          for RabMenu.create({settings:[..., ...TEST.settings]})
     TEST.frame()           once for every picture drawn: counts them and keeps the box up to date
     TEST.say(text)         a problem for the box (page errors are noted by themselves)
     TEST.god               is God mode on
     TEST.used              true from the moment God mode or Go to was used; the game sets it with TEST.used=... when another career is taken up, and marks
                            with it what it saves (TEST.name(text) puts "(tested)" after a name) */
(function(root){
'use strict';
const MARK=' (tested)';
function create(c){c=c||{};const doc=c.document||root.document,clock=c.now||(()=>root.performance.now()),bad=[];let god=false,debug=false,box=null,n=0,since=clock(),fps=0,last=0,seen=since;
  const T={used:false,get god(){return god;},get debug(){return debug;},
    say(t){t=new Date().toTimeString().slice(0,8)+' '+String(t==null?'':t).trim().slice(0,160);if(bad.length&&bad[bad.length-1].slice(9)===t.slice(9))bad.pop();bad.push(t);if(bad.length>6)bad.shift();},
    name:t=>{t=String(t||'');return T.used&&!t.endsWith(MARK)?t+MARK:t;},
    setGod(v){v=!!v;if(v===god)return;god=v;if(god)T.used=true;if(c.god&&c.god.set)c.god.set(god);},
    setDebug(v){debug=!!v;draw(true);},
    goTo(v){if(v===''||v==null||!c.go)return;T.used=true;c.go.to(v);},
    frame(){n++;const t=clock();if(t-seen>1500){n=0;since=t;}seen=t;/* the page stood still: hidden, or a picture taken of it */if(t-since>=1000){fps=Math.round(n*1000/(t-since));n=0;since=t;}if(debug&&t-last>100)draw();},
    text(){let w='';try{w=c.where?c.where():'';}catch(e){w='(nowhere yet)';}return [w,fps+' frames a second'+(god?'   GOD':''),...bad].filter(Boolean).join('\n');}};
  function draw(){last=clock();if(!debug){if(box)box.hidden=true;return;}if(!box){box=doc.createElement('div');box.id='rabdebug';box.style.cssText='position:fixed;left:8px;top:8px;z-index:50;max-width:46vw;font:12px/1.35 monospace;color:#ffe9a8;background:rgba(0,0,0,.72);padding:6px 8px;border-radius:4px;pointer-events:none;white-space:pre-wrap';doc.body.appendChild(box);}
    box.hidden=false;const t=T.text();if(box.textContent!==t)box.textContent=t;}
  if(root.addEventListener){root.addEventListener('error',e=>T.say('error: '+(e.message||e)));root.addEventListener('unhandledrejection',e=>T.say('error: '+(e.reason&&e.reason.message||e.reason)));}
  T.settings=[{id:'debug',tab:'test',label:'Debug',type:'toggle',def:false,get:()=>debug,set:T.setDebug,note:'Shows where you are in the corner, the frames a second and the last few problems found.'}];
  if(c.god)T.settings.push({id:'god',tab:'test',label:'God mode',type:'toggle',def:false,get:()=>god,set:T.setGod,note:c.god.note||'For testing: nothing can harm you.'});
  if(c.go)T.settings.push({id:'goto',tab:'test',label:c.go.label||'Go to',type:'choice',def:'',get options(){return [['','(stay)'],...c.go.options()];},get:()=>'',set:T.goTo,note:c.go.note||'For testing: start there at once.'});
  T.settings.push(...(c.more||[]).map(s=>Object.assign({tab:'test'},s)));
  return T;}
const api={create,MARK};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabTest=api;
})(typeof window!=='undefined'?window:globalThis);
