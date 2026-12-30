/* Rabblings battle HUD: the battle interface laid over a tactical battle's picture, for mouse, touch and
   controller alike, in the shared bronze skin (ui/skins/bronze). It knows nothing of any one game: the game
   gives it what to show (update) and is told what the player chose (the on* handlers).

   Parts: the active hero's card (top left), the next four to act (top centre), one bar along the bottom
   (the party, the actions, recentre / whole field / end turn), the quick spells and the full spell panel,
   a hover card, a short message line, and the controller wheel (only for a pad: Y opens it).

   const hud=RabBattleHUD.create(hostElement,{onAction(id),onHero(id),onFocus(id),onSpell(id),onPin(id),onClose()});
   hud.update(state)  see the state shape below; hud.show(bool); hud.hover(html|null,x,y); hud.say(text)
   state={round, hero:{name,portrait,life,lifeMax,astral,astralMax,steps,stepsMax},
          party:[{id,name,portrait,life,lifeMax,astral,astralMax,acted,active}],
          order:[{id,name,picture,side,now}],                      the next four
          actions:[{id,label,icon,enabled,on,hint}],               bar order; '|' splits groups
          wheel:[ids of 8 actions], centre:'id',
          spells:{open:null|'quick'|'all', hero, astral, top:[spell], groups:[[name,[spell]]], preview:spell}
          spell={id,name,cost,chance,kind,pinned,does}           kind: harm / heal / control
          side:[{id,label,text,hint}],     small buttons above the end of the bar (Speed, Controls)
          controls:{rows:[{icon,name,key,pad,enabled,buttons:[[id,text,on]]}|'heading']}|null,   every control there is, each with its key and a button to press
          banner:text|null }
   An action may name its key: it is shown in the corner of its button where there is a mouse. The right mouse button is the game's: it cancels, as Escape does.
   A portrait or picture is a canvas, an image or a URL. */
