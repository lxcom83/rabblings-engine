/* Entomorph: runs the game's own scripts (GPLS/GPLnn.COD): what people say, what happens where, how creatures behave. FORMATS.md lists the 166
   instructions. A script may stop for the player (talk, a question, a film), so running one is a generator: `yield*` it from the game's loop.
     EntoScript.add(S)
     yield* S.run(file, entry)      run an entry from its start to its end
     yield* S.trigger(i, file, entry)   the same with thing i as the one it is about
     S.vars {GF, GN, GL, GS, arr}   the story's memory: flags, numbers, long numbers, strings (all in saved games)
     S.reg  {r37, me, other, found, item, ...}  what the script is talking about */
(function(root){
'use strict';
const T=typeof module!=='undefined'&&module.exports?require('./things.js'):root.EntoThings,{O,NONE,FACE}=T;
const s16=v=>v<<16>>16;
/* which place of a record a script's numbered field is: [place, type]; types 16 byte, 19 word, 20 long, 18 name, 21 thing, 22 thing */
const F={1:{},2:{},3:{}};
(function(){const both='0:90 1:92 2:86L 3:86 4:88 5:118 6:120 7:114L 8:114 9:116 10:104 11:106 12:100L 13:100 14:102 15:132 16:134 17:128L 18:128 19:130 20:54 21:136s 22:138 23:140 76:4';
  const put=(k,t)=>{for(const p of t.split(' ')){const m=/^(\d+):(\d+)([Lsox]?)$/.exec(p);F[k][+m[1]]=[+m[2],{'':19,L:20,s:18,o:21,x:22}[m[3]]];}};
  put(1,both+' 24:142 25:144 26:152L 27:146 28:148 29:150 30:156 31:158 32:160 33:162 34:164 35:166 36:168 37:172 38:174 39:186 40:188 41:180 42:182 43:184 44:178 45:194 46:190 47:192 48:176 49:196 50:198 51:204 52:206 53:208 54:210o 55:212o 56:214o 63:170 68:244s 69:246s 70:238s 71:240 72:242 73:248 74:224 75:226');
  put(2,both+' 27:154 56:166o 57:142 58:144 59:146 60:148 61:150 62:152 63:156 64:158 65:160 66:162x 67:164x');put(3,'5:14 6:16 7:10L 8:10 9:12 21:0s');})();
const ASK={ask:true};

function add(S){const {w,sw,b,sb,uw}=S;
  const G=S.vars={GF:new Uint8Array(101),GN:new Int16Array(800),GL:new Int32Array(200),GS:Array(80).fill(''),arr:new Int16Array(40)};
  const L=S.reg={r37:8,me:0,other:0,found:0,item:0,x:0,y:0,area:0,face:0,frame:0,last:0,anim:0};Object.defineProperty(L,'dfb',{get:()=>S.fight,set:v=>{S.fight=v;}});S.runs=0;S.stopAll=false;
  const flag=(a,i)=>a[i>>3]>>(i&7)&1,setFlag=(a,i,v)=>{if(v)a[i>>3]|=1<<(i&7);else a[i>>3]&=~(1<<(i&7));};S.flag=i=>flag(G.GF,i);S.setFlag=(i,v)=>setFlag(G.GF,i,v);
  S.fieldAt=(k,f)=>F[k]&&F[k][f]||null;
  const get=S.getField=(i,f)=>{S.bad=true;if(i<0||i>=1000||!S.kind[i])return 0;const q=S.fieldAt(S.kind[i],f);if(!q)return 0;S.bad=false;return q[1]===20?S.d(i,q[0]):q[1]===16?b(i,q[0])<<24>>24:w(i,q[0]);};
  const put=S.putField=(i,f,v)=>{if(i<0||i>=1000||!S.kind[i])return;const q=S.fieldAt(S.kind[i],f);if(!q)return;if(q[1]===20)S.sd(i,q[0],v);else if(q[1]===16)sb(i,q[0],v);else sw(i,q[0],v);};

  function machine(file,entry){const M={files:[],calls:[],d:null,pc:0,ifs:[],cmp:[],LF:null,LN:null,LL:null,LS:null,acc:0,prev:NONE,answers:null,end:false,str:'',long:false};
    const locals=()=>{M.LF=new Uint8Array(17);M.LN=new Int16Array(128);M.LL=new Int32Array(32);M.LS=Array(20).fill('');};
    const load=f=>{const d=S.scripts(f);if(!d)throw new Error('The game has no script number '+f+'.');M.d=d;locals();};
    load(file);M.files.push(file);M.pc=4*entry+1;
    const u8=()=>{if(M.pc>=M.d.length)throw new Error('Script '+M.files[M.files.length-1]+' runs past its end.');return M.d[M.pc++];},u16=()=>{const h=u8();return h<<8|u8();};
    const REG=c=>{switch(c){case 32:return L.dfb;case 33:return L.face;case 34:return L.x;case 35:return L.y;case 36:return S.area;case 37:return L.r37;case 38:return L.me;case 39:return L.other;case 40:return L.found;case 41:return S.now;case 42:return S.countA;case 43:return L.item;case 44:return L.frame;case 45:return L.last;case 46:return S.countB;case 47:return L.anim;}return 0;};
    const chain=()=>{const q=u16(),n=[];const i=q<0x8000?S.find(-q):s16(REG(q&0x7fff));let c=u8();while(c--)n.push(u8());return [i,n];};
    const follow=(i,n)=>{let v=i;S.bad=false;for(const f of n){v=get(v,f);if(S.bad)return 0;}return v;};
    const setChain=(i,n,v)=>{const x=follow(i,n.slice(0,-1));if(!S.bad&&x!==NONE)put(x,n[n.length-1],v);};
    const varAt=(t,i)=>{switch(t){case 2:return M.LN[i]||0;case 5:return M.LL[i]||0;case 7:return G.GN[i]||0;case 10:return G.GL[i]||0;case 13:return flag(G.GF,i);case 14:return flag(M.LF,i);}return 0;};
    const setVar=(t,i,v)=>{switch(t){case 2:M.LN[i]=v;break;case 5:M.LL[i]=v;break;case 7:G.GN[i]=v;break;case 10:G.GL[i]=v;break;case 13:setFlag(G.GF,i,v);break;case 14:setFlag(M.LF,i,v);break;}};
    const nested=()=>{const op=u8();simple(op);return M.acc;};
    function num(){const c0=u8();if(c0<0x80)return c0<<8|u8();let c=c0;if(c0===0x80){c=u8();if(c>=32&&c<=47)return REG(c);}c&=127;if(c===0)return M.acc;if(c===11){const h=u16();return h<<16|u16();}if(c===12)return nested();if(c===95)return paren();
      if(c<=31||c>=64&&c<=79){let i=u8();if(c&0x40)i=i<<8|u8();return varAt(c&0x3f,i);}if(c<=48)throw new Error('A script holds a number this reader does not know.');if(c<=63){const [i,n]=chain();return follow(i,n);}return c<=94?c+128:c;}
    function term(){const c0=M.d[M.pc];if(c0<0x80)return num();let c;if(c0===0x80){M.pc++;c=M.d[M.pc];if(c>=32&&c<=47){M.pc++;return REG(c);}}else c=c0&127;
      if(c===49||c===50){M.pc++;const [i,n]=chain();return follow(i,n);}if(c===12){M.pc++;return nested();}if(c===95){M.pc++;return paren();}
      if([2,5,7,10,11,13,14,66,71,75,77,78].includes(c))return num();throw new Error('A script holds a sum this reader does not know.');}
    function paren(){let a=term();for(;;){const op=u8();if(op===0xde)return a|0;const v=term();switch(op){case 0xd0:a=v;break;case 0xd1:a=a+v|0;break;case 0xd2:a=a-v|0;break;case 0xd3:a=Math.imul(a,v);break;case 0xd4:a=v?Math.trunc(a/v)|0:0;break;
          case 0xd5:a=a&&v?1:0;break;case 0xd6:a=a||v?1:0;break;case 0xd7:a=a===v?1:0;break;case 0xd8:a=a!==v?1:0;break;case 0xd9:a=a>v?1:0;break;case 0xda:a=a<v?1:0;break;case 0xdb:a=a>=v?1:0;break;case 0xdc:a=a<=v?1:0;break;default:throw new Error('A script holds a sum this reader does not know.');}}}
    const n16=()=>s16(num());
    function name(){const c0=u8();if(c0===0xde)return M.prev;if(c0===0xdf){name();return M.prev=name();}if(c0===0x8c)return M.prev=s16(nested());const q=c0<<8|u8();if(q<0x8000)return M.prev=-q;const c=q-0x8000;
      if(c>=48){M.pc--;const [i,n]=chain();return M.prev=s16(follow(i,n));}if(c>=32)return M.prev=s16(REG(c));if(c===0)return M.prev=s16(M.acc);if(c===12)return M.prev=s16(nested());throw new Error('A script names a thing in a way this reader does not know.');}
    function byte(){const c=u8();if(c<0x80)return u8();const [i,n]=chain();return follow(i,n)&255;}
    /* a byte that is changed where it stands: gives back how to set it */
    function byteAt(){const c=u8();if(c<0x80){const v=u8();return [v,()=>{}];}const [i,n]=chain();return [follow(i,n)&255,v=>setChain(i,n,v&255)];}
    /* a number that is changed where it stands */
    function numAt(){const p=M.pc,c0=u8();let c=c0;if(c0>=0x80){if(c0===0x80)c=u8();c&=127;if(c>=1&&c<=31&&c!==11&&c!==12||c>=64&&c<=79){let i=u8();if(c&0x40)i=i<<8|u8();const t=c&0x3f;return [varAt(t,i),v=>setVar(t,i,v)];}if(c>=49&&c<=63){const [i,n]=chain();return [follow(i,n),v=>setChain(i,n,v)];}}M.pc=p;return [num(),()=>{}];}
    function literal(){const c=M.d[M.pc];let out='';if(c===1){M.pc++;return M.str='Hi, I\'m '+S.heroName;}if(c===2){M.pc++;while(out.length<299){const v=u8(),q=(v<<2|v>>6)&255;if(q===3)break;out+=String.fromCharCode(q);}return M.str=out;}
      if(c===5){M.pc++;let r=0,ph=1;while(out.length<299){if(ph>0)r=(r<<8&0xff00)|u8();const q=r>>ph&127;if(q===3)break;out+=q>=32&&q<=126?String.fromCharCode(q):' ';if(++ph>7)ph=0;}return M.str=out;}return M.str;}
    function string(){const c=M.d[M.pc];if(c<16)return literal();M.pc++;if(!(c&0x80))return M.str;const k=c-128;if(k<16){const i=u8();return M.str=(k===6?G.GS[i]:M.LS[i])||'';}const [i,n]=chain();follow(i,n);return M.str='';}
    function stringTo(){const c=M.d[M.pc];if(c<128){string();return ()=>{};}M.pc++;const k=c-128;if(k<16){const i=u8();return k===6?v=>{G.GS[i]=v.slice(0,41);}:v=>{M.LS[i]=v.slice(0,41);};}chain();return ()=>{};}
    function store(v){let t=u8()&0x7f;const wide=t&0x40;t&=0x3f;if(t<16){let i=u8();if(wide)i=i<<8|u8();setVar(t,i,v);}else{const [i,n]=chain();setChain(i,n,v);}}
    const ret=()=>{const c=M.calls.pop();if(!c){M.end=true;return;}M.pc=c.pc;M.ifs.length=c.ifs;M.cmp.length=c.cmp;};
    const call=a=>{if(M.calls.length>=50)throw new Error('A script calls itself without end.');M.calls.push({pc:M.pc,ifs:M.ifs.length,cmp:M.cmp.length});M.pc=a;};
    const callFile=(f,e)=>{M.files.push(f);load(f);call(4*e+1);};
    const prelude=()=>{for(;;){const c=M.d[M.pc];if(c===35){M.pc++;literal();}else if(c===40){M.pc++;byte();num();literal();}else if(c===46){M.pc++;num();}else if(c===75){M.pc++;u16();num();}else return;}};
    /* these orders go to each of a name by itself; the others go to the name at once, and what becomes of the first of them counts for the rest */
    const each=(who,...q)=>{for(const i of S.each(who))if(S.kind[i]===1||S.kind[i]===2)act(i,...q);};
    const act=(who,code,a,p,q,r)=>{M.acc=S.act(who,code,s16(a||0),s16(p||0),s16(q||0),s16(r||0))?1:0;};
    const hook=(slot)=>{const f=n16(),e=n16(),who=name();for(const i of S.each(who)){const o=S.kind[i]===3?4:80+(slot-1)*14;if(f===999)sw(i,o+4,uw(i,o+4)&0xf000|e&0xfff);else{sw(i,o,uw(i,o)&0xf000|f&0xfff);sw(i,o+2,e);}}};
    const hurt=(who,amount,own)=>{for(const i of S.each12(who))S.health(i,-own(i));};

    /* everything that never waits for the player */
    function simple(op){switch(op){
      case 0:if(M.long)M.long=false;else M.end=true;break;case 49:M.end=true;break;
      case 1:case 17:{const [v,set]=numAt(),k=num();set(op===1?(k?Math.trunc(v/k):0):Math.imul(v,k));break;}
      case 2:{const [v,set]=byteAt();if(v>0)set(v-1);break;}case 3:{const [v,set]=numAt();if(v>0)set(v-1);break;}case 4:{const [v,set]=numAt();if(v>-1000000000)set(v-1);break;}
      case 5:{const [v,set]=byteAt();if(v<250)set(v+1);break;}case 6:{const [v,set]=numAt();if(v<32000)set(v+1);break;}case 7:{const [v,set]=numAt();if(v<1000000000)set(v+1);break;}
      case 8:{const v=num(),a=name(),c=name(),i=S.find(a),B=S.find(c);M.acc=v;if(i!==NONE&&B!==NONE&&b(i,O.CLASS)===1){const e=S.effectOn(B,20);if(e!==NONE)M.acc=Math.trunc(w(i,154)*v/100);}break;}
      case 9:S.about(name());break;
      case 10:{const to=stringTo(),v=string();to(v);break;}
      case 11:{const who=name(),pct=n16();for(const i of S.each12(who)){const hp=S.kind[i]===2?w(i,154):w(i,O.HP);S.health(i,-S.harder(i,Math.trunc(hp*pct/100)));}break;}
      case 12:{const B=name(),a=name();M.acc=S.apart(a,B);L.item=S.cur===NONE?NONE:S.cur;break;}
      case 13:break;case 14:M.acc=M.acc===0?1:0;break;case 15:{const i=S.find(name());M.acc=i===NONE?0:w(i,O.COUNT);break;}
      case 16:{const r=n16(),a=name(),c=name();M.acc=S.within(a,c,r,false)?1:0;break;}
      case 18:case 100:M.pc=u16();break;case 19:call(u16());break;case 20:{const f=n16(),e=n16();callFile(f,e);break;}case 21:ret();break;
      case 22:M.acc=term();store(M.acc);break;case 23:{M.acc=term();M.cmp.push({v:M.acc,hit:false});
        /* the original has room for one such value only: those of choices within choices land in the scripts' small table, which gives the colour of splashes (game) */
        const k=M.cmp.length*2-4;if(k>=0&&S.vars.arr){S.vars.arr[k]=M.acc<<16>>16;S.vars.arr[k+1]=M.acc>>16;}break;}case 24:M.acc=term();break;
      case 25:if(M.files.length>1){M.files.pop();load(M.files[M.files.length-1]);}ret();break;
      case 26:{const d=n16(),a=name(),c=name();M.acc=S.apart(a,c)<=d?1:0;break;}
      case 27:case 28:{const p=n16(),q=n16(),r=n16(),t=name(),o=name();S.act(o,op===27?19:29,p,q,r,t);break;}
      case 29:for(const i of S.each(name())){S.task[i].in=null;S.task[i].out=null;}break;
      case 30:M.acc=-name();break;case 31:M.acc=-num()|0;break;case 32:{const a=num(),c=num();M.acc=(a&c)===c?1:0;break;}
      case 33:{const o=name(),v=num();if(o>=0&&S.kind[o]===1)S.sd(o,O.XP,Math.min(S.d(o,O.XP)+v,0x2fffffff));break;}
      case 34:{const c=byte(),o=name(),a=n16(),p=n16();const r=S.special(c,o,a,p,M);if(r&&r.call)callFile(r.call[0],r.call[1]);if(r&&r.wait)M.wait=r.wait;M.acc=typeof r==='number'?r:r===false?0:1;break;}
      case 35:literal();break;case 36:{const s=n16(),o=name();M.acc=S.spellQuery(s,o);break;}
      case 37:{const t=name(),n=n16(),x=n16(),y=n16();byte();const vis=byte();M.acc=1;for(let k=0;k<n&&M.acc;k++)M.acc=S.placeCopy(t,x,y,vis)?1:0;break;}
      case 39:{const v=num(),a=u16(),c=M.cmp[M.cmp.length-1];if(c&&c.v===v)c.hit=true;else M.pc=a;break;}
      case 40:byte();num();literal();break;case 41:{const a=u16(),c=M.cmp[M.cmp.length-1];if(c&&c.hit)M.pc=a;break;}
      case 45:{const o=name(),v=num();if(v>0){if(o>0)S.health(o,-S.harder(o,v));else for(const i of S.each12(o))S.health(i,-S.harder(i,v));}break;}
      case 46:case 48:case 59:case 93:num();break;
      case 47:{const n=n16(),it=name(),o=name();M.acc=S.shift(n,it,NONE,o)&255;break;}
      case 50:{const p=name(),o=name();M.acc=S.nearPoint(o,p,9999,false);break;}
      case 51:M.acc=search();break;case 52:L.found=8;break;case 53:L.dfb=n16();break;
      case 54:{const i=n16(),P=S.pathOf(name());if(P&&P.points[i]){L.x=P.points[i].x;L.y=P.points[i].y;}break;}
      case 55:{const a=name(),o=name();act(o,11,a);break;}
      case 56:if(M.answers&&M.answers.length)M.acc=M.answers.shift();else throw ASK;break;
      case 57:{const n=n16(),it=name(),to=name(),from=name();M.acc=S.shift(n,it,to,from);break;}
      case 58:{const a=name(),o=name();act(o,13,a);break;}case 60:{const x=n16(),y=n16();act(name(),15,x,y);break;}
      case 61:{const i=S.find(name());M.acc=i===NONE?0:S.task[i].state;break;}
      case 62:{const a=u16();M.ifs.push(M.acc&255);if(!(M.acc&255))M.pc=a;break;}case 63:{const a=u16();if(M.ifs[M.ifs.length-1])M.pc=a;break;}case 103:M.ifs.pop();break;
      case 64:{const q=u16();let c=u8();const n=[];while(c--)n.push(u8());const v=num();M.acc=v;if(q<0x8000)for(const i of S.each(-q))setChain(i,n,v);else setChain(s16(REG(q&0x7fff)),n,v);break;}
      case 65:{const x=S.find(name());M.acc=0;if(x!==0){L.found=x;M.acc=1;}break;}
      case 66:string();break;case 67:{const i=S.find(name());M.acc=i!==NONE&&uw(i,242)&0x4000?1:0;break;}case 68:{const v=num(),i=S.find(name());if(i!==NONE)S.set(i,242,0x4000,v);break;}
      case 69:case 70:{const a=name(),c=name();L.other=S.find(c);L.me=S.find(a);const f=L.me===NONE?0:uw(L.me,O.T3)&0xfff,e=L.me===NONE?0:w(L.me,O.T3+2);S.about(L.me);if(f){G.GN[14]=op===69?3:2;callFile(f,e);}break;}
      case 71:{const p=n16(),a=name(),o=name();act(o,33,a,p);break;}
      case 73:{const o=name(),k=n16();M.acc=S.holds(o,k)?1:0;break;}
      case 75:u16();num();break;case 76:{const B=name(),a=name();if(S.within(a,B,9999,false)){M.acc=S.root(S.best);L.item=S.cur;}else{M.acc=0;L.item=NONE;}break;}
      case 77:{const a=name(),o=name();act(o,34,a);break;}case 78:{const x=n16(),y=n16();act(name(),15,x,y,2);break;}
      case 79:{const c=u8(),s=string();S.say(c===98?0:1,s);break;}case 80:{const c=u8();S.say(c===98?0:1,String(num()));break;}case 81:S.say(0,'\r');break;case 134:S.say(1,'\r');break;
      case 82:M.acc=S.random(num()+1);break;case 85:{const v=n16();for(const i of S.each(name())){sw(i,O.F40,uw(i,O.F40)&0xffe7|(v&3)<<3);S.frame(i,0,NONE,1,1);}break;}
      case 86:{const a=num(),p=num(),q=num(),v=num();if(!a)G.arr[p+q]=v;break;}case 87:{const a=num(),p=num(),q=num();M.acc=a?0:G.arr[p+q]||0;break;}
      case 88:{const n=n16(),k=n16();name();let t=0;for(let i=0;i<n;i++)t+=S.random(k)+1;M.acc=t;break;}case 89:name();num();num();M.acc=0;break;
      case 90:{const a=string(),c=string();M.acc=a.toLowerCase()===c.toLowerCase()?1:0;break;}case 91:{const a=string(),c=string();M.acc=a.toLowerCase().includes(c.toLowerCase())?1:0;break;}case 92:num();name();name();name();M.acc=0;break;
      case 95:S.music(n16());break;case 97:M.cmp.pop();break;case 98:act(name(),17);break;case 99:{const a=u16();if(!M.acc)M.pc=a;break;}
      case 101:hook(3);break;case 108:hook(2);break;case 109:hook(4);break;case 111:hook(1);break;
      case 102:{const p=n16(),q=name();act(name(),32,q,p);break;}case 104:name();break;case 105:{const P=S.pathOf(name());M.acc=P?P.points.length:0;break;}case 106:{const P=S.pathOf(name());M.acc=P&&P.loop?1:0;break;}
      case 110:{const i=n16(),k=n16(),P=S.pathOf(name()),q=P&&P.points[i];M.acc=q?k===1?q.a:q.b:0;break;}
      case 112:M.acc=S.spare||0;break;case 113:S.spare=n16();break;
      case 118:case 119:case 120:case 121:{const [v,set]=byteAt(),k=num()&255;set(op===118?v+k:op===119?v-k:op===120?v*k:k?Math.trunc(v/k):0);break;}
      case 122:case 126:{const [v,set]=numAt();set(v+num()|0);break;}case 123:case 127:{const [v,set]=numAt();set(v-num()|0);break;}case 124:{const [v,set]=numAt();set(Math.imul(v,num()));break;}case 125:{const [v,set]=numAt(),k=num();set(k?Math.trunc(v/k):0);break;}
      case 128:{const x=n16(),y=n16();S.putAt(name(),x,y);break;}case 129:{const a=n16(),d=n16(),f=n16();S.pose(name(),a,d,f,0);break;}
      case 130:{const f=byte(),v=byte();S.setProp(f,v,name());break;}case 131:{const v=n16();for(const i of S.each(name())){sw(i,O.F40,uw(i,O.F40)&~0x60|(v&3)<<5);S.frame(i,0,-1,1,1);}break;}
      case 133:{const at=M.pc-2,f=byte();M.acc=S.getProp(f,name(),at);break;} /* a name is looked for from thing number `at` on: a slip of the original, kept because three doors of the pyramid depend on it */
      case 135:{const x=n16(),y=n16(),c=n16(),d=n16(),o=name();S.lookAt(x,y,c,d,o);break;}case 136:S.held=byte();break;
      case 137:{const x=n16(),y=n16(),W=byte(),H=byte(),v=byte();S.paint(S.walkA,x,y,x+Math.max(W-1,0),y+Math.max(H-1,0),v);break;}
      case 138:{const a=n16(),d=n16(),f=n16(),l=n16();each(name(),20,a,d,f,l);break;}case 139:{const a=n16(),c=n16(),d=n16(),q=name();act(name(),21,a,c,d,q);break;}
      case 140:{const a=name(),c=name();M.acc=S.dirTo(a,c);break;}case 141:{const d=n16(),n=n16();num();S.nudge(name(),d,n);break;}
      case 142:{const p=n16(),q=n16(),t=name();act(name(),18,t,p,q);break;}case 143:{const f=num(),e=n16();for(const i of S.each(name())){const t=S.task[i];if(t.state){t.doneFile=f&255;t.doneEntry=e;}}break;}
      case 144:{const p=n16(),t=name();each(name(),23,t,p);break;}case 146:S.hook={file:n16(),entry:n16(),every:n16(),last:0};break;
      case 147:case 148:S.setCounter(op===147?0:1,num());break;case 149:{const d=n16(),t=n16();act(name(),25,d,t||32000);break;}case 150:{const p=n16();act(name(),26,p);break;}case 151:S.follow=n16();break;
      case 153:{const o=name(),v=num();for(const i of S.each12(o))S.health(i,v);break;}case 154:{const o=name(),v=num();for(const i of S.each12(o))S.health(i,Math.trunc(v*(S.kind[i]===2?w(i,154):w(i,O.HPMAX))/100));break;}
      case 155:{const o=name(),k=n16();if(o>=0)L.found=o;else{const a=S.each(o);L.found=a.length>=Math.max(1,k)?a[Math.max(1,k)-1]:NONE;}M.acc=L.found!==NONE?1:0;break;}case 156:{const o=name();M.acc=o>=0?1:S.each(o).length;break;}
      case 157:{const it=name(),o=name();M.acc=S.wield(it,o)?1:0;break;}case 158:{const a=S.each(name());if(a.length)M.acc=S.kind[a[a.length-1]];break;}case 159:{const a=S.each(name());if(a.length)M.acc=w(a[a.length-1],O.Z);break;}
      case 160:{const v=n16();for(const i of S.each(name())){sw(i,O.Z,v);S.frame(i,0,NONE,1,1);}break;}case 161:{const i=n16();L.found=i>=0&&i<=1000&&S.kind[i]?i:NONE;break;}case 162:{const v=n16();for(const i of S.each(name()))sb(i,O.DRAW,v);break;}
      case 163:{const a=name(),c=name();S.copyLook(a,c);break;}case 164:{const k=n16(),g=n16();L.found=S.inGroup(k,g);M.acc=L.found!==NONE?1:0;break;}case 165:M.acc=S.groupSize(n16());break;
      default:return false;}
      return true;}
    function search(){const o=name(),f1=u8(),f2=u8();if(M.d[M.pc]===83)M.pc++;const path=[];let mode=0,val=0;for(;;){const f=u8();mode=u8();path.push(f);if(mode>=4&&mode<=6){const q=S.fieldAt(1,f),t=q?q[1]:0;val=t===16?byte():t===18?name():t===19||t===20?num():0;}if(M.d[M.pc]===83){M.pc++;continue;}break;}return S.search(o,f1,f2,path,mode,val);}

    function*step(){const at=M.pc,op=u8();
      switch(op){
        case 42:yield* S.transition(n16());return;case 43:yield* S.speak(0,0,3);return;case 44:{const p=n16(),o=S.find(name());yield* S.speak(0,o,p);return;}
        case 72:yield* menu();return;
        case 84:{const a=n16(),m=n16();yield* S.cine(a,m);return;}
        case 94:{const o=name(),a=n16(),x=n16(),y=n16(),f=byte();let r=0;if(o>=0)r=yield* S.travel(o,a,x,y,f);else if(o)for(const i of S.each(o)){r=yield* S.travel(i,a,x,y,f);if(S.stopAll)break;}M.acc=r?1:0;return;}
        case 132:{const m=n16(),s=n16(),a=n16();yield* S.fade(a,s,m);return;}
        case 145:{const a=n16(),c=n16(),d=n16(),o=name();if(o===0)yield* S.pause(a);else act(o,24,a,c,d);return;}
        case 152:{const id=n16(),v=n16(),p=n16(),q=n16();if(id===9999)yield* S.voice(G.GS[2]);else S.sound(id,v,p,q);return;}}
      /* a question inside a sum: ask it, then read the instruction again with the answer in hand */
      const acc=M.acc,prev=M.prev,seed=S.seed;let got=[];for(;;){M.pc=at+1;M.answers=got.slice();M.acc=acc;M.prev=prev;S.seed=seed;
        try{if(!simple(op)){S.warn('Script '+M.files[M.files.length-1]+' holds instruction '+op+', which the original does not know either.');M.end=true;}break;}catch(e){if(e!==ASK)throw e;got.push((yield* S.yesNo())?1:0);}}
      M.answers=null;if(M.wait){const g=M.wait;M.wait=null;const r=yield* g;if(r!=null)M.acc=r?1:0;}}
    function*menu(){yield* S.speak(1,0,3);prelude();const title=string();if(title){S.say(1,title);S.say(1,'\r');}const to=[];let n=0;
      while(M.d[M.pc]!==74&&n<=24){prelude();const t=string(),a=u16(),c=num()&255;if(c===1){S.say(1,'\xfa '+t.replace(/~/g,()=>S.heroName),0);S.say(1,'\r');to.push(a);}n++;prelude();}
      M.pc++;S.speaker=0;S.corner=3;const pick=yield* S.window(1,10,S.wide?280:480,0,0,0);if(pick>=0&&pick<to.length)call(to[pick]);S.clearText(1);S.redraw();}
    return {M,step};}

  S.run=function*(file,entry){const R=machine(file,entry);S.runs++;let n=0;
    try{while(!R.M.end&&!S.stopAll){if(R.M.pc>=0xffff){S.warn('Script '+file+' jumps to nowhere, as three places of the game do; it ends there.');break;}yield* R.step();if(++n>2e6)throw new Error('Script '+file+' never ends.');}}finally{S.runs--;}};
  S.about=name=>{const i=S.find(name);if(i===NONE||!S.used(i))return;L.x=w(i,O.X);L.y=w(i,O.Y);L.face=uw(i,O.F40)&7;L.frame=w(i,O.FRAME);L.last=S.kind[i]===3?0:S.frames(i)-1;L.anim=b(i,O.STATE);};
  S.trigger=function*(i,file,entry){if(!file)return;L.me=i;S.about(i);if(file!==999)yield* S.run(file,entry);else if(entry)yield* S.handler(entry,i,1);};
  S.saveRegs=()=>Object.assign({},L);S.loadRegs=r=>{Object.assign(L,r);};}

const api={add,F};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoScript=api;
})(typeof window!=='undefined'?window:globalThis);
