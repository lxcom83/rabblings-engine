/* Rabblings Engine: Aces of the Deep, the page. Our own code. The player's own copy is read in the page (the shared
   loading screen, ui/loadscreen.js) and never stored or sent anywhere. The menus (aotd/aotdrooms.js) and the boat's
   stations (aotd/aotdstations.js) are the original's own screens at 320 by 200, drawn on a canvas over the 3D view
   (aotd/aotdview.js); the sea is run by aotd/aotdsea.js on the shared sea parts. The Rabblings badge (ui/menu.js)
   opens the shared menu: the Original / Rabblings look of the sea, sound, and the game's own realism screen.
   Keys: the game's own F1 to F10 for the stations, Ctrl+I the status line, Alt+B blow all tanks (game); the rest are
   ours, listed in aotd/ORIGINAL-VS-OURS.md, and every one has a tab on the bar along the foot of the screen. */
(function(){
'use strict';
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search),TAU=Math.PI*2;
const KEEP=RabOptions.store('aotd');const keep={get:k=>KEEP.get(k,null),set:(k,v)=>KEEP.set(k,v)};
let LOADER=null,VER=null,OLMF=new Map(),SND=null,FILES=null,A=null,AS=null,G=null,RU=null,ROOMS=null,P=null,ST=null,V=null,VOL=null,WORDS=null,LW=null,MODS=[],CHARTPX=null,mode='load',paused=false,SAVES=null,CAREERS=null,MODREP=[];
const HOW=RabOptions.game('aotd',[{k:'screen',name:'Screen',c:'Original',r:'Rabblings',why:'At sea: the original\'s own 320 by 200 screen at its shape, or the sea filling a tall or wide screen with every station and order as a button.',start:'r'},
  {k:'look',name:'Sea',c:'Original',r:'Rabblings',why:'The sea, sky and ships: the game\'s own flat sea and shapes, or our waves, sky and Sea models where we have them.',start:'r'},
  {k:'training',name:'Training',c:'None',r:'Ours',why:'The original ships a Training screen and three lessons\' words but no set-ups and no way in. Ours adds a Training button to Single Mission, with the three lessons built by us.'},
  {k:'radio',name:'Radio log',c:'Original',r:'Messages',why:'The English copies\' radio log tells the simulator it holds no messages, so the original shows none of its dated messages; Rabblings plays them as each falls due.'},
  {k:'marks',name:'Markings',c:'Plain',r:'Historical',slider:false,why:'Plain covers the period\'s national symbols on screens, films and pictures. Historical shows them as the game had them. Only by your own choice.'}],s=>{if(window.RabAotdMask)RabAotdMask.optIn=!!(s&&s.marks==='r');if(V)V.setLook(HOW.get('look'),seaPal());if(s)setTimeout(()=>{if(typeof fit==='function'&&mode)fit();},0);});
const ui={station:'control',look:0,zoom:1.5,pan:2,chartZoom:2,menu:-1,status:false,toast:'',toastT:0};
const scr=$('scr'),ctx=scr.getContext('2d'),img=ctx.createImageData(320,200),view=$('view');
/* ---------- the picture fitted to the screen: 4:3, the original's tall pixels, in the menus; at sea aotd/aotdlayout.js */
let LAY=null;
function resizeView(w,h){if(V)V.resize(w,h);}
function fit(){if(LAY&&mode==='sea'){LAY.reset();LAY.update();return;}
  const w=innerWidth,h=innerHeight,k=Math.min(w/320,h/240),W=Math.floor(320*k),H=Math.floor(240*k),x=(w-W)>>1,y=(h-H)>>1;
  for(const c of [scr,view]){c.style.left=x+'px';c.style.top=y+'px';c.style.width=W+'px';c.style.height=H+'px';}scr.style.visibility='';resizeView(Math.max(320,Math.min(W,1280)),Math.max(240,Math.min(H,960)));}
addEventListener('resize',fit);fit();
/* ---------- the player's files */
const lc=n=>String(n).toLowerCase();
async function take(got){$('loadmsg').textContent='Reading your Aces of the Deep files...';
  try{FILES=new Map();const ents=[...got.files];let i=0;
    for(const [n,f] of ents){i++;if(LOADER&&i%10===0)LOADER.progress('Reading your Aces of the Deep files',i/ents.length);
      const k=lc(String(n).split('/').pop());if(/\.(sct|rbt|map|wav|000)$/i.test(k)){OLMF.set(k,f);continue;}
      if(/\.dfl$/i.test(k)){OLMF.set(k,f);continue;}   /* the CD's intro film (17 MB): kept as it is, not read until it is played */
      FILES.set(RabAotd.alias(k),new Uint8Array(await f.arrayBuffer()));}
    if(LOADER)LOADER.progress('Setting up',null);MODS=got.mods||[];MODREP=(got.report||[]).slice();   /* the CD's On-Line Manual's files are kept as they are, read when the Library opens */
    const need=['aod.dyn','shellvol.dyn','shapes.vol','main.tem','language.txt','shell.txt'];const miss=need.filter(n=>!FILES.has(n));
    if(miss.length)throw new Error('These files were not found: '+miss.map(s=>s.toUpperCase()).join(', ')+'. Choose the game\'s folder (the one holding AOD.EXE), the CD, or the CD\'s image (.iso).');
    const sim=RabAotd.dyn(FILES.get('aod.dyn')),sh=RabAotd.dyn(FILES.get('shellvol.dyn'));VOL=RabAotd.vol(FILES.get('shapes.vol'));
    /* the shell's files: its archive, then its loose files; the simulator's: its archive, then its loose files */
    const shellGet=n=>{n=lc(n);return sh.has(n)?sh.get(n):FILES.get(n)||(sim.has(n)?sim.get(n):null);},simGet=n=>{n=lc(n);return sim.has(n)?sim.get(n):FILES.get(n)||(sh.has(n)?sh.get(n):null);};
    A=RabAotdShell.assets(shellGet);AS=RabAotdShell.assets(simGet);SND=window.RabAotdSound?RabAotdSound.create(simGet):null;if(SND)SND.mute(KEEP.get('sound','on')==='off');
    const txt=n=>{const b=FILES.get(n);let s='';for(const c of b)s+=String.fromCharCode(c);return s.replace(/\r/g,'').split('\n');};
    WORDS=txt('shell.txt');const L=txt('language.txt'),sect=k=>{const i=L.indexOf(k);if(i<0)return [];const o=[];for(let j=i+2;j<L.length&&L[j]!=='';j++)o.push(L[j]);return o;};
    LW={menu:sect('MENU:'),damage:sect('DAMAGE:'),parts:sect('PARTS:'),misc:sect('MISC:'),dlg:sect('DLG:'),odd:sect('ODD_TEXT:'),crew:sect('CREW:'),torp:[1,2,3,4].map(n=>{const i=L.indexOf('T'+n+':'),o=[];if(i>=0)for(let j=i+1;j<L.length&&L[j]!=='';j++)o.push(L[j].trim());return o;})};
    VER=RabAotd.version(L,new Set([...FILES.keys(),...OLMF.keys()]));window.aotd.version=VER;   /* the release: floppy 4.27/4.7 or CD 4.30/4.8 */
    RU=await rules();try{G=RabAotdGame.read(simGet,RU.sea);}catch(e){if(!MODS.length)throw e;MODREP.push('With the mods loaded the game\'s tables could not be read ('+e.message+'). The mods were left off.');RU=await rules(true);G=RabAotdGame.read(simGet,RU.sea);}
    SAVES=RabSaves.open({game:'aotd',id:RabSaves.fingerprint(FILES.get('language.txt')),version:1,ruleset:{version:1},mods:MODS});CAREERS=RabAotdSaves.create(SAVES,keep);if(G.warnings.length)console.warn(G.warnings);
    ROOMS=RabAotdRooms.create({A,words:WORDS,game:G,rules:RU,keep,careers:CAREERS,told:modNote,start:goSea,leave:()=>{location.href='../index.html';},main:VER&&VER.olm?'MAIN_CD':'MAIN',library:VER&&VER.olm?openLib:null,rabblings:()=>{if(RMENU)RMENU.open();},training:()=>!!HOW.get('training'),badge:rabBadge,films:window.RabAotdFilms?RabAotdFilms.create(A,{}):null,download:(name,bytes)=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}catch(e){console.error(e);}}});
    voiceSetup();
    $('load').hidden=true;$('load').style.display='none';mode='shell';keysPad();window.aotd.ready=true;if(modTroubles().length)modNote(modTroubles());
  }catch(e){console.error(e);if(LOADER)LOADER.done();$('loadmsg').textContent=e.message;}}
