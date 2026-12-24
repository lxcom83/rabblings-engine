/* What the original shows before a game: its title picture, the options menu (Start a New Game, Load a Saved Game, Credits, Other Options), the Game Menu
   with its ten places, and the choice between Adventurer and Warrior. Windows, places, keys and words read by us from the CD's XEEN.DAT (0633:0002 to
   0633:0d7a and 1813:2c3d; the button tables at 18d2 and 1e00) and from Swords' own; the pictures and words are the player's files'. Our own code.
     const st=XeenStart.create({word:(piece,ours)=>text})
     await st.gameMenu(s,'start'|'load'|'save',places)  -> {i,name,war}, or null      s is a surface of screen.js
     await st.title(f,s,{world,places,seen})            -> {go:'start',i,name,war} | {go:'load',i} | {film:'dark'|'clouds'|...}   */
(function(root){
'use strict';
function create(ctx){const W=ctx.word,F=root.XeenProgram.fmt;
 const isKey=k=>k!==null;
 /* a question with Y and N in a window */
 async function ask(s,t){s.open(21);s.draw('confirm.icn',0,129,112);s.draw('confirm.icn',2,185,112);s.text(21,t);if(!s.sprite('confirm.icn'))s.text(21,'\x03c\x0b050\t000Y / N\x03l');s.setButtons([[129,112,24,20,'Y'],[185,112,24,20,'N']]);s.show();
  for(;;){const k=await s.key();if(k==='Y'||k==='N'||k==='Escape'||k===null){s.close(21);return k==='Y';}}}
 async function note(s,t){s.open(6);s.text(6,'\x03c\x0b010\t000'+t);s.setButtons([]);s.show();await s.key();s.close(6);}
 /* the Game Menu: ten places, each with its name, A or W for the kind of game, and the highest level in the party */
 async function gameMenu(s,mode,places,mark,behind){
  const ROWS=[1,2,3,4,5,6,7,8,9,0],TITLE={start:['=Start','Start'],load:['=Load','Load'],save:['=Save','Save']}[mode],empty=W('=Empty','Empty'),L=places.map(p=>p&&Object.assign({},p));let at=0,top=0;const rest=Math.max(0,L.length-10);   /* (ours) more than ten to load from: the arrows of the scroll show the others */
  const name=i=>L[top+i]?L[top+i].name:empty,tag=i=>(L[top+i].war===undefined?'?':L[top+i].war?'W':'A')+' '+(L[top+i].lvl||1);
  const page=W('%s Game Menu','\x0cd\x01\x03c\t000\x0b002%s Game Menu\x02\x03l\x0b015\t0011\t010\x0c%2u%s%s\x0cd\n2\t010\x0c%2u%s%s\x0cd\n3\t010\x0c%2u%s%s\x0cd\n4\t010\x0c%2u%s%s\x0cd\n5\t010\x0c%2u%s%s\x0cd\n6\t010\x0c%2u%s%s\x0cd\n7\t010\x0c%2u%s%s\x0cd\n8\t010\x0c%2u%s%s\x0cd\n9\t010\x0c%2u%s%s\x0cd\n0\t010\x0c%2u%s%s\x0cd\x03l\t004\x0b110File: %s\x01');
  const paint=()=>{if(behind){s.forget();behind();s.open(25);}const a=[W(...TITLE)];for(let i=0;i<10;i++)a.push(at===i+1?15:0,name(i),'');a.push(at&&L[top+at-1]&&!L[top+at-1].slot?(ctx.swords&&ctx.swords()?'swrd'+String(at).padStart(2,'0')+'.SAV':'DARK'+String(at).padStart(2,'0')+'.WOX'):'');s.text(25,'\r');s.text(25,F(page,...a));for(let i=0;i<10;i++)if(L[top+i])s.text(25,'\x02\x03l\x0b'+String(15+i*9).padStart(3,'0')+'\t'+String(148-s.width(tag(i))).padStart(3,'0')+(at===i+1?'\x0c15':'\x0cd')+tag(i)+'\x0cd\x01');
   for(const [i,x,y] of [[4,39,26],[0,187,26],[2,187,111],[5,132,123]])s.draw('scroll.icn',i,x,y);
   s.setButtons([...ROWS.map((n,i)=>[40,28+i*9,147,9,String(n)]),[174,123,24,10,'Escape'],[132,123,36,10,'S'],...(rest?[[187,26,11,10,'PageUp'],[187,111,11,10,'PageDown']]:[])]);s.show();};
  const typed=async()=>{s.open(6);s.text(6,'\r\x0cd'+W('Enter a Name for this Game','\x03cEnter a Name for this Game\x03l\n\n'));s.show();const n=await s.line(6,{max:20,start:'',just:1,names:1});s.close(6);return n&&n.trim();};
  if(!behind)s.open(25);if(mark)at=mark;let r=null;
  for(;;){paint();const k=await s.key(behind?220:undefined);if(k===null&&behind)continue;if(k===null||k==='Escape')break;
   if(/^[0-9]$/.test(k)){const n=+k||10;at=at===n?0:n;continue;}if(k==='ArrowDown'||k==='ArrowUp'){at=(at+(k==='ArrowDown'?0:8)+(at?0:k==='ArrowDown'?0:2))%10+1;continue;}   /* (ours) the arrow keys */
   if(rest&&(k==='PageUp'||k==='PageDown')){top=k==='PageUp'?0:rest;at=0;continue;}
   if((k!=='S'&&k!=='Enter')||!at)continue;const i=top+at-1;
   if(mode==='load'){if(!L[i])continue;r={i,slot:L[i].slot||'place'+(i+1)};break;}
   if(L[i]&&!await ask(s,F(W('Ok to save over','Ok to save over %s?'),L[i].name)))continue;const n=await typed();if(!n)continue;
   if(mode==='save'){r={i,name:n};break;}
   const was=L[i];L[i]={name:n,lvl:1};paint();const w=await kind(s);if(w===null){L[i]=was;continue;}r={i,name:n,war:w};break;}
  s.close(25);return r;}
 /* Adventurer: the heroes hit more often and three times as hard. Warrior: neither */
 async function kind(s){s.open(6);s.text(6,'\r\x0cd'+W('Select Game Preference','\x0b000\t000\x03cSelect Game Preference'));s.draw('choice.icn',0,68,167);s.draw('choice.icn',2,166,167);if(!s.sprite('choice.icn'))s.text(6,'\x03c\x0b016\t000A: Adventurer     W: Warrior\x03l');s.setButtons([[68,167,90,20,'A'],[166,167,90,20,'W']]);s.show();
  for(;;){const k=await s.key();if(k==='A'||k==='W'||k==='Escape'||k===null){s.close(6);return k==='A'?0:k==='W'?1:null;}}}
 const COPY='\x0b%03dCopyright (c) 1993 NWC, Inc.\nAll Rights Reserved\x01';
 async function title(f,s,o){const world=o.world;let tick=0,mark=0;
  /* the picture behind: World of Xeen's turns through three files of five frames; Darkside's alone has nine more pictures of lightning */
  const base=()=>{if(world)f.raw('world.raw');else{f.draw('title2.int',0,0,0);f.draw('title2.int',1,160,0);}f.keep();};
  const paint=()=>{f.back();if(world){tick=(tick+1)%13;if(tick)f.draw('world'+Math.floor(tick/5)+'.int',tick%5,0,0);}else{tick=(tick+1)%10;if(tick)f.draw('title2'+String.fromCharCode(96+tick)+'.int',0,0,0);}};
  const beat=async(draw,n)=>{f.mark();s.forget();paint();draw&&draw();s.show();return await s.key(Math.max(1,n*1000/18.2));};
  f.pal('dark.pal');base();f.show();await f.fadeIn(4);let picture=true;
  for(;;){
   if(picture){s.setButtons([]);while(!isKey(await beat(null,4)));picture=false;}
   /* the options */
   const B=[['S',53],['L',78],['C',103],['O',128]];
   const menu=()=>{s.size(28,72,25,176,150);s.open(28);s.text(28,F(W(world?'Might and Magic Options\nWorld of Xeen':'Might and Magic Options\n%s of Xeen','\r\x01\x03c\x0cdMight and Magic Options\n%s of Xeen\x02\n'+COPY+'\x01'),...(world&&s.isOpen?[]:['Darkside',117])));B.forEach(([,y],i)=>s.draw('start.icn',i*2,93,y));s.setButtons(B.map(([k,y])=>[93,y,134,20,k]));};
   const k=await beat(menu,3);if(k===null)continue;
   if(k==='Escape'){picture=true;continue;}
   if(k==='C'||k==='V'){await credits(f,s);base();f.show();picture=true;continue;}
   if(k==='S'||k==='L'){const L=k==='L'?o.loads():o.places();if(k==='L'&&!L.some(Boolean)){await note(s,W('no saved games to load','\x0cdThere are no saved games to load!'));continue;}
    const r=await gameMenu(s,k==='S'?'start':'load',L,0,()=>{paint();menu();});if(r)return {go:k==='S'?'start':'load',...r};continue;}
   if(k!=='O')continue;
   /* the films again: each ending only once it has been earned */
   const M=[['D',0,'dark'],...(world?[['C',2,'clouds']]:[]),...(o.seen.dark?[['E',4,'darkEnd']]:[]),...(world&&o.seen.clouds?[['V',6,'cloudsEnd']]:[]),...(world&&o.seen.world?[['W',8,'worldEnd']]:[])],more=(M.length-1)*25;
   const other=()=>{s.size(28,72,25,176,75+more);s.open(28);s.text(28,F(W('Might and Magic Options\n%s of Xeen','\r\x01\x03c\x0cdMight and Magic Options\n%s of Xeen\x02\n'+COPY),world?'World':'Darkside',42+more));M.forEach(([,g],i)=>s.draw('special.icn',g,93,53+25*i));s.setButtons(M.map(([q],i)=>[93,53+25*i,134,20,q]));};
   for(;;){const q=await beat(other,3);if(q===null)continue;const m=M.find(x=>x[0]===q);if(m)return {film:m[2]};break;}}}
 /* Swords of Xeen's one title page (0616:0942): Start, Load, View Credits */
 async function swordsTitle(f,s,o){const page=()=>{s.forget();f.black();f.draw('start.int',0,0,0);f.draw('start.int',1,160,0);s.setButtons([[124,87,53,10,'S'],[126,98,47,10,'L'],[91,110,118,10,'V']]);s.show();};f.pal('scr.pal');page();await f.fadeIn(0x81);
  for(;;){page();const k=await s.key();if(k==='V'||k==='C'){await f.fadeOut(4);await swordsCredits(f,s);f.pal('scr.pal');page();await f.fadeIn(0x81);continue;}
   if(k!=='S'&&k!=='L')continue;const L=k==='L'?o.loads():o.places();if(k==='L'&&!L.some(Boolean)){await note(s,W('no saved games to load','\x0cdThere are no saved games to load!'));continue;}
   const r=await gameMenu(s,k==='S'?'start':'load',L,0,page);if(r)return {go:k==='S'?'start':'load',...r};}}
 /* its credits are written in the program itself, piece by piece (0616:0074): the names come from the player's own copy */
 async function swordsCredits(f,s){const N=n=>W(n+'\0','')||W('='+n,''),two=(a,b,c,d)=>'\t010'+N(a)+'\t180'+N(b)+'\n\t020'+N(c)+'\t190'+N(d);
  const P=['\x0b012\x03c\x0c35'+W('Published By New World','')+'\x0c17\n'+W('Developed By CAT','')+'\x03l\n\n\x0c01'+two('Design and Direction','Series Created by','Bill Fawcett','John Van Caneghem').replace('\t010','')+'\n\n'+two('Story Contributions','Producer & Manual','Ellen Guon','Dean Rettig')
    +'\n\n'+two('Programming & Ideas','Original Programming','David Potter','Mark Caldwell')+'\n\t020'+N('Rod Retterath')+'\t190'+N('Dave Hathaway')+'\n\n'+two('Manual Illustrations','Graphic Artists','Todd Cameron Hamilton','Jonathan P. Gwyn')+'\n\t020'+N('James Clouse')+'\t190'+N('Bonnie Long-Hemsath')+'\n\t190'+N('Julia Ulano')+'\n\t190'+N('Ricardo Barrera'),
   '\x0c05\x0b012\t000\x03l'+[['Sound Programming','Todd Hendrix'],['Music','Tim Tully'],['Quality Assurance Manager','Peter Ryu'],['Testers','Walter Johnson','Bryan Farina','David Baton','Jack Nalls']].map(([h,...n])=>'\n\t100'+N(h)+n.map(x=>'\n\t110'+N(x)).join('')).join('\n')];
  s.forget();f.pal('dark.pal');f.raw('marb.raw');f.keep();s.setButtons([]);for(let i=0;i<2;i++){f.back();f.print(0,P[i]);s.show();if(!i)await f.fadeIn(0x81);await s.key();}await f.fadeOut(4);}
 async function credits(f,s){const T=ctx.lines('credits.bin');s.forget();f.raw('marb.raw');f.keep();s.setButtons([]);for(let i=0;i<4;i++){if(!T[i])continue;f.back();s.text(0,T[i]);s.show();await s.key();}}
 return {title,swordsTitle,gameMenu,kind,credits};}
root.XeenStart={create};
})(window);
