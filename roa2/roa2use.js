/* Star Trail: "Use Item" outside a fight, as the original's program does it (read from STAR.EXE: overlay 83 sends each item
   to its routine, 135 and 136 are eating and drinking, 315 lights torches and lanterns; see FORMATS.md, "Using things").
   The lines are the game's own (USE.LTX numbers). Works in the browser and in node; needs roa2poison.js and roa2needs.js. */
(function(root){
'use strict';
const P=()=>typeof module!=='undefined'&&module.exports?require('./roa2poison.js'):root.ROA2POISON;
const N=()=>typeof module!=='undefined'&&module.exports?require('./roa2needs.js'):root.ROA2NEEDS;
const USABLE=4,FOOD=8,BY_MOUTH=32,BOTTLE=31,FLASK=42,MAGIC=7;
const NOT_BY_MOUTH=[59,141,143,238,239,251],ASK=[55,56,57,58,142,144],POISONOUS=[62,122,126,132],RAW=[124,128,129,130,156,157];
const STRONGER=[147,148,149,150,151,152,153],CALMER=[226,227,228,229,230,231,232],DRINK_POISON={55:1,56:2,57:3,58:4,142:8,144:6};
const TORCH=65,LIT_TORCH=22,LANTERN=25,LIT_LANTERN=249,OIL=41,TINDER=85;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const now=(h,k)=>{const v=h.attributes&&Object.prototype.hasOwnProperty.call(h.attributes,k)?h.attributes[k]:null;return v&&typeof v==='object'?v:null;};
// one of a stack is gone; what is left in its place (an empty bottle) goes into the pack
function spend(h,x,left,slot){const i=h.items.indexOf(x);if((x.count||1)>1){x.count--;if(left)put(h,left,slot);return;}if(left){h.items[i]={slot:x.slot,item:left,extra:0};}else if(i>=0)h.items.splice(i,1);}
function put(h,item,free){const s=free?free(h):-1;if(s>=0)h.items.push({slot:s,item,extra:0});}
const change=(x,item,burn)=>{x.item=item;x.burn=burn;};
// raises attribute k for a time; roa2magic.js wearOff takes it back when the clock has passed `until`
function raise(h,k,add,until){const v=now(h,k);if(!v)return;const was=v.now;v.now=Math.max(0,v.now+add);(h.raised||(h.raised=[])).push({attribute:k,add:v.now-was,until});}
/* io: {say, line(n, ...words), other(n) (GLOBLTXT.LTX), items, clock(), rng, ask(title, list), him(h) and his(h), freeSlot(h), party}
   returns 'used', 'no' or null (thought better of it) */
async function use(h,x,io){const d=(io.items||[]).find(i=>i.id===x.item)||{},r=n=>1+Math.floor(io.rng()*n),A=Object.keys(h.attributes||{}),T=d.type&255;
  const say=async(n,...w)=>{await io.say(io.line(n,...w));},no=async(n,...w)=>{await say(n,...w);return 'no';},points=n=>[n,io.line(42),n===1?'':io.line(51)];
  const heal=n=>{const k=Math.max(0,Math.min(n,h.lifeMax-h.life));h.life+=k;return k;},left=item=>spend(h,x,item,io.freeSlot);
  if(!(h.life>0)||P().asleep(h))return no(95,h.name);
  if(!(T&USABLE)&&!(T&FOOD))return no(1,'The '+(d.name||'item'));
  if(T&FOOD){if(d.group===1){if(x.item!==N().NEEDS.bread_bag)left(0);h.hunger=cl((h.hunger||0)-d.row,0,100);await say(30);return 'used';}
    if(x.item===N().NEEDS.water_skin){if((x.used||0)>=N().NEEDS.skin_drinks)return no(32);x.used=(x.used||0)+1;}else if(x.item!==N().NEEDS.magic_skin)left([23,91,92].includes(x.item)?BOTTLE:0);
    h.thirst=cl((h.thirst||0)-d.row,0,100);await say(31);return 'used';}
  if([TORCH,LANTERN,OIL,TINDER,LIT_LANTERN].includes(x.item))return light(h,x,io,no,say);
  if(!(T&BY_MOUTH)||NOT_BY_MOUTH.includes(x.item))return T&BY_MOUTH||[166,168].includes(x.item)?no(21):(await io.say('This cannot be used yet.'),'no');
  if(ASK.includes(x.item)){const k=await io.ask(io.line(85),[io.line(82),io.line(84)]);if(k<0)return null;if(k===1)return no(21);P().give(h,DRINK_POISON[x.item]);left(BOTTLE);await say(83,h.name);return 'used';}
  const caster=(h.class||0)>=MAGIC;
  if(d.group===0){if(RAW.includes(x.item))return no(33);if(POISONOUS.includes(x.item))return no(34);
    const id=x.item;let n;left(0);switch(id){
      case 63:{const v=now(h,A[6]);if(v&&v.now>v.normal){await say(74,h.name);break;}raise(h,A[6],2,io.clock()+720);heal(2);await say(35,h.name);break;}
      case 60:n=heal(r(6));await say(36,...points(n));break;
      case 309:n=heal(r(6)+r(6));await say(36,...points(n));break;
      case 310:n=r(6)+r(6);await say(68,...points(n));h.life=Math.max(0,h.life-n);break;
      case 61:n=heal(10);await say(39,...points(n));break;
      case 267:n=heal(9+r(9));await say(39,...points(n));break;
      case 123:case 125:{const k=P().poisoned(h);if(k&&k<=(id===123?5:9))P().cure(h);await say(37,h.name);break;}
      case 127:{const S=h.skills||[];for(let k=9;k<19;k++)if(S[k]!=null)S[k]+=2;(h.nimble||(h.nimble=[])).push(io.clock()+300);await say(38,h.name);break;}
      case 64:h.sound_sleep=1;await say(86,h.name);break;
      case 131:await say(87,h.name);break;
      default:await say(48);}
    return 'used';}
  const up=STRONGER.indexOf(x.item),down=CALMER.indexOf(x.item);
  if(up>=0){const v=now(h,A[up]);if(v&&v.now>v.normal)return no(126,io.other(308+up),h.name);left(BOTTLE);raise(h,A[up],5,io.clock()+60);await io.say(h.name+': '+io.other(308+up)+' +5');return 'used';}
  if(down>=0){left(BOTTLE);raise(h,A[7+down],-7,io.clock()+60);await io.say(h.name+': '+io.other(315+down)+' -7');return 'used';}
  let n;switch(x.item){
    case 145:n=heal(10);left(BOTTLE);await say(44,n,io.line(42)+(n===1?'':io.line(51)),h.name);break;
    case 146:n=heal(10+r(20));left(FLASK);await say(44,n,io.line(42)+(n===1?'':io.line(51)),h.name);break;
    case 296:n=heal(40);left(FLASK);await say(44,n,io.line(42)+(n===1?'':io.line(51)),h.name);break;
    case 268:left(FLASK);await say(67,h.name+"'s");h.life=Math.max(0,h.life-30);break;
    case 154:case 155:{const most=x.item===154?10:30;left(BOTTLE);if(!caster){await say(48);break;}n=Math.min(most,h.astralMax-h.astral);h.astral+=n;
      if(most===30&&h.astral>=h.astralMax)await say(49,h.name);else await say(47,h.name,n,io.line(42)+(n===1?'':io.line(51)));break;}
    case 180:{const k=P().poisoned(h);if(!k){left(0);return no(91,h.name);}if(k>=5){left(0);await say(89,h.name);break;}P().cure(h);left(BOTTLE);await say(50,h.name);break;}
    case 223:for(const i of h.illnesses||[])if(i.state)i.state=0;left(BOTTLE);await say(50,h.name);break;
    case 236:{heal(9999);const ill=()=>(h.illnesses||[]).find(i=>i.state),i=ill();if(i&&(i.illness===2||i.illness===3))i.state=0;const k=P().poisoned(h);if(k&&k<7)P().cure(h);left(BOTTLE);await say(ill()||P().poisoned(h)?122:45,h.name+(ill()||P().poisoned(h)?"'s":''));break;}
    case 237:h.sound_sleep=3;left(BOTTLE);await say(46,h.name);break;
    case 341:left(0);await say(112,h.name,io.him(h));break;
    default:left(BOTTLE);await say(48);}
  return 'used';}
// the tinderbox lights a torch, or a lantern that finds oil; more oil keeps a burning lantern going
async function light(h,x,io,no,say){const I=h.items,find=id=>I.find(y=>y.item===id),oil=()=>{const o=find(OIL);if(!o)return false;spend(h,o,FLASK,io.freeSlot);return true;};
  if(x.item===LIT_LANTERN||x.item===OIL&&find(LIT_LANTERN)){const l=x.item===OIL?find(LIT_LANTERN):x;if(!oil())return no(24,h.name);l.burn=P().LANTERN_BURNS;await say(23,h.name);return 'used';}
  if(!find(TINDER))return no(25,h.name);
  let t=x.item===TORCH?x:x.item===LANTERN||x.item===OIL?null:find(TORCH),l=x.item===LANTERN?x:x.item===TORCH?null:find(LANTERN);
  if(t&&l){const k=await io.ask(io.line(26,h.name),[l,t].map(y=>((io.items||[]).find(i=>i.id===y.item)||{}).name));if(k<0)return null;if(k===0)t=null;else l=null;}
  if(!t&&!l)return no(29,h.name);
  if(t){let y=t;if((t.count||1)>1){const s=io.freeSlot(h);if(s<0){await io.say(h.name+' has no room for a burning torch.');return 'no';}t.count--;y={slot:s,item:TORCH,extra:0};I.push(y);}change(y,LIT_TORCH,P().TORCH_BURNS);await say(27,h.name);return 'used';}
  if(!oil())return no(24,h.name);change(l,LIT_LANTERN,P().LANTERN_BURNS);await say(23,h.name);return 'used';}
// what the clock takes back besides attributes
function wearOff(party,clock){for(const h of party)if(h.nimble){for(const t of h.nimble)if(t<=clock)for(let k=9;k<19;k++)if(h.skills&&h.skills[k]!=null)h.skills[k]-=2;h.nimble=h.nimble.filter(t=>t>clock);if(!h.nimble.length)delete h.nimble;}}
// every passing effect undone at once (a hero on the way into a file takes none along)
function plain(h){P().settle(h);for(const r of Array.isArray(h.raised)?h.raised:[]){const v=r&&now(h,r.attribute);if(v)v.now-=+r.add||0;}delete h.raised;wearOff([h],Infinity);return h;}
const api={use,wearOff,plain};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2USE=api;
})(typeof window!=='undefined'?window:globalThis);
