/* Doom's own menus, drawn with the game's pictures in its 320 by 200 screen: the main menu, new game and skill,
   options, sound volume, load and save game (six slots), and the questions the game asks (quit, end game, nightmare).
   Placed as the original places them (checked against DOSBox, Doom II 1.9). Our own code, written from the game's screens.

   DoomMenu.create(ctx) -> {open(list), close(), get list, draw(t), key(k, ch) -> true if taken, ask(text, yes, no)}
   ctx: {pic(name, x, y), text(s, x, y), textWidth(s), sfx(name), rabblings() and rabRow(x, y) (ours: the main menu's Rabblings row), rules (rules.yaml's menu), game ('doom' or 'doom2'),
         inGame() -> bool, slots() -> [label or null] x6, do: {newGame(skill), endGame(), quit(), save(slot, label), load(slot)},
         get(name), set(name, value)} for the settings messages, detail, screen (3-11), mouse (0-9), sfx (0-15), music (0-15) */
(function(root){
'use strict';
const SLOTS=6,LINE=16;
/* The questions are asked in the game's font, as the original asks them. The original's own wording (its quit jokes
   among them) lives in the game's program, which we do not read, so these are plain words of ours. */
function create(ctx){
  let list=null,at=0,typing=null,ask=null;
  const R=ctx.rules,skull=t=>t%0.5<0.25?'M_SKULL1':'M_SKULL2';
  /* (ours) the main menu's last row, under the game's own: Rabblings, with the letter badge, drawn in the game's own colours and
     font, which opens the Rabblings menu (ctx.rabblings; Master Rules, "The Rabblings badge and menu", 29 December 2026) */
  const main=()=>R.main.filter(m=>!(ctx.game==='doom2'&&m==='M_RDTHIS')).concat(ctx.rabblings?['RABBLINGS']:[]);
  /* each list: its title, where its rows start, its rows (null = the line under a slider, which the cursor skips) */
  const LISTS={
    main:{x:97,y:64,rows:()=>main()},
    skill:{x:48,y:63,rows:()=>R.skills},
    options:{x:60,y:37,rows:()=>['M_ENDGAM','M_MESSG','M_DETAIL','M_SCRNSZ',null,'M_MSENS',null,'M_SVOL']},
    sound:{x:80,y:64,rows:()=>['M_SFXVOL',null,'M_MUSVOL',null]},
    load:{x:80,y:54,rows:()=>new Array(SLOTS).fill('slot')},
    save:{x:80,y:54,rows:()=>new Array(SLOTS).fill('slot')}};
  function open(l){list=l;const rows=LISTS[l].rows();at=l==='skill'?(R.skill_default|0):0;while(rows[at]===null)at++;typing=null;ctx.sfx('SWTCHN');}
  function close(){list=null;typing=null;ask=null;ctx.sfx('SWTCHX');}
  function thermo(x,y,width,dot){ctx.pic('M_THERML',x,y);for(let i=0;i<width;i++)ctx.pic('M_THERMM',x+8+i*8,y);ctx.pic('M_THERMR',x+8+width*8,y);ctx.pic('M_THERMO',x+8+dot*8,y);}
  function box(x,y){ctx.pic('M_LSLEFT',x-8,y+7);for(let i=0;i<24;i++)ctx.pic('M_LSCNTR',x+i*8,y+7);ctx.pic('M_LSRGHT',x+192,y+7);}
  function centred(text){const lines=text.split('\n');let y=100-lines.length*4;for(const l of lines){ctx.text(l,160-Math.floor(ctx.textWidth(l)/2),y);y+=8;}}
  function draw(t){
    if(ask){centred(ask.text);return;}
    if(!list)return;const L=LISTS[list],rows=L.rows();
    if(list==='main')ctx.pic('M_DOOM',94,2);
    else if(list==='skill'){ctx.pic('M_NEWG',96,14);ctx.pic('M_SKILL',54,38);}
    else if(list==='options')ctx.pic('M_OPTTTL',108,15);
    else if(list==='sound')ctx.pic('M_SVOL',60,38);
    else if(list==='load')ctx.pic('M_LOADG',72,28);
    else if(list==='save')ctx.pic('M_SAVEG',72,28);
    if(list==='load'||list==='save'){const names=ctx.slots();for(let i=0;i<SLOTS;i++){const y=L.y+i*LINE;box(L.x,y);
        const s=typing&&typing.slot===i?typing.text+(t%0.5<0.25?'_':''):(names[i]||'empty slot');ctx.text(s,L.x,y);}}
    else rows.forEach((m,i)=>{if(m==='RABBLINGS'){if(ctx.rabRow)ctx.rabRow(L.x,L.y+i*LINE);}else if(m)ctx.pic(m,L.x,L.y+i*LINE);});
    if(list==='options'){ctx.pic(ctx.get('messages')?'M_MSGON':'M_MSGOFF',L.x+120,L.y+LINE);ctx.pic(ctx.get('detail')?'M_GDLOW':'M_GDHIGH',L.x+175,L.y+LINE*2);
      thermo(L.x,L.y+LINE*4,9,ctx.get('screen')-3);thermo(L.x,L.y+LINE*6,10,ctx.get('mouse'));}
    if(list==='sound'){thermo(L.x,L.y+LINE,16,ctx.get('sfx'));thermo(L.x,L.y+LINE*3,16,ctx.get('music'));}
    if(!typing)ctx.pic(skull(t),L.x-32,L.y-5+at*LINE);}
  function question(text,yes,no){ask={text,yes,no};ctx.sfx('SWTCHN');}
  function step(d){const rows=LISTS[list].rows();do{at=(at+d+rows.length)%rows.length;}while(rows[at]===null);ctx.sfx('PSTOP');}
  function slide(name,d,lo,hi){const v=Math.max(lo,Math.min(hi,ctx.get(name)+d));if(v!==ctx.get(name)){ctx.set(name,v);ctx.sfx('STNMOV');}}
  function key(k,ch){
    if(ask){if(k==='y'||k==='Y'){const a=ask;ask=null;a.yes&&a.yes();}else if(k==='n'||k==='N'||k==='Escape'||k===' '||k==='Enter'){const a=ask;ask=null;a.no&&a.no();}return true;}
    if(typing){if(k==='Escape'){typing=null;ctx.sfx('SWTCHX');}else if(k==='Enter'){if(typing.text.trim()){const s=typing.slot,l=typing.text;typing=null;ctx.do.save(s,l);close();}}
      else if(k==='Backspace')typing.text=typing.text.slice(0,-1);else if(ch&&ch.length===1&&ch>=' '&&ch<='~'&&ctx.textWidth(typing.text+ch)<(24-1)*8)typing.text+=ch;return true;}
    if(!list){if(k==='Escape'){open('main');return true;}return false;}
    const L=LISTS[list],row=L.rows()[at];
    if(k==='ArrowDown'){step(1);return true;}if(k==='ArrowUp'){step(-1);return true;}
    if(k==='Escape'||k==='Backspace'){if(list==='main'){if(ctx.inGame())close();else ctx.sfx('SWTCHX');}else{const back={skill:'main',options:'main',load:'main',save:'main',sound:'options'}[list];const was=list;open(back);
        if(was==='skill')at=0;else if(was==='sound')at=7;else at=main().indexOf({options:'M_OPTION',load:'M_LOADG',save:'M_SAVEG'}[was]);if(at<0)at=0;}return true;}
    if(k==='ArrowLeft'||k==='ArrowRight'){const d=k==='ArrowLeft'?-1:1;
      if(list==='options'&&row==='M_SCRNSZ')slide('screen',d,3,11);else if(list==='options'&&row==='M_MSENS')slide('mouse',d,0,9);
      else if(list==='sound'&&row==='M_SFXVOL')slide('sfx',d,0,15);else if(list==='sound'&&row==='M_MUSVOL')slide('music',d,0,15);return true;}
    if(k!=='Enter')return true;
    ctx.sfx('PISTOL');
    if(list==='main'){
      if(row==='M_NGAME'){open('skill');}
      else if(row==='M_OPTION')open('options');
      else if(row==='M_LOADG')open('load');
      else if(row==='M_SAVEG'){if(!ctx.inGame()){question('start a game first, then save it.\n\npress a key.',null,null);return true;}open('save');}
      else if(row==='M_RDTHIS'){question('the help screens are not in yet.\n\npress a key.',null,null);}
      else if(row==='RABBLINGS'){ctx.rabblings();}
      else if(row==='M_QUITG'){question('are you sure you want to quit?\n\n(press y to quit.)',()=>{list=null;ctx.do.quit();},null);}}
    else if(list==='skill'){const s=at;if(s===4)question('nightmare is not fair at all.\nare you sure?\n\npress y or n.',()=>{list=null;ctx.do.newGame(4);},null);else{list=null;ctx.do.newGame(s);}}
    else if(list==='options'){
      if(row==='M_ENDGAM'){if(!ctx.inGame()){question('there is no game to end.\n\npress a key.',null,null);return true;}question('end this game and go back\nto the title?\n\npress y or n.',()=>{list=null;ctx.do.endGame();},null);}
      else if(row==='M_MESSG')ctx.set('messages',!ctx.get('messages'));
      else if(row==='M_DETAIL')ctx.set('detail',!ctx.get('detail'));
      else if(row==='M_SVOL')open('sound');}
    else if(list==='load'){if(ctx.slots()[at]){list=null;ctx.do.load(at);}}
    else if(list==='save'){const n=ctx.slots()[at];typing={slot:at,text:n||''};}
    return true;}
  return {open,close,draw,key,ask:question,get list(){return list;},get asking(){return !!ask;},get typing(){return !!typing;},get at(){return at;}};}

const api={create,SLOTS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DoomMenu=api;
})(typeof self!=='undefined'?self:this);
