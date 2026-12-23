/* Rabblings engine: Quarantine's garages (bays) and their shops. Our own code.
   A garage is a map square holding one of the district's garage blocks (the DOS program finds them the same way
   when it writes BAY?.DAT; our counts match its files in every district). Drive in slowly and the Vendomatic
   links up: Weapon King (WEAPKING.IMG) sells guns, missiles, mines and ammunition; Repair Master (REPAIRMA.IMG)
   fixes the cab and sells batteries, armour and nitro. An exit garage (BAYL, "restricted access") leads on to
   the next district once its work is done. Prices, stock and amounts come from the player's GAME.ENC and BSTOCK.ENC,
   the goods' words from SKIPIT.EXE; which garage is which kind comes from the game's own BAY?.DAT. */
(function(root){
'use strict';
const SQ=8;
/* garage blocks per district (from the program); used to find the garages when BAY?.DAT is not to hand */
const BAYS={0:{0x21:'repair',0x60:'exit'},1:{0x35:'weapon',0x77:'repair',0x36:'exit'},2:{0x72:'repair',0x62:'weapon',0x2c:'exit',0x6e:'weapon'},3:{0x21:'repair',0x70:'exit'},4:{0x21:'repair'}};
/* BAY?.DAT: 40-byte records, one per garage: kind (1 repair, 2 exit, 3 weapon: the program opens Weapon King for 3 and
   Repair Master otherwise, and labels them REPAIR BAY, EXIT BAY, WEAPON BAY), the district, then x and y in game units
   (512 to a square) measured from the city's own corner, which sits at a fixed offset from the map's (game) */
const KIND={1:'repair',2:'exit',3:'weapon'};
function readBays(b){const out=[];if(!b)return out;const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
  for(let o=0;o+40<=b.length;o+=40)out.push({kind:KIND[dv.getInt16(o,true)]||'repair',x:dv.getUint32(o+4,true)/512,y:dv.getUint32(o+8,true)/512});return out;}
function find(M,cityNo,rand=Math.random,recs){const kinds=BAYS[cityNo]||{},out=[];
  for(let ty=0;ty<M.h;ty++)for(let tx=0;tx<M.w;tx++){const v=M.t[ty*M.w+tx],k=kinds[v&127];if(!k)continue;
    out.push({kind:k,tx,ty,rot:(v>>8)&3,x:(tx+0.5)*SQ,z:(ty+0.5)*SQ});}
  /* each garage's kind from the game's own records: the offset that lines every record up with a garage square */
  if(recs&&recs.length){const votes=new Map();for(const r of recs)for(const q of out){const k=(r.x-q.tx)+','+(r.y-q.ty);votes.set(k,(votes.get(k)||0)+1);}
    let best=null,n=0;for(const [k,v] of votes)if(v>n){n=v;best=k;}
    if(best&&n>=Math.min(out.length,recs.length)*0.8){const [dx,dy]=best.split(',').map(Number),at=new Map(out.map(q=>[q.tx+','+q.ty,q]));
      for(const r of recs){const q=at.get((r.x-dx)+','+(r.y-dy));if(q){q.kind=r.kind;q.game=true;}}}}
  return out;}
/* The program's own lists (read from SKIPIT.EXE's loader):
   GAME.ENC, raw int16: five words, then 30 Weapon King records and 12 Repair Master records of four words each:
     weapon price, the damage of each hit, the most ammunition it takes, ammunition price;
     for Repair Master: price, -, amount (seconds of battery, armour points, nitro charges), price per unit.
   BSTOCK.ENC, raw int16: for each district 50 flags; the first 30 say which of Weapon King's 30 places that
   district's shops stock (6 shelves of 5).
   Weapon King's shelves hold 5 places each; texts for the places come from SKIPIT.EXE, in the program's order. */
const SLOTS_EMPTY=new Set([4,9,14,19,22,23,24,29]),GUNS_SLOT=28;
const SHELVES=['ROOF','HOOD','MISSILES','MINES','BUMPER','GUNS'];
const PRICES={repair_per_percent:5};
function readGame(b){const v=o=>{const x=b[o]|b[o+1]<<8;return x>32767?x-65536:x;},rec=o=>({price:v(o),keep:v(o+2),max:v(o+4),unit:v(o+6)});
  const weapons=[],repair=[];for(let i=0;i<30;i++)weapons.push(rec(10+i*8));for(let i=0;i<12;i++)repair.push(rec(0xfa+i*8));
  /* then two lists of five, one per district: a number the program uses for its people, and the percentage of
     1.1 seconds a square a fare allows */
  return {head:[0,2,4,6,8].map(o=>v(o)),weapons,repair,people:[0,1,2,3,4].map(i=>v(0x15a+i*2)),allow:[0,1,2,3,4].map(i=>v(0x164+i*2))};}
function readStock(b){const out=[];for(let c=0;c*100+100<=b.length;c++){const f=[];for(let i=0;i<50;i++)f.push((b[c*100+i*2]|b[c*100+i*2+1]<<8)!==0);out.push(f);}return out;}
const TEXTKEYS={words:[],first:''};
function goods(texts,game,stock,cityNo){const items=[];
  /* the texts run on one after another; a few stray letters can stick to a text's start. Take off the fewest that
     leave a first word found elsewhere in the texts (or a few plain words). */
  /* (the words that help line the texts up, and the first weapon's name, are listed in the ruleset: shops.text_keys) */
  const dict=new Set(TEXTKEYS.words||[]);
  for(const {text} of texts)for(const w of text.split(/[#\s]+/).slice(1))if(/^[A-Z][A-Z-]{3,}$/.test(w))dict.add(w);
  const clean=s=>{s=s.replace(/^\s+/,'');for(let k=0;k<=3;k++){const w=s.slice(k).split(/\s/)[0];if(dict.has(w))return s.slice(k);}return s;};
  const list=texts.map(t=>t.text.split('#').map(x=>x.trim())).filter(p=>p.length>=3);
  const first=TEXTKEYS.first||'';const start=first?list.findIndex(p=>p[0].includes(first)):-1;if(start<0)return {weapons:[],repair:[]};
  const used=[...Array(30).keys()].filter(i=>!SLOTS_EMPTY.has(i)&&i!==GUNS_SLOT);
  let k=start;const wt={},at={};for(const i of used)wt[i]=list[k++];k++;   /* then the "GUNS" text */
  for(const i of used)at[i]=list[k++];
  const rt=[];while(k<list.length&&rt.length<12){const p=list[k++];if(/YOU CAME|HOVER GRID|DRY CELLS|CHARGE YOUR|STEEL|ELEMENTS|PLASTISTEEL|ARGON/.test(p.join(' ')))rt.push(p);}
  const G=game||{weapons:[],repair:[]},st=(stock&&stock[cityNo])||null;
  for(const i of used){const W=G.weapons[i]||{price:0,max:0,unit:0},w=wt[i],am=at[i];if(!w)continue;
    items.push({slot:i,shelf:Math.floor(i/5),name:clean(w[0]),lines:[clean(w[0]),...w.slice(1)],price:W.price,max:W.max,unit:W.unit,damage:W.keep,inStock:st?!!st[i]:true,
      ammo:am?{name:clean(am[0]),lines:[clean(am[0]),...am.slice(1)]}:null,perUnit:i>=25});}
  /* Repair Master: general repairs (a flat rate per point), batteries, armour, nitro */
  const R=G.repair,rep=[{shelf:0,name:'REPAIR',lines:rt[0]||['REPAIR'],unit:(R[0]&&R[0].unit)||PRICES.repair_per_percent,kind:'repair'}];
  [[3,'battery'],[4,'battery'],[5,'battery'],[6,'armour'],[7,'armour'],[8,'armour'],[9,'nitro']].forEach(([i,kind],n)=>{const r=R[i]||{};const t=rt[n+1]||[kind.toUpperCase()];
    rep.push({shelf:kind==='battery'?1:kind==='armour'?2:3,name:clean(t[0]).split(/\s{2,}/)[0],lines:t.map(clean),price:r.price|0,amount:r.max|0,unit:r.unit|0,kind,level:n%3});});
  return {weapons:items,repair:rep};}
/* the cost of filling a weapon's ammunition: per unit, or for the headlight guns a dollar for every "unit" rounds */
function ammoCost(it,n){return it.perUnit?Math.ceil(n/Math.max(1,it.unit)):n*it.unit;}
function shopScene(kind,S0,{img,font,small,goods:all,G,say,sound,onLeave}){let shelf=0,sel=0,t=0,ammo=false;
  const W=(all&&all.weapons)||[],RP=(all&&all.repair)||[];
  const list=()=>kind==='weapon'?W.filter(g=>g.shelf===shelf&&g.inStock):RP.filter(g=>g.shelf===shelf);
  const have=it=>((G.ammoOf||{})[it.slot]|0)+(it.slot>=25?G.ammo|0:0);
  const cost=it=>{if(kind==='repair'){if(it.kind==='repair')return Math.ceil(100-G.armour)*it.unit;if(it.kind==='nitro')return it.unit||it.price;return it.price;}
    if(ammo){const n=Math.max(0,it.max-have(it));return ammoCost(it,n);}return it.price;};
  return {name:'shop',
    tick(dt){t+=dt;},
    draw(S){S.setPal(img.pal);S.clear(0);S.pic(img,0,0);const L=list();
      for(let i=0;i<Math.min(6,L.length);i++){const it=L[i],y=52+i*9;const nm=kind==='weapon'&&ammo&&it.ammo?it.ammo.name:it.name;S.text(small,nm.slice(0,26),17,y,{first:32,gap:0,space:4});if(i===sel)S.rect(14,y+6,102,1,S.pal?250:15);}
      const it=L[sel];if(it){const words=kind==='weapon'&&ammo&&it.ammo?it.ammo.lines:(it.lines||[it.name]);for(let i=0;i<Math.min(5,words.length);i++)S.text(small,String(words[i]).slice(0,60),19,128+i*8,{first:32,gap:0,space:4});
        S.text(small,String(cost(it)),86,172,{first:32,gap:0,space:4});}
      S.text(small,String(Math.round(100-G.armour)),214,80,{first:32,gap:0,space:4});S.text(small,String(G.money),168,93,{first:32,gap:0,space:4});
      S.bright=Math.min(1,t/0.4);},
    /* F1-F6 pick Weapon King's shelves (CANNON, FIRE, MISSLE, MINES, BUMPER, STANDARD on WEAPKING.IMG), F7 AMMO
       shows the ammunition for the shelf's weapons; Repair Master has F1-F4 */
    key(e){const L=list();const n=kind==='weapon'?7:4;const m=e.code.match(/^F(\d)$/);
      if(m&&+m[1]<=n){if(kind==='weapon'&&+m[1]===7){ammo=!ammo;sel=0;return;}shelf=+m[1]-1;sel=0;ammo=false;return;}
      if(e.code==='ArrowLeft'||e.code==='ArrowUp')sel=Math.max(0,sel-1);else if(e.code==='ArrowRight'||e.code==='ArrowDown')sel=Math.min(L.length-1,sel+1);
      else if(e.code==='Enter'){const it=L[sel];if(!it)return;const c=cost(it);
        if(kind==='repair'&&it.kind==='repair'){const need=Math.ceil(100-G.armour),can=Math.min(need,Math.floor(G.money/Math.max(1,it.unit)));if(can>0){G.money-=can*it.unit;G.armour=Math.min(100,G.armour+can);sound('CLICKER');}return;}
        if(c<=0||G.money<c){sound('CLICKER');return;}G.money-=c;sound('BAYARM');
        if(kind==='repair'){if(it.kind==='armour'){G.armourKind=it.level+1;G.armourMax=it.amount;}if(it.kind==='nitro')G.nitro=Math.min(it.amount||3,(G.nitro||0)+1);if(it.kind==='battery'){G.batteryKind=it.level+1;G.battery=it.amount;}return;}
        if(ammo){if(it.slot>=25)G.ammo=it.max;else{G.ammoOf=G.ammoOf||{};G.ammoOf[it.slot]=it.max;}return;}
        G.owned=G.owned||[];if(!G.owned.includes(it.slot))G.owned.push(it.slot);if(it.slot>=25){G.gun=it.slot;G.ammoMax=it.max;}}
      else if(e.code==='Escape'){onLeave();}},
    get shelf(){return shelf;},get sel(){return sel;}};}
const api={TEXTKEYS,readBays,BAYS,find,goods,shopScene,SHELVES,PRICES,readGame,readStock,ammoCost};
if(typeof module!=='undefined')module.exports=api;else root.QSHOP=api;
})(typeof window!=='undefined'?window:globalThis);
