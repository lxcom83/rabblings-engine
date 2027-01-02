/* Rabblings engine: MechWarrior 2, putting a mission together. Our own code (see FORMATS.md, "World files").
   A mission is one BWD file that pulls in others: its ground and buildings, planet, pictures, stars of mechs, places
   and objectives. This walks them in order and gives plain data: no drawing here, so the tests can use it.
     MWWORLD.load(prj, 'AMY_SCN1') -> the mission
     MWWORLD.unit(prj, chassisId)  -> a mech's parts
   Sizes are the game's own: 100 to a metre, x right, y up, z ahead; angles in degrees. */
(function(root){
'use strict';
const F=root.MW2||(typeof require==='function'?require('./mw2.js'):null);
/* 3x4 matrices as [r00 r01 r02 tx, r10 ...] */
const ID=()=>[1,0,0,0, 0,1,0,0, 0,0,1,0];
function mul(a,b){const o=new Array(12);for(let r=0;r<3;r++){const A=a[r*4],B=a[r*4+1],C=a[r*4+2];for(let c=0;c<4;c++)o[r*4+c]=A*b[c]+B*b[4+c]+C*b[8+c]+(c===3?a[r*4+3]:0);}return o;}
const move=(x,y,z)=>[1,0,0,x, 0,1,0,y, 0,0,1,z],size=s=>[s[0],0,0,0, 0,s[1],0,0, 0,0,s[2],0];
/* turning is about z first, then x, then y, as the program does it */
function turn(r){const a=Math.PI/180,cx=Math.cos(r[0]*a),sx=Math.sin(r[0]*a),cy=Math.cos(r[1]*a),sy=Math.sin(r[1]*a),cz=Math.cos(r[2]*a),sz=Math.sin(r[2]*a);
  return [cy*cz+sy*sx*sz,sy*sx*cz-cy*sz,sy*cx,0, cx*sz,cx*cz,-sx,0, cy*sx*sz-sy*cz,sy*sz+cy*sx*cz,cy*cx,0];}
const local=o=>mul(mul(move(...o.pos),turn(o.rot)),size(o.scale));
const apply=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3],m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7],m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]];