async function rules(bare){const files=['career.yaml','realism.yaml','sea.yaml','damage.yaml','voice.yaml','training.yaml'],base={};
  for(const f of files){const r=await fetch('../rulesets/aotd/'+f+'?v=20261230y');if(!r.ok)throw new Error('The game\'s rules ('+f+') could not be fetched.');base[f]=RabYaml.parse(await r.text());}
  let out=base;if(!bare&&MODS.length&&RabMods.apply){try{const a=RabMods.apply(base,MODS);out=a.rules;MODREP.push(...a.report);}catch(e){console.warn(e);MODREP.push('The mods could not be applied: '+e.message);}}
  return {career:out['career.yaml'],realism:out['realism.yaml'],sea:out['sea.yaml'],damage:out['damage.yaml'],voice:out['voice.yaml'],training:out['training.yaml']};}
LOADER=RabLoad.create({box:$('loadbox'),game:'aotd',discs:true,discSkip:/^INSTALL\/(FRENCH|GERMAN|ITALIAN|SPANISH)\//i,rules:['aotd'],how:{mode:()=>HOW.mode(),set:v=>HOW.all(v)},
  about:{status:'Early test: the menus, the career, single missions and war patrols play from your own copy; the stations, the torpedo attack, escorts and aircraft are working, with some of the simulator\'s own rules still ours (listed in the game\'s notes).',
    bring:'Your Aces of the Deep folder (the DOS game: AOD.EXE, SHELL, SIM and SOUND), or the CD, or its image (.iso), zipped or not.',buy:{label:'Aces of the Deep on GOG',href:'https://www.gog.com/en/game/aces_of_the_deep'}},
  start:'Start Aces of the Deep',accept:'.dyn,.vol,.tem,.crn,.txt,.dat,.st#,.st_,.lst,.fnt,.raw,.hmp,.bnk,.sav,.sct,.rbt,.map,.zip',
  titles:[{id:'aotd',name:'Aces of the Deep',needs:['AOD.DYN','SHAPES.VOL','SHELLVOL.DYN','MAIN.TEM','LANGUAGE.TXT','SHELL.TXT'],note:'The DOS release: choose the folder holding AOD.EXE, or drop in the CD image (.iso) or a zip holding it.'}],
  ruleset:{version:1,files:['career.yaml','realism.yaml','sea.yaml','damage.yaml','voice.yaml','training.yaml']},onStart:take});
/* ---------- what went wrong with a mod (or a save), told to the player, not only the console */
function modTroubles(){return MODREP.filter(l=>!/^Mods loaded, in the order applied/.test(l));}
function modNote(lines){let B=$('modnote');if(!B){B=document.createElement('div');B.id='modnote';B.setAttribute('role','alert');document.body.appendChild(B);}B.textContent='';for(const l of lines){const p=document.createElement('p');p.textContent=l;B.appendChild(p);}
  const b=document.createElement('button');b.type='button';b.textContent='Close';b.onclick=()=>B.remove();B.appendChild(b);}
/* ---------- the Saves tab: the careers as .rabsave files (lib/saves.js; the original's own GAMEnn.SAV is still written by the game's screens) */
function savesTab(box){box.textContent='';const own=document.createElement('div'),more=document.createElement('div');box.append(own,more);
  const shell=()=>mode==='shell'&&ROOMS,career=()=>ROOMS&&ROOMS.career;
  RabMenu.savesFor({store:()=>SAVES,slots:[...Array(10).keys()].map(i=>[String(i),'Place '+(i+1)]),menu:()=>RMENU,playing:()=>!!career(),can:()=>!!(shell()&&career()),
    save:slot=>{const c=career();if(!c)return 'No career is open.';const r=SAVES.save(slot,c,c.name+', U-'+c.number);if(!r.ok)return r.error;ROOMS.careerSlot=+slot;ROOMS.saved=JSON.stringify(c);ROOMS.refresh();return '';},
    load:slot=>{const c=CAREERS.get(+slot);if(!c){modNote(['That place does not hold an Aces of the Deep career that can be read.']);return;}
      if(mode==='sea'){P=null;ui.report=ui.ask=ui.endBox=null;RED=false;if(SND)SND.engine(null);view.hidden=true;mode='shell';}ROOMS.loadCareer(c,+slot);keysPad();}}).tab(own);
  for(const o of (SAVES&&SAVES.others())||[]){const row=document.createElement('div');row.className='rab-mrow';const t=document.createElement('span');t.textContent='From another copy: '+o.label;const b=document.createElement('button');b.type='button';b.textContent='Bring in';
    b.onclick=()=>{let k=0;while(k<10&&(CAREERS.get(k)||CAREERS.taken(k)))k++;if(k<10&&SAVES.adopt(o.id,o.slot,String(k)))savesTab(box);};row.append(t,b);more.appendChild(row);}}
