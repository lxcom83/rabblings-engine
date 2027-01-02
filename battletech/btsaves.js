/* BattleTech: The Crescent Hawk's Inception: the original's own saved games (GAME1 to GAME6), read and written. Our own code; the format was worked out from a file the
   DOS program wrote and from its save routine (FORMATS.md, "The original's saved games"). Nothing of the game is in here.
     const s = RabBTSaves.create({amiga, mechs})     mechs: the rules' Map of 'Mechs (id -> {rec, look}), to know a record again
     s.read(bytes) -> a game as btgame.js keeps it (an object), or throws in words
     s.write(game, old) -> bytes               old: a file to take over what we do not keep (the townsfolk), or nothing */
(function(root){
'use strict';
const MAN=['body','dex','cha'],NONE=255;
function create(o){
  const big=!!o.amiga,M=big?18:17,MECH=1+16*M,SEEN=MECH+1000,VAR=SEEN+2048,MONEY=VAR+100,FOLK=MONEY+32,KIT=FOLK+192,HID=KIT+2,NEXT=HID+4,MARK=NEXT+1,COUNT=MARK+256,SIZE=COUNT+1+4,AT=SIZE-4,FILMS=VAR+79;
  const num=(b,p,n)=>{let v=0;for(let i=0;i<n;i++)v+=b[p+(big?n-1-i:i)]*2**(8*i);return v;},put=(b,p,n,v)=>{for(let i=0;i<n;i++)b[p+(big?n-1-i:i)]=Math.floor(v/2**(8*i))&255;};
  const pos=v=>(v>>8&15)*128+(v&127);
  const word=b=>{let s='';for(let i=0;i<15&&b[i];i++)s+=String.fromCharCode(b[i]);return s;};
  /* which 'Mech a record is: by its name, and among those of one name by what does not change */
  const known=rec=>{let best=null,most=-1;for(const [id,m] of o.mechs){if(word(m.rec)!==word(rec))continue;let n=0;for(let i=16;i<28;i++)if(m.rec[i]===rec[i])n++;if(n>most){most=n;best=id;}}return best;};
  function read(b){if(!b||b.length!==SIZE||b[0]!==12)throw new Error('This is not a saved game of '+(big?'the Amiga':'the DOS')+' version.');
    const g={game:'battletech',v:2,vars:[...b.subarray(VAR,VAR+100)],money:num(b,MONEY,4),stock:[0,1,2].map(i=>num(b,MONEY+4+4*i,4)),rate:1,speed:2,alive:true,turns:0,places:null,kit:b[KIT]?1:0,surgery:b[KIT+1]?1:0,next:b[NEXT],films:Math.min(2,b[FILMS]),men:[],mechs:[],parked:[],marks:[]};
    g.x=pos(num(b,AT,2));{const v=num(b,AT+2,2);g.y=(v>>12&15)*128+(v&127);}
    for(let i=0;i<8;i++){const q=b.subarray(1+i*M,1+(i+1)*M);if(q[0]===NONE){g.men.push(null);continue;}g.men.push({name:q[0],body:q[1],dex:q[2],cha:q[3],skill:[...q.subarray(4,11)],weapon:q[11],in:q[12],armour:q[13],points:q[14],health:q[15],flags:q[16],look:i?0:150,step:16,way:-1,pace:0});}
    for(let i=0;i<4;i++){const rec=b.slice(MECH+i*125,MECH+(i+1)*125),hid=b[HID+i],away=rec[0]===NONE;if(away)rec[0]=hid;let m=null;if(!(away&&hid===NONE)){const id=known(rec);if(!id)throw new Error('A \'Mech in this saved game is not in the program.');m={id,look:o.mechs.get(id).look,step:0,way:-1,pace:0,rec:[...rec]};}g.mechs.push(away?null:m);g.parked.push(away?m:null);}
    for(let i=0;i<64;i++){const k=b[MARK+i],hi=b[MARK+64+i];if(k>=124&&k<130)g.marks.push([k,(hi&15)*128+b[MARK+128+i],(hi>>4)*128+b[MARK+192+i]]);}
    let s='';for(let i=0;i<2048;i++)s+=String.fromCharCode(b[SEEN+i]);g.seen=btoa(s);return g;}
  /* what the original cannot hold is said, not dropped in silence */
  function fits(g){if(g.places)return 'Towns shuffled by Rabblings cannot be kept in a saved game of the original.';for(let i=0;i<4;i++)if(g.mechs[i]&&g.parked[i])return 'The original keeps four \'Mechs at most.';
    for(const m of [...g.mechs,...g.parked])if(m&&(!o.mechs.has(m.id)||word(m.rec).length===0))return 'A \'Mech of a mod cannot be kept in a saved game of the original.';return null;}
  function write(g,old){const no=fits(g);if(no)throw new Error(no);const b=new Uint8Array(SIZE);if(old&&old.length===SIZE)b.set(old);b[0]=12;
    for(let i=0;i<16;i++){const p=1+i*M,m=i<8&&g.men[i];b.fill(0,p,p+M);if(!m){b[p]=NONE;continue;}b[p]=m.name;MAN.forEach((k,j)=>{b[p+1+j]=m[k];});b.set(m.skill,p+4);b[p+11]=m.weapon;b[p+12]=m.in;b[p+13]=m.armour;b[p+14]=m.points;b[p+15]=m.health;b[p+16]=m.flags||0;}
    for(let i=0;i<8;i++){const p=MECH+i*125;b.fill(0,p,p+125);b[p]=NONE;if(i>3)continue;b[HID+i]=NONE;const m=g.mechs[i]||g.parked[i];if(!m)continue;b.set(m.rec,p);if(!g.mechs[i]){b[HID+i]=b[p];b[p]=NONE;}}
    const s=atob(g.seen);for(let i=0;i<2048;i++)b[SEEN+i]=s.charCodeAt(i);b.set(g.vars.slice(0,100),VAR);b[VAR+51]=g.vars[51]||50;put(b,MONEY,4,g.money);g.stock.forEach((v,i)=>put(b,MONEY+4+4*i,4,v));b[FILMS]=g.films;b[KIT]=g.kit?1:0;b[KIT+1]=g.surgery?1:0;b[NEXT]=g.next;
    b.fill(0,MARK,COUNT+1);const l=g.marks.slice(-63);l.forEach((m,i)=>{b[MARK+i]=m[0];b[MARK+64+i]=(m[2]>>7&15)<<4|(m[1]>>7&15);b[MARK+128+i]=m[1]&127;b[MARK+192+i]=m[2]&127;});b[COUNT]=l.length;
    put(b,AT,2,(g.x>>7&15)<<8|(g.x&127));put(b,AT+2,2,(g.y>>7&15)<<12|(g.y&127));return b;}
  return {read,write,fits,SIZE};}
/* a file's version by its length alone */
const kind=n=>n===3913?'dos':n===3929?'amiga':null;
const api={create,kind};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTSaves=api;
})(typeof self!=='undefined'?self:this);