function reader(prj){const cache=new Map();return (id,name)=>{const k=id>=0?id:name;if(!cache.has(k)){const b=prj.get('BWD',id>=0?id:name)||(name?prj.get('BWD',name):null);cache.set(k,b?F.parse(b):null);}return cache.get(k);};}
const blank=()=>({/* whose a thing is: 0 the player's side, 1 the other's, 2 nobody's (game: the clan named last before it, looked up among the stars) */owner(t){const s=this.stars.filter(s=>s.texture===t.clan).pop();return t.clan<0||!s?2:s.enemy?1:0;},shots:new Map(),nodes:[],navs:[],stars:[],mechs:[],orders:[],formations:{},targets:[],tasks:[],paths:new Map(),textures:new Map(),anims:{},text:{},music:null,palettes:null,light:null,planet:null,luma:null,view:null,horizon:null,ground:null,sky:null,guns:[],eye:null,sections:new Map(),turners:[],group:null,hud:null,geo:null,blasts:new Map(),missing:[],files:[],anim:null,engine:null});
function walk(prj,first,extra){const W=blank(),read=reader(prj);let mon=0,count=0,pend=null,blocks=[],rep=-1,frames=[],named=false,offset=0,depth=0,reps=0;const by=new Map(),key=id=>mon*65536+id,trail=[];
  function file(id,name){const own=id<0&&extra&&extra(name);const C=own?Array.isArray(own)?own:F.parse(own):read(id,name);if(!C){W.missing.push(name||String(id));return;}if(++depth>24)throw new Error('World files name each other in a circle ('+name+').');if(W.files.length>4000)throw new Error('This mission pulls in too many world files.');
    const short=String(name).toUpperCase();W.files.push(short);trail.push(short);const base=blocks.length,above=offset;offset=-1;/* whose things are is said for one file alone (game) */
    for(const c of C){const v=c.v;if(c.bad){W.missing.push(name+' '+c.tag);continue;}
      switch(c.tag){
      case'INCL':file(v.id,v.name);break;
      case'MON':mon=++count;break;case'MOFF':mon=0;break;
      case'BLKX':pend=v;break;
      case'BLK':{const up=blocks.length?blocks[blocks.length-1]:ID(),c0=[v.at[0]+v.size[0]/2,v.at[1]+v.size[1]/2,v.at[2]+v.size[2]/2];let m=up;
        /* the scale it names is not used (game: GBL's HOFF asks for 2 and JEEH for 0, and both stand at their own size) */
        if(pend){m=mul(up,mul(move(c0[0]+pend.pos[0],c0[1]+pend.pos[1],c0[2]+pend.pos[2]),mul(turn(pend.rot),move(-c0[0],-c0[1],-c0[2]))));pend=null;}
        blocks.push(m);break;}
      case'ENDB':if(blocks.length>base)blocks.pop();break;
      case'REPR':rep=rep<0?0:rep+1;reps=Math.max(reps,rep+1);break;case'ENDR':rep=-1;break;
      case'OBJ':{const up=v.parent>=0?by.get(key(v.parent)):null;if(v.parent>=0&&!up)W.missing.push(name+' parent '+v.parent);
        const n={id:v.id,key:key(v.id),poly:v.poly,name:v.name,kind:v.kind,draw:v.draw,flags:v.flags,still:v.parent===-2,parent:up||null,rep,local:local(v),pos:v.pos,rot:v.rot,scale:v.scale,block:up?null:(blocks.length?blocks[blocks.length-1]:ID()),texture:Math.max(0,offset),kids:[],tasks:[],index:W.nodes.length};
        if(rep>0&&by.has(n.key)){n.first=by.get(n.key).first||by.get(n.key);}
        if(up)up.kids.push(n);by.set(n.key,n);W.nodes.push(n);break;}
      case'GT':W.targets.push({...v,clan:offset,from:[...trail],nodes:v.ids.map(i=>i>=0?by.get(key(i))||null:null)});break;
      case'TSK':{const n=v.obj!=null?by.get(key(v.obj)):null;const t={...v,node:n};W.tasks.push(t);if(n)n.tasks.push(t);break;}
      case'ASND':W.engine=v.id>=0?v.id:v.name;break;
      case'PTBL':{const k=v.name.toLowerCase();if(!W.paths.has(k))W.paths.set(k,v);break;}
      case'NAVP':W.navs.push({...v,no:W.navs.length,from:[...trail]});break;case'NAVO':W.navs.push({object:by.get(key(F.i16(c.d,8)))||null,pos:[0,0,0],mask:0,flags:0,name:'',from:[...trail],no:W.navs.length});break;
      case'STAR':W.stars=v.stars;break;case'MTBL':W.orders[v.star]=v;break;case'GPS':W.mechs.push({...v,from:[...trail]});break;case'FTBL':W.formations[v.name.toLowerCase()]=v.at;break;
      case'PALG':W.palettes=v.ids;break;case'LITE':W.light=v;break;case'LITO':W.lamp=by.get(key(v.obj))||null;break;case'PLNT':W.planet=v;break;case'INIT':W.clock=v.clock;break;case'LTBL':W.luma=v;break;case'VIEW':W.view=v;break;case'MUSI':W.music=v;break;
      case'HRZM':W.horizon=v;break;case'GNDM':W.ground=v.colour;break;case'SKYM':W.sky=v.colour;break;case'AFFL':offset=v.texture;break;
      case'BMPJ':if(named){frames=[];named=false;}frames.push(v.id>=0?v.id:v.name);break;
      case'BMID':/* several numbers may share one run of pictures, each with a pace of its own (game) */if(frames.length)W.textures.set(v.tex,{frames:frames,ticks:0,mode:0});named=true;break;
      case'BSEC':{const t=W.textures.get(v.tex);if(t){t.ticks=v.ticks;t.mode=1;}break;}
      case'BMEN':{const t=W.textures.get(v.tex);if(t)t.mode=v.mode;break;}
      case'ANIM':W.anim=v.id>=0?v.id:v.name;break;
      case'POFO':W.guns.push({node:by.get(key(v.obj))||null,section:v.section});break;case'EYEO':W.eye=by.get(key(v.obj))||null;break;
      case'THNG':W.turners.push(by.get(key(v.obj))||null);break;case'OBJL':{const n=v.obj;if(!W.sections.has(v.section))W.sections.set(v.section,[]);W.sections.get(v.section).push(n);break;}
      case'GP':W.group=v;break;case'HUDF':W.hud=v.name;break;case'MGDF':W.geo=v.name;break;case'CLIM':W.hush=v.hush;break;case'SCRG':W.carpet=by.get(key(v.obj))||W.carpet||null;break;case'BTHG':{const n=by.get(key(v.obj));if(n&&!W.shots.has(v.kind))W.shots.set(v.kind,n);if(n)n.pattern=true;break;}case'XPLO':{const n=by.get(key(v.obj));if(n)W.blasts.set(v.obj,{...v,node:n});break;}
      case'HTXT':case'ORDR':W.text[name.toUpperCase()]=words(c.d.subarray(8));break;}}
    blocks.length=base;offset=above;depth--;trail.pop();}
  file(typeof first==='number'?first:-1,String(first));/* A mech is held in several copies, from fine to coarse; the last is what its own pilot sees from inside. Records that
     follow name parts by number, which stands for that part in every copy. */
  const fine=n=>n&&n.first||n;for(const g of W.guns)g.node=fine(g.node);W.pit=W.eye&&W.eye.rep>0&&W.nodes.some(n=>n.rep===W.eye.rep&&n.id===W.eye.id)?W.nodes.filter(n=>n.rep===W.eye.rep):null;W.pitEye=W.eye;W.eye=fine(W.eye);for(const t of W.tasks)if(t.node&&t.node.first){t.node=t.node.first;t.node.tasks.push(t);}W.turners=(W.turners||[]).map(fine);W.reps=reps;return W;}
