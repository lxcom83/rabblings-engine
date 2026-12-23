// ---------- green boxes on the game's own pages: ask, tell, type a number ----------
// o: screen() gives {found, font} for the letters, parts() the pieces of the box, middle() its middle, draw() paints the page anew,
// low: the main program puts a list one point lower and a text one to the right of where the generator does, and shows the places to type in. says(text) tells the box to those who can not see it, field the real input that takes the typing (so that telephones show keys)
'use strict';
function boxDeck(o){
  const D={box:null,busy:false,
    open(spec,more){return new Promise(done=>{D.box={L:SC.boxLayout(o.screen(),{cx:o.middle?o.middle():160,cy:o.low&&spec.options?101:100,shift:o.low?1:0,...spec}),at:0,done,...more};o.draw();D.speak();});},
    speak(){const b=D.box;o.says(b?b.L.lines.join(' ')+(b.L.options.length?' '+b.L.options[b.at]+' ('+(b.at+1)+' of '+b.L.options.length+')':''):'');},
    close(v){const b=D.box;if(!b)return;D.box=null;if(o.field)o.field.hidden=true;o.draw();D.speak();b.done(v);},
    // The number of the chosen line, -1 if one went away
    ask:(text,options,spec)=>D.open({text,options:options.map(s=>String(s).replace(/[\n@]/g,' ')),...spec}),
    tell:(text,spec)=>D.open({text,...spec}),
    async number(text,most){const p=D.open({text,extra:2},{number:''});D.type('',String(most).length,true);const v=await p;return v===-1?-1:Math.max(0,Math.min(most,+v||0));},
    async word(text,value,length){const p=D.open({text,extra:2},{word:value});D.type(value,length);const v=await p;return v===-1?null:v;},
    type(value,length,digits){const t=o.field;t.hidden=false;t.value=value;t.maxLength=length;t.inputMode=digits?'numeric':'text';t.focus({preventScroll:true});},
    typed(){const b=D.box;if(!b)return;const v=o.field.value.toUpperCase();if(b.number!==undefined)b.number=v.replace(/\D/g,'');else if(b.word!==undefined)b.word=v;o.draw();},
    typing:()=>!!D.box&&(D.box.number!==undefined||D.box.word!==undefined),
    finish(keep){const b=D.box;o.focus();D.close(keep?b.number!==undefined?b.number:b.word:-1);},
    paint(px){const b=D.box;if(!b)return;const F=o.screen();SC.drawBox(F,px,o.parts(),b.L,b.at);if(D.typing()&&o.low){const n=o.field.maxLength,t=b.number!==undefined?b.number:b.word;for(let i=0;i<n;i++)SC.write(F,px,t[i]||'_',b.L.x+(b.L.w-6*n>>1)+6*i,b.L.y+b.L.h-18,255);}
      else if(D.typing()){const s=(b.number!==undefined?b.number:b.word)+'_';SC.write(F,px,s,b.L.x+(b.L.w-SC.widthOf(F,s)>>1),b.L.y+b.L.h-16,255);}},
    over(x,y){const b=D.box;if(!b||!b.L.options.length)return;const i=SC.optionAt(b.L,x,y);if(i>=0&&i!==b.at){b.at=i;o.draw();D.speak();}},
    // True if a box took the click or the key
    click(x,y){const b=D.box;if(!b)return false;const L=b.L;if(!L.options.length){if(D.typing())o.field.focus({preventScroll:true});else D.close(0);return true;}
      const i=SC.optionAt(L,x,y);if(i>=0)D.close(i);else if(!(x>=L.x&&x<L.x+L.w&&y>=L.y&&y<L.y+L.h))D.close(-1);return true;},
    key(k){const b=D.box;if(!b)return false;const n=b.L.options.length;if(n&&(k==='ArrowDown'||k==='ArrowUp')){b.at=(b.at+(k==='ArrowDown'?1:n-1))%n;o.draw();D.speak();}else if(k==='Enter'||k===' ')D.close(n?b.at:0);else if(k==='Escape')D.close(-1);else return false;return true;},
    // One thing after the other: a second wish waits until the first is done
    async run(go){if(D.busy)return;D.busy=true;try{await go();}finally{D.busy=false;}}};
  if(o.field){o.field.addEventListener('input',()=>D.typed());o.field.addEventListener('keydown',e=>{if(!D.typing())return;e.stopPropagation();if(e.key==='Enter')D.finish(true);else if(e.key==='Escape')D.finish(false);});}
  return D;}
// Where a click fell, in points of 320 x 200
const pointOf=(canvas,e)=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*320/r.width,(e.clientY-r.top)*200/r.height];};
// Writes a text of the game: ~ goes on to the next tab, ^ is a narrow space, @ to the next line, the bytes F0 to F3 change the colour.
// under: the colour the letters bring along behind them
function writePage(F,px,text,x,y,{colour=0,under=null,tabs=[],red=9}={}){let at=x,now=colour;for(const c of String(text)){const n=c.charCodeAt(0);if(c==='~'){const t=tabs.find(t=>t>at);if(t)at=t;continue;}if(c==='@'||c==='\n'){at=x;y+=7;continue;}if(c==='\r')continue;if(n>=0xf0&&n<=0xf3){now=n===0xf0?colour:red;continue;}
    const l=c,w=SC.widthOf(F,l);if(under!==null)for(let r=y;r<y+7&&r<200;r++)px.fill(under,r*320+at,Math.min(r*320+at+w,r*320+320));SC.write(F,px,l,at,y,now);at+=w;}return at;}
// Fills %s and %d of a text one after the other
const fillIn=(text,L)=>{let i=0;return String(text).replace(/%-?l?[ds]/g,()=>L[i++]);};
