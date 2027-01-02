/* Rabblings Engine: Red Baron 3D's Paint Shop, drawn as the game draws it. Our own code. Every picture, font and word is
   the player's own (rbshell.vol: rmmark and rmpaint .bmp .pal .pba, paintcfg.pba, rmpaint2.pba, impexp.pba, mssgpnt.pba, rmpaint.dat);
   the places, the rules and the order of things are the game's, from the original run under Wine and its program
   (see redbaron/FORMATS.md, "The Paint Shop").

     RabRBPaint.parse(scheme), scheme(base, parts)   a paint as one word: "3c" a squadron's (or an ace's) whole paint, "3c;1=38;4=@tiger"
                                     the same with the upper wing's top from paint 38 and the middle wing's bottom from a picture of the player's
     RabRBPaint.rights(W, p)         (game, 0x432f90) 2 the squadron's senior pilot: his own plane and the squadron's;
                                     1 an ace (five victories): his own; 0 neither
     RabRBPaint.assigned(p, plane, who)   the paint the pilot p has set for a type of plane: who 'self' (his own, else the squadron's) or 'squad'
     RabRBPaint.custom(name)         a picture of the player's, as the bytes of its .bmp
     RabRBPaint.create(env)          from rbrooms.js: {shop(R), plane(R, o)}
   The player's paints and pictures are kept in this browser; which of them is flown is kept with the pilot. */