/* ---------- the sea */
function seaPal(){const w=P&&P.world?P.world:null,n=!w?'clear':w.light()<.25?'night':['clear','overcast','cloudy','storm'][P.mission&&P.mission.choices&&P.mission.choices.weather|0]||'clear';return AS.pal(n)||AS.pal('clear');}
let RADIO=null;   /* the player's SIM\RADIOLOG.DAT, read once */
function radioLog(){if(RADIO===null){RADIO=[];try{const f=AS.file('radiolog.dat');if(f)RADIO=RabAotd.radioLog(f,RabDyn.unpack);}catch(e){RADIO=[];}}return RADIO;}
function goSea(m){try{const RL=radioLog();m=Object.assign({radio:HOW.get('radio')?RL:RL.slice(0,RL.count|0)},m);P=RabAotdSea.create({G,mission:m,rules:RU,realism:m.realism,words:{damage:LW.damage,dlg:LW.dlg,odd:LW.odd,misc:LW.misc,sim:{}},seed:Q.get('seed')?+Q.get('seed'):undefined});}catch(e){console.error(e);toast('The mission could not be set up: '+e.message);return;}
  /* the station that answers each order, by the voice tube's order (aotd/aotdsound.js) */
  {const o0=P.order,ST2={depth:1,blow:1,telegraph:2,course:2,rudder:2,lock:5,fire:4,gun:5,silent:1,scope:5};P.order=(w,v)=>{const r=o0(w,v);if(r&&SND&&ST2[w])SND.voice(ST2[w],KEEP.get('voices','E'));return r;};}
  ST=ST||RabAotdStations.create(AS,{words:LW,G,notes,chartPx:()=>{if(!CHARTPX)try{CHARTPX=RabAotd.chart(n=>AS.file(n));}catch(e){CHARTPX={w:1,h:1,px:new Uint8Array(1)};}return CHARTPX;}});
  if(ensureView())V.setLook(HOW.get('look'),seaPal());
  ui.station='control';ui.status=true;ui.look=0;ui.menu=-1;ui.chartZoom=4;   /* the chart opens at its 20,000 m scale, a war patrol's too (seen in DOSBox, round 16, three patrols) */mode='sea';   /* the original starts a mission surfaced and stopped, the convoy reported some 30 km off */
  keysPad();}
/* the notes page (F9) as the original's (seen in DOSBox): the date, the boat and her port, the deck gun's rounds and the BOLDs, the patrol
   quadrant and the next sunset (or sunrise), the ships sunk ("none"), the tonnage */
function sunTimes(lat,day){const n=((day%365)+365)%365,dec=-23.44*Math.cos(2*Math.PI*(n+10)/365)*Math.PI/180,phi=lat*Math.PI/180,c=-Math.tan(phi)*Math.tan(dec);
  if(c>=1)return null;if(c<=-1)return null;const h=Math.acos(c)*12/Math.PI;return {rise:12-h,set:12+h};}