(function(root){
'use strict';
const U=(g,n)=>(root.RabSkin?root.RabSkin.url(g,n):'../ui/skins/bronze/'+g+'/'+n+'.webp');
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let cssDone=false;
function css(){if(cssDone)return;cssDone=true;const s=document.createElement('style');s.textContent=`
.rbh{position:absolute;inset:0;pointer-events:none;container-type:inline-size;font:600 1.15cqw/1.2 system-ui,sans-serif;color:#f0d696;user-select:none;-webkit-user-select:none}
.rbh *{box-sizing:border-box}.rbh button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;pointer-events:auto;touch-action:manipulation}
.rbh button:focus-visible{outline:.25cqw solid #ffd34a;outline-offset:.1cqw;border-radius:.6cqw}
.rbh .tile{position:relative;width:3.7cqw;aspect-ratio:1;background:url(${U('buttons','tile')}) center/100% 100% no-repeat;display:grid;place-items:center}
.rbh .tile.on,.rbh .tile:hover,.rbh .tile.pad{background-image:url(${U('buttons','tile-hi')})}.rbh .tile:active{background-image:url(${U('buttons','tile-down')})}
.rbh .tile.off{background-image:url(${U('buttons','tile-off')});cursor:default}.rbh .tile.off img{filter:grayscale(1) brightness(.6)}
.rbh .tile img{width:62%;height:62%;object-fit:contain;pointer-events:none}
.rbh .lab{font-size:.95cqw;text-align:center;margin-top:.15cqw;text-shadow:0 1px 2px #000;white-space:nowrap}
.rbh .act{display:flex;flex-direction:column;align-items:center}
/* hero card */
.rbh .card{position:absolute;left:.6cqw;top:.6cqw;display:flex;align-items:flex-start}
.rbh .card .pf{position:relative;width:7cqw;aspect-ratio:331/384;background:url(${U('card','portrait-frame')}) center/100% 100%;z-index:1}
.rbh .card .pf canvas,.rbh .card .pf img{position:absolute;left:13%;top:21%;width:68%;height:61%;image-rendering:pixelated;object-fit:cover}
.rbh .card .plate{margin:1.16cqw 0 0 -.4cqw;width:21cqw;height:6.77cqw;border:1.2cqw solid transparent;border-image:url(${U('card','name-plate')}) 70 fill/1.2cqw stretch;padding:0 .3cqw;display:grid;grid-template-columns:auto 1fr;gap:.15cqw .6cqw;align-content:center}
.rbh .card .nm{grid-column:1/3;font-size:1.35cqw}
.rbh .bar{display:flex;align-items:center;gap:.5cqw;font-size:1cqw}.rbh .bar .t{position:relative;width:8cqw;aspect-ratio:512/138;background:center/100% 100%}
.rbh .bar .f{position:absolute;left:24.5%;top:27%;height:46%;max-width:67%;border-radius:1cqw;background:center/100% 100%}
.rbh .pips{display:grid;grid-template-columns:repeat(4,1.1cqw);gap:.25cqw;align-content:center;grid-row:2/4;grid-column:2}
.rbh .pips i{width:1.1cqw;aspect-ratio:1;background:url(${U('card','pip-full')}) center/100% 100%}.rbh .pips i.u{background-image:url(${U('card','pip-empty')})}
.rbh .pips b{grid-column:1/5;font-size:.85cqw;text-align:center;font-weight:500}
/* fight order */
.rbh .order{position:absolute;top:.6cqw;left:50%;transform:translateX(-50%);height:5.2cqw;padding:0 2cqw;border:0 solid transparent;border-width:0 2cqw;border-image:url(${U('turn','rail')}) 0 60 fill/0 2cqw stretch;display:flex;align-items:center;gap:.4cqw}
.rbh .order .rd{font-size:1.35cqw;margin-right:.6cqw;white-space:nowrap}
.rbh .order .sl{position:relative;width:3.8cqw;aspect-ratio:1;background:url(${U('turn','slot')}) center/100% 100%;display:grid;place-items:center}
.rbh .order .sl.now{background-image:url(${U('turn','slot-gold')})}.rbh .order .sl.m{background-image:url(${U('turn','slot-red')})}
.rbh .order .sl canvas,.rbh .order .sl img{width:70%;height:70%;object-fit:cover;object-position:top;image-rendering:pixelated;pointer-events:none}
.rbh .order .sl em{position:absolute;bottom:-.2cqw;font-style:normal;font-size:.8cqw;text-shadow:0 1px 2px #000,0 0 3px #000}
/* bottom bar */
.rbh .bot{position:absolute;left:0;right:0;bottom:0;height:7.4cqw;border:0 solid transparent;border-width:0 2.6cqw;border-image:url(${U('wide','panel-long')}) 0 90 fill/0 5cqw stretch;display:flex;align-items:center;gap:.5cqw;padding:0 0 .2cqw}
.rbh .bot .grp{display:flex;align-items:flex-start;gap:.3cqw}
.rbh .bot .sep{width:.2cqw;align-self:stretch;margin:1.2cqw .15cqw;background:linear-gradient(#0000,#b08a52,#0000)}
.rbh .bot .party .tile{width:4cqw}.rbh .bot .party canvas,.rbh .bot .party img{width:68%;height:68%;image-rendering:pixelated;object-fit:cover}
.rbh .bot .party .tile.done canvas,.rbh .bot .party .tile.done img{filter:brightness(.45)}
.rbh .mini{position:absolute;left:18%;right:18%;height:.45cqw;border-radius:.3cqw;background:#2a120c}.rbh .mini i{display:block;height:100%;border-radius:.3cqw;background:#c0392b}
.rbh .mini.l{bottom:7%}.rbh .mini.a{bottom:1%}.rbh .mini.a i{background:#3a6fc8}
.rbh .bot .cam{margin-left:auto;display:flex;align-items:center;gap:.35cqw}
.rbh .round{width:3.2cqw;aspect-ratio:1;background:center/100% 100%}.rbh .round.big{width:4.6cqw}
.rbh .padg{width:1.7cqw;aspect-ratio:1;background:center/contain no-repeat;display:inline-block;vertical-align:middle;pointer-events:none}
.rbh .padg.wide{width:2.4cqw}
.rbh.nopad .padg{display:none}
.rbh .tile kbd{position:absolute;left:9%;top:4%;font:700 .85cqw/1 system-ui,sans-serif;color:#f0d696;text-shadow:0 1px 2px #000,0 0 2px #000;opacity:.85}.rbh:not(.nopad) .tile kbd{display:none}@media (hover:none){.rbh .tile kbd{display:none}}
.rbh .side{position:absolute;right:.8cqw;bottom:8cqw;display:flex;gap:.6cqw}.rbh .side .tile b{font-size:1.25cqw}
.rbh .panel.wide{width:86cqw}.rbh .cols{display:grid;grid-template-columns:38cqw 1fr;gap:0 2cqw}.rbh .ctl{display:grid;grid-template-columns:2.2cqw 9.4cqw 4.2cqw 1fr;gap:.4cqw .7cqw;align-items:center;font-size:1.05cqw}.rbh .ctl img{width:2.2cqw;height:2.2cqw;object-fit:contain}.ctl img[src*=menu-badge]{min-width:28px;min-height:28px}.rbh .ctl .dimmed{opacity:.55}
.rbh .ctl kbd{font:700 .95cqw/1.5 system-ui,sans-serif;text-align:center;border:.12cqw solid #8a6a3a;border-radius:.4cqw;background:#14100a;padding:0 .5cqw}.rbh .ctl .bs{display:flex;flex-wrap:wrap;gap:.4cqw}.rbh .ctl h4{grid-column:1/5;margin:.5cqw 0 0}
.rbh .ctl .bs button{min-height:2.2cqw;padding:.15cqw .7cqw;white-space:nowrap;background:#33261a;border:.12cqw solid #8a6a3a;border-radius:.5cqw}.rbh .ctl .bs button.on{background:#c9a04a;color:#1c140a}.rbh .ctl .bs button:disabled{opacity:.4;cursor:default}
/* quick spells and the spell panel */
.rbh .quick{position:absolute;bottom:8cqw;display:flex;gap:.5cqw;padding:.6cqw 2.2cqw;border:0 solid transparent;border-width:0 2.2cqw;border-image:url(${U('wide','panel-long')}) 0 90 fill/0 2.2cqw stretch}
.rbh .pill{position:relative;width:14cqw;height:4.2cqw;border:0 solid transparent;border-width:0 2cqw;border-image:url(${U('buttons','pill')}) 0 70 fill/0 2cqw stretch;display:flex;align-items:center;gap:.5cqw;text-align:left}
.rbh .pill:hover,.rbh .pill.pad,.rbh .pill.sel{border-image-source:url(${U('buttons','pill-hi')})}.rbh .pill.off{border-image-source:url(${U('buttons','pill-off')});color:#a69a82}
.rbh .pill img{width:2cqw;height:2cqw;object-fit:contain;margin-left:-1cqw}.rbh .pill.off img{filter:grayscale(1) brightness(.6)}
.rbh .pill .tx{display:flex;flex-direction:column;min-width:0;margin-right:-1.2cqw}.rbh .pill .tx b{font-size:1.1cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rbh .pill .tx small{font-size:.85cqw;font-weight:500;white-space:nowrap;color:#e1cda5}.rbh .pill .tx small.low{color:#ff9a3a;font-weight:700}
.rbh .pill .gem{position:absolute;left:-.6cqw;bottom:.55cqw;width:.8cqw;height:.8cqw;border-radius:50%;border:.12cqw solid #1e140a}
.rbh .pill .pin{position:absolute;right:-1.9cqw;top:-.7cqw;width:2cqw;height:2cqw;padding:.35cqw;background:url(${U('card','pip-empty')}) center/1.3cqw 1.3cqw no-repeat;opacity:.75;cursor:pointer}.rbh .pill .pin.in,.rbh .pill .pin:hover{background-image:url(${U('card','pip-full')});opacity:1}
.rbh .g-harm{background:#d65c3c}.rbh .g-heal{background:#50be82}.rbh .g-control{background:#aa78e6}
.rbh .dim{position:absolute;inset:0 0 8cqw 0;background:#0007;pointer-events:auto}
.rbh .panel{position:absolute;left:50%;bottom:8.4cqw;transform:translateX(-50%);width:52cqw;max-height:calc(100% - 16cqw);overflow:auto;pointer-events:auto;border:2cqw solid transparent;border-image:url(${U('card','name-plate')}) 70 fill/2cqw stretch;padding:.2cqw .8cqw .6cqw}
.rbh .panel header{display:flex;align-items:center;gap:1cqw;font-size:1.5cqw}.rbh .panel header .as{margin-left:auto;font-size:1.1cqw;color:#aac8ff}
.rbh .panel .x{width:2.6cqw;aspect-ratio:1;background:url(${U('buttons','cancel')}) center/100% 100%}
.rbh .panel h4{margin:.9cqw 0 .45cqw;font-size:1.05cqw;display:flex;align-items:center;gap:.6cqw;color:#dcbe82}
.rbh .panel h4::after{content:'';flex:1;height:.2cqw;background:linear-gradient(90deg,#b08a52,#0000)}
.rbh .panel h4 i{width:.8cqw;height:.8cqw;transform:rotate(45deg);border:.12cqw solid #1e140a}
.rbh .panel .srow{display:grid;grid-template-columns:repeat(3,14cqw);gap:.6cqw 1.2cqw;padding-left:1.2cqw}
.rbh .panel .pv{margin-top:1cqw;padding:.7cqw 1cqw;border-top:.15cqw solid #8a6a3a;font-weight:500;font-size:1.05cqw}.rbh .panel .pv b{font-weight:700;margin-right:.8cqw}
.rbh .panel .tip{font-size:.85cqw;color:#bca983;font-weight:500;text-align:center;margin-top:.4cqw}
/* hover card, message, banner */
.rbh .hov{position:absolute;padding:.5cqw .9cqw;border:1cqw solid transparent;border-image:url(${U('card','name-plate')}) 70 fill/1cqw stretch;font-size:1.05cqw;white-space:nowrap;transform:translate(-50%,-115%);pointer-events:none}
.rbh .hov small{display:block;font-weight:500;color:#e1cda5}
.rbh .say{position:absolute;bottom:8.4cqw;left:50%;transform:translateX(-50%);font-size:1.15cqw;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap;transition:opacity .4s}
.rbh .banner{position:absolute;top:9cqw;left:50%;transform:translateX(-50%);padding:.4cqw 1.6cqw;border:0 solid transparent;border-width:0 2cqw;border-image:url(${U('buttons','pill')}) 0 70 fill/0 2cqw stretch;font-size:1.2cqw;white-space:nowrap;display:flex;gap:1cqw;align-items:center}
.rbh .banner button{padding:.2cqw .8cqw;border:0 solid transparent;border-width:0 1.2cqw;border-image:url(${U('buttons','pill-hi')}) 0 70 fill/0 1.2cqw stretch}
/* the controller wheel, under the hero card */
.rbh .wheel{position:absolute;left:3cqw;top:9.6cqw;width:15cqw;aspect-ratio:1600/1589;background:url(${U('panels','radial-menu-blank')}) center/100% 100%}
.rbh .wheel .w{position:absolute;width:3.3cqw;aspect-ratio:1;transform:translate(-50%,-50%);display:grid;place-items:center;border-radius:50%}
.rbh .wheel .w img{width:70%;height:70%;object-fit:contain}.rbh .wheel .w.pad{background:url(${U('buttons','tile-hi')}) center/100% 100%}.rbh .wheel .w.off img{filter:grayscale(1) brightness(.5)}
.rbh .wheel .nm{position:absolute;left:50%;bottom:-3cqw;transform:translateX(-50%);padding:.3cqw 1.4cqw;border:0 solid transparent;border-width:0 1.5cqw;border-image:url(${U('buttons','pill')}) 0 70 fill/0 1.5cqw stretch;white-space:nowrap;font-size:1.1cqw}
/* narrow screens (phones): bigger touch targets, the rarer actions fold behind More */
@container (max-width:760px){
 .rbh>*{font-size:2cqw}.rbh .bot{height:10cqw;border-width:0 2cqw;gap:.6cqw}.rbh .tile,.rbh .bot .party .tile{width:5.4cqw}.rbh .lab{display:none}.rbh .bot .grp{gap:.4cqw;align-items:center}.rbh .bot .party .padg{display:none}
 .rbh .bot .cam [data-action=recentre],.rbh .bot .cam [data-action=whole]{display:none}
 .rbh .bot .rare{display:none}.rbh .bot .more{display:flex!important}.rbh .order{height:7.6cqw}.rbh .order .sl{width:5.6cqw}.rbh .order .rd{font-size:2.2cqw}
 .rbh .card .pf{width:10cqw}.rbh .card .plate{width:26cqw;height:9.67cqw;margin-top:1.66cqw;border-width:1.6cqw}.rbh .card .nm{font-size:2.1cqw}.rbh .bar{font-size:1.7cqw}.rbh .bar .t{width:11cqw}
 .rbh .pips{grid-template-columns:repeat(4,1.6cqw)}.rbh .pips i{width:1.6cqw}.rbh .pips b{font-size:1.4cqw}.rbh .round{width:6cqw}.rbh .round.big{width:7.2cqw}
 .rbh .log{width:60cqw;bottom:10.6cqw;font-size:1.8cqw}.rbh .log .dc{font-size:1.5cqw}.rbh .log .tg{font-size:1.6cqw}
 .rbh .quick,.rbh .say{bottom:11cqw}.rbh .dim{bottom:11cqw}.rbh .panel{width:94cqw;bottom:11.4cqw;max-height:calc(100% - 26cqw)}.rbh .panel .srow{grid-template-columns:repeat(2,40cqw)}
 .rbh .pill{width:40cqw;height:9cqw}.rbh .pill .tx b{font-size:2.2cqw}.rbh .pill .tx small{font-size:1.7cqw}.rbh .pill img{width:4cqw;height:4cqw}.rbh .quick{flex-wrap:wrap;justify-content:center;left:2cqw;right:2cqw}
 .rbh .side{bottom:10.6cqw}.rbh .side .tile b,.rbh .side .lab{display:block;font-size:2cqw}.rbh .cols{display:block}.rbh .panel.wide{width:77cqw;top:1cqw;max-height:none}.rbh .panel.wide header .x{order:-1;margin:0!important;width:max(6cqw,40px)}.rbh .panel.wide header{position:sticky;top:0;background:#23262b;z-index:1}.rbh .ctl .bs{flex-wrap:wrap}.rbh .ctl{grid-template-columns:5cqw 24cqw 1fr;font-size:2.2cqw;gap:1cqw}.rbh .ctl kbd{display:none}.rbh .ctl h4{grid-column:1/4}.rbh .ctl img{width:4.6cqw;height:4.6cqw}.rbh .ctl .bs button{min-height:6cqw;padding:.6cqw 2cqw}
 .rbh .panel header{font-size:2.6cqw}.rbh .panel h4,.rbh .panel .pv{font-size:2cqw}.rbh .panel .x{width:5cqw}.rbh .hov,.rbh .banner,.rbh .say{font-size:2.1cqw}}
.rbh .bot .more{display:none}
.rbh .log{position:absolute;left:.6cqw;bottom:7.8cqw;width:34cqw;pointer-events:auto;font-size:1cqw;font-weight:500;background:#0f0b07c8;border:.12cqw solid #8a6a3a;border-radius:.6cqw;padding:.35cqw .7cqw .45cqw}
.rbh .log .ln{display:flex;gap:.5cqw;align-items:baseline;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.35}
.rbh .log .ln i{flex:none;width:.75cqw;height:.75cqw;transform:rotate(45deg);border:.1cqw solid #1a0f06;margin-top:.1cqw}
.rbh .log .dc{display:block;margin:-.1cqw 0 .25cqw 1.25cqw;font-size:.85cqw;color:#bca983;white-space:normal}
.rbh .log .tg{position:absolute;right:.4cqw;top:.25cqw;font-size:.9cqw;color:#f0d696;padding:0 .4cqw}
.rbh .log.open{max-height:calc(100% - 26cqw);overflow:auto}
.rbh .turnhint{display:none}
@media (orientation:portrait) and (max-width:700px){.rbh .turnhint{display:block;position:absolute;left:50%;top:-9vw;transform:translateX(-50%);font-size:3.6vw;white-space:nowrap;color:#f0d696}}`;document.head.appendChild(s);}
const pic=p=>{if(!p)return el('span');if(typeof p==='string'){const i=new Image();i.src=p;i.alt='';return i;}
  if(p.tagName==='CANVAS'){const c=document.createElement('canvas');c.width=p.width;c.height=p.height;c.getContext('2d').drawImage(p,0,0);return c;}
  return p.cloneNode(true);};
const icon=(g,n)=>{const i=new Image();i.src=U(g,n);i.alt='';i.draggable=false;return i;};
function create(host,on={}){css();
  const R=el('div','rbh nopad');host.appendChild(R);
  let S=null,shown=false,padOn=false,wheelOpen=false,wheelAt=0,focusList=[],focusAt=-1,sayT=0,ctlAt=0;
  const sayBox=el('div','say');sayBox.style.opacity=0;
  const hov=el('div','hov');hov.hidden=true;
  function fire(name,...a){if(on[name])on[name](...a);}
  function bar(trough,fill,v,max,txt){const b=el('div','bar'),t=el('div','t');t.style.backgroundImage=`url(${U('card',trough)})`;
    const f=el('i','f');f.style.backgroundImage=`url(${U('card',fill)})`;f.style.width=(67*Math.max(0,Math.min(1,max?v/max:0)))+'%';t.appendChild(f);b.append(t,el('span','',esc(txt)));return b;}
  function spellPill(s,sel){const b=el('button','pill'+(s.chance<=0?' off':'')+(sel?' sel':''));b.dataset.spell=s.id;
    b.title=s.name+(s.does?': '+s.does:'')+(s.chance<=0?' (too hard for now)':'');
    const low=s.chance>0&&s.chance<15;
    b.append(icon('actions','cast'),el('span','gem g-'+(s.kind||'control')),
      el('span','tx',`<b>${esc(s.name)}</b><small class="${low?'low':''}">${esc(s.cost)} · ${s.chance}%${low?' low':''}${s.chance<=0?' · too hard':''}</small>`));
    if(s.pins!==false){const pn=el('span','pin'+(s.pinned?' in':''));pn.title=s.pinned?'Unpin':'Pin to the quick three';pn.onclick=e=>{e.stopPropagation();fire('onPin',s.id);};b.appendChild(pn);}
    b.onclick=()=>{if(s.chance>0)fire('onSpell',s.id);};
    // pinned by its stud, or a long press
    let hold=0,pinned=false;const doPin=()=>{if(pinned||s.pins===false)return;pinned=true;clearTimeout(hold);fire('onPin',s.id);};
    b.addEventListener('pointerdown',e=>{pinned=false;clearTimeout(hold);if(e.button)return;hold=setTimeout(doPin,600);});
    for(const ev of ['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,()=>clearTimeout(hold));
    b.addEventListener('click',e=>{if(pinned){e.stopImmediatePropagation();e.preventDefault();}},true);
    b.onmouseenter=()=>{const pv=R.querySelector('.panel .pv');if(pv)pv.innerHTML=`<b>${esc(s.name)}</b>${esc(s.does||'')}`;};
    return b;}
  function render(){R.replaceChildren();if(!S||!shown)return;R.classList.toggle('nopad',!padOn);
    focusList=[];
    // hero card
    if(S.hero){const h=S.hero,c=el('div','card'),pf=el('div','pf');pf.appendChild(pic(h.portrait));
      const pl=el('div','plate');pl.appendChild(el('div','nm',esc(h.name)));
      pl.appendChild(bar('trough-life','fill-red',h.life,h.lifeMax,h.life+'/'+h.lifeMax));
      const pips=el('div','pips');for(let k=0;k<(h.stepsMax||0);k++)pips.appendChild(el('i',k<h.steps?'':'u'));pips.appendChild(el('b','','steps'));
      pl.appendChild(pips);
      if(h.astralMax)pl.appendChild(bar('trough-astral','fill-blue',h.astral,h.astralMax,h.astral+'/'+h.astralMax));
      c.append(pf,pl);R.appendChild(c);}
    // the next four to act
    if(S.order&&S.order.length){const o=el('div','order');o.appendChild(el('span','rd','Round '+esc(S.round)));
      for(const u of S.order.slice(0,4)){const b=el('button','sl'+(u.now?' now':'')+(u.side==='monsters'?' m':''));b.title=u.name;b.appendChild(pic(u.picture));
        if(u.now)b.appendChild(el('em','','Now'));b.onclick=()=>fire('onFocus',u.id);o.appendChild(b);}
      R.appendChild(o);}
    // bottom bar: party | actions | camera and end turn
    const bot=el('div','bot'),party=el('div','grp party');
    party.appendChild(el('span','padg wide','')).style.backgroundImage=`url(${U('pad','lb')})`;
    for(const q of S.party||[]){const b=el('button','tile'+(q.active?' on':'')+(q.acted?' done':''));b.title=q.name+(q.acted?' (has acted)':'');b.dataset.hero=q.id;
      b.appendChild(pic(q.portrait));const l=el('span','mini l'),li=el('i');li.style.width=(100*Math.max(0,q.life)/q.lifeMax)+'%';l.appendChild(li);b.appendChild(l);
      if(q.astralMax){const a=el('span','mini a'),ai=el('i');ai.style.width=(100*q.astral/q.astralMax)+'%';a.appendChild(ai);b.appendChild(a);}
      b.onclick=()=>fire('onHero',q.id);party.appendChild(b);}
    party.appendChild(el('span','padg wide','')).style.backgroundImage=`url(${U('pad','rb')})`;
    bot.append(party,el('span','sep'));
    let grp=el('div','grp');const rare=new Set(S.rare||[]);
    for(const a of S.actions||[]){if(a==='|'){bot.appendChild(grp);bot.appendChild(el('span','sep'));grp=el('div','grp');continue;}
      const w=el('div','act'+(rare.has(a.id)?' rare':'')),b=el('button','tile'+(a.on?' on':'')+(a.enabled===false?' off':''));b.dataset.action=a.id;b.title=a.hint||a.label;
      b.appendChild(icon('actions',a.icon||a.id));if(a.key){b.appendChild(el('kbd','',esc(a.key)));b.title+=' ('+a.key+')';}b.onclick=()=>{if(a.enabled!==false)fire('onAction',a.id);};
      w.append(b,el('div','lab',esc(a.label)));grp.appendChild(w);focusList.push(b);}
    if(rare.size){const w=el('div','act more'),b=el('button','tile');b.title='Every control';b.appendChild(icon('actions','more'));b.onclick=()=>fire('onAction','more');w.append(b,el('div','lab','More'));grp.appendChild(w);}
    bot.appendChild(grp);
    const cam=el('div','cam');
    for(const [id,ic,t,big] of [['recentre','recentre','Centre on the active hero'],['whole','whole-field','Show the whole battlefield (hold Tab)'],['end','end-turn','End turn',1]]){
      const b=el('button','round'+(big?' big':''));b.style.backgroundImage=`url(${U('buttons',ic)})`;b.title=t;b.dataset.action=id;b.onclick=()=>fire('onAction',id);cam.appendChild(b);}
    cam.appendChild(el('span','padg','')).style.backgroundImage=`url(${U('pad','rt')})`;
    bot.appendChild(cam);R.appendChild(bot);
    if(S.side&&S.side.length){const sd=el('div','side');for(const a of S.side){const w=el('div','act'),b=el('button','tile');b.dataset.action=a.id;b.title=a.hint||a.label;b.append(a.icon?icon('actions',a.icon):el('b','',esc(a.text)));b.onclick=()=>fire('onAction',a.id);w.append(b,el('div','lab',esc(a.label)));sd.appendChild(w);}R.appendChild(sd);}
    if(S.controls){const dim=el('div','dim');dim.onclick=()=>fire('onAction','help');R.appendChild(dim);const p=el('div','panel controls'),hd=el('header'),x=el('button','x');hd.append(el('span','','Controls'));x.title='Close';x.style.marginLeft='auto';x.onclick=()=>fire('onAction','help');hd.appendChild(x);p.appendChild(hd);
      const cols=el('div','cols');let t=null;p.classList.add('wide');for(const r of S.controls.rows){if(typeof r==='string'){t=el('div','ctl');t.appendChild(el('h4','',esc(r)));(cols.children.length<2?cols.appendChild(el('div')):cols.lastChild).appendChild(t);continue;}const c=r.enabled===false?'dimmed':'',i=r.icon?(r.icon.includes('/')?icon(...r.icon.split('/')):icon('actions',r.icon)):el('span');   /* 'group/name' for a picture from another part of the skin (the Rabblings row: buttons/menu-badge-letter) */i.classList.add(c||'x0');const n=el('span',c,esc(r.name));if(r.what)n.title=r.what;
        const bs=el('span','bs');for(const [id,text,on] of r.buttons||[]){const b=el('button',on?'on':'',esc(text));b.dataset.action=id;b.disabled=r.enabled===false;b.onclick=()=>fire('onAction',id);bs.appendChild(b);}
        t.append(i,n,r.key?el('kbd','',esc(r.key)):el('kbd','','-'),bs);}p.appendChild(cols);R.appendChild(p);p.scrollTop=ctlAt;p.onscroll=()=>{ctlAt=p.scrollTop;};}
    // spells
    const sp=S.spells;
    if(sp&&sp.open==='quick'){const q=el('div','quick');for(const s of sp.top)q.appendChild(spellPill(s));
      const all=el('button','pill');all.dataset.spell='all';all.append(icon('actions','more'),el('span','tx','<b>All spells</b>'));all.onclick=()=>fire('onSpell','all');q.appendChild(all);
      R.appendChild(q);
      const anchor=R.querySelector('[data-action="spell"]');if(anchor){requestAnimationFrame(()=>{const a=anchor.getBoundingClientRect(),r=R.getBoundingClientRect(),w=q.offsetWidth;
        q.style.left=Math.max(4,Math.min(r.width-w-4,a.left-r.left+a.width/2-w/2))+'px';});}}
    if(sp&&sp.open==='all'){const dim=el('div','dim');dim.onclick=()=>fire('onClose');R.appendChild(dim);
      const p=el('div','panel'),hd=el('header');hd.append(el('span','',esc(sp.hero)+"'s spells"),el('span','as','Astral '+esc(sp.astral)));
      const x=el('button','x');x.title='Close';x.onclick=()=>fire('onClose');hd.appendChild(x);p.appendChild(hd);
      const col={Pinned:'#ffd34a',Harm:'#d65c3c',Heal:'#50be82',Control:'#aa78e6'};
      for(const [g,list] of [['Pinned',sp.top],...sp.groups]){if(!list.length)continue;const h=el('h4');const gi=el('i');gi.style.background=col[g]||'#b08a52';h.append(gi,document.createTextNode(g==='Pinned'?'Quick cast':g));p.appendChild(h);
        const row=el('div','srow');for(const s of list)row.appendChild(spellPill(s,sp.preview&&sp.preview.id===s.id&&g==='Pinned'));p.appendChild(row);}
      const pv=el('div','pv');const f=sp.preview||sp.top[0];if(f)pv.innerHTML=`<b>${esc(f.name)}</b>${esc(f.does||'')}`;p.appendChild(pv);
      p.appendChild(el('div','tip',(sp.top.some(s=>s.pins===false)?'':'The stud on a spell, or press and hold, pins it to the quick three. ')+'Greyed: too hard for now.'));
      R.appendChild(p);}
    if(S.banner){const bn=el('div','banner');bn.appendChild(el('span','',esc(typeof S.banner==='string'?S.banner:(S.banner.text||''))));
      for(const [id,t] of (S.banner.buttons||[])){const b=el('button','',esc(t));b.onclick=()=>fire('onAction',id);bn.appendChild(b);}R.appendChild(bn);}
    if(S.log&&S.log.length&&!(S.spells&&S.spells.open)){   // the log steps aside while the spells are open
      const L=el('div','log'+(S.logOpen?' open':''));const list=S.logOpen?S.log.slice(-14):S.log.slice(-3);
      for(const l of list){const r=el('div','ln');const g=el('i');g.style.background=l.col;r.append(g,el('span','',esc(l.text)));L.appendChild(r);
        if(S.logOpen&&l.dice)L.appendChild(el('span','dc',esc(l.dice)));}
      const t=el('button','tg',S.logOpen?'Less ▾':'More ▴');t.title=S.logOpen?'Show only the last blows':'Show more, with the dice behind each blow';t.onclick=()=>fire('onAction','log');L.appendChild(t);
      if(S.logOpen)requestAnimationFrame(()=>{L.scrollTop=L.scrollHeight;});R.appendChild(L);}
    if(wheelOpen)drawWheel();
    R.appendChild(el('div','turnhint','Turn your phone sideways for a bigger battlefield'));
    R.append(sayBox,hov);}
  function drawWheel(){const ids=S.wheel||[],w=el('div','wheel');
    ids.forEach((id,k)=>{const a=(S.actions||[]).find(x=>x&&x.id===id)||{id,label:id};const ang=(-90+k*45)*Math.PI/180,r=35.5;
      const b=el('button','w'+(k===wheelAt?' pad':'')+(a.enabled===false?' off':''));b.style.left=(50+r*Math.cos(ang))+'%';b.style.top=(50+r*Math.sin(ang))+'%';
      b.appendChild(icon('actions',a.icon||id));b.onclick=()=>{if(a.enabled!==false){wheelOpen=false;fire('onAction',id);}};w.appendChild(b);});
    const c=el('button','w'+(wheelAt===-1?' pad':''));c.style.left='50%';c.style.top='50%';c.title='End turn';c.appendChild(icon('actions','end-turn'));c.onclick=()=>{wheelOpen=false;fire('onAction','end');};w.appendChild(c);
    const cur=wheelAt===-1?{label:'End turn'}:((S.actions||[]).find(x=>x&&x.id===ids[wheelAt])||{label:''});
    w.appendChild(el('div','nm',esc(cur.label)));R.appendChild(w);}
  // ---- controller: Y opens the wheel, the stick or D-pad picks a slice, A does it, B closes;
  // LB / RB the previous or next hero, RT ends the turn, L3 recentres, X shows the whole field while held
  let prev=[],raf=0,lastMove=0,pillAt=0;
  function poll(){raf=requestAnimationFrame(poll);if(!shown)return;const pads=navigator.getGamepads?[...navigator.getGamepads()].filter(Boolean):[];const g=pads[0];if(!g)return;
    const btn=i=>!!(g.buttons[i]&&g.buttons[i].pressed),press=i=>btn(i)&&!prev[i];
    if(g.buttons.some(b=>b.pressed)||Math.hypot(g.axes[0]||0,g.axes[1]||0)>.5){if(!padOn){padOn=true;render();}}
    if(press(3)){wheelOpen=!wheelOpen;wheelAt=0;render();}
    if(wheelOpen){const x=g.axes[0]||0,y=g.axes[1]||0;let want=null;
      if(Math.hypot(x,y)>.6)want=Math.round(((Math.atan2(y,x)*180/Math.PI+90+360)%360)/45)%8;
      const dp=[12,15,13,14].map(btn);if(dp.some(Boolean)&&performance.now()-lastMove>180){lastMove=performance.now();want=dp[0]?0:dp[1]?2:dp[2]?4:6;}
      if(want!=null&&want!==wheelAt){wheelAt=want;render();}
      if(press(0)){const id=wheelAt===-1?'end':(S.wheel||[])[wheelAt];const a=(S.actions||[]).find(x=>x&&x.id===id);if(id&&(!a||a.enabled!==false)){wheelOpen=false;render();fire('onAction',id);}}
      if(press(1)){wheelOpen=false;render();}}
    else if(R.querySelector('.quick,.panel')){   // spells open: the stick or D-pad moves between spells, A casts, B closes
      const pills=[...R.querySelectorAll('.quick .pill,.panel .pill')].filter(p=>!p.classList.contains('off'));
      const x=g.axes[0]||0,y=g.axes[1]||0,dp=[12,15,13,14].map(btn);
      if(pills.length&&(dp.some(Boolean)||Math.hypot(x,y)>.6)&&performance.now()-lastMove>170){lastMove=performance.now();
        const step=(dp[1]||dp[2]||x>.6||y>.6)?1:-1;pillAt=(pillAt+step+pills.length)%pills.length;}
      pills.forEach((p,k)=>p.classList.toggle('pad',k===pillAt));
      if(press(0)&&pills[pillAt]){pills[pillAt].click();pillAt=0;}
      if(press(2)&&pills[pillAt]&&pills[pillAt].dataset.spell!=='all')fire('onPin',+pills[pillAt].dataset.spell);
      if(press(1)){pillAt=0;fire('onAction','cancel');fire('onClose');}}
    else{if(press(1))fire('onAction','cancel');if(press(0))fire('onAction','confirm');
      const x=g.axes[0]||0,y=g.axes[1]||0,dp=[12,15,13,14].map(btn);
      if((dp.some(Boolean)||Math.hypot(x,y)>.6)&&performance.now()-lastMove>170){lastMove=performance.now();
        const d=dp[0]?[0,-1]:dp[1]?[1,0]:dp[2]?[0,1]:dp[3]?[-1,0]:Math.abs(x)>Math.abs(y)?[Math.sign(x),0]:[0,Math.sign(y)];fire('onAction','cursor',d);}}
    if(press(4))fire('onAction','prevhero');if(press(5))fire('onAction','nexthero');if(press(7))fire('onAction','end');if(press(10))fire('onAction','recentre');
    if(!R.querySelector('.quick,.panel')){if(press(2))fire('onAction','whole',true);if(!btn(2)&&prev[2])fire('onAction','whole',false);}
    prev=g.buttons.map(b=>b.pressed);}
  addEventListener('mousemove',()=>{if(padOn){padOn=false;if(shown)render();}},{passive:true});
  addEventListener('touchstart',()=>{if(padOn){padOn=false;if(shown)render();}},{passive:true});
  return {
    update(state){S=state;render();},
    show(v){shown=!!v;R.hidden=!shown;if(shown&&!raf)poll();if(!shown){cancelAnimationFrame(raf);raf=0;wheelOpen=false;}render();},
    get shown(){return shown;},get wheelOpen(){return wheelOpen;},
    openWheel(v){wheelOpen=v!==false;wheelAt=0;render();},
    hover(html,x,y){if(!html){hov.hidden=true;return;}hov.innerHTML=html;hov.hidden=false;hov.style.left=x+'px';hov.style.top=y+'px';},
    say(t,ms){sayBox.textContent=t;sayBox.style.opacity=1;clearTimeout(sayT);sayT=setTimeout(()=>sayBox.style.opacity=0,ms||2600);},
    root:R};}
root.RabBattleHUD={create};
})(typeof window!=='undefined'?window:globalThis);