(function(root){
'use strict';
const PG=()=>root.RabRBPage||(typeof require!=='undefined'?require('./rbpage.js'):null);
const hex=n=>(+n).toString(16).padStart(2,'0');
const parse=s=>{const [base,...r]=String(s||'00').split(';'),parts={};for(const x of r){const m=/^(\d+)=(.+)$/.exec(x);if(m)parts[+m[1]]=m[2];}return {base,parts};};
const scheme=(base,parts)=>[base,...Object.keys(parts||{}).filter(k=>parts[k]!=null&&parts[k]!==base).map(k=>k+'='+parts[k])].join(';');
/* (game) the senior pilot of the squadron is the one no other outranks, the better record first among equals (the program
   compares the two pilots' points; ours their victories, as the points of the others are not kept). An ace has five victories */
function rights(W,p){const K=root.RabRBCareer||(typeof require!=='undefined'?require('./rbcareer.js'):null);if(!p||p.status!=='active')return 0;
  const mates=K.roster(W,p).filter(x=>x.status==='active'),mine=p.victories.length;
  if(!mates.some(x=>x.rank>p.rank||x.rank===p.rank&&x.kills>mine))return 2;return mine>=5?1:0;}
/* ---- what is kept: the paints by plane, {plane: {name: scheme}}, and the pictures, {name: the .bmp in base 64} ---- */
const get=(k)=>{try{return JSON.parse(localStorage.getItem('rb3d.'+k)||'{}')||{};}catch(e){return {};}},put=(k,v)=>{try{localStorage.setItem('rb3d.'+k,JSON.stringify(v));return true;}catch(e){return false;}};
const paints=plane=>get('paint.cfg')[plane]||{},pictures=()=>get('paint.tex');
function setPaint(plane,name,s){const a=get('paint.cfg');a[plane]=a[plane]||{};if(s==null)delete a[plane][name];else a[plane][name]=s;return put('paint.cfg',a);}
const made=new Map();
function custom(name){if(made.has(name))return made.get(name);const t=pictures()[name];let b=null;if(t)try{b=Uint8Array.from(atob(t),c=>c.charCodeAt(0));}catch(e){b=null;}made.set(name,b);return b;}
function setPicture(name,bytes){const a=pictures();let s='';for(let i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);a[name]=btoa(s);if(!put('paint.tex',a))return false;made.set(name,bytes);return true;}
function assigned(p,plane,who){const a=p&&p.paint;if(!a)return null;const of=w=>{const n=a[w]&&a[w][plane];return n&&paints(plane)[n]||null;};return who==='self'?of('self')||of('squad'):of('squad');}
/* a picture of the game's as a Windows .bmp of 256 colours, for the player's own paint program */
function toBMP(pic,pal){const st=(pic.w+3)&~3,b=new Uint8Array(1078+st*pic.h),v=new DataView(b.buffer);b[0]=66;b[1]=77;v.setUint32(2,b.length,true);v.setUint32(10,1078,true);v.setUint32(14,40,true);v.setInt32(18,pic.w,true);v.setInt32(22,pic.h,true);v.setUint16(26,1,true);v.setUint16(28,8,true);v.setUint32(34,st*pic.h,true);v.setUint32(46,256,true);
  for(let i=0;i<256;i++){b[54+i*4]=pal[i*4+2];b[55+i*4]=pal[i*4+1];b[56+i*4]=pal[i*4];}for(let y=0;y<pic.h;y++)b.set(pic.px.subarray(y*pic.w,(y+1)*pic.w),1078+(pic.h-1-y)*st);return b;}
/* (game) the paint's part numbers and the words of rmpaint.dat that name them */
const WORDS=['Fuselage','Upper Wing Top','Upper Wing Bottom','Middle Wing Top','Middle Wing Bottom','Lower Wing Top','Lower Wing Bottom','Rudder','Wheel','Elevator Top','Elevator Bottom'];
const FILE=['fuselage','upperw-t','upperw-b','midw-t','midw-b','lowerw-t','lowerw-b','rudder','wheel','elev-t','elev-b'];   /* (ours) the names a picture goes out under: eight letters at most, no two alike */
const SELF={x:[275],head:[358]},BOTH={x:[230,430],head:[313,514]},ROW0=85,STEP=43;   /* (game) the shop's columns and rows */
const BOX=[22,148,208,160],VIEW=[258,76,364,304];   /* (game) the part's picture, the plane's */
function create(env){
  const doc=document,vol=env.vol,P_=PG(),K=root.RabRBCareer,C=root.RabRBCampaign,cache={},once=(k,f)=>k in cache?cache[k]:(cache[k]=f());
  const pic=n=>once('p:'+n,()=>{const b=vol.get(n);try{return b?root.RabRB.bitmap(b):null;}catch(e){return null;}}),pba=n=>once('a:'+n,()=>{const b=vol.get(n);try{return b?root.RabRBShell.pictures(b):[];}catch(e){return [];}});
  const pal=n=>once('l:'+n,()=>{const b=vol.get(n);return b?root.RabRB.palette(b):null;}),font=n=>once('f:'+n,()=>{const b=vol.get(n);try{return b?P_.font(b):null;}catch(e){return null;}});
  const words=()=>once('w',()=>{const b=vol.get('rmpaint.dat');try{return b?C.strings(b):new Map();}catch(e){return new Map();}}),WD=(t)=>{for(const v of words().values())if(v.replace(/\s+$/,'')===t)return v.trim();return t;};
  /* (game) a sentence of rmpaint.dat found by how it starts, its %s filled in */
  const say=(start,mine,...a)=>{let s=mine;for(const v of words().values())if(v.startsWith(start)){s=v.trim();break;}let i=0;return s.replace(/%s/g,()=>a[i++]);};
  const pct=(v,of)=>(v/of*100)+'%',files=()=>{const r=env.rb();return r&&r.files;};
  const url=(p,PL)=>once('u:'+PL.id+':'+p.w+'x'+p.h+':'+(p.uid=p.uid||++uid),()=>{const c=doc.createElement('canvas');c.width=p.w;c.height=p.h;const g=c.getContext('2d'),im=g.createImageData(p.w,p.h);for(let i=0;i<p.w*p.h;i++){const q=p.px[i];if(!q)continue;im.data[i*4]=PL[q*4];im.data[i*4+1]=PL[q*4+1];im.data[i*4+2]=PL[q*4+2];im.data[i*4+3]=255;}g.putImageData(im,0,0);return c.toDataURL();});let uid=0;
  const sqWord=q=>!q?'':/^\d+( RNAS)?$/.test(q.name)?q.name+' Squadron':q.name.replace(/\s+/g,' ');
  /* the page, its plates (pictures up and down, as the rooms' own) and its boxes */
  function page(R,palName){const PL=pal(palName),pg=P_.page(640,480),near=(r,g,b)=>P_.near(PL,r,g,b);PL.id=palName;let bits=[],top=[];
    const B={pg,PL,near,ink:near(20,14,8),white:near(255,255,255),red:near(150,20,16),green:near(140,150,60),
      show(){pg.paint(env.sc,PL);},clear(){for(const b of bits.concat(top))b.remove();bits=[];top=[];B.box=null;},
      text:(f,s,x,y,c)=>{(R.chalk||(R.chalk=[])).push({s:String(s),x,y});const F=font(f);if(F)pg.text(F,String(s),x,y,c);},centre:(f,s,cx,y,c)=>{const F=font(f);if(F)B.text(f,s,Math.round(cx-F.width(String(s))/2),y,c);},
      hot(id,x,y,w,h,tip,fn,o={}){const b=doc.createElement('button');b.type='button';b.className='rhot'+(o.cls?' '+o.cls:'');b.dataset.id=id;b.title=tip;b.setAttribute('aria-label',tip);
        b.style.cssText='position:absolute;padding:0;margin:0;border:0;background:transparent;cursor:pointer;z-index:'+(o.z||3)+';left:'+pct(x,640)+';top:'+pct(y,480)+';width:'+pct(w,640)+';height:'+pct(h,480);b.onclick=()=>{env.click();fn(b);};R.append(b);(o.z>3?top:bits).push(b);return b;},
      plate(id,u,d,x,y,tip,fn,o={}){if(!u)return B.hot(id,x,y,o.w||90,o.h||26,tip,fn,o);const b=B.hot(id,x,y,u.w,u.h,tip,fn,Object.assign({cls:'plate free'},o));for(const [c,p] of [['up',u],['down',d||u]]){const m=doc.createElement('img');m.className=c;m.alt=c==='up'?tip:'';m.src=url(p,PL);b.append(m);}return b;},
      /* a board laid over the page (the lists): a canvas of its own, as the plane turns behind it; a click beside it does nothing */
      over(x,y,w,h){B.shut();const s=doc.createElement('div'),c=doc.createElement('canvas'),q=P_.page(w,h);s.style.cssText='position:absolute;inset:0;z-index:4';s.dataset.padBlock='1';c.width=w;c.height=h;c.style.cssText='position:absolute;z-index:5;left:'+pct(x,640)+';top:'+pct(y,480)+';width:'+pct(w,640)+';height:'+pct(h,480);R.append(s,c);top.push(s,c);
        return B.box={x,y,pg:q,show(){q.paint(c,PL);}};},
      add(e){R.append(e);top.push(e);return e;},shut(){for(const t of top)t.remove();top=[];B.box=null;},
      keys(map){if(R.boardKeys)removeEventListener('keydown',R.boardKeys,true);const H=e=>{if(!R.isConnected){removeEventListener('keydown',H,true);return;}if(e.target&&/INPUT/.test(e.target.tagName)&&!/Escape|Enter/.test(e.code))return;const f=map[e.code];if(f){e.preventDefault();e.stopImmediatePropagation();f();}};R.boardKeys=H;addEventListener('keydown',H,true);}};
    return B;}
  /* ---- the lists: Configurations, Aircraft, Export Texture (game: a board of 195 dots, a list with arrows, its plates) ---- */
  /* o: {set, pic, y, lineY, rows, sel, plates: [[id, up picture, x, y, tip, fn(chosen)]], up: [pic, x, y], down: [...], field, font, step} */
  function list(B,o){const S=pba(o.set),bg=S[o.pic]||{w:195,h:448},x0=o.x,y0=o.y,BX=B.over(x0,y0,bg.w,bg.h),lines=Math.floor((o.foot-o.lineY)/o.step);let sel=o.sel==null?-1:o.sel,first=0,rows=[],field=null;
    if(sel>=lines)first=sel-lines+1;
    const draw=()=>{for(const r of rows)r.remove();rows=[];const q=BX.pg;if(S[o.pic])q.blit(S[o.pic],0,0,{solid:true});else{q.fill(0,0,bg.w,bg.h,B.ink);}const F=font(o.font);
      o.rows.slice(first,first+lines).forEach((t,i)=>{const k=first+i,y=o.lineY+i*o.step;if(F)q.text(F,t,38,y,k===sel?(o.lit||B.white):(o.dim||B.green));rows.push(B.hot('pick-'+k,x0+34,y0+y,150,o.step,t,()=>{sel=k;if(field)field.value=o.rows[k];draw();},{z:6}));});BX.show();};
    const A=o.arrows||[1,2,3,4];B.plate('list-up',S[A[0]],S[A[1]],x0+(o.ax||8),y0+(o.ay||[60,363])[0],'Up the list',()=>{if(first>0){first--;draw();}},{z:6,w:20,h:20});B.plate('list-down',S[A[2]],S[A[3]],x0+(o.ax||8),y0+(o.ay||[60,363])[1],'Down the list',()=>{if(first+lines<o.rows.length){first++;draw();}},{z:6,w:20,h:20});
    if(o.field){field=doc.createElement('input');field.type='text';field.maxLength=8;field.spellcheck=false;field.autocomplete='off';field.dataset.id='field';field.setAttribute('aria-label',o.field[4]);field.title=o.field[4];field.value=o.field[5]||'';
      field.style.cssText='position:absolute;z-index:6;box-sizing:border-box;border:0;outline:0;background:transparent;color:#fff;font:400 2.5cqh Arial,sans-serif;padding:0 .4em;left:'+pct(x0+o.field[0],640)+';top:'+pct(y0+o.field[1],480)+';width:'+pct(o.field[2],640)+';height:'+pct(o.field[3],480);B.add(field);setTimeout(()=>{try{field.focus({preventScroll:true});}catch(e){}},0);}
    const pick=()=>({k:sel,name:field?field.value.trim():o.rows[sel]});
    for(const [id,up,x,y,tip,fn] of o.plates)B.plate(id,...(up.length?up:[S[up],S[up+1]]),x0+x,y0+y,tip,()=>fn(pick()),{z:6});
    draw();return {get sel(){return sel;},move(d){const n=Math.max(0,Math.min(o.rows.length-1,sel+d));if(o.rows.length&&n!==sel){sel=n;if(sel<first)first=sel;if(sel>=first+lines)first=sel-lines+1;if(field)field.value=o.rows[sel];draw();}},ok(){o.plates[0][5](pick());}};}
  /* (game) a message in its box (mssgpnt.pba at 168, 174), with one or two answers */
  function ask(B,text,yes,no,then){const S=pba('mssgpnt.pba'),bp=S[0]||{w:305,h:132},x0=168,y0=174,BX=B.over(x0,y0,bp.w,bp.h),F=font('rmmain.pft'),q=BX.pg;if(S[0])q.blit(S[0],0,0,{solid:true});else q.fill(0,0,bp.w,bp.h,B.near(220,180,110));
    const lines=F?q.wrap(F,text,266):[text];lines.slice(0,3).forEach((l,i)=>{if(F)q.text(F,l,Math.round((bp.w-F.width(l))/2),26+i*21-(lines.length>2?8:0),B.ink);});BX.show();
    const word=(id,t,x,fn)=>{const b=B.plate(id,S[1],S[2],x0+x,y0+90,t,()=>{B.shut();fn&&fn();},{z:6,w:91,h:27}),c=doc.createElement('canvas'),g=P_.page(91,27);c.width=91;c.height=27;c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';if(F)g.text(F,t,Math.round(45-F.width(t)/2),4,B.ink);g.paint(c,B.PL);   /* the word over its plate */
      const x2=c.getContext('2d'),im=x2.getImageData(0,0,91,27);for(let k=0;k<91*27;k++)im.data[k*4+3]=g.px[k]?255:0;x2.putImageData(im,0,0);b.append(c);return b;};
    if(no){word('yes',yes,31,then);word('no',no,183,null);}else word('yes',yes,107,then);}

  /* ---------------- the shop: the squadron's planes and the paint each is flown in ---------------- */
  async function shop(R){const W=await env.W(),p=env.pilot();if(!R.isConnected)return;if(!W||!p){env.done('squadron');return;}
    const B=page(R,'rmmark.pal'),full=rights(W,p)===2,L=full?BOTH:SELF,S=pba('rmmark.pba'),sq=W.sq.get(p.squadron),planes=sq?[...new Set(K.planesOf?K.planesOf(W,sq,p.day):sq.planes.filter(x=>x.from<=p.day&&p.day<=x.to&&W.has(x.plane)).map(x=>x.plane))]:[];
    p.paint=p.paint||{};let L1=null;
    const word=t=>{const F=font('times14.pft');return F&&F.width(t)>150?t.slice(0,16):t;};
    const draw=()=>{B.clear();const bg=pic('rmmark.bmp');if(bg)B.pg.blit(bg,0,0,{solid:true});if(S[0])B.pg.blit(S[0],136,0);
      const shade=(s,x,y,c)=>{B.text('times14.pft',s,x+1,y+1,B.near(40,28,28));B.pg.text(font('times14.pft'),s,x,y,c);};
      const F=font('times14.pft'),mid=(s,cx,y,c)=>shade(s,Math.round(cx-(F?F.width(s):0)/2),y,c);shade('Available Aircraft',10,49,B.red);mid('Self Assignments',L.head[0],49,B.red);if(full)mid('Squadron Assignments',L.head[1],49,B.red);
      planes.slice(0,9).forEach((k,i)=>{const y=ROW0+i*STEP;shade(env.pname(k),10,y+5,B.near(60,48,48));
        (full?['self','squad']:['self']).forEach((who,c)=>{const names=Object.keys(paints(k)),now=p.paint[who]&&p.paint[who][k],t=!names.length?'None Available':now&&names.includes(now)?now:'Unassigned',u=S[PL_BTN];
          if(u)B.pg.blit(u,L.x[c],y);else{B.pg.fill(L.x[c],y,168,32,B.near(205,160,90));B.pg.rect(L.x[c],y,168,32,B.ink);}B.centre('times14.pft',word(t),L.x[c]+84,y+6,B.ink);
          const b=B.hot(who+'-'+k,L.x[c],y,168,32,env.pname(k)+', '+(who==='self'?'your own plane':'the squadron\'s planes')+': '+t,()=>{if(names.length)choose(k,who,names);});b.dataset.paint=t;if(!names.length)b.disabled=true;});});
      B.plate('paintplane',S[1],S[2],0,340,'Paint a plane',()=>env.done('paintplane'),{w:152,h:33});B.plate('back',S[3],S[4],0,390,'Back to Squadron Ops (Escape)',()=>env.done('squadron'),{w:152,h:33});B.show();
      B.keys({Escape:()=>{if(B.box)B.shut();else env.done('squadron');},Enter:()=>{if(B.box&&L1)L1.ok();else{const a=doc.activeElement;if(a&&a.click&&R.contains(a))a.click();}},ArrowUp:()=>B.box&&L1&&L1.move(-1),ArrowDown:()=>B.box&&L1&&L1.move(1)});};
    const choose=(k,who,names)=>{const now=p.paint[who]&&p.paint[who][k];
      L1=list(B,{set:'paintcfg.pba',pic:0,x:221,y:15,lineY:62,foot:382,step:20,font:'times14.pft',lit:B.white,dim:B.near(190,180,180),rows:['Unassign',...names],sel:now?1+names.indexOf(now):0,
        plates:[['select',5,6,389,'Fly it in this paint',({k:i})=>{p.paint[who]=p.paint[who]||{};if(i>0)p.paint[who][k]=names[i-1];else delete p.paint[who][k];env.save();draw();}],['cancel',7,97,389,'Leave it as it is (Escape)',()=>B.shut()]]});};
    draw();}
  let PL_BTN=5;

  /* ---------------- Paint Plane: a part, a squadron's (or an ace's) picture of it, and the plane in them ---------------- */
  async function plane(R){const W=await env.W(),p=env.pilot();if(!R.isConnected)return;const F=files(),MO=env.rb()&&env.rb().model;if(!W||!p||!F||!MO){env.done('squadron');return;}
    const B=page(R,'rmpaint.pal'),S=pba('rmpaint.pba'),sq=W.sq.get(p.squadron),planes=[...new Set((sq?sq.planes:[]).filter(x=>x.from<=p.day&&p.day<=x.to&&W.has(x.plane)).map(x=>x.plane))];if(!planes.length){env.done('paintshop');return;}
    const names=F.names(),GP=env.rb().pal,V=env.viewer();let k=planes[0],parts=[],at=0,chosen=null,cur=null,dirty=false,L1=null;
    const texName=(n,s)=>'03'+hex(k)+hex(n)+s+'.bmp',has=(n,s)=>s[0]==='@'?!!custom(s.slice(1)):F.has(texName(n,s));
    /* (game) the parts in the order of the plane's own list of materials; the pictures by number: the squadrons', then the aces' (191 and on) */
    const partsOf=()=>{const b=F.get('03'+hex(k)+'9000.dml'),PT=root.RabRB.PARTS,out=[];if(b)for(const m of root.RabRB.materials(b)){const n=m.file&&PT[m.file.replace(/\.bmp$/,'')];if(n!=null&&!out.includes(n)&&listOf(n).length)out.push(n);}return out;};
    const listOf=n=>{const a='03'+hex(k)+hex(n);return once('s:'+a,()=>names.filter(x=>x.length===12&&x.startsWith(a)&&x.endsWith('.bmp')).map(x=>x.slice(8-2,8)).sort());};
    const nameOf=s=>{if(s[0]==='@')return s.slice(1);const n=parseInt(s,16);if(n>=191){const a=(W.pilots||[]).find(x=>x.no===n-191);return a?a.name:'Ace '+(n-191);}return sqWord(W.sq.get(n))||'Paint '+n;};
    const picOf=(n,s)=>{try{const b=s[0]==='@'?custom(s.slice(1)):F.get(texName(n,s));return b?root.RabRB.bitmap(b):null;}catch(e){return null;}};
    const now=()=>{const q=parse(cur);return q.parts[parts[at]]||q.base;};
    const begin=()=>{parts=partsOf();at=0;const own=MO.schemeFor(k,{squadron:p.squadron,squadrons:W.squadrons})||MO.schemes(k)[0]||'00';cur=own;chosen=now();dirty=false;V.show({cls:3,no:k,scheme:cur,page:1,still:true});};
    const wear=()=>V.show({cls:3,no:k,scheme:cur,page:1,still:true,keep:true});
    const risk=(start,mine,then)=>{if(!dirty){then();return;}ask(B,say(start,mine),WD('Continue'),WD('Cancel'),then);};
    const step=d=>{at=(at+d+parts.length)%parts.length;chosen=now();draw();};
    const tex=d=>{const L=listOf(parts[at]),i=L.indexOf(chosen),j=i<0?0:Math.max(0,Math.min(L.length-1,i+d));chosen=L[j];draw();};   /* (game) it stops at either end */
    const apply=()=>{const q=parse(cur);q.parts[parts[at]]=chosen;const was=cur;cur=scheme(q.base,q.parts);if(was!==cur){dirty=true;wear();}draw();};
    const exit=()=>risk('The changes','Leave without keeping this paint?',()=>env.done('paintshop'));
    const load=()=>{const P1=paints(k),N=Object.keys(P1);if(!N.length){ask(B,say('Sorry, there','No paint has been kept for this plane yet.'),WD('Continue'));return;}
      L1=list(B,{set:'paintcfg.pba',pic:0,x:221,y:15,lineY:62,foot:382,step:16,font:'arial10.pft',rows:N,sel:0,
        plates:[['select',5,6,389,'Paint the plane as this one',({k:i})=>{if(i<0)return;const go=()=>{cur=P1[N[i]];chosen=now();dirty=false;wear();B.shut();draw();};B.shut();risk('Your changes will be lost if you select a new c','Change to that paint without keeping this one?',go);}],['cancel',7,97,389,'Back (Escape)',()=>B.shut()],
          ['delete',11,52,416,'Delete this one',({k:i})=>{if(i<0)return;const n=N[i];ask(B,say('Are you sure you wish to del','Delete %s, a paint of the %s?',n,env.pname(k)),WD('Yes'),WD('No'),()=>{setPaint(k,n,null);draw();});}]]});};
    const clean=s=>String(s||'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,8);
    const save=()=>{const N=Object.keys(paints(k));
      L1=list(B,{set:'paintcfg.pba',pic:13,x:221,y:15,lineY:62,foot:382,step:16,font:'arial10.pft',rows:N,sel:-1,field:[22,423,152,24,'A name of up to eight letters'],
        plates:[['savecfg',pba('impexp.pba').slice(2,4),6,389,'Keep this paint under the name typed',({name})=>{const n=clean(name);if(!n){ask(B,say('A file name','Give the paint a name first.'),WD('Continue'));return;}
            const go=()=>{const ok=setPaint(k,n,cur);if(ok)dirty=false;B.shut();draw();if(!ok)ask(B,'There is no room left in this browser to keep it.',WD('Continue'));};
            if(N.includes(n))ask(B,say('A configuration','There is a paint of that name. Replace it?'),WD('Yes'),WD('No'),go);else go();}],['cancel',7,97,389,'Back (Escape)',()=>B.shut()]]});};
    const planeList=()=>{L1=list(B,{set:'rmpaint2.pba',pic:8,ax:9,ay:[39,340],x:426,y:21,lineY:45,foot:366,step:16,font:'arial10.pft',arrows:[0,1,2,3],rows:planes.map(env.pname),sel:planes.indexOf(k),
        plates:[['select',4,6,369,'Paint this plane',({k:i})=>{if(i<0||planes[i]===k){B.shut();return;}B.shut();risk('Your changes will be lost if you select a new p','Change planes without keeping this paint?',()=>{k=planes[i];begin();draw();});}],['cancel',6,98,369,'Back (Escape)',()=>B.shut()]]});};
    /* Export gives the player the picture as a .bmp of 256 colours; Import takes one back (ours: by the browser's own file
       boxes, where the game lists its Paint folder). (game) no wider nor taller than 256, and of 256 colours */
    const exportTex=()=>{const q=picOf(parts[at],chosen);if(!q)return;L1=list(B,{set:'impexp.pba',pic:0,ax:9,ay:[60,360],x:221,y:15,lineY:62,foot:382,step:16,font:'arial10.pft',arrows:[6,7,8,9],rows:[],sel:-1,field:[22,423,152,24,'A name of up to eight letters',FILE[parts[at]]],
        plates:[['savetex',2,6,389,'Save the picture to your computer',({name})=>{const n=clean(name)||'texture',a=doc.createElement('a'),b=chosen[0]==='@'?custom(chosen.slice(1)):toBMP(q,q.pal||GP);a.href=URL.createObjectURL(new Blob([b],{type:'image/bmp'}));a.download=n+'.bmp';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);B.shut();}],['cancel',4,97,389,'Back (Escape)',()=>B.shut()]]});};
    const take=async f=>{let n=clean(f.name.replace(/\.[^.]*$/,''))||'picture';const b=new Uint8Array(await f.arrayBuffer());let q=null;try{if(b[0]===66&&b[1]===77)q=root.RabRB.bitmap(b);}catch(e){q=null;}const no=t=>ask(B,t,WD('Continue'));
      if(!q){no(say('Error loading','%s could not be read as a .bmp picture.',n));return;}if(!q.pal){no(say('BMP file %s is not','%s has too many colours: it must have 256.',n));return;}if(q.w>256||q.h>256){no(say('Custom','That picture is too big: 256 by 256 at most.'));return;}
      {const had=pictures();let k=1;const n0=n,same=x=>{const o=custom(x);return !!o&&o.length===b.length&&o.every((v,i)=>v===b[i]);};while(had[n]&&!same(n)){k++;n=n0.slice(0,8-String(k).length)+k;}}   /* a name already taken by another picture gets a number: a kept paint may be wearing that one */
      if(!setPicture(n,b)){no('There is no room left in this browser to keep it.');return;}MO.forget&&MO.forget('@'+n);chosen='@'+n;draw();};
    const importTex=()=>{const i=doc.createElement('input');i.type='file';i.accept='.bmp,image/bmp';i.dataset.id='texfile';i.style.display='none';R.append(i);i.onchange=()=>{const f=i.files[0];i.remove();if(f)take(f);};i.click();};
    const draw=()=>{B.clear();const bg=pic('rmpaint.bmp');if(bg)B.pg.blit(bg,0,0,{solid:true});if(S[0])B.pg.blit(S[0],166,0);const F1='arial10.pft';
      B.text(F1,WD(WORDS[parts[at]]||''),62,101,B.white);B.text(F1,nameOf(chosen),62,350,B.white);B.centre('times12.pft',env.pname(k),439,58,B.ink);
      const arrows=(id,x,y,tip,f)=>{B.plate(id+'-up',S[1],S[2],x,y,tip+': back',()=>f(-1),{w:20,h:17});B.plate(id+'-down',S[3],S[4],x,y+20,tip+': on',()=>f(1),{w:20,h:17});};
      arrows('part',29,94,'Plane part',step);arrows('tex',29,343,'Squadron texture',tex);
      B.plate('apply',S[5],S[6],13,388,'Put this picture on the plane',apply);B.plate('undo',S[7],S[8],125,388,'Back to the picture the plane wears',()=>{chosen=now();draw();});B.plate('import',S[9],S[10],13,429,'A picture of your own: a .bmp of 256 colours, up to 256 by 256',importTex);B.plate('export',S[11],S[12],125,429,'Save this picture to your computer, to paint on',exportTex);
      B.plate('load',S[13],S[14],266,389,'A paint you have kept',load);B.plate('save',S[15],S[16],266,430,'Keep this paint',save);B.plate('planes',S[17],S[18],501,389,'Another plane',planeList);B.plate('exit',S[19],S[20],501,430,'Back to the Paint Shop (Escape)',exit);
      B.plate('up',S[21],S[22],421,385,'Turn it over (Up)',()=>V.turn(0,.35));B.plate('left',S[23],S[24],400,409,'Turn it left (Left)',()=>V.turn(-.5,0));B.plate('right',S[25],S[26],458,409,'Turn it right (Right)',()=>V.turn(.5,0));B.plate('down',S[27],S[28],422,446,'Turn it back (Down)',()=>V.turn(0,-.35));B.plate('zoom',S[29],S[30],422,409,'Nearer or further (Z)',()=>V.zoom());
      const q=parts.length?picOf(parts[at],chosen):null;R.dataset.part=WORDS[parts[at]]||'';R.dataset.tex=nameOf(chosen);R.dataset.scheme=cur;B.show();
      if(q){const c=doc.createElement('canvas'),g=c.getContext('2d'),im=g.createImageData(q.w,q.h),PL=q.pal||GP;for(let i=0;i<q.w*q.h;i++){const d=q.px[i];im.data[i*4]=PL[d*4];im.data[i*4+1]=PL[d*4+1];im.data[i*4+2]=PL[d*4+2];im.data[i*4+3]=255;}c.width=q.w;c.height=q.h;g.putImageData(im,0,0);
        const z=Math.min(1,BOX[2]/q.w,BOX[3]/q.h),w=q.w*z,h=q.h*z,t=env.sc.getContext('2d');t.imageSmoothingEnabled=false;t.fillStyle='#080602';t.fillRect(...BOX);t.drawImage(c,Math.round(BOX[0]+(BOX[2]-w)/2),Math.round(BOX[1]+(BOX[3]-h)/2),w,h);t.imageSmoothingEnabled=true;}};
    B.keys({Escape:()=>{if(B.box)B.shut();else exit();},Enter:()=>{if(B.box){const y=R.querySelector('.rhot[data-id=yes]');if(y)y.click();else if(L1)L1.ok();}else{const a=doc.activeElement;if(a&&a!==doc.body&&R.contains(a))a.click();}},ArrowUp:()=>B.box?L1&&L1.move(-1):V.turn(0,.35),ArrowDown:()=>B.box?L1&&L1.move(1):V.turn(0,-.35),ArrowLeft:()=>B.box||V.turn(-.5,0),ArrowRight:()=>B.box||V.turn(.5,0),KeyZ:()=>B.box||V.zoom()});
    V.start(VIEW);begin();draw();}
  return {shop,plane};}
const api={parse,scheme,rights,assigned,custom,setPaint,paints,toBMP,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBPaint=api;
})(typeof window!=='undefined'?window:globalThis);
