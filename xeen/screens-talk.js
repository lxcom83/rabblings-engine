/* Classic mode's words from the maps, as the original shows them: the small sign beside the arrows, names over doors and on signposts in the view, long
   texts page by page, people with their faces, "Who will ...?", yes and no, one two three, and the line for a password. Read by us from the player's CD
   program (210b:0544 to 0819, 1b98:397f, 3c31, 403a, 468d, 2f65). The words are the player's files' own. Our own code. */
(function(root){
'use strict';
const TICK=1000/18.2,X=[10,45,81,117,153,189],FACES=X.map((x,i)=>[x,150,32,32,'F'+(i+1)]);
/* where the words over the view go: small or large letters, ink, row */
const SIGN={2:'\x02\x0c08\x03c\t116\x0b025%s\x03l\x0cd\x01',3:'\x0c04\x03c\t116\x0b030%s\x03l\x0cd',4:'\x0c08\x03c\t120\x0b088%s\x03l\x0cd',39:'\x02\x0c08\x03c\t116\x0b090%s\x03l\x0cd\x01'};
function create(H){
 const s=H.screen,W=(a,b)=>H.word(a,b),F=root.XeenProgram.fmt,put=(f,...a)=>{let i=0;return f.replace(/%[sud]/g,()=>String(a[i++]));};let held={sign:'',message:'',person:null,page:null},n=0;
 const faceFile=n=>'face'+String(n).padStart(2,'0')+'.fac',PERSON='\r\x0cd\x01\x0b014\x03c\t125%s\t000\x0b054%s';
 /* what stays on the frame until the party moves on */
 function drawHeld(to){to.forget();if(held.page){to.open(held.page.win);to.edge(held.page.win);to.text(held.page.win,held.page.text);}if(held.sign)to.text(3,held.sign);if(held.message){to.open(38);to.edge(38);to.text(38,'\r\x0cd\x01\x03c'+held.message);}
  if(held.person){const p=held.person;show(to,p.name,p.text,p.face,0);}}
 /* the page of a speaker: with the words, or (Text off in the control panel) only the face and the name beside the view. Gives back what did not fit */
 function show(to,name,t,face,mouth){const on=H.words(),x=on?0:232,y=on?0:-4,w=on?11:40;to.open(w);to.edge(w);let rest='';if(on)rest=to.text(11,put(PERSON,name,t));else if(to.text(40,put('\r\x0cd\x01\x0b056\x03c%s',name.replace(/\t\d\d\d/g,'\t000'))))to.text(40,put('\r\x0cd\x02\x0b056\x03c%s\x01',name.replace(/\t\d\d\d/g,'\t000')));
  to.draw('frame.fac',0,16+x,16+y);to.draw(faceFile(face),mouth,23+x,22+y);return rest;}
 const change=o=>{held=Object.assign({},held,o);n++;H.repaint();};
 const done=()=>{if(held.person){H.hushSpeech();change({person:null});}},quiet=()=>{if(held.sign||held.message||held.person||held.page)change({sign:'',message:'',person:null,page:null});},hush=()=>{if(held.message||held.person||held.page)change({message:'',person:null,page:null});};
 const message=t=>change({message:t,person:null,page:null}),sign=(op,t)=>change({sign:put(SIGN[op]||SIGN[3],t)});
 /* what did not fit on a page comes on the next one, after a key */
 async function pages(win,t){hush();const mark=win===12?'\x03c':'';let rest=t,first=true;s.start();s.open(win);for(;;){const text='\r\x0cd\x01'+(first?'':mark)+(first&&win===12?'\x03c':'')+rest;first=false;s.edge(win);rest=s.text(win,text);s.setButtons([]);s.show();
   if(!rest){change({page:{win,text}});break;}await s.anyKey();}s.close(win);s.stop();}   /* the last page stays up: the script asks for the key, or the party walks on */
 /* with Text off the speaker's little window goes over the dark stone behind the two buttons ((game) 1b98:4910) */
 function icons(again){const y=H.words()||!(held.person||s.isOpen(40))?75:101,p=held.person;s.draw('global.icn',7,232,74);if(!H.words()){if(again)again();else if(p){show(s,p.name,p.text,p.face,0);s.forget();}}s.draw('confirm.icn',0,235,y);s.draw('confirm.icn',2,260,y);s.setButtons([[235,y,24,20,'Y'],[260,y,24,20,'N']]);}
 async function yesKey(){for(;;){const k=await s.key();if(k==='Y')return true;if(k===null||k==='N'||k==='Escape')return false;}}
 const yesNo=async()=>{s.start();icons();s.show();const r=await yesKey();s.stop();H.hushSpeech();hush();return r;};
 const anyKey=async()=>{s.start();s.setButtons([]);s.show();await s.anyKey();s.stop();};
 async function number(max){s.start();s.draw('global.icn',7,232,74);const at=[[235,75],[260,75],[286,75],[235,96],[260,96],[286,96],[235,117]].slice(0,max);at.forEach(([x,y],i)=>s.draw('choose.icn',i*2,x,y));s.setButtons(at.map(([x,y],i)=>[x,y,24,20,String(i+1)]),'must');s.show();
  let r=0;for(;;){const k=await s.key();if(k===null)break;if(/^[1-7]$/.test(k)&&+k<=max){r=+k;break;}}s.stop();return r;}   /* (game) 1b98:3dee: nothing but a number will do */
 /* someone speaks. ask: a yes or no at the end (true, false); stay: the words stay up for the question the script asks next */
 async function person(name,t,face,ask,stay){hush();if(stay){change({person:{name,text:t,face}});return false;}s.start();let rest=t,r=false;
  for(;;){const words=rest;rest=show(s,name,words,face,0);if(!rest&&ask)icons(()=>show(s,name,words,face,0));else s.setButtons([]);s.show();
   const aloud=H.spoken(),until=XeenClock.now()+Math.min(6000,words.length*45),talks=()=>aloud?H.spoken():XeenClock.now()<until;let k=null;   /* the mouth moves while the line is spoken, or about as long as the words would take */
   for(;;){k=await s.key(talks()?TICK*3:null);if(k===null&&s.on){const mouth=talks()?H.rnd(0,3):0;show(s,name,words,face,mouth);if(!rest&&ask)icons(()=>show(s,name,words,face,mouth));s.show();continue;}if(rest||!ask||k===null||k==='Y'||k==='N'||k==='Escape')break;}
   if(rest)continue;r=k==='Y';break;}
  s.close(11);s.close(40);s.stop();H.hushSpeech();return r;}
 /* someone asks for a number (0: never mind) */
 async function personNumber(name,t,face){hush();s.start();show(s,name,H.words()?t:t,face,0);s.setButtons([]);s.show();const r=await s.line(H.words()?11:40,{max:2,digits:true,just:1});s.close(11);s.close(40);s.stop();return Number(r)||0;}
 /* the number of the hero, from 1; 0: nobody */
 async function who(title,what){const L=H.party();if(L.length<2)return L.length;if(held.message||held.page)change({message:'',page:null});s.start();s.open(36);H.townScreen.faces();
  for(;;){s.text(36,'\x0cd\x01\r'+put(W('Who will\n%s',XeenOurs.whoWill),title,what,L.length));s.setButtons(FACES);s.show();const k=await s.key();if(k===null||k==='Escape'){s.close(36);s.stop();return 0;}
   const f=/^F([1-6])$/.exec(k);if(f&&+f[1]<=L.length&&await H.canAct(L[f[1]-1])){s.close(36);s.stop();return +f[1];}}}
 async function password(q){s.start();s.open(6);s.text(6,'\r\x0cd\x01\x03c'+q+'\x0b024\t000');s.show();const r=await s.line(6,{max:30,just:1});s.close(6);s.stop();return r;}
 /* with Clairvoyance the stone heads on the frame answer while the question is up ((game) 1b98:3b0a, 40f9, 49f7; 153c:1040) */
 const nods=f=>async(...a)=>{H.heads=H.answers();try{return await f(...a);}finally{H.heads={};}};
 return {get up(){return !!(held.message||held.person||held.page);},drawHeld,quiet,done,message,sign,pages,yesNo:nods(yesNo),anyKey,number,person:nods(person),personNumber,who:nods(who),password,sig:()=>n};}
root.XeenTalk={create};
})(window);