/* briefing words: \c centres a line, \n and \r end one, \t indents */
function words(b){let s='';const neg=b.length&&b[0]>0x80;for(let i=0;i<b.length;i++){const c=neg?(256-b[i])&255:b[i];if(!c){if(s)break;continue;}s+=String.fromCharCode(c);}return s;}
/* a scale is a thing's own: what hangs on it is neither moved out nor made larger by it (game: seen on its screen) */
const own=n=>{const q=n.parent&&n.parent.scale;return q&&q.some(v=>v!==1&&v)?mul(size(q.map(v=>1/(v||1))),n.local):n.local;};
/* `plain`: as if the block round it were not stretched. That is where the feet find land (game) */
const world=n=>{const chain=[];for(let x=n;x;x=x.parent)chain.push(x);let m=chain[chain.length-1].block||ID();for(let i=chain.length-1;i>=0;i--)m=mul(m,own(chain[i]));return m;};
/* a briefing or debriefing on its own, by its name; '' when the archive has none */
function story(prj,name){const b=prj.get('BWD',name);if(!b)return '';for(const c of F.readChunks(b))if(c.tag==='HTXT'||c.tag==='ORDR')return words(c.d.subarray(8));return '';}
function load(prj,name,extra){const W=walk(prj,name,extra);
  /* where each star starts: the place its own orders name as the drop site (objective kind 0x10) */
  W.start=W.orders.map(o=>{if(!o)return null;const d=o.list.find(e=>e.kind===0x10&&e.target);return d&&W.navs.find(n=>n.from.includes(d.target))||null;});
  return W;}
const unit=(prj,chassis)=>walk(prj,chassis);
/* models kept only as patterns or shown later by a script. The top bit of the draw word's low byte marks a real thing that is
   there from the start (pump stations, hovercraft and other buildings carry 0xb0) */
const hidden=n=>(n.draw&0xf0)===0x30||(n.draw&0xf0)===0x70;
const api={story,hidden,load,unit,walk,world,mul,move,turn,size,local,own,apply,ID};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWWORLD=api;
})(typeof window!=='undefined'?window:globalThis);
