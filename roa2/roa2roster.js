/* Star Trail's side of the shared hero roster (ui/roster.js): its classes, heroes, sheet values, pictures and rules.
   Everything shown comes from the player's own files (STAR.DAT rules, CHARS1.DAT heroes, CHEADS.NVF portraits, the
   class figures); creation, swaps and level-ups use the same code as the rest of the Star Trail player.
   ROA2ROSTER.adapter({rules, ready, figures, heads, modPortraits, skillTests, level, onLevel, begin, back}) */
(function(root){
'use strict';
const GOOD=[['CR','courage','Courage'],['WD','wisdom','Wisdom'],['CH','charisma','Charisma'],['DX','dexterity','Dexterity'],['AG','agility','Agility'],['IN','intuition','Intuition'],['ST','strength','Strength']];
const BAD=[['SN','superstition','Superstition'],['AC','acrophobia','Acrophobia'],['CL','claustrophobia','Claustrophobia'],['AV','avarice','Avarice'],['NE','necrophobia','Necrophobia'],['CU','curiosity','Curiosity'],['VI','violent_temper','Violent temper']];
const ORDER=[...GOOD,...BAD].map(x=>x[1]);   // the order NEEDS.DAT counts attributes in
function adapter(o){const R=o.rules,ART=root.ROA2ART,CR=root.ROA2CREATE,LV=root.ROA2LEVELS;
  const now=(h,k)=>{const a=h.attributes[k];return a==null?0:typeof a==='object'?a.now:a;};
  const canvasOf=(pic,pal)=>{if(!pic||!pic.w||!pic.h||!ART)return null;const c=document.createElement('canvas');c.width=pic.w;c.height=pic.h;
    const g=c.getContext('2d'),img=g.createImageData(pic.w,pic.h);img.data.set(ART.rgba(pic,pal));g.putImageData(img,0,0);return c;};
  const fits=h=>((R.needs&&R.needs[h.class])||[]).every(r=>{const v=now(h,ORDER[r.attr]);return r.max?v<=r.value:v>=r.value;});
  const A={game:'startrail',gameName:'Star Trail',
    classes:R.classes.map(c=>({id:c.id,name:c.name})),gods:R.gods.slice(),
    ready:()=>o.ready.map(h=>JSON.parse(JSON.stringify(h))),
    get level(){return o.level();},set level(v){o.onLevel(v);},
    create(p){const def=((root.ROA2SUBCLASS&&root.ROA2SUBCLASS.presetsFor({class:p.classId}).find(x=>x.key==='classic'))||{}).def||{};
      const h=CR.makeHero(R,p.classId,def,{name:p.name||R.classes[p.classId-1].name,female:p.female,god:p.god,buildKey:'classic',picture:0});
      h.from='created';return h;},
    describe(h){const c=R.classes[(h.class||3)-1]||{};return {class:(h.female?c.female_name:c.name)||'class '+h.class,sex:h.female?'female':'male',level:h.level||1};},
    attributes:h=>[...GOOD.map(x=>({key:x[1],label:x[0]+' '+x[2],group:'good',value:now(h,x[1])})),...BAD.map(x=>({key:x[1],label:x[0]+' '+x[2],group:'bad',value:now(h,x[1])}))],
    derived(h){const m=h.money|0;return [['Life',h.life+'/'+h.lifeMax],['Astral',h.astralMax?h.astral+'/'+h.astralMax:'0'],['Endurance',CR.endurance(h)],
      ['Magic resistance',h.magic_resistance],['Height',(h.height|0)+' cm'],['Weight',(h.weight|0)+' oz'],['God',R.gods[(h.god||1)-1]||'-'],
      ['Money',Math.floor(m/100)+'D '+Math.floor(m%100/10)+'S '+(m%10)+'B']];},
    skills(h){const by={};R.skills.forEach((s,i)=>{if(h.skills&&h.skills[i]){(by[s.group]=by[s.group]||[]).push([s.name,h.skills[i]]);}});
      const out=Object.entries(by);
      if(h.spells&&h.spells.some(v=>v>0)){const sp=R.spells.map((s,i)=>[s.name,h.spells[i]|0]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);out.push(['Spells',sp]);}
      return out;},
    figure(h){const F=o.figures();if(!F)return null;return canvasOf(F.pictures[h.class],ART.figurePalette(F,h.class)||F.palette);},
    // the game's own portraits first, then any from the MOD folder's portraits/
    portrait(h){const H=o.heads(),mp=(o.modPortraits&&o.modPortraits())||[],g=H?H.pictures.length:0,n=g+mp.length;if(!n)return null;
      const i=(((h.picture|0)%n)+n)%n;if(i<g)return canvasOf(H.pictures[i],H.palette);const im=new Image();im.src=mp[i-g];im.className='ros-pimg';return im;},
    get portraitCount(){const H=o.heads(),mp=(o.modPortraits&&o.modPortraits())||[];return Math.max(1,(H?H.pictures.length:0)+mp.length);},
    canSwap(h,a,b){const t=JSON.parse(JSON.stringify(h));A.swap(t,a,b);return fits(t)?true:'The '+(A.describe(h).class)+' needs more in that quality: this swap would break the class\'s minimums.';},
    swap(h,a,b){const x=h.attributes[a],y=h.attributes[b];h.attributes[a]=y;h.attributes[b]=x;
      h.magic_resistance=CR.magicResistance(h);h.endurance=h.enduranceMax=CR.endurance(h);},
    canLevel:h=>!!(LV&&LV.canLevel(h)),
    levelUp(h,choice){const c=choice&&choice.attribute&&choice.negatives.length===2?{attribute:choice.attribute,negatives:choice.negatives}:LV.defaultChoice(h);
      const r=LV.levelUp(h,c,{rng:Math.random,tests:o.skillTests()||[]});return r?r.log.join(' '):null;},
    begin:o.begin,back:o.back};
  return A;}
root.ROA2ROSTER={adapter,GOOD,BAD};
if(typeof module!=='undefined'&&module.exports)module.exports=root.ROA2ROSTER;
})(typeof window!=='undefined'?window:globalThis);
