/* Rabblings engine: Quarantine's garages (bays) and their shops. Our own code.
   A garage is a map square holding one of the district's garage blocks (the DOS program finds them the same way
   when it writes BAY?.DAT; our counts match its files in every district). Drive in slowly and the Vendomatic
   links up: Weapon King (WEAPKING.IMG) sells guns, missiles, mines and ammunition; Repair Master (REPAIRMA.IMG)
   fixes the cab and sells batteries, armour and nitro. An exit garage (BAYL, "restricted access") leads on to
   the next district once its work is done. Which garage block is which shop, and the prices, are ours (marked so
   in the YAML ruleset); the goods' words come from the player's own SKIPIT.EXE. */
(function(root){
'use strict';
const SQ=8;
/* garage blocks per district (from the program) and which kind each is (ours, from the signs on its walls) */
const BAYS={0:{0x21:'repair',0x60:'exit'},1:{0x35:'weapon',0x77:'repair',0x36:'exit'},2:{0x72:'repair',0x62:'weapon',0x2c:'exit',0x6e:'weapon'},3:{0x21:'repair',0x70:'exit'},4:{0x21:'repair'}};
function find(M,cityNo,rand=Math.random){const kinds=BAYS[cityNo]||{},out=[];
  for(let ty=0;ty<M.h;ty++)for(let tx=0;tx<M.w;tx++){const v=M.t[ty*M.w+tx],k=kinds[v&127];if(!k)continue;
    let kind=k;if(cityNo===4)kind=(tx*7+ty*13)%4===0?'weapon':'repair';   /* the Wharf has one garage block: some sell guns (ours) */
    out.push({kind,tx,ty,rot:(v>>8)&3,x:(tx+0.5)*SQ,z:(ty+0.5)*SQ});}
  return out;}
/* the goods: name and words from the program's "#"-separated texts, sorted into Weapon King's seven shelves.
   price and amount are ours */
const PRICES={repair_per_percent:2,battery:60,armour:400,nitro:80};   /* ours; the ruleset can change them */
const SHELVES=['CANNON','FIRE','MISSILE','MINES','BUMPER','STANDARD','AMMO'];
function goods(texts){const items=[];
  /* the texts run on one after another; a few stray letters can stick to a text's start. Take off the fewest that
     leave a first word found elsewhere in the texts (or a few plain words). */
  const dict=new Set(['ADVANCED','MODIFIED','CIRCULAR','EXPLOSIVE','HOOD','ROOF','MATTER','SPIKE','HOVER','REMOTE','MULTI-TARGETED','BALLISTIC','TARGETED','HEADLIGHT','REGULAR','HEAVY','ARMOR','URANIUM','NAPALM...THE','THEY\'RE','FOR','REFILLS','PROTECT','INEXPENSIVE','ROLLER','GASOLINE','BUMPER','MAXI-OCTANE','10','20','60','1']);
  for(const {text} of texts)for(const w of text.split(/[#\s]+/).slice(1))if(/^[A-Z][A-Z-]{3,}$/.test(w))dict.add(w);
  const clean=s=>{s=s.replace(/^\s+/,'');for(let k=0;k<=3;k++){const w=s.slice(k).split(/\s/)[0];if(dict.has(w))return s.slice(k);}return s;};
  const shelf=t=>/MISSILE/.test(t)?2:/MINE|DISRUPTOR|SPIKE/.test(t)?3:/BUMPER/.test(t)?4:/HEADLIGHT/.test(t)?5:/FLAME|GEL|MORTAR|SAW/.test(t)?1:0;
  for(const {text} of texts){const parts=text.split('#').map(s=>s.trim()).filter(Boolean);if(parts.length<3)continue;const first=clean(parts[0]);
    if(/^(EMPTY|GUNS)$/.test(first)||/YOU CAME|HOVER GRID|DRY CELLS|ALKALINE|BATTERIES|ARMOR\.|PLASTISTEEL|ARGON|ARROW KEYS|TUNNEL/.test(text))continue;
    const isAmmo=/^(\d|REGULAR|HEAVY|ARMOR PIERCING|BALLISTIC MISSILES|REMOTE BOMBER MISSILES|MULTI TARGETED|TARGETED BALLISTIC MISSILES|REFILLS|PROTECT|INEXPENSIVE|ROLLER MINES|GASOLINE|BUMPER CHARGES|FOR USE|MAXI|NAPALM|THEY'RE|URANIUM)/.test(first)||/^MAX\. \d/.test(parts[parts.length-1]);
    const max=+((text.match(/MAX\.[^#]*?(\d+)/)||[])[1]||0);
    items.push({name:first,lines:[first,...parts.slice(1)],shelf:isAmmo?6:shelf(text),max,price:isAmmo?Math.max(5,Math.round(400/Math.max(1,max))):Math.round(150+items.length*35)});}
  return items;}
function shopScene(kind,S0,{img,font,small,goods:all,G,say,sound,onLeave}){let shelf=kind==='weapon'?6:0,sel=0,t=0,fix=0;
  const repair=[{name:'REPAIR',price:PRICES.repair_per_percent},{name:'BATTERY',price:PRICES.battery},{name:'ARMOUR',price:PRICES.armour},{name:'NITRO',price:PRICES.nitro}];
  const list=()=>kind==='weapon'?all.filter(g=>g.shelf===shelf):[repair[shelf]];
  return {name:'shop',
    tick(dt){t+=dt;},
    draw(S){S.setPal(img.pal);S.clear(0);S.pic(img,0,0);const L=list();
      for(let i=0;i<Math.min(6,L.length);i++){const y=52+i*9;S.text(small,L[i].name.slice(0,26),17,y,{first:32,gap:0,space:4});if(i===sel)S.rect(14,y+6,102,1,S.pal?250:15);}
      const it=L[sel];if(it){const words=it.lines||[it.name];for(let i=0;i<Math.min(5,words.length);i++)S.text(small,words[i].slice(0,60),19,128+i*8,{first:32,gap:0,space:4});
        const cost=kind==='repair'&&shelf===0?Math.ceil((100-G.armour)*it.price):it.price;S.text(small,String(cost),86,172,{first:32,gap:0,space:4});}
      S.text(small,String(Math.round(100-G.armour)),214,80,{first:32,gap:0,space:4});S.text(small,String(G.money),168,93,{first:32,gap:0,space:4});
      S.bright=Math.min(1,t/0.4);},
    key(e){const L=list();const n=kind==='weapon'?7:4;const m=e.code.match(/^F(\d)$/);
      if(m&&+m[1]<=n){shelf=+m[1]-1;sel=0;return;}
      if(e.code==='ArrowLeft'||e.code==='ArrowUp')sel=Math.max(0,sel-1);else if(e.code==='ArrowRight'||e.code==='ArrowDown')sel=Math.min(L.length-1,sel+1);
      else if(e.code==='Enter'){const it=L[sel];if(!it)return;
        if(kind==='repair'&&shelf===0){const need=Math.ceil(100-G.armour),can=Math.min(need,Math.floor(G.money/it.price));if(can>0){G.money-=can*it.price;G.armour=Math.min(100,G.armour+can);sound('CLICKER');}return;}
        if(G.money<it.price){sound('CLICKER');return;}G.money-=it.price;sound('BAYARM');
        if(it.shelf===6||/HEADLIGHT/.test(it.name))G.ammo=Math.min(350,G.ammo+(it.max||50));else{G.owned=G.owned||[];G.owned.push(it.name);}
        if(kind==='repair'){if(shelf===2)G.armourKind=Math.min(3,(G.armourKind||0)+1);if(shelf===3)G.nitro=(G.nitro||0)+1;if(shelf===1)G.battery=100;}}
      else if(e.code==='Escape'){onLeave();}},
    get shelf(){return shelf;},get sel(){return sel;}};}
const api={BAYS,find,goods,shopScene,SHELVES,PRICES};
if(typeof module!=='undefined')module.exports=api;else root.QSHOP=api;
})(typeof window!=='undefined'?window:globalThis);