function notes(P){const M=P.mission,c=M.career,B=P.world.boat,D=RabAotdCareer.date(c?c.day+P.day:(M.day||14805)+P.day),N=ROOMS&&ROOMS.names;
  const tons=P.sinkings.reduce((a,s)=>a+(s.kind==='merchant'?s.tons:0),0),mw=LW.misc,hhmm=h=>{h=((h%24)+24)%24;const H=Math.floor(h),m=Math.floor((h-H)*60);return String(H).padStart(2,'0')+':'+String(m).padStart(2,'0');};
  const day=RabAotdCareer.dayOf?null:null,lat=P.lat!==undefined?P.lat:48,doy=(()=>{const d0=Date.UTC(D.y,0,1),d1=Date.UTC(D.y,D.m-1,D.d);return Math.round((d1-d0)/864e5);})(),S=sunTimes(lat,doy),hr=P.world.hour;
  let sun='';if(S){const up=hr>=S.rise&&hr<S.set;sun=(mw[118]||'Next')+' '+(up?(mw[94]||'sunset'):(mw[93]||'sunrise'))+': '+hhmm(up?S.set:S.rise);}
  const lines=[['',D.d+' '+['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][D.m-1]+' '+String(D.y).slice(2)]];
  lines.push(['U-'+(c?c.number:64)+' '+(N?N.typeName(P.type):''),c&&N?(mw[112]||'Port')+': '+N.baseName(c.base):(mw[112]||'Port')+': '+(N&&N.baseName?N.baseName(2):'')]);
  lines.push([(mw[115]||'Deck gun')+': '+(P.gun.rounds===Infinity?'-':P.gun.rounds)+' '+(mw[113]||'rounds'),(mw[116]||'BOLDs')+': '+(P.bold|0)]);
  lines.push([(mw[117]||'Patrol square')+': '+((M.orders&&M.orders.grid)||M.grid||''),sun]);
  lines.push(['','']);lines.push([mw[119]||'SHIPS SUNK',mw[120]||'TONNAGE']);if(!P.sinkings.length)lines.push(['  '+(mw[114]||'none'),'']);for(const s of P.sinkings.slice(-5))lines.push(['  '+s.name,String(s.tons)]);
  lines.push([mw[121]||'PATROL TONS',String(tons)]);lines.push([mw[122]||'CAREER TONS',String((c?c.tons:0)+tons)]);return lines;}
function toast(t){ui.toast=t;ui.toastT=performance.now()+3500;}
/* the crew's reports and the mission's end as the original's popups (aotd/aotdstations.js report): the speaker's face and the words, put away by a press or after a while */
function crewSays(t,kind,end){const f=ST?ST.faceFor(t,kind):7;ui.report={text:t,face:f,title:end?null:(ST?ST.crewName(f):''),talk:true};ui.reportT=performance.now()+Math.max(4000,60*String(t).length);}
let lastLog=0;
function seaFrame(dt){if(!P)return;const still=paused||(PAD&&PAD.holding);if(PAD)PAD.tick(Math.min(.1,dt));if(!still)P.step(Math.min(.1,dt));if(SND){SND.events(P);SND.engine(still?null:P);}
  if(P.log.length!==lastLog){const l=P.log[P.log.length-1];if(l&&l.kind!=='sent')crewSays(l.text,l.kind);lastLog=P.log.length;}
  if(ui.toast&&performance.now()>ui.toastT)ui.toast='';
  if(ui.report){if(performance.now()>ui.reportT)ui.report=null;else ui.report.talk=Math.floor(performance.now()/180)%2===0;}
  const st=ui.station,three=st==='scope'||st==='uzo'||st==='bridge'||st==='camera',full=LAY&&LAY.view();
  if((three||full)&&V){view.hidden=false;V.frame(P,{mode:full?full.mode:st,look:full&&!three?0:ui.look,zoom:ui.zoom,full:!!full});}else view.hidden=true;
  const D=ST.draw(st,P,ui);if(PAD)PAD.ringSea(D);blit(D);
  if(P.over&&P.endWait===undefined){P.endWait=Infinity;   /* the mission's last words wait for a press or a key, as the original's (seen in DOSBox, round 16: "You have returned safely to port." stayed up until Return) */RED=!!P.over.lost;const w=String(P.over.why||'');if(P.over.lost){crewSays(w+(/[.!]$/.test(w)?'':'.')+'  '+((LW.odd&&LW.odd[9])||'Game Over.'),'damage',true);if(ui.report)ui.report.lost=true;ui.reportT=Infinity;}else ui.endBox={text:w};}   /* the end's words in their own box over whatever crew popup is up (seen: over the Sound Man's) */
  if(P.over)P.endWait-=dt;
  if(P.over&&P.endWait<=0){const rep=P.report();P=null;ui.report=null;ui.endBox=null;RED=false;if(SND)SND.engine(null);view.hidden=true;mode='shell';ROOMS.result(rep);keysPad();}}
/* the boat lost: the whole screen in red as the original's Game Over (seen in DOSBox: each colour to 120 + 0.39 R, 0.4 G, 0.37 B) */
let RED=false;
/* Ctrl+D: the original asks "ABORT MISSION?"; YES goes back to the main menu, the mission not counted (seen in DOSBox: an aborted war
   patrol leaves the career as it was) */
function askAbort(){ui.ask={title:((LW.misc&&LW.misc[92])||'END MISSION')+'?',yes:(LW.misc&&LW.misc[83])||'YES',no:(LW.misc&&LW.misc[84])||'NO'};}
function answerAbort(y){ui.ask=null;if(!y||!P)return;P=null;if(SND)SND.engine(null);view.hidden=true;mode='shell';ROOMS.home('MAIN');keysPad();}
function blit(D){const d=img.data;for(let i=0;i<64000;i++){const c=D.px[i]*4;if(RED){d[i*4]=120+.39*D.pal[c];d[i*4+1]=.4*D.pal[c+1];d[i*4+2]=.37*D.pal[c+2];}else{d[i*4]=D.pal[c];d[i*4+1]=D.pal[c+1];d[i*4+2]=D.pal[c+2];}d[i*4+3]=D.clear&&D.clear[i]?0:255;}ctx.putImageData(img,0,0);
  const f=RED?'sepia(1) saturate(3) hue-rotate(-35deg) brightness(.75)':'';if(view&&view.style.filter!==f)view.style.filter=f;}
/* ---------- the loop */
let last=performance.now();
function loop(t){const dt=Math.max(0,(t-last)/1000);last=t;if(!window.aotd.still)frame(dt);requestAnimationFrame(loop);}
let pvT=0;
/* behind the vehicle preview: the screen itself with the original's own ground in its window (SHELL VPBACK.BMP, 304 by 92 at 8,26), made once a palette */
let VPB=null;function vpBack(D){if(VPB&&VPB.pal===D.pal)return VPB.tex;const pic=(A.pics('vpback.bmp')||[])[0],c=document.createElement('canvas');c.width=320;c.height=200;const g=c.getContext('2d'),im=g.createImageData(320,200);
  for(let i=0;i<64000;i++){const x=i%320,y=(i/320)|0;const q=pic&&x>=8&&x<8+pic.w&&y>=26&&y<26+pic.h?pic.px[(y-26)*pic.w+x-8]:0,v=q||D.px[i],k=v*4;   /* colour 0 lets the screen show */im.data[i*4]=D.pal[k];im.data[i*4+1]=D.pal[k+1];im.data[i*4+2]=D.pal[k+2];im.data[i*4+3]=255;}
  g.putImageData(im,0,0);const tex=new THREE.CanvasTexture(c);if(THREE.sRGBEncoding)tex.encoding=THREE.sRGBEncoding;VPB={pal:D.pal,tex};return tex;}
function ensureView(){if(!V)try{V=RabAotdView.create(THREE,view,{G,vol:VOL,pal:AS.pal('clear'),clearPal:AS.pal('clear'),seaPic:(AS.pics('sea.bmp')||[])[0],skyPic:(AS.pics('sky.bmp')||[])[0],ramps:(()=>{const b=AS.file('shades');return b?RabAotd.ramps(b):null;})(),rabblings:HOW.get('look'),models:'../deep/models/'});fit();}catch(e){console.error(e);V=null;}return V;}
function frame(dt){if(LAY&&mode==='sea'&&P)LAY.update();if(SND&&!window.aotd.still)SND.music(mode==='shell'?'shell__l.hmp':null);
  if(mode==='shell'&&ROOMS){const D=ROOMS.draw();if(!D)return;
    /* the vehicle preview: the game's own shape turning in the screen's upper part, seen through it (ours: the place) */
    if(ROOMS.screen==='VEHICLE'&&ROOMS.state.vehicle&&ensureView()){pvT+=dt;view.hidden=false;const ok=V.preview(ROOMS.state.vehicle==='type9'?'type9':ROOMS.state.vehicle,pvT,vpBack(D),ROOMS.state.view);
      if(ok){D.clear=new Uint8Array(64000);const k=ROOMS.barInk;for(let y=26;y<118;y++)for(let x=8;x<312;x++)if(!(y>=104&&D.px[y*320+x]===k))D.clear[y*320+x]=1;}   /* the 100 m bar stays over the shape */}else if(mode==='shell')view.hidden=true;
    if(PAD)PAD.ringShell(D);blit(D);}else if(mode==='sea')seaFrame(dt);}
requestAnimationFrame(loop);
if(window.RabAotdLayout)LAY=RabAotdLayout.create({mode:()=>mode,sea:()=>P,ui,how:()=>HOW.get('screen'),scr,view,resize:resizeView,act,order:id=>{if(PAD)PAD.command(id);},orders:()=>{if(PAD)PAD.orders();},answerAbort});
/* ---------- input: the pointer on the 320 by 200 screen, and keys */
const at=e=>{const r=scr.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/r.width*320),Math.floor((e.clientY-r.top)/r.height*200)];};
let drag=null;
scr.addEventListener('contextmenu',e=>e.preventDefault());
/* the ship pointed at on the chart fills the target panel; a finger or a controller's cross presses what a mouse would */
function pointAt(x,y,near){if(mode==='sea'&&P&&ui.station==='chart'&&ST&&ST.point){const id=ST.point('chart',x,y,P,ui,near);if(id)ui.pointed=id;return id;}return null;}
function pressSea(x,y,touch){if(mode!=='sea'||!P)return null;if(P.over){P.endWait=0;return null;}
  if(touch&&!ui.ask&&!(ui.report&&y>=121&&y<178)&&ui.menu<0&&pointAt(x,y,9))return null;   /* a finger on a plotted ship reads her, and gives no course */
  const r=ST.hit(ui.station,x,y,P,ui);if(r)act(r);return r;}
scr.addEventListener('pointermove',e=>{if(PAD)PAD.pointer();const [x,y]=at(e);if(mode==='shell'&&ROOMS)ROOMS.move(x,y);pointAt(x,y);if(drag&&mode==='sea'){ui.look+=(e.clientX-drag)/scr.getBoundingClientRect().width*(ui.zoom>3?.3:1.4);drag=e.clientX;}});
scr.addEventListener('pointerup',()=>{drag=null;});
scr.addEventListener('pointerdown',e=>{if(PAD)PAD.pointer();const [x,y]=at(e);const btn=e.button===2?2:1;
  if(mode==='shell'&&ROOMS){const was=ROOMS.screen;ROOMS.click(x,y,btn);if(SND&&RabAotdShell.hit(RabAotdShell.layout(A,was)||{items:[]},x,y)>=0)SND.click();
    if(e.pointerType==='touch'&&PAD&&ROOMS.screen==='NEWCARE'&&ROOMS.items().some(q=>q.type===15&&x>=q.x&&y>=q.y&&x<q.x+q.w&&y<q.y+q.h))PAD.touchName();return;}
  if(mode==='sea'&&P){const over=!!P.over,r=pressSea(x,y,e.pointerType==='touch');if(!r&&!over&&(ui.station==='scope'||ui.station==='uzo'||ui.station==='bridge'))drag=e.clientX;}});
function act(r){if(r.ask!==undefined){answerAbort(r.ask);return;}if(r.menu!==undefined)ui.menu=r.menu;if(r.ui)Object.assign(ui,r.ui);if(r.order)P.order(r.order,r.value);if(r.torp!==undefined){const k=Object.keys(Object.assign({},P.world.stock.bow,P.world.stock.stern))[r.torp];if(k)P.world.set.type=k;}
  if(r.nav){/* the navigation map's SET COURSE (aotdstations nav): a point plotted, the course to it (its first bearing on the globe), resumed or cleared */
    if(r.nav==='plot')P.navTarget=r.value;if(r.nav==='clear')P.navTarget=null;
    if((r.nav==='plot'||r.nav==='resume')&&P.navTarget&&P.lat){const D=Math.PI/180,f1=P.lat*D,f2=P.navTarget.lat*D,dl=(P.navTarget.lon-P.lon)*D,b=Math.atan2(Math.sin(dl)*Math.cos(f2),Math.cos(f1)*Math.sin(f2)-Math.sin(f1)*Math.cos(f2)*Math.cos(dl));P.order('course',(b+2*Math.PI)%(2*Math.PI));}}
  if(r.pick){const v=r.value,B=P.world.boat;
    if(r.pick==='depth'){if(v==='blow')P.order('blow');else P.order('depth',v);}
    else if(r.pick==='speed')P.order('telegraph',v);
    else if(r.pick==='course'){if(v==='l10')P.order('course',B.heading-10*Math.PI/180);else if(v==='r10')P.order('course',B.heading+10*Math.PI/180);else P.order('rudder',v==='hl'?-1:v==='hr'?1:0);}
    else if(r.pick==='time'){if(v===1)P.speed=1;else P.order('speed',v);}
    else if(r.pick==='attack'||r.pick==='gun'){if(v==='lock')P.order('lock',{bearing:B.heading+ui.look});else if(v==='fire')P.order('fire','next');else if(v==='stern'){const t=P.world.nextTube(false);if(t)P.order('fire',t);}else if(v==='gun')P.order('gun','fire');else if(v==='unman')P.order('gun','unman');else if(v==='silent')P.order('silent',!P.silent);}
    else if(r.pick==='report'){const s=P.status();toast(v==='status'?'Course '+s.course+', '+s.kn+' kn, depth '+s.depth+' m':v==='battery'?(LW.menu[16]||'Battery')+': '+s.battery+'%':v==='fuel'?(LW.menu[17]||'Fuel')+': '+s.fuel:v==='air'?(LW.menu[13]||'Oxygen')+': '+s.air+'%':v==='damage'?'Hull '+s.hull+'%':'Contacts: '+P.world.contacts.size);}
    else if(r.pick==='sound'){const L=[...P.world.contacts.values()].map(c=>Math.round(((c.bearing*180/Math.PI)%360+360)%360));toast(L.length?'Bearings: '+L.slice(0,6).join(', '):'No contacts.');}
    else if(r.pick==='stations')ui.station=v;
    else if(r.pick==='engine'){if(v==='battery'||v==='fuel')act({pick:'report',value:v});else P.order('telegraph',v);}
    else if(r.pick==='torpedoes'){if(v==='torpedo')ui.station='torpedo';else act({pick:'attack',value:v});}
    else if(r.pick==='crew'&&v==='radio')ui.station='log';   /* the voice tubes' Radio Room: the F8 page at once (round 13: the original opens no menu first) */
    else if(r.pick==='radio'&&v&&v.radio!==undefined){P.radio(v.radio);}
    else if(r.pick==='radio'){if(v==='radio')ui.station='log';   /* the Radio Room opens the F8 page (seen in DOSBox, round 12: the voice tubes' Radio Room and F8 are one page) */else act({pick:'report',value:v});}
    else if(r.pick==='watch'){if(v==='start'){ui.watch=performance.now();toast('0:00');}else if(ui.watch){const t=(performance.now()-ui.watch)/1000*(P.speed||1);toast(Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'));ui.watch=0;}}
    else if(r.pick==='map'){ui.chartZoom=Math.max(0,Math.min(6,(ui.chartZoom===undefined?4:ui.chartZoom)+(v==='out'?1:-1)));ui.station='chart';}}}
/* the game's own station keys; the radio's F10 is the Rabblings badge's in every game (Master Rules), so the radio is 0 and its tab */
const STKEYS={F1:'control',F2:'scope',F3:'uzo',F4:'bridge',F5:'chart',F6:'torpedo',F7:'damage',F8:'log',F9:'notes'};
addEventListener('keydown',e=>{if(mode==='shell'&&ROOMS){if(e.rabpad)return;   /* a controller works the menus itself (aotd/aotdpad.js) */
  if(/^F\d+$/.test(e.code)&&e.code!=='F10')e.preventDefault();ROOMS.key(e.code==='Space'?' ':e.code==='NumpadEnter'?'Enter':e.key==='Escape'?'Escape':e.code,e.key.length===1?e.key:'');if(e.code==='Escape'||e.code==='Tab')e.preventDefault();return;}
  if(mode!=='sea'||!P)return;const B=P.world.boat,k=e.code;
  if(P.over){if(!/^(Shift|Control|Alt|Meta)/.test(k)){e.preventDefault();P.endWait=0;}return;}
  if(ui.ask){e.preventDefault();if(k==='KeyY'||k==='Enter')answerAbort(true);else if(k==='KeyN'||k==='Escape')answerAbort(false);return;}
  if(STKEYS[k]){e.preventDefault();ui.station=STKEYS[k];ui.menu=-1;return;}
  if(e.ctrlKey&&k==='KeyI'){e.preventDefault();ui.status=!ui.status;return;}            /* (game) the status line */
  if(e.altKey&&k==='KeyB'){e.preventDefault();P.order('blow');return;}                  /* (game) blow all tanks */
  /* the game's own keys, from its manual's quick reference (documented: aotd/ORIGINAL-VS-OURS.md) */
  const TELE=['back','stop','1/3','2/3','full','flank'];
  if(/^Digit[1-6]$/.test(k)&&e.ctrlKey){e.preventDefault();const n=+k.slice(5),t=P.world.tubes[n-1];if(t)P.order('fire',t.n);return;}   /* Ctrl+1 to 6: fire that tube */
  if(/^Digit[1-6]$/.test(k)){P.order('telegraph',TELE[+k.slice(5)-1]);return;}                  /* 1 to 6: full astern to flank */
  if(k==='Digit0'){ui.station='radio';return;}                                                   /* (ours) the older log's page */
  if(k==='Digit9'){ui.station='camera';return;}                                                  /* the torpedo camera: F10 in the original, the badge's key here */
  const turn=ui.zoom>3?.01:.05;
  if(k==='Comma'){ui.look-=turn;}else if(k==='Period'){ui.look+=turn;}                           /* view left and right */
  else if(k==='ArrowLeft'||k==='Numpad4'){e.preventDefault();P.order('rudder',Math.max(-1,(B.orders.rudder||0)-.25));}   /* the rudder */
  else if(k==='ArrowRight'||k==='Numpad6'){e.preventDefault();P.order('rudder',Math.min(1,(B.orders.rudder||0)+.25));}
  else if(k==='Numpad5'){P.order('rudder',0);P.order('depth',Math.round(Math.max(B.depth,B.spec.periscopeDepth)));}   /* straight and level */
  else if(k==='Numpad8'||k==='ArrowUp'){e.preventDefault();if(!B.surfaced)P.order('depth',Math.max(B.spec.periscopeDepth,Math.round(B.depth)-10));}   /* planes up and down: ten metres a press (ours) */
  else if(k==='Numpad2'||k==='ArrowDown'){e.preventDefault();P.order('depth',Math.round(Math.max(B.depth,B.spec.periscopeDepth))+10);}
  else if(k==='KeyZ'){ui.zoom=ui.zoom>3?1.5:6;}else if(k==='Space'){e.preventDefault();P.order('lock',{bearing:B.heading+ui.look});}
  else if(k==='KeyP'&&e.altKey){P.order('scope',!B.orders.scope);}else if(k==='KeyP'&&e.ctrlKey){e.preventDefault();paused=!paused;}
  else if(k==='KeyP'){P.order('depth','periscope');setTimeout(()=>P&&P.order('scope',true),0);}else if(k==='KeyC'){P.order('depth','crash');}else if(k==='KeyS'&&!e.ctrlKey){P.order('depth','surface');}
  else if(k==='Equal'||k==='NumpadAdd'){P.order('speed',2);}else if(k==='Minus'||k==='NumpadSubtract'){P.order('speed',-2);}else if(k==='Enter'||k==='NumpadEnter'){e.preventDefault();P.speed=1;}
  else if(k==='KeyH'&&!e.ctrlKey){P.order('course',B.heading+ui.look);ui.look=0;}else if(k==='KeyV'){ui.look=0;}
  else if(k==='KeyD'&&e.ctrlKey){e.preventDefault();askAbort();}else if(k==='KeyD'){P.order('gun',P.gun.manned?'unman':'fire');}else if(k==='KeyA'){toast(LW.menu[49]||'AA');}
  else if(k==='KeyB'){act({pick:'report',value:'battery'});}else if(k==='KeyF'){act({pick:'report',value:'fuel'});}else if(k==='KeyO'&&!e.ctrlKey){act({pick:'report',value:'air'});}
  else if(k==='KeyO'&&e.ctrlKey){e.preventDefault();ui.menu=ui.station==='control'?0:1;ui.sub=null;}else if(k==='KeyT'){ui.station='chart';}
  else if(k==='KeyI'){const t=P.world.ships.find(s=>s.id===P.world.tdc.id);toast(t?t.spec.name+', '+t.tons+' tons.':'No target.');}
  else if(k==='Backspace'){const l=P.log[P.log.length-1];if(l)toast(l.text);}
  else if(k==='KeyR'&&e.ctrlKey){e.preventDefault();P.order('bold');}
  else if(k==='KeyG'){P.order('home');}                                                         /* (ours) head for home: the original asks for an escort in port */
  else if(k==='Escape'){ui.menu=-1;}});
/* ---------- spoken orders (input/voice.js, rulesets/aotd/voice.yaml): off until the player turns Voice on; the words go to
   the game's own key actions; the microphone button (tappable) starts and stops listening, at sea only */
let VOICE=null;
function voiceSetup(){if(!window.RabVoice||!RU||!RU.voice)return;const Y=RU.voice,Ls=Y.languages||{},nav=(navigator.language||'en').slice(0,2).toLowerCase(),L=Ls[nav]||Ls[Y.default||'en']||Object.values(Ls)[0];if(!L)return;
  VOICE=RabVoice.create({orders:L.orders,lang:L.lang,toast,act:voiceAct});VOICE.enable(mode==='sea'&&KEEP.get('voice','off')==='on');}
function voiceAct(id,n){if(mode!=='sea'||!P||(RMENU&&RMENU.isOpen()))return false;const B=P.world.boat;
  switch(id){case 'crash':return P.order('depth','crash');case 'dive':return P.order('depth',Math.max(40,Math.round(B.depth)+30));case 'periscope':return P.order('depth','periscope');
    case 'surface':return P.order('depth','surface');
    case 'fire':{if(n){const t=P.world.tubes[n-1];return t?P.order('fire',t.n):false;}return P.order('fire','next');}
    case 'telegraph':return P.order('telegraph',n);case 'silent':return P.order('silent',!!n);case 'scope':return P.order('scope',!!n);
    case 'rudder':return P.order('rudder',+n||0);case 'lock':return P.order('lock',{bearing:B.heading+ui.look});case 'gun':return P.order('gun','fire');
    case 'report':act({pick:'report',value:n});return true;case 'time':if(n===1)P.speed=1;else P.order('speed',n);return true;
    case 'station':ui.station=n;ui.menu=-1;return true;}
  return false;}
/* ---------- the Library: the CD's On-Line Manual from the player's own copy (aotd/aotdolm.js): its menus as the manual has
   them (each on the whole screen the manual's own room uses), its articles flowed page by page to fill the screen with their
   photographs beside the words, its maps, its interviewed commanders, its credits and the U-boat's two sides. Every picture
   passes the Nazi-symbol checks (aotd/aotdmask.js); its films (.RBT) are not shown yet */
let LIB=null,libAt=null,libFlow=null;
async function openLib(){const box=$('lib');box.hidden=false;mode='library';
  if(!LIB){$('libbody').textContent='Reading the manual...';const pages=new Map();for(const [k,f] of OLMF)if(/\.sct$/.test(k))pages.set(k,new Uint8Array(await f.arrayBuffer()));
    const lang=(navigator.language||'en').slice(0,2).toLowerCase();LIB=RabAotdOlm.library(pages,{lang:['fr','de'].includes(lang)?lang:'en'});window.aotd.library=LIB;
    const mp=OLMF.get('resource.map'),dt=OLMF.get('resource.000');if(mp&&dt)try{LIB.res=RabAotdOlm.resources(new Uint8Array(await mp.arrayBuffer()),new Uint8Array(await dt.arrayBuffer()));LIB.rooms=RabAotdOlm.roomScreens(LIB.res);}catch(e){console.warn(e);}}
  libHome();}
/* a whole screen (640 by 480) or a photograph as a canvas, only when it has been looked over for Nazi symbols */
function libCanvas(kind,n,cls){if(!LIB.res)return null;if(kind===1&&!RabAotdMask.olmScreen(n))return null;let I=null;try{I=RabAotdOlm.picture(LIB.res,kind,n);}catch(e){}
  if(!I||(kind===0&&!RabAotdMask.photo(n,I)))return null;const c=document.createElement('canvas');c.width=I.w;c.height=I.h;c.className=cls;c.dataset.n=n;c.dataset.kind=kind;c.getContext('2d').putImageData(new ImageData(I.rgba,I.w,I.h),0,0);return c;}
const libScreenOf=room=>LIB.rooms&&LIB.rooms.get(room);
function libClear(title,back){libFlow=null;$('libtitle').textContent=title;$('libfoot').hidden=true;$('libback').disabled=!back;$('libback').onclick=back||(()=>{});const B=$('libbody');B.innerHTML='';B.className='';B.scrollTop=0;return B;}
function libBtn(B,text,tip,fn,cls){const b=document.createElement('button');b.className=cls||'pg';b.textContent=text;if(tip)b.title=tip;b.onclick=fn;B.appendChild(b);return b;}
/* the contents (the manual's room 10 on its own screen) */
function libHome(){libAt=null;const B=libClear('Library',null);B.className='libmenu';const pic=libCanvas(1,libScreenOf(10),'libscreen');if(pic)B.appendChild(pic);
  const L=document.createElement('div');L.className='libsect';B.appendChild(L);
  for(const S of RabAotdOlm.SECTIONS){const ok=S.chapters?libChapters(S).length:S.maps?true:LIB.res;if(!ok)continue;libBtn(L,S.name,libTip(S),()=>libSection(S));}}
function libTip(S){return S.chapters?libChapters(S).map(c=>c.name).join(', '):S.maps?'The main map and the period map':S.id==='video'?'The commanders the manual interviewed (their films are not shown yet)':'The U-boat from either side';}
const libBase=id=>parseInt(id,10)%1000;
function libChapters(S){return LIB.chapters.filter(C=>C.pages.length&&S.chapters.includes(libBase(C.pages[0].id)));}
/* a menu of the manual (history, the game's reference, the appendix, the maps, the interviews, the U-boat) on its own screen */
function libSection(S){libAt={section:S.id};const B=libClear(S.name,libHome);B.className='libmenu';const pic=libCanvas(1,libScreenOf(S.room),'libscreen');if(pic)B.appendChild(pic);
  const L=document.createElement('div');L.className='libsect libcol';B.appendChild(L);
  if(S.chapters){for(const C of libChapters(S)){const h=document.createElement('h3');h.textContent=C.name;L.appendChild(h);for(const p of C.pages)libBtn(L,p.title,p.screens+' screens in the manual',()=>libArticle(p.id,0,S));
      if(S.id==='appendix'&&/support/i.test(C.name)&&RabAotdOlm.CREDITS.some(n=>RabAotdMask.olmScreen(n)))libBtn(L,'Credits (the manual\'s own screens)','The CD\'s credits, as the manual shows them',()=>libScreens('Credits',RabAotdOlm.CREDITS,S,0));}}
  else if(S.maps){for(const r of S.maps){const n=libScreenOf(r);if(n===undefined)continue;libBtn(L,r===600?'Main map':'Period map',r===600?'The main map: the ports of call and the convoy routes':'The period map: where ships were sunk in each part of the war',()=>libScreens(r===600?'Main map':'Period map',[n],S,0));}}
  else{const names=S.id==='video'?['Hans-Georg Hess','Reinhard Hardegen','Otto Kretschmer','Wilhelm Grap','Gerd Thäter','Erich Topp','Otto Westphalen','Jürgen Oesten','Newsreel']:['Starboard side','Port side'];
    S.screens.forEach((n,i)=>{if(RabAotdMask.olmScreen(n))libBtn(L,names[i]||String(n),S.id==='video'?'Their portrait (the film of the interview is not shown yet)':'The U-boat',()=>libScreens(S.name,S.screens,S,i));});}}
/* the manual's whole screens one at a time (the maps, the portraits, the credits, the U-boat's sides) */
function libScreens(title,list,S,i){const ok=list.filter(n=>RabAotdMask.olmScreen(n));if(!ok.length)return;i=Math.max(0,Math.min(i,ok.length-1));libAt={screens:title,i};
  const B=libClear(title,()=>libSection(S));B.className='libmenu libview';const c=libCanvas(1,ok[i],'libscreen libfull');if(c)B.appendChild(c);
  $('libfoot').hidden=ok.length<2;$('libn').textContent=(i+1)+' / '+ok.length;$('libprev').disabled=i===0;$('libnext').disabled=i>=ok.length-1;
  $('libprev').onclick=()=>libScreens(title,list,S,i-1);$('libnext').onclick=()=>libScreens(title,list,S,i+1);}
/* an article: all its screens' words flowed as one, each screen's photograph placed where that screen begins, beside the
   words; laid out in columns the size of the screen and turned a page at a time (two columns on a wide screen) */
function libArticle(id,page,S){const P=LIB.get(id);if(!P)return;S=S||RabAotdOlm.SECTIONS.find(x=>x.chapters&&x.chapters.includes(libBase((LIB.chapters.find(c=>c.pages.some(q=>q.id===id))||{pages:[{id}]}).pages[0].id)))||RabAotdOlm.SECTIONS[0];
  const B=libClear(P.title,()=>libSection(S));B.className='libpaged';const F=document.createElement('div');F.id='libflow';const T=document.createElement('div');T.id='libtext';F.appendChild(T);
  const shown=new Set(),links=document.createElement('div');links.className='liblinks';
  P.screens.forEach((Sc,k)=>{for(const pic of (Sc.pics||[])){if(shown.has(pic.n))continue;const c=libCanvas(0,pic.n,'libpic');if(c){shown.add(pic.n);T.appendChild(c);}}
    const mark=document.createElement('span');mark.className='libscr';mark.dataset.screen=k;T.appendChild(mark);
    /* a screen's words run on into the next screen's where the manual cut them mid-sentence (its screens were cut to fit 640 by 480) */
    const last=k===P.screens.length-1;Sc.runs.forEach((r,j)=>{let t=r.text.replace(/\s*@\s*$/,'');if(j===Sc.runs.length-1&&!last){const end=t.replace(/\s+$/,'');t=/[.!?:"')\]]$/.test(end)?end+'\n':end+' ';}
      const e=document.createElement('span');e.textContent=t;if(r.font===4)e.className='h';else if(r.font===2)e.className='s';T.appendChild(e);});
    for(const k2 of (Sc.pages||[])){const pid=String(k2.n);if(LIB.get(pid)&&!links.querySelector('[data-id="'+pid+'"]')){const b=document.createElement('button');b.dataset.id=pid;b.textContent=k2.text||LIB.get(pid).title;b.title='Open this article';b.onclick=()=>libArticle(pid,0);links.appendChild(b);}}
    for(const f of (Sc.films||[])){const b=document.createElement('button');b.textContent='Film: '+(f.text||f.n);b.disabled=true;b.title='The CD\'s film '+f.n+' (its .RBT): not shown yet';links.appendChild(b);}});
  if(links.children.length)T.appendChild(links);B.appendChild(F);
  const ids=LIB.chapters.flatMap(c=>c.pages.map(p=>p.id)),k=ids.indexOf(id);
  $('libfoot').hidden=false;   /* shown before the pages are measured, so that each page is the height it will have */
  libFlow={id,F,B,page:0,pages:1,k,ids,S};libLayout();libTurn(page==='last'?libFlow.pages-1:page|0);}
function libLayout(){const L=libFlow;if(!L)return;const W=L.B.clientWidth,H=L.B.clientHeight,gap=36,cols=W>=980?2:1,cw=Math.floor((W-48-gap*(cols-1))/cols);
  L.step=cw*cols+gap*cols;L.F.style.cssText='height:'+(H-24)+'px;column-width:'+cw+'px;column-gap:'+gap+'px;margin:12px 24px;';
  for(const c of L.F.querySelectorAll('.libpic')){c.style.maxHeight=Math.floor((H-24)*.55)+'px';c.style.maxWidth=cols===1&&W<620?'100%':Math.floor(cw*.48)+'px';}
  L.pages=Math.max(1,Math.ceil((L.F.scrollWidth+gap-2)/L.step));}
function libTurn(n){const L=libFlow;if(!L)return;n=Math.max(0,Math.min(n,L.pages-1));L.page=n;L.F.style.transform='translateX('+(-n*L.step)+'px)';libAt={id:L.id,page:n};
  $('libfoot').hidden=false;$('libn').textContent=(n+1)+' / '+L.pages;$('libprev').disabled=n===0&&L.k<=0;$('libnext').disabled=n>=L.pages-1&&L.k>=L.ids.length-1;
  $('libprev').onclick=()=>{if(L.page>0)libTurn(L.page-1);else if(L.k>0)libArticle(L.ids[L.k-1],'last');};
  $('libnext').onclick=()=>{if(L.page<L.pages-1)libTurn(L.page+1);else if(L.k<L.ids.length-1)libArticle(L.ids[L.k+1],0);};}
addEventListener('resize',()=>{if(libFlow){const p=libFlow.page;libLayout();libTurn(p);}});
function closeLib(){$('lib').hidden=true;mode='shell';libFlow=null;}
$('libclose').onclick=closeLib;
addEventListener('keydown',e=>{if(mode!=='library')return;if(e.code==='Escape'){if(libAt&&!$('libback').disabled)$('libback').click();else closeLib();}else if(e.code==='ArrowRight'&&!$('libfoot').hidden)$('libnext').click();else if(e.code==='ArrowLeft'&&!$('libfoot').hidden)$('libprev').click();},true);
/* buttons on a touch screen for what the keys do (Master Rules: every key prompt also tappable) */
function keysPad(){const K=$('keys');K.innerHTML='';K.hidden=mode!=='sea';if(VOICE)VOICE.enable(mode==='sea'&&KEEP.get('voice','off')==='on');if(mode!=='sea'){document.body.classList.remove('rsea');fit();return;}
  for(const [w,f] of [['◀',()=>ui.look-=.08],['▶',()=>ui.look+=.08],['Zoom',()=>ui.zoom=ui.zoom>3?1.5:6],['Lock',()=>P.order('lock',{bearing:P.world.boat.heading+ui.look})],['Fire',()=>P.order('fire','next')],['Dive',()=>P.order('depth','crash')],['Orders',()=>PAD&&PAD.orders()]]){
    const b=document.createElement('button');b.textContent=w;b.title=w;b.onclick=f;K.appendChild(b);}fit();}
/* ---------- the Rabblings badge and its menu */
/* (ours) the Options screen's Rabblings button (aotd/aotdrooms.js): the letter badge (ui/skins), in the screen's own colours, laid on
   at the button's left, 16 of the game's pixels high (never under 28 on the screen at the sizes the page is shown at) */
let RMENU=null,BADGE=null;const badgeImg=new Image();badgeImg.onload=()=>{const N=16,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');g.drawImage(badgeImg,0,0,N,N);BADGE={N,d:g.getImageData(0,0,N,N).data,pal:null,px:null};};
if(window.RabMenu)badgeImg.src=RabMenu.badgeSrc();
function rabBadge(D,it){const B=BADGE;if(!B)return;const key=D.pal.slice(0,1024).join(',');if(B.pal!==key){B.pal=key;B.px=new Int16Array(B.N*B.N).fill(-1);
    for(let i=0;i<B.N*B.N;i++){if(B.d[i*4+3]<128)continue;let b=0,bd=1e9;for(let k=1;k<256;k++){const e=(D.pal[k*4]-B.d[i*4])**2+(D.pal[k*4+1]-B.d[i*4+1])**2+(D.pal[k*4+2]-B.d[i*4+2])**2;if(e<bd){bd=e;b=k;}}B.px[i]=b;}}
  const x0=it.x+4,y0=it.y+Math.round((it.h-B.N)/2);for(let j=0;j<B.N;j++)for(let i=0;i<B.N;i++){const v=B.px[j*B.N+i];if(v>=0)D.px[(y0+j)*320+x0+i]=v;}}
if(window.RabMenu)try{RMENU=RabMenu.create({game:'aotd',title:'Aces of the Deep',how:HOW,saves:box=>savesTab(box),mods:{list:()=>MODS.map(m=>m.name),report:modTroubles},pause(){RMENU.was=paused;paused=true;RabClock.pause();if(SND)SND.hold(true);},resume(){RabClock.resume();if(SND)SND.hold(false);paused=!!RMENU.was;},
  settings:[{id:'sound',tab:'sound',label:'Sound',type:'toggle',get:()=>KEEP.get('sound','on')!=='off',set:v=>{KEEP.set('sound',v?'on':'off');if(SND)SND.mute(!v);},def:true,note:'The boat\'s own sounds, from your SOUND folder.'},
    {id:'voice',tab:'controls',label:'Voice',type:'toggle',get:()=>KEEP.get('voice','off')==='on',set:v=>{KEEP.set('voice',v?'on':'off');if(VOICE)VOICE.enable(v&&mode==='sea');},def:false,
     note:'Give spoken orders at sea ("crash dive", "fire tube one", "all stop"): tap the Mic button to listen. It uses your browser\'s own speech recognition; in some browsers (Chrome among them) what you say is sent to the browser maker\'s servers to be understood. We store and send no sound. '+(window.RabVoice&&(window.SpeechRecognition||window.webkitSpeechRecognition)?'':'This browser cannot hear speech.')}],
  cancel(){if(mode==='shell'&&ROOMS)ROOMS.key('Escape','');else ui.menu=-1;},fade:true});}catch(e){console.warn(e);}
/* ---------- controllers (aotd/aotdpad.js on the shared input/pad.js and ui/sticks.js) */
let PAD=null;
if(window.RabAotdPad&&window.RabPad)try{PAD=RabAotdPad.create({mode:()=>mode,sea:()=>P,ui,rooms:()=>ROOMS,act,toast,askAbort,answerAbort,click:()=>{if(SND)SND.click();},point:(x,y)=>pointAt(x,y,9),press:(x,y)=>pressSea(x,y,true),
  pause(){paused=!paused;toast(paused?'Paused':'Going on');},menu(){if(!RMENU)return;if(RMENU.isOpen())RMENU.close();else RMENU.open();},menuOpen:()=>!!(RMENU&&RMENU.isOpen())});}catch(e){console.warn(e);}
/* for the tests: the page's state, and stepping it by hand */
window.aotd={get pad(){return PAD;},get paused(){return paused;},get view(){return V;},openLib,get voice(){return VOICE;},get rooms(){return ROOMS;},get sea(){return P;},get ui(){return ui;},get mode(){return mode;},get game(){return G;},frame(n,dt){for(let i=0;i<(n||1);i++)frame(dt||1/30);},act,still:Q.get('still')==='1',ready:false};
})();
