/* Ultima Underworld conversations: a small stack machine that runs the game's own talk scripts (CNV.ARK). Our own code.
   talk(G, slot, host) is a generator. It yields {say}, {print}, {menu:[texts]}, {ask} or {wait}, and takes the player's answer back.
   host supplies the game side: vars (names the scripts know), quests, inventories and so on; see game.js. */
(function(root){
'use strict';
const S=v=>(v<<16)>>16;
function* talk(G,slot,host){const c=G.conv(slot);if(!c)return;
  const M=new Int32Array(65536),code=c.code,fn=new Map(),imp=[],texts=[];
  const saved=host.globals(slot);if(saved)for(let i=0;i<saved.length&&i<c.vars;i++)M[i]=saved[i];
  const DYN=0x4000,str=i=>{i&=0xffff;return i>=DYN?texts[i-DYN]||'':G.text.get(c.strings,i);},mk=s=>{texts.push(String(s));return DYN+texts.length-1;};
  for(const i of c.imports){if(i.func)fn.set(i.id,i.name);else{imp.push(i);const v=host.getVar(i.name);M[i.id]=typeof v==='string'?mk(v):S(v|0);}}
  let sp=c.vars,bp=c.vars,pc=0,rv=0,steps=0;const base=c.vars+8;sp=bp=base;
  const push=v=>{M[++sp&0xffff]=S(v);},pop=()=>{const v=M[sp&0xffff];sp--;return v;};
  /* @SS1 @GS8 @PI-3 and the like stand for text or numbers held in the script's memory */
  const fill=s=>s.replace(/@([GSP])([SI])(-?\d+)(?:C(\d+)|SI(\d+))?/g,(m,x,y,n,k,w)=>{n=+n;let a=x==='G'?n:x==='S'?bp+n:M[bp+n&0xffff];if(k)a+=+k-1;if(w)a+=M[bp+ +w&0xffff]-1;/* @GS70SI1: the list at 70, the place in it that local 1 holds */const v=M[a&0xffff];return y==='S'?str(v):String(v);}).replace(/\\n/g,'\n');
  const arg=n=>sp-n,at=n=>M[arg(n)&0xffff],val=n=>M[at(n)&0xffff];           /* at(1) = first argument's address, val(1) = its value */
  while(++steps<4e6&&pc<code.length){const op=code[pc++];let a,b;
    switch(op){
      case 0:case 0x22:break;
      case 1:a=pop();push(pop()+a);break;case 2:a=pop();push(pop()*a);break;case 3:a=pop();push(pop()-a);break;
      case 4:a=pop();b=pop();push(a?Math.trunc(b/a):0);break;case 5:a=pop();b=pop();push(a?b%a:0);break;
      case 6:a=pop();b=pop();push(a||b?1:0);break;case 7:a=pop();b=pop();push(a&&b?1:0);break;case 8:push(pop()?0:1);break;
      case 9:a=pop();push(pop()>a?1:0);break;case 10:a=pop();push(pop()>=a?1:0);break;case 11:a=pop();push(pop()<a?1:0);break;case 12:a=pop();push(pop()<=a?1:0);break;
      case 13:a=pop();push(pop()===a?1:0);break;case 14:a=pop();push(pop()!==a?1:0);break;
      case 15:pc=code[pc];break;
      case 16:if(!pop())pc+=S(code[pc]);else pc++;break;case 17:if(pop())pc+=S(code[pc]);else pc++;break;case 18:pc+=S(code[pc]);break;
      case 19:a=code[pc++];if(a===0xffff)break;push(pc);pc=a;break;
      case 21:pc=pop()&0xffff;break;case 22:push(code[pc++]);break;case 23:push(bp+S(code[pc++]));break;
      case 24:pop();break;case 25:a=pop();b=pop();push(a);push(b);break;case 26:push(bp);break;case 27:bp=pop()&0xffff;break;
      case 28:bp=sp;break;case 29:sp=bp;break;case 30:a=pop();sp+=a;break;
      case 31:a=pop();push(M[a&0xffff]);break;case 32:a=pop();b=pop();M[b&0xffff]=a;break;case 33:a=pop();b=pop();push(a+b-1);break;
      case 35:rv=pop();break;case 36:push(rv);break;case 38:steps=1e9;break;
      case 37:a=pop();push(str(pop()).toLowerCase()===str(a).toLowerCase()?1:0);break;
      case 39:a=fill(str(pop()));if(a)yield {say:a};break;
      case 40:pop();break;case 41:push(-pop());break;
      case 20:{const name=fn.get(code[pc++]);
        switch(name){
          case 'babl_menu':case 'babl_fmenu':{const ids=[],show=[];for(let i=0;i<24;i++){const s=M[at(1)+i&0xffff];if(!s)break;ids.push(s);if(name==='babl_menu'||M[at(2)+i&0xffff])show.push(ids.length-1);}
            if(!show.length){rv=0;break;}
            let k=yield {menu:show.map(i=>fill(str(ids[i])))};k=show[Math.max(0,Math.min(show.length-1,k|0))];yield {said:fill(str(ids[k]))};rv=name==='babl_menu'?k+1:ids[k];break;}
          case 'print':yield {print:fill(str(val(1)))};break;
          case 'babl_ask':{const s=yield {ask:true};yield {said:String(s||'')};rv=mk(s||'');break;}
          case 'say':yield {say:fill(str(val(1)))};break;
          case 'compare':rv=str(val(1)).toLowerCase().trim()===str(val(2)).toLowerCase().trim()?1:0;break;
          case 'contains':{const x=str(val(1)).toLowerCase().trim(),y=str(val(2)).toLowerCase().trim();rv=x&&y&&(x.includes(y)||y.includes(x))?1:0;break;}
          case 'length':rv=str(val(1)).length;break;
          case 'random':rv=1+Math.floor(Math.random()*Math.max(1,val(1)));break;
          case 'sex':rv=host.female()?val(1):val(2);break;
          case 'show_inv':{const l=host.offered();l.forEach((o,i)=>{M[at(1)+i&0xffff]=host.handle(o);M[at(2)+i&0xffff]=o.id;});rv=l.length;break;}
          case 'give_to_npc':{const l=[];for(let i=0;i<val(2);i++)l.push(M[at(1)+i&0xffff]);rv=host.giveToNpc(l)?1:0;break;}
          case 'give_ptr_npc':rv=host.giveToNpc([val(2)],val(1))?1:0;break;
          case 'do_offer':{const n=at(0),t=[];for(let i=1;i<=n;i++)t.push(val(i));const empty=!host.offered().length,r=host.offer();rv=r?1:0;const l=t.filter(x=>x>0);
            /* which line, as the original chooses (tried on DOSBox with Shak, again and again): nothing offered, the first ("Are ye
               joking with me?"); something offered but not enough, the one before the "yes" line ("No, I do not like this deal."),
               every time; the "yes" line when taken */
            const k=r?l[l.length-1]:empty?l[0]:l[Math.max(0,l.length-2)];if(k)yield {say:fill(str(k))};break;}
          case 'do_demand':{const r=host.demand();rv=r?1:0;yield {say:fill(str(val(r?2:1)))};break;}
          case 'do_judgement':yield {print:host.judge()};break;
          case 'find_barter_total':{const l=host.offered().filter(o=>o.id===val(4)||(val(4)>=1000&&(o.id>>4)===val(4)-1000));let q=0;l.forEach((o,i)=>{M[at(2)+i&0xffff]=host.handle(o);q+=host.count(o);});M[at(1)&0xffff]=q;M[at(3)&0xffff]=l.length;rv=l.length?1:0;break;}
          case 'pause':case 'do_input_wait':yield {wait:true};break;
          case undefined:rv=0;break;
          default:{const n=Math.max(0,Math.min(9,at(0))),v=[];for(let i=1;i<=n;i++)v.push(val(i));const r=host.call(name,v);if(r&&r.put)r.put.forEach((w,i)=>{if(w!==null)M[at(i+1)&0xffff]=S(w);});rv=typeof r==='number'?S(r):0;}}
        break;}
      default:host.log&&host.log('conversation '+slot+': unknown step '+op);steps=1e9;}}
  /* what the script changed: the person's mood and aims go back to the game, and the script keeps its own notes for next time */
  for(const i of imp)if(!/name$/.test(i.name))host.setVar(i.name,M[i.id]);
  host.keep(slot,Array.from(M.subarray(0,c.vars)));}
if(typeof module!=='undefined'&&module.exports)module.exports={talk};else root.UWTalk={talk};
})(typeof self!=='undefined'?self:this);
